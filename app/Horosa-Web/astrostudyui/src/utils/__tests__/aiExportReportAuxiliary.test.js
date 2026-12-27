// 辅盘与合盘的导出文档:量化盘、占星地图、黄道制、六张派生盘、合盘七种盘型。原料一条不少,算出来的数对得上,英日无漏译,缺段缺项不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';
import { divide } from '../aiExport/report/profiles/auxCharts';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const RELATIVE = ['comp', 'synastry', 'composite', 'timespace', 'marks', 'score', 'ashtakoota'].map((x)=>`relative-${x}`);
const FILES = RELATIVE.concat(['germany', 'locastro', 'locastro-layers', 'zodiacsystems', 'hellenastro', 'dwadasamsa', 'harmonic', 'draconic', 'transformchart', 'relocation']);
const keyOf = (f)=>f.split('-')[0];
const build = (f, level = 'full', src = raw(f))=>buildReportDoc(keyOf(f), src, { level, now: NOW, title: f });
const same = (s)=>s;
const say = (f, doc, lang = 'hans')=>{ const k = keyOf(f); return localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same }); };
const md = (f, level, src, lang)=>renderMarkdown(say(f, build(f, level, src), lang)).replace(/\*\*/g, '');
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const cells = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| -/.test(l)).map((l)=>l.split('|').slice(1, -1).map((x)=>x.trim())).filter((r, i, a)=>i && r.join() !== a[0].join());
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$)/m);

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(FILES)('%s', (f)=>{
	test('两档都由专门版式排出,没有残缺值与内部写法,完整档包含精选档的每一节', ()=>{
		const full = build(f, 'full');
		const curated = build(f, 'curated');
		[full, curated].forEach((d)=>{
			const t = renderMarkdown(say(f, d));
			expect(t).not.toMatch(/undefined|NaN|\[object|null|[短题表线角座]·|\(\d+th;|˚|A对B|B对A/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			d.sections.forEach((s)=>{
				expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
				s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
			});
		});
		const ids = full.sections.map((s)=>s.id);
		expect(ids.some((x)=>/^g\d+$/.test(x))).toBe(false);   // g0、g1……是认不出时退回的通用版式
		expect(new Set(ids).size).toBe(ids.length);
		expect(curated.sections.map((s)=>s.id).filter((x)=>!ids.includes(x))).toEqual([]);
		expect(spy).not.toHaveBeenCalled();
	});
	test('英文不留汉字,日文不残留简体字', ()=>{
		// 两人的名字是用户自己写的,照登
		expect(md(f, 'full', undefined, 'en').replace(/测试[甲乙]/g, '').split('\n').filter((l)=>/[\u3400-\u9fff]/.test(l))).toEqual([]);
		expect(md(f, 'full', undefined, 'ja').replace(/测试/g, '').split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧]/.test(l))).toEqual([]);
	});
	test('只排在纸面上的总表,每一格在文字里都另有一处', ()=>{
		const flat = (c)=>(Array.isArray(c) ? c.map(flat).filter(Boolean).join('|') : c === null || c === undefined ? '' : c.k === 'zod' ? `${c.s} ${c.d} ${c.m}` : c.k === 'list' ? c.v.map(flat).join('|') : c.v !== undefined ? flat(c.v) : `${c}`);
		const { sections, head } = build(f, 'full');
		const said = head.map((x)=>`${flat(x.k)}¦${flat(x.v)}`);
		sections.filter((x)=>x.on !== 'paper').forEach((x)=>x.blocks.filter((b)=>b.on !== 'paper').forEach((b)=>{
			(b.rows || []).forEach((r)=>said.push(r.map(flat).join('¦')));
			(b.items || []).forEach((it)=>said.push(`${flat(it.k)}¦${flat(it.v)}`));
		}));
		const miss = [];
		sections.filter((x)=>x.on === 'paper').forEach((x)=>x.blocks.filter((b)=>b.rows).forEach((b)=>b.rows.forEach((r)=>r.slice(1).forEach((c, i)=>{
			const star = b.variant === 'dossier' ? flat(b.headers[i + 1]) : flat(r[0]);
			const near = said.filter((l)=>l.includes(star)).join('\n');
			flat(c).split(/[|、]/).map((v)=>v.replace(/（.*?）/g, '')).filter((v)=>v && v !== '—' && !near.includes(v)).forEach((v)=>miss.push(`${x.id} ${star} ${v}`));
		}))));
		expect(miss).toEqual([]);
	});
	test('抽掉任何一段、各项空着、没有快照都不出错', ()=>{
		const secs = cut(raw(f));
		secs.forEach((s, i)=>{ const src = secs.filter((x, n)=>n !== i).join(''); expect(()=>build(f, 'full', src) && md(f, 'full', src)).not.toThrow(); });
		[
			(s)=>s.replace(/^(\S{2,6})：.+$/gm, '$1：'),
			(s)=>s.replace(/^\| (?!-|星曜|点|因子|星体|主体|宫位|星).+\|$/gm, ''),
		].forEach((g)=>expect(md(f, 'full', g(raw(f)))).not.toMatch(/undefined|NaN|\[object/));
		['', '说明：没有盘。'].forEach((s)=>expect(()=>build(f, 'full', s)).not.toThrow());
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('合盘', ()=>{
	test('比较盘:互相位方阵横甲竖乙,落入对方第几宫与影响盘的落宫一致', ()=>{
		const t = md('relative-comp', 'full');
		const at = (f)=>{ const d = say(f, build(f, 'full')); return cells(part(renderMarkdown(d), d.sections.find((s)=>s.id === 'xingwei').title)); };
		const comp = at('relative-comp');
		const infl = at('relative-synastry');
		const of = (l, n)=>l.find((r)=>r[0] === n);
		expect(comp.length).toBeGreaterThanOrEqual(15);
		['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '北交'].forEach((n)=>{ expect([n, of(comp, n)[3], of(comp, n)[7]]).toEqual([n, of(infl, n)[3], of(infl, n)[7]]); });
		expect(t).toContain('| 金星 | 刑 | 中天 | 0°17′ |');
		expect(t).toContain('| 月亮 | 六合 | 金星 | 0°17′ |');
	});
	test('组合盘是两盘的中点,没有运动:不写逆行与入离相;影响盘的星各自出自本人的盘,照写', ()=>{
		['curated', 'full'].forEach((level)=>{
			const t = md('relative-composite', level);
			expect(t).not.toMatch(/\| (?:入相|离相|正合) \|/);
			expect(part(t, '行星')).not.toContain('逆行');
			expect(part(t, '相位')).toMatch(/\| (?:合相|六合|刑|拱|冲) \|/);   // 相位本身照列
		});
		expect(md('relative-synastry', 'full')).toMatch(/\| (?:入相|离相|正合) \|/);
	});
	test('组合盘的希腊点按本盘宫头重判落宫', ()=>{
		// 精神点在天蝎 15°34′,第三宫内;快照沿用的是甲方盘的第四宫
		const r = cells(part(md('relative-composite', 'full'), '希腊点')).find((x)=>x[0] === '精神点');
		expect(r[1]).toBe('天蝎 15°34′');
		expect(r[2]).toBe('3');
	});
	test('评分写满分,八重合逐项相加等于合计', ()=>{
		expect(md('relative-score', 'full')).toMatch(/^- 得分：52\.3\s\/\s100$/m);
		const rows = cells(part(md('relative-ashtakoota', 'full'), '八项得分'));
		const total = rows.pop();
		expect(rows).toHaveLength(8);
		[3, 4, 5].forEach((i)=>expect(rows.reduce((a, r)=>a + Number(r[i]), 0)).toBeCloseTo(Number(total[i]), 5));
	});
	test('八重合有 Dosha 时列出化解条件,日文写片假名', ()=>{
		const src = raw('relative-ashtakoota').replace(/^Dosha[:：].+$/m, '有 Nadi Dosha(脉)(该项 0 分)；满足化解条件：两人月亮同座不同宿\n有 Bhakoot Dosha(星座距)(该项 0 分)；没有满足本页列出的化解条件');
		expect(part(md('relative-ashtakoota', 'full', src), 'Dosha')).toContain('| Nadi Dosha | 两人月亮同座不同宿 |\n| Bhakoot Dosha | 不满足 |');
		expect(part(md('relative-ashtakoota', 'full', src, 'ja'), 'ドーシャ')).toContain('| ナーディ・ドーシャ | 月が同サイン・別ナクシャトラ |\n| バクート・ドーシャ | 該当なし |');
	});
	test('盘型认不出就退回通用版式', ()=>{
		const src = raw('relative-score').replace(/关系量化|顺畅连接|张力连接/g, (m)=>`新${m}`);
		expect(()=>md('relative-score', 'full', src)).not.toThrow();
	});
});

describe('派生盘', ()=>{
	test('十二分、十三分的折算:每座里从本座起数,度数放大', ()=>{
		expect(divide(0, 12)).toBe(0);
		expect(divide(32.5, 12)).toBeCloseTo(60, 6);          // 金牛二度半 → 双子零度
		expect(divide(59.999, 12)).toBeCloseTo(29.988, 3);    // 末份回到起数的前一座
		expect(divide(30 + 30 / 13, 13)).toBeCloseTo(60, 6);
	});
	test('快照不写本命黄经的两张盘,本命位置换算得回来', ()=>{
		['hellenastro', 'dwadasamsa'].forEach((f)=>{
			const r = cells(part(md(f, 'full'), '本命与本盘位置'));
			const of = (n)=>r.find((x)=>x[0] === n)[1];
			expect([of('太阳'), of('月亮'), of('火星'), of('上升'), of('中天')]).toEqual(['金牛 26°53′', '双鱼 0°03′', '双鱼 20°15′', '狮子 4°02′', '牡羊 25°50′']);
		});
	});
	test('整宫盘不把宫头零度写成上升度数', ()=>{
		const t = md('dwadasamsa', 'full');
		expect(t).toContain('- 上升：室女\n');
		expect(t).not.toMatch(/- 上升：\S+ 0°00′/);
	});
	test('重置盘:四轴写移动,行星写离哪条轴多远', ()=>{
		const t = md('relocation', 'curated');
		expect(part(t, '落宫与近轴')).toContain('| 土星 | 摩羯 25°11′ | 1 | 上升 | 1°31′ | 逆行 |');
		expect(cells(part(t, '四轴'))).toHaveLength(4);
	});
});

describe('嵌在各门里的整张星盘', ()=>{
	const moves = (src, lang)=>part(md('relocation', 'curated', src, lang), { hans: '传光、同纬与映点', en: 'Translation, Parallels and Antiscia', ja: '光の転移・パラレル・アンティシア' }[lang || 'hans']);
	test('收光、挫败一类写在传光后面,空亡、阻止、收回、交点弯曲有就写', ()=>{
		expect(moves()).toContain('- 聚光：金星、火星 → 土星\n- 挫败：金星未及土星，土星先与火星成相\n');
		expect(moves()).not.toMatch(/空亡|阻止|收回|交点弯曲/);
		const src = raw('relocation').replace(/^挫败：.+$/m, '交点弯曲：土 交点弯曲（南弯）\n空亡：月 空亡（本座内不再成相）\n阻止：月 阻止 日→火 入相\n收回：水 收回（趋留撤离 木）');
		expect(moves(src)).toContain('- 空亡：月亮 · 本座内不再成相\n- 阻止：月亮 截 太阳 → 火星\n- 收回：水星未及木星而退\n- 交点弯曲：土星 · 南弯\n');
		const en = moves(src, 'en');
		['Void of Course: Moon · no aspect perfects before it leaves the sign', 'Prohibition: Moon comes between Sun and Mars', 'Refranation: Mercury turns back before reaching Jupiter', 'Bending of the Nodes: Saturn · southern bending'].forEach((x)=>expect(en).toContain(`- ${x}\n`));
		expect(moves(undefined, 'ja')).toContain('- フラストレーション：金星が会う前に土星が火星と会う\n');
	});
	test('恒星:不带比尼标记的触发也在,同一颗星碰同一颗恒星只有一行', ()=>{
		['relocation', 'locastro'].forEach((f)=>{
			const r = cells(part(md(f, 'full'), '恒星'));
			const said = raw(f).split('\n恒星触发\n')[1].split('\n')[0].split(/；(?=\S+ 合 )/);
			expect(said).toHaveLength(6);
			said.forEach((x)=>{ const m = x.match(/^(\S+) 合 ([^·]+)·(\d+)˚(..)(\d+)分/); const n = { 海: '海王星' }[m[1]] || m[1]; expect(r.filter((y)=>y[0] === n && y[1] === '合' && y[2].split(' ·')[0] === m[2]).map((y)=>y[3])).toEqual([`${m[4]} ${m[3]}°${m[5].padStart(2, '0')}′`]); });
			expect(new Set(r.map((y)=>`${y[0]}|${y[1]}|${y[2].split(' ·')[0]}`)).size).toBe(r.length);
		});
	});
	test('歧度、燃烧之路与七政以外的焦伤都归到古典格局里', ()=>{
		const t = part(md('transformchart', 'curated'), '古典格局');
		expect(t).toContain('- 歧度：人龙星\n- 燃烧之路：水星、金星、婚神星、灶神星\n- 焦伤（七政以外）：紫气、月亮插值近地点、智神星\n');
	});
	test('星座在同一份里只有一种写法;阿拉伯点的「核心」是类别,不是日核', ()=>{
		['transformchart', 'relocation', 'relative-composite'].forEach((f)=>expect(md(f, 'full')).not.toMatch(/(白羊|处女|水瓶|人马)(?!座|点)/));
		const en = part(md('locastro', 'full', undefined, 'en'), 'Arabic Parts (Extensions)');
		expect(en).toMatch(/\| Core \|/);
		expect(en).not.toMatch(/cazimi/i);
	});
	test('重置盘带着各事主星与气质分布', ()=>{
		const t = md('relocation', 'full');
		expect(cells(part(t, '各事主星'))).toHaveLength(9);
		expect(part(t, '气质与分布')).toContain('- 元素：火象 1、土象 3、风象 0、水象 3');
	});
	test('日文的恒星名不留汉名', ()=>{
		const r = cells(part(md('relocation', 'full', undefined, 'ja'), '恒星'));
		expect(r.length).toBeGreaterThan(25);
		expect(r.filter((y)=>/[\u3400-\u9fff]/.test(y[2]))).toEqual([]);
	});
});

describe('量化盘', ()=>{
	const t = md('germany', 'full');
	test('四种写法的和差式并成一张行星图,两边的和确实相等', ()=>{
		const at = {};
		cells(part(t, '九十度盘')).forEach((r)=>{ at[r[0]] = parseFloat(r[1]); });
		const rows = cells(part(t, '行星图'));
		expect(rows).toHaveLength(11);
		rows.forEach((r)=>{
			const sum = (x)=>x.split(' + ').reduce((a, n)=>a + at[n], 0);
			const d = Math.abs(((sum(r[0]) - sum(r[1])) % 90 + 135) % 90 - 45);
			expect(`${r[0]} = ${r[1]}:${d < 0.06}`).toBe(`${r[0]} = ${r[1]}:true`);
		});
	});
	test('中点表一行不少;恒成立的中点不当信息', ()=>{
		const n = raw('germany').split('[中点]')[1].split(/^\[/m)[0].split('\n').filter((l)=>/^\| \S+ \/ /.test(l)).length;
		expect(cells(part(t, '全部中点'))).toHaveLength(n);
		expect(part(t, '中点树')).not.toMatch(/\| 日月中点 \| 合相 太阳\/月亮/);
	});
	test('误差换成度分,映点由紧到松', ()=>{
		const o = cells(part(t, '映点')).map((r)=>r[2].match(/(\d+)°(\d+)′/)).map((m)=>Number(m[1]) * 60 + Number(m[2]));
		expect(o.slice().sort((a, b)=>a - b)).toEqual(o);
	});
});

describe('占星地图', ()=>{
	const t = md('locastro-layers', 'full');
	test('离所选地点最近的线与快照里地图自己量的一致,由近到远', ()=>{
		const said = raw('locastro-layers').match(/^离这里最近的线.+?：?:(.+)$/m)[1].split('、').map((x)=>x.match(/^(.+?)(上升|下降|中天|天底)线 (\d+) 公里$/)).map((m)=>[m[2], Number(m[3])]);
		const rows = cells(part(t, '离所选地点最近的线'));
		expect(rows.slice(0, said.length).map((r)=>[r[1], Number(r[2])])).toEqual(said);
		const far = rows.map((r)=>Number(r[2]));
		expect(far.slice().sort((a, b)=>a - b)).toEqual(far);
	});
	test('没有选地点时量到出生地;另外半圈的线写对侧', ()=>{
		const one = md('locastro', 'full');
		expect(cells(part(one, '离出生地最近的线'))[0]).toEqual(['土星', '上升', '110', '东', '119.72°E']);
		expect(cells(part(one, '全部角线'))).toHaveLength(15);
		cells(part(one, '各线离出生地的距离（公里）')).forEach((r)=>expect(r.slice(1, 3).filter((x)=>x === '对侧')).toHaveLength(1));
	});
	test('开着的图层都进来,没有漏在「其他图层」里', ()=>{
		['落在所选地点的线', '时间地图', '乙方的中天线', '恒星的中天线', '阿拉伯点的线', '所选地点的线力评分', '本地空间线', '地理等价线', '行星同时在四轴的纬度', '恒星与行星同时在四轴的纬度', '日食路径', '七气候带'].forEach((x)=>expect(t).toContain(`\n## ${x}\n`));
		expect(t).not.toContain('## 其他图层');
		expect(cells(part(t, '七气候带'))).toHaveLength(7);
		expect(cells(part(t, '行星同时在四轴的纬度'))).toHaveLength(24);
		expect(part(t, '日食路径')).toContain('- 食甚地点：71.00°S 22.20°W');
	});
	test('不认得的图层行照登', ()=>{
		expect(md('locastro-layers', 'full', `${raw('locastro-layers')}\n新图层:某一行\n`)).toContain('新图层:某一行');
	});
});

describe('黄道制', ()=>{
	test('每颗星一行,换座的星数对得上,换星座时刻两头都在', ()=>{
		const t = md('zodiacsystems', 'full');
		expect(cells(part(t, '各星位置'))).toHaveLength(raw('zodiacsystems').split('\n').filter((l)=>/回归黄经 [\d.]+° ·/.test(l)).length);
		expect(cells(part(t, '各星位置')).find((r)=>r[0] === '太阳')).toEqual(['太阳', '金牛 27.41°', '金牛 4.13°', '金牛', '处女 0.70°', '5 · 12.0°']);
		expect(part(t, '与回归黄道相比')).toContain('- 仍在本座：太阳');
		expect(cells(part(t, '进出星座的时刻')).find((r)=>r[0] === '金星')).toEqual(['金星', '鲸鱼', '1990-05-13 10:09:00', '双鱼', '1990-06-01 13:06:45', '白羊']);
	});
	test('各个版本名都有译名;没有十三宫时不出那一列', ()=>{
		['十三星座 · 官方边界实测', '十三星座 · 甲乙均值', '十三星座 · 巨蟹零度起(旧排法)', '十三星座 · 中点', '十四星座 · 等分', '十二段 · 综合本', '十二段 · 己本'].forEach((v)=>{
			const src = raw('zodiacsystems').replace(/^黄道版本：.+?\(黄经/m, `黄道版本：${v}(黄经`).replace(/^十三宫.+$/m, '');
			expect(md('zodiacsystems', 'full', src, 'en')).not.toMatch(/[\u3400-\u9fff]/);
			const ja = md('zodiacsystems', 'full', src, 'ja');
			expect(ja.split('\n')[0]).not.toMatch(/本|均值|实/);
			expect(md('zodiacsystems', 'full', src)).not.toContain('十三宫 |');
		});
	});
});
