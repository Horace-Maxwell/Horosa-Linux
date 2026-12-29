//! 网再差也能下完的下载核心:分块并行、断点可信、按「多久没收到数据」判断假死。与平台、界面无关。
//!
//! 数据写 `<目标>.part`,旁边的 `.part.json` 记哪些区间已经真正落盘。只要还收得到数据就一直下;连续 `give_up` 一个字节
//! 都没有,或遇到重试也没用的错误(404、磁盘满……)才算失败,而且失败也留着已下载的。

pub(crate) mod runtime_pack;

use reqwest::blocking::{Client, Response};
use reqwest::{header, Url};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

/// 文件里的一段:[起点, 终点)。
pub(crate) type Span = (u64, u64);

#[derive(Clone)]
pub(crate) struct Tuning {
    pub(crate) block: u64,
    pub(crate) connections: usize,
    /// 一条连接多久没有数据就换掉
    pub(crate) stall: Duration,
    /// 所有连接多久没有一个字节才算失败
    pub(crate) give_up: Duration,
    /// 重试间隔从前者加到后者
    pub(crate) backoff: (Duration, Duration),
    pub(crate) save_every: Duration,
}

impl Default for Tuning {
    fn default() -> Self {
        Self {
            block: 4 << 20,
            connections: 4,
            stall: Duration::from_secs(20),
            give_up: Duration::from_secs(180),
            backoff: (Duration::from_secs(1), Duration::from_secs(10)),
            save_every: Duration::from_secs(5),
        }
    }
}

/// 一条出路。`proxy` 可能带账号密码,只交给 HTTP 客户端;进日志和界面的是 `via`。
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Route {
    pub(crate) proxy: Option<String>,
    pub(crate) via: String,
}

impl Route {
    pub(crate) fn direct() -> Self {
        Self {
            proxy: None,
            via: "直连".to_string(),
        }
    }
}

/// 找出内容不对的那几段。
pub(crate) type FindBad<'a> = dyn Fn(&mut File) -> io::Result<Vec<Span>> + 'a;

pub(crate) struct Job<'a> {
    pub(crate) url: String,
    pub(crate) dest: PathBuf,
    pub(crate) size: Option<u64>,
    pub(crate) sha256: Option<String>,
    /// 只要文件里的这几段,其余留成空洞(此时用 `find_bad` 核对,不看 `sha256`)
    pub(crate) want: Option<Vec<Span>>,
    pub(crate) find_bad: Option<Box<FindBad<'a>>>,
    /// 下完之后还要用的空间,开始前一并检查
    pub(crate) extra_space: u64,
}

impl Job<'_> {
    pub(crate) fn new(url: &str, dest: &Path) -> Self {
        Self {
            url: url.to_string(),
            dest: dest.to_path_buf(),
            size: None,
            sha256: None,
            want: None,
            find_bad: None,
            extra_space: 0,
        }
    }
}

/// 核心之外的事:走哪条路、剩多少空间、日志写到哪。
#[derive(Clone)]
pub(crate) struct Host {
    pub(crate) routes: Arc<dyn Fn(&Url) -> Vec<Route> + Send + Sync>,
    pub(crate) free_space: fn(&Path) -> Option<u64>,
    pub(crate) log: Arc<dyn Fn(&str) + Send + Sync>,
    pub(crate) user_agent: String,
    pub(crate) tuning: Tuning,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum Stage {
    Connecting,
    Downloading,
    Reconnecting,
    Checking,
}

#[derive(Clone, Copy, Debug)]
pub(crate) struct Progress {
    pub(crate) stage: Stage,
    pub(crate) done: u64,
    /// 0 = 还不知道
    pub(crate) total: u64,
    /// 这一次新收到的(不含上次留下的)
    pub(crate) fresh: u64,
    pub(crate) bytes_per_second: u64,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Trouble {
    /// 一直连不上,或连上了也没有数据
    Offline,
    /// 服务器上没有这个文件
    Gone(u16),
    DiskFull {
        need: u64,
        free: u64,
    },
    Disk,
    /// 重新下过一次,内容还是不对
    Corrupt,
    /// 服务器不支持续传,又总在同一处之前断开
    CannotResume,
    /// 另一个进程正在下同一个文件
    Busy,
}

#[derive(Clone, Debug)]
pub(crate) struct DownloadError {
    pub(crate) trouble: Trouble,
    pub(crate) detail: String,
    pub(crate) via: String,
    pub(crate) done: u64,
    pub(crate) total: u64,
    pub(crate) url: String,
}

impl std::fmt::Display for DownloadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "{:?}: {} ({}; {}/{}; {})",
            self.trouble, self.detail, self.via, self.done, self.total, self.url
        )
    }
}

impl std::error::Error for DownloadError {}

// ── 区间运算(都按起点排好、互不相接)

fn add_span(spans: &mut Vec<Span>, new: Span) {
    if new.0 >= new.1 {
        return;
    }
    let from = spans.partition_point(|s| s.1 < new.0);
    let to = spans.partition_point(|s| s.0 <= new.1);
    let merged = if from < to {
        (new.0.min(spans[from].0), new.1.max(spans[to - 1].1))
    } else {
        new
    };
    spans.splice(from..to, [merged]);
}

