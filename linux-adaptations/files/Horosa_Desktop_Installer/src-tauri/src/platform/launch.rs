//! 启动脚本与它拉起的后端。会话(AppState.session)要等引导全部做完才登记,在那之前退出就得靠这里的记录回收:
//! 否则启动脚本会在程序退出之后接着拉起 Java / Python,留成孤儿。

use super::guard::Guard;
use crate::*;
use std::process::Output;

/// 运行时路径与 (Java, Python) 端口
type Backends = (RuntimePaths, (u16, u16));

pub(super) struct Launch {
    exiting: bool,
    script: Option<u32>,
    pub(super) backends: Option<Backends>,
    guard: Option<Guard>,
}

static LAUNCH: Mutex<Launch> = Mutex::new(Launch {
    exiting: false,
    script: None,
    backends: None,
    guard: None,
});

pub(super) fn launch() -> std::sync::MutexGuard<'static, Launch> {
    LAUNCH.lock().unwrap_or_else(|e| e.into_inner())
}

/// 跑启动脚本并等它结束(同 `Command::output`);`ports` = (Java, Python)。程序已在退出时不再启动。
pub(crate) fn run_start_script(
    command: &mut Command,
    paths: &RuntimePaths,
    ports: (u16, u16),
) -> std::io::Result<Output> {
    let child = {
        let mut launch = launch();
        if launch.exiting {
            return Err(std::io::Error::other("app is exiting"));
        }
        if let Some(previous) = launch.guard.take() {
            previous.dismiss();
        }
        let mut guard = Guard::start(paths, ports);
        let child = command
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()?;
        if let Some(guard) = &mut guard {
            guard.script_running(child.id());
        }
        launch.guard = guard;
        launch.script = Some(child.id());
        launch.backends = Some((paths.clone(), ports));
        child
    };
    let output = child.wait_with_output();
    let mut launch = launch();
    launch.script = None;
    if let Some(guard) = &mut launch.guard {
        guard.script_finished();
    }
    if !matches!(&output, Ok(done) if done.status.success()) {
        launch.backends = None;
    }
    output
}

/// 程序正在退出:这时启动失败是被退出打断的,不算故障。
pub(crate) fn app_is_exiting() -> bool {
    launch().exiting
}

/// 退出时调:停掉还在跑的启动脚本,返回最近一次拉起(或正在拉起)的后端,由调用方回收。
pub(crate) fn abort_start_script() -> Option<Backends> {
    let (script, backends) = {
        let mut launch = launch();
        launch.exiting = true;
        if let Some(guard) = launch.guard.take() {
            guard.dismiss();
        }
        (launch.script.take(), launch.backends.take())
    };
    if let Some(pid) = script {
        let pid = pid as libc::pid_t;
        unsafe { libc::kill(pid, libc::SIGTERM) };
        // 等它真的停下再回收,免得回收完它又拉起一个
        for _ in 0..60 {
            if unsafe { libc::kill(pid, 0) } != 0 {
                break;
            }
            thread::sleep(Duration::from_millis(5));
        }
    }
    backends
}
