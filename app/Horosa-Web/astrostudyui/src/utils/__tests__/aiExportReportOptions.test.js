// 选项换到少用的一档时,导出仍有自己的版式、三种语言都读得通:每份原稿都是那一档真按出来的(留下排得出目标段的最少几段)。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { worthOriginal } from '../aiExport/report/craftTerms';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const read = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'reportOptions', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 26, 12, 0);
const CONV = { en: toEn, ja: toJa };
const HAN = /[㐀-鿿]/;
const trOf = (key, lang)=>{
	const c = CONV[lang];
	const scope = (more)=>[more, aiSectionPagesOf(key)].filter(Boolean).join(' ');
	return c ? Object.assign((s, more)=>c(s, scope(more)), { whole: (s, more)=>c.whole(s, scope(more)) }) : (s)=>s;
};
const md = (key, fixture, lang = 'hans', level = 'full')=>renderMarkdown(localizeDoc(buildReportDoc(key, read(fixture), { level, now: NOW, title: key }), { lang, tr: trOf(key, lang), classic: (s)=>(lang === 'ja' ? toJaKanji(s, true) : s) })).replace(/\*\*/g, '');
// 某一段的正文(到下一个同级标题为止)
const part = (text, title)=>{ const all = text.split('\n'); const a = all.indexOf(`## ${title}`); if(a < 0){ return ''; } const b = all.findIndex((l, i)=>i > a && l.startsWith('## ')); return all.slice(a, b < 0 ? undefined : b).join('\n'); };
// 英文里附的原文、干支原字之外,不许剩中文
const leftover = (text)=>text.replace(/\([^()\n]*\)/g, '').replace(/[甲乙丙丁戊己庚辛壬癸]|[子丑寅卯辰巳午未申酉戌亥]/g, '').split('\n').filter((l)=>HAN.test(l));

describe('少用的一档也有自己的版式', ()=>{
	test('金口诀·复加时:十二个方位一方一行', ()=>{
		const t = part(md('jinkou', 'jinkou-topics'), '专题起式');
		expect(t.split('\n').filter((l)=>/^\| [子丑寅卯辰巳午未申酉戌亥] \|/.test(l))).toHaveLength(12);
		const en = part(md('jinkou', 'jinkou-topics', 'en'), 'Special Topic Castings');
		expect(en).toMatch(/Topic: Re-added Hour · Twelve Directions/);
		expect(leftover(en)).toEqual([]);
	});
	test('地占:真实星历的落星与行星地占盘各成一张表,落款两行都在', ()=>{
		expect(part(md('geomancy', 'geomancy-true'), '各星落宫')).toMatch(/\| 行星 \|/);
		expect(part(md('geomancy', 'geomancy-planet'), '行星地占盘')).toMatch(/\|/);
		['geomancy-true', 'geomancy-planet'].forEach((f)=>expect(leftover(md('geomancy', f, 'en'))).toEqual([]));
	});
	test('印度:换成 Chara 星座大运,照样是逐段列起止的时间线', ()=>{
		const t = part(md('indiachart', 'indiachart-chara'), '大运');
		expect(t.split('\n').filter((l)=>/\d{4}-\d\d-\d\d/.test(l)).length).toBeGreaterThan(10);
		expect(t).toContain('小运（Antardasha）');
		expect(leftover(part(md('indiachart', 'indiachart-chara', 'en'), 'Dasha'))).toEqual([]);
	});
	test('演禽·宿曜:五项各占一行,距离写成一句', ()=>{
		expect(part(md('xianqin', 'xianqin-xiuyao', 'en'), 'Xiu Yao Compatibility')).toMatch(/Relation: 10 mansions apart/);
		expect(part(md('xianqin', 'xianqin-xiuyao', 'ja'), '宿曜の相性')).toMatch(/本命宿：畢宿/);
	});
	test('量化盘:按赤经、赤纬算的中点另成一张表', ()=>{
		expect(part(md('germany', 'germany-coord'), '中点树（赤经）')).toMatch(/月亮\/天王星/);
		expect(leftover(part(md('germany', 'germany-coord', 'en'), 'Midpoint Trees by Right Ascension'))).toEqual([]);
	});
	test('太乙:换了流派没重推的几条,格子里不写话,表下说一次', ()=>{
		const t = md('sanshiunited', 'taiyi-kept');
		expect(t).not.toMatch(/此条未重推|按底盘推出/);
		expect(t.match(/沿用底盘：/g).length).toBeGreaterThan(0);
		expect(t.split('\n').filter((l)=>l.startsWith('|') && /沿用底盘/.test(l))).toEqual([]);
	});
	test('一掌经:神煞合参一宫一组,英日文的断语都有译文', ()=>{
		expect(part(md('yizhangjing', 'yizhangjing-mates'), '神煞合参')).toMatch(/\| 命宫 \| 子 天贵 \| 大耗 \|/);
		expect(leftover(part(md('yizhangjing', 'yizhangjing-mates', 'en'), 'Shen Sha Cross-Reference'))).toEqual([]);
		const ja = part(md('yizhangjing', 'yizhangjing-mates', 'ja'), '神殺合参').split('\n').filter((l)=>/^\| .+\|$/.test(l)).slice(2);
		expect(ja.filter((l)=>!/[ぁ-んァ-ヶ]/.test(l.split('|')[4]))).toEqual([]);
	});
	test('时主轮转:目标时刻在出生之前,写明不在范围内,后续各段照列', ()=>{
		const t = md('timelords', 'timelords-before');
		expect(t).toMatch(/目标时刻不在列表范围内/);
		expect(part(t, '后续各段').split('\n').filter((l)=>/\d{4}-\d\d-\d\d/.test(l)).length).toBeGreaterThan(5);
	});
	test('七政·坚七政:星曜、十二宫、张果断语各成一段', ()=>{
		const en = md('qizhengkin', 'qizhengkin', 'en');
		['Stars', 'The Twelve Palaces', 'Zhang Guo Verdicts', 'Mansion Boundaries'].forEach((x)=>expect(en).toContain(`## ${x}`));
	});
});