/// `within` 里不在 `spans` 中的部分。
fn missing(spans: &[Span], within: Span) -> Vec<Span> {
    let mut gaps = Vec::new();
    let mut at = within.0;
    for &(start, end) in &spans[spans.partition_point(|s| s.1 <= within.0)..] {
        if start >= within.1 {
            break;
        }
        if start > at {
            gaps.push((at, start));
        }
        at = at.max(end);
    }
    if at < within.1 {
        gaps.push((at, within.1));
    }
    gaps
}

pub(crate) fn merge_spans(spans: &[Span]) -> Vec<Span> {
    let mut merged = Vec::new();
    for &span in spans {
        add_span(&mut merged, span);
    }
    merged
}

fn length(spans: &[Span]) -> u64 {
    spans.iter().map(|s| s.1 - s.0).sum()
}

// ── 断点文件

#[derive(Serialize, Deserialize)]
struct Saved {
    total: u64,
    /// 认同一份内容的凭据:目标 sha256;没有就用地址 + ETag
    identity: String,
    done: Vec<Span>,
}

fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(suffix);
    path.with_file_name(name)
}

pub(crate) fn part_path(dest: &Path) -> PathBuf {
    sibling(dest, ".part")
}

pub(crate) fn state_path(dest: &Path) -> PathBuf {
    sibling(dest, ".part.json")
}

pub(crate) fn discard_partial(dest: &Path) {
    let _ = fs::remove_file(state_path(dest));
    let _ = fs::remove_file(part_path(dest));
}

/// 上次留下、下次能接着用的字节数。
#[cfg(test)]
fn partial_bytes(dest: &Path) -> u64 {
    fs::read(state_path(dest))
        .ok()
        .and_then(|raw| serde_json::from_slice::<Saved>(&raw).ok())
        .map(|saved| length(&saved.done))
        .unwrap_or(0)
}

fn write_atomically(path: &Path, data: &[u8]) -> io::Result<()> {
    let fresh = sibling(path, ".new");
    let mut file = File::create(&fresh)?;
    file.write_all(data)?;
    file.sync_all()?;
    fs::rename(fresh, path)
}

pub(crate) fn sha256_of(file: &mut File) -> io::Result<String> {
    file.seek(SeekFrom::Start(0))?;
    let mut hash = Sha256::new();
    let mut buffer = vec![0u8; 1 << 20];
    loop {
        let count = file.read(&mut buffer)?;
        if count == 0 {
            return Ok(format!("{:x}", hash.finalize()));
        }
        hash.update(&buffer[..count]);
    }
}

// ── 各连接共用的状态

struct Segment {
    id: u64,
    pos: u64,
    end: u64,
    from: (Instant, u64),
    touched: Instant,
    /// 因为没动静被别的连接接手过几次
    passed_on: u32,
}

impl Segment {
    fn new(id: u64, (pos, end): Span, passed_on: u32) -> Self {
        let now = Instant::now();
        Self {
            id,
            pos,
            end,
            from: (now, pos),
            touched: now,
            passed_on,
        }
    }

    /// 照现在的速度还要多少秒。
    fn seconds_left(&self) -> f64 {
        let speed = (self.pos - self.from.1) as f64 / self.from.0.elapsed().as_secs_f64();
        (self.end - self.pos) as f64 / speed.max(1.0)
    }
}

struct State {
    file: File,
    total: Option<u64>,
    done: Vec<Span>,
    segments: Vec<Option<Segment>>,
    next_id: u64,
    /// 服务器不认 Range 时,由这一条连接从头顺序下
    single: Option<usize>,
    /// 顺序下了几趟都没有新内容
    barren: u32,
    etag: Option<String>,
    /// 跳转后的临时地址;一出错就作废
    resolved: Option<Url>,
    fresh: u64,
    last_byte: Instant,
    started: bool,
    recheck: bool,
    missing_replies: Option<(Instant, u32)>,
    stop: bool,
    fatal: Option<(Trouble, String)>,
    last_fault: (String, String),
}

struct Shared {
    state: Mutex<State>,
    wake: Condvar,
    host: Host,
    url: Url,
    known_size: Option<u64>,
    has_hash: bool,
    skip: Vec<Span>,
    started: Instant,
}

/// 一次请求的结果没成:原因、这次有没有进展。
struct Fault {
    reason: String,
    fatal: Option<Trouble>,
    progressed: bool,
}

impl Fault {
    fn new(reason: impl Into<String>) -> Self {
        Self {
            reason: reason.into(),
            fatal: None,
            progressed: false,
        }
    }
}

enum Next {
    Quit,
    Wait(Duration),
    /// 还不知道总长:先问开头一块
    Probe,
    Get {
        id: u64,
        start: u64,
        end: u64,
    },
}

enum Stored {
    More,
    Finished,
    /// 这一段已经让给别的连接,或整个下载停了
    Dropped,
}

/// 一条连接自己的 HTTP/1.1 客户端:各用各的,一条假死不拖累别的。
#[derive(Default)]
struct Line {
    client: Option<(Option<String>, Client)>,
    routes: HashMap<String, Vec<Route>>,
    turn: usize,
    via: String,
}

