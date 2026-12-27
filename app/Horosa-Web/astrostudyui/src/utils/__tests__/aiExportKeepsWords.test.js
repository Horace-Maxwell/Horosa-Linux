// 导出的正文 = 快照写好的字。单独的数字、字母与英文词是它本身,不当成盘面字体的编码或内部代码去换。
import { normalizeText } from '../aiExport/meaning';
import { ephWord } from '../../components/astro/AstroEphemeris';

const same = (line, domain)=>expect(normalizeText(`[起盘信息]\n${line}`, domain, 'v2')).toBe(`[起盘信息]\n${line}`);

it.each(['sixyao', 'astro', undefined])('🔴 用户写的问题一字不改(%s)', (domain)=>{
	same('所问：选 A 还是 B 公司', domain);
	same('所问：Should I take a job in H & M? Will I fall in love face to face?', domain);
	same('方案 B（保守），评级：A', domain);
});

it('🔴 盘面数据不改:日期、评分、宫数、格局名', ()=>{
	same('夏至 Duʾuzu(四月)4 日;秋分 1 日;第 4 宫', 'astro');
	same('日 5（角宫+5）；水 8（角宫+5·行迟-2）', 'astro');
	same('T-Square（金·木·海，顶点金）', 'astro');
	same('向运方向：顺向 Direct + 逆向 Converse', 'astro');
	same('| 日 | 26 | 3 | 友 |', 'astro');
});

it('🔴 古籍缺字号 □ 不变成 90˚;行星与星座符号照旧写成字', ()=>{
	same('见水支：身来□□，散财之卦。', 'kentang_raw');
	expect(normalizeText('☉ 入 ♌', 'astro', 'v2')).toBe('日 入 狮子');
});

it('星历表:方向、月相、食相写成字', ()=>{
	expect(['Direct', 'Retrograde', 'Last Quarter', 'New Moon', 'solar_eclipse', 'annular', 'penumbral'].map(ephWord)).toEqual(['顺行', '逆行', '下弦', '新月', '日食', '环食', '半影食']);
	expect([ephWord(undefined), ephWord('别的')]).toEqual(['-', '别的']);
});
