// 推运、返照、小限一组的导出文档:快照里的位置、相位、日期一条不丢;本命与推运同一颗星在一行;相位入相在前、误差从小到大;英日无漏译;缺段缺项不出错。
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
// 快照文件 → 导出键
const CASES = ['prog', 'prog-c', 'vedicprog', 'vedicprog-c', 'jaynesprog', 'jaynesprog-c', 'solararc', 'solararc-c', 'planetaryarc', 'planetaryarc-c', 'profection', 'profection-c', 'jayprofection', 'jayprofection-c', 'solarreturn', 'solarreturn-c', 'lunarreturn', 'lunarreturn-c', 'givenyear', 'givenyear-c', 'extrareturns', 'extrareturns-w', 'prenatalsyzygy', 'prenatalsyzygy-w', 'lunationphase', 'lunationphase-c'].map((f)=>[f, f.split('-')[0]]);
const build = (f, level = 'full', src = raw(f), now = NOW)=>buildReportDoc(f.split('-')[0], src, { level, now, title: f });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (f, level, src, now)=>renderMarkdown(say(f.split('-')[0], build(f, level, src, now))).replace(/\*\*/g, '');
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const cells = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| (---|:?-)/.test(l)).map((l)=>l.slice(2, -2).split(' | '));
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$)/m);
const own = (doc, k)=>!!doc && doc.key === k && doc.sections.length > 1 && doc.sections[0].from.length > 0;
const SIGN = '牡羊|金牛|双子|巨蟹|狮子|室女|天秤|天蝎|射手|摩羯|宝瓶|双鱼';
const dm = (v)=>{ const n = Math.round(v * 60); return `${Math.floor(n / 60)}°${`${n % 60}`.padStart(2, '0')}′`; };
const minutes = (t)=>{ const m = t.match(/(\d+)°(\d+)′/); return +m[1] * 60 + +m[2]; };

