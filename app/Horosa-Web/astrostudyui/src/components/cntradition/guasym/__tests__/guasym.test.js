// 八卦类象:两种方位、转到新位置的角度、六十四卦方图、按类象反查、上次看的卦存取。
import { angleOf, dirOf, halvesOf, NAME_OF, readSaved, RINGS, saveSel, searchGua, SQUARE, symbolGroups, tidy } from '../guasymData';
import { TRIGRAMS, triOf, triOfCode, variantsOf } from '../../../commtools/calc/guaXiang';
import * as mei from '../../../gua/meihua/data/leixiang';
import * as bu from '../../../gua/meihua/data/leixiangBu';
import * as scriptMode from '../../../../utils/scriptMode';

const fake = ()=>{
	const desc = {}; Object.keys(NAME_OF).forEach((c)=>{ desc[c] = { name: NAME_OF[c], desc: `${NAME_OF[c]} 注` }; });
	const meiyi = {}; TRIGRAMS.forEach((t)=>{ meiyi[t.code] = { name: t.name, desc: '', 梅易: { 动物: [t.name === '乾' ? '马，狮' : '无'], 方位: ['正东（先天八卦）东北（后天八卦）'] }, symbolize: [] }; });
	return { desc, meiyi };
};

test('先天:乾南坤北离东坎西;后天:离南坎北震东兑西', ()=>{
	expect(['乾', '坤', '离', '坎', '震', '兑', '巽', '艮'].map((g)=>dirOf(g, 'xiantian'))).toEqual(['南', '北', '东', '西', '东北', '东南', '西南', '西北']);
	expect(['离', '坎', '震', '兑', '乾', '坤', '巽', '艮'].map((g)=>dirOf(g, 'houtian'))).toEqual(['南', '北', '东', '西', '西北', '西南', '东南', '东北']);
});

test('转到新位置:角度落在那个方位上,且从不绕过半圈', ()=>{
	['xiantian', 'houtian'].forEach((ring)=>RINGS[ring].forEach((g, i)=>{
		expect(((angleOf(g, ring) % 360) + 360) % 360).toBe(i * 45);
		expect(Math.abs(angleOf(g, 'houtian') - angleOf(g, 'xiantian'))).toBeLessThanOrEqual(180);
	}));
});

test('方图:左上坤、右下乾,六十四格各是一卦;六爻码拆得回上下两卦', ()=>{
	expect([SQUARE[0].name, SQUARE[7].name]).toEqual(['坤', '乾']);
	const names = new Set(); SQUARE.forEach((d)=>SQUARE.forEach((u)=>names.add(NAME_OF[`${d.code}${u.code}`])));
	expect(names.size).toBe(64);
	expect(NAME_OF[`${triOf('乾').code}${triOf('坤').code}`]).toBe('地天泰');
	const h = halvesOf(variantsOf(triOf('坤').code, triOf('乾').code).gua64);
	expect([h.up, h.down]).toEqual([triOfCode('000'), triOfCode('111')]);
});

test('方位一行按盘上的两张图写,不照录入时写反的那条', ()=>{
	const all = fake();
	const row = symbolGroups(triOf('震'), all.meiyi['100']).find((g)=>g.kind === '方位');
	expect(row.list).toEqual(['后天正东', '先天东北']);
});

test('反查:马 → 乾(现代的一份与《梅花易数》各找一遍);卦名也找得到;空的不找', ()=>{
	const all = fake();
	const r = searchGua('马', all, mei);
	expect(r.tris.map((x)=>x.tri.name)).toContain('乾');
	const qian = r.tris.find((x)=>x.tri.name === '乾').lines;
	expect(qian.some((x)=>!x.mei)).toBe(true);
	expect(qian.some((x)=>x.mei)).toBe(true);
	expect(searchGua('南方', all, null).tris.map((x)=>x.tri.name)).toEqual(expect.arrayContaining(['离', '乾']));   // 方位照盘上的两张图写,「正南」也算南方
	expect(searchGua('泰', all, null).guas.map((g)=>g.name)).toEqual(['地天泰']);
	expect(searchGua('  ', all, mei)).toEqual({ tris: [], guas: [] });
	expect(searchGua('马', null, mei)).toEqual({ tris: [], guas: [] });
});

test('反查也找别书所载:每条说得出是哪本书;没载入时照旧只找前两份', ()=>{
	const all = fake();
	const zhen = searchGua('苍筤竹', all, mei, false, bu).tris;
	expect(zhen.map((x)=>x.tri.name)).toEqual(['震']);
	expect(zhen[0].lines.find((x)=>x.src === '《周易·说卦》').text).toBe('苍筤竹');
	expect(searchGua('苍筤竹', all, null, false, null).tris).toEqual([]);
});

test('存下来再读回来是同一卦;坏值当没有', ()=>{
	saveSel({ up: '离', down: '坎', type: 3 }, fake());
	expect(readSaved()).toEqual({ up: '离', down: '坎', type: 3 });
	window.localStorage.setItem('guaData', '{bad');
	expect(readSaved()).toEqual({ up: '坤', down: '乾', type: 0 });
});

test('显示前顺一下录入的毛病,不改字', ()=>{
	expect(tidy('税务人员(坤卦为万物收藏)')).toBe('税务人员（坤卦为万物收藏）');
	expect(tidy('下午1：00至5： 00时')).toBe('下午1:00至5:00时');
	expect(tidy('三，四，八．。')).toBe('三，四，八。');
});

test('英文、日文界面照译文也搜得到;中文界面不看译文', ()=>{
	const all = fake();
	const spy = jest.spyOn(scriptMode, 'toDisplayScript').mockImplementation((x)=>(x === '马，狮' ? 'Clear-eyed horse, lion' : x));
	expect(searchGua('horse', all, null, true).tris.map((x)=>x.tri.name)).toEqual(['乾']);
	expect(searchGua('ear', all, null, true).tris).toEqual([]);   // 按词头对,clear 里的 ear 不算
	expect(searchGua('horse', all, null).tris).toEqual([]);
	spy.mockRestore();
});
