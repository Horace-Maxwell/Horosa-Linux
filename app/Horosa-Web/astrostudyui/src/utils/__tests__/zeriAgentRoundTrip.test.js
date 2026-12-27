// 择日:外部调用与择日页之间的条件树、方案、存案口径来回都不走样。
//   · 页面的树 ↔ 外部写法:十派逐棵编译后真值相同;
//   · 外部存的方案页面载得进(树、起止、地点、工作台参数),列出来的又能原样交回去;早先存坏的那种自动换成页面的写法;
//   · 存成事盘时母技法按扫描口径起,不落回本机的页面设置。
jest.mock('../request', ()=>({ __esModule: true, default: jest.fn(async ()=>{ throw new Error('offline'); }) }));
const mockCalls = { chart: [], case: [] };
jest.mock('../aiAnalysisContext/regenChart', ()=>({ __esModule: true, regenerateChartTechniqueSnapshot: jest.fn(async (record, key)=>{ mockCalls.chart.push({ record, key }); return `[${key}]\n正文`; }) }));
jest.mock('../aiAnalysisContext/regenCase', ()=>({ __esModule: true, regenerateCaseTechniqueSnapshot: jest.fn(async (record, key, payload)=>{ mockCalls.case.push({ record, key, payload }); return `[${key}]\n正文`; }) }));
import { registerBuiltinTools } from '../aiTools';
import { runTool, __resetToolsForTests } from '../aiTools/registry';
import { registerWorkspaceBridge, __resetWorkspaceBridgeForTests } from '../aiTools/workspaceBridge';
import { __resetLedgerForTests } from '../aiTools/ledger';
import { setAgentEnabled, setAgentApprovalMode } from '../aiAgent/prefs';
import { compileAgentTreeWith } from '../aiTools/tools/searchElection';
import { remotePayloadOf } from '../aiTools/zeriSchools';
import { agentTreeOfPage, withLeafDefaults } from '../../divination/zeri/agentTree';
import * as stores from '../../divination/zeri/schemeStore';
import { getLocalCase } from '../localcases';
import { SCHOOLS_FOR_TEST } from '../../components/zeri/__tests__/helpers/zeriSchools';

jest.setTimeout(120000);
const ctx = ()=>({ origin: 'mcp', requestId: 'rt:0:c1', dispatch: jest.fn() });
const storeOf = (key)=>(key === 'tianxing' ? stores.tianxingSchemeStore : stores[`${key}ZeriSchemeStore`]);
beforeEach(()=>{
	window.localStorage.clear(); __resetToolsForTests(); __resetLedgerForTests(); __resetWorkspaceBridgeForTests();
	registerWorkspaceBridge({ dispatch: jest.fn(), changeCond: jest.fn() });
	registerBuiltinTools(); setAgentEnabled(true); setAgentApprovalMode('never');
	mockCalls.chart.length = 0; mockCalls.case.length = 0;
});
afterEach(()=>setAgentEnabled(false));

// 确定性的取数(每派每棵固定)
const rng = (seed)=>{ let x = seed; return (n)=>{ x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); }; };
const JOIN = ['all', 'any', 'xor'];
function randomTree(types, next, depth, tag){
	const node = depth > 0 && next(3) === 0
		? { kind: 'group', negate: next(3) === 0, joiner: JOIN[next(3)], children: Array.from({ length: 1 + next(4) }, ()=>randomTree(types, next, depth - 1, tag)) }
		: { kind: 'leaf', type: types[next(types.length)], negate: next(3) === 0, joiner: JOIN[next(3)], params: { __id: tag.n } };
	if(node.kind === 'leaf'){ tag.n += 1; }
	return node;
}
const evalPage = (node, truth)=>{
	let v;
	if(node.children){ node.children.forEach((c, i)=>{ const r = evalPage(c, truth); v = i === 0 ? r : (c.joiner === 'any' ? v || r : (c.joiner === 'xor' ? v !== r : v && r)); }); }else{ v = truth[node.params.__id]; }
	return node.negate ? !v : v;
};
const evalAgent = (node, truth)=>{
	let v;
	if(node.conditions){ v = node.conditions.map((c)=>evalAgent(c, truth)).reduce((a, r)=>(node.op === 'any' ? a || r : (node.op === 'xor' ? a !== r : a && r))); }else{ v = truth[node.params.__id]; }
	return node.negate ? !v : v;
};

