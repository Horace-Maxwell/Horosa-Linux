// 梅花易数的参考资料:原书类象表一字不动、别书所载条条有出处、两卦并见与变象、十八占五种关系、生体克体八卦、体用各诀;
// 以及把它们对到某一卦上的取数。
import crypto from 'crypto';
import { gua64Name, GUA_LINES, GUA_NAMES, triOf } from '../bagua';
import * as main from '../data/leixiang';
import * as bu from '../data/leixiangBu';
import * as he from '../data/hexiang';
import { SHENG_TI, KE_TI } from '../data/shengkeZhushi';
import { SHIBAZHAN, SHIBAZHAN_KEYS } from '../data/shibazhan';
import { FAWEI_BOOK, GE_SRC, ZHAN_BU } from '../data/zhanBu';
import { LUN_GROUPS, TIYONG_LUN } from '../data/tiyongLun';
import { REL_KEYS } from '../shengke';
import { analyzeMeihua, YING_KINDS } from '../facade';
import { wordsOf as words } from '../words';
import { buByBook, buByMen, movedOf, movedXiang, nearLun, otherLine, relTable, searchXiang, tagsOf } from '../tiyong';

const bare = (w)=>w.replace(/〔.*〕$/, '');
const yaoOf = (lines, dong)=>lines.map((v, i)=>({ value: v, change: dong.indexOf(i + 1) >= 0 }));
const allReadings = (fn, extra)=>GUA_NAMES.forEach((up)=>GUA_NAMES.forEach((lo)=>[1, 2, 3, 4, 5, 6].forEach((d)=>fn(analyzeMeihua({ yao: yaoOf([...GUA_LINES[lo], ...GUA_LINES[up]], [d]), ...extra }), { up, lo, d }))));