describe('英文报告里哪些词附原文', ()=>{
	test('音译的、意译的行内专名附', ()=>{
		expect(['七杀', '天乙贵人', '驿马', '海中金', '成日', '初传', '旬首'].filter((s)=>!worthOriginal(s, toEn(s)))).toEqual([]);
	});
	test('平常话与拼出来的说法不附', ()=>{
		expect(['中指', '内科', '应迟', '嫁娶', '射手座', '贵神生将神', '丁壬合木', '水囚', '克子孙', '巳亥冲'].filter((s)=>worthOriginal(s, 'Middle finger'))).toEqual([]);
	});
	test('某一门自己的专名由那一门带进来', ()=>{
		expect(worthOriginal('月角', 'Moon Corner')).toBe(false);
		expect(worthOriginal('月角', 'Moon Corner', '日角 月角')).toBe(true);
	});
});

describe('原稿里已是简体、对照的键是繁体', ()=>{
	test('英文、日文都查得到', ()=>{
		const text = '大破财，注意身体、事业';
		expect(toJa(text, aiSectionPagesOf('yizhangjing'))).toBe('大きな破財。健康と事業に注意');
		expect(HAN.test(toEn(text, aiSectionPagesOf('yizhangjing')))).toBe(false);
	});
	// 版式里给单字加的分义前缀(「宿名·毕」「事·求财」)只给译名用,中文版里不许露出来
	test.each([['xianqin', 'xianqin-xiuyao'], ['jinkou', 'jinkou-topics'], ['geomancy', 'geomancy-planet'], ['germany', 'germany-coord'], ['timelords', 'timelords-before'], ['qizhengkin', 'qizhengkin']])('中文版里没有内部前缀(%s)', (key, fixture)=>{
		const src = read(fixture);
		const leaked = (md(key, fixture).match(/(?<=^|[^\u3400-\u9fff])[\u3400-\u9fff]{1,3}·[\u3400-\u9fff]/gm) || []).filter((x)=>src.indexOf(x) < 0 && !/^(?:土星|火星)·/.test(x));
		expect(leaked).toEqual([]);
	});
	test('演禽·宿曜:中文版写「毕宿」「相隔几宿」', ()=>{
		const t = part(md('xianqin', 'xianqin-xiuyao'), '宿曜相性');
		expect(t).toMatch(/本命宿：毕宿/);
		expect(t).toMatch(/相性：相隔 10 宿/);
	});
});
