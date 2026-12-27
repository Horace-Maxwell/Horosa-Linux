// 记录 → 字段:缺席的键问「schema 初值是多少」,一次构造里那张初值表只生成一张;结果与每键各生成一张时相同。
import { newEmptyFields } from '../../models/astro/fields';
import { registerFieldsBaselineFactory, applyRecordToFields, markFieldsCaptured, withSharedFieldsBaseline, fieldsSchemaBaseline } from '../recordFieldsRestore';
import { buildFieldObject } from '../aiAnalysisContext/recordFields';
import { effectiveMountBaseline } from '../techniqueMountSettings';
import { withNewChartDefaults } from '../newChartCapture';
import { recordNewChartSeed, __resetNewChartSeedsForTest } from '../newChartSeeds';
import { setClassicalChartGlobal, __resetClassicalGlobalsCacheForTest } from '../classicalChartGlobals';

const FLAG = 'horosa.perf.recordBaselineOnce';
const REC = { cid: 'a1', birth: '1990-06-15 14:30:00', zone: '+08:00', lon: '120e00', lat: '30n00', gpsLon: 120, gpsLat: 30, gender: 1, name: '甲' };
const RECORDS = [REC, markFieldsCaptured({ ...REC }), markFieldsCaptured({ ...REC, hsys: 3, zodiacal: 1, sectBuffer: 'ptolemy5', triplicity: 'Ptolemaic' }), markFieldsCaptured({ ...REC, birth: '-0044-03-15 23:40:00', after23NewDay: 0, timeAlg: 1, captureCurrentGlobals: true })];
const TECHS = ['astrochart', 'bazi', 'ziwei', 'guolao', 'indiachart', 'primarydirect'];

let made = 0;
beforeEach(()=>{ window.localStorage.clear(); __resetClassicalGlobalsCacheForTest(); __resetNewChartSeedsForTest(); made = 0; registerFieldsBaselineFactory(()=>{ made += 1; return newEmptyFields(); }); });
afterAll(()=>{ window.localStorage.clear(); registerFieldsBaselineFactory(()=>newEmptyFields()); });

const plain = (f)=>JSON.stringify(Object.keys(f).map((k)=>{ const v = f[k] && f[k].value; return [k, f[k] && f[k].name, v && typeof v.format === 'function' ? v.format('YYYY-MM-DD HH:mm:ss Z') : v]; }), (k, v)=>(v === undefined ? '#undefined' : v));
const readAll = ()=>[JSON.stringify(withNewChartDefaults({ birth: REC.birth })), JSON.stringify(withNewChartDefaults({ hsys: 1 }, { forStore: true }))].concat(RECORDS.map((r)=>[plain(buildFieldObject(r)), plain(applyRecordToFields(newEmptyFields(), r)), TECHS.map((t)=>JSON.stringify(effectiveMountBaseline(t, r), (k, v)=>(v === undefined ? '#undefined' : v)))]));

test('缺省设置与改过全局设置时,两条路逐字相同', ()=>{
	const compare = ()=>{
		localStorage.removeItem(FLAG); const on = readAll();
		localStorage.setItem(FLAG, '0'); const off = readAll();
		expect(on).toEqual(off);
		return JSON.stringify(on);
	};
	const first = compare();
	setClassicalChartGlobal('sectBuffer', 'ptolemy5'); setClassicalChartGlobal('triplicity', 'Ptolemaic'); recordNewChartSeed('hsys', 3);
	expect(compare()).not.toBe(first);
});

test('带设置标记的记录:一次构造只生成一张初值表(关掉时每个缺键各一张)', ()=>{
	const once = (fn)=>{ made = 0; fn(); return made; };
	expect(once(()=>buildFieldObject(RECORDS[1]))).toBeLessThanOrEqual(1);
	expect(once(()=>applyRecordToFields(newEmptyFields(), RECORDS[1]))).toBeLessThanOrEqual(1);
	expect(once(()=>effectiveMountBaseline('astrochart', RECORDS[1]))).toBeLessThanOrEqual(1);
	expect(once(()=>withNewChartDefaults({ birth: REC.birth }))).toBe(1);
	localStorage.setItem(FLAG, '0');
	expect(once(()=>withNewChartDefaults({ birth: REC.birth }))).toBe(2);
	expect(once(()=>buildFieldObject(RECORDS[1]))).toBeGreaterThan(10);
});

test('共用只在那一次调用里:中间抛错也收得回,下一次取到新的一张', ()=>{
	expect(()=>withSharedFieldsBaseline(()=>{ fieldsSchemaBaseline(); throw new Error('x'); })).toThrow('x');
	made = 0;
	const a = fieldsSchemaBaseline(); const b = fieldsSchemaBaseline();
	expect(made).toBe(2);
	expect(a).not.toBe(b);
});
