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
fn posix_locale_names_pick_the_right_script() {
    use ShellScript::{En, Hans, Hant, Ja};
    for (locale, want) in [
        ("zh_CN.UTF-8", Hans),
        ("zh_SG", Hans),
        ("zh", Hans),
        ("zh_TW.UTF-8", Hant),
        ("zh_HK", Hant),
        ("zh_MO.utf8", Hant),
        ("zh_Hans_HK", Hans), // 写明字形的照写明的,不看地区
        ("zh_CN@hant", Hant),
        ("zh_CN.UTF-8@pinyin", Hans),
        ("yue_HK", Hant),
        ("en_US.UTF-8", En),
        ("ja_JP.UTF-8", Ja),
        ("ja", Ja),
        ("de_DE.UTF-8", En), // 没有德文界面:英文
        ("", En),
    ] {
        let got = script_for_languages(&[language_tag(locale)]);
        assert_eq!(got, want, "{locale}");
    }
}

#[test]
fn system_languages_follow_gettext_precedence() {
    use ShellScript::{En, Hans, Hant, Ja};
    let detect = |vars: &[(&str, &str)]| {
        script_for_languages(&languages_from_env(|name| {
            vars.iter()
                .find(|(k, _)| *k == name)
                .map(|(_, v)| v.to_string())
        }))
    };
    // 什么都没设 / C / POSIX:按惯例是英文,LANGUAGE 不作数
    assert_eq!(detect(&[]), En);
    assert_eq!(detect(&[("LANG", "C.UTF-8")]), En);
    assert_eq!(detect(&[("LANG", "POSIX"), ("LANGUAGE", "zh_CN")]), En);
    assert_eq!(detect(&[("LANG", "")]), En);
    assert_eq!(detect(&[("LANG", "zh_CN.UTF-8")]), Hans);
    // LC_MESSAGES 压过 LANG,LC_ALL 压过两者;空串当没设
    let mixed = [("LANG", "zh_CN.UTF-8"), ("LC_MESSAGES", "en_US.UTF-8")];
    assert_eq!(detect(&mixed), En);
    let all = [("LC_MESSAGES", "en_US.UTF-8"), ("LC_ALL", "zh_HK.UTF-8")];
    assert_eq!(detect(&all), Hant);
    assert_eq!(detect(&[("LANG", "zh_CN.UTF-8"), ("LC_ALL", "")]), Hans);
    // LANGUAGE 是按优先次序排的清单,取第一个有的;先于 LC_ALL / LANG
    for (language, want) in [
        ("zh_CN:en", Hans),
        ("de:zh_TW:en", Hant),
        ("en_GB:en", En),
        ("ja:en", Ja),
        ("de:fr", Ja), // 清单里一个都没有:回到 LANG
    ] {
        let vars = [("LANG", "ja_JP.UTF-8"), ("LANGUAGE", language)];
        assert_eq!(detect(&vars), want, "{language}");
    }
    // 不看地区格式:时间用中文写法不等于要中文界面
    let formats = [("LANG", "en_US.UTF-8"), ("LC_TIME", "zh_CN.UTF-8")];
    assert_eq!(detect(&formats), En);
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
    // HOROSA_LANG 指定的:即使与上次相同也带(主界面存的可能是另一档)
    assert_eq!(
        main_app_url_extra_for(Hant, Hant as u8, true),
        "&shellScript=hant&shellScriptForce=1"
    );
}

#[test]
fn installer_and_shell_agree_on_the_language_choice_file() {
    let installer = include_str!("../../../../../install.sh");
    assert!(installer.contains(&format!("$SHARED_DIR/{INSTALLER_UI_LANGUAGE_FILE}")));
    assert!(installer.contains(r"printf '%s\n%s-%s\n'"));
    let choice = parse_installer_ui_choice("ja\n1766860000-4242\n");
    assert_eq!(
        choice,
        Some((ShellScript::Ja, "1766860000-4242".to_string()))
    );
}

