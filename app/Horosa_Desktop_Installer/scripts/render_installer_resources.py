#!/usr/bin/env python3
"""生成 macOS 安装器(.pkg)的多语言资源目录,交给 productbuild --resources。

安装器按系统语言挑一套 .lproj:en / zh-Hans / zh-Hant(繁体含港澳台)/ ja;系统是别的语言时用英文。每套含
  Localizable.strings  安装器标题、「装不了」提示、「安装类型」一步的界面语言选项(Distribution 里按键查)
  welcome.html         欢迎页:装的是什么、安装器与软件各用哪种语言(四种语言各一行)、系统要求、装到哪、只从官方渠道下载
  license.html         许可页:《最终用户许可协议与服务条款》全文(docs/legal 单源;繁体由页面转换器生成后入库;日文是参考译本)
  conclusion.html      结束页:怎么打开、界面语言(四种语言各一行)、帮助与反馈、怎么卸载

文案单源 installer-resources/installer_strings.json(四栏;繁体一栏由前端 jest 锁与页面转换器逐字一致)。
应用名按语言取 release_config.json 的 appName / appNameHant / appNameEn / appNameJa。

用法:
  python3 render_installer_resources.py --out DIR [--config release_config.json] [--version X.Y.Z]
  python3 render_installer_resources.py --check     # 只渲染到临时目录并自检(预检用),不留文件
"""
import argparse
import html
import json
import os
import re
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
INSTALLER_ROOT = os.path.dirname(HERE)
REPO_ROOT = os.path.dirname(INSTALLER_ROOT)
RES_DIR = os.path.join(INSTALLER_ROOT, 'installer-resources')
STRINGS_PATH = os.path.join(RES_DIR, 'installer_strings.json')
DEFAULT_CONFIG = os.path.join(INSTALLER_ROOT, 'config', 'release_config.json')
TAURI_CONF = os.path.join(INSTALLER_ROOT, 'src-tauri', 'tauri.conf.json')

