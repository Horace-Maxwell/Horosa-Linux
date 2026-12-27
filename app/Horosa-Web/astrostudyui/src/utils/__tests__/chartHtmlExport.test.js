// 单文件交互盘面网页:找盘 / 说明净化 / 两套快照(切主题后一定切回)/ 页面离线(零外链 + CSP)/ 说明登记接线
import { markChartTip, markChartTipSelection, chartTipHtml, hasChartTip, plainTipHtml } from '../chartTipRegistry';
import {
	sanitizeTipHtml, findChartExportRoot, captureChartVariants, buildChartHtmlDocument, chartHtmlFileName, EXPORT_ROOT_ATTR,
} from '../chartHtmlExport';
import { watchChartAppearance, redrawChartsNowForExport } from '../chartDrawGuard';
import { fitSvgTextWidth } from '../svgDesignBox';
import * as AstroConst from '../../constants/AstroConst';

const fs = require('fs');
const path = require('path');
const { readSource } = require('./helpers/sourceSet');

const SRC = path.resolve(__dirname, '../..');
const SVG_NS = 'http://www.w3.org/2000/svg';

function sized(el, w, h){
	Object.defineProperty(el, 'clientWidth', { configurable: true, get: ()=>w });
	Object.defineProperty(el, 'clientHeight', { configurable: true, get: ()=>h });
	return el;
}

function mountSvgChart(){
	document.body.innerHTML = '<div class="ant-tabs-tabpane-active" id="pane"></div>';
	const pane = sized(document.getElementById('pane'), 900, 700);
	Object.defineProperty(pane, 'offsetWidth', { configurable: true, get: ()=>900 });
	Object.defineProperty(pane, 'offsetHeight', { configurable: true, get: ()=>700 });
	const svg = sized(document.createElementNS(SVG_NS, 'svg'), 600, 600);
	svg.setAttribute('id', 'chart');
	const defs = document.createElementNS(SVG_NS, 'defs');
	const grad = document.createElementNS(SVG_NS, 'linearGradient');
	grad.setAttribute('id', 'g1');
	defs.appendChild(grad);
	svg.appendChild(defs);
	for(let i = 0; i < 24; i += 1){
		const t = document.createElementNS(SVG_NS, 'text');
		t.textContent = `星${i}`;
		t.setAttribute('fill', 'url(#g1)');
		t.setAttribute('onclick', 'alert(1)');
		svg.appendChild(t);
	}
	pane.appendChild(svg);
	return { pane, svg };
}

afterEach(()=>{
	document.documentElement.removeAttribute('data-horosa-appearance');
	document.body.removeAttribute('data-horosa-appearance');
});

describe('说明登记', ()=>{
	it('登记生成函数,取的时候才生成;d3 选择集里每个节点都登记', ()=>{
		const a = document.createElement('span');
		const b = document.createElement('span');
		let n = 0;
		markChartTip(a, ()=>{ n += 1; return '<b>甲</b>'; });
		expect(n).toBe(0);
		expect(chartTipHtml(a)).toBe('<b>甲</b>');
		expect(n).toBe(1);
		const sel = { each(fn){ [a, b].forEach((el)=>fn.call(el)); } };
		markChartTipSelection(sel, ()=>'乙');
		expect(chartTipHtml(b)).toBe('乙');
		expect(hasChartTip(document.createElement('i'))).toBe(false);
		markChartTip(a, ()=>{ throw new Error('x'); });
		expect(chartTipHtml(a)).toBe('');
		markChartTip(null, ()=>'x');   // React 卸载时回调传 null:不报错
		expect(plainTipHtml('立命 子\n<b>宿</b>')).toBe('<div style="white-space:pre-line;">立命 子\n&lt;b&gt;宿&lt;/b&gt;</div>');
		expect(plainTipHtml(['甲', '乙'])).toContain('甲\n乙');
		expect(plainTipHtml('  ')).toBe('');
	});
});