#[test]
fn linux_strings_table_has_every_language_for_every_id() {
    let table: serde_json::Value =
        serde_json::from_str(include_str!("../../linux_strings.json")).unwrap();
    let mut ids = 0;
    for (id, entry) in table.as_object().unwrap() {
        if id.starts_with('_') {
            continue;
        }
        ids += 1;
        for script in [
            ShellScript::Hans,
            ShellScript::Hant,
            ShellScript::En,
            ShellScript::Ja,
        ] {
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
    // 每种界面语言先用当地字形,缺了再借
    assert!(script.contains(r#"src:local(\"Noto Sans CJK JP\")"#));
    assert!(script.contains(r#"src:local(\"Noto Serif CJK TC\")"#));
    // 页面在日文 / 繁体下点名的字体文件都登记过,每次查找才不会多花 8 毫秒
    let page =
        include_str!("../../../../Horosa-Web/astrostudyui/src/utils/scriptConvert/scriptFonts.js");
    let table = &page[page.find("const GOTHIC").unwrap()..page.find("const STYLE_ID").unwrap()];
    for name in table.split('\'').skip(1).step_by(2) {
        let known = name.starts_with(|c: char| c.is_ascii_digit())
            || ["STFangsong", "FangSong"].contains(&name)
            || xml.contains(&format!("<string>{name}</string>"));
        assert!(known, "fonts.rs 没有登记 {name}");
    }
}

#[cfg(unix)]
fn runtime_in(dir: &Path) -> RuntimePaths {
    let at = |name: &str| dir.join(name);
    RuntimePaths {
        app_data_dir: dir.to_path_buf(),
        runtime_dir: dir.to_path_buf(),
        logs_dir: at("logs"),
        frontend_dir: at("dist-file"),
        start_script: at("start.sh"),
        stop_script: at("stop.sh"),
        manifest_path: at("runtime-manifest.json"),
    }
}

/// 退出发生在启动途中:脚本要被停掉、它用的端口要交出来,之后也不许再启动。
#[cfg(unix)]
#[test]
fn quitting_mid_launch_stops_the_start_script_and_blocks_new_ones() {
    let dir = std::env::temp_dir().join(format!("horosa-launch-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let paths = runtime_in(&dir);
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

#[test]
fn a_remembered_position_is_kept_only_while_it_touches_a_monitor() {
    use tauri::{PhysicalPosition as At, PhysicalSize as Size};
    let size = Size::new(1480, 960);
    let left = (At::new(-1920, 0), Size::new(1920, 1080));
    let main = (At::new(0, 0), Size::new(1920, 1080));
    let kept = |x, y, monitors: &[_]| on_any(At::new(x, y), size, monitors);
    assert!(kept(0, 0, &[main]) && kept(-20, 40, &[main]) && kept(1900, 1000, &[main]));
    assert!(kept(-1900, 0, &[main, left]) && !kept(-1900, 0, &[main]));
    assert!(!kept(5000, 100, &[main, left]) && kept(5000, 100, &[]));

    let at = centered((At::new(0, 40), Size::new(1920, 1040)), size);
    assert_eq!((at.x, at.y), (220, 80));
    let at = centered(left, Size::new(2400, 1200));
    assert_eq!((at.x, at.y), (-1920, 0), "标题栏要留在屏幕里");
}

/// 星阙没来得及收尾就没了(管子断开):看守停掉启动脚本,按端口停后端;正常退出时它什么也不做。
#[cfg(unix)]
#[test]
fn the_guard_stops_the_backends_only_when_the_app_vanishes() {
    let dir = std::env::temp_dir().join(format!("horosa-guard-{}", std::process::id()));
    let web = dir.join("Horosa-Web");
    fs::create_dir_all(&web).unwrap();
    let paths = runtime_in(&dir);
    fs::write(
        &paths.stop_script,
        "echo $HOROSA_SERVER_PORT $HOROSA_CHART_PORT > new; mv new stopped\n",
    )
    .unwrap();
    let stopped = web.join("stopped");
    let wait_stopped = || {
        for _ in 0..400 {
            if let Ok(ports) = fs::read_to_string(&stopped) {
                fs::remove_file(&stopped).unwrap();
                return ports;
            }
            thread::sleep(Duration::from_millis(5));
        }
        String::new()
    };
    let mut script = Command::new("/bin/sleep").arg("60").spawn().unwrap();

    let mut guard = guard::Guard::start(&paths, (21001, 21002)).unwrap();
    guard.script_running(script.id());
    guard.script_finished();
    drop(guard);
    assert_eq!(wait_stopped(), "21001 21002\n");
    assert!(
        script.try_wait().unwrap().is_none(),
        "已跑完的进程号不能再动"
    );

    let mut guard = guard::Guard::start(&paths, (21003, 21004)).unwrap();
    guard.script_running(script.id());
    drop(guard);
    assert_eq!(wait_stopped(), "21003 21004\n");
    assert!(!script.wait().unwrap().success());

    guard::Guard::start(&paths, (1, 2)).unwrap().dismiss();
    thread::sleep(Duration::from_millis(300));
    assert!(!stopped.exists());
    let _ = fs::remove_dir_all(&dir);
}
