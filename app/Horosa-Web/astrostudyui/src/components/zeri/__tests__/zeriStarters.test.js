// 条件注册表与「常用条件」(十家):每一种条件都分进一类、有名字、写得出一句话;
// 常用条件写进来的值都在注册表里、能编译、照书的那些写明出处;点一条就写进「已选条件」。
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { startersOf, starterLeaves, HUANGLI_EVENTS } from '../zeriStarters';
import { conditionGroups } from '../ZeriConditionBuilder';
import { categoryOrderOf } from '../ZeriWorkbenchShell';
import { auditTreeAgainstRegistry } from '../../../divination/zeri/conditionTypes';

describe.each(SCHOOLS_FOR_TEST)('$key', ({ key, school, compile })=>{
	const types = Object.keys(school.types);
	test('每一种条件都在某一类里出现一次(新增的不会静默消失),有名字、写得出一句话', ()=>{
		const listed = conditionGroups(school, categoryOrderOf(school.types, school.categorySeed)).flatMap(([name, keys])=>{ expect(name).toBeTruthy(); return keys; });
		expect(listed.slice().sort()).toEqual(types.slice().sort());
		types.forEach((t)=>{
			const text = `${school.leafSummary(school.newLeaf(t))}`;
			expect([t, !!school.types[t].label, text.length > 1]).toEqual([t, true, true]);
			expect(`${school.types[t].label}${text}`).not.toMatch(/undefined|null|NaN|\[object/);
		});
	});
	test('常用条件:键不重、值都在注册表里、能编译、有出处', ()=>{
		const list = startersOf(school);
		expect(new Set(list.map((s)=>s.key)).size).toBe(list.length);
		list.forEach((s)=>{
			const tree = { ...school.newGroup('all'), children: starterLeaves(school, s) };
			expect([s.key, auditTreeAgainstRegistry(tree, school.types)]).toEqual([s.key, []]);
			expect(()=>compile(tree)).not.toThrow();
			expect(s.title).toBeTruthy();
			if(key !== 'huangli'){ expect([s.key, !!s.from]).toEqual([s.key, true]); }   // 黄历那几条是通书的用事词,不是摘句
		});
	});
	if(key === 'huangli'){
		test('黄历的「什么事」都在用事词表里', ()=>{
			expect(startersOf(school).map((s)=>starterLeaves(school, s)[0].params.event)).toEqual(HUANGLI_EVENTS);
		});
	}
});
