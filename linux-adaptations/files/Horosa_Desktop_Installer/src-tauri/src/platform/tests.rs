//! platform/ 的单元测试。

use super::*;

#[test]
fn only_nvidia_gpus_reads_drm_cards_and_ignores_connectors() {
    let root = std::env::temp_dir().join(format!("horosa-drm-{}", std::process::id()));
    let _ = fs::remove_dir_all(&root);
    let card = |name: &str, vendor: Option<&str>| {
        let dir = root.join(name).join("device");
        fs::create_dir_all(&dir).unwrap();
        if let Some(v) = vendor {
            fs::write(dir.join("vendor"), format!("{v}\n")).unwrap();
        }
    };
    // 没有 /sys/class/drm、或一块显卡都没有:不开开关
    assert!(!only_nvidia_gpus(&root));
    card("card0", Some("0x10de"));
    card("card0-DP-1", Some("0x8086")); // 接口目录不算显卡
    card("renderD128", Some("0x8086")); // 渲染节点不算显卡
    assert!(only_nvidia_gpus(&root));
    // 再多一块 NVIDIA 仍然成立;厂商号大小写不论
    card("card2", Some("0x10DE"));
    assert!(only_nvidia_gpus(&root));
    // 混合机器(核显 + 独显):渲染走核显,不动
    card("card1", Some("0x8086"));
    assert!(!only_nvidia_gpus(&root));
    let _ = fs::remove_dir_all(&root);
}

#[test]
fn app_menu_title_follows_shell_language_off_macos() {
    assert_eq!(app_menu_title_for(ShellScript::Hans), APP_NAME);
    if cfg!(target_os = "macos") {
        assert_eq!(app_menu_title_for(ShellScript::En), APP_NAME);
        assert_eq!(app_menu_title_for(ShellScript::Hant), APP_NAME);
    } else {
        assert_eq!(app_menu_title_for(ShellScript::En), "Horosa");
        assert_eq!(app_menu_title_for(ShellScript::Hant), "星闕");
    }
}

#[test]
fn script_for_locale_maps_posix_and_bcp47_names() {
    use ShellScript::{En, Hans, Hant};
    for (tag, want) in [
        ("zh_CN.UTF-8", Some(Hans)),
        ("zh_SG", Some(Hans)),
        ("zh", Some(Hans)),
        ("zh_TW.UTF-8", Some(Hant)),
        ("zh_HK", Some(Hant)),
        ("zh_MO.utf8", Some(Hant)),
        ("zh-Hant-CN", Some(Hant)), // 写明字形的照写明的,不看地区
        ("zh_Hans_HK", Some(Hans)),
        ("zh_CN@hant", Some(Hant)),
        ("yue_HK", Some(Hant)),
        ("yue", Some(Hant)),
        ("en_US.UTF-8", Some(En)),
        ("en-GB", Some(En)),
        ("EN", Some(En)),
        ("hans", Some(Hans)),
        ("hant", Some(Hant)),
        ("de_DE.UTF-8", None),
        ("ja_JP", None),
        ("C", None),
        ("C.UTF-8", None),
        ("POSIX", None),
        ("", None),
    ] {
        assert_eq!(script_for_locale(tag), want, "{tag}");
    }
}