describe('条件树两种写法', ()=>{
	SCHOOLS_FOR_TEST.forEach(({ key, school, compile }, si)=>{
		test(`${key}:页面的树 → 外部写法 → 页面的树,每一种真假组合下结论都相同`, ()=>{
			const next = rng(7 + si * 101);
			const types = Object.keys(school.types);
			for(let k = 0; k < 40; k++){
				const tag = { n: 0 };
				const page = { kind: 'group', negate: false, joiner: 'all', children: Array.from({ length: 1 + next(5) }, ()=>randomTree(types, next, 2, tag)) };
				const agent = agentTreeOfPage(page);
				const { ui } = compileAgentTreeWith(school.types, ()=>null, agent);
				for(let m = 0; m < 24; m++){
					const truth = Array.from({ length: tag.n }, ()=>next(2) === 1);
					const want = evalPage(page, truth);
					expect(evalAgent(agent, truth)).toBe(want);
					expect(evalPage(ui, truth)).toBe(want);
				}
				expect(ui).toMatchObject({ kind: 'group', negate: false });
			}
			// 每一类用缺省参数:交回来编译出来逐字相同
			types.forEach((t)=>{
				const page = { kind: 'group', negate: false, joiner: 'all', children: [school.newLeaf(t, 'all')] };
				let direct; try{ direct = compile(page); }catch(e){ return; }   // 缺省参数本身就要用户补的类
				expect(compileAgentTreeWith(school.types, compile, agentTreeOfPage(page)).compiled).toEqual(direct);
			});
		});
	});
	test('根上带「非」的套一层(页面的根没有「非」)', ()=>{
		const { school } = SCHOOLS_FOR_TEST[0];
		const { ui } = compileAgentTreeWith(school.types, ()=>null, { op: 'any', negate: true, conditions: [{ type: 'aspect' }, { type: 'in_sign' }] });
		expect([ui.negate, ui.children.length, ui.children[0].negate]).toEqual([false, 1, true]);
	});
});

const PAGE_CFG = { startDate: '2026-12-01', startTime: '08:00', endDate: '2026-12-31', endTime: '23:59' };
const firstTree = (school, compile)=>{
	const types = Object.keys(school.types);
	const ok = types.filter((t)=>{ try{ compile({ kind: 'group', negate: false, joiner: 'all', children: [school.newLeaf(t, 'all')] }); return true; }catch(e){ return false; } });
	return { op: 'any', conditions: [{ type: ok[0] }, { type: ok[ok.length - 1], negate: true }] };
};

