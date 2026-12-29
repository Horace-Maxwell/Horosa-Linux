//! 运行时安装与从缓存归档自愈。

use super::*;
use crate::download::runtime_pack::{self, Reuse, RuntimeAsset, RuntimeIndex};
use crate::download::{self, Job};

fn recover_runtime_from_cached_archives(
    window: &WebviewWindow,
    config: &ReleaseConfig,
    candidates: &[PathBuf],
    dest_root: &Path,
    recovered_runtime_dir: &Path,
    progress_step: &str,
    recovered_step: &str,
    start_status_prefix: &str,
    success_status: &str,
) -> Result<()> {
    emit_launcher_state(window, &build_repair_in_progress_state());
    emit_mode(window, "repair");
    emit_progress(window, 18, progress_step);

    let mut last_err = None;
    for archive in candidates {
        // 归档会被解压进本账户的运行目录并执行:别的账户能写的位置 / 与安装记录 sha 不符的一律不用
        if let Err(why) = cached_archive_trust(archive) {
            emit_status(
                window,
                &format!("跳过本地缓存归档 {}:{}", archive.display(), why),
            );
            last_err = Some(anyhow!(
                "untrusted runtime archive {}: {}",
                archive.display(),
                why
            ));
            continue;
        }
        match archive_runtime_version(&archive) {
            Ok(version) if version.trim() != config.runtime_version.trim() => {
                emit_status(
                    window,
                    &format!(
                        "跳过本地缓存归档 {}：版本 {} 与当前要求的 {} 不一致。",
                        archive.display(),
                        version.trim(),
                        config.runtime_version
                    ),
                );
                last_err = Some(anyhow!(
                    "runtime archive {} has version {}, expected {}",
                    archive.display(),
                    version.trim(),
                    config.runtime_version
                ));
                continue;
            }
            Ok(_) => {}
            Err(err) => {
                last_err = Some(err);
                continue;
            }
        }
        emit_status(
            window,
            &format!("{}：{}", start_status_prefix, archive.display()),
        );
        match extract_runtime_archive(&archive, dest_root) {
            Ok(()) => {
                if runtime_matches_expected(recovered_runtime_dir, &config.runtime_version) {
                    emit_progress(window, 36, recovered_step);
                    emit_status(window, success_status);
                    return Ok(());
                }
                last_err = Some(anyhow!(
                    "runtime recovered from {} into {} but still not usable",
                    archive.display(),
                    recovered_runtime_dir.display()
                ));
            }
            Err(err) => {
                last_err = Some(err);
            }
        }
    }

    if let Some(err) = last_err {
        return Err(err);
    }
    Err(anyhow!("no cached runtime archive candidates were usable"))
}

fn recover_shared_runtime_from_cached_offline_assets(
    app: &AppHandle,
    window: &WebviewWindow,
    config: &ReleaseConfig,
) -> Result<Option<RuntimePaths>> {
    // 共享运行环境只给安装它的账户写:本账户只读时不去修它,交给下面的「恢复当前用户本机组件」
    if !path_writable_by_current_user(&shared_runtime_root()) {
        return Ok(None);
    }
    let candidates = local_runtime_archive_candidates(app, config)?;
    if candidates.is_empty() {
        return Ok(None);
    }
    recover_runtime_from_cached_archives(
        window,
        config,
        &candidates,
        &shared_runtime_root(),
        &shared_runtime_dir(),
        "恢复共享本机组件",
        "已恢复共享本机组件",
        "检测到共享离线路径不完整，正在尝试用本地缓存恢复共享本机组件",
        "已从本地缓存恢复共享本机组件，将继续打开主界面。",
    )?;
    Ok(Some(shared_runtime_paths(app)?))
}

fn recover_user_runtime_from_cached_offline_assets(
    app: &AppHandle,
    window: &WebviewWindow,
    config: &ReleaseConfig,
) -> Result<Option<RuntimePaths>> {
    let user_root = user_runtime_root(app)?;
    let candidates = local_runtime_archive_candidates(app, config)?;
    if candidates.is_empty() {
        return Ok(None);
    }
    recover_runtime_from_cached_archives(
        window,
        config,
        &candidates,
        &user_root,
        &user_root.join("current"),
        "恢复当前用户本机组件",
        "已恢复当前用户本机组件",
        "检测到共享离线路径不完整，正在尝试用本地缓存恢复当前用户本机组件",
        "已从本地缓存恢复当前用户本机组件，将继续打开主界面。",
    )?;
    Ok(Some(resolve_runtime_paths(app)?))
}

