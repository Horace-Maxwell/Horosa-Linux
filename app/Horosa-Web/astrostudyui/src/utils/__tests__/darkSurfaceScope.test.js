// 恒暗区域的令牌作用域合同(静态)。
//
// 病根:有些区域不管界面是亮是暗都固定成暗底(主限天球那块夜空和它的浮层…),里面的分段钮、输入框、下拉、勾选、
// 禁用字却按界面主题取令牌 —— 亮色主题下就是深灰字落在黑底上(天球「显示」浮层里的「观测者 / 球心」实测 2.09:1,
// 年龄轴下拉的「80 / 100 / 120」1.23:1)。逐个控件改色补不完:换一个控件、加一个浮层就又漏一处。
// 做法:区域的根节点挂 .horosa-dark-surface(或把它的根类名列进 01-base 暗色令牌块的选择器),与暗色主题吃同一组令牌。
//
// 锁四件事:
//  ① 暗色令牌块、占星 astro-* 组、焦点环、antd 主色别名,四处列的恒暗区域是同一份名单(漏一处 = 那一组仍是亮色的值);
//  ② 声明在 :root 上、取值引用了「亮暗不同的令牌」的每个别名,都在作用域里重新声明过(别名在哪声明就在哪算定,不会随里层改变);
//  ③ 固定写死暗底、又没有亮色覆盖的规则,自己与里层不许直接取随主题变的文字令牌 —— 要么进作用域,要么字也写死成对给;
//  ④ 禁用态只有一种写法:取 --horosa-text-disabled,不叠透明度;
//  ⑤ 金色的小字取 --horosa-gold-ink:accent / gold 是给线、底、图标、大字用的那一档,作小字在宣纸的淡金底上只有 3.9:1。
// 页面上真看到的颜色由离屏扫荡复核:Horosa_Desktop_Installer/scripts/wkprobe/contrast_sweep.sh。
import fs from 'fs';
import path from 'path';

const { parseLess, lessFilesUnder, normSel } = require('./helpers/lessRules');

const SRC = path.resolve(__dirname, '../..');
const BASE = 'layouts/app/01-base.less';
const DARK_ROOT = ":root[data-horosa-appearance='dark']";

const RULES = [];
lessFilesUnder(SRC).forEach((abs)=>{
	const file = path.relative(SRC, abs);
	parseLess(fs.readFileSync(abs, 'utf8')).forEach((r)=>RULES.push({ ...r, file, sel: r.sel.map((x)=>normSel(x).replace(/^(?::root)+ (?=\.)/, '')) }));   // 为压过亮色覆盖而写的 :root:root:root 前缀不算在名单里
});

