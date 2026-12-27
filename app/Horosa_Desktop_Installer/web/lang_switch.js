// Linux 版:启动页右上角的界面语言切换(简体中文 / 繁體中文 / English / 日本語)。
// 首次启动要下载、解压本机组件,得等一阵;语言不必等进了主界面再去设置里找,在这一页就能换。
// 点一下 = 调壳的 set_shell_script_command:壳记下这一档、重建菜单栏、把已开着的壳页面一起换;
// 随后导航到主界面时壳把这一档带过去(见 platform/language.rs)。
// 三个按钮各用自己的语言写(不随当前档翻译:不识中文的人要认得出「English」,反之亦然);
// 字按码位拼出来,不在源码里留中文字面量 —— 上游 jest 逐字扫 web/*.js 的字面量生成三页的字表与对照表,
// 这几个语言名不该进表(它们永远照原样显示)。
(function (root) {
  'use strict';
  if (!root || !root.document) return;
  var doc = root.document;
  var chars = function (codes) { return String.fromCharCode.apply(String, codes); };
  var OPTIONS = [
    { mode: 'hans', label: chars([0x7b80, 0x4f53, 0x4e2d, 0x6587]), lang: 'zh-Hans' },
    { mode: 'hant', label: chars([0x7e41, 0x9ad4, 0x4e2d, 0x6587]), lang: 'zh-Hant' },
    { mode: 'en', label: 'English', lang: 'en' },
    { mode: 'ja', label: chars([0x65e5, 0x672c, 0x8a9e]), lang: 'ja' }
  ];
  var CSS = [
    '.lx-lang{display:inline-flex;align-items:center;gap:2px;margin-right:8px;padding-right:10px;border-right:1px solid var(--line);}',
    '.lx-lang-btn{min-height:32px;padding:0 9px;border:0;border-radius:7px;background:none;color:var(--mut);font:inherit;font-size:12.5px;line-height:1;cursor:pointer;white-space:nowrap;}',
    '.lx-lang-btn:hover{color:var(--fg);background:var(--well);}',
    '.lx-lang-btn:focus-visible{outline:2px solid var(--acc);outline-offset:1px;}',
    '.lx-lang-btn[aria-pressed="true"]{color:var(--fg);background:var(--well);font-weight:600;cursor:default;}',
    ':root[data-density="micro"] .lx-lang{margin-right:4px;padding-right:6px;}',
    ':root[data-density="micro"] .lx-lang-btn{padding:0 6px;}'
  ].join('');

  function currentMode() {
    var api = root.HorosaShellScript;
    var m = api && api.getMode ? api.getMode() : root.__HOROSA_SHELL_SCRIPT;
    return m === 'hant' || m === 'en' || m === 'ja' ? m : 'hans';
  }

  function build() {
    var tools = doc.querySelector('.lx-tools');
    if (!tools || doc.getElementById('langSwitch')) return;
    var style = doc.createElement('style');
    style.textContent = CSS;
    doc.head.appendChild(style);

    var group = doc.createElement('div');
    // horosa-script-keep:显示层转换器不动这一块
    group.className = 'lx-lang horosa-script-keep';
    group.id = 'langSwitch';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Language');
    var buttons = OPTIONS.map(function (opt) {
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'lx-lang-btn';
      btn.textContent = opt.label;
      btn.setAttribute('lang', opt.lang);
      btn.setAttribute('data-script', opt.mode);
      btn.addEventListener('click', function () { choose(opt.mode); });
      group.appendChild(btn);
      return btn;
    });
    tools.insertBefore(group, tools.firstChild);

    function refresh() {
      var now = currentMode();
      buttons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-script') === now ? 'true' : 'false');
      });
    }

    function choose(mode) {
      if (mode === currentMode()) return;
      var api = root.HorosaShellScript;
      var bridge = root.HorosaShellBridge;
      // 先就地换(不等壳回话),壳随后推来的同一档是空转
      if (api && api.setMode) api.setMode(mode);
      refresh();
      if (bridge && bridge.available && bridge.available()) {
        bridge.invoke('set_shell_script_command', { mode: mode }).catch(function () { /* 壳不认:只换了这一页 */ });
      }
    }

    // 壳换档时会对这一页调 HorosaShellScript.setMode(…):跟着更新按钮的选中态
    var api = root.HorosaShellScript;
    if (api && api.setMode && !api.__langSwitchWrapped) {
      var inner = api.setMode;
      api.setMode = function (next) {
        var out = inner(next);
        refresh();
        return out;
      };
      api.__langSwitchWrapped = true;
    }
    refresh();
    // 建窗注入的档可能已过时:向壳确认一次
    var bridge = root.HorosaShellBridge;
    if (bridge && bridge.available && bridge.available()) {
      bridge.invoke('get_shell_script_command').then(function (m) {
        if (api && api.setMode) api.setMode(m);
        refresh();
      }).catch(function () {});
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})(typeof window !== 'undefined' ? window : null);
