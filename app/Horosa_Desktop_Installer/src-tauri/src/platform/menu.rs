//! 非 macOS 的菜单栏。GTK 菜单库(muda)不支持 macOS 那批系统自带项,建菜单时静默丢掉,
//! 「退出」就没了;这里把它们换成自己接事件的普通项,并去掉 Mac 专属项。

use crate::*;

pub(crate) const MENU_PLATFORM_QUIT: &str = "platform_quit";
pub(crate) const MENU_PLATFORM_CLOSE_WINDOW: &str = "platform_close_window";
pub(crate) const MENU_PLATFORM_FULLSCREEN: &str = "platform_fullscreen";
#[cfg(target_os = "linux")]
const MENU_PLATFORM_STANDBY: &str = "platform_standby";

/// 应用菜单的标题。macOS 由系统按应用名显示;Linux 的菜单栏画在窗口里,跟着界面显示语言走。
pub(crate) fn app_menu_title() -> String {
    if cfg!(target_os = "macos") {
        APP_NAME.to_string()
    } else {
        main_window_title()
    }
}

/// `build_menu` 建好的各菜单项(引用);字段与 ui_menu.rs 里的局部变量同名。上游加了新菜单项时这里要跟着加。
pub(crate) struct PlatformMenuItems<'a, R: Runtime> {
    pub(crate) preferences: &'a MenuItem<R>,
    pub(crate) check_updates: &'a MenuItem<R>,
    pub(crate) reinstall_runtime: &'a MenuItem<R>,
    pub(crate) restart_services: &'a MenuItem<R>,
    pub(crate) show_main_window: &'a MenuItem<R>,
    pub(crate) show_diagnostics: &'a MenuItem<R>,
    pub(crate) open_logs: &'a MenuItem<R>,
    pub(crate) open_data: &'a MenuItem<R>,
    pub(crate) open_runtime: &'a MenuItem<R>,
    pub(crate) reload_main: &'a MenuItem<R>,
    pub(crate) open_releases: &'a MenuItem<R>,
    pub(crate) zoom_in: &'a MenuItem<R>,
    pub(crate) zoom_out: &'a MenuItem<R>,
    pub(crate) zoom_reset: &'a MenuItem<R>,
    pub(crate) chart_new: &'a MenuItem<R>,
    pub(crate) chart_list: &'a MenuItem<R>,
    pub(crate) case_list: &'a MenuItem<R>,
    pub(crate) chart_save: &'a MenuItem<R>,
    pub(crate) palette: &'a MenuItem<R>,
    pub(crate) nav_back: &'a MenuItem<R>,
    pub(crate) nav_forward: &'a MenuItem<R>,
    pub(crate) ai_open: &'a MenuItem<R>,
    pub(crate) manual: &'a MenuItem<R>,
    pub(crate) shortcuts: &'a MenuItem<R>,
}

/// 非 macOS 的菜单栏(见上方说明)。返回 None = 本平台用上游原样的菜单(macOS)。
pub(crate) fn build_platform_menu<R: Runtime>(
    app: &tauri::AppHandle<R>,
    items: &PlatformMenuItems<'_, R>,
) -> Option<tauri::Result<Menu<R>>> {
    if cfg!(target_os = "macos") {
        return None;
    }
    Some(build_platform_menu_inner(app, items))
}

fn build_platform_menu_inner<R: Runtime>(
    app: &tauri::AppHandle<R>,
    i: &PlatformMenuItems<'_, R>,
) -> tauri::Result<Menu<R>> {
    let sep = || PredefinedMenuItem::separator(app);
    let quit = MenuItem::with_id(
        app,
        MENU_PLATFORM_QUIT,
        &shell_text("menu.quit"),
        true,
        Some("CmdOrCtrl+Q"),
    )?;
    let close_window = MenuItem::with_id(
        app,
        MENU_PLATFORM_CLOSE_WINDOW,
        &shell_text("menu.close_window"),
        true,
        Some("CmdOrCtrl+W"),
    )?;
    let fullscreen = MenuItem::with_id(
        app,
        MENU_PLATFORM_FULLSCREEN,
        &shell_text("menu.fullscreen"),
        true,
        Some("F11"),
    )?;

    #[cfg(target_os = "linux")]
    let standby = tauri::menu::CheckMenuItem::with_id(
        app,
        MENU_PLATFORM_STANDBY,
        linux_text("standby.menu", shell_script()),
        true,
        standby_enabled(),
        None::<&str>,
    )?;

    let app_menu = Submenu::with_items(
        app,
        app_menu_title(),
        true,
        &[
            &PredefinedMenuItem::about(app, Some(&shell_text("menu.about")), None)?,
            &sep()?,
            i.preferences,
            #[cfg(target_os = "linux")]
            &standby,
            &sep()?,
            i.check_updates,
            i.reinstall_runtime,
            i.restart_services,
            &sep()?,
            &quit,
        ],
    )?;
    let file_menu = Submenu::with_items(
        app,
        &shell_text("menu.file"),
        true,
        &[
            i.chart_new,
            i.chart_list,
            i.case_list,
            &sep()?,
            i.chart_save,
            &sep()?,
            i.show_main_window,
            i.show_diagnostics,
            &sep()?,
            i.open_runtime,
            i.open_logs,
            i.open_data,
            &sep()?,
            &close_window,
        ],
    )?;
    let edit_menu = Submenu::with_items(
        app,
        &shell_text("menu.edit"),
        true,
        &[
            &PredefinedMenuItem::cut(app, Some(&shell_text("menu.cut")))?,
            &PredefinedMenuItem::copy(app, Some(&shell_text("menu.copy")))?,
            &PredefinedMenuItem::paste(app, Some(&shell_text("menu.paste")))?,
            &PredefinedMenuItem::select_all(app, Some(&shell_text("menu.select_all")))?,
        ],
    )?;
    let view_menu = Submenu::with_items(
        app,
        &shell_text("menu.view"),
        true,
        &[
            i.palette,
            i.nav_back,
            i.nav_forward,
            i.ai_open,
            &sep()?,
            i.reload_main,
            &sep()?,
            i.zoom_in,
            i.zoom_out,
            i.zoom_reset,
            &sep()?,
            &fullscreen,
        ],
    )?;
    let help_menu = Submenu::with_items(
        app,
        &shell_text("menu.help"),
        true,
        &[i.manual, i.shortcuts, &sep()?, i.open_releases],
    )?;
    Menu::with_items(
        app,
        &[&app_menu, &file_menu, &edit_menu, &view_menu, &help_menu],
    )
}

/// 上面几条自接事件的菜单项。返回 true = 这个 id 是它们之一(已处理)。
pub(crate) fn handle_platform_menu_event(app: &AppHandle, id: &str) -> bool {
    let focused = || {
        app.webview_windows()
            .into_values()
            .find(|w| w.is_focused().unwrap_or(false))
            .or_else(|| app.get_webview_window(MAIN_WINDOW_LABEL))
    };
    match id {
        // 与 SIGTERM 同一条路:走正常退出流程,后端随之回收
        MENU_PLATFORM_QUIT => app.exit(0),
        MENU_PLATFORM_CLOSE_WINDOW => {
            if let Some(window) = focused() {
                let _ = window.close();
            }
        }
        MENU_PLATFORM_FULLSCREEN => {
            if let Some(window) = focused() {
                let on = window.is_fullscreen().unwrap_or(false);
                let _ = window.set_fullscreen(!on);
            }
        }
        #[cfg(target_os = "linux")]
        MENU_PLATFORM_STANDBY => toggle_standby(),
        _ => return false,
    }
    true
}