impl Line {
    fn client(&mut self, host: &Host, url: &Url) -> Result<Client, Fault> {
        let routes = self
            .routes
            .entry(url.host_str().unwrap_or_default().to_string())
            .or_insert_with(|| (host.routes)(url));
        let route = routes
            .get(self.turn % routes.len().max(1))
            .cloned()
            .unwrap_or_else(Route::direct);
        self.via = route.via;
        if let Some((proxy, client)) = &self.client {
            if *proxy == route.proxy {
                return Ok(client.clone());
            }
        }
        let mut builder = Client::builder()
            .user_agent(&host.user_agent)
            .http1_only()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            // blocking 客户端的超时按「等响应头」和「每次读」算,不是总时限
            .timeout(host.tuning.stall)
            .connect_timeout(host.tuning.stall);
        if let Some(proxy) = &route.proxy {
            let proxy = reqwest::Proxy::all(proxy)
                .map_err(|_| Fault::new(format!("代理设置无法识别:{}", self.via)))?;
            builder = builder.proxy(proxy);
        }
        let client = builder
            .build()
            .map_err(|err| Fault::new(describe(&err, &self.via)))?;
        if let Some(old) = self.client.replace((route.proxy, client.clone())) {
            discard(old);
        }
        Ok(client)
    }

    /// 出错后:换一个客户端,重新读代理设置;这条路走不通就试下一条。
    fn reset(&mut self, route_works: bool) {
        if let Some(old) = self.client.take() {
            discard(old);
        }
        self.routes.clear();
        self.turn += usize::from(!route_works);
    }
}

/// 关客户端要等它后台的域名解析结束,可能很久:放到别的线程去关。
fn discard<T: Send + 'static>(value: T) {
    thread::spawn(move || drop(value));
}

fn describe(err: &reqwest::Error, via: &str) -> String {
    let mut text = String::new();
    let mut cause: Option<&dyn std::error::Error> = std::error::Error::source(err);
    while let Some(inner) = cause {
        let line = inner.to_string();
        if !text.contains(&line) {
            if !text.is_empty() {
                text.push_str(": ");
            }
            text.push_str(&line);
        }
        cause = inner.source();
    }
    let what = if err.is_timeout() {
        "等不到数据"
    } else if err.is_connect() {
        "连不上"
    } else {
        "连接中断"
    };
    if text.is_empty() {
        format!("{what}({via})")
    } else {
        format!("{what}({via}):{text}")
    }
}

fn header_text<'a>(response: &'a Response, name: header::HeaderName) -> Option<&'a str> {
    response.headers().get(name)?.to_str().ok()
}

/// `Content-Range: bytes 起-止/总长`
fn content_range(response: &Response) -> Option<(u64, u64, u64)> {
    let text = header_text(response, header::CONTENT_RANGE)?;
    let (span, total) = text.strip_prefix("bytes ")?.split_once('/')?;
    let (start, last) = span.split_once('-')?;
    Some((
        start.trim().parse().ok()?,
        last.trim().parse::<u64>().ok()? + 1,
        total.trim().parse().ok()?,
    ))
}

impl Shared {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// 给这条连接找活:先认领没人下的,都在下了就去分担最长的那一段。
    fn next(&self, me: usize, speed: f64) -> Next {
        let tuning = &self.host.tuning;
        let mut state = self.lock();
        if state.stop {
            return Next::Quit;
        }
        if state.single.is_some_and(|other| other != me) {
            return Next::Wait(Duration::from_millis(200));
        }
        let Some(total) = state.total else {
            // 第一条先问;一两秒没答复,其余的也去问
            let due = Duration::from_secs(1) * me as u32;
            let waited = self.started.elapsed();
            return if waited >= due {
                Next::Probe
            } else {
                Next::Wait(due - waited)
            };
        };
        let mut taken = state.done.clone();
        for segment in state.segments.iter().flatten() {
            add_span(&mut taken, (segment.pos, segment.end));
        }
        let gap = missing(&taken, (0, total)).first().copied();
        let (start, end, passed_on) = if let Some((start, limit)) = gap {
            // 越快一次拿得越多(约 4 秒的量),免得高延迟的网络把时间花在一问一答上
            let ask = ((speed * 4.0) as u64).clamp(tuning.block, tuning.block * 16);
            let end = (start + ask) / tuning.block * tuning.block;
            let end = if end <= start { start + ask } else { end };
            (start, end.min(limit), 0)
        } else {
            let smallest = (tuning.block / 8).max(1);
            let silent = tuning.stall / 4;
            let now = Instant::now();
            let longest = state
                .segments
                .iter_mut()
                .flatten()
                .filter(|s| s.pos < s.end)
                .max_by_key(|s| s.end - s.pos);
            match longest {
                // 对方很快就能自己下完的不去分:它已经在路上的数据会作废
                Some(other)
                    if other.end - other.pos >= smallest * 2
                        && now.duration_since(other.from.0) >= tuning.stall / 20
                        && other.seconds_left() >= tuning.stall.as_secs_f64() / 10.0 =>
                {
                    let middle = other.pos + (other.end - other.pos) / 2;
                    let end = std::mem::replace(&mut other.end, middle);
                    (middle, end, 0)
                }
                // 只剩短短一段、握着它的连接又没动静:整段接过来
                Some(other)
                    if other.passed_on < 2 && now.duration_since(other.touched) >= silent =>
                {
                    let span = (other.pos, other.end, other.passed_on + 1);
                    other.end = other.pos;
                    span
                }
                _ => return Next::Wait(Duration::from_millis(200)),
            }
        };
        state.next_id += 1;
        let id = state.next_id;
        state.segments[me] = Some(Segment::new(id, (start, end), passed_on));
        Next::Get { id, start, end }
    }

