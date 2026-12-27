// 报告里的盘图:控件不进纸面、棋子牌面照留、滚动条与撑高的空白不带、没画齐就等。
jest.mock('../pageScreenshot', ()=>({ screenshotFontEmbedCssForMode: async ()=>'', captureWebglEngineFrame: ()=>null }));
import ReactDOM from 'react-dom';
import { captureReportFigure, figureMarkup, figurePng } from '../aiExport/report/chartFigure';
import { findChartExportRoot } from '../chartHtmlExport';
import LingQiMain from '../../components/lingqi/LingQiMain';

const rect = (l, t, w, h)=>({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t });
beforeEach(()=>{
	document.body.innerHTML = '<div id="mainContent"></div>';
	Element.prototype.getBoundingClientRect = function(){
		const at = this.getAttribute('data-r') || (this.getAttribute('style') || '').replace(/^.*--r:([\d ]+).*$/, '$1');
		const n = `${at}`.split(' ').map(Number);
		return n.length === 4 && n.every(Number.isFinite) ? rect(...n) : rect(0, 0, 400, 300);
	};
});
const board = (inner, attr = '')=>{
	document.getElementById('mainContent').innerHTML = `<div data-horosa-export-root="x" ${attr} style="display:block">${inner}</div>`;
	return document.querySelector('[data-horosa-export-root]');
};

test('盘上的钮、开关、下拉、输入框一律不进图;盘面的字都在', async ()=>{
	board('<p>乾宫</p><button>十二建星</button><span role="switch">开关甲</span><div role="combobox">下拉甲</div><input value="问事"><i data-figure-omit="1">命盘信息</i><b>坤宫</b>');
	const f = await captureReportFigure();
	expect(f.html).toContain('乾宫');
	expect(f.html).toContain('坤宫');
	['十二建星', '开关甲', '下拉甲', '<input', '命盘信息'].forEach((t)=>expect(f.html).not.toContain(t));
});

test('棋子、牌面本身是可点的钮:盘上标了 data-figure-keep 就照留;标明略去的仍不要', async ()=>{
	board('<button>上</button><button>中</button><span data-figure-omit="1">翻面</span>', 'data-figure-keep="1"');
	const f = await captureReportFigure();
	expect(f.html).toContain('上');
	expect(f.html).toContain('中');
	expect(f.html).not.toContain('翻面');
});

test('整盘可点的宫位(role=button 的图形)是盘面,不是控件', async ()=>{
	board('<div role="button">命宫</div>');
	expect((await captureReportFigure()).html).toContain('命宫');
});

test('页上亮着「重算中」:等它收起再取;一直不收就不取', async ()=>{
	board('<p>旧盘</p>');
	const badge = document.createElement('div');
	badge.className = 'horosa-workspace-updating';
	badge.textContent = '重算中';
	document.body.appendChild(badge);
	let done = false;
	const p = captureReportFigure().then((f)=>{ done = true; return f; });
	await new Promise((ok)=>setTimeout(ok, 300));
	expect(done).toBe(false);
	document.querySelector('[data-horosa-export-root] p').textContent = '新盘';
	badge.textContent = '';
	const f = await p;
	expect(f.html).toContain('新盘');
	expect(f.html).not.toContain('旧盘');
});

test('放进版面时按收紧后的位置摆,宽度仍用盘自己的宽', ()=>{
	const m = figureMarkup({ html: '<i></i>', css: '', w: 200, h: 100, dx: -20, dy: -10, rootW: 260, svg: false }, { maxW: 200, maxH: 500 });
	expect(m.html).toContain('left:-20px;top:-10px;width:260px');
});

test('屏上只占一行的字写明不折行;本来就折行的照旧', async ()=>{
	const own = Range.prototype.getClientRects;
	Range.prototype.getClientRects = function(){
		const t = this.startContainer.textContent;
		return /两行/.test(t) ? [rect(0, 0, 80, 14), rect(0, 14, 30, 14)] : [rect(0, 0, 80, 14)];
	};
	try{
		board('<em style="white-space:normal">Fortuna Minor</em><u style="white-space:normal">这一段本来就占两行</u>');
		const f = await captureReportFigure();
		const nowrap = (tag)=>{ const m = new RegExp(`<${tag} class="([^"]*)"`).exec(f.html); return new RegExp(`\\.${m[1]}\\{[^}]*white-space:nowrap`).test(f.css); };
		expect(nowrap('em')).toBe(true);
		expect(nowrap('u')).toBe(false);
	}finally{ Range.prototype.getClientRects = own; }
});

test('灵棋盘:十二枚棋子是可点的钮,一枚不少地进图', async ()=>{
	const inst = new LingQiMain({ fields: null });
	ReactDOM.render(inst.renderCenter(), document.getElementById('mainContent'));
	const start = document.querySelector('#mainContent .horosa-cast-act');
	expect(start).toBe(null);
	const f = await captureReportFigure();
	expect(document.querySelectorAll('[data-horosa-export-root] button').length).toBe(12);
	expect((f.html.match(/<button/g) || []).length).toBe(12);
	ReactDOM.unmountComponentAtNode(document.getElementById('mainContent'));
});