describe('外部存的方案', ()=>{
	SCHOOLS_FOR_TEST.forEach(({ key, school, compile })=>{
		test(`${key}:页面直接载得进;列出来的又能原样交回`, async ()=>{
			const conditions = firstTree(school, compile);
			const r = await runTool('save_zeri_scheme', { school: key, name: '外部方案', conditions, calibre: { start: '2026-12-01 08:00', end: '2026-12-31', gpsLat: 31.23, gpsLon: 121.47, zone: '+08:00', pos: '上海' } }, ctx());
			if(!r.ok){ throw new Error(r.message); }
			const rec = storeOf(key).listSchemes()[0];
			expect(rec.fromAgent).toBeUndefined();
			// 树:页面的写法,参数齐
			expect([rec.tree.kind, rec.tree.children.length, rec.tree.children[1].joiner, rec.tree.children[1].negate]).toEqual(['group', 2, 'any', true]);
			expect(Object.keys(rec.tree.children[0].params)).toEqual(Object.keys(school.types[conditions.conditions[0].type].defaults || {}));
			expect(()=>compile(rec.tree)).not.toThrow();
			// 起止与地点:各派自己的配置形状
			if(key === 'tianxing'){ expect(rec.config).toMatchObject({ ...PAGE_CFG, gpsLat: 31.23, gpsLon: 121.47, zone: '+08:00', pos: '上海', zoneAuto: false }); expect(rec.config.lat && rec.config.lon).toBeTruthy(); }
			else if(key === 'huangli'){ expect(rec.config.cfg).toEqual({ startDate: '2026-12-01', endDate: '2026-12-31' }); }
			else{ expect(rec.config.cfg).toEqual(PAGE_CFG); expect(rec.config.geo).toMatchObject({ gpsLat: 31.23, gpsLon: 121.47, zone: '+08:00', pos: '上海', zoneAuto: false }); expect(rec.config.geo.lat && rec.config.geo.lon).toBeTruthy(); }
			// 列出来 → 原样交回再存一份 → 同一棵树、同一份口径
			const row = (await runTool('list_zeri_schemes', { school: key }, ctx())).data.schemes[0];
			expect(row.calibre).toMatchObject(key === 'huangli' ? { start: '2026-12-01', end: '2026-12-31' } : { start: '2026-12-01 08:00', end: '2026-12-31 23:59', gpsLat: 31.23, zone: '+08:00', pos: '上海' });
			const again = await runTool('save_zeri_scheme', { school: key, name: '再存一份', conditions: row.conditions, calibre: row.calibre }, ctx());
			if(!again.ok){ throw new Error(again.message); }
			const two = storeOf(key).listSchemes()[0];
			expect(compile(two.tree)).toEqual(compile(rec.tree));
			expect(two.config).toEqual(rec.config);
		});
		test(`${key}:早先存坏的那种(树与起止都不是页面的写法)读出来就换好,参数由页面按类目表补`, ()=>{
			const conditions = firstTree(school, compile);
			const K = { tianxing: 'horosa.zeri.schemes.v1' }[key] || `horosa.zeri.${key}.schemes.v1`;
			window.localStorage.setItem(K, JSON.stringify({ version: 1, history: [], schemes: [{ id: 'a', name: '旧', savedAt: '2026-12-01T00:00:00Z', config: { cfg: { start: '2026-12-01', end: '2026-12-31 20:30', place: '北京' } }, tree: conditions }] }));
			const rec = storeOf(key).listSchemes()[0];
			expect([rec.fromAgent, rec.tree.children.length]).toEqual([true, 2]);
			expect(()=>compile(withLeafDefaults(rec.tree, school.types))).not.toThrow();
			expect(key === 'tianxing' ? rec.config : rec.config.cfg).toEqual({ startDate: '2026-12-01', startTime: '00:00', endDate: '2026-12-31', endTime: '20:30' });
			expect(storeOf(key).listSchemes()[0]).toEqual(rec);   // 换过一次就不再动
		});
	});
	test('页面自己存的方案一字不动', ()=>{
		const s = stores.qimenZeriSchemeStore;
		const tree = { kind: 'group', negate: false, joiner: 'all', children: [{ kind: 'leaf', type: 'men_palace', negate: false, joiner: 'all', params: { a: 1 } }] };
		s.saveScheme('页面的', { cfg: PAGE_CFG, geo: { zone: '+08:00' }, options: { x: 1 } }, tree);
		const raw = window.localStorage.getItem('horosa.zeri.qimen.schemes.v1');
		expect(s.listSchemes()[0].tree).toEqual(tree);
		expect(window.localStorage.getItem('horosa.zeri.qimen.schemes.v1')).toBe(raw);
	});
	test('条件类写错 / 起止写错:当场报,不存一个打不开的方案', async ()=>{
		const bad = await runTool('save_zeri_scheme', { school: 'bazi', name: 'x', conditions: { type: 'no_such' } }, ctx());
		expect([bad.ok, bad.code]).toEqual([false, 'E_ARGS_INVALID']);
		const when = await runTool('save_zeri_scheme', { school: 'huangli', name: 'x', conditions: { type: 'jianchu' }, calibre: { start: '明天' } }, ctx());
		expect([when.ok, when.code]).toEqual([false, 'E_ARGS_INVALID']);
		expect(stores.baziZeriSchemeStore.listSchemes()).toEqual([]);
	});
	test('没给时区:载入后按地点与起始日自动求;工作台参数存成该派完整的一份', async ()=>{
		await runTool('save_zeri_scheme', { school: 'liureng', name: 'y', conditions: { type: 'ke_name' }, calibre: { start: '2026-07-01', gpsLat: 40.71, gpsLon: -74.0, options: { yueMode: 'jieqi', 不认识: 1 } } }, ctx()).then((r)=>expect(JSON.stringify(r.assumptions)).toContain('不认识'));
		const c = stores.liurengZeriSchemeStore.listSchemes()[0].config;
		expect([c.geo.zone, c.geo.zoneAuto, c.options.yueMode]).toEqual(['-04:00', true, 'jieqi']);
		expect(c.options.guirengType).not.toBeUndefined();
	});
});

