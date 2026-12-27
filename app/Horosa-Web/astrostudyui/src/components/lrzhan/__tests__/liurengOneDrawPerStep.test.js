// 六壬一次步进只画一遍盘:行年随后回来、盘上写的干支与岁数没变就不重画;方盘文字整批量、整批挪,落点与逐个量写逐字相同。
import * as d3 from 'd3';
import LiuRengChart from '../LiuRengChart';
import RengChart from '../RengChart';

const ZI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const JIANG = ['贵人', '螣蛇', '朱雀', '六合', '勾陈', '青龙', '天空', '白虎', '太常', '玄武', '太阴', '天后'];

beforeEach(()=>{ window.localStorage.clear(); });

describe('行年回来要不要重画', ()=>{
	const mk = ()=>{
		const props = { value: { nongli: { time: '子' }, objects: [] }, fields: {}, liureng: { a: 1 }, runyear: { year: '甲子', age: 38, guaDate: '2026-01-01' }, gender: 1, zhangshengElem: '土', guireng: 2, panStyleName: '' };
		const c = new LiuRengChart(props);
		c.rengchart.draw = jest.fn();
		c.props = props;
		c.drawChart();
		return { c, set: (p)=>{ const prev = c.props; c.props = { ...prev, ...p }; c.componentDidUpdate(prev); return c.rengchart.draw.mock.calls.length; } };
	};
	test('只有后端附带的起课参数不同 → 不重画', ()=>{
		expect(mk().set({ runyear: { year: '甲子', age: 38, guaDate: '2026-01-02' } })).toBe(1);
	});
	test('干支、岁数、性别、课、盘式任一变 → 重画', ()=>{
		expect(mk().set({ runyear: { year: '乙丑', age: 38 } })).toBe(2);
		expect(mk().set({ runyear: { year: '甲子', age: 39 } })).toBe(2);
		expect(mk().set({ runyear: null })).toBe(2);
		expect(mk().set({ gender: 0 })).toBe(2);
		expect(mk().set({ liureng: { a: 2 } })).toBe(2);
		expect(mk().set({ chartType: 1 })).toBe(2);
	});
	test('关开关 → 附带参数不同也重画(旧行为)', ()=>{
		window.localStorage.setItem('horosa.perf.liurengOneDraw', '0');
		expect(mk().set({ runyear: { year: '甲子', age: 38, guaDate: '2026-01-02' } })).toBe(2);
	});
});

describe('方盘文字居中', ()=>{
	let log; let orig;
	beforeEach(()=>{
		log = [];
		orig = window.SVGElement.prototype.getBBox;
		// 假排版:字宽按字数与码位定,左缘比锚点偏一点(真字形的边距),盒子跟着 x 走
		window.SVGElement.prototype.getBBox = function getBBox(){
			log.push('r');
			const t = this.textContent; const x = Number(this.getAttribute('x'));
			const w = t.length * 20 + (t.charCodeAt(0) % 7) / 3;
			return { x: x - w / 2 + (t.charCodeAt(0) % 5) / 10, y: 0, width: w, height: 20 };
		};
	});
	afterEach(()=>{ window.SVGElement.prototype.getBBox = orig; });

	const board = ()=>{
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		document.body.appendChild(svg);
		const c = new RengChart({ id: 'x', chartObj: null, fields: null, tooltipId: null, nongli: { dayGanZi: '壬辰' }, liureng: null, runyear: null, gender: 1, zhangshengElem: '土', guireng: 2, panStyleName: '' });
		c.nongli = { dayGanZi: '壬辰' };
		c.svgTopgroup = d3.select(svg).append('g');
		c.prepareChuang = ()=>({ cuangs: { liuQin: ['父母', '兄弟', '子孙'], cuang: ['空子', '甲寅', '辰'], tianJiang: ['贵人', '白虎', '天后'] } });
		c.ke = [['贵人', '子', '壬'], ['白虎', '卯', '子'], ['青龙', '午', '辰'], ['天后', '酉', '午']];
		c.rengs = [{ downZi: ZI, upZi: ZI.slice(4).concat(ZI.slice(0, 4)), houseTianJiang: JIANG, bindHouseTooltip(){}, bindShenTooltip(){}, bindStemTooltip(){} }];
		const setAttr = window.SVGElement.prototype.setAttribute;
		const spy = jest.spyOn(window.SVGElement.prototype, 'setAttribute').mockImplementation(function set(k, v){ if(k === 'x' && this.tagName === 'text'){ log.push('w'); } return setAttr.call(this, k, v); });
		c.drawSimpleBody({ x: 0, y: 0, w: 900, h: 800 });
		spy.mockRestore();
		const html = svg.innerHTML;
		svg.remove();
		return html;
	};
	// 「写后又读」的次数 = 引擎被迫重排的次数
	const forced = ()=>log.reduce((n, op, i)=>(op === 'r' && (i === 0 || log[i - 1] === 'w') ? n + 1 : n), 0);

	test('整批与逐个:整盘标记逐字相同;强制重排从每字一次降到一次', ()=>{
		const on = board(); const onForced = forced(); const onReads = log.filter((x)=>x === 'r').length;
		log = [];
		window.localStorage.setItem('horosa.perf.liurengBatchMeasure', '0');
		const off = board(); const offForced = forced();
		expect(on).toBe(off);
		expect(onReads).toBeGreaterThanOrEqual(56);
		expect(onForced).toBe(1);
		expect(offForced).toBeGreaterThanOrEqual(56);
	});

	test('量不了(隐藏 / 无排版)→ 保持缺省对齐,不抛', ()=>{
		window.SVGElement.prototype.getBBox = ()=>{ throw new Error('no layout'); };
		expect(()=>board()).not.toThrow();
	});
});