    /// 写进文件并记账。写和记账在同一把锁里:记下的一定写过,让出去的段不会再被写。
    fn store(&self, me: usize, id: u64, data: &[u8]) -> Result<Stored, Fault> {
        let mut guard = self.lock();
        let state = &mut *guard;
        if state.stop {
            return Ok(Stored::Dropped);
        }
        let Some(segment) = state.segments[me].as_mut().filter(|s| s.id == id) else {
            return Ok(Stored::Dropped);
        };
        let count = (segment.end - segment.pos).min(data.len() as u64);
        let span = (segment.pos, segment.pos + count);
        segment.pos = span.1;
        segment.touched = Instant::now();
        let finished = segment.pos >= segment.end;
        if finished {
            state.segments[me] = None;
        }
        let gained = write_new(state, span, data)?;
        self.note_bytes(state, gained);
        if finished {
            self.wake.notify_all();
            return Ok(Stored::Finished);
        }
        Ok(Stored::More)
    }

    fn note_bytes(&self, state: &mut State, gained: u64) {
        state.fresh += gained;
        state.last_byte = Instant::now();
        state.started = true;
        state.missing_replies = None;
    }

    /// 发请求,自己跟跳转:每一跳都重新决定走不走代理,最后的临时地址记下来给后面的块用。
    fn open(&self, line: &mut Line, span: Option<Span>) -> Result<Response, Fault> {
        let (cached, recheck) = {
            let state = self.lock();
            (state.resolved.clone(), state.recheck)
        };
        let mut url = cached.unwrap_or_else(|| self.url.clone());
        for _ in 0..10 {
            let client = line.client(&self.host, &url)?;
            let mut request = client
                .get(url.clone())
                .header(header::ACCEPT_ENCODING, "identity");
            if let Some((start, end)) = span {
                request = request.header(header::RANGE, format!("bytes={start}-{}", end - 1));
            }
            if recheck {
                request = request.header(header::CACHE_CONTROL, "no-cache");
            }
            let response = request
                .send()
                .map_err(|err| Fault::new(describe(&err, &line.via)))?;
            if !response.status().is_redirection() {
                if response.status().is_success() {
                    self.lock().resolved = Some(url);
                }
                return Ok(response);
            }
            let next = header_text(&response, header::LOCATION)
                .and_then(|to| url.join(to).ok())
                .ok_or_else(|| Fault::new("跳转没有给出地址"))?;
            if url.scheme() == "https" && next.scheme() != "https" {
                return Err(Fault::new("跳转离开了 https,拒绝"));
            }
            url = next;
        }
        Err(Fault::new("跳转太多次"))
    }

    fn refuse(&self, response: &Response) -> Fault {
        let status = response.status().as_u16();
        let mut fault = Fault::new(match status {
            407 => "代理要求登录(HTTP 407)".to_string(),
            _ => format!("服务器回了 HTTP {status}"),
        });
        if matches!(status, 404 | 410) {
            // 认定「没有这个文件」之前多问几次:临时地址过期、代理出错也会回 404
            let mut state = self.lock();
            if state.resolved.is_none() {
                let (since, count) = state.missing_replies.unwrap_or((Instant::now(), 0));
                state.missing_replies = Some((since, count + 1));
                if count >= 2 && since.elapsed() >= self.host.tuning.backoff.0 * 2 {
                    fault.fatal = Some(Trouble::Gone(status));
                }
            }
        }
        fault
    }

    fn learn_total(&self, state: &mut State, response: &Response, total: u64) -> Result<(), Fault> {
        if self.known_size.is_some_and(|size| size != total) {
            return Err(Fault::new(format!("服务器给的文件大小不对:{total}")));
        }
        let etag = header_text(response, header::ETAG).map(str::to_string);
        let changed = state.total.is_some_and(|known| known != total)
            || (!self.has_hash && state.etag.is_some() && etag.is_some() && state.etag != etag);
        if changed {
            // 服务器上的文件换了:旧的那些拼不到一起
            state.done.clear();
            state.segments.iter_mut().for_each(|s| *s = None);
            state.total = None;
            state.etag = None;
            return Err(Fault::new("服务器上的文件换过了,从头下"));
        }
        if state.total.is_none() {
            state.total = Some(total);
            state
                .file
                .set_len(total)
                .map_err(|err| disk_fault(&err, "占位"))?;
            self.wake.notify_all();
        }
        if etag.is_some() {
            state.etag = etag;
        }
        Ok(())
    }

