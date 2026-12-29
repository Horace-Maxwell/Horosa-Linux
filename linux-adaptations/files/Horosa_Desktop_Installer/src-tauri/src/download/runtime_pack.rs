//! 运行环境归档的清单:只下变了的文件、并行解开、按文件核对。归档格式见 Linux 仓库的 packaging/pack_runtime.py:
//! 许多独立的 gzip 段首尾相接,每段装若干个完整的 tar 条目,最后一段是清单 `.files.json`。

use crate::download::Span;
use crate::*;
use std::collections::{BTreeSet, HashSet};
use std::os::unix::fs::{FileExt, MetadataExt, PermissionsExt};

/// 归档里的顶层目录
pub(crate) const TOP: &str = "runtime-payload";
const INDEX_FILE: &str = ".files.json";

/// 打包时烘进安装包的 `runtime_asset.json`:这一版壳要的那一份归档。
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RuntimeAsset {
    pub(crate) name: String,
    pub(crate) version: String,
    pub(crate) size: u64,
    pub(crate) sha256: String,
    pub(crate) unpacked_size: u64,
    pub(crate) index: IndexPlace,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct IndexPlace {
    pub(crate) offset: u64,
    pub(crate) length: u64,
    pub(crate) sha256: String,
    /// 解开后的清单文本的哈希:装好的那份 `.files.json` 对得上就不用再下
    pub(crate) text_sha256: String,
}

impl IndexPlace {
    pub(crate) fn span(&self) -> Span {
        (self.offset, self.offset + self.length)
    }
}

#[derive(Deserialize)]
pub(crate) struct RuntimeIndex {
    /// 清单原文,装好后留一份在运行环境里
    #[serde(skip)]
    text: Vec<u8>,
    /// 位置、长度、哈希
    members: Vec<(u64, u64, String)>,
    dirs: Vec<(String, u32)>,
    links: Vec<(String, String)>,
    files: Vec<FileRow>,
}

#[derive(Deserialize)]
struct FileRow(String, u32, u64, u64, String, usize);

impl FileRow {
    fn path(&self) -> &str {
        &self.0
    }
    fn mode(&self) -> u32 {
        self.1
    }
    fn size(&self) -> u64 {
        self.2
    }
    fn mtime(&self) -> u64 {
        self.3
    }
    fn hash(&self) -> &str {
        &self.4
    }
    fn member(&self) -> usize {
        self.5
    }
}

/// 哪些文件本机已有(清单里的第几个 → 现成的文件),其余要从哪几段取。
pub(crate) struct Reuse {
    have: HashMap<usize, PathBuf>,
    members: BTreeSet<usize>,
    /// 摆出新的一份要多占多少磁盘(能硬链接的不占)
    pub(crate) space: u64,
}

impl Reuse {
    /// 什么都没有:整包解开。
    pub(crate) fn nothing(index: &RuntimeIndex) -> Self {
        Self {
            have: HashMap::new(),
            members: (0..index.members.len()).collect(),
            space: index.files.iter().map(FileRow::size).sum(),
        }
    }
}

/// 清单里的哈希都只取 sha256 的前 128 位。
fn short_hash(data: &[u8]) -> String {
    let mut text = format!("{:x}", Sha256::digest(data));
    text.truncate(32);
    text
}

fn hash_file(path: &Path) -> std::io::Result<String> {
    let mut text = crate::download::sha256_of(&mut File::open(path)?)?;
    text.truncate(32);
    Ok(text)
}

fn inflate(packed: &[u8]) -> std::io::Result<Vec<u8>> {
    let mut raw = Vec::new();
    flate2::read::GzDecoder::new(packed).read_to_end(&mut raw)?;
    Ok(raw)
}

fn read_span(archive: &File, (start, end): Span) -> std::io::Result<Vec<u8>> {
    let mut data = vec![0u8; (end - start) as usize];
    archive.read_exact_at(&mut data, start)?;
    Ok(data)
}

fn workers() -> usize {
    thread::available_parallelism().map_or(4, |n| n.get().clamp(2, 8))
}

/// 几个线程分着做 0..count,第一个错误让其余的都停下。`tick` 在调用方线程里报做完了多少。
fn in_parallel<E: Send>(
    count: usize,
    tick: &mut dyn FnMut(usize),
    work: impl Fn(usize) -> std::result::Result<(), E> + Sync,
) -> std::result::Result<(), E> {
    let (next, finished) = (AtomicUsize::new(0), AtomicUsize::new(0));
    let failed = Mutex::new(None);
    thread::scope(|scope| {
        let threads: Vec<_> = (0..workers().min(count))
            .map(|_| {
                scope.spawn(|| loop {
                    let i = next.fetch_add(1, Ordering::Relaxed);
                    if i >= count {
                        return;
                    }
                    if let Err(err) = work(i) {
                        next.store(count, Ordering::Relaxed);
                        failed
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .get_or_insert(err);
                        return;
                    }
                    finished.fetch_add(1, Ordering::Relaxed);
                })
            })
            .collect();
        while threads.iter().any(|t| !t.is_finished()) {
            tick(finished.load(Ordering::Relaxed));
            thread::sleep(Duration::from_millis(20));
        }
    });
    match failed.into_inner().unwrap_or_else(|e| e.into_inner()) {
        Some(err) => Err(err),
        None => Ok(()),
    }
}

impl RuntimeIndex {
    fn parse(text: Vec<u8>) -> Result<Self> {
        let mut index: Self = serde_json::from_slice(&text).context("解析运行环境清单")?;
        let inside = |path: &str| {
            !path.is_empty()
                && Path::new(path)
                    .components()
                    .all(|part| matches!(part, std::path::Component::Normal(_)))
        };
        let names = index.dirs.iter().map(|d| d.0.as_str());
        let names = names.chain(index.links.iter().map(|l| l.0.as_str()));
        if !names
            .chain(index.files.iter().map(FileRow::path))
            .all(inside)
            || index
                .files
                .iter()
                .any(|f| f.member() >= index.members.len())
        {
            return Err(anyhow!("运行环境清单里有不该出现的路径"));
        }
        index.text = text;
        Ok(index)
    }

    /// 从(可能只下了这一段的)归档里取清单;内容不对回 None。
    pub(crate) fn from_archive(archive: &File, place: &IndexPlace) -> Option<Self> {
        let packed = read_span(archive, place.span()).ok()?;
        if short_hash(&packed) != place.sha256 {
            return None;
        }
        let raw = inflate(&packed).ok()?;
        let mut tar = tar::Archive::new(raw.as_slice());
        let mut text = Vec::new();
        tar.entries()
            .ok()?
            .next()?
            .ok()?
            .read_to_end(&mut text)
            .ok()?;
        Self::parse(text).ok()
    }

    /// 装好的运行环境自带的那份,和这一版要的是同一份才用。
    pub(crate) fn from_installed(runtime: &Path, place: &IndexPlace) -> Option<Self> {
        let text = fs::read(runtime.join(INDEX_FILE)).ok()?;
        (short_hash(&text) == place.text_sha256)
            .then(|| Self::parse(text).ok())
            .flatten()
    }

    fn span(&self, member: usize) -> Span {
        let (offset, length, _) = &self.members[member];
        (*offset, offset + length)
    }

    /// 归档里内容不对的段。
    pub(crate) fn damaged(&self, archive: &File, reuse: &Reuse) -> std::io::Result<Vec<Span>> {
        let members: Vec<usize> = reuse.members.iter().copied().collect();
        let bad = Mutex::new(Vec::new());
        in_parallel(members.len(), &mut |_| {}, |i| {
            let member = members[i];
            let span = self.span(member);
            if short_hash(&read_span(archive, span)?) != self.members[member].2 {
                bad.lock().unwrap_or_else(|e| e.into_inner()).push(span);
            }
            Ok::<_, std::io::Error>(())
        })?;
        let mut bad = bad.into_inner().unwrap_or_else(|e| e.into_inner());
        bad.sort_unstable();
        Ok(bad)
    }

    /// 逐个核对现有的文件,内容一样的就留用(改过名的也认)。`tick(已核对, 总数)`。
    pub(crate) fn plan_reuse(&self, old: &[PathBuf], tick: &mut dyn FnMut(usize, usize)) -> Reuse {
        let wanted: HashSet<u64> = self.files.iter().map(FileRow::size).collect();
        let found: Vec<PathBuf> = old
            .iter()
            .flat_map(|root| WalkDir::new(root).into_iter().flatten())
            .filter(|entry| entry.file_type().is_file())
            .filter(|entry| entry.metadata().is_ok_and(|m| wanted.contains(&m.len())))
            .map(|entry| entry.into_path())
            .collect();
        let by_hash = Mutex::new(HashMap::new());
        let total = found.len();
        let _ = in_parallel(total, &mut |done| tick(done, total), |i| {
            if let Ok(hash) = hash_file(&found[i]) {
                by_hash
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .entry(hash)
                    .or_insert_with(|| found[i].clone());
            }
            Ok::<_, ()>(())
        });
        let by_hash = by_hash.into_inner().unwrap_or_else(|e| e.into_inner());
        let mut reuse = Reuse {
            have: HashMap::new(),
            members: BTreeSet::new(),
            space: 0,
        };
        for (i, file) in self.files.iter().enumerate() {
            let old = by_hash.get(file.hash());
            if !old.is_some_and(|path| fs::metadata(path).is_ok_and(|m| linkable(file, &m))) {
                reuse.space += file.size();
            }
            match old {
                Some(path) => {
                    reuse.have.insert(i, path.clone());
                }
                None => {
                    reuse.members.insert(file.member());
                }
            }
        }
        reuse
    }

    pub(crate) fn file_count(&self) -> usize {
        self.files.len()
    }

    pub(crate) fn spans(&self, reuse: &Reuse) -> Vec<Span> {
        reuse.members.iter().map(|&m| self.span(m)).collect()
    }

    /// 在 `dest` 摆出整棵运行环境:现成的文件硬链接(时间或权限不同就复制),其余从归档的段里解出来。
    pub(crate) fn build(
        &self,
        archive: Option<&File>,
        reuse: &Reuse,
        dest: &Path,
        tick: &mut dyn FnMut(usize, usize),
    ) -> Result<()> {
        ensure_dir(dest)?;
        for (dir, _) in &self.dirs {
            fs::create_dir_all(dest.join(dir)).with_context(|| format!("mkdir {dir}"))?;
        }
        let mut rows: HashMap<&str, usize> = HashMap::new();
        for (i, file) in self.files.iter().enumerate() {
            rows.insert(file.path(), i);
        }
        let ready: Vec<(&usize, &PathBuf)> = reuse.have.iter().collect();
        let members: Vec<usize> = reuse.members.iter().copied().collect();
        // 复用的文件按 256 个一份,和要解的段一起分给各线程
        let batches: Vec<_> = ready.chunks(256).collect();
        let total = batches.len() + members.len();
        in_parallel(total, &mut |done| tick(done, total), |i| {
            let Some(batch) = batches.get(i) else {
                let member = members[i - batches.len()];
                let archive = archive.context("缺归档")?;
                let raw = inflate(&read_span(archive, self.span(member))?)?;
                return self.unpack(&raw, &rows, reuse, dest);
            };
            for (row, old) in batch.iter() {
                place_existing(&self.files[**row], old, dest)?;
            }
            Ok(())
        })?;
        for (link, target) in &self.links {
            if !symlink_target_within(dest, Path::new(link), Path::new(target)) {
                return Err(anyhow!("链接指到了目录外面: {link} -> {target}"));
            }
            std::os::unix::fs::symlink(target, dest.join(link))
                .with_context(|| format!("symlink {link}"))?;
        }
        fs::write(dest.join(INDEX_FILE), &self.text)?;
        // 目录权限最后设:只读目录里就建不了文件了
        for (dir, mode) in self.dirs.iter().rev() {
            fs::set_permissions(dest.join(dir), fs::Permissions::from_mode(*mode))?;
        }
        Ok(())
    }

    fn unpack(
        &self,
        raw: &[u8],
        rows: &HashMap<&str, usize>,
        reuse: &Reuse,
        dest: &Path,
    ) -> Result<()> {
        for entry in tar::Archive::new(raw).entries()? {
            let mut entry = entry?;
            if !entry.header().entry_type().is_file() {
                continue;
            }
            let path = entry.path()?.into_owned();
            let Some(name) = path.strip_prefix(TOP).ok().and_then(Path::to_str) else {
                return Err(anyhow!("归档里有不认识的条目: {}", path.display()));
            };
            let Some(&row) = rows.get(name) else {
                continue; // 清单自己
            };
            if reuse.have.contains_key(&row) {
                continue;
            }
            let info = &self.files[row];
            let mut data = Vec::with_capacity(info.size() as usize);
            entry.read_to_end(&mut data)?;
            write_file(info, &data, &dest.join(name))?;
        }
        Ok(())
    }
}

fn linkable(info: &FileRow, old: &fs::Metadata) -> bool {
    old.mtime() == info.mtime() as i64 && old.mode() & 0o7777 == info.mode()
}

fn stamp(file: &File, info: &FileRow) -> std::io::Result<()> {
    file.set_permissions(fs::Permissions::from_mode(info.mode()))?;
    let time = UNIX_EPOCH + Duration::from_secs(info.mtime());
    file.set_times(fs::FileTimes::new().set_modified(time))
}

fn write_file(info: &FileRow, data: &[u8], path: &Path) -> Result<()> {
    let write = || -> std::io::Result<()> {
        let mut file = File::create(path)?;
        file.write_all(data)?;
        stamp(&file, info)
    };
    write().with_context(|| format!("write {}", path.display()))
}

fn place_existing(info: &FileRow, old: &Path, dest: &Path) -> Result<()> {
    let path = dest.join(info.path());
    let place = || -> std::io::Result<()> {
        let meta = fs::metadata(old)?;
        if linkable(info, &meta) && fs::hard_link(old, &path).is_ok() {
            return Ok(());
        }
        // 不用 fs::copy:它连只读权限一起抄,之后就打不开了
        let mut file = File::create(&path)?;
        std::io::copy(&mut File::open(old)?, &mut file)?;
        stamp(&file, info)
    };
    place().with_context(|| format!("reuse {}", path.display()))
}

#[cfg(test)]
mod tests;
