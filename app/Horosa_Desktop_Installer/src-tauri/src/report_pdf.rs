//! 报告 PDF:用一个不进任何窗口的系统网页视图排版,逐页导出成矢量 PDF(文字可选可搜)。
//!
//! 前端把整份报告排成固定大小的页块,这里只负责排版引擎:页面自己的脚本一律不执行,
//! 分页脚本由应用侧注入;不联网(页面自带内容安全策略,数据仓用一次性的)。
//! 视图只在主线程上建、用、释放;别的线程只传文字与字节。

use super::*;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReportPdfRequest {
    pub(crate) html: String,
    pub(crate) script: String,
    pub(crate) page_width: f64,
    pub(crate) page_height: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReportPdfResult {
    /// 每页一份单页 PDF(base64),由前端合成一份并补书签
    pub(crate) pages: Vec<String>,
    /// 分页脚本交回的 JSON 文字(页数、各标题所在页)
    pub(crate) info: String,
}

/// 一份报告最多排这么多页;超过说明内容或脚本出了错
pub(crate) const REPORT_PDF_MAX_PAGES: usize = 600;
/// 送进来的网页大小上限
pub(crate) const REPORT_PDF_MAX_HTML: usize = 48 * 1024 * 1024;

pub(crate) fn check_report_pdf_request(req: &ReportPdfRequest) -> std::result::Result<(), String> {
    if req.html.is_empty() || req.script.is_empty() {
        return Err("empty report".into());
    }
    if req.html.len() > REPORT_PDF_MAX_HTML {
        return Err("report too large".into());
    }
    let ok = |v: f64| v.is_finite() && (200.0..=4000.0).contains(&v);
    if !ok(req.page_width) || !ok(req.page_height) {
        return Err("bad page size".into());
    }
    Ok(())
}

/// 从分页脚本交回的 JSON 里取页数
pub(crate) fn report_page_count(info: &str) -> usize {
    serde_json::from_str::<serde_json::Value>(info)
        .ok()
        .and_then(|v| v.get("pages").and_then(|p| p.as_u64()))
        .unwrap_or(0) as usize
}

#[cfg(target_os = "macos")]
mod mac {
    use super::*;
    use block2::RcBlock;
    use objc2::rc::{Allocated, Retained};
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::{msg_send, Encode, Encoding};
    use std::cell::RefCell;
    use std::collections::HashMap;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::mpsc::{channel, Sender};
    use std::time::{Duration, Instant};

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Point {
        x: f64,
        y: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Size {
        w: f64,
        h: f64,
    }
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Rect {
        origin: Point,
        size: Size,
    }
    unsafe impl Encode for Point {
        const ENCODING: Encoding = Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for Size {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for Rect {
        const ENCODING: Encoding = Encoding::Struct("CGRect", &[Point::ENCODING, Size::ENCODING]);
    }
    fn rect(x: f64, y: f64, w: f64, h: f64) -> Rect {
        Rect {
            origin: Point { x, y },
            size: Size { w, h },
        }
    }

    thread_local! {
        // 只在主线程上有内容:视图不许跨线程
        static VIEWS: RefCell<HashMap<u64, Retained<AnyObject>>> = RefCell::new(HashMap::new());
    }
    static NEXT_ID: AtomicU64 = AtomicU64::new(1);

    fn view_of(id: u64) -> Option<Retained<AnyObject>> {
        VIEWS.with(|m| m.borrow().get(&id).cloned())
    }

    unsafe fn ns_string(text: &str) -> Option<Retained<AnyObject>> {
        let class = AnyClass::get(c"NSString")?;
        let raw: Allocated<AnyObject> = msg_send![class, alloc];
        // 4 = NSUTF8StringEncoding
        msg_send![raw, initWithBytes: text.as_ptr().cast::<std::ffi::c_void>(), length: text.len(), encoding: 4usize]
    }
    unsafe fn rust_string(obj: *mut AnyObject) -> Option<String> {
        let obj = obj.as_ref()?;
        let class = AnyClass::get(c"NSString")?;
        let is_text: bool = msg_send![obj, isKindOfClass: class];
        if !is_text {
            return None;
        }
        let p: *const std::os::raw::c_char = msg_send![obj, UTF8String];
        if p.is_null() {
            return None;
        }
        Some(std::ffi::CStr::from_ptr(p).to_string_lossy().into_owned())
    }

    unsafe fn open(id: u64, html: &str, w: f64, h: f64) -> Option<()> {
        let config_class = AnyClass::get(c"WKWebViewConfiguration")?;
        let config: Retained<AnyObject> = msg_send![config_class, new];
        let store_class = AnyClass::get(c"WKWebsiteDataStore")?;
        let store: Retained<AnyObject> = msg_send![store_class, nonPersistentDataStore];
        let _: () = msg_send![&*config, setWebsiteDataStore: &*store];
        // 页面自己的脚本不执行(应用侧注入的不受影响)
        let prefs: *mut AnyObject = msg_send![&*config, defaultWebpagePreferences];
        let prefs = prefs.as_ref()?;
        let _: () = msg_send![prefs, setAllowsContentJavaScript: false];
        let view_class = AnyClass::get(c"WKWebView")?;
        let raw: Allocated<AnyObject> = msg_send![view_class, alloc];
        let view: Option<Retained<AnyObject>> =
            msg_send![raw, initWithFrame: rect(0.0, 0.0, w, h), configuration: &*config];
        let view = view?;
        let text = ns_string(html)?;
        let none: *const AnyObject = std::ptr::null();
        let _nav: *mut AnyObject = msg_send![&*view, loadHTMLString: &*text, baseURL: none];
        VIEWS.with(|m| m.borrow_mut().insert(id, view));
        Some(())
    }

    unsafe fn eval(id: u64, script: &str, tx: Sender<Option<String>>) -> Option<()> {
        let view = view_of(id)?;
        let text = ns_string(script)?;
        let block = RcBlock::new(move |value: *mut AnyObject, _error: *mut AnyObject| {
            let _ = tx.send(unsafe { rust_string(value) });
        });
        let _: () = msg_send![&*view, evaluateJavaScript: &*text, completionHandler: &*block];
        Some(())
    }

    unsafe fn resize(id: u64, w: f64, h: f64) -> Option<()> {
        let view = view_of(id)?;
        let _: () = msg_send![&*view, setFrameSize: Size { w, h }];
        Some(())
    }

    unsafe fn page_pdf(id: u64, area: Rect, tx: Sender<Option<Vec<u8>>>) -> Option<()> {
        let view = view_of(id)?;
        let class = AnyClass::get(c"WKPDFConfiguration")?;
        let config: Retained<AnyObject> = msg_send![class, new];
        let _: () = msg_send![&*config, setRect: area];
        let block = RcBlock::new(move |data: *mut AnyObject, _error: *mut AnyObject| {
            let bytes = unsafe {
                data.as_ref().and_then(|d| {
                    let len: usize = msg_send![d, length];
                    let p: *const std::ffi::c_void = msg_send![d, bytes];
                    (!p.is_null() && len > 0)
                        .then(|| std::slice::from_raw_parts(p.cast::<u8>(), len).to_vec())
                })
            };
            let _ = tx.send(bytes);
        });
        let _: () =
            msg_send![&*view, createPDFWithConfiguration: &*config, completionHandler: &*block];
        Some(())
    }

    /// 视图一定在主线程上放掉,不论从哪条路退出
    struct Guard<'a> {
        app: &'a AppHandle,
        id: u64,
    }
    impl Drop for Guard<'_> {
        fn drop(&mut self) {
            let id = self.id;
            let _ = self.app.run_on_main_thread(move || {
                VIEWS.with(|m| m.borrow_mut().remove(&id));
            });
        }
    }

    pub(super) fn render(
        app: &AppHandle,
        req: ReportPdfRequest,
    ) -> std::result::Result<ReportPdfResult, String> {
        let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
        let deadline = Instant::now() + Duration::from_secs(90);
        let (w, h) = (req.page_width, req.page_height);
        let html = req.html;
        let (tx, rx) = channel();
        app.run_on_main_thread(move || {
            let _ = tx.send(unsafe { open(id, &html, w, h) }.is_some());
        })
        .map_err(|e| e.to_string())?;
        let _guard = Guard { app, id };
        if !rx.recv_timeout(Duration::from_secs(20)).unwrap_or(false) {
            return Err("cannot create the page renderer".into());
        }
        let run = |script: String| -> std::result::Result<Option<String>, String> {
            let (tx, rx) = channel();
            app.run_on_main_thread(move || unsafe {
                let back = tx.clone();
                if eval(id, &script, tx).is_none() {
                    let _ = back.send(None);
                }
            })
            .map_err(|e| e.to_string())?;
            rx.recv_timeout(Duration::from_secs(60))
                .map_err(|_| "the page renderer did not answer".to_string())
        };
        // 等页面与内嵌图片就绪
        loop {
            let state = run("(document.getElementById('src')&&document.readyState==='complete'&&[].every.call(document.images,function(i){return i.complete}))?'ready':'wait'".into())?;
            if state.as_deref() == Some("ready") {
                break;
            }
            if Instant::now() > deadline {
                return Err("the page did not finish loading".into());
            }
            std::thread::sleep(Duration::from_millis(25));
        }
        let info = run(req.script)?.ok_or("pagination failed")?;
        let count = report_page_count(&info);
        if count == 0 || count > REPORT_PDF_MAX_PAGES {
            return Err(format!("unexpected page count: {count}"));
        }
        // 视图拉到全部页的高度,再逐页取
        let (tx, rx) = channel();
        app.run_on_main_thread(move || {
            let _ = tx.send(unsafe { resize(id, w, h * count as f64) }.is_some());
        })
        .map_err(|e| e.to_string())?;
        if !rx.recv_timeout(Duration::from_secs(20)).unwrap_or(false) {
            return Err("cannot size the page renderer".into());
        }
        run("document.body.offsetHeight+''".into())?;
        let mut pages = Vec::with_capacity(count);
        for i in 0..count {
            let (tx, rx) = channel();
            app.run_on_main_thread(move || unsafe {
                let back = tx.clone();
                if page_pdf(id, rect(0.0, h * i as f64, w, h), tx).is_none() {
                    let _ = back.send(None);
                }
            })
            .map_err(|e| e.to_string())?;
            let bytes = rx
                .recv_timeout(Duration::from_secs(60))
                .ok()
                .flatten()
                .ok_or_else(|| format!("page {} failed", i + 1))?;
            pages.push(base64::Engine::encode(
                &base64::engine::general_purpose::STANDARD,
                bytes,
            ));
        }
        Ok(ReportPdfResult { pages, info })
    }
}

#[tauri::command]
pub(crate) async fn render_report_pdf_command(
    app: AppHandle,
    payload: ReportPdfRequest,
) -> std::result::Result<ReportPdfResult, String> {
    check_report_pdf_request(&payload)?;
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || mac::render(&app, payload))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(target_os = "linux")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            crate::platform::render_report_pdf(&app, payload)
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux")))]
    {
        let _ = app;
        Err("unsupported".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn req(html: &str, script: &str, w: f64, h: f64) -> ReportPdfRequest {
        ReportPdfRequest {
            html: html.into(),
            script: script.into(),
            page_width: w,
            page_height: h,
        }
    }

    #[test]
    fn request_needs_content_and_a_sane_page() {
        assert!(check_report_pdf_request(&req("<p>x</p>", "1", 794.0, 1123.0)).is_ok());
        assert!(check_report_pdf_request(&req("", "1", 794.0, 1123.0)).is_err());
        assert!(check_report_pdf_request(&req("<p>x</p>", "", 794.0, 1123.0)).is_err());
        for (w, h) in [
            (0.0, 1123.0),
            (794.0, -1.0),
            (f64::NAN, 1123.0),
            (794.0, f64::INFINITY),
            (199.0, 1123.0),
            (794.0, 4001.0),
        ] {
            assert!(check_report_pdf_request(&req("<p>x</p>", "1", w, h)).is_err());
        }
    }

    #[test]
    fn oversized_report_is_refused() {
        let big = "x".repeat(REPORT_PDF_MAX_HTML + 1);
        assert!(check_report_pdf_request(&req(&big, "1", 794.0, 1123.0)).is_err());
    }

    #[test]
    fn page_count_reads_the_script_answer() {
        assert_eq!(report_page_count(r#"{"pages":12,"marks":[]}"#), 12);
        assert_eq!(report_page_count(r#"{"pages":"12"}"#), 0);
        assert_eq!(report_page_count(r#"{"pages":-3}"#), 0);
        assert_eq!(report_page_count("not json"), 0);
        assert_eq!(report_page_count(""), 0);
    }
}
