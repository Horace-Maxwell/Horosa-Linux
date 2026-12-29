#!/usr/bin/env python3
"""把运行环境目录打成 tar.gz,让桌面壳能只下变了的部分、并行解开。

    python3 packaging/pack_runtime.py <runtime-payload 目录> <输出.tar.gz> <输出.json>

归档由许多独立的 gzip 段首尾相接而成(`tar -xzf` 照常能解),每段装着若干个完整的 tar 条目;最后一段是文件清单
`.files.json`:每段的位置、长度、sha256,每个文件的权限、时间、sha256 与所在的段。壳升级时先取清单,本机已有的文件
按内容复用,只按段去取缺的。输出.json 会烘进安装包(见 build_linux.sh):整包的大小与 sha256、解开后的大小、清单的位置与 sha256。
"""
import concurrent.futures
import hashlib
import io
import json
import os
import pathlib
import sys
import tarfile
import zlib

GROUP = 512 * 1024          # 小文件凑够这么多就收一段
FIRST = "runtime-manifest.json"  # 放最前:读版本号不用解整包
INDEX = ".files.json"


def digest(data) -> str:
    return hashlib.sha256(data).hexdigest()[:32]


def entry(name, stat, kind, data=b"", target=""):
    info = tarfile.TarInfo(name)
    info.type, info.linkname, info.size = kind, target, len(data)
    info.mode, info.mtime = stat.st_mode & 0o7777, int(stat.st_mtime)
    head = info.tobuf(tarfile.GNU_FORMAT, "utf-8", "surrogateescape")
    return head + data + b"\0" * (-len(data) % 512)


def gzip_member(raw) -> bytes:
    packer = zlib.compressobj(9, zlib.DEFLATED, 31)
    return packer.compress(raw) + packer.flush()


def main() -> None:
    root, target, facts = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
    top = "runtime-payload"
    dirs, links, files = [], [], []
    for folder, names, plain in os.walk(root):
        names.sort()
        here = pathlib.Path(folder)
        for name in sorted(names + plain):
            path = here / name
            rel = path.relative_to(root).as_posix()
            (links if path.is_symlink() else dirs if path.is_dir() else files).append(rel)
    files.sort(key=lambda rel: (rel != FIRST, rel))

    groups, batch, size = [], [], 0
    for rel in files:
        length = (root / rel).stat().st_size
        if batch and (size + length > GROUP or rel == files[1]):
            groups.append(batch)
            batch, size = [], 0
        batch.append(rel)
        size += length
    groups.append(batch)

    def pack(number):
        raw, rows = io.BytesIO(), []
        if number == 0:
            raw.write(entry(top, root.stat(), tarfile.DIRTYPE))
            for rel in dirs:
                raw.write(entry(f"{top}/{rel}", (root / rel).stat(), tarfile.DIRTYPE))
        for rel in groups[number]:
            data, stat = (root / rel).read_bytes(), (root / rel).stat()
            raw.write(entry(f"{top}/{rel}", stat, tarfile.REGTYPE, data))
            rows.append([rel, stat.st_mode & 0o7777, len(data), int(stat.st_mtime), digest(data), number])
        if number == len(groups) - 1:
            for rel in links:
                raw.write(entry(f"{top}/{rel}", (root / rel).lstat(), tarfile.SYMTYPE, target=os.readlink(root / rel)))
        return gzip_member(raw.getbuffer()), rows

    whole = hashlib.sha256()
    index = {"members": [], "dirs": [[rel, (root / rel).stat().st_mode & 0o7777] for rel in dirs],
             "links": [[rel, os.readlink(root / rel)] for rel in links], "files": []}
    offset = 0
    with open(target, "wb") as out, concurrent.futures.ThreadPoolExecutor(os.cpu_count()) as pool:
        def put(packed):
            nonlocal offset
            out.write(packed)
            whole.update(packed)
            offset += len(packed)
            return [offset - len(packed), len(packed), digest(packed)]

        # 分批交给线程池,免得整包压缩结果都堆在内存里
        step = 256
        for start in range(0, len(groups), step):
            for packed, rows in pool.map(pack, range(start, min(start + step, len(groups)))):
                index["members"].append(put(packed))
                index["files"].extend(rows)
        text = json.dumps(index, ensure_ascii=False, separators=(",", ":")).encode()
        tail = entry(f"{top}/{INDEX}", root.stat(), tarfile.REGTYPE, text)
        place = put(gzip_member(tail + b"\0" * 1024))
    unpacked = sum(row[2] for row in index["files"]) + len(text)
    facts.write_text(json.dumps({
        "name": target.name, "version": json.loads((root / FIRST).read_text())["version"], "size": offset,
        "sha256": whole.hexdigest(), "unpackedSize": unpacked, "files": len(files) + len(links),
        "index": {"offset": place[0], "length": place[1], "sha256": place[2], "textSha256": digest(text)},
    }, indent=2) + "\n")
    print(f"{target.name}:{offset / 1e6:.0f} MB,{len(groups) + 1} 段,{len(files)} 个文件,解开 {unpacked / 1e6:.0f} MB,清单 {place[1] / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
