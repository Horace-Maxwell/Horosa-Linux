//! 下载核心与壳的接线:走哪条路、日志写到哪、进度和失败怎么对人说;临时下载清扫。

use super::*;
use crate::download::{self, DownloadError, Host, Job, Stage, Trouble, Tuning};

pub(crate) fn ensure_dir(path: &Path) -> Result<()> {
    fs::create_dir_all(path).with_context(|| format!("mkdir -p {}", path.display()))
}

pub(crate) fn tmp_download_path(app_name: &str, suffix: &str) -> PathBuf {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_else(|_| Duration::from_secs(0))
        .as_secs();
    std::env::temp_dir().join(format!("{}-{}-{}", app_name, ts, suffix))
}

/// 下载日志写到这么大就换一份,旧的留一份。
const DOWNLOAD_LOG_LIMIT: u64 = 512 * 1024;

fn local_time_text() -> String {
    let now = unix_ts() as libc::time_t;
    let mut tm: libc::tm = unsafe { std::mem::zeroed() };
    unsafe { libc::localtime_r(&now, &mut tm) };
    format!(
        "{:04}-{:02}-{:02} {:02}:{:02}:{:02}",
        tm.tm_year + 1900,
        tm.tm_mon + 1,
        tm.tm_mday,
        tm.tm_hour,
        tm.tm_min,
        tm.tm_sec
    )
}

/// 每次重试、换路、失败的原因都记进 logs/download.log(诊断包带上整个 logs 目录)。
fn download_log(logs_dir: &Path) -> Arc<dyn Fn(&str) + Send + Sync> {
    let _ = fs::create_dir_all(logs_dir);
    let path = logs_dir.join("download.log");
    if fs::metadata(&path).is_ok_and(|meta| meta.len() > DOWNLOAD_LOG_LIMIT) {
        let _ = fs::rename(&path, logs_dir.join("download.old.log"));
    }
    let file = Mutex::new(File::options().append(true).create(true).open(path).ok());
    Arc::new(move |line| {
        if let Some(file) = file.lock().unwrap_or_else(|e| e.into_inner()).as_mut() {
            let _ = writeln!(file, "{} {line}", local_time_text());
        }
    })
}

pub(crate) fn download_host(logs_dir: &Path) -> Host {
    Host {
        routes: Arc::new(proxy_routes),
        free_space: available_disk_bytes,
        log: download_log(logs_dir),
        user_agent: format!("HorosaDesktop/{}", env!("CARGO_PKG_VERSION")),
        tuning: Tuning::default(),
    }
}

pub(crate) fn app_download_host(app: &AppHandle) -> Host {
    let data = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    download_host(&data.join("logs"))
}

/// 清单、发布信息这类小文件,整个读进内存。连不上时最多等 40 秒。
pub(crate) fn fetch_bytes(host: &Host, url: &str) -> std::result::Result<Vec<u8>, DownloadError> {
    static SERIAL: AtomicU64 = AtomicU64::new(0);
    let serial = SERIAL.fetch_add(1, Ordering::Relaxed);
    let name = format!("{}-{serial}-fetch", std::process::id());
    let dest = tmp_download_path(APP_NAME, &name);
    let mut host = host.clone();
    host.tuning.connections = 1;
    host.tuning.stall = host.tuning.stall.min(Duration::from_secs(12));
    host.tuning.give_up = host.tuning.give_up.min(Duration::from_secs(40));
    let outcome = download::download(&Job::new(url, &dest), &host, &mut |_| {});
    let data = fs::read(&dest).unwrap_or_default();
    let _ = fs::remove_file(&dest);
    download::discard_partial(&dest);
    outcome.map(|()| data)
}

fn eta_text(seconds: u64) -> String {
    match seconds {
        0..60 => format!("约剩 {} 秒", seconds),
        60..3600 => format!("约剩 {} 分 {} 秒", seconds / 60, seconds % 60),
        _ => format!("约剩 {} 小时 {} 分", seconds / 3600, seconds / 60 % 60),
    }
}

