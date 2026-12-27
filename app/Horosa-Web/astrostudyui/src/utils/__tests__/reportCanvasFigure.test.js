// 天球 / 三维盘的报告盘图:取眼前最大的那块画布,不拿旁边的小图充数;有正经盘面的页照旧取盘面。
jest.mock('../pageScreenshot', ()=>({ screenshotFontEmbedCssForMode: async ()=>'', captureWebglEngineFrame: ()=>global.__frame || null }));
import { canvasFigure, inkBox } from '../aiExport/report/chartFigure';

const URL_OF = (c)=>`data:image/png;base64,${c.repeat(3000)}`;
let drawn;
let blankFor;   // 头几次读到的是还没画上东西的画布
beforeEach(()=>{
	drawn = [];
	blankFor = 0;
	global.__frame = null;
	document.body.innerHTML = '<div id="mainContent"></div>';
	global.Image = class { set src(v){ this._s = v; this.naturalWidth = 3000; this.naturalHeight = 1500; setTimeout(()=>this.onload(), 0); } get src(){ return this._s; } };
	HTMLCanvasElement.prototype.getContext = function(){ return { drawImage: (img)=>{ if(this.width !== 480){ drawn.push(img.src); } }, getImageData: (x, y, w, h)=>{ const data = new Uint8ClampedArray(w * h * 4); if(blankFor > 0){ blankFor -= 1; }else{ data[40] = 30; } return { data }; } }; };
	HTMLCanvasElement.prototype.toDataURL = function(){ return URL_OF(this.dataset.t || 'o'); };
});
function put(tag, w, h, t){
	const e = document.createElement(tag);
	if(tag === 'canvas'){ e.width = w; e.height = h; e.dataset.t = t || 'c'; }
	Object.defineProperty(e, 'offsetParent', { value: document.body });
	Object.defineProperty(e, 'clientWidth', { value: w }); Object.defineProperty(e, 'clientHeight', { value: h });
	e.getBoundingClientRect = ()=>({ width: w, height: h });
	document.getElementById('mainContent').appendChild(e);
	return e;
}

test('画布比找到的小图大 → 取画布;三维引擎给得出一帧就用那一帧', async ()=>{
	const strip = put('svg', 1400, 160);
	put('canvas', 1400, 700, 'c');
	expect((await canvasFigure(null, strip)).w).toBe(1400);
	expect(drawn[0]).toBe(URL_OF('c'));
	global.__frame = { dataUrl: URL_OF('g'), width: 2800, height: 1400 };
	const f = await canvasFigure(null, strip);
	expect(drawn[1]).toBe(URL_OF('g'));
	expect([f.w, f.h, f.png.width, f.png.height]).toEqual([1400, 700, 2000, 1000]);
});

test('别的页留着的引擎帧(长宽比对不上)不拿来充数', async ()=>{
	put('canvas', 1400, 700, 'c');
	global.__frame = { dataUrl: URL_OF('g'), width: 1000, height: 1000 };
	await canvasFigure(null, null);
	expect(drawn[0]).toBe(URL_OF('c'));
});

test('标了盘面的、盘面更大的、画布很小的:照旧取盘面', async ()=>{
	put('canvas', 200, 100, 'c');
	expect(await canvasFigure(null, null)).toBe(null);
	put('canvas', 600, 400, 'd');
	const board = put('div', 500, 300);
	board.setAttribute('data-horosa-export-root', 'x');
	expect(await canvasFigure(null, board)).toBe(null);
	expect(await canvasFigure(null, put('svg', 900, 900))).toBe(null);
});

test('标明不是图的画布(还没放户型图的那块)让开,露出后面的盘面', async ()=>{
	put('canvas', 1400, 1400, 'c').setAttribute('data-figure-omit', '');
	expect(await canvasFigure(null, put('svg', 680, 680))).toBe(null);
	put('canvas', 700, 700, 'd');
	expect((await canvasFigure(null, null)).w).toBe(700);
});

test('画布还空着:等它画上再取;一直没画上就不带图,不放一张白纸', async ()=>{
	put('canvas', 1400, 700, 'c');
	blankFor = 2;
	expect((await canvasFigure(null, null)).w).toBe(1400);
	expect(blankFor).toBe(0);
	blankFor = 99;
	expect(await canvasFigure(null, null, 1)).toEqual({ blank: true });
	expect(drawn.length).toBe(1);
});

test('四周空底收掉、画到的一处不少;微弱的星点不算笔画', ()=>{
	const w = 100, h = 50, px = new Uint8ClampedArray(w * h * 4);
	const dot = (x, y, v)=>{ const i = (y * w + x) * 4; px[i] = v; px[i + 1] = v; px[i + 2] = v; };
	dot(2, 2, 40); dot(97, 47, 40);   // 淡星
	dot(30, 10, 200); dot(69, 39, 200);
	const b = inkBox(px, w, h);
	expect([b.x, b.y, b.w, b.h].map((v)=>Math.round(v * 100) / 100)).toEqual([0.25, 0.15, 0.5, 0.7]);
	expect(inkBox(new Uint8ClampedArray(w * h * 4), w, h)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
});
