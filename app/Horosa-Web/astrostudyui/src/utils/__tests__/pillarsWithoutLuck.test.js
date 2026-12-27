// 只要四柱 / 农历字段的两处取法(农历结果补本地历法字段、借用紫微中宫的四柱)不展开运限三表,且取到的值与展开时逐字相同。
import request from '../request';
import { completeNongliLocalFields } from '../preciseCalcBridge';
import { buildKinAstroZiWeiChart } from '../../components/kinastro/main/ziweiChart';
import * as baziLocal from '../baziLunarLocal';

jest.mock('../request', ()=>jest.fn());
jest.mock('../baziLunarLocal', ()=>{
	const actual = jest.requireActual('../baziLunarLocal');
	const calls = [];
	return {
		...actual,
		__calls: calls,
		buildLocalBaziResult: (params)=>{
			const r = actual.buildLocalBaziResult(params);
			const b = (r && r.bazi) || {};
			calls.push({ luckRows: (b.direction || []).length + (b.mainDirection || []).length + (b.smallDirection || []).length });
			return r;
		},
	};
});

const KEY = 'horosa.perf.pillarsWithoutLuck';
const DATES = ['1984-02-04', '1990-06-15', '2006-05-23', '2007-02-17', '2023-03-22', '2033-12-22'];
const TIMES = ['00:10:00', '22:59:00', '23:30:00'];
const PLACES = [{ zone: '+08:00', lon: '116e24', lat: '39n54' }, { zone: '-05:00', lon: '74w00', lat: '40n43' }];

function eachCase(fn){
	DATES.forEach((date)=>TIMES.forEach((time)=>PLACES.forEach((p)=>[0, 1].forEach((after23NewDay)=>{
		fn({ date, time, ...p, ad: 1, gender: 1, after23NewDay });
	}))));
}

beforeEach(()=>{ window.localStorage.clear(); baziLocal.__calls.length = 0; request.mockReset(); });

describe('农历结果补本地历法字段', ()=>{
	test('开与关补出来的字段逐字相同;开着时一次运限表都不展开', ()=>{
		const run = ()=>{ const out = []; eachCase((params)=>{ out.push(completeNongliLocalFields({ dayGanZi: '甲子' }, params)); }); return out; };
		const on = run();
		const onCalls = baziLocal.__calls.splice(0);
		window.localStorage.setItem(KEY, '0');
		const off = run();
		const offCalls = baziLocal.__calls.splice(0);
		expect(JSON.stringify(on)).toBe(JSON.stringify(off));
		expect(on.filter((r)=>r.yearGZByLunar && r.dayBoundaryLunar).length).toBe(on.length);
		expect(onCalls.length).toBe(on.length);
		expect(onCalls.filter((c)=>c.luckRows > 0).length).toBe(0);
		expect(offCalls.filter((c)=>c.luckRows > 0).length).toBe(off.length);   // 关 = 旧路径照样展开(证明上面那条能红)
	});
});

describe('借用紫微中宫的四柱', ()=>{
	const panOf = (p)=>({ dateStr: p.date, timeStr: p.time, timezone: p.zone, longitude: 116.4, latitude: 39.9 });
	const pillars = (pan)=>JSON.stringify(buildKinAstroZiWeiChart(pan, 'xianqin').bazi.bazi);
	test('开与关四柱逐字相同;同一张盘反复渲染只排一次、不展开运限表', ()=>{
		const on = []; const off = [];
		eachCase((params)=>{ const pan = panOf(params); for(let i = 0; i < 6; i += 1){ on.push(pillars(pan)); } });
		const onCalls = baziLocal.__calls.splice(0);
		window.localStorage.setItem(KEY, '0');
		eachCase((params)=>{ const pan = panOf(params); for(let i = 0; i < 6; i += 1){ off.push(pillars(pan)); } });
		const offCalls = baziLocal.__calls.splice(0);
		expect(on).toEqual(off);
		expect(on.some((x)=>x.indexOf('—') < 0)).toBe(true);
		expect(onCalls.length).toBe(on.length / 6);
		expect(onCalls.filter((c)=>c.luckRows > 0).length).toBe(0);
		expect(offCalls.length).toBe(off.length);
	});
	test('同一张盘的时刻或全局日界换了 → 重排,不沿用旧四柱', ()=>{
		const pan = panOf({ date: '2020-05-23', time: '23:30:00', zone: '+08:00' });
		window.localStorage.setItem('after23NewDay', '1');
		const a = pillars(pan);
		pan.dateStr = '2020-05-25';
		const b = pillars(pan);
		expect(b).not.toBe(a);
		expect(baziLocal.__calls.length).toBe(2);
	});
});