/// 一次进度怎么说。没有可信的百分比时第二个值是 false(界面显示「请稍候」)。
pub(crate) fn progress_text(label: &str, p: &download::Progress) -> (String, bool) {
    let mb = |bytes: u64| bytes / 1_048_576;
    let known = p.total > 0 && p.done > 0;
    let text = match p.stage {
        Stage::Connecting if known => {
            format!("{label}：正在连接，从已下载的 {} MB 接着下…", mb(p.done))
        }
        Stage::Connecting => format!("{label}：正在连接下载服务器…"),
        Stage::Reconnecting if known => {
            format!("{label}：正在重新连接，已下载的 {} MB 会保留", mb(p.done))
        }
        Stage::Reconnecting => format!("{label}：正在重新连接…"),
        Stage::Checking => format!("{label}：正在核对内容…"),
        Stage::Downloading if p.bytes_per_second > 0 && p.total > 0 => format!(
            "{label}：已下载 {}/{} MB · {:.1} MB/s · {}",
            mb(p.done),
            mb(p.total),
            p.bytes_per_second as f64 / 1_048_576.0,
            eta_text(p.total.saturating_sub(p.done) / p.bytes_per_second)
        ),
        Stage::Downloading => format!("{label}：已下载 {}/{} MB", mb(p.done), mb(p.total)),
    };
    (text, known)
}

/// 下载没成时对人说的话。
pub(crate) fn download_failure_text(label: &str, err: &DownloadError) -> String {
    let gb = |bytes: u64| format!("{:.1}", bytes as f64 / 1e9);
    match &err.trouble {
        Trouble::Offline => format!("{label}没有下完：连续几分钟收不到数据。"),
        Trouble::Gone(status) => {
            format!("{label}没有下完：下载地址上没有这个文件（HTTP {status}）。")
        }
        Trouble::DiskFull { need, free } => format!(
            "磁盘空间不够：需要 {} GB，现在只有 {} GB 可用，还差 {} GB。",
            gb(*need),
            gb(*free),
            gb(need.saturating_sub(*free))
        ),
        Trouble::Disk => format!("{label}没有下完：下载目录写不进去。"),
        Trouble::Corrupt => format!("{label}没有下完：重新下过一次，内容还是和发布的不一致。"),
        Trouble::CannotResume => {
            format!("{label}没有下完：当前网络不支持断点续传，又总是中途断开。")
        }
        Trouble::Busy => "另一个星阙正在下载同一个文件，等它下完再试。".to_string(),
    }
}

/// 只有内容不对才值得换一种下法;网络、磁盘的问题换了也一样。
pub(crate) fn is_wrong_content(err: &anyhow::Error) -> bool {
    match err.downcast_ref::<DownloadError>() {
        Some(err) => matches!(err.trouble, Trouble::Corrupt | Trouble::Gone(_)),
        None => true,
    }
}

/// 下载并把进度报给启动窗口:`band` 是这一步占的百分比区间。
pub(crate) fn download_with_progress(
    window: &WebviewWindow,
    job: &Job,
    band: (u8, u8),
    label: &str,
) -> Result<()> {
    let host = app_download_host(window.app_handle());
    let mut said: Option<(Stage, Instant)> = None;
    download::download(job, &host, &mut |p| {
        if said.is_some_and(|(stage, at)| stage == p.stage && at.elapsed().as_millis() < 900) {
            return;
        }
        said = Some((p.stage, Instant::now()));
        let (text, known) = progress_text(label, p);
        if known {
            let ratio = p.done as f64 / p.total as f64;
            let pct = band.0 as f64 + (band.1 - band.0) as f64 * ratio;
            emit_progress(window, pct as u8, &text);
        } else {
            emit_indeterminate_progress(window, band.0, &text);
        }
    })
    .map_err(|err| {
        let text = download_failure_text(label, &err);
        anyhow::Error::new(err).context(text)
    })?;
    emit_progress(window, band.1, label);
    Ok(())
}

/// 启动期 best-effort 清扫:更新下载的临时文件带时间戳后缀(每次新名),进程中途被杀时遗留
/// 在系统临时目录累积。删 24h 前的本应用模式文件;失败静默(清扫绝不影响启动)。
pub(crate) fn sweep_stale_tmp_downloads() {
    thread::spawn(|| {
        let tmp = std::env::temp_dir();
        let prefix = format!("{}-", APP_NAME);
        let cutoff = SystemTime::now() - Duration::from_secs(24 * 3600);
        if let Ok(entries) = fs::read_dir(&tmp) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if !name.starts_with(&prefix) {
                    continue;
                }
                let Ok(meta) = entry.metadata() else { continue };
                let Ok(modified) = meta.modified() else {
                    continue;
                };
                if modified < cutoff {
                    let path = entry.path();
                    let _ = if meta.is_dir() {
                        fs::remove_dir_all(&path)
                    } else {
                        fs::remove_file(&path)
                    };
                }
            }
        }
    });
}
