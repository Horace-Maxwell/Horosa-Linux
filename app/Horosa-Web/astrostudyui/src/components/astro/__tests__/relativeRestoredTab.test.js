// 合盘页一打开就停在上次那个页签:第一次请求要的就是那一种盘(要成比较盘,组合盘页会当场报错)。
import AstroRelative from '../AstroRelative';
import { RELATIVE_SUBTABS, rememberSubTab } from '../../../constants/SubTabRegistry';

beforeEach(()=>window.localStorage.clear());
const kinds = { Comp: 0, Composite: 1, Synastry: 2, TimeSpace: 3, Marks: 4, Score: 0, Ashtakoota: 0 };

test('🔴 每个页签恢复后,请求的盘种与点进去时相同', ()=>{
	expect(Object.keys(kinds).filter((k)=>RELATIVE_SUBTABS.indexOf(k) >= 0).length).toBe(RELATIVE_SUBTABS.length);
	RELATIVE_SUBTABS.forEach((key)=>{
		rememberSubTab('relativechart', key, RELATIVE_SUBTABS);
		const page = new AstroRelative({});
		expect([key, page.state.currentTab, page.state.currentRelative]).toEqual([key, key, kinds[key]]);
		expect(page.state.hook[key].relative).toBe(kinds[key]);
	});
});
