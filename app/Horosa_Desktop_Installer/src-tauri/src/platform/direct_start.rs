//! 日常启动时主窗口直接开在主界面上。上游的次序是先开启动页、引导到一半再跳转;WebKitGTK 跨来源跳转要换一个网页进程,
//! 白付一次进程启动。这里在建窗之前就起好静态服务器、定好三个端口,引导线程接着用。
//! 任何一条不满足(没装好、要更新、上次没起来、刚更新完)都走原来的次序。

use crate::*;

pub(crate) struct DirectStart {
    pub(crate) web_port: u16,
    pub(crate) backend_port: u16,
    pub(crate) chart_port: u16,
    pub(crate) shutdown: Arc<AtomicBool>,
    #[cfg(target_os = "linux")]
    frontend_dir: PathBuf,
}

static PLANNED: Mutex<Option<DirectStart>> = Mutex::new(None);

/// 主窗口开在哪个地址上。只有本进程第一次建主窗口时可能直接给主界面,重建的窗口一律从启动页起。
pub(crate) fn main_window_url(app: &AppHandle) -> WebviewUrl {
    #[cfg(target_os = "linux")]
    {
        static TRIED: AtomicBool = AtomicBool::new(false);
        if !TRIED.swap(true, Ordering::SeqCst) {
            if let Some((plan, url)) = plan(app) {
                *PLANNED.lock().unwrap_or_else(|e| e.into_inner()) = Some(plan);
                return WebviewUrl::External(url);
            }
        }
    }
    let _ = app;
    WebviewUrl::App("index.html".into())
}

/// 引导线程取走计划。引导选定的前端目录与建窗时不同(换了运行时)就作废,照原来的次序重来。
pub(crate) fn take_direct_start(frontend_dir: &Path) -> Option<DirectStart> {
    let plan = PLANNED.lock().unwrap_or_else(|e| e.into_inner()).take()?;
    #[cfg(target_os = "linux")]
    if plan.frontend_dir != frontend_dir {
        plan.shutdown.store(true, Ordering::Relaxed);
        return None;
    }
    let _ = frontend_dir;
    Some(plan)
}

#[cfg(target_os = "linux")]
fn plan(app: &AppHandle) -> Option<(DirectStart, tauri::Url)> {
    if std::env::var_os("HOROSA_EARLY_NAV").is_some_and(|v| v == "0")
        || update_complete_marker_path(app).ok()?.exists()
        || launch_health_read(&launch_health_path(app)?).pending_starts > 0
    {
        return None;
    }
    let paths = resolve_runtime_paths(app).ok()?;
    let version = read_runtime_manifest(&paths)?.version;
    if version != load_release_config(app).ok()?.runtime_version
        || !runtime_fast_path_allowed(&paths.runtime_dir)
    {
        return None;
    }
    ledger_init(&paths.logs_dir);
    let web_port = choose_port_with_preference(DEFAULT_FRONTEND_PORT).ok()?;
    let (backend_port, chart_port) = (choose_free_port().ok()?, choose_free_port().ok()?);
    let shutdown = Arc::new(AtomicBool::new(false));
    start_static_server(paths.frontend_dir.clone(), web_port, shutdown.clone()).ok()?;
    note_runtime_version_for_url(&version);
    let url = with_shell_params(
        &early_nav_url(web_port, backend_port, chart_port, false),
        load_preferences(app).zoom_level,
    );
    let url = tauri::Url::parse(&url).ok()?;
    let plan = DirectStart {
        web_port,
        backend_port,
        chart_port,
        shutdown,
        frontend_dir: paths.frontend_dir,
    };
    Some((plan, url))
}
