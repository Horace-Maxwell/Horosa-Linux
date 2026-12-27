// 双盘(里圈本命 / 外圈推运)重画守卫:父层每次渲染都新包一层 value,里面还是同一份数据时不重画;
// 数据、显示项、相位档、释义档、盘角信息、主题、尺寸任一变必重画;关开关回到「每次重渲都重画」。
import AstroDoubleChart from '../AstroDoubleChart';
import * as AstroConst from '../../../constants/AstroConst';
import { reuseSameValue } from '../../../utils/chartDrawGuard';

const natal = ()=>({ chart: { objects: [] }, params: { name: '甲', birth: '1990-01-01 10:00:00' } });
const dir = ()=>({ chart: { objects: [] }, params: { datetime: '2026-01-01 10:00:00' }, date: '2026-01-01', pos: { lat: '39n54', lon: '116e24' } });

let dom;
let spy;
const mk = (props)=>{
	const c = new AstroDoubleChart({ showAstroMeaning: 0, planetDisplay: ['Sun'], lotsDisplay: [], chartDisplay: [1], ...props });
	c.chartCircle = { setShowAstroMeaning: jest.fn(), drawDoubleChart: jest.fn() };
	c.set = (p)=>{ c.props = { ...c.props, ...p }; c.drawChart(); };
	c.count = ()=>c.chartCircle.drawDoubleChart.mock.calls.length;
	return c;
};

beforeEach(()=>{
	window.localStorage.clear();
	dom = { clientWidth: 800, clientHeight: 700 };
	spy = jest.spyOn(document, 'getElementById').mockImplementation(()=>dom);
});
afterEach(()=>{ spy.mockRestore(); document.documentElement.removeAttribute('data-horosa-appearance'); });

describe('同一份数据只画一次', ()=>{
	it('value 每次新包、内层引用没换 → 一次', ()=>{
		const n = natal(); const d = dir();
		const c = mk({ value: { natualChart: n, dirChart: d } });
		c.drawChart();
		for(let i = 0; i < 5; i += 1){ c.set({ value: { natualChart: n, dirChart: d } }); }
		expect(c.count()).toBe(1);
	});
	it('外圈盘也是每次新铺一层(带 natalChart)、界高亮每次新算 → 仍一次', ()=>{
		const n = natal(); const d = dir();
		const wrap = ()=>({ value: { natualChart: n, dirChart: { ...d, natalChart: n }, inverse: false }, termHighlight: { sign: 'Aries', start: 0, end: 6 } });
		const c = mk(wrap());
		c.drawChart();
		c.set(wrap()); c.set(wrap());
		expect(c.count()).toBe(1);
	});
	it('关开关 → 每次重渲都重画(旧行为)', ()=>{
		window.localStorage.setItem('horosa.perf.doubleChartStable', '0');
		const n = natal(); const d = dir();
		const c = mk({ value: { natualChart: n, dirChart: d } });
		c.drawChart();
		c.set({ value: { natualChart: n, dirChart: d } });
		expect(c.count()).toBe(2);
	});
});

describe('该重画的一次不少', ()=>{
	const base = ()=>{ const n = natal(); const d = dir(); const c = mk({ value: { natualChart: n, dirChart: d } }); c.drawChart(); return { c, n, d, again: (p)=>c.set({ value: { natualChart: n, dirChart: d }, ...(p || {}) }) }; };
	it.each([
		['换外圈盘', ({ c, n })=>c.set({ value: { natualChart: n, dirChart: dir() } })],
		['换本命盘', ({ c, d })=>c.set({ value: { natualChart: natal(), dirChart: d } })],
		['内外对调标志', ({ c, n, d })=>c.set({ value: { natualChart: n, dirChart: d, inverse: true } })],
		['行星显示集', ({ again })=>again({ planetDisplay: ['Sun', 'Moon'] })],
		['希腊点显示集', ({ again })=>again({ lotsDisplay: ['Pars Fortuna'] })],
		['盘面选项', ({ again })=>again({ chartDisplay: [1, 2] })],
		['星体释义', ({ again })=>again({ showAstroMeaning: 1 })],
		['界高亮', ({ again })=>again({ termHighlight: { sign: 'Taurus', start: 0, end: 8 } })],
		['相位显示档(只写本机设置,不经 props)', ({ again })=>{ window.localStorage.setItem(AstroConst.AspKey, '[0,180]'); again(); }],
		['就地改本命名字', ({ n, again })=>{ n.params.name = '内圈：甲'; again(); }],
		['主题', ({ again })=>{ document.documentElement.setAttribute('data-horosa-appearance', 'light'); again(); }],
		['容器尺寸', ({ again })=>{ dom.clientWidth = 640; again(); }],
	])('%s', (_name, act)=>{
		const b = base();
		act(b);
		expect(b.c.count()).toBe(2);
		b.c.drawChart();
		expect(b.c.count()).toBe(2);
	});
	it('隐藏期(尺寸 0)画的不算数,变可见必画', ()=>{
		const n = natal(); const d = dir();
		dom.clientWidth = 0; dom.clientHeight = 0;
		const c = mk({ value: { natualChart: n, dirChart: d } });
		c.drawChart();
		dom.clientWidth = 800; dom.clientHeight = 700;
		c.set({ value: { natualChart: n, dirChart: d } });
		expect(c.count()).toBe(2);
	});
});

describe('reuseSameValue', ()=>{
	it('少键 / 多键 / 空值都不当作相同;深一层只认点名的键', ()=>{
		const a = { x: 1, y: { z: 1 } };
		expect(reuseSameValue(a, { x: 1, y: a.y })).toBe(a);
		expect(reuseSameValue(a, { x: 1, y: { z: 1 } })).not.toBe(a);
		expect(reuseSameValue(a, { x: 1, y: { z: 1 } }, ['y'])).toBe(a);
		expect(reuseSameValue(a, { x: 1 })).not.toBe(a);
		expect(reuseSameValue({ x: undefined }, { y: undefined }).y).toBe(undefined);
		expect(Object.keys(reuseSameValue({ x: undefined }, { y: undefined }))).toEqual(['y']);
		expect(reuseSameValue(a, null)).toBe(null);
		expect(reuseSameValue(undefined, a)).toBe(a);
	});
});
