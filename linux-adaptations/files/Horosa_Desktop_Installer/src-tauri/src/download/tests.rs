//! 下载核心的规则:一台会按剧本出错的小服务器,把时限都调到毫秒级。真正打包出来的程序走 packaging/badnet/。

use super::*;
use std::net::{Shutdown, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};

#[derive(Default)]
struct Script {
    /// 每条连接传这么多正文就掐断
    cut_after: AtomicU64,
    /// 接下来这么多条连接接上后一声不吭
    silent: AtomicUsize,
    /// 接下来的请求依次回这些状态码
    status: Mutex<Vec<u16>>,
    /// 始终回这个状态码
    always: AtomicUsize,
    ignore_range: AtomicBool,
    /// 这个位置的字节是坏的;第二个值是还要坏几次
    bad: Mutex<Option<(u64, usize)>>,
    down: AtomicBool,
    wrong_total: AtomicBool,
    redirect: AtomicBool,
    etag: Mutex<String>,
    /// 每块之间停这么多毫秒
    slow: AtomicU64,
    sent: AtomicU64,
    requests: Mutex<Vec<(String, u64)>>,
}

struct Site {
    script: Arc<Script>,
    body: Arc<Mutex<Vec<u8>>>,
    url: String,
    dir: PathBuf,
}

fn payload(len: usize) -> Vec<u8> {
    let mut x = 0x2545_f491u32;
    (0..len)
        .map(|_| {
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            x as u8
        })
        .collect()
}

fn sum(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}

fn answer(mut stream: TcpStream, script: &Script, body: &Mutex<Vec<u8>>) -> Option<()> {
    let mut carried = 0u64;
    loop {
        let mut head = Vec::new();
        let mut byte = [0u8; 1];
        while !head.ends_with(b"\r\n\r\n") {
            if stream.read(&mut byte).ok()? == 0 {
                return None;
            }
            head.push(byte[0]);
        }
        if script.down.load(Ordering::SeqCst) {
            return None;
        }
        let less = |n: usize| n.checked_sub(1);
        if script
            .silent
            .try_update(Ordering::SeqCst, Ordering::SeqCst, less)
            .is_ok()
        {
            let _ = stream.read(&mut byte);
            return None;
        }
        let head = String::from_utf8_lossy(&head).to_string();
        let path = head.split(' ').nth(1).unwrap_or("").to_string();
        let range = head.lines().find_map(|line| {
            line.to_ascii_lowercase()
                .strip_prefix("range: bytes=")
                .map(str::to_string)
        });
        let data = body.lock().unwrap().clone();
        let total = data.len() as u64;
        let (mut start, mut end) = (0, total);
        if let Some(range) = &range {
            let (a, b) = range.split_once('-').unwrap();
            start = a.trim().parse().unwrap();
            end = b
                .trim()
                .parse::<u64>()
                .map_or(total, |last| last + 1)
                .min(total);
        }
        script.requests.lock().unwrap().push((path.clone(), start));
        let forced = match script.always.load(Ordering::SeqCst) as u16 {
            0 => {
                let mut queue = script.status.lock().unwrap();
                (!queue.is_empty()).then(|| queue.remove(0))
            }
            always => Some(always),
        };
        if let Some(status) = forced {
            write!(stream, "HTTP/1.1 {status} X\r\nContent-Length: 0\r\n\r\n").ok()?;
            continue;
        }
        if script.redirect.load(Ordering::SeqCst) && !path.starts_with("/cdn") {
            write!(
                stream,
                "HTTP/1.1 302 X\r\nLocation: /cdn{path}\r\nContent-Length: 0\r\n\r\n"
            )
            .ok()?;
            continue;
        }
        let ranged = range.is_some() && !script.ignore_range.load(Ordering::SeqCst);
        if !ranged {
            (start, end) = (0, total);
        }
        let shown = total + script.wrong_total.load(Ordering::SeqCst) as u64;
        let etag = script.etag.lock().unwrap().clone();
        write!(
            stream,
            "HTTP/1.1 {} X\r\nContent-Length: {}\r\nETag: \"{etag}\"\r\n",
            if ranged { 206 } else { 200 },
            end - start
        )
        .ok()?;
        if ranged {
            write!(
                stream,
                "Content-Range: bytes {start}-{}/{shown}\r\n",
                end - 1
            )
            .ok()?;
        }
        stream.write_all(b"\r\n").ok()?;
        let mut at = start;
        while at < end {
            let cut = script.cut_after.load(Ordering::SeqCst);
            let mut count = (end - at).min(16 * 1024);
            if cut > 0 {
                count = count.min(cut.saturating_sub(carried));
                if count == 0 {
                    return None;
                }
            }
            if script.down.load(Ordering::SeqCst) {
                return None;
            }
            let mut piece = data[at as usize..(at + count) as usize].to_vec();
            if let Some((place, times)) = script.bad.lock().unwrap().as_mut() {
                if *times > 0 && (at..at + count).contains(place) {
                    piece[(*place - at) as usize] ^= 0xff;
                    *times -= 1;
                }
            }
            thread::sleep(Duration::from_millis(script.slow.load(Ordering::SeqCst)));
            stream.write_all(&piece).ok()?;
            script.sent.fetch_add(count, Ordering::SeqCst);
            at += count;
            carried += count;
        }
    }
}

