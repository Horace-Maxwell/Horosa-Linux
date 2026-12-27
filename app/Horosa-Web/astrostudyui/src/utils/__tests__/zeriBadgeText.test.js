// 择日结果的「课名」存成 CSV / 日历文件:照界面语言逐项写,英文里不剩整串中文,日文用日本字形;简体原样。
import { zeriBadgeText, zeriBadgeHeader } from '../zeriBadgeText';
import { setScriptMode } from '../scriptMode';

const HAN = /[\u4e00-\u9fff]/;
afterAll(async ()=>{ await setScriptMode('hans'); });

test('简体原样,空值不出错', async ()=>{
	await setScriptMode('hans');
	expect(zeriBadgeText('成日·角宿·黄道')).toBe('成日·角宿·黄道');
	expect(['', null, undefined].map(zeriBadgeText)).toEqual(['', '', '']);
	expect(zeriBadgeHeader('课名')).toBe('课名');
});
test('英文:逐项译,箭头、四柱、四化、命宫都读得懂', async ()=>{
	await setScriptMode('en');
	['成日·角宿·黄道', '太乙7宫·主胜', '命宫午紫微、天府·甲年四化', '禄廉贞 权破军 科武曲 忌太阳'].forEach((t)=>{
		const out = zeriBadgeText(t);
		expect([t, out, HAN.test(out)]).toEqual([t, out, false]);
	});
	expect(zeriBadgeText('太乙7宫')).toBe('Tai Yi in Palace 7');
	expect(zeriBadgeText('巳→酉→丑')).toMatch(/ → /);
	expect(zeriBadgeText('甲子年乙丑月')).not.toMatch(/[年月]/);
});
test('日文:日本字形,分隔用中黑', async ()=>{
	await setScriptMode('ja');
	expect(zeriBadgeText('太乙7宫·成日')).toMatch(/^太乙7宮・/);
	expect(zeriBadgeText('成日·角宿·黄道')).not.toMatch(/·/);
	expect(zeriBadgeText('甲年四化')).toBe('甲年の四化');
});
