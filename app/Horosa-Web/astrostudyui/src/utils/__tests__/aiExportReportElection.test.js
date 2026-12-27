// 卜卦、西方择日、世俗、巴比伦与择日十门的导出文档:裁决与入选时刻在前,一段一条不丢;条件的层次与取反写得明白;英日无漏译;缺段不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { splitCond, lengthCell, readSearch, inTables, shares } from '../aiExport/report/profiles/zeriKit';
import { readSnapshot } from '../aiExport/report/snapshotDoc';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import * as uiEnglish from '../uiEnglish';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const JUDGE = ['horary', 'election', 'mundane', 'babylon'];
const ZERI = ['tianxing', 'qimenzeri', 'qimenzeri-empty', 'huanglizeri', 'bazizeri', 'taiyizeri', 'ziweizeri', 'liurengzeri', 'sanshizeri', 'qizhengzeri', 'indiazeri'];
const CASES = JUDGE.concat(ZERI);
const keyOf = (f)=>f.split('-')[0];
const build = (f, level = 'full', src = raw(f))=>buildReportDoc(keyOf(f), src, { level, now: NOW, title: keyOf(f) });
const TR = { hant: (s)=>toHant(s), en: (s, more, k)=>toEn(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')), ja: (s, more, k)=>toJa(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')) };
const say = (f, doc, lang = 'hans', seen)=>localizeDoc(doc, {
	lang,
	tr: (s, more)=>{ const out = TR[lang] ? TR[lang](s, more, keyOf(f)) : s; if(seen){ seen(s, out); } return out; },
	classic: (s)=>(lang === 'ja' ? toJaKanji(s, true) : (lang === 'hant' ? toHantClassic(s) : s)),
});
const md = (f, level, lang, src)=>renderMarkdown(say(f, build(f, level, src), lang)).replace(/\*\*/g, '');
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const rows = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| (---|:?-)/.test(l));
const cut = (src)=>src.split(/^(?=(?:\[[^\]\n]+\]|【[^】\n]+】)$)/m);
const ids = (doc, on)=>doc.sections.filter((s)=>s.on !== (on === 'text' ? 'paper' : 'text')).map((s)=>s.id);

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(CASES)('%s', (f)=>{
	test('两档都由专门版式排出:标题一次,没有残缺值,列数一致,每节登记了出处,完整含精选', ()=>{
		const full = build(f, 'full');
		const brief = build(f, 'curated');
		[full, brief].forEach((d)=>{
			expect(d.key).toBe(keyOf(f));
			d.sections.forEach((s)=>{
				expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
				s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
			});
			['text', 'paper'].forEach((on)=>expect(new Set(ids(d, on)).size).toBe(ids(d, on).length));
		});
		expect(ids(brief, 'text').filter((x)=>!ids(full, 'text').includes(x))).toEqual([]);
		['curated', 'full'].forEach((level)=>{
			const t = md(f, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|\u200b|\u00a0|分布实况见/);
			expect(t.match(/^# /gm)).toHaveLength(1);
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('英文没有漏译的词条', ()=>{
		// 六壬断语里照登的原文归六壬那一门管,这里只看择日自己的几节
		const mine = /^(liurengzeri|sanshizeri)$/.test(f) ? (d)=>({ ...d, sections: d.sections.filter((s)=>/^zeri_/.test(s.id)) }) : (d)=>d;
		const left = new Set();
		['full', 'curated'].forEach((level)=>say(f, mine(build(f, level)), 'en', (s, out)=>{
			if(/[\u3400-\u9fff]/.test(`${out}`.replace(/\([^()]*\)|（[^（）]*）/g, ''))){ left.add(s); }
		}));
		expect(Array.from(left)).toEqual([]);
	});
	test('缺任何一段或某段只剩标题,都不出错', ()=>{
		const segs = cut(raw(f));
		segs.forEach((s, i)=>{
			[segs.filter((_, j)=>j !== i), segs.map((x, j)=>(j === i ? `${x.split('\n')[0]}\n\n` : x))].forEach((l)=>{
				const d = build(f, 'full', l.join(''));
				if(d){ expect(renderMarkdown(say(f, d))).not.toMatch(/undefined|NaN|\[object/); }
			});
		});
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('卜卦、择日盘、世俗、巴比伦', ()=>{
	test('卜卦:裁决、利弊并列、征象星、完成分析都在前,全部判前考量只在完整档', ()=>{
		const brief = md('horary', 'curated');
		expect(brief.match(/^## .+$/gm).slice(0, 4)).toEqual(['## 裁决', '## 征象星', '## 利弊证词', '## 完成分析']);
		const verdict = part(brief, '裁决');
		expect(verdict).toContain('- 倾向：成');
		expect(verdict).toContain('- 能否成事：能成（光线传递，中间人=月亮）');
		expect(verdict).toContain('- 应期：约 10.1 个月');
		expect(part(brief, '征象星')).toContain('| 金星 | 问卜者 · 1 宫主 | 天蝎 17.4° | 1 | 角宫 | 界、陷 | -3 | +1 |');
		expect(part(brief, '利弊证词')).toContain('| 完成法命中：光线传递 | 土星落陷/失势（-4） |');
		expect(rows(part(brief, '判前考量'))).toHaveLength(3);      // 表头与命中的两条
		expect(rows(part(md('horary', 'full'), '判前考量'))).toHaveLength(20);
		expect(md('horary', 'full')).not.toMatch(/pars |intp_|见右栏/);
	});
	test('卜卦:星历实测的相位与恒星,快照新旧两种写法读出来一样', ()=>{
		const old = raw('horary').replace(/^(\[恒星会合\])$/m, '$1\n后端实测（星历全表口径）：上升：轩辕十四（差0.4°)').replace(/^(\[月亮实测相位\]\n.*：).*$/m, '$1火星 四分(刑) 差2.2°；金星 三合 差10.6°');
		const next = old.replace(/后端实测紧密相位（按距精确度序·权威源）/, '星历实测紧密相位（由近到远）').replace(/后端实测（星历全表口径）/, '星历实测（全表）');
		expect(next).not.toBe(old);
		expect(next).not.toContain('后端');
		expect(md('horary', 'full', 'hans', next)).toBe(md('horary', 'full', 'hans', old));
		expect(md('horary', 'full', 'hans', next)).toMatch(/火星.*刑.*2\.2°/);
		expect(md('horary', 'full', 'hans', next)).toMatch(/轩辕十四.*0\.4°/);
	});
	test('卜卦:要换座才成的相位多一列「何时成」,空相的缘由各口径都有译文', ()=>{
		const next = raw('horary').replace(/^(- 月接下来会 .+?还差 [\d.]+°)）/m, '$1，月亮换座后才成）').replace(/^不利证词：/m, '不利证词：月亮：月亮空相（VOC）：容许度内没有入相的主相位，事多无果 / 问题可能不真；');
		expect(part(md('horary', 'full', 'hans', next), '月亮行程')).toMatch(/\| 入离 \| 星 \| 相位 \| 相距 \| 何时成 \|[\s\S]*\| 月亮换座后才成 \|/);
		expect(part(md('horary', 'full'), '月亮行程')).not.toContain('何时成');
		expect(md('horary', 'full', 'en', next)).toMatch(/only after the Moon changes sign/i);
		expect(md('horary', 'full', 'en', next)).toMatch(/no applying major aspect within orb, so little comes of it/i);
		expect(md('horary', 'full', 'ja', next)).toMatch(/オーブ内にアプライングの主要アスペクトがなく/);
	});
	test('世俗盘:还没按盘种那一刻排的盘不题盘种;分野表带不带星座列、变迁点写不写三方都认', ()=>{
		const old = raw('mundane');
		const un = old.replace(/^入宫节气：.+\n年份：.+$/m, '起盘：所选时刻（还没排入宫盘）');
		expect(md('mundane', 'curated', 'hans', old)).toMatch(/^# 入宫盘[\s\S]*盘种：春分 2026/);
		const t = md('mundane', 'curated', 'hans', un);
		expect(t).toMatch(/^# 世俗盘/);
		expect(t.split('## ')[0]).not.toMatch(/盘种|春分/);
		expect(t.split('## ')[0]).toContain('起盘：按所选时刻');
		const SIGN_OF = { 上升: '天秤', 天顶: '狮子', 下降: '白羊', 天底: '水瓶' };
		const next = old.replace('| 星座 | 分野 |\n| --- | --- |', '| 四轴 | 星座 | 分野 |\n| --- | --- | --- |').replace(/^\| ((上升|天顶|下降|天底)\(.+?\)) \| /gm, (x, a, b)=>`| ${a} | ${SIGN_OF[b]} | `);
		expect(next).not.toBe(old);
		expect(part(md('mundane', 'full', 'hans', next), '地理分野')).toBe(part(md('mundane', 'full', 'hans', old), '地理分野'));
		const cyc = (s)=>part(md('mundane', 'full', 'hans', `${old.replace('[世俗入宫]', '[行星周期]')}\n\n[木土纪元]\n（木 ✕ 土（时代纪元）合相 · 地心 · 1900–2100 · 共 3 次）\n变迁点：${s}`), '会合纪元');
		expect(cyc('1980 precursor；2020 stable_shift')).toMatch(/\| 1980 \| 变迁前奏 \|\n\| 2020 \| 变迁 \|/);
		expect(cyc('1980 风象 变迁前奏；2020 风象 变迁')).toMatch(/\| 1980 \| 风象 \| 变迁前奏 \|/);
	});
	test('择日盘:红线轻重,快照写代号的旧存档与写词的新快照排出来一样', ()=>{
		const old = raw('election');
		const next = old.replace(/\[high\]/g, '[较重]').replace(/\[medium\]/g, '[中等]').replace(/\[low\]/g, '[轻微]');
		expect(old).toContain('[high]');
		expect(md('election', 'full', 'hans', next)).toBe(md('election', 'full', 'hans', old));
	});
	test('卜卦:繁体的「深发、棕黑发」是頭髮的髮', ()=>{
		const t = md('horary', 'full', 'hant');
		expect(t).toContain('深髮');
		expect(t).not.toMatch(/[深黑]發/);
	});
	test('择日盘:总评、宜忌、红线在前,不符的宜忌标出来', ()=>{
		const t = md('election', 'curated');
		expect(t.match(/^## .+$/gm).slice(0, 3)).toEqual(['## 总评', '## 用事宜忌', '## 红线']);
		expect(part(t, '总评')).toContain('- 评分：58/100 中等');
		expect(rows(part(t, '用事宜忌'))).toHaveLength(13);
		expect(rows(part(t, '红线'))).toHaveLength(8);
		const table = build('election').sections.find((s)=>s.title === '用事宜忌').blocks.find((b)=>b.type === 'table');
		expect(table.rows.filter((r)=>r[0].strong)).toHaveLength(4);
		expect(md('election', 'full')).not.toContain('示例一律用');
	});
	test('世俗:年主与四轴、十宫判读在精选,本命的整套表在完整', ()=>{
		const t = md('mundane', 'curated');
		expect(part(t, '年主与四轴')).toContain('- 年主星：月亮（巨蟹 27°59′ · 第 10 宫）');
		expect(rows(part(t, '各星所主与判读'))).toHaveLength(11);
		expect(rows(part(t, '年主计分'))[1]).toContain('| 月亮 | 28 |');
		expect(build('mundane').sections.length).toBeGreaterThan(build('mundane', 'curated').sections.length + 10);
	});
	test('巴比伦:三法、七曜、见伏留合都在精选', ()=>{
		const t = md('babylon', 'curated');
		expect(part(t, '「位」三法')).toContain('- 近生分至月三分主：木星 · 大吉（白羊、狮子、射手）');
		expect(rows(part(t, '七曜所在'))).toHaveLength(8);
		expect(rows(part(t, '出生前后的见伏留合'))).toHaveLength(6);
	});
});

describe('择日十门', ()=>{
	const start = (t)=>rows(t)[1].split(' | ')[1];
	test.each([['tianxing', 11, '入选时刻'], ['qimenzeri', 64, '入选时刻'], ['huanglizeri', 90, '入选日子'], ['bazizeri', 24, '入选时刻'], ['taiyizeri', 30, '入选时刻'], ['ziweizeri', 30, '入选时刻'], ['liurengzeri', 36, '入选时刻'], ['sanshizeri', 36, '入选时刻'], ['qizhengzeri', 1, '入选时刻'], ['indiazeri', 9, '入选时刻']])('%s:条件在前、入选的每一段一行不少(%i 段),两档都全', (f, n, title)=>{
		['curated', 'full'].forEach((level)=>{
			const t = md(f, level);
			expect(t.match(/^## .+$/gm).slice(0, 2)).toEqual(['## 择日条件', `## ${title}`]);
			const got = rows(part(t, title)).filter((l)=>!/^\| 次 /.test(l));
			expect(got).toHaveLength(n);
			expect(got.map((l)=>l.replace(/^\| (\d+) .*/, '$1'))).toEqual(got.map((_, i)=>`${i + 1}`));
		});
	});
	test('纸面上条件排在盘图旁边、入选时刻先占位,文字版条件在前;各只出现一次', ()=>{
		const d = build('liurengzeri');
		expect(ids(d, 'text').slice(0, 3)).toEqual(['zeri_tiaojian', 'zeri_ruxuan', 'zeri_pan']);
		expect(ids(d, 'paper').slice(0, 3)).toEqual(['zeri_ruxuan', 'zeri_tiaojian', 'zeri_pan']);
		expect(ids(build('bazizeri'), 'paper').slice(0, 2)).toEqual(['zeri_tiaojian', 'zeri_ruxuan']);
		expect(build('tianxing').sections.filter((s)=>s.lead).map((s)=>s.id)).toEqual(['zeri_tiaojian', 'zeri_ruxuan', 'zeri_tiaojian', 'zeri_pan']);
	});
	test('八字:四柱分列;每段都一样的实际值写进条件表', ()=>{
		const t = md('bazizeri', 'full');
		expect(rows(part(t, '择日条件'))[1]).toBe('| 1 | 非 | 支间关系 | 年柱月柱支相冲 | ✓ 午 · 丑 |');
		expect(rows(part(t, '逐条核对'))[0]).toBe('| 次 | 开始 | 2 非 年柱日柱支相冲 | 3 非 年柱时柱支相冲 | 4 非 月柱日柱支相冲 | 5 非 月柱时柱支相冲 | 6 非 日柱时柱支相冲 |');
		expect(rows(part(t, '逐条核对'))[1]).toBe('| 1 | 2027-01-05 22:21 | ✓ 午 · 申 | ✓ 午 · 亥 | ✓ 丑 · 申 | ✓ 丑 · 亥 | ✓ 申 · 亥 |');
		expect(rows(part(t, '入选时刻'))[0]).toContain('| 日柱 | 时柱 |');
		expect(rows(part(t, '入选时刻'))[1]).toBe('| 1 | 2027-01-05 22:21:30 | 23:11:33 | 0:50 | 甲申 | 乙亥 |');
		expect(t).not.toContain('## 此刻');
	});
	test('天星:取反写在表头,读数是话不是引擎的键', ()=>{
		const t = part(md('tianxing', 'full'), '入选时刻');
		expect(rows(t)[0]).toContain('非 月亮空亡（经典·1647）');
		expect(rows(t)[1]).toContain('✓ 月亮在巨蟹座 11°30′18″；一天走 15°17′56″');
		const en = part(md('tianxing', 'full', 'en'), 'Times Found');
		expect(rows(en)[0]).toContain('Not Moon void of course (classic, 1647)');
		expect(rows(en)[1]).toContain('✓ The Moon 11°30′18″ Cancer; 15°17′56″ a day');
		expect(md('tianxing', 'full')).toMatch(/^- 搜索范围：2026-12-25 00:00 → 2027-01-23 23:59 \(UTC\+8\)$/m);
	});
	test('奇门:只写出现的那一格,在哪一宫', ()=>{
		const t = part(md('qimenzeri', 'full'), '入选时刻');
		expect(start(t)).toBe('2026-12-26 03:06:23');
		expect(rows(t)[1]).toContain('| 阳遁四局下元 | ✓ 青龙回首 · 坤2宫 |');
		expect(rows(t)[3]).toContain('✓ 飞鸟跌穴 · 巽4宫');
		// 每段一样长:长短写一次,不占一列;跨过半夜的写次日
		expect(t).toContain('- 每段长短：2:00');
		expect(rows(t)[0]).toBe('| 次 | 开始 | 结束 | 局 | 青龙回首 / 飞鸟跌穴 |');
		expect(t).toContain('| 2027-01-17 23:16:15 | 次日 01:16:17 |');
		expect(rows(part(md('qimenzeri', 'full', 'en'), 'Times Found'))[1]).toContain('| Yang Dun 4, Lower Epoch |');
		expect(md('qimenzeri', 'full')).toContain('- 置闰：超神满9天即闰');
	});
	test('印度:五要素各占一列,与盘里的星座同名', ()=>{
		const t = part(md('indiazeri', 'full'), '入选时刻');
		expect(rows(t)[0]).toBe('| 次 | 开始 | 结束 | 长短 | Tithi 月相日 | 星期 | 月宿 | Yoga | 上升 |');
		expect(rows(t)[1]).toBe('| 1 | 2026-12-25 00:00:00 | 2026-12-26 12:12:54 | 1 天 12:13 | 16 · 下弦第 1 日 | 周四 | 参宿 Ardra | 25 Brahma | 处女 |');
		expect(rows(part(md('indiazeri', 'full', 'en'), 'Times Found'))[1]).toContain('| 16 · Krishna 1 | Thu | Ardra | 25 Brahma | Virgo |');
	});
	test('六壬:课体一列英文不重复 Pattern,三传带拼音;紫微:命宫主星已成一列,条件那边只记符合', ()=>{
		expect(rows(part(md('liurengzeri', 'full'), '入选时刻'))[1]).toBe('| 1 | 2026-12-25 13:06:06 | 15:06:09 | 2:00 | 无依课 | 丁卯 → 癸酉 → 丁卯 |');
		expect(rows(part(md('liurengzeri', 'full', 'en'), 'Times Found'))[1]).toBe('| 1 | 2026-12-25 13:06:06 | 15:06:09 | 2:00 | Wu Yi | 丁卯 Ding Mao → 癸酉 Gui You → 丁卯 Ding Mao |');
		const t = md('ziweizeri', 'full');
		expect(rows(part(t, '择日条件'))[1]).toBe('| 1 | 命宫正曜 | 命宫有：紫微 | ✓ |');
		expect(rows(part(t, '入选时刻'))[1]).toBe('| 1 | 2026-12-27 03:00 | 05:00 | 2:00 | 戌 | 紫微、天相 | 木三局 |');
		expect(part(t, '计算口径')).toContain('- 搜索口径：与本盘相同');
		expect(part(md('tianxing', 'full'), '搜索口径')).toContain('- 搜索盘面：回归黄道、整宫制');
	});
	test('太乙:逐条核对只在完整档,条件做列,一段一行', ()=>{
		const t = part(md('taiyizeri', 'full'), '逐条核对');
		expect(rows(t)[0]).toMatch(/^\| 次 \| 开始 \| 1 避格局：掩\/迫 \| 2 非 主算：不和 \| 3 非 客算：不和 \|$/);
		expect(rows(t).filter((l)=>!/^\| 次 /.test(l))).toHaveLength(30);
		expect(md('taiyizeri', 'curated')).not.toContain('## 逐条核对');
	});
	test('老黄历:用事与命中同名的不重复写,地点时区不出', ()=>{
		const t = md('huanglizeri', 'curated');
		expect(rows(part(t, '择日条件'))[1]).toContain('✓ 嫁娶：宜');
		expect(t).toMatch(/^- 搜索范围：2026-12-25 → 2027-12-24$/m);
		expect(md('huanglizeri', 'full', 'en')).not.toContain('Lunar Mansion (星宿)');
	});
	test('还没搜:照实写没有结果,盘照排', ()=>{
		const t = md('qimenzeri-empty', 'curated');
		expect(part(t, '入选时刻')).toContain('- 结果：尚未找局');
		expect(t).toContain('## 用神');
		expect(t).not.toContain('## 逐条核对');
	});
});

describe('天星的读数', ()=>{
	const SKY = (want, got)=>`[起盘信息]
时间：2026-12-25 15:14:06
时区：+08:00

[征象搜索配置]
时间段：2026-12-25 00:00 → 2027-01-23 23:59
搜索地点：118°27′E, 31°38′N

[征象条件]
查找 ${want}

[命中区间]
共 1 个区间：
1. 2026-12-25 00:00:00 ~ 2026-12-25 08:39:34（8小时39分34秒）
   判读：
     · 设定 查找 ${want} → 实际 ${got} ✓
`;
	const cell = (lang, want, got)=>rows(md('tianxing', 'full', lang, SKY(want, got)))[1].split(' | ').slice(2).join(' | ').replace(/ \|$/, '');
	test.each([
		['月亮 入庙', '月 尊贵:ruler/term;速 +13°12′00″/日', '✓ 月亮处于庙、界；顺行；一天走 13°12′00″', '✓ The Moon in domicile, bounds; Direct; 13°12′00″ a day', '月はドミサイル・バウンドにある'],
		['月亮 在 太阳 的 90° 相位(入相位·orb 3°)', '月—日 角距 88°12′03″(距 90° 差 1°47′57″)·入相位', '月亮与太阳相距 88°12′03″；离 90° 差 1°47′57″；', 'The Moon and the Sun are 88°12′03″ apart; 1°47′57″ from an exact 90°; Applying', '月'],
	])('%s:中文是话,英文日文照各自的说法;界面用哪种语言都一样', (want, got, hans, en, ja)=>{
		const seen = [false, true].map((on)=>{
			const ui = jest.spyOn(uiEnglish, 'isUiPhraseMode').mockReturnValue(on);
			const r = ['hans', 'en', 'ja'].map((l)=>cell(l, want, got));
			ui.mockRestore();
			return r;
		});
		expect(seen[1]).toEqual(seen[0]);
		expect(seen[0][0]).toContain(hans);
		expect(seen[0][1]).toContain(en);
		expect(seen[0][2]).toContain(ja);
	});
});

describe('择日的条件树与清单', ()=>{
	// 1 或 非(2.1 异或 非 2.2):第二条的读数每段不同;到了上限;第三段没有判读
	const SRC = `[择时搜索配置]
时间范围:2027-02-19 00:00 ~ 2027-02-20 23:59
地点:(未名) 时区 +08:00

[择时条件]
命宫地支·命宫:子
或 非·分组:
  格局命中(53 格)·格局:紫府同宫
  异或 非·命宫地支·命宫:丑/寅

[命中时段]
1. 2027-02-19 00:00:00 ~ 2027-02-19 01:00:00(1小时) 命宫寅·天同天梁·金四局
   判读：
     或(任一满足) ✓
       · 设定 命宫地支·命宫:子 → 实际 命宫在寅(命宫) ✗
       非·异或(奇数满足) ✓
         · 设定 格局命中(53 格)·格局:紫府同宫 → 实际 格局:机月同梁 ✗
         · 设定 非·命宫地支·命宫:丑/寅 → 实际 命宫在寅(命宫) ✗
2. 2027-02-19 01:00:00 ~ 2027-02-21 01:00:12(2天12秒) 命宫丑·武曲贪狼·木三局
   判读：
     或(任一满足) ✓
       · 设定 命宫地支·命宫:子 → 实际 命宫在丑(命宫) ✗
       非·异或(奇数满足) ✓
         · 设定 格局命中(53 格)·格局:紫府同宫 → 实际 格局:杀破狼 ✗
         · 设定 非·命宫地支·命宫:丑/寅 → 实际 命宫在丑(命宫) ✗
3. 2027-02-21 03:00:00 ~ 2027-02-21 05:00:00(2小时) 命宫子·天同太阴·木三局
(扫描达上限截断,清单不完整)
`;
	test('分组编号、取反、结合次序写得明白', ()=>{
		const t = part(md('ziweizeri', 'full', 'hans', SRC), '择日条件');
		expect(rows(t).slice(1)).toEqual(['| 1 | — | 命宫地支 | 命宫：子 |', '| 2 | 或 非 | 分组 | — |', '| 2.1 | — | 格局命中（53 格） | 格局：紫府同宫 |', '| 2.2 | 异或 非 | 命宫地支 | 命宫：丑/寅 |']);
		expect(t).toContain('- 结合次序：1 或 非 (2.1 异或 2.2)');
		const en = part(md('ziweizeri', 'full', 'en', SRC), 'Conditions');
		expect(en).toMatch(/\| 2\.2 \| Xor Not \|/i);
	});
	test('清单不全说明原因;跨日的结束写日期,长短写天与钟点;没有判读的单列', ()=>{
		const t = md('ziweizeri', 'full', 'hans', SRC);
		const hits = part(t, '入选时刻');
		expect(hits).toContain('- 清单：搜索到了上限，清单不完整');
		expect(hits).toContain('| 2 | 2027-02-19 01:00:00 | 2027-02-21 01:00:12 | 2 天 | 丑 | 武曲、贪狼 | 木三局 |');
		const audit = part(t, '逐条核对');
		expect(rows(audit)[0]).toBe('| 次 | 开始 | 1 命宫：子 | 2.1 格局：紫府同宫 | 2.2 非 命宫：丑/寅 |');
		expect(rows(audit)[1]).toBe('| 1 | 2027-02-19 00:00 | ✗ 命宫在寅 | ✗ 格局：机月同梁 | ✗ 命宫在寅 |');
		expect(audit).toContain('- 没有判读的：3');
	});
	test('条件拆成类名与设定;长短整天只写天数', ()=>{
		expect(splitCond('旺衰(星门干宫·旺相休囚死)·星旺衰:旺/相')).toEqual({ school: '', label: '旺衰(星门干宫·旺相休囚死)', want: '星旺衰:旺/相' });
		expect(splitCond('六壬·贵人临支·顺逆·贵人临亥')).toEqual({ school: '六壬', label: '贵人临支·顺逆', want: '贵人临亥' });
		// 条件多:分成几张表,一列不丢;要折行的才定列宽,合起来正好占满
		const wideCols = Array.from({ length: 9 }, (x, i)=>({ head: `条件${i}`, cells: ['主大将对、始击内宫击、客大将内宫击'] }));
		expect(inTables(wideCols, 1).length).toBeGreaterThan(1);
		[1, 2].forEach((g)=>expect([].concat(...inTables(wideCols, g)).map((c)=>c.head)).toEqual(wideCols.map((c)=>c.head)));
		expect(inTables(wideCols.slice(0, 2), 1)).toHaveLength(1);
		expect(shares(wideCols.slice(0, 2), 1)).toBeUndefined();
		expect(Math.round(shares(wideCols.slice(0, 5), 1).reduce((a, x)=>a + x, 0))).toBe(100);
		expect(lengthCell('2天')).toBe('2 天');
		expect(lengthCell('23小时59分45秒')).toBe('1 天');
		expect(lengthCell('8小时39分34秒').v).toBe('8:40');
		expect(lengthCell('12秒').v).toBe('0:00:12');
		expect(lengthCell('不详')).toBe('不详');
		expect(readSearch(readSnapshot('[起盘信息]\n时间：2026-12-25\n'))).toBeNull();
	});
	test('中途停下、没有命中、认不出的快照', ()=>{
		const none = SRC.replace(/\[命中时段\][\s\S]*$/, '[命中时段]\n(择时还没搜完，只扫到 2027-02-19 12:00：到目前为止没有命中)\n');
		expect(part(md('ziweizeri', 'curated', 'hans', none), '入选时刻')).toContain('没有命中');
		expect(build('ziweizeri', 'full', '一段随便的话')).toBeNull();
		expect(build('horary', 'full', '一段随便的话')).toBeNull();
	});
});

// 「实际」一栏的写法改过几回:新写法与旧存档读出来一样
describe('读数新旧写法', ()=>{
	const one = (f, seg, cond, got, lang)=>{
		const src = `${raw(f).split(seg)[0]}${seg}\n时间范围:2026-12-25 00:00 ~ 2027-01-23 23:59\n地点:(未名) 时区 +08:00\n\n[择时条件]\n${cond}\n\n[命中时段]\n1. 2027-01-05 22:21:30 ~ 2027-01-05 23:11:33(50分3秒)\n   判读：\n     · 设定 ${cond} → 实际 ${got} ✓\n`;
		return rows(part(md(f, 'full', lang, src), lang === 'en' ? 'Conditions' : '择日条件'))[1];
	};
	const bazi = (cond, got, lang)=>one('bazizeri', '[择时搜索配置]', cond, got, lang);
	test('八字十神、藏干', ()=>{
		const gods = '十神在柱(干/支本气/藏干)·干十神:伤官';
		expect(bazi(gods, '年伤 月比 日日元 时伤')).toMatch(/✓ 年干 伤官.*月干 比肩.*日干 日主.*时干 伤官/);
		expect(bazi(gods, '年伤官 月比肩 日日元 时伤官')).toBe(bazi(gods, '年伤 月比 日日元 时伤'));
		expect(bazi('十神在柱(干/支本气/藏干)·藏十神:偏印@时', '时柱:偏印、比肩')).toMatch(/✓ 时支藏 偏印 比肩/);
		expect(bazi('藏干存在性·藏丁', '年丁、己 月乙 日乙 时丁、己')).toMatch(/✓ 年支藏 丁 己.*月支藏 乙.*日支藏 乙.*时支藏 丁 己/);
		expect(bazi('藏干存在性·藏丁', '藏干:丁己乙')).toMatch(/✓ 藏干 丁 己 乙/);
		expect(bazi('藏干存在性·藏丁', '年丁、己 月乙 日乙 时丁、己', 'en')).toMatch(/Year Branch Holds.*Ding.*Ji.*Month Branch Holds.*Yi/i);
	});
	test('太乙三元带纪元,旧存档的问号不出', ()=>{
		const ty = (got, lang)=>one('taiyizeri', '[择时搜索配置]', '三元/五子元·三元:下元', got, lang);
		expect(ty('三元:下元(年计第三纪第三元)')).toContain('三元：下元 · 年计第三纪第三元');
		expect(ty('三元:下元(?)')).toMatch(/三元：下元 \|$/);
		expect(ty('三元:下元(年计第三纪第三元)', 'en')).toContain('Year Count: Ji 3, Yuan 3');
	});
	test('奇门一宫几样标记', ()=>{
		const cond = '宫位标记·入墓@巽4宫';
		const qm = (got)=>{
			const src = `${raw('qimenzeri').split('[择日搜索配置]')[0]}[择日搜索配置]\n时间段：2026-12-25 00:00 → 2027-01-23 23:59\n\n[择日条件]\n${cond}\n\n[命中时辰]\n1. 2026-12-26 03:06:23 ~ 2026-12-26 05:06:26(2小时3秒)　阳遁四局下元\n   判读：\n     · 设定 ${cond} → 实际 ${got} ✗\n`;
			return rows(part(md('qimenzeri', 'full', 'hans', src), '择日条件'))[1];
		};
		expect(qm('巽4宫=驿马+门迫')).toMatch(/巽4宫 驿马、门迫/);
		expect(qm('巽4宫=驿马门迫')).toBe(qm('巽4宫=驿马+门迫'));
	});
	test('老黄历:日段带不带星期都认得,表里都写星期;冲煞旧写法两层括号也认得', ()=>{
		const now = raw('huanglizeri').replace(/(\d{4}-\d\d-\d\d)(?= ~ |\()/g, (d)=>`${d} 周X`);
		const t = part(md('huanglizeri', 'full'), '入选日子');
		expect(rows(t)[1]).toMatch(/^\| 1 \| 2027-01-01 \| 2027-01-02 \| 2 天 \| 周五 \| 定日 \|/);
		expect(rows(part(md('huanglizeri', 'full', 'hans', now), '入选日子'))).toEqual(rows(t));
		const chong = (got)=>raw('huanglizeri').replace(/用事裁决\(宜\/忌\/冲突\)·嫁娶:宜/g, '冲生肖·避冲鼠').replace(/实际 .+? ✓/g, `实际 ${got} ✓`);
		expect(md('huanglizeri', 'full', 'hans', chong('冲猪(辛亥) 煞东'))).toBe(md('huanglizeri', 'full', 'hans', chong('冲猪((辛亥)猪) 煞东')));
	});
});
