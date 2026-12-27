// 「这一刻是……」后端没说的几类:把条件换成每个可选值各问一次,合的那个就是答案(见 zeriProbes)。
import { probePlan, explainWithProbes } from '../zeriProbes';
import { INDIA_CONDITION_TYPES } from '../../../divination/zeri/indiaZeriConditionTypes';
import { QIZHENG_CONDITION_TYPES } from '../../../divination/zeri/qizhengZeriConditionTypes';
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { conditionText } from '../conditionSummaryDisplay';
import { readingOf } from '../zeriExplainActual';

const leaf = (type, params)=>({ type, params });
// 假的后端:按给定的真相判每条叶子
const engine = (truth, calls)=>(tree)=>{
	calls.push(tree);
	const walk = (n)=>(n.conditions ? { kind: 'group', op: n.type, pass: true, children: n.conditions.map(walk) } : { kind: 'leaf', type: n.type, pass: !!truth(n), actual: '' });
	return Promise.resolve({ tree: walk(tree) });
};
const leaves = (n)=>(n.children ? n.children.flatMap(leaves) : [n]);

test('印度、七政:每一类条件不是有读数,就是有补问', ()=>{
	const raw = { india: 'tithi13·vara1·月宿3·yoga5·lagna6', qizheng: '金:寅宫·房宿·速+1.078·态:庙' };
	const tail = { nak_pada: '·Moon宿足2', bhava_from_lagna: '·Jupiter落第4宫', panchaka: '·panchaka余1(Mrityu)' };
	[['india', INDIA_CONDITION_TYPES], ['qizheng', QIZHENG_CONDITION_TYPES]].forEach(([key, types])=>{
		Object.keys(types).forEach((t)=>{
			const l = leaf(t, types[t].defaults);
			const said = readingOf(key, { kind: 'leaf', ...l }, raw[key] + (tail[t] || ''));
			const asked = probePlan(key, { type: 'all', conditions: [l] });
			expect([key, t, !!(asked.length || !said.none)]).toEqual([key, t, true]);
		});
	});
	expect(probePlan('india', leaf('nakshatra', { body: 'Jupiter', values: [1] }))[0].asks.length).toBe(27);
});

test('补问的每一条参数都过得了条件自己的校验,且写得成一句话', ()=>{
	['india', 'qizheng', 'tianxing'].forEach((key)=>{
		const { school } = SCHOOLS_FOR_TEST.find((x)=>x.key === key);
		Object.keys(school.types).forEach((t)=>{
			probePlan(key, leaf(t, school.types[t].defaults)).forEach((x)=>x.asks.forEach((a)=>{
				expect([t, school.types[t].validate ? school.types[t].validate(a.params) : '']).toEqual([t, '']);
				expect(conditionText(school, { kind: 'leaf', type: t, params: a.params }).length).toBeGreaterThan(1);
			}));
		});
	});
});

test('合的那个值挂到对应的那条叶子上;套在「不要」里的、排在后面的也对得上', async ()=>{
	const sent = { type: 'all', conditions: [leaf('tithi', { values: [2] }), { type: 'not', conditions: [leaf('karana', { values: ['Vishti'] })] }, leaf('day_kalam', { kind: 'yama', mode: 'avoid' })] };
	const calls = [];
	const rsp = await explainWithProbes('india', sent, engine((n)=>(n.type === 'karana' ? n.params.values.indexOf('Garaja') >= 0 : n.params.mode === 'avoid'), calls));
	expect(calls.length).toBe(2);
	expect(calls[0]).toBe(sent);
	const got = leaves(rsp.tree);
	expect(got[0].seen).toBeUndefined();
	expect(got[1].seen).toEqual({ type: 'karana', params: { values: ['Garaja'] } });
	expect(got[1].pass).toBe(false);
	expect(got[2].seen).toEqual({ text: '不在 Yama Ganda 里' });
});

test('伏在焦的范围里头:两个都合时说伏;两颗星哪种关系都不是时照实说', async ()=>{
	const sent = { type: 'any', conditions: [leaf('combust', { body: '水', mode: 'free' }), leaf('body_rel', { bodyA: '木', bodyB: '月', rel: 'same' })] };
	const rsp = await explainWithProbes('qizheng', sent, engine((n)=>n.type === 'combust' && n.params.mode !== 'free', []));
	const got = leaves(rsp.tree);
	expect(got[0].seen.params.mode).toBe('fu');
	expect(got[1].seen).toEqual({ text: '不同宫，也不对照、不三合' });
});

test('没有要补问的只问一次;补问失败或条数对不上,原来的判读原样返回', async ()=>{
	const calls = [];
	await explainWithProbes('india', leaf('tithi', { values: [1] }), engine(()=>true, calls));
	expect(calls.length).toBe(1);
	const sent = { type: 'all', conditions: [leaf('karana', { values: ['Bava'] })] };
	let k = 0;
	const main = { tree: { kind: 'group', op: 'all', pass: true, children: [{ kind: 'leaf', type: 'karana', pass: true, actual: 'x' }] } };
	expect(await explainWithProbes('india', sent, ()=>{ k += 1; return k === 1 ? Promise.resolve(main) : Promise.reject(new Error('x')); })).toBe(main);
	k = 0;
	expect(await explainWithProbes('india', sent, ()=>{ k += 1; return Promise.resolve(k === 1 ? main : { tree: { kind: 'group', children: [] } }); })).toBe(main);
});