#[test]
fn detect_system_script_follows_gettext_precedence() {
    use ShellScript::{En, Hans, Hant};
    let detect = |vars: &[(&str, &str)]| {
        detect_system_script(|name| {
            vars.iter()
                .find(|(k, _)| *k == name)
                .map(|(_, v)| v.to_string())
        })
    };
    // 什么都没设 / C / POSIX:按惯例是英文
    assert_eq!(detect(&[]), En);
    assert_eq!(detect(&[("LANG", "C.UTF-8")]), En);
    assert_eq!(detect(&[("LANG", "POSIX"), ("LANGUAGE", "zh_CN")]), En); // C locale 下 LANGUAGE 不作数
    assert_eq!(detect(&[("LANG", "")]), En);
    // LANG 单独
    assert_eq!(detect(&[("LANG", "en_US.UTF-8")]), En);
    assert_eq!(detect(&[("LANG", "zh_CN.UTF-8")]), Hans);
    assert_eq!(detect(&[("LANG", "zh_TW.UTF-8")]), Hant);
    // LC_MESSAGES 压过 LANG,LC_ALL 压过两者;空串当没设
    assert_eq!(
        detect(&[("LANG", "zh_CN.UTF-8"), ("LC_MESSAGES", "en_US.UTF-8")]),
        En
    );
    assert_eq!(
        detect(&[
            ("LANG", "en_US.UTF-8"),
            ("LC_MESSAGES", "en_US.UTF-8"),
            ("LC_ALL", "zh_HK.UTF-8")
        ]),
        Hant
    );
    assert_eq!(detect(&[("LANG", "zh_CN.UTF-8"), ("LC_ALL", "")]), Hans);
    // LANGUAGE 是按优先次序排的清单,取第一个认得的;先于 LC_ALL / LANG
    assert_eq!(
        detect(&[("LANG", "en_US.UTF-8"), ("LANGUAGE", "zh_CN:en")]),
        Hans
    );
    assert_eq!(
        detect(&[("LANG", "zh_CN.UTF-8"), ("LANGUAGE", "de:zh_TW:en")]),
        Hant
    );
    assert_eq!(
        detect(&[("LANG", "zh_CN.UTF-8"), ("LANGUAGE", "en_GB:en")]),
        En
    );
    // 只按界面语言,不看地区格式(时间、货币用中文格式不等于要中文界面)
    assert_eq!(
        detect(&[("LANG", "en_US.UTF-8"), ("LC_TIME", "zh_CN.UTF-8")]),
        En
    );
    // 设了语言但不认得:英文
    assert_eq!(detect(&[("LANG", "de_DE.UTF-8")]), En);
    assert_eq!(
        detect(&[("LANG", "ja_JP.UTF-8"), ("LANGUAGE", "ja:fr")]),
        En
    );
}

#[test]
fn main_app_url_carries_shell_language_only_when_it_changed_this_launch() {
    use ShellScript::{En, Hans, Hant};
    // 平时(壳的档与开机时读到的一样):什么都不挂,主界面自己的设置说了算
    assert_eq!(main_app_url_extra_for(Hans, Hans as u8, false), "");
    assert_eq!(main_app_url_extra_for(En, En as u8, false), "");
    // 首启按系统语言定了档 / 启动页上点了语言:带进主界面
    assert_eq!(
        main_app_url_extra_for(En, Hans as u8, false),
        "&shellScript=en&shellScriptForce=1"
    );
    assert_eq!(
        main_app_url_extra_for(Hans, Hant as u8, false),
        "&shellScript=hans&shellScriptForce=1"
    );
    // HOROSA_LANG 指定的、或交接文件还在的:即使与上次相同也带(主界面存的可能是另一档)
    assert_eq!(
        main_app_url_extra_for(Hant, Hant as u8, true),
        "&shellScript=hant&shellScriptForce=1"
    );
}

