// 自己重算、派发时带 nohook 的页(三式合一等):步进后照样按用户正在拨的步长预取前后几步。
// 手摇 fetchByFields 的 generator,数真正提交的预取任务。
import { select, call, put } from 'redux-saga/effects';
import model from '../astro';
import { newEmptyFields } from '../astro/fields';
import DateTime from '../../components/comp/DateTime';
import { submitStepPrefetch } from '../../utils/stepPrefetch';
import * as service from '../../services/astro';

jest.mock('../../utils/stepPrefetch', ()=>({ ...jest.requireActual('../../utils/stepPrefetch'), submitStepPrefetch: jest.fn() }));

const dt = ()=>{ const d = new DateTime(); d.parse('2026-01-31 10:00:00', 'YYYY-MM-DD HH:mm:ss'); d.setZone('+08:00'); return d; };
const payload = (extra)=>({ ...newEmptyFields(), date: { value: dt() }, time: { value: dt() }, zone: { value: '+08:00' }, ad: { value: 1 }, lat: { value: '39n54' }, lon: { value: '116e24' }, name: { value: '' }, pos: { value: '' }, nohook: true, ...extra });

function crank(gen, state){
	const puts = [];
	let step = gen.next();
	while(!step.done){
		const e = step.value || {};
		if(e.SELECT){ step = gen.next(e.SELECT.selector({ astro: state })); }
		else if(e.CALL){ step = gen.next({ Result: { params: {}, chart: { ok: 1 } } }); }
		else{ if(e.PUT){ puts.push(e.PUT.action.type); } step = gen.next(); }
	}
	return puts;
}
const run = (p, tab)=>crank(model.effects.fetchByFields({ payload: p }, { call, put, select }), { predictHook: {}, currentTab: tab || 'sanshiunited', chartObj: null });
const names = ()=>submitStepPrefetch.mock.calls.map((c)=>c[0].map((t)=>t.name));

beforeEach(()=>{ submitStepPrefetch.mockClear(); window.localStorage.clear(); });

test('带方向的步进 → 按这次的步长与方向提交;不触发挂钩', ()=>{
	const puts = run(payload({ __stepHint: { unit: 'd', dir: 1 } }));
	expect(puts).toEqual(['save']);
	expect(submitStepPrefetch).toHaveBeenCalledTimes(1);
	expect(names()[0].slice(0, 2)).toEqual(['chart+1d', 'chart-1d']);
});

test('同一次步进紧跟的第二次派发不带方向 → 仍按用户正在拨的步长档前后各备', ()=>{
	// 第一次派发在取数途中被第二次作废:它自己到不了提交那一步,但步长档位已经记下
	const first = model.effects.fetchByFields({ payload: payload({ __stepHint: { unit: 'M', dir: 1 } }) }, { call, put, select });
	let s = first.next();
	while(!(s.value && s.value.CALL)){ s = first.next(s.value && s.value.SELECT ? s.value.SELECT.selector({ astro: { predictHook: {}, currentTab: 'sanshiunited', chartObj: null } }) : undefined); }
	run(payload());
	while(!s.done){ s = first.next({ Result: { params: {}, chart: {} } }); }
	expect(submitStepPrefetch).toHaveBeenCalledTimes(1);
	expect(names()[0].slice(0, 4)).toEqual(['chart+1M', 'chart-1M', 'chart+2M', 'chart-2M']);
});

test('预取的 /chart 请求体与真点那一步逐字相同(年 / 月 / 日 / 时 / 四分,前后两个方向)', async()=>{
	const spy = jest.spyOn(service, 'fetchChart').mockImplementation(()=>Promise.resolve({}));
	const bodies = [];
	const step = (d, unit, dir)=>{ ({ y: ()=>d.addYear(dir), M: ()=>d.addMonth(dir), d: ()=>d.addDate(dir), h: ()=>d.addHour(dir), m: ()=>d.addMinute(4 * dir) })[unit](); return d; };
	['y', 'M', 'd', 'h', 'm'].forEach((unit)=>{ [1, -1].forEach((dir)=>{
		submitStepPrefetch.mockClear(); spy.mockClear();
		const base = dt(); base.setDay(15);
		run(payload({ date: { value: base }, time: { value: base }, __stepHint: { unit, dir } }));
		submitStepPrefetch.mock.calls[0][0][0].run();
		const pre = JSON.stringify(spy.mock.calls[0][0]);
		const next = step(base.clone(), unit, dir);
		const gen = model.effects.fetchByFields({ payload: payload({ date: { value: next }, time: { value: next } }) }, { call, put, select });
		let s = gen.next();
		while(!(s.value && s.value.CALL)){ s = gen.next(s.value.SELECT.selector({ astro: { predictHook: {}, currentTab: 'sanshiunited', chartObj: null } })); }
		bodies.push([`${unit}${dir}`, pre === JSON.stringify(s.value.CALL.args[0])]);
	}); });
	spy.mockRestore();
	expect(bodies.filter((b)=>!b[1])).toEqual([]);
	expect(bodies.length).toBe(10);
});

test('随机起卦 / 自有日期的页不武装;关开关回到不预取', ()=>{
	run(payload(), 'guazhan');
	expect(submitStepPrefetch).not.toHaveBeenCalled();
	window.localStorage.setItem('horosa.perf.prefetchAfterNohook', '0');
	run(payload({ __stepHint: { unit: 'd', dir: 1 } }));
	expect(submitStepPrefetch).not.toHaveBeenCalled();
});
