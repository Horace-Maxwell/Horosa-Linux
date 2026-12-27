// 换了一位命主、新盘还没回来就导出 / 挂载:页面按屏上那张盘自己的参数应答,姓名、生辰、签名不许写成刚换上的那一位;
// 导出还要先等新盘回来再取。
global.React = require('react');
jest.mock('../request', ()=>({ __esModule: true, default: jest.fn(()=>new Promise(()=>{})) }));

const DateTime = require('../../components/comp/DateTime').default;
const { castOf, rememberCast } = require('../castPair');
const activity = require('../requestActivity');
const { loadModuleAISnapshot } = require('../moduleAiSnapshot');

const val = (value)=>({ value });
const fieldsOf = (day, time, gender)=>{
	const dt = new DateTime(); dt.setZone('+08:00'); dt.parse(`${day} ${time}`, 'YYYY-MM-DD HH:mm:ss');
	return { date: val(dt), time: val(dt), ad: val(1), zone: val('+08:00'), lon: val('116e23'), lat: val('39n54'), gpsLon: val(116.38), gpsLat: val(39.9),
		gender: val(gender), timeAlg: val(1), phaseType: val(0), godKeyPos: val('年'), after23NewDay: val(1), lateZiHourUseNextDay: val(0), name: val('') };
};
const A = fieldsOf('1990-05-18', '10:00:00', 1);
const B = fieldsOf('2003-11-27', '02:40:00', 0);
const bare = (Cls, props, state)=>{ const i = Object.create(Cls.prototype); i.props = props; i.state = { ...state }; return i; };
const ask = (inst, module)=>{ const detail = { module, snapshotText: '' }; inst.handleSnapshotRefreshRequest({ detail }); return detail.snapshotText; };

beforeEach(()=>{ localStorage.clear(); activity.__resetRequestActivityForTest(); });

test('成对记着:记过的给原参数,没记过的走回落(要用到才算)', ()=>{
	const pan = {}; const late = jest.fn(()=>'回落');
	expect(rememberCast(pan, 'p')).toBe(pan);
	expect(castOf(pan, late)).toBe('p'); expect(late).not.toBeCalled();
	expect(castOf({}, late)).toBe('回落'); expect(castOf(null, 1)).toBe(1); expect(rememberCast(null, 'x')).toBeNull();
});

test('🔴 八字:题头与签名都是屏上那一位', ()=>{
	const BaZi = require('../../components/cntradition/BaZi').default;
	const inst = bare(BaZi, { fields: A }, { baziOpt: {}, result: null });
	const params = inst.genParams(A);
	inst.state.result = rememberCast({ bazi: { fourColumns: {} } }, params);
	const before = ask(inst, 'bazi');
	inst.props = { fields: B };
	const during = ask(inst, 'bazi');
	expect(before).toContain('1990-05-18');
	expect(during).toBe(before);
	expect(loadModuleAISnapshot('bazi').meta.date).toBe('1990-05-18');
});

test('🔴 紫微:题头与签名都是屏上那一位', ()=>{
	const ZiWeiMain = require('../../components/ziwei/ZiWeiMain').default;
	const { calcZiwei } = require('../../components/ziwei/ZiweiCalc');
	const inst = bare(ZiWeiMain, { fields: A }, { luckSel: { daxian: null, liunian: null, liuyue: null, liuri: null, liushi: null } });
	const params = inst.genParams(A);
	const chart = calcZiwei({ date: params.date, time: params.time, zone: params.zone, lon: params.lon, lat: params.lat, gpsLon: params.gpsLon, gpsLat: params.gpsLat, ad: 1, gender: params.gender }, { timeAlg: 1, after23NewDay: 1, lateZiHourUseNextDay: 0 });
	inst.state.result = rememberCast({ chart }, params);
	inst.displayedResult = (r)=>r || inst.state.result;
	const before = ask(inst, 'ziwei');
	inst.props = { fields: B };
	const during = ask(inst, 'ziwei');
	expect(before).toContain('1990-05-18');
	expect(during).toBe(before);
	expect(loadModuleAISnapshot('ziwei').meta.date).toBe('1990-05-18');
});