#[test]
fn first_run_plan_honours_the_language_chosen_at_install_time() {
    use FirstRunPlan::{Adopt, Keep, Switch};
    use ShellScript::{En, Hans, Hant};
    let never = || -> ShellScript { panic!("不该去看系统语言") };
    // 安装时选了语言:不论新老用户都照办(这是用户刚刚明说的),也不去看系统语言
    assert_eq!(
        first_run_plan(Some("en\n"), false, false, never),
        Switch(En)
    );
    assert_eq!(
        first_run_plan(Some("hant"), true, true, never),
        Switch(Hant)
    );
    assert_eq!(
        first_run_plan(Some(" hans "), true, false, never),
        Switch(Hans)
    );
    assert_eq!(
        first_run_plan(Some("zh-TW"), false, true, never),
        Switch(Hant)
    );
    // 壳的档已定、主界面还没接过去(上次首启那一页没走完就关了):档不变,只是再带一次
    assert_eq!(
        first_run_plan(Some(LANGUAGE_HANDOFF_ADOPT), true, false, never),
        Adopt
    );
    assert_eq!(first_run_plan(Some("adopt\n"), true, true, never), Adopt);
    // 没有交接文件:全新安装按系统语言,老用户不动
    assert_eq!(first_run_plan(None, false, false, || En), Switch(En));
    assert_eq!(first_run_plan(None, false, false, || Hant), Switch(Hant));
    assert_eq!(first_run_plan(None, true, false, never), Keep);
    assert_eq!(first_run_plan(None, false, true, never), Keep);
    // 交接文件写坏了:当它不存在
    assert_eq!(
        first_run_plan(Some("klingon"), false, false, || En),
        Switch(En)
    );
    assert_eq!(first_run_plan(Some(""), true, true, never), Keep);
    // 文件名与标记是安装脚本和壳之间的约定,install.sh 里写的是同一个名字
    assert_eq!(LANGUAGE_HANDOFF_FILE, "language_handoff");
    let installer = include_str!("../../../../../install.sh");
    assert!(installer.contains("$CONFIG_DIR/language_handoff"));
}

#[test]
fn linux_strings_table_has_all_three_scripts_for_every_id() {
    let table: serde_json::Value =
        serde_json::from_str(include_str!("../../linux_strings.json")).unwrap();
    let mut ids = 0;
    for (id, entry) in table.as_object().unwrap() {
        if id.starts_with('_') {
            continue;
        }
        ids += 1;
        for script in [ShellScript::Hans, ShellScript::Hant, ShellScript::En] {
            let text = entry.get(script.as_str()).and_then(|v| v.as_str());
            assert!(
                text.is_some_and(|t| !t.trim().is_empty()),
                "{id} 缺 {}",
                script.as_str()
            );
            assert_eq!(linux_text(id, script), text.unwrap());
        }
        // 英文一栏不留汉字
        let en = entry["en"].as_str().unwrap();
        assert!(
            !en.chars().any(|c| ('\u{3400}'..='\u{9fff}').contains(&c)),
            "{id} 的英文里有汉字"
        );
    }
    assert!(ids >= 2);
    let src = include_str!("session.rs");
    for piece in src.split("linux_text(\"").skip(1) {
        let id = piece.split('"').next().unwrap();
        assert!(table.get(id).is_some(), "linux_strings.json 里没有 {id}");
    }
    assert_eq!(linux_text("no.such.id", ShellScript::En), "no.such.id");
}

#[test]
fn appimage_im_modules_fall_back_to_xim() {
    let list = |env, x| appimage_im_modules(env, x);
    assert_eq!(list(Some("ibus"), None).as_deref(), Some("ibus:xim"));
    assert_eq!(
        list(Some("fcitx"), Some("@im=fcitx")).as_deref(),
        Some("fcitx:xim")
    );
    // 没设 GTK_IM_MODULE(KDE Wayland 的推荐配置):跟 XMODIFIERS 走
    assert_eq!(list(None, Some("@im=fcitx")).as_deref(), Some("fcitx:xim"));
    // AppImage 固定跑在 X11 后端,wayland 模块用不上
    assert_eq!(
        list(Some("wayland"), Some("@im=ibus")).as_deref(),
        Some("wayland:ibus:xim")
    );
    assert_eq!(list(Some("xim"), None), None);
    assert_eq!(list(None, None), None);
    assert_eq!(list(Some(""), Some("@im=none")), None);
}