impl Site {
    fn new(name: &str, body: Vec<u8>) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/file.bin", listener.local_addr().unwrap());
        let script = Arc::new(Script::default());
        *script.etag.lock().unwrap() = "v1".into();
        let body = Arc::new(Mutex::new(body));
        let (shared, content) = (script.clone(), body.clone());
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let (script, content) = (shared.clone(), content.clone());
                thread::spawn(move || {
                    let closing = stream.try_clone();
                    answer(stream, &script, &content);
                    let _ = closing.map(|s| s.shutdown(Shutdown::Both));
                });
            }
        });
        let dir = std::env::temp_dir().join(format!("horosa-dl-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        Site {
            script,
            body,
            url,
            dir,
        }
    }

    fn dest(&self) -> PathBuf {
        self.dir.join("file.bin")
    }

    fn job(&self) -> Job<'static> {
        let body = self.body.lock().unwrap();
        Job {
            size: Some(body.len() as u64),
            sha256: Some(sum(&body)),
            ..Job::new(&self.url, &self.dest())
        }
    }

    fn check(&self) {
        assert_eq!(
            sum(&fs::read(self.dest()).unwrap()),
            sum(&self.body.lock().unwrap())
        );
        assert!(!part_path(&self.dest()).exists() && !state_path(&self.dest()).exists());
    }

    fn sent(&self) -> u64 {
        self.script.sent.load(Ordering::SeqCst)
    }
}

impl Drop for Site {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.dir);
    }
}

fn host() -> Host {
    Host {
        routes: Arc::new(|_| vec![Route::direct()]),
        free_space: |_| Some(u64::MAX),
        log: Arc::new(|_| {}),
        user_agent: "test".into(),
        tuning: Tuning {
            block: 64 * 1024,
            connections: 4,
            stall: Duration::from_millis(400),
            give_up: Duration::from_millis(1500),
            backoff: (Duration::from_millis(20), Duration::from_millis(80)),
            save_every: Duration::from_millis(50),
        },
    }
}

fn run(job: &Job) -> Result<(), DownloadError> {
    download(job, &host(), &mut |_| {})
}

const MB: usize = 1 << 20;

#[test]
fn spans_merge_and_find_gaps() {
    let mut spans = Vec::new();
    for span in [(10, 20), (30, 40), (0, 5), (5, 10), (18, 31), (50, 50)] {
        add_span(&mut spans, span);
    }
    assert_eq!(spans, [(0, 40)]);
    assert_eq!(
        missing(&[(2, 4), (6, 8)], (0, 10)),
        [(0, 2), (4, 6), (8, 10)]
    );
    assert_eq!(missing(&[(0, 4)], (4, 6)), [(4, 6)]);
    assert!(missing(&[(0, 9)], (2, 6)).is_empty());
}

#[test]
fn healthy_network_uses_several_connections_and_no_extra_bytes() {
    let site = Site::new("ok", payload(3 * MB));
    site.script.slow.store(1, Ordering::SeqCst);
    let mut last = 0;
    download(&site.job(), &host(), &mut |p| {
        assert!(p.done >= last, "进度倒退");
        last = p.done;
    })
    .unwrap();
    site.check();
    // 尾段换人时,对方已经发进缓冲区的那点会作废
    assert!(
        site.sent() < 3 * MB as u64 * 130 / 100,
        "多传了 {}",
        site.sent()
    );
}

#[test]
fn unknown_size_and_empty_file() {
    let site = Site::new("unknown", payload(300_000));
    run(&Job::new(&site.url, &site.dest())).unwrap();
    site.check();
    let site = Site::new("short", payload(10));
    run(&Job::new(&site.url, &site.dest())).unwrap();
    site.check();
}

#[test]
fn cut_again_and_again_never_starts_over() {
    let site = Site::new("cut", payload(4 * MB));
    site.script.cut_after.store(70_000, Ordering::SeqCst);
    run(&site.job()).unwrap();
    site.check();
    assert!(
        site.sent() < 4 * MB as u64 * 105 / 100,
        "多传了 {}",
        site.sent()
    );
}

#[test]
fn silent_connections_are_replaced() {
    let site = Site::new("silent", payload(MB));
    site.script.silent.store(4, Ordering::SeqCst);
    let began = Instant::now();
    run(&site.job()).unwrap();
    site.check();
    assert!(began.elapsed() < Duration::from_millis(1400));
}

