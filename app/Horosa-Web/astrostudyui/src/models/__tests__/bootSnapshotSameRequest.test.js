// 重开后恢复的盘必须就是上次那张盘:由快照重放出来的排盘请求参数,与当时那张盘的请求参数逐键相同。
// (开机没动过的「此刻」盘,date 字段是当天零点、真正的时刻只在 time 字段里 —— 曾把它记成 00:00:00,重开变成零点的盘。)
import { select, call, put } from 'redux-saga/effects';
import model, { __fieldsToParamsForTest as fieldsToParams } from '../astro';
import { newEmptyFields } from '../astro/fields';
import { buildBootChartRecord, isClocklessNowSnapshot, loadBootChartSnapshot, __bootChartStoreKeyForTest } from '../../utils/bootChartRestore';
import DateTime from '../../components/comp/DateTime';

const dt = (text, ad)=>{ const d = new DateTime(); d.parse(text, 'YYYY-MM-DD HH:mm:ss'); d.setAd(ad || 1); d.setZone('+08:00'); return d; };
const at = (d)=>({ ad: { value: d.ad }, date: { value: d }, time: { value: d.clone() }, zone: { value: d.zone } });

// 快照 → 重放 → 停在取盘那一步,拿它要发的参数
function replayedParam(snap){
	const state = { ...model.state, fields: newEmptyFields(), currentTab: 'astrochart', chartObj: null };
	const gen = model.effects.fetchByChartData({ payload: { ...snap.record, bootRestore: true, ...(snap.unpinnedTimeAlg !== undefined ? { bootUnpinnedTimeAlg: snap.unpinnedTimeAlg } : {}) } }, { call, put, select });
	let step = gen.next();
	while(step.value && !step.value.CALL){ step = gen.next(step.value.SELECT ? state : undefined); }
	return step.value.CALL.args[0];
}
const paramOf = (fields)=>({ ...fieldsToParams(fields), includePrimaryDirection: false });
const roundtrip = (fields, opts)=>{
	const snap = JSON.parse(JSON.stringify(buildBootChartRecord(fields, 'astrochart', null, opts)));
	expect(replayedParam(snap)).toEqual(paramOf(fields));
	return snap;
};

describe('温启快照重放出同一个排盘请求', ()=>{
	test('开机没动过的「此刻」盘:时刻不丢', ()=>{
		const f = model.state.fields;                          // 真实初始态:date = 当天零点,time = 此刻
		expect(f.date.value.format('HH:mm:ss')).toBe('00:00:00');
		const clock = dt('2026-07-21 13:44:52');
		const day = clock.clone().startOf('date');
		const fields = { ...f, date: { value: day }, time: { value: clock }, zone: { value: '+08:00' } };
		day.setZone('+08:00');
		const snap = roundtrip(fields);
		expect(snap.record.birth).toBe('2026-07-21 13:44:52');
		expect(replayedParam(snap).time).toBe('13:44:52');
	});
	test('改过时间的盘 / 真正的零点盘 / 公元前的盘', ()=>{
		expect(roundtrip({ ...newEmptyFields(), ...at(dt('1990-02-28 23:59:59')) }).record.birth).toBe('1990-02-28 23:59:59');
		expect(roundtrip({ ...newEmptyFields(), ...at(dt('2000-01-01 00:00:00')) }).record.birth).toBe('2000-01-01 00:00:00');
		const bc = dt('-0551-09-28 08:07:06', -1);
		const p = roundtrip({ ...newEmptyFields(), ...at(bc) });
		expect(p.record.ad).toBe(-1);
	});
	test('命盘库载入的盘(带记录口径与设置)', ()=>{
		const f = { ...newEmptyFields(), ...at(dt('1984-12-31 06:05:04')), cid: { value: 'rec-1' }, name: { value: '甲' }, pos: { value: '福州' },
			lat: { value: '26n04' }, lon: { value: '119e19' }, hsys: { value: 3 }, timeAlg: { value: 1 }, after23NewDay: { value: 0 } };
		roundtrip(f, { dayBoundaryPinned: true, lookup: ()=>null });
	});
	test('时间字段不是日期对象时退回日期字段', ()=>{
		const d = dt('2026-07-21 08:30:00');
		expect(buildBootChartRecord({ date: { value: d }, time: { value: null } }, 'bazi').record.birth).toBe('2026-07-21 08:30:00');
	});
});

describe('早先记成零点的坏快照不再重放', ()=>{
	const bad = { at: Date.now(), currentTab: 'astrochart', pinned: false, record: { cid: null, name: null, birth: '2026-12-20 00:00:00' } };
	test('只认:没有新标志 + 不关联命盘库 + 没起名 + 零点整', ()=>{
		expect(isClocklessNowSnapshot(bad)).toBe(true);
		expect(isClocklessNowSnapshot({ ...bad, clockFromTime: true })).toBe(false);
		expect(isClocklessNowSnapshot({ ...bad, record: { ...bad.record, cid: 'c1' } })).toBe(false);
		expect(isClocklessNowSnapshot({ ...bad, record: { ...bad.record, name: '甲' } })).toBe(false);
		expect(isClocklessNowSnapshot({ ...bad, record: { ...bad.record, birth: '2026-12-20 00:00:01' } })).toBe(false);
	});
	test('读取端:坏快照当没有快照;新快照里的零点盘照样恢复', ()=>{
		window.__TAURI_INTERNALS__ = { invoke(){ return Promise.resolve(null); } };
		try{
			window.localStorage.setItem(__bootChartStoreKeyForTest(), JSON.stringify(bad));
			expect(loadBootChartSnapshot()).toBeNull();
			const good = buildBootChartRecord({ ...newEmptyFields(), ...at(dt('2000-01-01 00:00:00')) }, 'astrochart');
			window.localStorage.setItem(__bootChartStoreKeyForTest(), JSON.stringify(good));
			expect(loadBootChartSnapshot().record.birth).toBe('2000-01-01 00:00:00');
		}finally{ delete window.__TAURI_INTERNALS__; window.localStorage.removeItem(__bootChartStoreKeyForTest()); }
	});
});
