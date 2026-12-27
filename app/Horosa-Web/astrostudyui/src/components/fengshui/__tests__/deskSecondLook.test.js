// 风水工作台几处:删空度数不把房子转向、读不出的户型图不留上一套、盘外松手不接着转、空白方格不被晚到的照片顶掉、
// 导出的盘上字与屏上同一种说法且不出格、日文解读只换一遍、择日换了年要说
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa, toJaKanji } from '../../../utils/scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../../../utils/scriptConvert/hantConverter';
import HouseSection from '../desk/HouseSection';
import { patchHouse, houseView, houseInto, zeriYearNote, normalizeDesk } from '../desk/houseModel';
import { putPlan } from '../desk/houseCase';
import { boardOf } from '../desk/boardData';
import { computeLiqi } from '../liqiWorkspace/compute';
import { liqiDefaultState } from '../liqiWorkspace/options';
import { paintBoard } from '../desk/boardPaint';
import { card, note, row, plainText } from '../desk/reading';
import LuopanDial from '../charts/LuopanDial';
import FengShuiMain from '../FengShuiMain';

global.React = global.React || React;
const SM = require('../../../utils/scriptMode');
if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, onchange: null, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false }); }
let host;
beforeEach(()=>{ window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); SM.__resetScriptModeForTest(); });
async function use(mode){
	SM.__resetScriptModeForTest();
	SM.__setEnConverterForTest(toEn);
	const { setKanjiBase } = require('../../../utils/scriptConvert/jaConverter');
	if(setKanjiBase){ setKanjiBase(toHant, toHantClassic); }
	SM.__setConverterForTest(toHant);
	if(SM.__setJaConverterForTest){ SM.__setJaConverterForTest(toJa, toJaKanji); }
	await SM.applyScriptMode(mode);
}

test('🔴 向首度数一个字一个字删空:坐向回到动手之前的那一个', ()=>{
	let house = normalizeDesk({ house: { xiang: '午', deg: 180 } }).house;
	const Box = ()=>{ const [h, set] = React.useState(house); house = h; return <HouseSection house={h} view={houseView(h)} onHouse={(p)=>set((x)=>patchHouse(x, p))} />; };
	act(()=>{ ReactDOM.render(<Box />, host); });
	const input = host.querySelector('[data-fsd-field="deg"] input');
	act(()=>{ Simulate.focus(input); });
	['18', '1', ''].forEach((v)=>act(()=>{ Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); }));
	expect(house.deg).toBe(''); expect(house.xiang).toBe('午');
	// 真量了一个度数:照旧跟着走
	act(()=>{ Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '270'); input.dispatchEvent(new Event('input', { bubbles: true })); });
	expect(house.xiang).toBe('酉');
});

test('🔴 事盘里的户型图读不出来:画布上不留上一套房子的图与标记', ()=>{
	const RealImage = window.Image; let made = null;
	window.Image = function(){ made = made || this; };
	const engine = { loadSeq: 0, img: 'old', imgLoaded: true, planName: '甲', markers: [1], captureState: ()=>({}), applySnapshot(s){ this.markers = s.markers; }, resize(){}, initHistory(){}, setStatus(){}, emit(){} };
	let err = null;
	try{ putPlan(engine, { image: 'data:image/png;base64,xx', state: {} }, ()=>false, (e)=>{ err = e; }); made.onerror(); }finally{ window.Image = RealImage; }
	expect(err).toBeTruthy(); expect(engine.imgLoaded).toBe(false); expect(engine.markers).toEqual([]); expect(engine.planName).toBe('');
});

test('🔴 罗盘:按下以后在盘外松手,再移回来不转', ()=>{
	const got = [];
	act(()=>{ ReactDOM.render(<LuopanDial size={400} deg={10} onDegChange={(d)=>got.push(d)} />, host); });
	const svg = host.querySelector('svg'); svg.getBoundingClientRect = ()=>({ left: 0, top: 0, width: 400, height: 400 });
	const fire = (name, x, y, buttons)=>act(()=>{ Simulate[name](svg, { clientX: x, clientY: y, button: 0, buttons, pointerId: 1 }); });
	fire('pointerDown', 380, 200, 1);
	fire('pointerMove', 300, 60, 0); fire('pointerMove', 250, 40, 0);
	expect(got).toEqual([]);
	fire('pointerDown', 380, 200, 1); fire('pointerMove', 300, 60, 1);
	expect(got.length).toBe(1);
});

test('选了空白方格:还在解的那张照片作废', ()=>{
	const used = [], page = { engine: { loadSeq: 4, useImage: (...a)=>used.push(a) }, restoreSeq: 0, planSig: '', setState(){} };
	const real = HTMLCanvasElement.prototype.getContext, url = HTMLCanvasElement.prototype.toDataURL;
	HTMLCanvasElement.prototype.getContext = ()=>new Proxy({}, { get: (o, k)=>(k === 'measureText' ? ()=>({ width: 1 }) : (o[k] !== undefined ? o[k] : ()=>{})), set: (o, k, v)=>{ o[k] = v; return true; } });
	HTMLCanvasElement.prototype.toDataURL = ()=>'data:image/png;base64,xx';
	try{ FengShuiMain.prototype.takeBlank.call(page); }finally{ HTMLCanvasElement.prototype.getContext = real; HTMLCanvasElement.prototype.toDataURL = url; }
	expect(page.engine.loadSeq).toBe(5); expect(used).toHaveLength(1);
});