# (安装器语言目录, 文案栏, 应用名配置键, 许可协议来源)
LANGS = (
    ('en', 'en', 'appNameEn', os.path.join(REPO_ROOT, 'docs', 'legal', 'en', 'Terms-of-Service-and-EULA.md')),
    ('zh-Hans', 'hans', 'appName', os.path.join(REPO_ROOT, 'docs', 'legal', '最终用户许可协议与服务条款.md')),
    ('zh-Hant', 'hant', 'appNameHant', os.path.join(RES_DIR, 'license.zh-Hant.md')),
    ('ja', 'ja', 'appNameJa', os.path.join(RES_DIR, 'license.ja.md')),
)
HTML_LANG = {'en': 'en', 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant', 'ja': 'ja'}
# Localizable.strings 的键 → 文案 id(Distribution 的 <title> 与 installation-check 脚本按这些键查)
STRINGS_KEYS = (
    ('CHECK_ARCH_TITLE', 'check.arch.title'),
    ('CHECK_ARCH_MESSAGE', 'check.arch.message'),
    ('CHECK_OS_TITLE', 'check.os.title'),
    ('CHECK_OS_MESSAGE', 'check.os.message'),
)
PLACEHOLDERS = ('app', 'version', 'shared', 'releases', 'issues', 'finder', 'lang', 'step')
# 「安装类型」一步的界面语言选项:Distribution 的 choice 按这些键取标题 / 说明。语言名用各自的本名(不翻译,
# 与应用顶栏「设置」里的写法一致);INSTALLER_UI_LANGUAGE = 这套 .lproj 的目录名,新装时默认勾安装器此刻的语言。
UI_LANGUAGE_CHOICES = (('CHOICE_UI_EN', 'English'), ('CHOICE_UI_HANS', '简体中文'), ('CHOICE_UI_HANT', '繁體中文'), ('CHOICE_UI_JA', '日本語'))
CHOICE_KEYS = tuple(k for k, _ in UI_LANGUAGE_CHOICES) + ('CHOICE_UI_KEEP',)

CSS = """
:root { color-scheme: light dark; }
body { margin: 0; padding: 2px 4px 12px; background: transparent; color: #1d1d1f;
       font: 13px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "PingFang TC", "Hiragino Sans", "Helvetica Neue", sans-serif; }
h1 { font-size: 17px; font-weight: 600; margin: 0 0 10px; }
h2 { font-size: 13px; font-weight: 600; margin: 16px 0 4px; }
h3 { font-size: 12.5px; font-weight: 600; margin: 12px 0 2px; }
p { margin: 0 0 8px; }
ul { margin: 0 0 8px; padding-left: 20px; }
li { margin: 2px 0; }
blockquote { margin: 0 0 10px; padding: 6px 10px; border: 1px solid rgba(0, 0, 0, 0.14); border-radius: 6px; }
hr { border: 0; border-top: 1px solid rgba(0, 0, 0, 0.14); margin: 12px 0; }
code, .path { font: 12px "SF Mono", Menlo, monospace; word-break: break-all; }
.license { font-size: 12px; }
.langs span { display: block; margin: 0 0 3px; }
@media (prefers-color-scheme: dark) {
  body { color: #f2f2f7; }
  blockquote, hr { border-color: rgba(255, 255, 255, 0.2); }
}
"""


def fail(msg):
    print(f'render_installer_resources: {msg}', file=sys.stderr)
    sys.exit(1)


def load_json(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def fill(text, values):
    def rep(m):
        key = m.group(1)
        if key not in values:
            fail(f'未知占位符 {{{key}}}')
        return values[key]
    return re.sub(r'\{([a-z]+)\}', rep, text)


def esc(s):
    return html.escape(s, quote=True)


def inline_md(text):
    """行内:转义后再处理 **粗体** 与 `代码`;链接只留文字与地址(安装器里不放可点链接)。"""
    out = esc(text)
    out = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: f'{m.group(1)} ({m.group(2)})', out)
    out = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', out)
    out = re.sub(r'`([^`]+)`', r'<code>\1</code>', out)
    return out


def md_to_html(md):
    """法律文档所用的 Markdown 子集:标题 / 段落(行内换行保留)/ 无序与有序列表 / 引用块 / 分隔线。"""
    lines = md.replace('\r\n', '\n').split('\n')
    out = []
    para = []
    list_open = None

    def flush_para():
        if para:
            out.append('<p>' + '<br>'.join(inline_md(x) for x in para) + '</p>')
            para.clear()

    def close_list():
        nonlocal list_open
        if list_open:
            out.append(f'</{list_open}>')
            list_open = None

    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        if line.startswith('>'):
            flush_para()
            close_list()
            block = []
            while i < len(lines) and lines[i].startswith('>'):
                block.append(re.sub(r'^>\s?', '', lines[i].rstrip()))
                i += 1
            out.append('<blockquote>' + md_to_html('\n'.join(block)) + '</blockquote>')
            continue
        m_h = re.match(r'^(#{1,4})\s+(.*)$', line)
        m_ul = re.match(r'^\s*[-*]\s+(.*)$', line)
        m_ol = re.match(r'^\s*\d+\.\s+(.*)$', line)
        if not line.strip():
            flush_para()
            close_list()
        elif re.match(r'^-{3,}$', line.strip()):
            flush_para()
            close_list()
            out.append('<hr>')
        elif m_h:
            flush_para()
            close_list()
            level = min(len(m_h.group(1)), 3)
            out.append(f'<h{level}>{inline_md(m_h.group(2))}</h{level}>')
        elif m_ul or m_ol:
            flush_para()
            tag = 'ul' if m_ul else 'ol'
            if list_open != tag:
                close_list()
                out.append(f'<{tag}>')
                list_open = tag
            out.append(f'<li>{inline_md((m_ul or m_ol).group(1))}</li>')
        else:
            close_list()
            para.append(line.strip())
        i += 1
    flush_para()
    close_list()
    return '\n'.join(out)


def page(lang_dir, title, body, extra_class=''):
    cls = f' class="{extra_class}"' if extra_class else ''
    return (
        '<!DOCTYPE html>\n'
        f'<html lang="{HTML_LANG[lang_dir]}">\n<head>\n<meta charset="utf-8">\n'
        f'<title>{esc(title)}</title>\n<style>{CSS}</style>\n</head>\n'
        f'<body{cls}>\n{body}\n</body>\n</html>\n'
    )


def strings_file(pairs):
    def q(s):
        return s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n')
    return ''.join(f'"{k}" = "{q(v)}";\n' for k, v in pairs)


def four_lines(table, config, lang_dir, sid, values):
    """一条文案四种语言各一行,这一页自己的语言排最前。步骤名用这一页的写法 —— 读者在屏幕上看到的就是它。"""
    rows = sorted(LANGS, key=lambda x: x[0] != lang_dir)
    return '<p class="langs">' + ''.join(
        f'<span lang="{HTML_LANG[d]}">{esc(fill(table[sid][col], dict(values, app=config[name_key])))}</span>'
        for d, col, name_key, _src in rows) + '</p>'


def render(out_dir, config_path, version):
    table = load_json(STRINGS_PATH)
    config = load_json(config_path)
    ids = [k for k in table if not k.startswith('_')]
    owner, repo = config.get('repoOwner'), config.get('repoName')
    shared = config.get('sharedRootName')
    if not (owner and repo and shared and config.get('appName')):
        fail('release_config 缺 repoOwner / repoName / sharedRootName / appName')
    base_url = f'https://github.com/{owner}/{repo}'
    for lang_dir, col, name_key, license_src in LANGS:
        app = config.get(name_key)
        if not app:
            fail(f'release_config 缺 {name_key}(安装器 {lang_dir} 的应用名)')
        # finder = 访达 / 聚焦搜索里看到的名字(应用包名 = 简体 appName,不随安装器语言变)
        values = {'app': app, 'version': version, 'shared': shared, 'finder': config['appName'],
                  'releases': f'{base_url}/releases', 'issues': f'{base_url}/issues', 'lang': '{lang}',
                  'step': table['step.type'][col]}
        t = {}
        for k in ids:
            text = table[k].get(col)
            if not text:
                fail(f'{k} 缺 {col} 一栏')
            t[k] = fill(text, values)
        if '{lang}' not in t['choice.ui.title']:
            fail(f'choice.ui.title 的 {col} 一栏缺 {{lang}}')
        choice_pairs = []
        for key, endonym in UI_LANGUAGE_CHOICES:
            choice_pairs += [(key, t['choice.ui.title'].replace('{lang}', endonym)), (key + '_DESC', t['choice.ui.desc'])]
        choice_pairs += [('CHOICE_UI_KEEP', t['choice.ui.keep.title']), ('CHOICE_UI_KEEP_DESC', t['choice.ui.keep.desc'])]
        leftover = [k for k in ids if k != 'choice.ui.title' and '{lang}' in t[k]]
        if leftover:
            fail(f'{{lang}} 只能用在 choice.ui.title:{leftover}')
        lproj = os.path.join(out_dir, f'{lang_dir}.lproj')
        os.makedirs(lproj, exist_ok=True)
        pairs = ([('INSTALLER_TITLE', app), ('INSTALLER_UI_LANGUAGE', lang_dir)]
                 + [(key, t[sid]) for key, sid in STRINGS_KEYS] + choice_pairs)
        with open(os.path.join(lproj, 'Localizable.strings'), 'w', encoding='utf-8') as fh:
            fh.write(strings_file(pairs))

        def li(sid):
            return f'<li>{esc(t[sid])}</li>'
        welcome = '\n'.join([
            f'<h1>{esc(t["welcome.heading"])}</h1>',
            f'<p>{esc(t["welcome.intro"])}</p>',
            four_lines(table, config, lang_dir, 'welcome.lang', values),
            f'<h2>{esc(t["welcome.req.heading"])}</h2>',
            '<ul>' + ''.join(li(s) for s in ('welcome.req.chip', 'welcome.req.os', 'welcome.req.disk')) + '</ul>',
            f'<h2>{esc(t["welcome.what.heading"])}</h2>',
            '<ul>' + ''.join(li(s) for s in ('welcome.what.app', 'welcome.what.runtime', 'welcome.what.data')) + '</ul>',
            f'<p>{esc(t["welcome.official"])}</p>',
        ])
        conclusion = '\n'.join([
            f'<h1>{esc(t["conclusion.heading"])}</h1>',
            f'<p>{esc(t["conclusion.open"])}</p>',
            four_lines(table, config, lang_dir, 'conclusion.lang', values),
            f'<p>{esc(t["conclusion.help"])}</p>',
            f'<p>{esc(t["conclusion.uninstall"])}</p>',
        ])
        if not os.path.isfile(license_src):
            fail(f'许可协议来源缺失:{license_src}')
        with open(license_src, encoding='utf-8') as fh:
            license_html = md_to_html(fh.read())
        for name, body, cls in (('welcome.html', welcome, ''), ('license.html', license_html, 'license'),
                                ('conclusion.html', conclusion, '')):
            with open(os.path.join(lproj, name), 'w', encoding='utf-8') as fh:
                fh.write(page(lang_dir, app, body, cls))


def self_check(out_dir):
    """渲染结果自检:四套齐、每套四件、键齐、无残留占位符、HTML 无原样 Markdown 记号。"""
    problems = []
    for lang_dir, _col, _k, _src in LANGS:
        lproj = os.path.join(out_dir, f'{lang_dir}.lproj')
        for name in ('Localizable.strings', 'welcome.html', 'license.html', 'conclusion.html'):
            p = os.path.join(lproj, name)
            if not os.path.isfile(p) or os.path.getsize(p) == 0:
                problems.append(f'{lang_dir}: 缺 {name}')
                continue
            text = open(p, encoding='utf-8').read()
            if re.search(r'\{(%s)\}' % '|'.join(PLACEHOLDERS), text):
                problems.append(f'{lang_dir}/{name}: 有没填的占位符')
            if name in ('welcome.html', 'conclusion.html') and sorted(re.findall(r'<span lang="([^"]+)">[^<]', text)) != sorted(HTML_LANG.values()):
                problems.append(f'{lang_dir}/{name}: 界面语言那一段没有四种语言各一行')
            if name.endswith('.html') and ('**' in text or re.search(r'^#{1,4} ', text, re.M)):
                problems.append(f'{lang_dir}/{name}: Markdown 记号没转成 HTML')
            if name == 'Localizable.strings':
                for key in (['INSTALLER_TITLE', 'INSTALLER_UI_LANGUAGE'] + [k for k, _ in STRINGS_KEYS]
                            + [k for c in CHOICE_KEYS for k in (c, c + '_DESC')]):
                    if f'"{key}" = "' not in text:
                        problems.append(f'{lang_dir}: Localizable.strings 缺 {key}')
    zh = open(os.path.join(out_dir, 'zh-Hans.lproj', 'welcome.html'), encoding='utf-8').read()
    en = open(os.path.join(out_dir, 'en.lproj', 'welcome.html'), encoding='utf-8').read()
    if re.search(r'[\u4e00-\u9fff]', re.sub(r'<title>.*?</title>|<p class="langs">.*?</p>', '', en)):
        problems.append('en 欢迎页里有中文')
    if not re.search(r'[\u4e00-\u9fff]', zh):
        problems.append('zh-Hans 欢迎页里没有中文')
    ja = open(os.path.join(out_dir, 'ja.lproj', 'license.html'), encoding='utf-8').read()
    if not re.search(r'[\u3041-\u3096]', ja):
        problems.append('ja 许可页里没有日文')
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out')
    ap.add_argument('--config', default=DEFAULT_CONFIG)
    ap.add_argument('--version')
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    version = args.version or load_json(TAURI_CONF).get('version') or '0.0.0'
    if args.check:
        with tempfile.TemporaryDirectory(prefix='horosa-installer-res-') as tmp:
            render(tmp, args.config, version)
            problems = self_check(tmp)
        if problems:
            for p in problems:
                print(f'  ✗ {p}', file=sys.stderr)
            sys.exit(1)
        print('installer resources ok: en / zh-Hans / zh-Hant / ja × 欢迎页 / 许可页 / 结束页 / Localizable.strings')
        return
    if not args.out:
        fail('需要 --out 或 --check')
    render(args.out, args.config, version)
    problems = self_check(args.out)
    if problems:
        for p in problems:
            print(f'  ✗ {p}', file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
