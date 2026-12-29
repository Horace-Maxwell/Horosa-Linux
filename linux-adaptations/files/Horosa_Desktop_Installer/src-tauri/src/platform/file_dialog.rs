//! 选一个文件。没有网络时要靠它把下好的运行环境交给星阙,所以必须弹得出来:rfd 在 Linux 上走桌面门户,
//! 门户没装或坏了就没有任何反应;这里直接用界面本来就依赖的 GTK 对话框。

use std::path::{Path, PathBuf};
use tauri::WebviewWindow;

pub(crate) async fn pick_file(
    window: &WebviewWindow,
    name: &str,
    folder: Option<&Path>,
) -> Option<PathBuf> {
    #[cfg(target_os = "linux")]
    {
        use gtk::prelude::*;
        let (send, mut receive) = tauri::async_runtime::channel(1);
        let (parent, name) = (window.clone(), name.to_string());
        let folder = folder.map(Path::to_path_buf);
        let shown = window.run_on_main_thread(move || {
            let dialog = gtk::FileChooserNative::new(
                None,
                parent.gtk_window().ok().as_ref(),
                gtk::FileChooserAction::Open,
                None,
                None,
            );
            let filter = gtk::FileFilter::new();
            filter.set_name(Some(&name));
            filter.add_pattern("*.gz");
            dialog.add_filter(filter);
            if let Some(folder) = folder {
                dialog.set_current_folder(folder);
            }
            gtk::glib::MainContext::default().spawn_local(async move {
                let answer = dialog.run_future().await;
                let chosen = (answer == gtk::ResponseType::Accept).then(|| dialog.filename());
                let _ = send.try_send(chosen.flatten());
                dialog.destroy();
            });
        });
        shown.ok()?;
        receive.recv().await?
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = window;
        let mut dialog = rfd::AsyncFileDialog::new().add_filter(name, &["gz"]);
        if let Some(folder) = folder {
            dialog = dialog.set_directory(folder);
        }
        Some(dialog.pick_file().await?.path().to_path_buf())
    }
}