describe('类象', ()=>{
	test('原书二十七门逐字未动', ()=>{
		expect(main.LEIXIANG_ORDER).toHaveLength(27);
		const text = GUA_NAMES.map((g)=>main.LEIXIANG_ORDER.map((k)=>`${g}|${k}|${main.LEIXIANG[g][k] || ''}`).join('\n')).join('\n');
		expect(crypto.createHash('sha256').update(text).digest('hex')).toBe('ceeef8ff70e3a9f794ca1e9c0addb555fb638afdbc76f23f53dcb070ef40c31d');
	});
	test('别书所载:每本有名字,每卦每门非空,同一格里不重,门类都在次序表里;原表二十七门排在最前', ()=>{
		expect(bu.BU_ORDER.slice(0, 27)).toEqual(main.LEIXIANG_ORDER);
		expect(new Set(bu.BU_ORDER).size).toBe(bu.BU_ORDER.length);
		expect(Object.keys(bu.BU).sort()).toEqual(bu.BU_BOOKS.map((b)=>b.key).sort());
		bu.BU_BOOKS.forEach((b)=>{
			expect(b.name && b.short).toBeTruthy();
			expect(Object.keys(bu.BU[b.key]).length).toBeGreaterThan(0);
			Object.keys(bu.BU[b.key]).forEach((g)=>{
				expect(GUA_NAMES).toContain(g);
				Object.keys(bu.BU[b.key][g]).forEach((k)=>{
					expect(bu.BU_ORDER).toContain(k);
					const list = words(bu.BU[b.key][g][k]);
					expect(list.every((w)=>bare(w).trim() === bare(w) && bare(w).length)).toBe(true);
					expect([b.key, g, k, list.length - new Set(list).size]).toEqual([b.key, g, k, 0]);
				});
			});
		});
	});
	test('八卦每一卦都有:说卦、荀九家、虞翻逐卦都在;新添的十四门每门都真有内容', ()=>{
		GUA_NAMES.forEach((g)=>{ ['shuogua', 'jiujia', 'yushi'].forEach((k)=>expect(Object.keys(bu.BU[k][g] || {}).length).toBeGreaterThan(0)); expect(buByMen(bu, g).length).toBeGreaterThan(25); });
		bu.BU_ORDER.slice(27).forEach((k)=>expect([k, GUA_NAMES.some((g)=>buByMen(bu, g, [k]).length)]).toEqual([k, true]));
	});
	test('说卦本经:乾为马、坤为牛、震为龙、巽为鸡、坎为豕、离为雉、艮为狗、兑为羊;首腹足股耳目手口', ()=>{
		const has = (g, w)=>Object.values(bu.BU.shuogua[g]).some((c)=>words(c).map(bare).indexOf(w) >= 0);
		[['乾', '马', '首'], ['坤', '牛', '腹'], ['震', '龙', '足'], ['巽', '鸡', '股'], ['坎', '豕', '耳'], ['离', '雉', '目'], ['艮', '狗', '手'], ['兑', '羊', '口']]
			.forEach(([g, a, b])=>{ expect([g, has(g, a), has(g, b)]).toEqual([g, true, true]); });
	});
	test('荀九家逸象三十一条', ()=>{
		expect(GUA_NAMES.reduce((n, g)=>n + Object.values(bu.BU.jiujia[g]).reduce((m, c)=>m + words(c).length, 0), 0)).toBe(31);
	});
	test('几个词共一个出处时,拆开后每个都带着;《卜筮》诸书、《集解》所引逐词说得出是哪本、哪一卦', ()=>{
		expect(words('头疾、咳嗽〔易隐〕、带疾在面〔卜筮正宗〕')).toEqual(['头疾〔易隐〕', '咳嗽〔易隐〕', '带疾在面〔卜筮正宗〕']);
		expect(words('天、圜')).toEqual(['天', '圜']);
		['bushi', 'yushi', 'zhujia'].forEach((k)=>GUA_NAMES.forEach((g)=>Object.values(bu.BU[k][g] || {}).forEach((c)=>expect(words(c).every((w)=>/〔[^〕]+〕$/.test(w))).toBe(true))));
	});
	test('按门类排与按书排是同一份;只看几门时两种都只剩那几门', ()=>{
		GUA_NAMES.forEach((g)=>{
			const a = buByMen(bu, g).reduce((n, m)=>n + m.list.length, 0); const b = buByBook(bu, g).reduce((n, m)=>n + m.list.length, 0);
			expect(a).toBe(b);
			expect(buByMen(bu, g, ['动物']).every((m)=>m.men === '动物')).toBe(true);
			expect(buByBook(bu, g, ['动物']).every((x)=>x.list.length === 1)).toBe(true);
		});
	});
	test('按字搜:原书与别书一起找,每条说得出是哪本;门类名对上给整格;限了门类只找那一门', ()=>{
		const r = searchXiang('马', main, bu);
		const qian = r.find((x)=>x.gua === '乾').list;
		expect(qian.some((x)=>x.src === null)).toBe(true);
		expect(qian.some((x)=>x.src && x.src.key === 'shuogua')).toBe(true);
		expect(qian.every((x)=>x.words.every((w)=>w.indexOf('马') >= 0))).toBe(true);
		expect(searchXiang('马', main, bu, '动物').every((x)=>x.list.every((h)=>h.men === '动物'))).toBe(true);
		expect(searchXiang('疾病', main, bu).length).toBe(8);
		expect(searchXiang('  ', main, bu)).toEqual([]);
		expect(searchXiang('没有这种东西', main, bu)).toEqual([]);
	});
	test('两卦并见六十三格(只有兑见兑书里没有),变象动的那一爻真变成那一卦,每句都有书名', ()=>{
		GUA_NAMES.forEach((g)=>{
			expect(he.DE_SHI[g].de && he.DE_SHI[g].shi).toBeTruthy();
			GUA_NAMES.forEach((x)=>{ expect([g, x, !he.HE_XIANG[g][x]]).toEqual([g, x, g === '兑' && x === '兑']); if(!he.HE_XIANG[g][x]){ return; } he.HE_XIANG[g][x].forEach(([k, t])=>{ expect(he.HE_BOOKS[k].name && he.HE_BOOKS[k].short).toBeTruthy(); expect(t.length).toBeGreaterThan(1); }); });
			expect(he.BIAN_YAO[g]).toHaveLength(3);
			he.BIAN_YAO[g].forEach((y, i)=>{
				const l = GUA_LINES[g].slice(); l[i] = 1 - l[i];
				expect(triOf(l)).toBe(y.to);
				expect(y.list.length).toBeGreaterThan(0);
				y.list.forEach(([k, t])=>{ expect(he.HE_BOOKS[k].name && he.HE_BOOKS[k].short).toBeTruthy(); expect(t).toBeTruthy(); });
			});
		});
	});
	test('六十四卦的取象:卦名都是真的卦,每条非空', ()=>{
		const names = []; GUA_NAMES.forEach((up)=>GUA_NAMES.forEach((lo)=>names.push(he.shortName(gua64Name([...GUA_LINES[lo], ...GUA_LINES[up]])))));
		expect(new Set(names).size).toBe(64);
		Object.keys(he.GUA64_XIANG).forEach((k)=>{ expect(names).toContain(k); expect(he.GUA64_XIANG[k].xing || he.GUA64_XIANG[k].xiang).toBeTruthy(); });
	});
});

