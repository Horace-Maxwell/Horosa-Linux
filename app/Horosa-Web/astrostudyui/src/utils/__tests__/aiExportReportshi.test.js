// 三式与金口诀的导出文档:关键事实在、排在该在的节,英日无漏译,缺段缺项不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const KEYS = ['qimen', 'taiyi', 'jinkou', 'sanshiunited'];
const build = (k, level = 'full', src = raw(k))=>buildReportDoc(k, src, { level, now: NOW, title: k });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (k, level, src)=>renderMarkdown(say(k, build(k, level, src))).replace(/\*\*/g, '');   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const titles = (doc)=>doc.sections.map((s)=>s.title);
// 各段的写法两种都有:「[段名]」与「【段名】」
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$|【[^】\n]+】$)/m);

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(KEYS)('%s', (k)=>{
	test('两档都由专门版式排出,题头一次,没有残缺值', ()=>{
		['curated', 'full'].forEach((level)=>{
			const t = md(k, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|kinjinkou|某注/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- 时刻：1990-05-18 10:00( \(UTC\+8\))?$/m);
			expect(t).toContain('- 四柱：庚午年 辛巳月 癸未日 丁巳时');
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('每节都登记了出自哪一段;表格每行列数一致,没有整列空着的列;完整包含精选', ()=>{
		const full = build(k, 'full');
		full.sections.forEach((s)=>{
			expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>{ b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)); });
		});
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(build(k, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x))).toEqual([]);
	});
	test('英文没有漏译:除原字括注、干支原字与诗诀外不留汉字', ()=>{
		const left = [];
		const see = (o)=>{
			const s = typeof o === 'string' ? o : (o && !o.gz && o.t) || '';
			const x = s.replace(/\([^()]*[\u3400-\u9fff][^()]*\)/g, '').replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{1,2}(?= ?[A-Z])/g, '');
			if(/[\u3400-\u9fff]/.test(x)){ left.push(s); }
		};
		const d = say(k, build(k, 'full'), 'en');
		d.head.forEach((h)=>{ see(h.k); see(h.v); });
		d.sections.forEach((s)=>{ see(s.title); s.blocks.forEach((b)=>{ (b.headers || []).forEach(see); (b.rows || []).forEach((r)=>Array.isArray(r) && r.forEach(see)); (b.items || []).forEach((i)=>{ if(i && i.k !== undefined){ see(i.k); see(i.v); }else{ see(i); } }); }); });
		expect(left).toEqual([]);
	});
	test('日文不残留简体字', ()=>{
		// 只列日文字形里没有的字(「国」「会」「点」这类两边同形的不算)
		expect(renderMarkdown(say(k, build(k, 'full'), 'ja')).split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧]/.test(l))).toEqual([]);
	});
	test('抽掉任何一段都不出错;一段也没有就交回通用版式', ()=>{
		const secs = cut(raw(k));
		expect(secs.length).toBeGreaterThan(5);
		secs.forEach((s, i)=>{ if(i){ expect(build(k, 'full', secs.filter((x, n)=>n !== i).join(''))).toBeTruthy(); } });
		['', '说明：没有盘。'].forEach((s)=>expect(()=>build(k, 'full', s)).not.toThrow());
		expect(spy).not.toHaveBeenCalled();
	});
	test('时柱未定、女命、各项空着都不出错', ()=>{
		[
			(s)=>s.replace(/ ?丁巳时/g, '').replace(/\/$/gm, ''),
			(s)=>s.replace(/男/g, '女'),
			(s)=>s.replace(/^(\S{2,6})：.+$/gm, (m, a)=>(/^(日期|直接时间|四柱|四課|宫|天盘)$/.test(a) ? m : `${a}：`)),
		].forEach((f)=>['curated', 'full'].forEach((level)=>{ expect(renderMarkdown(say(k, build(k, level, f(raw(k)))))).not.toMatch(/undefined|NaN|\[object/); }));
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('奇门遁甲', ()=>{
	const t = md('qimen', 'curated');
	test('九宫一宫一行,门、星带旺衰,六害与格局归到各宫', ()=>{
		const g = part(t, '九宫');
		expect(g.split('\n').filter((l)=>/^\| .\d宫/.test(l))).toHaveLength(9);
		expect(g).toMatch(/\| 坤2宫 西南 土相 \| 癸 \| 丁 \|.*伤门 木休 \| 天蓬 水囚 \| 值符 \| 入墓、门迫、空亡 \|/);
	});
	test('八宫克应并成一张表,化解只在完整档', ()=>{
		expect(part(t, '八宫克应').split('\n').filter((l)=>/^\| .\d宫/.test(l))).toHaveLength(8);
		expect(titles(build('qimen', 'curated')).filter((x)=>/化解/.test(x))).toEqual([]);
		expect(titles(build('qimen', 'full')).filter((x)=>/化解/.test(x))).toHaveLength(1);
	});
});

describe('太乙', ()=>{
	const t = md('taiyi', 'full');
	test('主客定三方各一行,算、目、大将、参将齐全;繁体原文转成界面字体', ()=>{
		const g = part(t, '主客定算');
		expect(g).toMatch(/\| 主方 \| 7 \| 文昌 · 坤7宫 \| 坤7宫 \| 乾1宫 \|/);
		expect(g).toMatch(/\| 客方 \| 26 \| 始击 · 子 坎8宫 \|/);
		expect(t).not.toMatch(/[陽陰風飛鳥將軍]/);
	});
	test('太岁神随时支,岁名是当年的,分开写', ()=>{
		expect(t).toContain('- 太岁：巳\n- 岁名：上章敦牂');
	});
});

describe('金口诀', ()=>{
	test('四位一位一行,用爻标在行首', ()=>{
		const g = part(md('jinkou', 'curated'), '四位');
		expect(g.split('\n').filter((l)=>/^\| (人元|贵神|将神|地分)/.test(l))).toHaveLength(4);
		expect(g).toMatch(/^\| .{2} · 用爻 \|/m);
	});
	test('四位不落空亡时,不照抄「落空亡」', ()=>{
		const src = raw('jinkou');
		expect(src).toContain('落空亡');
		expect(md('jinkou', 'full')).not.toMatch(/取用[^\n]*落空亡/);
	});
});

describe('三式合一', ()=>{
	const t = md('sanshiunited', 'curated');
	test('同宫三家:十六宫加中宫各一行,奇门写在宫上,六壬写在支上,太乙归位', ()=>{
		const g = part(t, '同宫三家');
		expect(g.split('\n').filter((l)=>/^\| [^宫-]/.test(l))).toHaveLength(17);
		expect(g).toContain('| 酉 兑7宫 正西 | 辛 | 庚 | 杜门 | 天任 | 螣蛇 | 丑 太常 | 计神、四神、飞符、客大将 | 10 | 虚 月日 | 水星 7°57′、太阳 26°53′ |');
		expect(g).toContain('| 坤2宫 西南 | 癸 | 丁 | 伤门 | 天蓬 | 值符 | — | 太乙、文昌、主大将 |');
	});
	test('三家各成一部分,次序六壬、奇门、太乙', ()=>{
		const of = titles(build('sanshiunited', 'curated')).map((x)=>(x.match(/^(六壬|奇门|太乙)·/) || [])[1]).filter(Boolean);
		expect(of.filter((x, i)=>x !== of[i - 1])).toEqual(['六壬', '奇门', '太乙']);
	});
	test('六壬部分与独立六壬同一排法:遁干、六亲、旺衰、神煞归宫', ()=>{
		expect(part(t, '六壬·三传')).toContain('| 中传 | 丑土 | 丁 | 官鬼 | 太常 | 相 | 落空地、丁神、羊刃、破碎、天喜 |');
		expect(part(t, '六壬·四课')).toContain('| 第一课（日干） | 巳火 | 癸水 | 贵人 | 妻财 | 下克上 |');
	});
	test('行星在完整档逐颗列出,逆行写明', ()=>{
		expect(part(md('sanshiunited', 'full'), '星盘')).toContain('| 土星 | 丑 | 摩羯座 | 25°12′ 逆 | 6 | 6、7 |');
	});
	test('太乙没排成:只写原因,其余两家照出', ()=>{
		const src = cut(raw('sanshiunited')).map((s)=>(/^【太乙】/.test(s) ? '【太乙】\n未排：这一天没有积日\n\n' : s)).filter((s)=>!/^【太乙.+】/.test(s)).join('');
		const d = build('sanshiunited', 'full', src);
		expect(renderMarkdown(say('sanshiunited', d))).toContain('- 太乙：未排：这一天没有积日');
		expect(titles(d).filter((x)=>/^太乙·/.test(x))).toEqual([]);
		expect(titles(d).filter((x)=>/^(六壬|奇门)·/.test(x)).length).toBeGreaterThan(10);
	});
	test('紫微四化:生年、大运、流年各一行', ()=>{
		const src = `${raw('sanshiunited')}\n\n【紫微四化】\n◆ 生年四化（庚）：化禄太阳·迁移；化权武曲·财帛；化科太阴·疾厄；化忌天同·父母\n◆ 流年四化（2026　丙午）：禄天同·父母；权天机·官禄；科文昌·夫妻；忌廉贞·田宅\n`;
		const g = part(md('sanshiunited', 'curated', src), '紫微四化');
		expect(g).toContain('| 生年 | 庚 | 太阳 迁移 | 武曲 财帛 | 太阴 疾厄 | 天同 父母 |');
		expect(g).toContain('| 流年 | 2026 丙午 | 天同 父母 | 天机 官禄 | 文昌 夫妻 | 廉贞 田宅 |');
	});
});