describe('搜索结果与判读', ()=>{
	const ANY = (type)=>({ op: 'any', conditions: [{ type }, { type, negate: true }] });
	const range = { start: '2026-05-01 00:00', end: '2026-05-01 12:00', gpsLat: 39.9, gpsLon: 116.4, zone: '+08:00' };
	test('六壬回课名与三传,太乙回宫位,三式回各家的局;顶到范围两头的标出来', async ()=>{
		const lr = await runTool('search_zeri', { school: 'liureng', conditions: ANY('ke_name'), ...range }, ctx());
		expect(lr.data.intervals[0]).toMatchObject({ keText: expect.any(String), chuanText: expect.stringContaining('→'), openStart: true });
		const ty = await runTool('search_zeri', { school: 'taiyi', conditions: ANY(Object.keys(SCHOOLS_FOR_TEST[4].school.types)[0]), ...range }, ctx());
		expect(ty.data.intervals[0].taiyiText).toMatch(/太乙.*宫/);
	});
	test('判读回所用时区;没给时区而当地有夏令时 → 写明可能差一小时', async ()=>{
		const at = { school: 'liureng', time: '2026-01-15 10:00', conditions: { type: 'ke_name' } };
		const ny = await runTool('explain_zeri', { ...at, gpsLat: 40.71, gpsLon: -74.0 }, ctx());
		expect(ny.data.zone).toBe('-05:00');
		expect(JSON.stringify(ny.assumptions)).toContain('夏令时');
		const given = await runTool('explain_zeri', { ...at, gpsLat: 40.71, gpsLon: -74.0, zone: '-04:00' }, ctx());
		expect([given.data.zone, JSON.stringify(given.assumptions || [])]).toEqual(['-04:00', expect.not.stringContaining('夏令时')]);
		const bj = await runTool('explain_zeri', { ...at, gpsLat: 39.9, gpsLon: 116.4 }, ctx());
		expect(JSON.stringify(bj.assumptions || [])).not.toContain('夏令时');
	});
	test('印度本命月宿:写在 options 里与写在 indiaNatal 里是同一件事', ()=>{
		const p = (o, n)=>remotePayloadOf('india', { startDate: '2026-05-01', endDate: '2026-05-02' }, { gpsLat: 1, gpsLon: 2 }, o, {}, n).natal;
		expect(p({ natalMoonNak: 5, natalMoonSign: 3 }, undefined)).toEqual(p({}, { moonNak: 5, moonSign: 3 }));
		expect(p({ natalMoonNak: 5 }, undefined)).toEqual({ moonNak: 5 });
		expect(p({ natalMoonNak: 0, natalMoonSign: 0 }, undefined)).toBeUndefined();
	});
});

describe('存成事盘:母技法按扫描口径起', ()=>{
	const ANY = (type)=>({ op: 'any', conditions: [{ type }, { type, negate: true }] });
	const base = { start: '2026-05-01 00:00', end: '2026-05-01 06:00', gpsLat: 39.9, gpsLon: 116.4, zone: '+08:00', selectAsAnalysisSource: false };
	const save = async (school, type, options)=>{
		const r = await runTool('save_zeri_case', { school, conditions: ANY(type), options, ...base }, ctx());
		if(!r.ok){ throw new Error(r.message); }
		const p = getLocalCase(r.data.cid).payload;
		return typeof p === 'string' ? JSON.parse(p) : p;
	};
	test('六壬:贵人 / 月将换法 / 分昼夜随扫描,起课法正时正将', async ()=>{
		await save('liureng', 'ke_name', { yueMode: 'jieqi', guirengType: 0 });
		expect(mockCalls.case[0]).toMatchObject({ key: 'liureng', payload: { yueJiangMethod: 'jieqi', guireng: 0, castMethod: 'zheng' } });
	});
	test('太乙:古法公式随扫描,盘式恒时计', async ()=>{
		const tn = (await runTool('list_zeri_conditions', { school: 'taiyi' }, ctx())).data.params.find((x)=>x.key === 'tn');
		const other = tn.options.map((o)=>o.value).find((v)=>v !== tn.default);
		await save('taiyi', Object.keys(SCHOOLS_FOR_TEST[4].school.types)[0], { tn: other });
		expect(mockCalls.case[0].payload.options).toMatchObject({ tn: Number(other), style: 3, timeBasis: 'direct', gameTheory: 0 });
	});
	test('三式:六壬 / 奇门 / 太乙三家的起法都随扫描', async ()=>{
		await save('sanshi', Object.keys(SCHOOLS_FOR_TEST[7].school.types)[0], { yueMode: 'jieqi' });
		expect(mockCalls.case[0]).toMatchObject({ key: 'sanshiunited', payload: { options: { yueJiangMethod: 'jieqi', taiyiStyle: 3, taiyiTimeBasis: 'direct' } } });
	});
	test('紫微:时间算法随扫描(缺省钟表时),不落回真太阳时', async ()=>{
		const p = await save('ziwei', Object.keys(SCHOOLS_FOR_TEST[5].school.types)[0], undefined);
		expect(mockCalls.chart[0].key).toBe('ziwei');
		expect(mockCalls.chart[0].record.timeAlg).toBe(Number(p.zeri.options.timeAlg));
		expect(mockCalls.chart[0].record.yearBoundary).toBe(p.zeri.options.yearBoundary);
	});
});

describe('只写时区、没写地点的方案', ()=>{
	test('🔴 时区照存(载入时地点留页面当前的)', async ()=>{
		const { pageConfigOfAgent } = require('../../divination/zeri/agentTree');
		const range = { start: '2026-12-01 08:00', end: '2026-12-31', zone: '+09:00' };
		expect(pageConfigOfAgent(range, true)).toMatchObject({ zone: '+09:00', zoneAuto: false });
		expect(pageConfigOfAgent(range, false).geo).toEqual({ zone: '+09:00', zoneAuto: false });
		expect(pageConfigOfAgent({ start: range.start, end: range.end }, false).geo).toBeUndefined();
	});
});
