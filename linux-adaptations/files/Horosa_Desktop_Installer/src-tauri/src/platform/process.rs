//! 起宿主系统的程序,以及本程序自己的路径。

#[cfg(target_os = "linux")]
use super::environment::restore_host_env;
use crate::*;

/// 起一个宿主系统的子进程。AppImage 的 AppRun 会塞进一批指向包内旧库的环境变量
/// (LD_LIBRARY_PATH、PYTHONHOME……),原样传下去宿主程序会加载错库;这里先剔掉。
pub(crate) fn host_command(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(target_os = "linux")]
    {
        if let Some(appdir) = std::env::var_os("APPDIR") {
            scrub_appimage_env(&mut command, Path::new(&appdir));
        }
        restore_host_env(&mut command);
    }
    command
}

#[cfg(target_os = "linux")]
fn scrub_appimage_env(command: &mut Command, appdir: &Path) {
    const PATH_LISTS: &[&str] = &[
        "PATH",
        "LD_LIBRARY_PATH",
        "XDG_DATA_DIRS",
        "PYTHONPATH",
        "PERLLIB",
        "GI_TYPELIB_PATH",
        "QT_PLUGIN_PATH",
        "GST_PLUGIN_SYSTEM_PATH",
        "GST_PLUGIN_SYSTEM_PATH_1_0",
    ];
    const APPIMAGE_ONLY: &[&str] = &[
        "PYTHONHOME",
        "APPDIR",
        "GSETTINGS_SCHEMA_DIR",
        "GTK_DATA_PREFIX",
        "GTK_THEME",
        "GTK_EXE_PREFIX",
        "GTK_PATH",
        "GTK_IM_MODULE_FILE",
        "GDK_PIXBUF_MODULE_FILE",
        "GIO_EXTRA_MODULES",
        "GDK_BACKEND",
    ];
    for var in PATH_LISTS {
        let Some(value) = std::env::var_os(var) else {
            continue;
        };
        let kept: Vec<PathBuf> = std::env::split_paths(&value)
            .filter(|p| !p.as_os_str().is_empty() && !p.starts_with(appdir))
            .collect();
        match std::env::join_paths(&kept) {
            Ok(joined) if !kept.is_empty() => command.env(var, joined),
            _ => command.env_remove(var),
        };
    }
    for var in APPIMAGE_ONLY {
        command.env_remove(var);
    }
}

/// `cp` 复制整棵树的参数:文件系统支持写时复制(APFS / btrfs / xfs)就秒级、零空间,否则普通拷贝;权限、时间、链接照原样。
#[cfg(target_os = "macos")]
pub(crate) const CLONE_DIR_ARGS: &[&str] = &["-Rc"];
#[cfg(not(target_os = "macos"))]
pub(crate) const CLONE_DIR_ARGS: &[&str] = &["-a", "--reflink=auto"];

/// 起一个不等结果的子进程;退出后由后台线程回收,不留僵尸进程。
pub(crate) fn spawn_detached(command: &mut Command) -> std::io::Result<()> {
    let mut child = command.spawn()?;
    thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

/// 用系统默认程序打开 URL 或文件。参数由调用方校验,作独立 arg 传入,不经 shell。
pub(crate) fn system_open(target: impl AsRef<std::ffi::OsStr>) -> std::io::Result<()> {
    let program = if cfg!(target_os = "macos") {
        "open"
    } else {
        "xdg-open"
    };
    spawn_detached(
        host_command(program)
            .arg(target)
            .stdout(Stdio::null())
            .stderr(Stdio::null()),
    )
}

/// 在文件管理器里显示某个文件(Linux 没有通用的「选中它」,打开所在目录)。
pub(crate) fn reveal_in_file_manager(path: &Path) {
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("/usr/bin/open")
            .arg("-R")
            .arg(path)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = system_open(path.parent().unwrap_or(path));
    }
}

/// 写进终端命令、外部客户端配置里的本程序路径。AppImage 里 current_exe 是本次运行的临时挂载点,
/// 退出就没了,要用 AppImage 文件自己的路径。
pub(crate) fn own_executable() -> std::io::Result<PathBuf> {
    let exe = std::env::current_exe()?;
    #[cfg(target_os = "linux")]
    if let Some(image) = appimage_file(
        &exe,
        std::env::var_os("APPDIR").as_deref().map(Path::new),
        std::env::var_os("APPIMAGE").as_deref().map(Path::new),
    ) {
        return Ok(image);
    }
    Ok(exe)
}

/// 变量可能是从别的 AppImage(比如它开的终端)继承来的:只有本程序确实在 APPDIR 里才算数。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn appimage_file(
    exe: &Path,
    appdir: Option<&Path>,
    image: Option<&Path>,
) -> Option<PathBuf> {
    let appdir = appdir?.canonicalize().ok()?;
    let image = image.filter(|p| p.is_absolute() && p.is_file())?;
    exe.canonicalize()
        .ok()?
        .starts_with(appdir)
        .then(|| image.to_path_buf())
}
