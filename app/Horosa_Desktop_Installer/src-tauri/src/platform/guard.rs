//! 后端的看守。桌面崩溃、程序被强杀时没有机会收尾,Java 和 Python 会一直留着;
//! 看守读着一根管子,星阙不管怎么没的,系统都会把管子关上,它读到头就停掉启动脚本和两个后端。

use crate::*;
use std::os::unix::process::CommandExt;
use std::process::ChildStdin;

/// 每行是还在跑的启动脚本的进程号(空行 = 已跑完);quit = 正常收尾,不用管了
const WATCH: &str = r#"script=
while read -r line; do [ "$line" != quit ] || exit 0; script=$line; done
[ -z "$script" ] || kill "$script"
cd "$1" && exec /bin/bash "$2""#;

pub(super) struct Guard(ChildStdin);

impl Guard {
    /// 起不来就没有看守,不影响启动
    pub(super) fn start(paths: &RuntimePaths, (backend, chart): (u16, u16)) -> Option<Self> {
        let mut command = host_command("/bin/sh");
        command
            .args(["-c", WATCH, "horosa-guard"])
            .args([&paths.runtime_dir.join("Horosa-Web"), &paths.stop_script])
            .current_dir("/")
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            // 终端里按 Ctrl+C 会发给整个进程组,看守不能跟着没
            .process_group(0);
        apply_stop_ports_env(&mut command, Some((backend, chart, DEFAULT_FRONTEND_PORT)));
        let mut child = command.spawn().ok()?;
        let pipe = child.stdin.take()?;
        thread::spawn(move || child.wait());
        Some(Self(pipe))
    }

    pub(super) fn script_running(&mut self, pid: u32) {
        let _ = writeln!(self.0, "{pid}");
    }

    pub(super) fn script_finished(&mut self) {
        let _ = writeln!(self.0);
    }

    pub(super) fn dismiss(mut self) {
        let _ = writeln!(self.0, "quit");
    }
}