test('位图里网页画的盘按 zoom 放大(带定位的元素不跟 viewBox 走),画布画的盘照旧用 viewBox', async ()=>{
	const srcs = [];
	const RealImage = window.Image;
	window.Image = function(){ const o = {}; Object.defineProperty(o, 'src', { set(v){ srcs.push(decodeURIComponent(v)); setTimeout(()=>o.onload(), 0); } }); return o; };
	const getContext = HTMLCanvasElement.prototype.getContext, toDataURL = HTMLCanvasElement.prototype.toDataURL;
	HTMLCanvasElement.prototype.getContext = ()=>({ fillRect(){}, drawImage(){} });
	HTMLCanvasElement.prototype.toDataURL = ()=>`data:image/png;base64,${'A'.repeat(4000)}`;
	try{
		const f = { xml: '<div>盘</div>', html: '', css: '', w: 200, h: 100, dx: -20, dy: 8, rootW: 260, svg: false };
		expect((await figurePng(f)).width).toBe(500);
		expect(srcs[0]).toContain('style="zoom:2.5"');
		expect(srcs[0]).toContain('margin:8px 0 0 -20px;width:260px');
		expect(srcs[0]).not.toContain('viewBox');
		await figurePng({ ...f, svg: true, xml: '<svg viewBox="0 0 200 100"></svg>' });
		expect(srcs[1]).toContain('viewBox="0 0 200 100"');
	}finally{ window.Image = RealImage; HTMLCanvasElement.prototype.getContext = getContext; HTMLCanvasElement.prototype.toDataURL = toDataURL; }
});

// 择日页两块叠着:正看着找时辰的一页时,「看盘」那一块盖在下面(visibility:hidden)
describe('择日:图与文字是同一刻', ()=>{
	const stage = (away)=>{
		document.getElementById('mainContent').innerHTML = `<style>.zr-layer.is-away:not([data-figure-shown]), .zr-layer.is-away:not([data-figure-shown]) * { visibility: hidden; }</style>
			<div class="zr-layer${away === 'board' ? ' is-away' : ''}" data-figure-layer="board"><div data-horosa-export-root="sanshi"><b>未时三传</b></div></div>
			<div class="zr-layer${away === 'find' ? ' is-away' : ''}"><div data-horosa-export-root="sanshi" data-r="0 0 900 900"><b>另一刻的小盘</b></div></div>`;
		const layer = document.querySelector('[data-figure-layer]');
		Object.defineProperty(layer, 'offsetParent', { value: document.body });
		return layer;
	};
	test.each(['board', 'find'])('盖住的是 %s:都取「看盘」那张,不取旁边的小盘,也不是一张白纸', async (away)=>{
		const layer = stage(away);
		const f = await captureReportFigure();
		expect(f.html).toContain('未时三传');
		expect(f.html).not.toContain('另一刻');
		expect(f.css).not.toContain('visibility:hidden');
		expect(layer.hasAttribute('data-figure-shown')).toBe(false);   // 取完当场收回
	});
	test('存交互盘面网页:先挑看得见的那张', ()=>{
		stage('board');
		expect(findChartExportRoot().textContent).toBe('另一刻的小盘');
		stage('find');
		expect(findChartExportRoot().textContent).toBe('未时三传');
	});
	test('三式盘上补位的空格不写字', ()=>{
		const src = require('fs').readFileSync(require('path').join(__dirname, '../../components/sanshi/SanshiUnitedBoard.js'), 'utf8');
		expect(src).not.toContain('占位');
	});
});

test('渐隐到透明的底纹改成同色平涂:出 PDF 时渐变里的透明度会丢,原样放进去就是一整块黑', async ()=>{
	const { flattenFades } = await import('../aiExport/report/chartFigure');
	const box = document.createElement('div');
	box.innerHTML = '<svg viewBox="0 0 100 100"><defs>'
		+ '<radialGradient id="glow"><stop offset="0" stop-color="rgba(154,106,37,0.08)"></stop><stop offset="1" stop-color="transparent"></stop></radialGradient>'
		+ '<linearGradient id="solid"><stop offset="0" stop-color="#ffffff"></stop><stop offset="1" stop-color="#cccccc"></stop></linearGradient>'
		+ '</defs><circle cx="50" cy="50" r="40" fill="url(#glow)" stroke="#333333"></circle><rect width="10" height="10" fill="url(#solid)"></rect></svg>';
	document.body.appendChild(box);
	flattenFades(box);
	const disc = box.querySelector('circle');
	expect(disc.style.getPropertyValue('fill')).toBe('rgb(154,106,37)');
	expect(disc.style.getPropertyValue('fill-opacity')).toBe('0.04');
	expect(disc.getAttribute('stroke')).toBe('#333333');
	expect(box.querySelector('rect').getAttribute('style')).toBe(null);
	box.remove();
});