// ── 颜色 ──
function parseColor(v){
	const s = `${v}`.trim().toLowerCase();
	let m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
	if(m){ return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] }; }
	m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
	if(!m){ return null; }
	const h = m[1].length === 3 ? m[1].split('').map((c)=>c + c).join('') : m[1];
	return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
}
const lum = (c)=>{ const f = (x)=>{ const v = x / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
const ratio = (a, b)=>{ const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// ── 令牌:根上声明的(亮)与暗色块的 ──
const customOf = (r)=>Object.keys(r.decls).filter((k)=>k.startsWith('--'));
const darkBlock = RULES.find((r)=>r.file === BASE && r.sel.indexOf(DARK_ROOT) >= 0 && customOf(r).length > 50);
const SCOPE = darkBlock ? darkBlock.sel.filter((s)=>s !== DARK_ROOT) : [];
const rootRules = RULES.filter((r)=>r.sel.indexOf(':root') >= 0 && customOf(r).length);
const LIGHT = {};
rootRules.forEach((r)=>customOf(r).forEach((k)=>{ LIGHT[k] = r.decls[k].v; }));
const DARK = {};
if(darkBlock){ customOf(darkBlock).forEach((k)=>{ DARK[k] = darkBlock.decls[k].v; }); }
const refsOf = (v)=>[...`${v}`.matchAll(/var\(\s*(--[\w-]+)/g)].map((m)=>m[1]);
// 亮暗取值不同的令牌:暗色块里写了不一样的值,或取值(逐层)引用了这样的令牌
function varying(name, seen = new Set()){
	if(seen.has(name)){ return false; }
	seen.add(name);
	if(DARK[name] !== undefined && DARK[name] !== LIGHT[name]){ return true; }
	return refsOf(DARK[name] !== undefined ? DARK[name] : LIGHT[name]).some((x)=>varying(x, seen));
}

const inScope = (sel)=>SCOPE.some((s)=>new RegExp(`${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(sel));
const themeOf = (sel)=>{
	const bare = sel.replace(/:not\([^()]*\)/g, '');
	if(/data-horosa-appearance='dark'/.test(bare) || /:not\(\[data-horosa-appearance='light'\]\)/.test(sel)){ return 'dark'; }
	if(/data-horosa-appearance='light'|data-horosa-light-flavor/.test(bare) || /:not\(\[data-horosa-appearance='dark'\]\)/.test(sel)){ return 'light'; }
	return 'both';
};
const strip = (sel)=>sel.replace(/^:root(?:\[[^\]]*\]|:not\([^()]*\))*\s*/, '').trim();

// 写死暗底、没有亮色覆盖的规则,而字取了随主题变的令牌,又有正当理由的:[文件, 选择器里的一段, 理由]
const ALLOW = [
	['components/planetarium/planetarium.less', '.sky-page', '整页根:暗的只有画布那一层,根上的字色是给底栏与面板继承的(它们各自铺着随主题的底);压在天空上的字(.sky-head / .sky-find)另写定色'],
];
// 还没有换成公共写法的目录(禁用态、金色小字两条合同先不管)

const setsBg = (r)=>['background', 'background-color', 'background-image'].map((p)=>r.decls[p]).find(Boolean);
// 固定暗底:值里没有主题令牌、最实的那层颜色近黑(半透明的暗片叠在亮纸上不算暗底)
function fixedDarkBg(v){
	if(/var\(/.test(v)){ return false; }
	const cols = (v.match(/#[0-9a-f]{3,6}\b|rgba?\([^()]*\)/gi) || []).map(parseColor).filter(Boolean);
	return cols.length > 0 && cols.some((c)=>c.a >= 0.6) && cols.filter((c)=>c.a >= 0.6).every((c)=>lum(c) < 0.03);
}
function darkRoots(rules){
	const lightBg = new Set();
	rules.forEach((r)=>{ if(setsBg(r)){ r.sel.forEach((s)=>{ if(themeOf(s) === 'light'){ lightBg.add(strip(s)); } }); } });
	const out = [];
	rules.forEach((r)=>{
		const bg = setsBg(r);
		if(!bg || !fixedDarkBg(bg.v)){ return; }
		r.sel.forEach((s)=>{ if(themeOf(s) === 'both' && !lightBg.has(s) && !inScope(s)){ out.push({ sel: s, file: r.file }); } });
	});
	return out;
}
// 暗底根自己与里层取随主题变的文字令牌的规则;里层自己又铺了底的(浅色小窗压在暗底上)按它自己的底算,不在此列
function themedInkOnDark(rules){
	const roots = darkRoots(rules);
	const own = new Set();
	rules.forEach((r)=>{ if(setsBg(r) && !/^(transparent|none|inherit)$/.test(setsBg(r).v)){ r.sel.forEach((s)=>own.add(`${r.file}|${strip(s)}`)); } });
	const bad = [];
	rules.forEach((r)=>{
		const ink = r.decls.color;
		if(!ink || !refsOf(ink.v).some((x)=>/^--horosa-/.test(x) && varying(x))){ return; }
		r.sel.forEach((s)=>{
			if(themeOf(s) === 'dark' || inScope(s)){ return; }
			const bare = strip(s);
			roots.forEach((root)=>{
				if(bare !== root.sel && !bare.startsWith(`${root.sel} `)){ return; }
				if(bare !== root.sel){
					const parts = bare.slice(root.sel.length).split(' ').filter((x)=>x && x !== '>');
					let acc = root.sel;
					if(parts.some((p)=>{ acc = `${acc} ${p}`; return own.has(`${r.file}|${acc}`); })){ return; }
				}
				if(ALLOW.some(([f, part])=>f === r.file && s.indexOf(part) >= 0)){ return; }
				bad.push(`${r.file} 「${s}」 color: ${ink.v} —— 底是写死的暗色「${root.sel}」`);
			});
		});
	});
	return [...new Set(bad)];
}

describe('恒暗区域:与暗色主题同一组令牌', ()=>{
	it('暗色令牌块上列着恒暗区域的名单,并含通用类 .horosa-dark-surface', ()=>{
		expect(darkBlock).toBeTruthy();
		expect(SCOPE).toContain('.horosa-dark-surface');
	});

	it('占星 astro-* 组 · 焦点环 · antd 主色别名:列的恒暗区域与暗色令牌块是同一份名单', ()=>{
		[['--horosa-astro-gold'], ['--horosa-focus-ring'], ['--ant-primary-color']].forEach(([name])=>{
			const r = rootRules.filter((x)=>x.decls[name]).pop();
			expect([name, r && r.sel.filter((s)=>SCOPE.indexOf(s) >= 0).sort()]).toEqual([name, [...SCOPE].sort()]);
		});
	});

	it('根上每个「取值会随亮暗变」的别名,作用域里都重新声明过', ()=>{
		const miss = [];
		SCOPE.forEach((s)=>{
			const declared = new Set();
			RULES.filter((r)=>r.sel.indexOf(s) >= 0).forEach((r)=>customOf(r).forEach((k)=>declared.add(k)));
			Object.keys(LIGHT).filter((k)=>varying(k) && !declared.has(k)).forEach((k)=>miss.push(`${s} 缺 ${k}: ${LIGHT[k]}`));
		});
		expect(miss).toEqual([]);
	});

	it('写死暗底的区域里不直接取随主题变的文字令牌', ()=>{
		expect(themedInkOnDark(RULES)).toEqual([]);
	});

	it('判别力:坏样本抓得到,好样本放过', ()=>{
		const run = (css)=>themedInkOnDark(parseLess(css).map((r)=>({ ...r, file: 't.less', sel: r.sel.map(normSel) })));
		expect(run('.night { background: #0a0c10; } .night .tab { color: var(--horosa-text-soft); }')).toHaveLength(1);
		expect(run('.night { background: rgba(12, 10, 8, 0.86); color: var(--horosa-text); }')).toHaveLength(1);
		expect(run('.night { background: #0a0c10; .tab { color: #ede6d8; } }')).toEqual([]);                                                       // 字也写死、成对
		expect(run('.night { background: #0a0c10; } .night .card { background: var(--horosa-surface-solid); } .night .card p { color: var(--horosa-text); }')).toEqual([]);   // 里层自己铺了随主题的底
		expect(run(".night { background: #0a0c10; } :root[data-horosa-appearance='light'] .night { background: var(--horosa-bg); } .night p { color: var(--horosa-text); }")).toEqual([]);   // 亮色有覆盖
		expect(run('.shade { background: rgba(0, 0, 0, 0.2); color: var(--horosa-text); }')).toEqual([]);                                           // 薄薄一层暗片,不是暗底
		expect(run('.horosa-dark-surface { background: #0a0c10; } .horosa-dark-surface p { color: var(--horosa-text); }')).toEqual([]);              // 在作用域里
	});

	it('登记表没有过期项', ()=>{
		const files = new Set(RULES.map((r)=>r.file));
		ALLOW.forEach(([f, part, why])=>{
			expect([f, part, !!why]).toEqual([f, part, true]);
			if(files.has(f)){ expect([part, RULES.some((r)=>r.file === f && r.sel.some((s)=>s.indexOf(part) >= 0))]).toEqual([part, true]); }
		});
	});
});

describe('禁用态:全站一种写法', ()=>{
	const DISABLED = /:disabled|\[disabled\]|-disabled\b|\.is-disabled\b/;
	const isDisabledSel = (s)=>DISABLED.test(s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''));
	// 没有字的件(勾选框方块 / 滑块 / 开关轨道 / 日期格底)不在此列
	const NO_INK = /ant-(checkbox|slider|switch|radio)(-|\b)(?!wrapper)|::(before|after)/;

	it('--horosa-text-disabled 在亮 / 经典白 / 暗的页底与面板上都 ≥ 3:1,且比次级字淡(看得出不可用)', ()=>{
		const flavor = RULES.find((r)=>r.file === BASE && r.sel.indexOf(":root[data-horosa-light-flavor='classic']") >= 0);
		[['宣纸', LIGHT], ['经典白', { ...LIGHT, ...Object.fromEntries(customOf(flavor).map((k)=>[k, flavor.decls[k].v])) }], ['暗', { ...LIGHT, ...DARK }]].forEach(([tn, t])=>{
			const ink = parseColor(t['--horosa-text-disabled']);
			['--horosa-bg', '--horosa-surface-solid', '--horosa-surface-raised'].forEach((b)=>{
				const bg = parseColor(t[b]);
				const cr = ratio(ink, bg);
				expect([tn, b, cr >= 3.2, cr < ratio(parseColor(t['--horosa-muted']), bg)]).toEqual([tn, b, true, true]);
			});
		});
	});

	it('禁用规则不用透明度把字压淡', ()=>{
		const bad = [];
		RULES.forEach((r)=>{
			const o = r.decls.opacity;
			if(!o || !(parseFloat(o.v) < 1) || parseFloat(o.v) === 0){ return; }
			r.sel.filter((s)=>isDisabledSel(s) && !NO_INK.test(s)).forEach((s)=>bad.push(`${r.file} 「${s}」 opacity: ${o.v}`));
		});
		expect(bad).toEqual([]);
	});
});

describe('金色的小字取墨色那一档', ()=>{
	const GOLD = /^var\(\s*--horosa-(accent|gold|astro-gold|huangji-accent)\s*(?:,|\))/;
	// 大字(≥ 18px 档)、右侧竖排选择栏(图标为主,字色归竖栏自己的合同)、页眉的品牌标与字号(大字)不在此列
	const BIG = /^(var\(--horosa-fs-(title-lg|heading|display|hero[\w-]*)\)|(19|[2-9]\d)(\.\d+)?px)$/;
	const hits = (rules)=>rules.filter((r)=>r.decls.color && GOLD.test(r.decls.color.v) && !(r.decls['font-size'] && BIG.test(r.decls['font-size'].v)))
		.flatMap((r)=>r.sel.filter((x)=>!/rail|rand(Mark|Text)/.test(x)).map((x)=>`${r.file} 「${x}」 color: ${r.decls.color.v}`));

	it('less 里的字色不直接取 accent / gold', ()=>{
		expect(hits(RULES)).toEqual([]);
	});

	it('判别力', ()=>{
		const run = (css)=>hits(parseLess(css).map((r)=>({ ...r, file: 't.less', sel: r.sel.map(normSel) })));
		expect(run('.a { color: var(--horosa-accent); }')).toHaveLength(1);
		expect(run('.a { font-size: 12px; color: var(--horosa-astro-gold, #e7bd75); }')).toHaveLength(1);
		expect(run('.a { font-size: 24px; color: var(--horosa-accent); } .b { border-color: var(--horosa-accent); } .c { color: var(--horosa-gold-ink); } .d { color: var(--horosa-accent-strong); }')).toEqual([]);
	});
});