/// 要换掉的运行环境落到哪些根。共享运行环境只给安装它的账户写:多账户机上的其他账户选了「替换共享」,
/// 实际换进自己的用户目录(共享那份照旧只读加载;两份都可用时按版本取新的,见 choose_runtime_dir)。
/// 返回 (根列表, 是否改道)。
pub(crate) fn install_roots_for_decisions(
    shared_replace: bool,
    user_replace: bool,
    shared_root: PathBuf,
    user_root: PathBuf,
    shared_writable: bool,
) -> (Vec<PathBuf>, bool) {
    let mut roots: Vec<PathBuf> = Vec::new();
    let mut redirected = false;
    if shared_replace {
        if shared_writable {
            roots.push(shared_root);
        } else {
            roots.push(user_root.clone());
            redirected = true;
        }
    }
    if user_replace && !roots.contains(&user_root) {
        roots.push(user_root);
    }
    (roots, redirected)
}

pub(crate) fn selected_runtime_roots(
    app: &AppHandle,
    decisions: &HashMap<String, AssetDecision>,
) -> Result<Vec<PathBuf>> {
    let shared_replace =
        decision_for_kind(decisions, DetectedAssetKind::SharedRuntime) == AssetDecision::Replace;
    let user_replace =
        decision_for_kind(decisions, DetectedAssetKind::UserRuntime) == AssetDecision::Replace;
    let shared_root = runtime_root_for_kind(app, DetectedAssetKind::SharedRuntime)?;
    let shared_writable = !shared_replace || path_writable_by_current_user(&shared_root);
    let (roots, redirected) = install_roots_for_decisions(
        shared_replace,
        user_replace,
        shared_root,
        runtime_root_for_kind(app, DetectedAssetKind::UserRuntime)?,
        shared_writable,
    );
    if redirected {
        ledger_mark("rust.shared_runtime_readonly_redirect", None);
    }
    Ok(roots)
}

fn kept_runtime_available(
    app: &AppHandle,
    decisions: &HashMap<String, AssetDecision>,
) -> Result<bool> {
    let shared_ok = decision_for_kind(decisions, DetectedAssetKind::SharedRuntime)
        == AssetDecision::Keep
        && runtime_dir_is_usable(&shared_runtime_dir());
    let user_ok = decision_for_kind(decisions, DetectedAssetKind::UserRuntime)
        == AssetDecision::Keep
        && runtime_dir_is_usable(&user_runtime_dir(app)?);
    Ok(shared_ok || user_ok)
}

static REVIEWED: Mutex<Option<HashMap<String, AssetDecision>>> = Mutex::new(None);

fn remember_review(decisions: Option<HashMap<String, AssetDecision>>) {
    *REVIEWED.lock().unwrap_or_else(|e| e.into_inner()) = decisions;
}

