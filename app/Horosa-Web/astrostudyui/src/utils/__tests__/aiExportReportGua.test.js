// 卜一组的专门版式:六爻、统摄法、小成图、天文地占、塔罗(含雷诺曼)、灵棋经、灵签、占星骰子。
import { buildReportDoc, localizeDoc, renderMarkdown, hasReportProfile } from '../aiExport/report';
import { AI_EXPORT_PRESET_SECTIONS } from '../aiExport/presets';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { setScriptMode, toDisplayScript, toDisplayClassic } from '../scriptMode';

const fs = require('fs');
const path = require('path');
const raw = (f)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${f}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const FILES = [
	['sixyao', 'sixyao'], ['sixyao', 'sixyao-tianshi'], ['tongshefa', 'tongshefa'], ['xiaochengtu', 'xiaochengtu'], ['xiaochengtu', 'xiaochengtu-gushi'], ['geomancy', 'geomancy'],
	['tarot', 'tarot'], ['tarot', 'tarot-lenormand'], ['lingqi', 'lingqi'], ['lingqi', 'lingqi-shengqian'], ['lingqian', 'lingqian'], ['lingqian', 'lingqian-zhusheng'], ['otherbu', 'otherbu'],
];
const build = (key, text, level)=>buildReportDoc(key, text, { level, now: NOW, title: key });
const say = (doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: (s)=>s, classic: (s)=>s });
const md = (key, file, level = 'full')=>renderMarkdown(say(build(key, raw(file), level))).replace(/\*\*/g, '');   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i + 1, j < 0 ? undefined : j).join('\n'); };
const rowOf = (text, first)=>{ const l = text.split('\n').find((x)=>x.indexOf(`| ${first} |`) === 0); return l ? l.slice(2, -2).split(' | ') : []; };
const titles = (text)=>text.split('\n').filter((l)=>/^## /.test(l)).map((l)=>l.slice(3));

describe('每一门、每一档都站得住', ()=>{
	test.each(FILES)('%s(%s):有专门版式,没有残缺值、没有空节,每张表列数一致', (key, file)=>{
		expect(hasReportProfile(key)).toBe(true);
		['curated', 'full'].forEach((level)=>{
			const doc = build(key, raw(file), level);
			const t = renderMarkdown(say(doc));
			expect(t).not.toMatch(/undefined|NaN|\[object|null|：：/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			doc.sections.forEach((s)=>{
				expect(s.blocks.length).toBeGreaterThan(0);
				expect(Array.isArray(s.from) && s.from.length > 0).toBe(true);
				s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
			});
		});
	});
	test.each(FILES)('%s(%s):精选有的节完整档都有,节都指得回设置里的分段', (key, file)=>{
		const full = build(key, raw(file), 'full');
		const ids = full.sections.map((s)=>s.id);
		expect(build(key, raw(file), 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x))).toEqual([]);
		const known = AI_EXPORT_PRESET_SECTIONS[key] || [];
		expect([].concat(...full.sections.map((s)=>s.from)).filter((x)=>!known.includes(x) && !raw(file).includes(`[${x}]`) && !raw(file).includes(`【${x}】`))).toEqual([]);
	});
	test.each(FILES)('%s(%s):缺了任何一段也照样排得出来', (key, file)=>{
		const heads = raw(file).split('\n').filter((l)=>/^(\[[^\]]+\]|【[^】]+】)$/.test(l));
		heads.forEach((h)=>{
			const at = raw(file).indexOf(h);
			const next = heads.map((x)=>raw(file).indexOf(`\n${x}`, at + 1)).filter((n)=>n > at);
			const cut = raw(file).slice(0, at) + (next.length ? raw(file).slice(Math.min(...next) + 1) : '');
			const doc = build(key, cut, 'full');
			if(doc){ expect(renderMarkdown(say(doc))).not.toMatch(/undefined|NaN|\[object/); }
		});
	});
});

describe('英文、日文档没有剩下的中文', ()=>{
	afterAll(()=>setScriptMode('hans'));
	const cells = (doc)=>{
		const out = [];
		const see = (c)=>{ if(c && !c.quote && !c.gz && c.t){ out.push(c.t); } };
		doc.head.forEach((h)=>{ see({ t: h.k }); if(!/^(Question|質問|問い)$/.test(h.k)){ see(h.v); } });
		doc.sections.forEach((s)=>{ out.push(s.title); s.blocks.forEach((b)=>{ (b.headers || []).forEach((h)=>out.push(h)); (b.rows || []).forEach((r)=>r.forEach(see)); (b.type === 'kv' || b.items ? b.items || [] : []).forEach((it)=>{ if(it && it.k){ out.push(it.k); see(it.v); } }); }); });
		return out;
	};
	test.each(FILES)('%s(%s):英文', async (key, file)=>{
		await setScriptMode('en');
		const pages = aiSectionPagesOf(key);
		const doc = localizeDoc(build(key, raw(file), 'full'), { lang: 'en', tr: (s, more)=>toDisplayScript(s, [more, pages].filter(Boolean).join(' ') || undefined), classic: toDisplayClassic });
		// 括注的原文和干支、卦名原字是有意留的
		const left = cells(doc).map((t)=>t.replace(/\([^()]*[\u3400-\u9fff][^()]*\)/g, '').replace(/[子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸]/g, '')).filter((t)=>/[\u3400-\u9fff]/.test(t));
		expect(left).toEqual([]);
	});
});

describe('六爻', ()=>{
	const t = md('sixyao', 'sixyao');
	test('一爻一行,上爻在最上;动爻带记号,变出的纳甲与化法同在一行', ()=>{
		const rows = part(t, '装卦').split('\n').filter((l)=>/^\| [初上九六]/.test(l)).map((l)=>l.split(' | ')[0].slice(2));
		expect(rows).toEqual(['上九', '六五', '六四', '九三', '九二', '初九']);
		expect(rowOf(t, '初九')).toEqual(expect.arrayContaining(['青龙', '甲子水', '妻财', '丑土 兄弟', '回头克、回头合、化墓']));
		expect(rowOf(t, '九二')).toEqual(expect.arrayContaining(['甲寅木', '官鬼', '世']));
	});
	test('动爻爻辞紧跟装卦;互伏综错与全文在后', ()=>{
		const l = titles(t);
		expect(l.indexOf('卦辞与动爻爻辞')).toBeLessThan(l.indexOf('互、伏、综、错'));
		expect(l.indexOf('互、伏、综、错')).toBeLessThan(l.indexOf('卦爻辞全文'));
		expect(part(t, '卦辞与动爻爻辞')).toContain('- 初九：有厉，利已。');
		expect(titles(md('sixyao', 'sixyao', 'curated'))).not.toContain('卦爻辞全文');
	});
	test('断诀里同一个名目不写两遍', ()=>{
		expect(part(t, '断诀')).toContain('- 助鬼伤身：财动生鬼克世（身），凶');
	});
	test('问天时才把天时诸家放进精选;开发用的说明不进报告', ()=>{
		expect(titles(md('sixyao', 'sixyao-tianshi', 'curated'))).toContain('天时诸家');
		expect(md('sixyao', 'sixyao-tianshi')).not.toMatch(/不实现|鬼谷辨爻法：鬼谷辨爻法/);
	});
});

describe('统摄法', ()=>{
	const t = md('tongshefa', 'tongshefa');
	test('两卦逐爻:爻位、纳甲、世应、对两方的关系与取舍都在一行', ()=>{
		expect(rowOf(part(t, '左卦 · 思想'), '三爻')).toEqual(['三爻', '阴', '灵性', '辰土', '世', '制', '同', '看重 玄冥通灵']);
		expect(rowOf(part(t, '右卦 · 实践'), '初爻')).toEqual(['初爻', '阳', '变化', '子水', '世', '义', '制', '蔑视 事物的流变']);
		expect(t).toContain('- 左卦（思想）：风雷益 · 巽宫三世 · 木');
	});
	test('五友两边各自为主;大局、升降、异爻', ()=>{
		expect(rowOf(part(t, '五友'), '制 · 我所欲控').slice(1, 3)).toEqual(['左3 灵性、左4 经验、右3 命定、右4 欲望', '左1 感受、右1 变化、右5 理性']);
		expect(rowOf(part(t, '大局与动变'), '大局')).toEqual(['大局', '六穿', '六合']);
		expect(rowOf(part(t, '大局与动变'), '升降')).toEqual(['升降', '初爻击至四爻', '初爻击至上爻']);
		expect(part(t, '大局与动变')).toContain('- 左右不同之爻：上爻、五爻');
	});
});

describe('小成图', ()=>{
	test('九宫八行,用宫与推次标在行里;正推一步步写到止处', ()=>{
		const t = md('xiaochengtu', 'xiaochengtu-gushi');
		expect(rowOf(part(t, '九宫'), '坎宫（1）')).toEqual(['坎宫（1）', '坤', '用宫、第 1 推']);
		expect(rowOf(part(t, '九宫'), '坤宫（2）')[2]).toBe('第 2 推');
		expect(part(t, '用宫推导')).toContain('- 正推：坎宫得坤 → 坤宫得艮 → 艮宫得坎（到此而止）');
		expect(part(t, '股市')).toContain('- 开盘：坤 · 看跌 · 幅度小');
		expect(rowOf(part(t, '起卦步骤'), '主卦上')).toEqual(['主卦上', '开盘整数位数字和 3，除以 8 余 3', '离']);
	});
	test('本卦之卦相同只写一次;逐步推法只进完整档', ()=>{
		const t = md('xiaochengtu', 'xiaochengtu', 'curated');
		expect(t).toContain('- 之卦：与本卦同，无动爻');
		expect(rowOf(part(t, '四象'), '本卦、之卦 天泽履')).toEqual(['本卦、之卦 天泽履', '闢', '离心 · 主凶', '上升下降', '得配 · 为情', '害']);
		expect(titles(t)).not.toContain('应期逐步推法');
		expect(part(t, '应期')).toContain('- 应期推演：农历四月二十七');
	});
});

describe('天文地占', ()=>{
	const t = md('geomancy', 'geomancy');
	test('判官与见证在前;首母犯忌先说;十二宫一宫一行', ()=>{
		expect(titles(t)[0]).toBe('判官与见证');
		expect(rowOf(part(t, '判官与见证'), '判官').slice(1, 4)).toEqual(['现在、总方向', '损失', '凶']);
		expect(part(t, '判官与见证')).toContain('首母为赤红或龙尾，按传统应中止这一占');
		expect(part(t, '十二宫').split('\n').filter((l)=>/^\| \d+ /.test(l))).toHaveLength(12);
		expect(rowOf(part(t, '十二宫'), '7 Uxor').slice(1, 4)).toEqual(['配偶婚姻与合伙', '白', '最强']);
		expect(t).not.toMatch(/tone_detail|halt_first_mother|臆造/);
	});
});

describe('塔罗', ()=>{
	test('一个位置一行:位置问什么、什么牌、正逆、要义;横牌写横置', ()=>{
		const t = md('tarot', 'tarot', 'curated');
		expect(titles(t)[0]).toBe('牌阵');
		expect(rowOf(part(t, '牌阵'), '4 下方（基础）')).toEqual(['4 下方（基础）', '事情的根基，已成为现实的部分', '9 隐士', '逆位', '孤立、孤僻、逃避、迷失、拒绝帮助', '难定']);
		expect(rowOf(part(t, '牌阵'), '2 交叉（阻碍）')[3]).toBe('横置');
		// 结论在题头,第一页就看得到;定局里不再写一遍
		expect(t.slice(0, t.indexOf('\n## '))).toContain('- 是与否：否 · 多数 · −2 分');
		expect(part(t, '定局')).not.toContain('是与否');
	});
	test('雷诺曼三十六张齐全,不出塔罗才有的花色统计', ()=>{
		const t = md('tarot', 'tarot-lenormand');
		expect(part(t, '牌阵').split('\n').filter((l)=>/^\| \d+ \|/.test(l))).toHaveLength(36);
		expect(titles(t)).not.toContain('综合');
	});
});

describe('灵棋经', ()=>{
	test('三位棋势、繇辞、断诗、课断与四家注', ()=>{
		const t = md('lingqi', 'lingqi');
		expect(t).toContain('- 所得之卦：得志卦 · 第 9 卦 · 自足之象');
		expect(rowOf(part(t, '棋势'), '中位')).toEqual(['中位', '3 枚', '太阳', '臣、人']);
		expect(part(t, '繇辞与断诗')).toContain('- 断诗：运与时相值，云龙风虎从，秉公名器任，声达帝王宫');
		expect(part(t, '课断与诸家注').split('\n').slice(3).filter(Boolean).map((l)=>l.split(' | ')[0].slice(2))).toEqual(['课断', '颜幼明注', '何承天注', '陈师凯解', '刘基注']);
	});
	test('成耦写明是哪两位;戊日占写出来', ()=>{
		const t = md('lingqi', 'lingqi-shengqian');
		expect(part(t, '棋势')).toContain('- 层际：上中为耦，得耦而悦');
		expect(t).toContain('- 占时：戊日。');
		expect(t).toContain('- 问类：仕途');
	});
});

describe('灵签', ()=>{
	test('所问的那几类排在最前;典故的另一说只进完整档', ()=>{
		const t = md('lingqian', 'lingqian');
		expect(t).toContain('- 得签：第 35 签 · 下下');
		expect(part(t, '签诗')).toContain('> 一山如畫對清江');
		expect(part(t, '分类断').split('\n').filter((l)=>/^\| /.test(l)).slice(2, 4).map((l)=>l.split(' | ')[0])).toEqual(['| 求财', '| 生意']);
		expect(rowOf(part(t, '典故'), '又一说')).toHaveLength(2);
		expect(md('lingqian', 'lingqian', 'curated')).not.toContain('又一说');
	});
	test('签文与注解在日文里只换字形,不夹半句译文;底本不重复书名', ()=>{
		const ja = renderMarkdown(say(build('lingqian', raw('lingqian'), 'full'), 'ja'));
		expect(part(ja, '籤の解').split('\n').slice(3).filter((l)=>/[ぁ-ん]/.test(l))).toEqual([]);
		expect(ja).toMatch(/底本：ウィキソース（中国語版）\n/);
	});
	test('只有签诗的签谱:说明没有解签,不摆空表', ()=>{
		const t = md('lingqian', 'lingqian-zhusheng');
		expect(part(t, '解签')).toContain('此谱原书只有签诗，没有解签文字。');
		expect(titles(t)).not.toContain('分类断');
		expect(t).toContain('- 求签：按已求得的签号查得');
	});
});

describe('占星骰子', ()=>{
	const t = md('otherbu', 'otherbu');
	test('掷出的星、座、宫摆在最前;两张盘合成一张表', ()=>{
		expect(part(t, '所掷')).toContain('- 所掷：水星 · 宝瓶 · 第 2 宫');
		expect(part(t, '所掷')).toContain('- 所掷之座的主星：土星（天象盘 牡羊 8°06′ · 第 7 宫）');
		expect(rowOf(part(t, '两盘星体'), '水星').slice(1)).toEqual(['宝瓶 29°07′', '第 2 宫', '射手 29°07′', '第 3 宫', '—']);
		expect(rowOf(part(t, '两盘星体'), '木星')[5]).toBe('逆行');
	});
	test('有相位段时排成相位表,正反两行只留一条', ()=>{
		const asp = '\n[骰子盘相位]\n| 主体 | 相位 | 对象 | 相态 | 误差 |\n| --- | --- | --- | --- | --- |\n| 水 | 120˚ | 木 | 离相 | 2.351 |\n| 木 | 120˚ | 水 | — | 2.351 |\n| 水 | 60˚ | 日 | 入相 | 4.27 |\n';
		const x = renderMarkdown(say(build('otherbu', raw('otherbu') + asp, 'full')));
		expect(part(x, '骰子盘相位').split('\n').filter((l)=>/^\| (水星|木星) /.test(l))).toEqual(['| 水星 | 拱 | 木星 | 离相 | 2°21′ |', '| 水星 | 六合 | 太阳 | 入相 | 4°16′ |']);
	});
});