#[test]
fn appimage_file_is_used_only_when_running_from_that_appimage() {
    let root = std::env::temp_dir().join(format!("horosa-appimage-{}", std::process::id()));
    let mount = root.join("mount/usr/bin");
    fs::create_dir_all(&mount).unwrap();
    let (exe, image, other) = (
        mount.join("horosa"),
        root.join("Horosa.AppImage"),
        root.join("deb"),
    );
    for f in [&exe, &image, &other] {
        fs::write(f, "x").unwrap();
    }
    let appdir = root.join("mount");
    assert_eq!(
        appimage_file(&exe, Some(&appdir), Some(&image)),
        Some(image.clone())
    );
    // 变量是从别的 AppImage 继承来的
    assert_eq!(appimage_file(&other, Some(&appdir), Some(&image)), None);
    assert_eq!(appimage_file(&exe, None, Some(&image)), None);
    assert_eq!(
        appimage_file(&exe, Some(&appdir), Some(&root.join("gone"))),
        None
    );
    let _ = fs::remove_dir_all(&root);
}

/// install.sh 建的 ~/.local/bin/horosa 链接指向本程序时,可以换成终端命令;别人的同名文件不碰。
#[test]
fn terminal_command_replaces_the_installer_link_but_not_foreign_files() {
    use crate::horosa_cli::{install_shim, shim_status, shim_target};
    let root = std::env::temp_dir().join(format!("horosa-shim-{}", std::process::id()));
    let _ = fs::remove_dir_all(&root);
    let bin = root.join("bin");
    fs::create_dir_all(&bin).unwrap();
    let (image, link) = (root.join("Horosa.AppImage"), bin.join("horosa"));
    fs::write(&image, [0xffu8, 0xfe]).unwrap();
    std::os::unix::fs::symlink(&image, &link).unwrap();
    let status = shim_status(&bin, &image);
    assert_eq!(status["installed"], false);
    assert_eq!(status["foreign"], false);
    install_shim(&bin, &image).unwrap();
    assert!(!link.is_symlink());
    let target = shim_target(&fs::read_to_string(&link).unwrap());
    assert_eq!(target.as_deref(), image.to_str());
    assert_eq!(fs::read(&image).unwrap(), [0xff, 0xfe]);
    fs::write(&link, "#!/bin/sh\necho mine\n").unwrap();
    assert!(install_shim(&bin, &image).is_err());
    let _ = fs::remove_dir_all(&root);
}

#[test]
fn clone_dir_keeps_links_modes_and_times() {
    use std::os::unix::fs::PermissionsExt;
    let root = std::env::temp_dir().join(format!("horosa-clone-{}", std::process::id()));
    let _ = fs::remove_dir_all(&root);
    let (src, dst) = (root.join("src"), root.join("dst"));
    fs::create_dir_all(src.join("sub")).unwrap();
    fs::write(src.join("sub/tool"), "x").unwrap();
    fs::set_permissions(src.join("sub/tool"), fs::Permissions::from_mode(0o750)).unwrap();
    File::options()
        .write(true)
        .open(src.join("sub/tool"))
        .unwrap()
        .set_modified(UNIX_EPOCH + Duration::from_secs(1_000_000))
        .unwrap();
    std::os::unix::fs::symlink("sub/tool", src.join("link")).unwrap();
    clone_dir_fast(&src, &dst).unwrap();
    let (a, b) = (src.join("sub/tool"), dst.join("sub/tool"));
    let (a, b) = (fs::metadata(a).unwrap(), fs::metadata(b).unwrap());
    assert_eq!(b.permissions().mode() & 0o777, 0o750);
    assert_eq!(a.modified().unwrap(), b.modified().unwrap());
    assert_eq!(
        fs::read_link(dst.join("link")).unwrap(),
        Path::new("sub/tool")
    );
    // 首选命令一次就成:没有走到「删掉重来」的回退
    assert!(host_command("/bin/cp")
        .args(CLONE_DIR_ARGS)
        .arg(&src)
        .arg(root.join("again"))
        .status()
        .unwrap()
        .success());
    let _ = fs::remove_dir_all(&root);
}