    fn get(&self, me: usize, line: &mut Line, next: &Next, speed: &mut f64) -> Result<(), Fault> {
        let (id, start, end) = match *next {
            Next::Get { id, start, end } => (Some(id), start, end),
            _ => (None, 0, self.host.tuning.block),
        };
        // 只有一条连接、又不知道多大(清单、发布信息这类小文件):整个要,一次就完
        let whole = id.is_none() && self.host.tuning.connections == 1;
        let mut response = self.open(line, (!whole).then_some((start, end)))?;
        match response.status().as_u16() {
            206 => {}
            200 => {
                if !whole {
                    (self.host.log)("服务器不支持续传,改用一条连接顺序下");
                }
                return self.sequential(me, response);
            }
            _ => return Err(self.refuse(&response)),
        }
        let Some((first, last, total)) = content_range(&response) else {
            return Err(Fault::new("响应没有写明是哪一段"));
        };
        if first != start || last <= first || last > end {
            return Err(Fault::new(format!("要的是 {start} 起,给的是 {first} 起")));
        }
        {
            let mut state = self.lock();
            self.learn_total(&mut state, &response, total)?;
        }
        let id = match id {
            Some(id) => id,
            // 总长刚问到:开头这一块要是还没人下,就接着用这条响应
            None => {
                let mut state = self.lock();
                let mut taken = state.done.clone();
                for segment in state.segments.iter().flatten() {
                    add_span(&mut taken, (segment.pos, segment.end));
                }
                if missing(&taken, (first, last)) != [(first, last)] {
                    return Ok(());
                }
                state.next_id += 1;
                let id = state.next_id;
                state.segments[me] = Some(Segment::new(id, (first, last), 0));
                id
            }
        };
        let mut buffer = vec![0u8; 256 * 1024];
        let (mut got, began) = (0u64, Instant::now());
        let outcome = loop {
            match response.read(&mut buffer) {
                Ok(0) => break Err(Fault::new(format!("连接断了({})", line.via))),
                Ok(count) => {
                    got += count as u64;
                    match self.store(me, id, &buffer[..count]) {
                        Ok(Stored::More) => {}
                        Ok(Stored::Finished) => {
                            if first + got == last {
                                // 读到结尾,连接才能留给下一块用
                                let _ = response.read(&mut buffer);
                            }
                            break Ok(());
                        }
                        Ok(Stored::Dropped) => break Ok(()),
                        Err(fault) => break Err(fault),
                    }
                }
                Err(err) => {
                    let what = if err.kind() == io::ErrorKind::TimedOut {
                        "等不到数据"
                    } else {
                        "连接断了"
                    };
                    break Err(Fault::new(format!("{what}({}):{err}", line.via)));
                }
            }
        };
        let seconds = began.elapsed().as_secs_f64().max(0.001);
        if got > 0 {
            let now = got as f64 / seconds;
            *speed = if *speed > 0.0 {
                *speed * 0.5 + now * 0.5
            } else {
                now
            };
        }
        outcome.map_err(|mut fault| {
            fault.progressed = got >= 64 * 1024;
            fault
        })
    }

    /// 服务器(或中间的网络设备)不认 Range:只用这一条连接从头读到尾,已经有的跳过不写。
    fn sequential(&self, me: usize, mut response: Response) -> Result<(), Fault> {
        let size = response.content_length();
        {
            let mut state = self.lock();
            let busy = Duration::from_secs(5);
            let others_work =
                state.segments.iter().enumerate().any(|(i, s)| {
                    i != me && s.as_ref().is_some_and(|s| s.touched.elapsed() < busy)
                }) && state.started;
            if state.single.is_some() || others_work {
                return Err(Fault::new("这条连接不支持续传"));
            }
            match size {
                Some(size) => self.learn_total(&mut state, &response, size)?,
                // 要登录的 Wi-Fi 会拿自己的网页来顶替
                None if self.known_size.is_some()
                    || header_text(&response, header::CONTENT_TYPE)
                        .is_some_and(|kind| kind.starts_with("text/html")) =>
                {
                    return Err(Fault::new("拿到的不是要下的文件"));
                }
                None => state.done.clear(),
            }
            state.single = Some(me);
            state.segments.iter_mut().for_each(|s| *s = None);
        }
        let mut buffer = vec![0u8; 256 * 1024];
        let (mut at, mut gained) = (0u64, 0u64);
        let outcome = loop {
            match response.read(&mut buffer) {
                Ok(0) => {
                    let mut state = self.lock();
                    if state.total.is_none() {
                        state.total = Some(at);
                    }
                    break if state.total == Some(at) {
                        Ok(())
                    } else {
                        Err(Fault::new("连接断了"))
                    };
                }
                Ok(count) => {
                    let mut guard = self.lock();
                    let state = &mut *guard;
                    if state.stop || state.single != Some(me) {
                        break Ok(());
                    }
                    match write_new(state, (at, at + count as u64), &buffer[..count]) {
                        Ok(new) => {
                            gained += new;
                            self.note_bytes(state, new);
                        }
                        Err(fault) => break Err(fault),
                    }
                    at += count as u64;
                }
                Err(err) => break Err(Fault::new(format!("连接断了:{err}"))),
            }
        };
        let mut state = self.lock();
        state.single = None;
        self.wake.notify_all();
        outcome.map_err(|mut fault| {
            state.barren = if gained > 0 { 0 } else { state.barren + 1 };
            if state.barren >= 5 {
                fault.fatal = Some(Trouble::CannotResume);
            }
            fault.progressed = gained > 0;
            fault
        })
    }

    fn work(&self, me: usize) {
        let mut line = Line::default();
        let (mut speed, mut failures) = (0.0, 0u32);
        loop {
            let next = self.next(me, speed);
            match next {
                Next::Quit => return,
                Next::Wait(time) => {
                    let state = self.lock();
                    if !state.stop {
                        let _ = self.wake.wait_timeout(state, time);
                    }
                    continue;
                }
                _ => {}
            }
            let Err(fault) = self.get(me, &mut line, &next, &mut speed) else {
                failures = 0;
                continue;
            };
            let mut state = self.lock();
            state.segments[me] = None;
            state.resolved = None;
            state.last_fault = (fault.reason.clone(), line.via.clone());
            let (done, stop) = (self.counted(&state), state.stop);
            if let Some(trouble) = fault.fatal {
                state.fatal.get_or_insert((trouble, fault.reason.clone()));
            }
            self.wake.notify_all();
            drop(state);
            if stop {
                continue;
            }
            failures = if fault.progressed { 0 } else { failures + 1 };
            (self.host.log)(&format!(
                "连接 {} 出错:{};已下载 {done};走 {}",
                me + 1,
                fault.reason,
                line.via
            ));
            line.reset(fault.progressed);
            if failures > 0 {
                self.pause(failures, me);
            }
        }
    }

