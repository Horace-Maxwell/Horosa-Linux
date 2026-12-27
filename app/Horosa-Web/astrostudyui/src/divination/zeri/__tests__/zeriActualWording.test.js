// 择日「实际」一栏的写法:一柱几样看得出断在哪、十神写全名、括号不套两层、缺的不写问号、日段带星期。只管文字,判定照旧。
import { BAZI_CONDITION_TYPES, makeBaziZeriEvalCtx } from '../baziZeriConditionTypes';
import { computeBaziScanPan } from '../baziZeriScanEngine';
import { TAIYI_CONDITION_TYPES, makeTaiyiZeriEvalCtx } from '../taiyiZeriConditionTypes';
import { computeTaiyiScanPan } from '../taiyiZeriScanEngine';
import { HUANGLI_CONDITION_TYPES, makeHuangliZeriEvalCtx } from '../huangliZeriConditionTypes';
import { buildHuangliZeriSnapshotExtra } from '../huangliZeriSnapshot';
import { QIMEN_CONDITION_TYPES } from '../qimenConditionTypes';
import { buildHuangliDay } from '../../../components/calendar/huangliDay';
import { readingOf } from '../../../components/zeri/zeriExplainActual';

const GEO = { zone: '+08:00', lon: '116e28', lat: '39n54', gpsLon: 116.46, gpsLat: 39.9, ad: 1 };
const bazi = (type, params)=>{ const p = computeBaziScanPan(GEO, { timeAlg: 1, after23NewDay: 1, lateZiHourUseNextDay: 1, godKeyPos: 0 }, '1990-03-15', '12:30:00'); return BAZI_CONDITION_TYPES[type].evaluate(p, params, makeBaziZeriEvalCtx(p, null)).actual; };

test('八字:十神全名、藏干逐柱分开;只看一柱时写明是哪一柱', ()=>{
	// 庚午 / 己卯 / 己卯 / 庚午
	expect(bazi('shishen_at', { layer: 'stem', gods: ['伤官'], pillars: [] })).toBe('年伤官 月比肩 日日元 时伤官');
	expect(bazi('shishen_at', { layer: 'canggan', gods: ['偏印'], pillars: [] })).toBe('年偏印、比肩 月七杀 日七杀 时偏印、比肩');
	expect(bazi('shishen_at', { layer: 'canggan', gods: ['偏印'], pillars: ['time'] })).toBe('时柱:偏印、比肩');
	expect(bazi('canggan_has', { mode: 'has', gans: ['丁'], pillars: [] })).toBe('年丁、己 月乙 日乙 时丁、己');
	expect(bazi('canggan_has', { mode: 'has', gans: ['丁'], pillars: ['time'] })).toBe('时柱:丁、己');
});
test('页面读数:新旧两种写法读出来一样', ()=>{
	const want = { parts: ['年干伤官', '月干比肩', '时干伤官'] };
	expect(readingOf('bazi', { type: 'shishen_at' }, '年伤 月比 日日元 时伤')).toEqual(want);
	expect(readingOf('bazi', { type: 'shishen_at' }, '年伤官 月比肩 日日元 时伤官')).toEqual(want);
});
test('太乙:三元写明由哪一纪推来;没有神的宫写「无」', ()=>{
	const p = computeTaiyiScanPan({ zone: '+08:00', ad: 1 }, { tn: 0 }, '2026-01-01', '12:30:00');
	const ev = (type, params)=>TAIYI_CONDITION_TYPES[type].evaluate(p, params, makeTaiyiZeriEvalCtx(p)).actual;
	expect(ev('sanyuan_wuziyuan', { dim: 'sanyuan', sy: ['上元'] })).toMatch(/^三元:[上中下]元\(年计第[一二三四五六]纪第[一二三四五]元\)$/);
	const spec = Object.keys(TAIYI_CONDITION_TYPES).map((k)=>TAIYI_CONDITION_TYPES[k]);
	spec.forEach((s)=>{ const r = s.evaluate(p, s.defaults, makeTaiyiZeriEvalCtx(p)); expect(`${r.actual}`).not.toMatch(/\?|宫:空$/); });
});
test('老黄历:冲煞只一层括号;日段写星期', ()=>{
	const day = buildHuangliDay(2026, 1, 1);
	const s = HUANGLI_CONDITION_TYPES.chong_shengxiao;
	expect(s.evaluate(day, s.defaults, makeHuangliZeriEvalCtx(day)).actual).toMatch(/^冲.\([\u4e00-\u9fff]{2}\) 煞[东南西北]$/);
	const text = buildHuangliZeriSnapshotExtra({ results: [{ start: '2027-01-01', end: '2027-01-02', days: 2, badge: '定日·鬼宿·黑道' }, { start: '-0500-03-01', end: '-0500-03-01', days: 1 }], tree: null, cfg: {} });
	expect(text).toContain('1. 2027-01-01 周五 ~ 2027-01-02 周六(2天) 定日·鬼宿·黑道');
	expect(text).toMatch(/2\. -0500-03-01 周[一二三四五六日]\(1天\)/);
});
test('奇门:一宫两样标记之间有分隔,单字的照旧连写', ()=>{
	const pan = { cells: [{ palaceNum: 1, hasKongWang: true, hasMenPo: true }, { palaceNum: 2 }] };
	const { evaluate } = QIMEN_CONDITION_TYPES.palace_flag;
	expect(evaluate(pan, { values: ['ruMu'], palaces: [1, 2] }, {}).actual).toBe('巽4宫=空亡+门迫、离9宫=—');
});