// 快照里能逐条对上的事实:星位、宫头、相位误差、赤纬、返照日期与时刻、周日小限的各年位置
const factsOf = (k, src)=>{
	const out = [];
	let seg = '';
	src.split('\n').forEach((l)=>{
		if(/^\[|^◆/.test(l)){ seg = l; }
		let m = l.match(new RegExp(`(\\d+)[°˚](${SIGN})(\\d+)分`));
		if(m){ out.push(`${m[2]} ${+m[1]}°${m[3].padStart(2, '0')}′`); return; }
		m = l.match(/误差([\d.]+)$/) || l.match(/^\| \S+ \| \d+º \| \S+ \| ([\d.]+) \|/) || l.match(/^\| \S+ \| 反?平行 \| \S+ \| ([\d.]+) \|/);
		if(m){ out.push(dm(+m[1])); return; }
		if(/赤纬/.test(seg) && (m = l.match(/^\| \S+ \| (-?)([\d.]+)[°˚] \|/))){ out.push(`${dm(+m[2])}${m[1] ? 'S' : 'N'}`); return; }
		if(/返照.*第1回/.test(l)){ (l.match(/\d{4}-\d\d-\d\d/g) || []).forEach((d)=>out.push(d)); (l.match(/ \d\d:\d\d(?=:\d\d)/g) || []).forEach((t)=>out.push(t.trim())); return; }
		if(/^\| /.test(l) || (k === 'jayprofection' && /^小限上升/.test(l))){ const re = new RegExp(`(${SIGN}) (?:\\| )?([\\d.]+)[°˚]`, 'g'); let q; while((q = re.exec(l))){ out.push(`${q[1]} ${dm(+q[2])}`); } }
	});
	return out;
};

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(CASES)('%s', (f, k)=>{
	test('两档都由专门版式排出,题头一次,没有残缺值,也没有快照里的缩写', ()=>{
		['curated', 'full'].forEach((level)=>{
			expect(own(build(f, level), k)).toBe(true);
			const t = md(f, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|\u200b|\u00a0/);
			expect(t).not.toMatch(/˚|位于|\d+(?:th|nd|st|rd); |\dR\)|º/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- 出生：19(90-05-18 10:00|76-08-08 22:15) \(UTC[+−]\d\)$/m);
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('快照里的星位、宫头、误差、赤纬、日期,完整档一条不缺', ()=>{
		const t = md(f, 'full');
		const facts = factsOf(k, raw(f));
		if(k !== 'lunationphase'){ expect(facts.length).toBeGreaterThan(15); }
		expect(facts.filter((x)=>!t.includes(x))).toEqual([]);
	});
	test('每节都登记了出自哪一段;表格每行列数一致;节不重名;完整包含精选', ()=>{
		const full = build(f, 'full');
		full.sections.forEach((s)=>{
			expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
		});
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(build(f, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x))).toEqual([]);
	});
	test('相位表:入相在前,同一相态里误差从小到大', ()=>{
		const t = md(f, 'curated');
		const RANK = { 正相: 0, 入相: 1, '—': 2, 离相: 3 };
		t.split(/^(?=## )/m).forEach((s)=>{
			const [head, ...body] = cells(s);
			if(!head || !head.includes('误差') || !head.includes('入离')){ return; }
			const at = head.indexOf('误差'); const ph = head.indexOf('入离');
			body.forEach((r, i)=>{
				if(!i){ return; }
				const a = body[i - 1];
				const rank = [RANK[a[ph]], RANK[r[ph]]];
				expect(rank[0] <= rank[1]).toBe(true);
				if(rank[0] === rank[1]){ expect(minutes(a[at]) <= minutes(r[at])).toBe(true); }
			});
		});
	});
	test('英文没有漏译,日文不残留简体字', ()=>{
		const left = [];
		const see = (o)=>{ const s = typeof o === 'string' ? o : (o && o.t) || ''; if(/[\u3400-\u9fff]/.test(s)){ left.push(s); } };
		['full', 'curated'].forEach((level)=>{
			const d = say(k, build(f, level), 'en');
			see(d.title);
			d.head.forEach((h)=>{ see(h.k); see(h.v); });
			d.sections.forEach((s)=>{ see(s.title); s.blocks.forEach((b)=>{ see(b.legend); see(b.text); (b.headers || []).forEach(see); (b.groups || []).forEach((g)=>see(g && (g.t || g.title || g.text))); (b.rows || []).forEach((r)=>Array.isArray(r) && r.forEach(see)); (b.items || []).forEach((i)=>{ if(i && i.k !== undefined){ see(i.k); see(i.v); }else{ see(i); } }); }); });
		});
		expect(left).toEqual([]);
		expect(renderMarkdown(say(k, build(f), 'ja')).split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧转换岁运]/.test(l))).toEqual([]);
	});
	test('缺任何一段、某段只剩标题、键值为空、没有出生时刻,都不出错', ()=>{
		const segs = cut(raw(f));
		const tries = [];
		segs.forEach((s, i)=>{ tries.push(segs.filter((_, j)=>j !== i), segs.map((x, j)=>(j === i ? `${x.split('\n')[0]}\n\n` : x)), segs.map((x, j)=>(j === i ? x.replace(/^([^：\n]{1,10})：.*$/gm, '$1：') : x))); });
		tries.push([raw(f).replace(/(出生时间：\d{4}-\d{2}-\d{2}) .*$/m, '$1')], [raw(f).replace(/^出生时间：.*$/m, '出生时间：')]);
		tries.forEach((l)=>['curated', 'full'].forEach((level)=>{
			const d = build(f, level, l.join(''));
			expect(renderMarkdown(say(k, d))).not.toMatch(/undefined|NaN|\[object|Invalid/);
		}));
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('推运类:本命与推运同一颗星在一行,移动与换座换宫', ()=>{
	const row = (f, title, star)=>cells(part(md(f, 'curated'), title)).find((r)=>r[0] === star);
	test('二次推运', ()=>{
		expect(row('prog', '本命与二次推运', '太阳')).toEqual(['太阳', '金牛 26°53′', '10', '1', '—', '巨蟹 1°57′', '11', '+35°04′', '0.954°', '换座、换宫']);
		expect(row('prog', '本命与二次推运', '木星').slice(-1)).toEqual(['—']);
		const now = part(md('prog', 'curated'), '所选时刻的二次推运');
		expect(now).toMatch(/月相：新月 12°28′/);
		expect(now).toMatch(/\| 月亮 \| 巨蟹 14°25′ \| 12 \| 狮子 · 2028-01 \| 1 · 2028-05 \|/);
	});
	test('恒星推运:本命与推运都写成恒星黄道,岁差写明', ()=>{
		expect(row('vedicprog', '本命与恒星推运', '太阳').slice(0, 6)).toEqual(['太阳', '金牛 3°09′', '10', '2', '—', '双子 8°13′']);
		expect(part(md('vedicprog', 'curated'), '计算口径')).toMatch(/岁差：23°44′/);
		expect(part(md('vedicprog', 'full'), '本命各点（回归黄道）')).toMatch(/太阳 \| 金牛 26°53′/);
	});
	test('赤纬推运:出界星、平行与反平行、三种推运并列', ()=>{
		const t = md('jaynesprog', 'curated');
		expect(part(t, '所选时刻的赤纬推运')).toMatch(/二次推运出界：月亮 24°42′N、天王星 23°32′S/);
		expect(cells(part(t, '本命与推运的赤纬'))[0].slice(-5)).toEqual(['本命赤纬', '二次推运赤纬', '移动', '三次推运赤纬', '小推运赤纬']);
		expect(cells(part(t, '二次推运与本命的平行、反平行')).slice(1).every((r)=>/^反?平行$/.test(r[1]))).toBe(true);
	});
	test('太阳弧与行星弧:弧长、弧源、正相年月', ()=>{
		expect(part(md('solararc', 'curated'), '所选时刻的太阳弧')).toMatch(/太阳弧：35°04′/);
		const arc = part(md('planetaryarc', 'curated'), '所选时刻的行星弧');
		expect(arc).toMatch(/弧源：月亮/);
		expect(arc).toMatch(/弧长：134°24′/);
		// 快照不写推到哪一天:由弧长反推到日,不拿导出时刻(2026-12-24)冒充
		expect(arc).toMatch(/时刻：2026-12-26\n/);
		expect(part(md('planetaryarc', 'full'), '计算口径')).toMatch(/推运时刻：由弧长反推/);
		const lost = md('planetaryarc', 'full', raw('planetaryarc').replace(/1990-05-18/g, '1987-05-18'));
		expect(part(lost, '弧长')).toMatch(/弧长：134°24′/);
		expect(lost).not.toMatch(/的行星弧$|时刻：2026|年龄：|由弧长反推/m);
		// 弧长离倍半刑不远,各点都与自己的本命位成同一相位:并成一句,不逐条列
		expect(part(md('planetaryarc', 'full'), '计算口径')).toMatch(/与自己的本命位：倍半刑 · 0°36′ · 各点相同/);
		expect(cells(part(md('solararc', 'curated'), '太阳弧与本命的相位'))).toContainEqual(['火星', '刑', '土星', '0°07′', '离相', '2026-11']);
	});
});

test('关掉宫位或宫主标记:对照表少那两列,其余照出', ()=>{
	['prog', 'jaynesprog', 'solararc', 'planetaryarc', 'profection', 'solarreturn', 'lunarreturn', 'givenyear'].forEach((k)=>{
		const heads = (extra)=>{ const doc = buildReportDoc(k, raw(k), { level: 'full', now: NOW, title: k, extra }); return doc.sections.find((s)=>s.id === 'duizhao').blocks.filter((b)=>b.type === 'table' && b.on !== 'paper')[0].headers.map((h)=>(typeof h === 'string' ? h : h.v || h.t)); };
		const all = heads({ showHouse: 1, showRuler: 1 });
		const none = heads({ showHouse: 0, showRuler: 0 });
		expect(`${k} ${all.some((h)=>/主宰宫$/.test(h))}`).toBe(`${k} true`);
		expect(`${k} ${none.filter((h)=>/主宰宫$|^本命宫$/.test(h)).join()}`).toBe(`${k} `);
		expect(none.length).toBeLessThan(all.length);
	});
	expect(spy).not.toHaveBeenCalled();
});
test('二次推运的上升、中天约一日行一度:入相的给到日,行星给到月', ()=>{
	const rows = cells(part(md('prog', 'curated'), '二次推运与本命的相位'));
	expect(rows).toContainEqual(['中天', '拱', '水星', '0°25′', '入相', '2026-12-25']);
	expect(rows).toContainEqual(['月亮', '刑', '金星', '1°21′', '入相', '2027-01']);
});
test('英文版面:全表同是离相时并进日期表头,文字档仍逐行写', ()=>{
	const doc = say('planetaryarc', build('planetaryarc', 'curated'), 'en');
	const [paper, text] = ['paper', 'text'].map((on)=>doc.sections.find((s)=>s.title === 'Planetary Arc Aspects to Natal').blocks.find((b)=>b.on === on).headers.map((h)=>h.t || h));
	expect(paper).toEqual(['Directed', 'Aspect', 'Natal', 'Orb', 'Exact (Separating)']);
	expect(text).toEqual(['Directed', 'Aspect', 'Natal', 'Orb', 'Phase', 'Exact']);
});

describe('小限:当年主星、它的本命状况、逐年与逐月', ()=>{
	test('年小限', ()=>{
		const t = md('profection', 'curated');
		const now = part(t, '所选时刻的小限');
		expect(now).toMatch(/年主星：太阳/);
		expect(now).toMatch(/主星本命：金牛 26°53′ · 第 10 宫/);
		expect(now).toMatch(/\| 本年 \| 36 \| 狮子 \| 1 \| 太阳 \| 10 \| 2026-05-18 \|/);
		const years = cells(part(t, '小限逐年'));
		expect(years).toHaveLength(13);
		expect(years[1]).toContain('36 · 2026');
		const months = cells(part(t, '本年各月小限')).slice(1);
		expect(months).toHaveLength(12);
		expect(months[7]).toEqual(['2026-12-17', '双鱼', '8', '木星', '12']);
	});
	test('当前年与当前月加粗', ()=>{
		const t = renderMarkdown(say('profection', build('profection', 'curated')));
		expect(t).toMatch(/\*\*36 · 2026\*\*/);
		expect(t).toMatch(/\| \*\*2026-12-17\*\* \|/);
	});
	test('周日小限:一岁一行,从当年起;落宫与上升主星', ()=>{
		const t = md('jayprofection', 'full');
		expect(part(t, '所选时刻的周日小限')).toMatch(/小限上升：狮子 19°15′ · 第 1 宫/);
		const years = cells(part(t, '逐年小限')).slice(1);
		expect(years).toHaveLength(12);
		expect(years.map((r)=>+r[0])).toEqual([36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47]);
		expect(cells(part(md('jayprofection', 'curated'), '逐年小限')).slice(1)).toHaveLength(4);
	});
});

describe('返照:返照时刻、四轴落本命宫、两盘并列', ()=>{
	test('太阳返照的时刻由太阳回到本命黄经反推,不是所选时刻', ()=>{
		const now = part(md('solarreturn', 'curated'), '本次返照');
		expect(now).toMatch(/返照时刻：2026-05-18 03:02/);
		expect(now).toMatch(/下次返照：2027-05-18 08:39/);
		expect(now).toMatch(/上升：牡羊 13°47′\n- 上升主星：火星 · 第 1 宫\n- 主星落本命：第 10 宫/);
		// 象限宫制里四轴就是四个宫头,只在十二宫那张表里写一次
		expect(cells(part(md('solarreturn', 'curated'), '返照盘十二宫'))[1].slice(0, 2)).toEqual(['1', '牡羊 13°47′']);
	});
	test('月亮返照取所选时刻之前最近一次', ()=>{
		expect(part(md('lunarreturn', 'curated'), '本次返照')).toMatch(/返照时刻：2026-05-11 01:46[\s\S]*下次返照：2026-06-07 08:49/);
	});
	test('同一条相位不重复', ()=>{
		['solarreturn', 'lunarreturn', 'givenyear'].forEach((f)=>{
			const seen = md(f, 'full').split(/^(?=## )/m).map(cells).filter((l)=>l[0] && l[0].includes('误差')).reduce((a, l)=>a.concat(l.slice(1).map((r)=>r.slice(0, 3).join())), []);
			expect(seen.length).toBeGreaterThan(20);
			expect(seen.filter((x, i)=>seen.indexOf(x) !== i)).toEqual([]);
		});
	});
	test('多重回归:将来的由近到远,过去的由近到远,逆行三过标明', ()=>{
		const t = md('extrareturns', 'full');
		const days = (title)=>cells(part(t, title)).slice(1).map((r)=>r[0]);
		const next = days('此后的返照'); const past = days('已过的返照');
		expect(next[0] > '2026-12-24' && past[0] <= '2026-12-24').toBe(true);
		expect(next).toEqual(next.slice().sort());
		expect(past).toEqual(past.slice().sort().reverse());
		expect(part(t, '已过的返照')).toMatch(/\| 2006-01-28 \| — \| 土星 \| 1 \| 第 2 过 · 逆行 \|/);
	});
	test('多重回归加选月亮:一周以天计,各写各的单位,下一次照样排在最前', ()=>{
		const src = raw('extrareturns').replace('[多重回归]\n', '[多重回归]\n月亮返照（≈27.3 天）：第1回 2026-12-20，第2回 2027-01-16；时刻：第1回 03:10:00，第2回 11:20:00；本命黄经 330.1°\n');
		const t = md('extrareturns', 'full', src);
		expect(part(t, '各星的上次与下次')).toMatch(/\| 周期 \|[\s\S]*月亮 \|[^\n]*\| 27\.3 天 \|[\s\S]*土星 \|[^\n]*\| 29\.5 年 \|/);
		expect(cells(part(t, '此后的返照'))[1].join()).toMatch(/^2027-01-16,11:20,月亮,2/);
		const en = renderMarkdown(say('extrareturns', build('extrareturns', 'full', src), 'en'));
		expect(en).toMatch(/\| (Cycle|Period) \|[\s\S]*\| 27\.3 days \|[\s\S]*\| 29\.5 years \|/);
		expect(en).not.toMatch(/[一-龥]/);
	});
});

describe('月相推运与产前朔望', ()=>{
	test('此刻所在的一相、起止与下一相;全程八相按轮列出', ()=>{
		const t = md('lunationphase', 'full');
		expect(part(t, '此刻')).toMatch(/推运月相：新月[\s\S]*本相起：2026-01-30[\s\S]*下一相：娥眉月 · 2029-06-11/);
		const ages = raw('lunationphase').split('\n').map((l)=>l.match(/^\| ([\d.]+) 岁/)).filter(Boolean).map((m)=>m[1]);
		expect(ages.length).toBeGreaterThan(20);
		expect(ages.filter((a)=>!t.includes(a))).toEqual([]);
	});
	test('精选只留此刻前后几相', ()=>{
		expect(cells(part(md('lunationphase', 'curated'), '一生各相')).length).toBeLessThan(cells(part(md('lunationphase', 'full'), '各相历时') || part(md('lunationphase', 'full'), '一生各相')).length);
	});
	test('产前朔望:取度、座主、整宫', ()=>{
		const now = part(md('prenatalsyzygy-w', 'curated'), '出生前最近一次朔望');
		expect(now).toMatch(/类型：望 · 日月冲/);
		expect(now).toMatch(/取度：天蝎 18°55′/);
		expect(now).toMatch(/座主位置：双鱼 14°06′/);
		expect(now).toMatch(/同度 3° 内：暗月 1°56′/);
	});
});

test('认不出的内容返回空,不抛', ()=>{
	['prog', 'solararc', 'profection', 'solarreturn', 'extrareturns', 'prenatalsyzygy', 'lunationphase', 'jaynesprog', 'jayprofection'].forEach((k)=>['', '一句不相干的话'].forEach((s)=>expect(()=>buildReportDoc(k, s, { level: 'full', now: NOW, title: k })).not.toThrow()));
	expect(spy).not.toHaveBeenCalled();
});