/// 要真的密钥环服务:CI 用 `dbus-run-session` 起一个 gnome-keyring 再设 HOROSA_TEST_KEYRING=1 跑。
#[cfg(target_os = "linux")]
#[test]
fn ai_master_key_survives_in_the_system_keyring() {
    if std::env::var_os("HOROSA_TEST_KEYRING").is_none() {
        return;
    }
    let threads: Vec<_> = (0..4)
        .map(|_| thread::spawn(|| ai_master_key().unwrap()))
        .collect();
    let keys: Vec<String> = threads.into_iter().map(|t| t.join().unwrap()).collect();
    assert_eq!(BASE64_STANDARD.decode(&keys[0]).unwrap().len(), 32);
    assert!(keys.iter().all(|k| *k == keys[0]));
    // 界面走的是异步命令
    let command = tauri::async_runtime::block_on(ai_master_key_command());
    assert_eq!(command.unwrap(), keys[0]);
}

/// fontconfig 配置里每个前端字体名恰好一条规则,且排在系统配置之后(先引用再去掉替补)。
#[cfg(target_os = "linux")]
#[test]
fn font_config_keeps_the_system_setup_and_trims_every_alias() {
    let xml = super::fonts::font_config_xml("/etc/fonts/fonts.conf");
    let script = super::fonts::font_alias_script();
    let include = xml
        .find("<include>/etc/fonts/fonts.conf</include>")
        .unwrap();
    for name in [
        "PingFang SC",
        "Songti SC",
        "KaiTi",
        "Noto Sans CJK SC",
        "Menlo",
    ] {
        let rule = format!("name=\"family\"><string>{name}</string></test>");
        assert_eq!(xml.matches(&rule).count(), 1, "{name}");
        assert!(xml.find(&rule).unwrap() > include);
    }
    // 真字体回退要看系统规则,常规名字与通用族名不能动
    for name in ["Arial", "sans-serif", "serif", "monospace"] {
        assert!(!xml.contains(&format!("<string>{name}</string>")), "{name}");
    }
    assert!(script.contains(r#"src:local(\"Songti SC\"),local(\"Noto Serif CJK SC\")"#));
}

/// 退出发生在启动途中:脚本要被停掉、它用的端口要交出来,之后也不许再启动。
#[cfg(unix)]
#[test]
fn quitting_mid_launch_stops_the_start_script_and_blocks_new_ones() {
    let dir = std::env::temp_dir().join(format!("horosa-launch-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let at = |name: &str| dir.join(name);
    let paths = RuntimePaths {
        app_data_dir: dir.clone(),
        runtime_dir: dir.clone(),
        logs_dir: at("logs"),
        frontend_dir: at("dist-file"),
        start_script: at("start.sh"),
        stop_script: at("stop.sh"),
        manifest_path: at("runtime-manifest.json"),
    };
    // 脚本跑完到会话登记之间也能退出:成功的要留着记录,失败的脚本自己收过了
    let recorded = || launch::launch().backends.as_ref().map(|(_, ports)| *ports);
    run_start_script(&mut Command::new("/bin/true"), &paths, (1, 2)).unwrap();
    assert_eq!(recorded(), Some((1, 2)));
    run_start_script(&mut Command::new("/bin/false"), &paths, (3, 4)).unwrap();
    assert_eq!(recorded(), None);
    assert!(!app_is_exiting());
    let started = dir.join("started");
    let worker = {
        let (paths, started) = (paths.clone(), started.clone());
        thread::spawn(move || {
            let mut command = Command::new("/bin/bash");
            command
                .args(["-c", "touch \"$0\"; for i in {1..600}; do sleep 0.05; done"])
                .arg(&started);
            run_start_script(&mut command, &paths, (21001, 21002)).unwrap()
        })
    };
    while !started.exists() {
        thread::sleep(Duration::from_millis(5));
    }
    let began = Instant::now();
    let (_, ports) = abort_start_script().expect("脚本还在跑");
    assert_eq!(ports, (21001, 21002));
    assert!(!worker.join().unwrap().status.success());
    assert!(began.elapsed() < Duration::from_secs(2));
    assert!(app_is_exiting() && abort_start_script().is_none());
    assert!(run_start_script(&mut Command::new("/bin/true"), &paths, (1, 2)).is_err());
    let _ = fs::remove_dir_all(&dir);
}
