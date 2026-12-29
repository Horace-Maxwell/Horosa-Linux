//! 归档由真正的打包脚本(packaging/pack_runtime.py)做出来,两头的格式一起核对。

use super::*;

struct Packed {
    dir: PathBuf,
    archive: PathBuf,
    asset: RuntimeAsset,
}

fn pack(root: &Path, dir: &Path, name: &str) -> Option<Packed> {
    let script = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../packaging/pack_runtime.py");
    if !script.exists() {
        return None; // 别的平台的仓库里没有这个打包脚本
    }
    let (archive, facts) = (
        dir.join(format!("{name}.tar.gz")),
        dir.join(format!("{name}.json")),
    );
    let done = Command::new("python3")
        .args([&script, root, &archive, &facts])
        .output()
        .unwrap();
    assert!(
        done.status.success(),
        "{}",
        String::from_utf8_lossy(&done.stderr)
    );
    let asset = serde_json::from_slice(&fs::read(facts).unwrap()).unwrap();
    Some(Packed {
        dir: root.to_path_buf(),
        archive,
        asset,
    })
}

fn put(root: &Path, name: &str, data: &[u8], mode: u32, time: u64) {
    let path = root.join(name);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(&path, data).unwrap();
    let file = File::options().write(true).open(&path).unwrap();
    file.set_permissions(fs::Permissions::from_mode(mode))
        .unwrap();
    file.set_times(fs::FileTimes::new().set_modified(UNIX_EPOCH + Duration::from_secs(time)))
        .unwrap();
}

fn noise(seed: u8, len: usize) -> Vec<u8> {
    (0..len as u64)
        .map(|i| (i.wrapping_mul(2654435761).wrapping_add(seed as u64) >> 7) as u8)
        .collect()
}

/// 每个文件的内容、权限、时间,每个链接的目标。
fn listing(root: &Path) -> Vec<String> {
    let mut rows: Vec<String> = WalkDir::new(root)
        .min_depth(1)
        .into_iter()
        .flatten()
        .filter(|entry| entry.file_name() != INDEX_FILE)
        .map(|entry| {
            let name = entry
                .path()
                .strip_prefix(root)
                .unwrap()
                .display()
                .to_string();
            let meta = entry.metadata().unwrap();
            if entry.path_is_symlink() {
                format!(
                    "{name} -> {}",
                    fs::read_link(entry.path()).unwrap().display()
                )
            } else if meta.is_dir() {
                format!("{name}/ {:o}", meta.mode() & 0o7777)
            } else {
                let sum = hash_file(entry.path()).unwrap();
                format!("{name} {:o} {} {sum}", meta.mode() & 0o7777, meta.mtime())
            }
        })
        .collect();
    rows.sort();
    rows
}