describe('说明净化', ()=>{
	it('只留排版标签与安全样式;脚本、事件、图片、外链样式一律去掉', ()=>{
		const out = sanitizeTipHtml('<div style="color:red" onclick="x()">天机<script>alert(1)</script><img src=x onerror="alert(2)">'
			+ '<a href="javascript:alert(3)">链</a><span style="background:url(http://e.com/x.png)">底</span><font color="#c41e28">吉</font></div>');
		expect(out).toContain('天机');
		expect(out).toContain('style="color:red"');
		expect(out).not.toMatch(/script|onerror|onclick|<img|javascript:|url\(|<a\b/i);
		expect(out).toContain('链');          // 链接拆成纯文字
		expect(out).toContain('<span style="color:#c41e28">吉</span>');
		expect(sanitizeTipHtml('')).toBe('');
	});
});

describe('找盘', ()=>{
	it('有明确标记的容器优先;没有就取活动页里最大的一张矢量盘', ()=>{
		const { pane, svg } = mountSvgChart();
		expect(findChartExportRoot(pane)).toBe(svg);
		const box = sized(document.createElement('div'), 500, 400);
		box.setAttribute(EXPORT_ROOT_ATTR, 'qimen');
		pane.appendChild(box);
		expect(findChartExportRoot(pane)).toBe(box);
		// 缺省范围是整个主工作区:盘不在面积最大的活动页签里也找得到(六壬右栏是很长的滚动页签)
		document.body.innerHTML = '<div id="mainContent"><div class="ant-tabs-tabpane-active" id="side"></div><div class="ant-tabs-tabpane-active" id="mid"></div></div>';
		sized(document.getElementById('side'), 335, 4800);
		const mid = sized(document.getElementById('mid'), 1000, 800);
		const svg2 = sized(document.createElementNS(SVG_NS, 'svg'), 700, 700);
		for(let i = 0; i < 30; i += 1){ svg2.appendChild(document.createElementNS(SVG_NS, 'line')); }
		mid.appendChild(svg2);
		expect(findChartExportRoot()).toBe(svg2);
		document.body.innerHTML = '<div class="ant-tabs-tabpane-active"><p>没有盘</p></div>';
		expect(findChartExportRoot(document.querySelector('.ant-tabs-tabpane-active'))).toBe(null);
	});
});

describe('两套快照', ()=>{
	it('当场切到另一套重画、取下,再切回原主题与调色板;说明进表、id 加前缀、事件属性去掉', ()=>{
		const { svg } = mountSvgChart();
		document.documentElement.setAttribute('data-horosa-appearance', 'light');
		document.body.setAttribute('data-horosa-appearance', 'light');
		AstroConst.setColorTheme(AstroConst.DefaultColorTheme);
		const paletteBefore = AstroConst.AstroColor;
		const seen = [];
		const detach = watchChartAppearance((o)=>{
			seen.push([o && o.now, document.documentElement.getAttribute('data-horosa-appearance')]);
		});
		markChartTip(svg.querySelector('text'), ()=>'<div>天机:<b>智慧</b></div>');
		try{
			const cap = captureChartVariants(svg);
			expect(cap.current).toBe('light');
			expect(cap.variants.light).toBeTruthy();
			expect(cap.variants.dark).toBeTruthy();
			// 宿主当场重画两次:先在暗色下、再在亮色下(切回)
			expect(seen).toEqual([[true, 'dark'], [true, 'light']]);
			expect(document.documentElement.getAttribute('data-horosa-appearance')).toBe('light');
			expect(document.body.getAttribute('data-horosa-appearance')).toBe('light');
			expect(AstroConst.AstroColor).toBe(paletteBefore);
			const l = cap.variants.light.html;
			expect(l).toContain('id="l-g1"');
			expect(l).toMatch(/url\((&quot;)?#l-g1(&quot;)?\)/);
			expect(l).not.toMatch(/url\((&quot;)?#g1/);
			expect(l).not.toMatch(/onclick/);
			expect(l).toMatch(/data-tip="0"/);
			expect(cap.variants.dark.html).toContain('id="d-g1"');
			expect(cap.tips).toEqual(['<div>天机:<b>智慧</b></div>']);
			expect(cap.variants.light.w).toBe(600);
		}finally{
			detach();
		}
	});
	it('另一套当场重画时登记的单行字量字,取快照前量完(快照里是缩过的字号)', ()=>{
		const { svg } = mountSvgChart();
		document.documentElement.setAttribute('data-horosa-appearance', 'light');
		document.body.setAttribute('data-horosa-appearance', 'light');
		const t = svg.querySelector('text');
		t.setAttribute('font-size', '16');
		t.getComputedTextLength = ()=>200 * Number(t.getAttribute('font-size') || 16) / 16;   // 16 号时 200 宽,行宽 100 → 缩到 8
		const detach = watchChartAppearance((o)=>{ if(o && o.now){ fitSvgTextWidth(t, 100, 6); } });
		try{
			const cap = captureChartVariants(svg);
			expect(cap.variants.dark.html).toMatch(/font-size="8"/);
		}finally{
			detach();
		}
	});
	it('另一套中途出错也一定切回原主题', ()=>{
		const { svg } = mountSvgChart();
		document.documentElement.setAttribute('data-horosa-appearance', 'dark');
		const detach = watchChartAppearance(()=>{ throw new Error('画不了'); });
		try{
			const cap = captureChartVariants(svg);
			expect(cap.current).toBe('dark');
			expect(document.documentElement.getAttribute('data-horosa-appearance')).toBe('dark');
			expect(cap.variants.dark).toBeTruthy();
		}finally{
			detach();
		}
	});
	it('卸载的宿主不再被当场重画', ()=>{
		let n = 0;
		const detach = watchChartAppearance(()=>{ n += 1; });
		detach();
		redrawChartsNowForExport();
		expect(n).toBe(0);
	});
});

describe('报告取图:按给定宽度重排', ()=>{
	const { registerZoomSyncRemeasure } = require('../zoomSyncRemeasure');
	const board = (attrs)=>{
		document.body.innerHTML = `<div id="b" style="color: red" ${attrs}><b>一</b></div>`;
		const el = document.getElementById('b');
		const wide = ()=>parseFloat(el.style.width) || 1100;
		Object.defineProperty(el, 'offsetWidth', { configurable: true, get: wide });
		Object.defineProperty(el, 'offsetHeight', { configurable: true, get: ()=>1100 });
		return el;
	};
	it('标了可重排的盘:取图那一刻窄,量盘函数跟着跑;取完一字不差地还原', ()=>{
		const el = board('data-figure-fluid="scale"');
		const seen = [];
		const off = registerZoomSyncRemeasure(()=>seen.push(el.style.width));
		const before = el.outerHTML;
		const cap = captureChartVariants(el, { width: 620 });
		off();
		expect(cap.variants.light.w).toBe(620);
		expect(seen[0]).toBe('620px');
		expect(seen[seen.length - 1]).toBe('');
		expect(el.outerHTML).toBe(before);
	});
	it('按比例的连高一起缩,随内容的高放开;没标的、不给宽度的、本来就窄的都不动', ()=>{
		const styles = (attrs, opts, narrow)=>{
			const el = board(attrs);
			if(narrow){ el.style.width = '600px'; }
			const got = [];
			const off = registerZoomSyncRemeasure(()=>got.push(el.style.height));
			captureChartVariants(el, opts);
			off();
			return got[0];
		};
		expect(styles('data-figure-fluid="scale"', { width: 620 })).toBe('620px');
		expect(styles('data-figure-fluid="flow"', { width: 620 })).toBe('auto');
		expect(styles('', { width: 620 })).toBeUndefined();
		expect(styles('data-figure-fluid="flow"', undefined)).toBeUndefined();
		expect(styles('data-figure-fluid="flow"', { width: 620 }, true)).toBeUndefined();
	});
	it('英文界面里格子字多的盘按 data-figure-wide-en 放宽重画,别的语言照常收窄', ()=>{
		const at = (script)=>{
			const spy = jest.spyOn(require('../scriptMode'), 'currentScriptMode').mockReturnValue(script);
			const el = board('data-figure-fluid="flow" data-figure-wide-en="960"');
			const got = [];
			const off = registerZoomSyncRemeasure(()=>got.push(el.style.width));
			captureChartVariants(el, { width: 620 });
			off();
			spy.mockRestore();
			return got[0];
		};
		expect(at('en')).toBe('960px');
		expect(at('hans')).toBe('620px');
	});
	it('报告里独占一行的图:字小的(data-figure-row)、横着看的(data-figure-shape)、英文界面里放宽的', ()=>{
		const { takesFullRow } = require('../chartHtmlExport');
		const of = (attr, v)=>{ const el = document.createElement('div'); if(attr){ el.setAttribute(attr, v); } return takesFullRow(el); };
		expect(of()).toBe(false);
		expect(of('data-figure-row', '')).toBe(true);
		expect(of('data-figure-shape', '760x420')).toBe(true);
		expect(of('data-figure-wide-en', '960')).toBe(false);
	});
	it('横着看的图标了 data-figure-shape:报告里放到给定的宽高重画,跟着容器走;不是给报告的不动,取完还原', ()=>{
		const { watchExportRedraw } = require('../chartDrawGuard');
		document.body.innerHTML = '<div id="h" style="color: red"><svg id="s" data-figure-shape="760x400" width="1200" height="1200" viewBox="0 0 1200 1200"><text x="1" y="9">一</text></svg></div>';
		const host = document.getElementById('h');
		const seen = [];
		const off = watchExportRedraw(()=>seen.push([host.style.width, host.style.height].join(' ')));
		const before = host.outerHTML;
		captureChartVariants(document.getElementById('s'), { width: 620 });
		expect(seen[0]).toBe('760px 400px');
		expect(seen[seen.length - 1]).toBe(' ');
		expect(host.outerHTML).toBe(before);
		seen.length = 0;
		captureChartVariants(document.getElementById('s'));
		expect(seen.every((x)=>x === ' ')).toBe(true);
		off();
	});
});

describe('取样式', ()=>{
	it('有变换的元素一定带上变换原点(缺省值随盒子大小变,不能与样板盒子比);没有变换的不写原点', ()=>{
		document.body.innerHTML = '<div id="pane" class="ant-tabs-tabpane-active"><div id="root"><div id="t" style="width:600px;height:800px;transform:scale(0.5);transform-origin:0 0"></div><div id="n" style="width:10px;height:10px"></div></div></div>';
		const root = sized(document.getElementById('root'), 300, 400);
		const cap = captureChartVariants(root);
		const html = cap.variants.light.html;
		expect(html).toMatch(/<div id="l-root" class="l0"><div id="l-t" class="l1"><\/div><div id="l-n" class="l2"><\/div><\/div>/);
		const doc = buildChartHtmlDocument(cap, { title: 't' });
		const rule = (cls)=>{ const m = doc.match(new RegExp(`\\.${cls}\\{([^}]*)\\}`)); return m ? m[1] : ''; };
		expect(rule('l1')).toMatch(/transform-origin:0(px)? 0(px)?/);
		expect(rule('l1')).toMatch(/width:600px/);
		expect(rule('l2')).not.toMatch(/transform-origin/);
	});
	it('自带斜体 / 粗体的标签,页面里已经改回正常字形的,导出页里也写明正常(省了就又变回斜体)', ()=>{
		document.body.innerHTML = '<div id="pane" class="ant-tabs-tabpane-active"><div id="root" style="font-style:normal;font-weight:400"><em id="e" style="font-style:normal">行青龙</em><span id="s">木乡</span></div></div>';
		const cap = captureChartVariants(sized(document.getElementById('root'), 300, 400));
		const of = (id)=>{ const c = (cap.variants.light.html.match(new RegExp(`id="l-${id}" class="([a-z0-9]+)"`)) || [])[1]; const m = c && cap.variants.light.css.match(new RegExp(`\\.${c}\\{([^}]*)\\}`)); return m ? m[1] : ''; };
		expect(of('e')).toMatch(/font-style:normal/);
		expect(of('s')).not.toMatch(/font-style/);
	});
});

describe('审查补修', ()=>{
	it('矢量盘里内嵌的 data: 图片照带(外链不带);svg 的 <title> 转成说明并去掉;按钮的提示不当说明', ()=>{
		const { svg } = mountSvgChart();
		const img = document.createElementNS(SVG_NS, 'image');
		img.setAttribute('href', 'data:image/png;base64,AAAA');
		svg.appendChild(img);
		const ext = document.createElementNS(SVG_NS, 'image');
		ext.setAttribute('href', 'https://example.com/x.png');
		svg.appendChild(ext);
		const t = svg.querySelectorAll('text')[3];
		const title = document.createElementNS(SVG_NS, 'title');
		title.textContent = '寅宫:天府';
		t.appendChild(title);
		const fo = document.createElementNS(SVG_NS, 'foreignObject');
		const btn = document.createElement('button');
		btn.setAttribute('title', '收起盘外的十二建星外环');
		btn.textContent = '十二建星';
		fo.appendChild(btn);
		svg.appendChild(fo);
		const cap = captureChartVariants(svg);
		const html = cap.variants.light.html;
		expect(html).toContain('href="data:image/png;base64,AAAA"');
		expect(html).not.toContain('example.com');
		expect(html).not.toMatch(/<title>/);
		expect(cap.tips.join('')).toContain('寅宫:天府');
		expect(cap.tips.join('')).not.toContain('十二建星外环');
	});
	it('盒模型一律写(导出页全局 border-box);取样时冻结过渡,取完撤掉冻结', ()=>{
		document.body.innerHTML = '<div id="pane" class="ant-tabs-tabpane-active"><div id="root"><div id="c" style="box-sizing:content-box;width:20px;padding:4px"></div></div></div>';
		const root = sized(document.getElementById('root'), 300, 400);
		const seen = [];
		const detach = watchChartAppearance(()=>{ seen.push(!!document.querySelector('style[data-horosa-export-freeze]')); });
		try{
			const cap = captureChartVariants(root);
			const doc = buildChartHtmlDocument(cap, { title: 't' });
			const m = cap.variants.light.html.match(/id="l-c" class="(l\w+)"/);
			expect(doc).toMatch(new RegExp(`\\.${m[1]}\\{[^}]*box-sizing:content-box`));
		}finally{
			detach();
		}
		expect(seen).toEqual([true, true]);
		expect(document.querySelector('style[data-horosa-export-freeze]')).toBeNull();
	});
	it('样式表里的 < 转义(不会提前结束 <style>);说明里带反斜杠转义的样式不要;页面脚本算卡片边框、离开时收起', ()=>{
		const doc = buildChartHtmlDocument({ current: 'light', variants: { light: { html: '<div></div>', css: '.l0{content:"</style><script>x</script>"}', w: 10, h: 10, svg: false, bg: '' } }, vars: {}, tips: [] }, { title: 't' });
		expect(doc).not.toContain('</style><script>x');
		expect(doc).toContain('\\3c /style>');
		expect(sanitizeTipHtml('<span style="background:u\\72 l(http://e.com/x)">字</span>')).toBe('<span>字</span>');
		const src = fs.readFileSync(path.join(SRC, 'utils/chartHtmlExport.js'), 'utf8');
		expect(src).toMatch(/borderLeftWidth/);
		expect(src).toMatch(/addEventListener\('focusout'/);
	});
	it('说明自带的英文对照分区属性留着(转写时按它取对照);值不合规的不要', ()=>{
		expect(sanitizeTipHtml('<div data-horosa-i18n="qmxiang dunjia">休门</div>')).toBe('<div data-horosa-i18n="qmxiang dunjia">休门</div>');
		expect(sanitizeTipHtml('<div data-horosa-i18n="x&quot;onclick">休门</div>')).toBe('<div>休门</div>');
	});
});

describe('页面', ()=>{
	it('离线:零外链、CSP 禁网;亮暗两套 + 跟随系统;说明表与交互脚本在位', ()=>{
		const { svg } = mountSvgChart();
		document.documentElement.setAttribute('data-horosa-appearance', 'light');
		markChartTip(svg.querySelector('text'), ()=>'<div>说明</div>');
		const html = buildChartHtmlDocument(captureChartVariants(svg), { title: '紫微斗数', exportedAt: new Date(2026, 11, 18, 9, 5) });
		expect(html).toMatch(/^<!DOCTYPE html>/);
		expect(html).toContain('Content-Security-Policy');
		expect(html).toContain("default-src 'none'");
		expect(html).not.toMatch(/(src|href)\s*=\s*["']?(https?:)?\/\//i);
		expect(html).not.toMatch(/@import|url\(\s*['"]?https?:/i);
		expect(html).toContain('prefers-color-scheme: dark');
		expect(html).toContain('data-hx-theme="system"');
		expect(html).toContain('class="hx-v hx-light"');
		expect(html).toContain('class="hx-v hx-dark"');
		expect(html).toContain('id="hx-tips"');
		expect(html).toContain('2026-12-18 09:05');
		expect(html).toContain('<title>紫微斗数');
		expect(html).toContain('width=device-width');
		// 说明表里的 </script> 不会提前结束脚本块
		const cap = captureChartVariants(svg);
		cap.tips = ['<div></script><script>alert(1)</script></div>'];
		expect(buildChartHtmlDocument(cap, { title: 'x' })).not.toContain('</script><script>alert(1)');
	});
	it('布局视口变量不带进网页(说明框尺寸落回真实视口单位);页面样式无裸视口单位', ()=>{
		const { svg } = mountSvgChart();
		const rootStyle = document.documentElement.style;
		rootStyle.setProperty('--horosa-lvh', '7px');
		rootStyle.setProperty('--horosa-accent', 'rgb(1, 2, 3)');
		try{
			expect(window.getComputedStyle(document.documentElement).getPropertyValue('--horosa-lvh').trim()).toBe('7px');
			markChartTip(svg.querySelector('text'), ()=>'<div style="max-height:calc(40 * var(--horosa-lvh, 1vh));color:var(--horosa-accent)">说明</div>');
			const cap = captureChartVariants(svg);
			const vars = Object.values(cap.vars);
			expect(vars.length).toBeGreaterThan(0);
			vars.forEach((v)=>{
				expect(v['--horosa-accent']).toBe('rgb(1, 2, 3)');
				expect(Object.keys(v).filter((k)=>/^--horosa-lv/.test(k))).toEqual([]);
			});
			const html = buildChartHtmlDocument(cap, { title: 'x' });
			expect(html).not.toMatch(/--horosa-lv[wh]\s*:/);
			const css = html.slice(html.indexOf('<style'), html.indexOf('</style>'));
			expect(css.replace(/var\(--horosa-lv[wh], 1v[wh]\)/g, '')).not.toMatch(/(?<![\w.-])\d+(\.\d+)?v[wh](?![\w-])/);
		}finally{
			rootStyle.removeProperty('--horosa-lvh');
			rootStyle.removeProperty('--horosa-accent');
		}
	});
	it('文件名:技法名 + 时刻,去掉文件系统不认的字符', ()=>{
		expect(chartHtmlFileName('六壬 / 天地盘', new Date(2026, 0, 2, 3, 4))).toBe('六壬_天地盘_20260102-0304.html');
	});
});

describe('接线(读源码)', ()=>{
	it('网页画的盘都标了「这就是盘」:报告里的盘图与交互盘面网页按标记取,漏标就没有盘', ()=>{
		const marked = {
			'components/xiaoliuren/XiaoLiuRenMain.js': 'xiaoliuren', 'components/xiaochengtu/XiaoChengTuMain.js': 'xiaochengtu', 'components/wuzhao/WuZhaoBoard.js': 'wuzhao',
			'components/geomancy/main/houseCharts.js': 'geomancy', 'components/sanshi/SanshiUnitedBoard.js': 'sanshi', 'components/yizhangjing/YiZhangJingMain.js': 'yizhangjing',
			'components/astro/IndiaSouthChart.js': 'india', 'components/astro/IndiaNorthChart.js': 'india', 'components/astro/IndiaEastChart.js': 'india',
			'components/xingming/XingMingBoard.js': 'xingming', 'components/tarot/stage/CardStage.js': 'tarot', 'components/lingqi/LingQiMain.js': 'lingqi', 'components/dunjia/DunJiaBoard.js': 'qimen',
		};
		Object.keys(marked).forEach((f)=>{ expect(fs.readFileSync(path.join(SRC, f), 'utf8')).toContain(`${EXPORT_ROOT_ATTR}="${marked[f]}"`); });
	});
	it('两个共用的悬停绑定处与奇门象意都登记说明;主题订阅进当场重画表;紫微宿主当场画', ()=>{
		const helper = readSource(path.join(SRC, 'utils/helper.js'));
		expect(helper).toMatch(/markChartTipSelection\(titleSvg, \(\)=>genHtml\(tipobj, needpadding, forceRich\)\)/);
		const zw = readSource(path.join(SRC, 'components/ziwei/ZWCommHouse.js'));
		expect(zw).toMatch(/markChartTipSelection\(titleSvg,/);
		const qm = readSource(path.join(SRC, 'components/dunjia/DunJiaBoard.js'));
		expect((qm.match(/markChartTip\(el, \(\)=>this\.qimenDocTipHtml\(tipObj\)\)/g) || []).length).toBe(2);
		expect(qm).toContain('data-horosa-export-root="qimen"');
		const guard = fs.readFileSync(path.join(SRC, 'utils/chartDrawGuard.js'), 'utf8');
		expect(guard).toMatch(/THEME_REDRAWERS\.add\(redraw\)/);
		expect(guard).toMatch(/THEME_REDRAWERS\.delete\(redraw\)/);
		const zwc = fs.readFileSync(path.join(SRC, 'components/ziwei/ZiWeiChart.js'), 'utf8');
		expect(zwc).toMatch(/watchChartAppearance\(\(o\)=>\{ if\(o && o\.now\)\{ this\.drawChart\(\); return; \}/);
		const moira = readSource(path.join(SRC, 'components/guolao/GuoLaoMoiraWheel.js'));
		expect(moira).toMatch(/ref: \(el\)=>markChartTip\(el, \(\)=>plainTipHtml\(text\)\)/);
		const header = readSource(path.join(SRC, 'components/homepage/PageHeader.js'));
		expect(header).toContain("key: 'chartHtml'");
		expect(header).toContain("out('export.chartHtml'");
		['components/cntradition/BaZiFineChart.js', 'components/cntradition/BaZiAncientChart.js'].forEach((f)=>{
			expect(fs.readFileSync(path.join(SRC, f), 'utf8')).toContain('data-horosa-export-root="bazi"');
		});
	});
});