test('🔴 合盘:换了星盘 B、新结果没回来(或没取到)时,姓名与身份仍写原来那两位', ()=>{
	const AstroRelative = require('../../components/astro/AstroRelative').default;
	const who = (name, birth)=>({ txt: name, record: { name, birth, zone: '+08:00', lon: '116e23', lat: '39n54' } });
	const inst = bare(AstroRelative, { fields: { hsys: val(1), zodiacal: val(0) } }, { currentTab: 'Comp', currentRelative: 0, chartA: who('甲', '1990-05-18 10:00:00'), chartB: who('乙', '2003-11-27 02:40:00'), hook: { Comp: {} } });
	inst.state.hook.Comp.result = rememberCast({ inToOutAsp: [], outToInAsp: [] }, inst.pairNow());
	const before = inst.saveRelativeSnapshot();
	inst.state.chartB = who('丙', '1976-08-08 22:15:00');
	const during = inst.saveRelativeSnapshot();
	expect(before).toContain('乙');
	expect(during).toBe(before);
	expect(during).not.toContain('丙');
	expect(loadModuleAISnapshot('relative').meta.chartB).toBe('乙');
});

test('🔴 三式合一:时刻地点取屏上这一课自己的;载入的事盘(没记过)取左侧已起盘的那份', ()=>{
	const { recalcMethods } = require('../../components/sanshi/main/recalc');
	const dunjia = {};
	const self = { state: { dunjia, hasPlotted: true, plottedFields: B }, props: { fields: B }, getActiveFields: ()=>B };
	expect(recalcMethods.shownCastFields.call(self)).toBe(B);
	rememberCast(dunjia, A);
	expect(recalcMethods.shownCastFields.call(self)).toBe(A);
});

test('🔴 地占:写槽的时地取屏上这一盘自己的', ()=>{
	const { caseStateMethods } = require('../../components/geomancy/main/caseState');
	const result = {};
	const self = { ...caseStateMethods, state: { result }, activeFields: ()=>A };
	rememberCast(result, self.castMeta());
	self.activeFields = ()=>B;
	expect(self.snapshotMeta().date).toBe('1990-05-18');
});

describe('等眼前这张盘的取数落定', ()=>{
	const later = (ms)=>new Promise((r)=>setTimeout(r, ms));
	const timed = async ()=>{ const t = Date.now(); const ok = await activity.waitForCastRequests(); return [ok, Date.now() - t]; };
	test('路上什么都没有:一拍都不多等', async ()=>{
		const [ok, ms] = await timed(); expect(ok).toBe(true); expect(ms).toBeLessThan(20);
	});
	test('接连两段取数都等到;扫描、检索这类长活不等', async ()=>{
		const scan = activity.noteRequestStart({}, 'http://127.0.0.1:8899/electionscan/scan');
		const talk = activity.noteRequestStart({}, '/aianalysis/chat');
		expect((await timed())[1]).toBeLessThan(20);
		const one = activity.noteRequestStart({}, '/chart');
		later(200).then(()=>{ one(); return later(40); }).then(()=>{ const two = activity.noteRequestStart({}, '/ziwei/birth'); later(200).then(two); });
		const [ok, ms] = await timed(); scan(); talk();
		expect(ok).toBe(true); expect(ms).toBeGreaterThanOrEqual(430); expect(ms).toBeLessThan(1500);
	});
	test('导出按下时新盘还在路上:先等它回来,再向页面要正文', async ()=>{
		const { buildCurrentPageExportForTool } = require('../aiExport');
		const asked = []; const on = ()=>asked.push(Date.now());
		window.addEventListener('horosa:refresh-module-snapshot', on);
		const end = activity.noteRequestStart({}, '/chart'); let done = 0;
		later(300).then(()=>{ done = Date.now(); end(); });
		await buildCurrentPageExportForTool().catch(()=>null);
		window.removeEventListener('horosa:refresh-module-snapshot', on);
		expect(done).toBeGreaterThan(0);
		asked.forEach((t)=>expect(t).toBeGreaterThanOrEqual(done));
	});
});