fn two_versions(name: &str) -> Option<(PathBuf, Packed, Packed)> {
    let work = std::env::temp_dir().join(format!("horosa-pack-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&work);
    let make = |version: &str, changed: u8| {
        let root = work.join(version);
        let manifest = format!(r#"{{"version":"{version}","built_at":"x"}}"#);
        put(
            &root,
            "runtime-manifest.json",
            manifest.as_bytes(),
            0o644,
            1_000,
        );
        for i in 0..40u8 {
            put(
                &root,
                &format!("lib/深层/m{i}.py"),
                &noise(i, 40_000),
                0o644,
                2_000,
            );
        }
        put(
            &root,
            "lib/深层/changed.py",
            &noise(changed, 50_000),
            0o644,
            2_000,
        );
        put(&root, "bin/java", &noise(7, 900_000), 0o755, 3_000);
        put(&root, "empty", b"", 0o600, 4_000);
        // 只读,而且两版的时间不同:要复制,不能连着旧的
        put(
            &root,
            "legal/notice.md",
            &noise(9, 70_000),
            0o444,
            5_000 + changed as u64,
        );
        std::os::unix::fs::symlink("../bin/java", root.join("lib/java")).unwrap();
        fs::create_dir_all(root.join("logs")).unwrap();
        fs::set_permissions(root.join("logs"), fs::Permissions::from_mode(0o700)).unwrap();
        root
    };
    let old = make("1.0.0-runtime1", 100);
    let new = make("1.1.0-runtime1", 101);
    // 新版里:一个文件改了名,一个文件只变了时间,一个文件没了
    fs::rename(new.join("lib/深层/m3.py"), new.join("lib/深层/renamed.py")).unwrap();
    put(&new, "lib/深层/m4.py", &noise(4, 40_000), 0o644, 9_000);
    fs::remove_file(new.join("lib/深层/m5.py")).unwrap();
    let (old, new) = (pack(&old, &work, "old")?, pack(&new, &work, "new")?);
    Some((work, old, new))
}

fn whole(packed: &Packed, dest: &Path) -> RuntimeIndex {
    let archive = File::open(&packed.archive).unwrap();
    let index = RuntimeIndex::from_archive(&archive, &packed.asset.index).unwrap();
    let everything = Reuse::nothing(&index);
    assert!(index.damaged(&archive, &everything).unwrap().is_empty());
    index
        .build(Some(&archive), &everything, dest, &mut |_, _| {})
        .unwrap();
    index
}

#[test]
fn the_whole_archive_unpacks_like_tar_does() {
    let Some((work, _, new)) = two_versions("whole") else {
        return;
    };
    let ours = work.join("ours");
    whole(&new, &ours);
    assert_eq!(listing(&ours), listing(&new.dir));
    // 普通的解压(旧的壳、手工 tar)也照样能解
    let theirs = work.join("theirs");
    fs::create_dir_all(&theirs).unwrap();
    extract_tar_gz_native(&new.archive, &theirs, 0, None).unwrap();
    assert_eq!(listing(&theirs.join(TOP)), listing(&new.dir));
    assert_eq!(
        archive_runtime_version(&new.archive).unwrap(),
        "1.1.0-runtime1"
    );
    assert_eq!(new.asset.version, "1.1.0-runtime1");
    assert_eq!(new.asset.size, fs::metadata(&new.archive).unwrap().len());
    let _ = fs::remove_dir_all(&work);
}

#[test]
fn an_upgrade_only_needs_the_changed_members() {
    let Some((work, old, new)) = two_versions("delta") else {
        return;
    };
    let installed = work.join("installed");
    whole(&old, &installed);
    let source = File::open(&new.archive).unwrap();
    let index = RuntimeIndex::from_archive(&source, &new.asset.index).unwrap();
    let reuse = index.plan_reuse(&[installed.clone()], &mut |_, _| {});
    let want = index.spans(&reuse);
    let bytes: u64 = want.iter().map(|s| s.1 - s.0).sum();
    assert!(bytes < new.asset.size * 3 / 4, "{bytes}/{}", new.asset.size);
    // 只有要的那几段是真的,其余是空洞
    let sparse = work.join("sparse");
    let target = File::options()
        .create(true)
        .truncate(true)
        .read(true)
        .write(true)
        .open(&sparse)
        .unwrap();
    target.set_len(new.asset.size).unwrap();
    for &span in &want {
        target
            .write_all_at(&read_span(&source, span).unwrap(), span.0)
            .unwrap();
    }
    assert!(index.damaged(&target, &reuse).unwrap().is_empty());
    let built = work.join("built");
    index
        .build(Some(&target), &reuse, &built, &mut |_, _| {})
        .unwrap();
    assert_eq!(listing(&built), listing(&new.dir));
    let inode = |path: PathBuf| fs::metadata(path).unwrap().ino();
    assert_eq!(
        inode(built.join("bin/java")),
        inode(installed.join("bin/java")),
        "没变的文件应当硬链接"
    );
    assert_ne!(
        inode(built.join("lib/深层/m4.py")),
        inode(installed.join("lib/深层/m4.py")),
        "时间变了的不能连着旧文件"
    );
    // 坏一个字节:只指出那一段
    let span = want[0];
    target
        .write_all_at(b"\xff\xff\xff\xff", span.0 + 40)
        .unwrap();
    assert_eq!(index.damaged(&target, &reuse).unwrap(), [span]);
    let _ = fs::remove_dir_all(&work);
}

#[test]
fn a_repair_only_needs_the_broken_file() {
    let Some((work, _, new)) = two_versions("repair") else {
        return;
    };
    let installed = work.join("installed");
    whole(&new, &installed);
    let index = RuntimeIndex::from_installed(&installed, &new.asset.index).unwrap();
    let intact = index.plan_reuse(&[installed.clone()], &mut |_, _| {});
    assert!(index.spans(&intact).is_empty() && intact.space == 0);
    fs::write(installed.join("bin/java"), b"broken").unwrap();
    let broken = index.plan_reuse(&[installed.clone()], &mut |_, _| {});
    assert_eq!(index.spans(&broken).len(), 1);
    // 清单被改过就不认
    fs::write(installed.join(INDEX_FILE), b"{}").unwrap();
    assert!(RuntimeIndex::from_installed(&installed, &new.asset.index).is_none());
    let _ = fs::remove_dir_all(&work);
}

#[test]
fn an_index_that_points_outside_is_refused() {
    for name in ["../evil", "/etc/evil", "a/../../evil", ""] {
        let text = serde_json::json!({
            "members": [[0, 1, "x"]], "dirs": [], "links": [],
            "files": [[name, 420, 1, 1, "x", 0]],
        });
        assert!(
            RuntimeIndex::parse(text.to_string().into_bytes()).is_err(),
            "{name}"
        );
    }
}