#[test]
fn offline_keeps_what_was_downloaded_and_the_next_run_continues() {
    let site = Site::new("offline", payload(4 * MB));
    site.script.slow.store(15, Ordering::SeqCst);
    let script = site.script.clone();
    let mut stages = Vec::new();
    let error = download(&site.job(), &host(), &mut |p| {
        if p.done > MB as u64 {
            script.down.store(true, Ordering::SeqCst);
        }
        stages.push(p.stage);
    })
    .unwrap_err();
    assert_eq!(error.trouble, Trouble::Offline);
    assert!(stages.contains(&Stage::Reconnecting));
    let kept = partial_bytes(&site.dest());
    assert!(
        kept > MB as u64 && kept == error.done,
        "{kept} {}",
        error.done
    );
    site.script.down.store(false, Ordering::SeqCst);
    site.script.sent.store(0, Ordering::SeqCst);
    run(&site.job()).unwrap();
    site.check();
    assert!(site.sent() <= 4 * MB as u64 - kept + MB as u64);
}

#[test]
fn a_part_without_a_trustworthy_state_is_not_reused() {
    let site = Site::new("torn", payload(MB));
    // 只有数据没有状态:断电时没来得及落盘的那种
    fs::write(part_path(&site.dest()), vec![0u8; MB / 2]).unwrap();
    run(&site.job()).unwrap();
    site.check();
    // 状态说有的比文件还长
    fs::remove_file(site.dest()).unwrap();
    fs::write(part_path(&site.dest()), vec![0u8; 10]).unwrap();
    let saved = Saved {
        total: MB as u64,
        identity: site.job().sha256.unwrap(),
        done: vec![(0, 5000)],
    };
    fs::write(
        state_path(&site.dest()),
        serde_json::to_vec(&saved).unwrap(),
    )
    .unwrap();
    run(&site.job()).unwrap();
    site.check();
}

#[test]
fn a_refused_range_request_does_not_lose_anything() {
    let site = Site::new("refused", payload(3 * MB));
    site.script.cut_after.store(500_000, Ordering::SeqCst);
    *site.script.status.lock().unwrap() = vec![503, 403, 429, 500, 404];
    run(&site.job()).unwrap();
    site.check();
    assert!(
        site.sent() < 3 * MB as u64 * 130 / 100,
        "多传了 {}",
        site.sent()
    );
}

#[test]
fn a_server_without_range_still_finishes_even_when_cut() {
    let site = Site::new("norange", payload(MB));
    site.script.ignore_range.store(true, Ordering::SeqCst);
    site.script.cut_after.store(700_000, Ordering::SeqCst);
    site.script.slow.store(3, Ordering::SeqCst);
    let script = site.script.clone();
    download(&site.job(), &host(), &mut |p| {
        if p.done > 600_000 {
            script.cut_after.store(0, Ordering::SeqCst);
        }
    })
    .unwrap();
    site.check();
    // 总在同一处断开、又不能续传:说清楚,不无限重来
    let site = Site::new("norange2", payload(MB));
    site.script.ignore_range.store(true, Ordering::SeqCst);
    site.script.cut_after.store(300_000, Ordering::SeqCst);
    assert_eq!(run(&site.job()).unwrap_err().trouble, Trouble::CannotResume);
}

#[test]
fn a_missing_file_is_reported_quickly() {
    let site = Site::new("gone", payload(1000));
    site.script.always.store(404, Ordering::SeqCst);
    let began = Instant::now();
    assert_eq!(run(&site.job()).unwrap_err().trouble, Trouble::Gone(404));
    assert!(began.elapsed() < Duration::from_millis(1000));
}

#[test]
fn a_wrong_length_never_gets_mixed_in() {
    let site = Site::new("length", payload(MB));
    site.script.wrong_total.store(true, Ordering::SeqCst);
    assert_eq!(run(&site.job()).unwrap_err().trouble, Trouble::Offline);
    assert!(!site.dest().exists());
    site.script.wrong_total.store(false, Ordering::SeqCst);
    run(&site.job()).unwrap();
    site.check();
}