    /// 重试间隔:1、2、4、8、10 秒,各连接错开一点。
    fn pause(&self, failures: u32, me: usize) {
        let (first, last) = self.host.tuning.backoff;
        let base = (first * 2u32.pow(failures.min(6) - 1)).min(last);
        let noise = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|t| t.subsec_nanos() as u64)
            .unwrap_or(0)
            .wrapping_mul(me as u64 * 2 + 1)
            % 1000;
        let until = Instant::now() + base.mul_f64(0.75 + noise as f64 / 2000.0);
        let mut state = self.lock();
        while !state.stop {
            let Some(left) = until.checked_duration_since(Instant::now()) else {
                break;
            };
            state = self
                .wake
                .wait_timeout(state, left)
                .unwrap_or_else(|e| e.into_inner())
                .0;
        }
    }

    /// 要下的那些里已经有了多少。
    fn counted(&self, state: &State) -> u64 {
        length(&state.done).saturating_sub(length(&self.skip))
    }

    /// 先把数据落盘,再写状态:断电后状态里记的一定真的在。
    fn save(&self, dest: &Path, identity: &dyn Fn(&State) -> String) -> io::Result<()> {
        let (saved, file) = {
            let state = self.lock();
            let Some(total) = state.total else {
                return Ok(());
            };
            let saved = Saved {
                total,
                identity: identity(&state),
                done: state
                    .done
                    .iter()
                    .flat_map(|&span| missing(&self.skip, span))
                    .collect(),
            };
            (saved, state.file.try_clone()?)
        };
        file.sync_data()?;
        write_atomically(&state_path(dest), &serde_json::to_vec(&saved)?)
    }
}

/// 写进还没有的部分,回新增多少。
fn write_new(state: &mut State, span: Span, data: &[u8]) -> Result<u64, Fault> {
    let mut gained = 0;
    for (start, end) in missing(&state.done, span) {
        let part = &data[(start - span.0) as usize..(end - span.0) as usize];
        state
            .file
            .seek(SeekFrom::Start(start))
            .and_then(|_| state.file.write_all(part))
            .map_err(|err| disk_fault(&err, "写入"))?;
        add_span(&mut state.done, (start, end));
        gained += end - start;
    }
    Ok(gained)
}

fn disk_fault(err: &io::Error, doing: &str) -> Fault {
    let full = matches!(
        err.kind(),
        io::ErrorKind::StorageFull | io::ErrorKind::QuotaExceeded | io::ErrorKind::FileTooLarge
    );
    Fault {
        reason: format!("{doing}失败:{err}"),
        fatal: Some(if full {
            Trouble::DiskFull { need: 0, free: 0 }
        } else {
            Trouble::Disk
        }),
        progressed: false,
    }
}

/// 下载到 `job.dest`。`progress` 约每 0.2 秒在本线程里调一次。
pub(crate) fn download(
    job: &Job,
    host: &Host,
    progress: &mut dyn FnMut(&Progress),
) -> Result<(), DownloadError> {
    run(job, host, progress).inspect_err(|err| (host.log)(&format!("give-up {err}")))
}