fn reviewed_decisions() -> Option<HashMap<String, AssetDecision>> {
    REVIEWED.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

/// 用户在失败画面上选的归档(已核对过哈希)。
static CHOSEN_ARCHIVE: Mutex<Option<PathBuf>> = Mutex::new(None);

/// 选一份从别处下好的运行环境。回 false = 没选;文件不对时说明哪里不对。
#[tauri::command]
pub(crate) async fn choose_runtime_archive_command(
    app: AppHandle,
) -> std::result::Result<bool, String> {
    let config = load_release_config(&app).map_err(|err| format!("{err:#}"))?;
    let Some(asset) = load_runtime_asset(&app, &config) else {
        return Err("这个版本没有带上运行环境的校验信息，不能选择文件".to_string());
    };
    let window = app
        .get_webview_window(MAIN_WINDOW_LABEL)
        .ok_or("no main window")?;
    let folder = [app.path().download_dir(), app.path().home_dir()]
        .into_iter()
        .flatten()
        .find(|dir| dir.is_dir());
    let Some(path) = pick_file(&window, &asset.name, folder.as_deref()).await else {
        return Ok(false);
    };
    emit_status(&window, "正在核对选择的文件…");
    if open_ready_archive(&path, &asset).is_none() {
        return Err(format!(
            "这个文件不能用：需要的是 {}（{} MB），内容要和发布的一模一样",
            asset.name,
            asset.size / 1_048_576
        ));
    }
    *CHOSEN_ARCHIVE.lock().unwrap_or_else(|e| e.into_inner()) = Some(path);
    start_bootstrap_again(app, false).map_err(str::to_string)?;
    Ok(true)
}

/// 大小和哈希都对才用;核对和解开用同一个打开的文件。
fn open_ready_archive(path: &Path, asset: &RuntimeAsset) -> Option<File> {
    let mut file = File::open(path).ok()?;
    let meta = file.metadata().ok()?;
    if !meta.is_file() || meta.len() != asset.size {
        return None;
    }
    (download::sha256_of(&mut file)
        .ok()?
        .eq_ignore_ascii_case(&asset.sha256))
    .then_some(file)
}

/// 整包在手:要么是下完的,要么是用户自己放进来的。
struct Pieces {
    archive: Option<File>,
    index: RuntimeIndex,
    reuse: Reuse,
}

/// 备好这一版的运行环境并换上。现成的归档直接用;本机有旧的就按内容复用、只下缺的;都没有才下整包。
fn deploy_runtime(
    app: &AppHandle,
    window: &WebviewWindow,
    config: &ReleaseConfig,
    roots: &[PathBuf],
) -> Result<()> {
    const LABEL: &str = "准备本机组件";
    let url = expected_runtime_url(config);
    let cached = cached_runtime_archive_path(app, config)?;
    let Some(asset) = load_runtime_asset(app, config) else {
        // 开发构建没有打包时放进来的信息:从发布页取哈希,下整包
        let sums = fetch_bytes(&app_download_host(app), &format!("{url}.sha256"))
            .context("取运行环境的校验值")?;
        let sum = String::from_utf8_lossy(&sums);
        let job = Job {
            sha256: Some(sum.split_whitespace().next().unwrap_or("").to_string()),
            ..Job::new(&url, &cached)
        };
        download_with_progress(window, &job, (18, 56), LABEL)?;
        for root in roots {
            ensure_dir(root)?;
            emit_progress(window, 62, "部署本机组件");
            extract_runtime_archive(&cached, root)?;
        }
        return Ok(());
    };

    let chosen = CHOSEN_ARCHIVE
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .take();
    let shared = shared_downloads_dir().join(&asset.name);
    let downloads = app
        .path()
        .download_dir()
        .ok()
        .map(|dir| dir.join(&asset.name));
    let ready = [chosen, Some(cached.clone()), Some(shared), downloads]
        .into_iter()
        .flatten()
        .find_map(|path| Some((open_ready_archive(&path, &asset)?, path)));
    let provided = ready.as_ref().is_some_and(|(_, path)| *path == cached);
    let from_archive = |archive: File| -> Result<Pieces> {
        let index = RuntimeIndex::from_archive(&archive, &asset.index)
            .context("运行环境归档里没有文件清单")?;
        let reuse = Reuse::nothing(&index);
        Ok(Pieces {
            archive: Some(archive),
            index,
            reuse,
        })
    };
    let pieces_path = cached.with_file_name(format!("{}.pieces", asset.name));
    let pieces = if let Some((archive, path)) = ready {
        emit_status(
            window,
            &format!("使用已经下好的本机组件：{}", path.display()),
        );
        from_archive(archive)?
    } else {
        let old: Vec<PathBuf> = [user_runtime_root(app)?, shared_runtime_root()]
            .iter()
            .flat_map(|root| [root.join("current"), root.join("previous")])
            .filter(|dir| dir.is_dir())
            .collect();
        let partial = if old.is_empty() {
            Err(anyhow!("本机没有旧的运行环境"))
        } else {
            fetch_missing_pieces(window, &url, &asset, &old, &pieces_path, LABEL)
        };
        match partial {
            Ok(pieces) => pieces,
            // 网络或磁盘的问题:留着已下载的报错,不改下更大的整包
            Err(err) if !is_wrong_content(&err) => return Err(err),
            Err(_) => {
                let space = asset.unpacked_size + SPARE_SPACE;
                let job = Job {
                    size: Some(asset.size),
                    sha256: Some(asset.sha256.clone()),
                    find_bad: Some(Box::new(
                        |file: &mut File| match RuntimeIndex::from_archive(file, &asset.index) {
                            Some(index) => index.damaged(file, &Reuse::nothing(&index)),
                            None => Ok(vec![asset.index.span()]),
                        },
                    )),
                    extra_space: space,
                    ..Job::new(&url, &cached)
                };
                download_with_progress(window, &job, (18, 56), LABEL)?;
                from_archive(File::open(&cached)?)?
            }
        }
    };

    emit_status(window, "组件归档已就绪，正在部署本机组件…");
    let mut last_pct = 0;
    let mut unpacking = |done: usize, total: usize| {
        let ratio = done as f64 / total.max(1) as f64;
        let pct = 62 + (11.0 * ratio) as u8;
        if pct != last_pct {
            last_pct = pct;
            let files = (pieces.index.file_count() as f64 * ratio) as usize;
            let text = format!(
                "正在展开组件 · {}% · {} 个文件",
                (ratio * 100.0).round() as u32,
                files
            );
            emit_progress(window, pct, &text);
        }
    };
    let mut first: Option<&PathBuf> = None;
    for root in roots {
        ensure_dir(root)?;
        let _surgery = acquire_surgery_lock_required(root)?;
        // 第二处(共享 + 用户都要换的少见情形)直接照第一处摆
        let again = first.map(|done: &PathBuf| {
            let done = done.join("current");
            pieces.index.plan_reuse(&[done], &mut |_, _| {})
        });
        let reuse = again.as_ref().unwrap_or(&pieces.reuse);
        let stage = fresh_extract_root(root, reuse.space)?.join(runtime_pack::TOP);
        let archive = pieces.archive.as_ref();
        if let Err(err) = pieces.index.build(archive, reuse, &stage, &mut unpacking) {
            let _ = remove_dir_if_exists(&root.join("_extract"));
            return Err(err.context("展开本机组件"));
        }
        install_extracted_runtime(root, Some(&config.runtime_version))?;
        first = Some(root);
    }
    // 下载的东西用完就删(整包近 700 MB);用户自己放进来的那份留着
    let _ = fs::remove_file(&pieces_path);
    if !provided {
        let _ = fs::remove_file(&cached);
    }
    for leftover in [&cached, &pieces_path] {
        download::discard_partial(leftover);
    }
    Ok(())
}

/// 除了算得出的部分,再留这么多。
const SPARE_SPACE: u64 = 200 << 20;

/// 本机有旧的运行环境:取新版的文件清单,逐个核对现有文件,只下没有的那些段。
fn fetch_missing_pieces(
    window: &WebviewWindow,
    url: &str,
    asset: &RuntimeAsset,
    old: &[PathBuf],
    dest: &Path,
    label: &str,
) -> Result<Pieces> {
    let part = |want: Vec<download::Span>, dest: &Path| Job {
        size: Some(asset.size),
        sha256: Some(asset.sha256.clone()),
        want: Some(want),
        ..Job::new(url, dest)
    };
    let index = match old
        .iter()
        .find_map(|dir| RuntimeIndex::from_installed(dir, &asset.index))
    {
        Some(index) => index,
        None => {
            let place = dest.with_extension("index");
            let mut job = part(vec![asset.index.span()], &place);
            job.find_bad = Some(Box::new(|file: &mut File| {
                Ok(match RuntimeIndex::from_archive(file, &asset.index) {
                    Some(_) => Vec::new(),
                    None => vec![asset.index.span()],
                })
            }));
            download_with_progress(window, &job, (18, 19), label)?;
            let index = RuntimeIndex::from_archive(&File::open(&place)?, &asset.index);
            let _ = fs::remove_file(&place);
            index.context("运行环境的文件清单不对")?
        }
    };
    let mut said = Instant::now();
    let reuse = index.plan_reuse(old, &mut |done, total| {
        if said.elapsed() >= Duration::from_millis(400) {
            said = Instant::now();
            let text = format!("正在核对本机已有的组件 · {done}/{total}");
            emit_progress(window, 19, &text);
        }
    });
    let want = index.spans(&reuse);
    let bytes: u64 = want.iter().map(|span| span.1 - span.0).sum();
    if bytes == 0 {
        return Ok(Pieces {
            archive: None,
            index,
            reuse,
        });
    }
    emit_status(
        window,
        &format!(
            "本机已有的组件会直接沿用，这次只下载变化的 {} MB（完整的是 {} MB）。",
            bytes.div_ceil(1_048_576),
            asset.size / 1_048_576
        ),
    );
    let mut job = part(want, dest);
    job.extra_space = reuse.space + SPARE_SPACE;
    job.find_bad = Some(Box::new(|file: &mut File| index.damaged(file, &reuse)));
    download_with_progress(window, &job, (19, 56), label)?;
    drop(job);
    let archive = Some(File::open(dest)?);
    Ok(Pieces {
        archive,
        index,
        reuse,
    })
}

pub(crate) fn ensure_runtime_installed(
    app: &AppHandle,
    window: &WebviewWindow,
    force: bool,
) -> Result<RuntimePaths> {
    let config = load_release_config(app)?;
    if let Some(marker) = load_install_source_marker() {
        if offline_install_marker_is_current(&marker, &config.runtime_version) {
            if shared_runtime_matches_expected(&config.runtime_version) {
                if force {
                    return Err(anyhow!(
                        "检测到当前来自离线安装包，且共享本机组件已经完整可用。如需重装，请重新运行离线安装包；当前不会转为联网下载。"
                    ));
                }
                emit_launcher_state(window, &build_offline_ready_state(&config));
                let shared_paths = shared_runtime_paths(app)?;
                clear_runtime_pending_marker(&shared_paths.runtime_dir)?;
                emit_mode(window, "launch");
                emit_progress(window, 36, "离线安装已准备完成，可直接打开使用");
                emit_status(
                    window,
                    &format!(
                        "离线安装包已准备好本机组件 {}，本次不会联网下载。",
                        config.runtime_version
                    ),
                );
                return Ok(shared_paths);
            }
            let mut cached_recovery_error = None;
            match recover_shared_runtime_from_cached_offline_assets(app, window, &config) {
                Ok(Some(paths)) => return Ok(paths),
                Ok(None) => {}
                Err(err) => cached_recovery_error = Some(err),
            }
            if user_runtime_matches_expected(app, &config.runtime_version)? {
                emit_mode(window, "launch");
                emit_progress(window, 36, "共享离线路径异常，已回退到当前用户本机组件");
                emit_status(
                    window,
                    "检测到共享离线路径不完整，但当前用户本机组件仍可用。本次将直接使用当前用户本机组件继续打开。",
                );
                return resolve_runtime_paths(app);
            }
            match recover_user_runtime_from_cached_offline_assets(app, window, &config) {
                Ok(Some(paths)) => return Ok(paths),
                Ok(None) => {}
                Err(err) => {
                    if cached_recovery_error.is_none() {
                        cached_recovery_error = Some(err);
                    }
                }
            }
            if let Some(err) = cached_recovery_error {
                return Err(err);
            }
            return Err(anyhow!(
                "检测到当前来自离线安装包，但共享本机组件缺失、损坏或版本不完整。请重新安装离线包；当前不会转为联网下载。"
            ));
        }
    }

    let mut paths = resolve_runtime_paths(app)?;
    ensure_dir(&paths.app_data_dir)?;
    ensure_dir(&paths.logs_dir)?;

    let current = read_runtime_manifest(&paths);
    let review_mode = if force {
        AssetReviewMode::Repair
    } else if current.is_some() || runtime_dir_has_required_files(&paths.runtime_dir) {
        AssetReviewMode::Repair
    } else {
        AssetReviewMode::Install
    };
    let review_payload = build_asset_review_payload(
        app,
        review_mode,
        current_app_version(),
        Some(config.runtime_version.clone()),
    )?;
    let mut decisions = review_payload.default_selections.clone();
    if let Some(earlier) = reviewed_decisions() {
        // 上一次确认过替换、只是没下完:接着下,不再问一遍
        decisions = earlier;
    } else if should_present_review(&review_payload) {
        if current_install_source(&config) == Some(InstallSource::PkgOffline) {
            emit_launcher_state(window, &build_offline_review_state(review_mode));
        }
        emit_mode(
            window,
            match review_mode {
                AssetReviewMode::Install => "install",
                AssetReviewMode::Repair => "repair",
                AssetReviewMode::Update => "update",
            },
        );
        emit_status(
            window,
            &format!(
                "已检测到已安装内容，等待你确认本次{}。",
                review_mode.title()
            ),
        );
        emit_progress(window, 12, review_mode.progress_copy());
        decisions = wait_for_asset_review(app, window, &review_payload)?
            .ok_or_else(|| anyhow!("已取消本次{}", review_mode.title()))?;
        // 确认之后、删除 / 替换之前停掉正在跑的旧会话:删掉的可能正是它在用的运行环境(连同 stop 脚本与 pid 文件),
        // 删完再停就停不掉了(取消复核时上面已返回,旧会话照常在跑)
        stop_previous_session_backends(app);
        for line in clear_selected_assets_internal(app, &decisions)? {
            emit_status(window, &line);
        }
        if let Some(line) = replace_installed_app_if_selected(&decisions)? {
            emit_status(window, &line);
        }
    }

    paths = resolve_runtime_paths(app)?;
    let refreshed_current = read_runtime_manifest(&paths);
    let refreshed_ok = refreshed_current
        .as_ref()
        .map(|m| m.version == config.runtime_version)
        .unwrap_or(false)
        && runtime_dir_is_usable(&paths.runtime_dir);
    let selected_roots = selected_runtime_roots(app, &decisions)?;
    if decision_for_kind(&decisions, DetectedAssetKind::SharedRuntime) == AssetDecision::Replace
        && !path_writable_by_current_user(&shared_runtime_root())
    {
        emit_status(
            window,
            "共享本机组件由安装它的账户维护，当前账户只能读取；这次会把本机组件装到当前用户自己的目录。",
        );
    }
    if refreshed_ok && !force && selected_roots.is_empty() {
        clear_runtime_pending_marker(&paths.runtime_dir)?;
        emit_mode(window, "launch");
        emit_progress(
            window,
            36,
            &format!("检测到本机组件 {} 已可直接使用", config.runtime_version),
        );
        if let Some(m) = refreshed_current {
            emit_status(
                window,
                &format!("当前本机组件版本: {} ({})", m.version, m.built_at),
            );
        }
        return Ok(paths);
    }

    if selected_roots.is_empty() && kept_runtime_available(app, &decisions)? {
        emit_progress(window, 36, "保留当前已安装内容并继续启动");
        emit_status(window, "你选择保留可复用的本机组件，本次不会重新下载。");
        return resolve_runtime_paths(app);
    }

    let install_roots = if selected_roots.is_empty() {
        vec![user_runtime_root(app)?]
    } else {
        selected_roots
    };
    if matches!(review_mode, AssetReviewMode::Repair) {
        emit_launcher_state(window, &build_repair_in_progress_state());
    }
    emit_mode(
        window,
        match review_mode {
            AssetReviewMode::Install => "install",
            AssetReviewMode::Repair => "repair",
            AssetReviewMode::Update => "update",
        },
    );
    emit_status(window, "开始准备 星阙 本机组件…");
    emit_progress(window, 18, "准备本机组件");
    remember_review(Some(decisions));
    deploy_runtime(app, window, &config, &install_roots)?;
    remember_review(None);
    for root in &install_roots {
        clear_runtime_pending_marker(&root.join("current"))?;
        // [更新槽复用] 新解包的树里每个原生库都是新文件:在服务起来之前把首次加载评估做掉(带进度,不像卡住)
        let say_install = |msg: &str| emit_progress(window, 73, msg);
        native_prewarm_after_runtime_update(&root.join("current"), &say_install, "first-install");
    }
    emit_progress(window, 74, "本机组件已准备完成");
    Ok(resolve_runtime_paths(app)?)
}