#[test]
fn damaged_content_is_refetched_once_then_reported() {
    let body = payload(2 * MB);
    let good = body.clone();
    let find_bad = move |file: &mut File| -> io::Result<Vec<Span>> {
        let mut data = Vec::new();
        file.seek(SeekFrom::Start(0))?;
        file.read_to_end(&mut data)?;
        Ok((0..data.len() / 1024)
            .filter(|i| data[i * 1024..(i + 1) * 1024] != good[i * 1024..(i + 1) * 1024])
            .map(|i| (i as u64 * 1024, (i as u64 + 1) * 1024))
            .collect())
    };
    // 坏一次:只补坏的那一小段
    let site = Site::new("bad1", body.clone());
    *site.script.bad.lock().unwrap() = Some((1_500_000, 1));
    let mut job = site.job();
    job.find_bad = Some(Box::new(find_bad.clone()));
    run(&job).unwrap();
    site.check();
    assert!(site.sent() < 3 * MB as u64, "多传了 {}", site.sent());
    // 一直坏:停下说明,不留下成品
    let site = Site::new("bad2", body.clone());
    *site.script.bad.lock().unwrap() = Some((1_500_000, usize::MAX));
    let mut job = site.job();
    job.find_bad = Some(Box::new(find_bad));
    let error = run(&job).unwrap_err();
    assert_eq!(error.trouble, Trouble::Corrupt);
    assert!(!site.dest().exists());
    assert!(error.done < 2 * MB as u64);
    // 不知道坏在哪:整个重来一次
    let site = Site::new("bad3", body);
    *site.script.bad.lock().unwrap() = Some((10, 1));
    run(&site.job()).unwrap();
    site.check();
}

#[test]
fn only_the_wanted_spans_are_fetched() {
    let body = payload(3 * MB);
    let site = Site::new("sparse", body.clone());
    let want = vec![
        (10, 5000),
        (MB as u64, 2 * MB as u64),
        (3 * MB as u64 - 7, 3 * MB as u64),
    ];
    let need = length(&want);
    let mut job = site.job();
    job.sha256 = None;
    job.want = Some(want.clone());
    let mut seen = (0, 0);
    download(&job, &host(), &mut |p| seen = (p.done, p.total)).unwrap();
    assert_eq!(seen, (need, need));
    let got = fs::read(site.dest()).unwrap();
    for (a, b) in want {
        assert_eq!(got[a as usize..b as usize], body[a as usize..b as usize]);
    }
    assert!(site.sent() < need + 100_000, "多传了 {}", site.sent());
}

#[test]
fn redirected_address_is_reused_and_dropped_after_an_error() {
    let site = Site::new("redirect", payload(2 * MB));
    site.script.redirect.store(true, Ordering::SeqCst);
    site.script.cut_after.store(900_000, Ordering::SeqCst);
    run(&site.job()).unwrap();
    site.check();
    let requests = site.script.requests.lock().unwrap();
    let origin = requests.iter().filter(|r| !r.0.starts_with("/cdn")).count();
    assert!(origin >= 5, "出错后要回原地址重新取:{origin}");
    // 每次从原地址出发都带来一次临时地址的请求;多出来的就是复用
    let temporary = requests.len() - origin;
    assert!(temporary > origin, "没有复用临时地址:{origin}/{temporary}");
}

#[test]
fn a_replaced_file_without_hash_starts_clean() {
    let site = Site::new("etag", payload(2 * MB));
    site.script.slow.store(15, Ordering::SeqCst);
    let script = site.script.clone();
    let job = Job::new(&site.url, &site.dest());
    download(&job, &host(), &mut |p| {
        if p.done > MB as u64 {
            script.down.store(true, Ordering::SeqCst);
        }
    })
    .unwrap_err();
    assert!(partial_bytes(&site.dest()) > 0);
    site.body.lock().unwrap().reverse();
    *site.script.etag.lock().unwrap() = "v2".into();
    site.script.down.store(false, Ordering::SeqCst);
    run(&job).unwrap();
    site.check();
}

#[test]
fn space_is_checked_before_connecting_and_a_second_download_is_refused() {
    let site = Site::new("space", payload(MB));
    let mut job = site.job();
    job.extra_space = 5000;
    let mut tight = host();
    tight.free_space = |_| Some(1000);
    let error = download(&job, &tight, &mut |_| {}).unwrap_err();
    assert_eq!(
        error.trouble,
        Trouble::DiskFull {
            need: MB as u64 + 5000,
            free: 1000
        }
    );
    assert!(site.script.requests.lock().unwrap().is_empty());
    let held = File::create(part_path(&site.dest())).unwrap();
    held.try_lock().unwrap();
    assert_eq!(run(&job).unwrap_err().trouble, Trouble::Busy);
}

#[test]
fn a_finished_file_is_not_downloaded_again() {
    let site = Site::new("done", payload(MB));
    run(&site.job()).unwrap();
    site.script.sent.store(0, Ordering::SeqCst);
    run(&site.job()).unwrap();
    assert_eq!(site.sent(), 0);
}

#[test]
fn a_dead_route_gives_way_to_the_next_one() {
    let site = Site::new("route", payload(MB));
    let mut host = host();
    host.routes = Arc::new(|_| {
        vec![
            Route {
                proxy: Some("http://127.0.0.1:9".into()),
                via: "坏代理".into(),
            },
            Route::direct(),
        ]
    });
    download(&site.job(), &host, &mut |_| {}).unwrap();
    site.check();
}