describe('导出的九宫盘', ()=>{
	const drawn = (school)=>{
		const out = [], real = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function(){
			const px = (f)=>Number((/([\d.]+)px/.exec(f || '') || [0, 10])[1]);
			const c = { font: '', measureText(t){ return { width: Array.from(t).reduce((n, ch)=>n + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0) * px(c.font) }; }, fillText(t, x, y){ out.push({ t, x, y, w: c.measureText(t).width, align: c.textAlign }); } };
			['fillRect', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'arcTo', 'closePath', 'stroke', 'fill', 'translate', 'drawImage'].forEach((k)=>{ c[k] = ()=>{}; });
			return c;
		};
		try{
			const view = houseView(normalizeDesk(null).house), E = houseInto(liqiDefaultState(), view), r = computeLiqi(school, E, {});
			const data = boardOf(school, r, E); if(!data){ return null; }
			paintBoard({ data, view, orient: 'south' });
		}finally{ HTMLCanvasElement.prototype.getContext = real; }
		return out;
	};
	const SCHOOLS = ['bazhai', 'xuankong', 'zibai', 'sanhe'];
	test('🔴 英文:盘上一个中文也不剩,每个字都在画布里', async ()=>{
		await use(SM.UI_EN);
		let boards = 0;
		SCHOOLS.forEach((k)=>{
			const list = drawn(k); if(!list){ return; } boards += 1;
			expect([k, list.filter((x)=>/[\u4e00-\u9fff]/.test(x.t)).map((x)=>x.t)]).toEqual([k, []]);
			list.forEach((x)=>{ const l = x.align === 'center' ? x.x - x.w / 2 : (x.align === 'right' ? x.x - x.w : x.x); expect(l).toBeGreaterThan(-1); expect(l + x.w).toBeLessThan(1761); });
		});
		expect(boards).toBeGreaterThan(1);
	});
	test('日文:方位与屏上同一个词;简体:照原文', async ()=>{
		await use(SM.UI_JA);
		const ja = drawn('bazhai').map((x)=>x.t);
		expect(ja).toContain(SM.toDisplayScript('东南', 'fengshui')); expect(ja).not.toContain('东南');
		await use(SM.SCRIPT_HANS);
		expect(drawn('bazhai').map((x)=>x.t)).toEqual(expect.arrayContaining(['东南', '坐', '向', '坐方', '向方']));
	});
});

test('🔴 日文界面:解读只换一遍,屏上的字就是换好的那一份(卡片里的说明、行、引文的译文都是)', async ()=>{
	await use(SM.UI_JA);
	// 数据里全部有日文译文的条文
	const all = new Set(), walk = (x)=>{ if(typeof x === 'string'){ if(x.length > 3 && x.length < 160 && /[\u4e00-\u9fff]/.test(x)){ all.add(x); } }else if(x && typeof x === 'object'){ Object.values(x).forEach(walk); } };
	[require('../fengshuiDuanyuData'), require('../fengshuiStanceData'), require('../fengshuiHuashaData'), require('../baguaData'), require('../fengshuiXingshiData')].forEach(walk);
	const lines = Array.from(all).filter((t)=>/[\u3040-\u30ff]/.test(plainText(t))).slice(0, 400);
	expect(lines.length).toBeGreaterThan(100);
	const said = lines.map((t)=>plainText(t).replace(/\*\*/g, '').trim());
	act(()=>{ ReactDOM.render(<div data-horosa-i18n="fengshui">{card('断语', <React.Fragment>{lines.map((t, i)=>note(t, undefined, `n${i}`))}{lines.map((t, i)=>row('象意', t, '', `r${i}`))}</React.Fragment>)}</div>, host); });
	await act(async ()=>{ await new Promise((r)=>setTimeout(r, 60)); });
	const seen = (sel)=>Array.from(host.querySelectorAll(sel)).map((x)=>x.textContent.trim());
	const off = (list)=>list.map((t, i)=>[said[i], t]).filter(([a, b])=>a !== b);
	expect(off(seen('.fsd-note'))).toEqual([]); expect(off(seen('.fsd-row-v'))).toEqual([]);
	// 改写过说法的几句:交给页面那一层译,不留简体原句
	const fixed = '辅星翻卦(与八宅大游年同源)；来水宜贪巨武辅(吉星)方、去水宜禄文廉破(凶星)方';
	act(()=>{ ReactDOM.render(<div data-horosa-i18n="fengshui">{card('说明', note(fixed))}</div>, host); });
	await act(async ()=>{ await new Promise((r)=>setTimeout(r, 60)); });
	expect(host.textContent).toMatch(/[\u3040-\u30ff]/); expect(host.textContent).not.toMatch(/翻卦的法子/);
	// 换回简体:不留日文
	await act(async ()=>{ await SM.applyScriptMode(SM.SCRIPT_HANS); await new Promise((r)=>setTimeout(r, 30)); });
	act(()=>{ ReactDOM.render(<div data-horosa-i18n="fengshui">{card('断语', <React.Fragment>{lines.map((t, i)=>note(t, undefined, `n${i}`))}</React.Fragment>)}</div>, host); });
	expect(host.textContent).not.toMatch(/[\u3040-\u30ff]/);
});

test('🔴 择日排不了的年:说按哪一年算;排得了的不说', ()=>{
	const at = (y)=>houseView(patchHouse(normalizeDesk(null).house, { flowYear: y }), new Date(2026, 5, 1));
	expect(zeriYearNote({}, at(1870))).toBe('择日只排 1900 到 2100 年，填的 1870 年排不了，这里按 1900 年算。');
	expect(zeriYearNote({ m: 3, d: 4 }, at(2300))).toContain('按 2100 年算');
	expect(zeriYearNote({}, at(1990))).toBe(''); expect(zeriYearNote({}, at(''))).toBe('');
	expect(houseInto(liqiDefaultState(), at(1870)).zr.year).toBe(1900);
});
