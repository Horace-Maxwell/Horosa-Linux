import { rowPieces, rowScopes } from '../main/rowPieces';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa } from '../../../utils/scriptConvert/jaConverter';

const HAN = /[一-鿿]/;
const en = (label, text, scope)=>rowPieces(label, text).map((p)=>toEn(p, `${scope || 'mingother'} glyphtext`)).join('');

describe('演禽右栏一格里的许多条', ()=>{
	const GUI = '獐化后猊(丙辰甲辰壬午丁亥)、獐逢禄位(丁巳)、獐游仙洞(乙卯酉)';
	const FULU = '翌轸随龙〔翼火蛇/轸水蚓〕:春夏居辰位见庚甲字大贵、猛虎游林〔尾火虎〕:秋冬夜生位上得兔狐是也';

	it('拆开再连起来与原文一字不差', ()=>{
		[['贵格', GUI], ['福禄上格', FULU], ['判语', '中格：部分得时得地；命宫巳(火)生/助柳土獐(土)，得地'], ['格局', '中格'], ['贱格', '破栏']]
			.forEach(([label, text])=>expect(rowPieces(label, text).join('')).toBe(text));
		expect(rowPieces('命宫', '甲、乙')).toEqual(['甲、乙']);
	});

	it('英文逐条都译得出', ()=>{
		expect(en('贵格', GUI)).toMatch(/^Water Deer Becomes a Lion.*Water Deer Roams the Immortals’ Cave/);
		[['贵格', GUI], ['福禄上格', FULU], ['判语', '中格：部分得时得地；命宫巳(火)生/助柳土獐(土)，得地；柳土獐于春季得时']]
			.forEach(([label, text])=>expect(en(label, text)).not.toMatch(HAN));
	});

	it('日文的条件一句是日文', ()=>{
		expect(rowPieces('福禄上格', FULU).map((p)=>toJa(p, 'mingother')).join('')).toContain('春・夏に辰の位に居て');
	});

	it('宿名、吞啖合战的单字各走各的分区', ()=>{
		expect(toEn('女', rowScopes('二十八宿禽', '女').label)).toBe('Nü');
		expect(toEn('虚', rowScopes('二十八宿禽', '虚').label)).toBe('Xu');
		expect(toEn('合', rowScopes('吞啖合战', 'x').value)).toBe('In harmony');
	});
});