describe('体用', ()=>{
	test('生体八卦、克体八卦齐', ()=>{
		[SHENG_TI, KE_TI].forEach((m)=>{ expect(Object.keys(m).sort()).toEqual(GUA_NAMES.slice().sort()); Object.values(m).forEach((t)=>expect(t.length).toBeGreaterThan(8)); });
	});
	test('十八占每占五种关系:本书或别书有一句,没有的两边都写明是空;问天时不分体用', ()=>{
		expect(Object.keys(ZHAN_BU).sort()).toEqual(SHIBAZHAN_KEYS.slice().sort());
		SHIBAZHAN_KEYS.forEach((k)=>{
			const z = ZHAN_BU[k];
			const t = relTable(k, SHIBAZHAN[k]);
			expect(t.map((x)=>x.rel)).toEqual(REL_KEYS);
			if(k === 'tianshi'){ expect(z.fawei.rel).toBeNull(); expect(SHIBAZHAN[k].lines).toBeNull(); return; }
			expect(Object.keys(z.fawei.rel).sort()).toEqual(REL_KEYS.slice().sort());
			t.forEach((x)=>expect([k, x.rel, !!(x.own || x.other)]).toEqual([k, x.rel, true]));
			t.forEach((x)=>[x.own, x.other].forEach((v)=>expect(v === null || v.length > 1).toBe(true)));
		});
		expect(FAWEI_BOOK && GE_SRC).toBeTruthy();
	});
	test('十八占的补充:每句非空、不与已经收的重复,逐卦的只写八卦', ()=>{
		SHIBAZHAN_KEYS.forEach((k)=>{
			const z = ZHAN_BU[k]; const had = [...(SHIBAZHAN[k].full || []), ...(SHIBAZHAN[k].notes || [])];
			[...z.more, ...(z.ge || []), ...z.fawei.notes].forEach((x)=>expect(x.trim().length).toBeGreaterThan(1));
			z.more.forEach((x)=>expect(had).not.toContain(x));
			['byGua', 'byYong'].forEach((f)=>{ if(z.fawei[f]){ expect(z.fawei[`${f}Head`]).toBeTruthy(); Object.keys(z.fawei[f]).forEach((g)=>expect(GUA_NAMES).toContain(g)); } });
		});
	});
	test('体用各诀:每条有名字、出处、原句、白话,键不重,分类都用上', ()=>{
		expect(new Set(TIYONG_LUN.map((x)=>x.key)).size).toBe(TIYONG_LUN.length);
		TIYONG_LUN.forEach((x)=>{ ['name', 'src', 'text', 'say'].forEach((f)=>expect([x.key, f, !!x[f]]).toEqual([x.key, f, true])); expect(LUN_GROUPS.map((g)=>g.key)).toContain(x.group); });
		LUN_GROUPS.forEach((g)=>expect(TIYONG_LUN.some((x)=>x.group === g.key)).toBe(true));
	});
	test('每条诀要的情形都真有可能出现(没有写错的标记)', ()=>{
		const seen = new Set();
		const months = ['寅', '巳', '申', '亥', '辰'];
		months.forEach((yue)=>allReadings((a)=>tagsOf(a).forEach((t)=>seen.add(t)), { nongli: { monthGanZi: `甲${yue}`, bazi: { fourColumns: { month: { ganzi: `甲${yue}` } } } } }));
		SHIBAZHAN_KEYS.forEach((k)=>tagsOf(analyzeMeihua({ yao: yaoOf([1, 1, 0, 0, 1, 0], [2]), topic: k })).forEach((t)=>seen.add(t)));
		YING_KINDS.forEach((kind)=>GUA_NAMES.forEach((gua)=>tagsOf(analyzeMeihua({ yao: yaoOf([1, 1, 0, 0, 1, 0], [2]), ying: [{ kind, gua }] })).forEach((t)=>seen.add(t))));
		tagsOf({ ...analyzeMeihua({ yao: yaoOf([1, 1, 0, 0, 1, 0], [2]) }), xian: true }).forEach((t)=>seen.add(t));
		allReadings((a)=>tagsOf(a).forEach((t)=>seen.add(t)), { topic: 'shiwu' });
		const need = new Set(); TIYONG_LUN.forEach((x)=>x.tags.forEach((t)=>need.add(t)));
		expect([...need].filter((t)=>t !== 'base' && !seen.has(t))).toEqual([]);
	});
	test('三百八十四种起法都挑得出用得着的几条,且五种关系那一条一定在', ()=>{
		allReadings((a, at)=>{
			const near = nearLun(TIYONG_LUN, a);
			expect(near.length).toBeGreaterThan(2);
			expect([at, near.some((x)=>x.tags.indexOf(`rel:${a.rows[0].rel}`) >= 0)]).toEqual([at, true]);
			expect(near.every((x)=>!x.tags.some((t)=>t.indexOf('rel:') === 0) || x.tags.indexOf(`rel:${a.rows[0].rel}`) >= 0 || x.tags.some((t)=>tagsOf(a).has(t)))).toBe(true);
		});
	});
	test('问天时不挑按体用说的那些', ()=>{
		const a = analyzeMeihua({ yao: yaoOf([1, 1, 0, 0, 1, 0], [2]), topic: 'tianshi' });
		expect(otherLine(a)).toBeNull();
		expect([...tagsOf(a)].some((t)=>/^(rel|sheng|ke|dang|bian|ti):/.test(t))).toBe(false);
	});
	test('换一卦就换一卦的断语:五种关系按两卦五行另算一遍对得上,占类断语、别书那一句都是这一种关系的', ()=>{
		const ELEM = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
		const RING = ['木', '火', '土', '金', '水'];                      // 顺数一位是我生,两位是我克
		const REL = ['比和', '体生用', '体克用', '用克体', '用生体'];
		const relBy = (ti, x)=>REL[(RING.indexOf(ELEM[x]) - RING.indexOf(ELEM[ti]) + 5) % 5];
		const lineOf = {};
		SHIBAZHAN_KEYS.filter((k)=>k !== 'tianshi').forEach((topic)=>allReadings((a, at)=>{
			const ti = at.d > 3 ? at.lo : at.up; const yong = at.d > 3 ? at.up : at.lo;
			expect([topic, at, a.ti.gua, a.rows[0].gua]).toEqual([topic, at, ti, yong]);
			a.rows.forEach((r)=>expect([at, r.key, r.rel]).toEqual([at, r.key, relBy(ti, r.gua)]));
			const rel = relBy(ti, yong);
			expect(a.topic.line || null).toBe(SHIBAZHAN[topic].lines[rel] || null);
			expect(otherLine(a)).toBe(ZHAN_BU[topic].fawei.rel[rel]);
			lineOf[`${topic}|${rel}`] = a.topic.line;
		}, { topic }));
		expect(new Set(Object.keys(lineOf).map((k)=>k.split('|')[1])).size).toBe(5);
	});
	test('全卦之数那条白话说的是六个单卦相加,与算出来的数同一回事', ()=>{
		const a = analyzeMeihua({ yao: yaoOf([...GUA_LINES['巽'], ...GUA_LINES['坎']], [3]), topic: 'wushe' });   // 井:坎六巽五,互离三兑二
		expect(a.yingqi.quan.parts).toHaveLength(6);
		expect(a.yingqi.quan.n).toBe(a.yingqi.quan.parts.reduce((n, p)=>n + p.n, 0));
		expect(TIYONG_LUN.find((x)=>x.key === 'qiqiwu').say).toContain('本、互、变六个单卦');
	});
	test('记下的见闻是「时令」时,时令那条诀列得出来', ()=>{
		const a = analyzeMeihua({ yao: yaoOf([1, 1, 0, 0, 1, 0], [2]), ying: [{ kind: '时令', gua: '离' }] });
		expect(nearLun(TIYONG_LUN, a).some((x)=>x.key === 'y时令')).toBe(true);
	});
	test('动的那一爻的变象:单爻动给得出,几个爻一起动、没有选定时不给', ()=>{
		allReadings((a, at)=>{ const m = movedOf(a); expect(m.yao).toBe(((at.d - 1) % 3) + 1); expect(movedXiang(a).length).toBeGreaterThan(0); });
		const many = analyzeMeihua({ yao: yaoOf([1, 1, 1, 0, 0, 0], [1, 2, 3]) });
		if(!many.pending){ expect(movedXiang(many).length === 0 || movedOf(many) !== null).toBe(true); }
	});
});