fn run(job: &Job, host: &Host, progress: &mut dyn FnMut(&Progress)) -> Result<(), DownloadError> {
    let mut error = DownloadError {
        trouble: Trouble::Disk,
        detail: String::new(),
        via: String::new(),
        done: 0,
        total: job.size.unwrap_or(0),
        url: job.url.clone(),
    };
    let disk = |mut error: DownloadError, doing: &str, err: io::Error| {
        let fault = disk_fault(&err, doing);
        error.trouble = fault.fatal.unwrap_or(Trouble::Disk);
        error.detail = fault.reason;
        error
    };
    let Ok(url) = Url::parse(&job.url) else {
        error.detail = "下载地址不对".to_string();
        return Err(error);
    };
    // 已经在了而且内容对:不用下
    if let (Some(want), Ok(mut file)) = (&job.sha256, File::open(&job.dest)) {
        let size = file.metadata().map(|m| m.len()).unwrap_or(0);
        if job.size.is_none_or(|expected| expected == size)
            && sha256_of(&mut file).is_ok_and(|sum| sum.eq_ignore_ascii_case(want))
        {
            return Ok(());
        }
    }
    let folder = job.dest.parent().unwrap_or(Path::new("."));
    if let Err(err) = fs::create_dir_all(folder) {
        return Err(disk(error, "建目录", err));
    }
    let part = part_path(&job.dest);
    let opened = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(&part);
    let file = match opened {
        Ok(file) => file,
        Err(err) => return Err(disk(error, "建文件", err)),
    };
    if matches!(file.try_lock(), Err(fs::TryLockError::WouldBlock)) {
        error.trouble = Trouble::Busy;
        error.detail = "另一个进程正在下载同一个文件".to_string();
        return Err(error);
    }

    let hashed = job.want.is_none() && job.sha256.is_some();
    let base_identity = job.sha256.clone().unwrap_or_else(|| job.url.clone());
    let has_hash = job.sha256.is_some();
    let identity = move |state: &State| match (&state.etag, has_hash) {
        (Some(etag), false) => format!("{base_identity} {etag}"),
        _ => base_identity.clone(),
    };
    let on_disk = file.metadata().map(|m| m.len()).unwrap_or(0);
    let saved = fs::read(state_path(&job.dest))
        .ok()
        .and_then(|raw| serde_json::from_slice::<Saved>(&raw).ok())
        .filter(|saved| {
            let known = job.sha256.as_deref().unwrap_or(&job.url);
            job.size.is_none_or(|size| size == saved.total)
                && saved.done.iter().all(|s| s.0 < s.1 && s.1 <= on_disk)
                && saved.identity.split(' ').next() == Some(known)
        });
    let mut total = job.size;
    let mut done = Vec::new();
    let mut etag = None;
    match saved {
        Some(saved) => {
            total = Some(saved.total);
            etag = saved.identity.split_once(' ').map(|(_, tag)| tag.into());
            done = merge_spans(&saved.done);
        }
        None => {
            let _ = fs::remove_file(state_path(&job.dest));
            if let Err(err) = file.set_len(0) {
                return Err(disk(error, "清空", err));
            }
        }
    }
    let skip = match (&job.want, job.size) {
        (Some(want), Some(size)) => missing(&merge_spans(want), (0, size)),
        _ => Vec::new(),
    };
    for &span in &skip {
        add_span(&mut done, span);
    }
    if let Some(total) = total {
        let left = length(&missing(&done, (0, total)));
        let need = left + job.extra_space;
        if let Some(free) = (host.free_space)(folder).filter(|free| *free < need) {
            error.trouble = Trouble::DiskFull { need, free };
            error.detail = format!("需要 {need} 字节,只剩 {free}");
            error.done = total - left - length(&skip);
            return Err(error);
        }
        if let Err(err) = file.set_len(total) {
            return Err(disk(error, "占位", err));
        }
    }
    let kept = length(&done).saturating_sub(length(&skip));
    (host.log)(&format!(
        "开始下载 {};共 {},已有 {kept}",
        job.dest.file_name().unwrap_or_default().to_string_lossy(),
        total.map_or("未知".to_string(), |t| (t - length(&skip)).to_string())
    ));

    let now = Instant::now();
    let connections = host.tuning.connections.max(1);
    let reader = file.try_clone();
    let shared = Arc::new(Shared {
        state: Mutex::new(State {
            file,
            total,
            done,
            segments: (0..connections).map(|_| None).collect(),
            next_id: 0,
            single: None,
            barren: 0,
            etag,
            resolved: None,
            fresh: 0,
            last_byte: now,
            started: false,
            recheck: false,
            missing_replies: None,
            stop: false,
            fatal: None,
            last_fault: Default::default(),
        }),
        wake: Condvar::new(),
        host: host.clone(),
        url,
        known_size: job.size,
        has_hash,
        skip,
        started: now,
    });
    // 断开时要给保存线程和工作线程发停
    struct Stop(Arc<Shared>);
    impl Drop for Stop {
        fn drop(&mut self) {
            self.0.lock().stop = true;
            self.0.wake.notify_all();
        }
    }
    let _stop = Stop(shared.clone());
    let mut reader = match reader.and_then(|_| File::open(&part)) {
        Ok(reader) => reader,
        Err(err) => return Err(disk(error, "打开", err)),
    };
    // 工作线程不等它们收尾:卡在读里的要到超时才醒,醒来见 stop 就走
    for me in 0..connections {
        let shared = shared.clone();
        thread::spawn(move || shared.work(me));
    }
    let saver = {
        let (shared, dest, identity) = (shared.clone(), job.dest.clone(), identity.clone());
        thread::spawn(move || loop {
            let until = Instant::now() + shared.host.tuning.save_every;
            let mut state = shared.lock();
            while let (false, Some(left)) =
                (state.stop, until.checked_duration_since(Instant::now()))
            {
                state = shared
                    .wake
                    .wait_timeout(state, left)
                    .unwrap_or_else(|e| e.into_inner())
                    .0;
            }
            let stop = state.stop;
            drop(state);
            if stop {
                return;
            }
            let _ = shared.save(&dest, &identity);
        })
    };

    let tuning = &host.tuning;
    let mut hash = Sha256::new();
    let mut hashed_to = 0u64;
    let mut buffer = vec![0u8; 1 << 20];
    let mut history: Vec<(Instant, u64)> = vec![(now, 0)];
    let mut last_report: Option<Instant> = None;
    let mut told_complete = false;
    let mut repaired = false;
    let result = loop {
        // 边下边算整包的哈希:从头连续的部分到哪就算到哪,下完时基本也算完了
        let (ready, complete, idle, fatal, mut snapshot) = {
            let state = shared.lock();
            let total = state.total.unwrap_or(0);
            let ready = state.done.first().filter(|s| s.0 == 0).map_or(0, |s| s.1);
            let complete = state.total.is_some() && ready >= total;
            let idle = state.last_byte.elapsed();
            let quiet = idle > Duration::from_secs(5)
                || (idle > Duration::from_secs(1)
                    && state.segments.iter().all(Option::is_none)
                    && state.single.is_none());
            let snapshot = Progress {
                stage: match (complete, state.started, quiet) {
                    (true, ..) => Stage::Checking,
                    (_, false, _) if idle < Duration::from_secs(5) => Stage::Connecting,
                    (_, _, true) => Stage::Reconnecting,
                    (_, false, _) => Stage::Connecting,
                    _ => Stage::Downloading,
                },
                done: shared.counted(&state),
                total: total.saturating_sub(length(&shared.skip)),
                fresh: state.fresh,
                bytes_per_second: 0,
            };
            (ready, complete, idle, state.fatal.clone(), snapshot)
        };
        let due = last_report.is_none_or(|at| at.elapsed() >= Duration::from_millis(200));
        if due || (complete && !told_complete) {
            told_complete = complete;
            last_report = Some(Instant::now());
            history.push((Instant::now(), snapshot.fresh));
            let from = history
                .iter()
                .position(|(at, _)| at.elapsed() <= Duration::from_secs(10))
                .unwrap_or(0);
            history.drain(..from);
            let (at, bytes) = history[0];
            let seconds = at.elapsed().as_secs_f64().max(0.2);
            snapshot.bytes_per_second = ((snapshot.fresh - bytes) as f64 / seconds) as u64;
            progress(&snapshot);
        }
        if let Some((trouble, detail)) = fatal {
            break Err((trouble, detail));
        }
        if hashed && hashed_to < ready {
            let mut budget = 32usize;
            let outcome = reader.seek(SeekFrom::Start(hashed_to)).and_then(|_| {
                while hashed_to < ready && budget > 0 {
                    let count = ((ready - hashed_to) as usize).min(buffer.len());
                    reader.read_exact(&mut buffer[..count])?;
                    hash.update(&buffer[..count]);
                    hashed_to += count as u64;
                    budget -= 1;
                }
                Ok(())
            });
            if let Err(err) = outcome {
                let fault = disk_fault(&err, "读回");
                break Err((Trouble::Disk, fault.reason));
            }
            continue;
        }
        if complete {
            let sound = match (&job.sha256, hashed) {
                (Some(want), true) => {
                    format!("{:x}", std::mem::take(&mut hash).finalize()).eq_ignore_ascii_case(want)
                }
                _ => false,
            };
            if sound || (!hashed && job.find_bad.is_none()) {
                break Ok(());
            }
            let bad = match job.find_bad.as_ref().map(|find| find(&mut reader)) {
                Some(Ok(bad)) if bad.is_empty() && !hashed => break Ok(()),
                Some(Ok(bad)) if !bad.is_empty() => Some(merge_spans(&bad)),
                _ => None,
            };
            (host.log)(&format!(
                "内容不对,{};{}",
                match &bad {
                    Some(bad) => format!("坏了 {} 字节", length(bad)),
                    None => "找不出坏在哪一段".to_string(),
                },
                if repaired {
                    "停下"
                } else {
                    "重新下这部分"
                }
            ));
            let mut state = shared.lock();
            state.done = match &bad {
                Some(bad) => state
                    .done
                    .iter()
                    .flat_map(|&span| missing(bad, span))
                    .collect(),
                None => shared.skip.clone(),
            };
            if repaired {
                break Err((
                    Trouble::Corrupt,
                    "重新下过一次,内容还是和发布的不一致".to_string(),
                ));
            }
            repaired = true;
            state.recheck = true;
            state.resolved = None;
            state.last_byte = Instant::now();
            hashed_to = 0;
            shared.wake.notify_all();
            continue;
        }
        if idle >= tuning.give_up {
            break Err((Trouble::Offline, shared.lock().last_fault.0.clone()));
        }
        let state = shared.lock();
        let _ = shared.wake.wait_timeout(state, Duration::from_millis(100));
    };

    shared.lock().stop = true;
    shared.wake.notify_all();
    let _ = saver.join();
    let outcome = result.and_then(|()| {
        let synced = shared.lock().file.sync_all();
        synced
            .and_then(|()| fs::rename(&part, &job.dest))
            .map_err(|err| {
                let fault = disk_fault(&err, "收尾");
                (fault.fatal.unwrap_or(Trouble::Disk), fault.reason)
            })
    });
    // 还卡在读里的工作线程握着这个文件,锁要自己放掉
    let _ = shared.lock().file.unlock();
    match outcome {
        Ok(()) => {
            let _ = fs::remove_file(state_path(&job.dest));
            if let Ok(folder) = File::open(folder) {
                let _ = folder.sync_all();
            }
            (host.log)("下载完成,内容核对无误");
            Ok(())
        }
        Err((trouble, detail)) => {
            {
                let state = shared.lock();
                error.done = shared.counted(&state);
                error.total = state
                    .total
                    .unwrap_or(error.total)
                    .saturating_sub(length(&shared.skip));
                error.via = state.last_fault.1.clone();
            }
            let _ = shared.save(&job.dest, &identity);
            error.trouble = match trouble {
                Trouble::DiskFull { .. } => Trouble::DiskFull {
                    need: error.total.saturating_sub(error.done) + job.extra_space,
                    free: (host.free_space)(folder).unwrap_or(0),
                },
                other => other,
            };
            error.detail = detail;
            Err(error)
        }
    }
}

#[cfg(test)]
mod tests;
