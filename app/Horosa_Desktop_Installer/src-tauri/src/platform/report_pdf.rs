//! 报告 PDF:离屏的 WebKitGTK 视图排版,经 GTK 的「打印到文件」出矢量 PDF。
//!
//! 约定与 macOS 版(report_pdf.rs)相同:页面自己的脚本不执行、不联网、不留数据,分页脚本由应用侧注入,页块大小固定。
//! 差别:所有页在同一份 PDF 里,前端合并时按页取。

use crate::*;
use javascriptcore::ValueExt;
use std::cell::RefCell;
use std::rc::Rc;
use std::sync::atomic::AtomicU64;
use webkit2gtk::{PrintOperation, PrintOperationExt, Settings, WebContext, WebView, WebViewExt};

const LIMIT: Duration = Duration::from_secs(120);
const READY: &str = "document.getElementById('src')&&document.readyState==='complete'&&[].every.call(document.images,function(i){return i.complete})?'ready':'wait'";
/// 一页正好一个页块。写进样式而不是靠高度凑:几十页累积的取整误差会把后面的页切歪
const PAGE_BREAKS: &str = "(function(){var s=document.createElement('style');s.textContent='@media print{.pg{break-after:page;break-inside:avoid}.pg:last-child{break-after:auto}}';document.head.appendChild(s);return 'ok'})()";

/// 离屏窗口不归任何人管,从哪条路退出都要拆掉
struct Offscreen(gtk::OffscreenWindow);
impl Drop for Offscreen {
    fn drop(&mut self) {
        use gtk::prelude::WidgetExtManual;
        unsafe { self.0.destroy() };
    }
}

// 接替它的 evaluate_javascript 要 WebKitGTK 2.40,最低系统上不保证有
#[allow(deprecated)]
async fn eval(view: &WebView, script: &str) -> Option<String> {
    let result = view.run_javascript_future(script).await.ok()?;
    let value = result.js_value()?;
    value.is_string().then(|| value.to_str().to_string())
}

async fn pause() {
    gtk::glib::timeout_future(Duration::from_millis(10)).await;
}

async fn render(
    req: ReportPdfRequest,
    dir: PathBuf,
) -> std::result::Result<ReportPdfResult, String> {
    use gtk::prelude::*;
    let deadline = Instant::now() + LIMIT;
    let (w, h) = (req.page_width, req.page_height);
    let settings = Settings::builder().enable_javascript_markup(false).build();
    let view = WebView::builder()
        .web_context(&WebContext::new_ephemeral())
        .settings(&settings)
        .build();
    let window = Offscreen(gtk::OffscreenWindow::new());
    window.0.set_default_size(w.ceil() as i32, h.ceil() as i32);
    window.0.add(&view);
    window.0.show_all();
    view.load_html(&req.html, None);
    while eval(&view, READY).await.as_deref() != Some("ready") {
        if Instant::now() > deadline {
            return Err("the page did not finish loading".into());
        }
        pause().await;
    }
    let info = eval(&view, &req.script).await.ok_or("pagination failed")?;
    let count = report_page_count(&info);
    if count == 0 || count > REPORT_PDF_MAX_PAGES {
        return Err(format!("unexpected page count: {count}"));
    }
    eval(&view, PAGE_BREAKS)
        .await
        .ok_or("cannot prepare the pages")?;

    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join("report.pdf");
    let printed = print(&view, (w, h), &file, deadline).await;
    let bytes = printed.and_then(|()| fs::read(&file).map_err(|e| e.to_string()));
    let _ = fs::remove_dir_all(&dir);
    Ok(ReportPdfResult {
        pages: vec![BASE64_STANDARD.encode(bytes?)],
        info,
    })
}

async fn print(
    view: &WebView,
    (w, h): (f64, f64),
    file: &Path,
    deadline: Instant,
) -> std::result::Result<(), String> {
    use gtk::Unit::Points;
    let settings = gtk::PrintSettings::new();
    // GTK 按名字找打印机,而这个名字是翻译过的
    let printer = gtk::glib::dgettext(Some("gtk30"), "Print to File");
    let uri = gtk::glib::filename_to_uri(file, None).map_err(|e| e.to_string())?;
    settings.set_printer(&printer);
    settings.set("output-uri", Some(&uri));
    settings.set("output-file-format", Some("pdf"));
    let page = gtk::PageSetup::new();
    // 96 像素 = 72 点
    let paper = gtk::PaperSize::new_custom("report", "report", w * 0.75, h * 0.75, Points);
    page.set_paper_size(&paper);
    page.set_top_margin(0.0, Points);
    page.set_bottom_margin(0.0, Points);
    page.set_left_margin(0.0, Points);
    page.set_right_margin(0.0, Points);

    let operation = PrintOperation::new(view);
    operation.set_print_settings(&settings);
    operation.set_page_setup(&page);
    let failure = Rc::new(RefCell::new(None));
    let done = Rc::new(std::cell::Cell::new(false));
    operation.connect_failed({
        let failure = failure.clone();
        move |_, error| *failure.borrow_mut() = Some(error.to_string())
    });
    operation.connect_finished({
        let done = done.clone();
        move |_| done.set(true)
    });
    operation.print();
    while !done.get() {
        if Instant::now() > deadline {
            return Err("printing did not finish".into());
        }
        pause().await;
    }
    let failure = failure.borrow_mut().take();
    failure.map_or(Ok(()), Err)
}

/// 在后台线程上调:视图只活在主线程,这里等结果。
pub(crate) fn render_report_pdf(
    app: &AppHandle,
    req: ReportPdfRequest,
) -> std::result::Result<ReportPdfResult, String> {
    static SEQ: AtomicU64 = AtomicU64::new(0);
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join(format!(
            "report-{}-{}",
            std::process::id(),
            SEQ.fetch_add(1, Ordering::Relaxed)
        ));
    let (tx, rx) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        gtk::glib::MainContext::default().spawn_local(async move {
            let _ = tx.send(render(req, dir).await);
        });
    })
    .map_err(|e| e.to_string())?;
    rx.recv_timeout(LIMIT + Duration::from_secs(10))
        .map_err(|_| "the page renderer did not answer".to_string())?
}
