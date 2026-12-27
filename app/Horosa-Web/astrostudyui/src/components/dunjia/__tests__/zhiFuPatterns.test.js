// 飞宫格 / 伏宫格 / 天网四张格看值符所遁的六仪(时旬),合并计算服务的结果之后照样判得出;
// 旬首写干支带六仪、符头写定局的甲己干支,都不被服务回来的一个字盖掉。
import { calcDunJia, buildDunJiaSnapshotText, normalizeKinqimenData } from '../DunJiaCalc';
import { buildQimenBaGongPanelData, xunHeads } from '../DunJiaBaGongRules';

const YI = { 甲子: '戊', 甲戌: '己', 甲申: '庚', 甲午: '辛', 甲辰: '壬', 甲寅: '癸' };
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const JIAZI = Array.from({ length: 60 }, (_, i)=>GAN[i % 10] + ZHI[i % 12]);
const headOf = (gz)=>JIAZI[Math.floor(JIAZI.indexOf(gz) / 10) * 10];
const at = (v)=>({ value: { format: ()=>v } });
const fields = { date: at('2026-05-15'), time: at('10:12:00'), zone: { value: '+08:00' } };
const OPT = { paiPanType: 3, qijuMethod: 'chaibu', zhiShiType: 0, kongMode: 'day', yimaMode: 'day', shiftPalace: 0, fengJu: false, timeAlg: 1, school: '转盘' };
const cast = (day, time)=>calcDunJia(fields, { yearJieqi: '丙午', year: '丙午', monthGanZi: '癸巳', dayGanZi: day, time, jieqi: '立夏', jiedelta: '立夏后第10天', birth: '2026-05-15 10:12:00', month: '三', day: '廿九' }, OPT, {});
const names = (pan)=>pan.cells.filter((c)=>c.palaceNum !== 5).reduce((all, c)=>{ const d = buildQimenBaGongPanelData(pan, c.palaceNum); return all.concat([].concat(d.jiPatterns || [], d.xiongPatterns || []).map((x)=>[c, typeof x === 'string' ? x : x.name])); }, []);

describe('值符三格', ()=>{
	it('逐时辰:天盘值符仪加庚为飞宫、庚加值符仪为伏宫、值符仪加癸为天网,一个不多一个不少', ()=>{
		const seen = { 飞宫格: 0, 伏宫格: 0, 天网四张格: 0 };
		JIAZI.forEach((time)=>{
			const pan = cast('己丑', time);
			const yi = YI[headOf(time)];
			expect(pan.zhiFuYi).toBe(yi);
			const want = { 飞宫格: (c)=>c.tianGan === yi && c.diGan === '庚', 伏宫格: (c)=>c.tianGan === '庚' && c.diGan === yi, 天网四张格: (c)=>c.tianGan === yi && c.diGan === '癸' };
			const got = names(pan);
			Object.keys(want).forEach((k)=>{
				const a = pan.cells.filter((c)=>c.palaceNum !== 5 && want[k](c)).map((c)=>c.palaceNum).sort();
				expect([time, k, got.filter(([, n])=>n === k).map(([c])=>c.palaceNum).sort()]).toEqual([time, k, a]);
				seen[k] += a.length;
			});
		});
		Object.values(seen).forEach((n)=>expect(n).toBeGreaterThan(0));
	});

	it('合并服务结果后旬首、符头、值符仪不变', ()=>{
		const pan = cast('癸未', '丁巳');
		const merged = normalizeKinqimenData({ raw: { 旬首: '己', 旬空: { 日空: '申酉', 時空: '子丑' } }, sections: [] }, pan, OPT, {});
		expect([merged.xunShou, merged.fuTou, merged.zhiFuYi]).toEqual(['甲戌', pan.fuTou, '癸']);
		expect(pan.fuTou).toMatch(/^[甲己]./);
		expect(xunHeads(merged)).toEqual([['时旬', '甲寅癸'], ['日旬', '甲戌己']]);
		expect(buildDunJiaSnapshotText(merged)).toContain('旬首：时旬甲寅癸 日旬甲戌己');
	});
});
