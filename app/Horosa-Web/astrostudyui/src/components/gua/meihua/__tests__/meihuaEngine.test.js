// 梅花易数 · 引擎机检:384 组与六爻页互证、多爻动四种情形、体用两派、十八占、天时、外应、时间起卦的四个数。
import { analyzeMeihua, meihuaSignature, normalizeYing, castShiOf, yaoName } from '../facade';
import { linesOf, guaBianAll } from '../bian';
import { GUA_NAMES, XIANTIAN_NUM, gua64Name } from '../bagua';
import { castNumbers, castYearZhi } from '../castNumbers';
import { qiGua, qiGuaByTime, isXianTian, isDuanFa, ziZhanWay } from '../qigua';
import { strokesOfText } from '../strokes';
import { tianShi, verdictOf, topicOf, innerGood, TOPIC_BY_ASK, TOPIC_LEIXIANG, VERDICT_TITLE } from '../duan';
import { SHIBAZHAN, SHIBAZHAN_KEYS } from '../data/shibazhan';
import { SHENG_TI, KE_TI, DUANFA_WU } from '../data/shengkeZhushi';
import { LEIXIANG, LEIXIANG_ORDER } from '../data/leixiang';
import { MEIHUA_PAGE_SETTINGS, normalizeMeihuaSettings } from '../settings';
import { REL_KEYS } from '../shengke';
import { guaFromYaoValues, buildTimeGua } from '../../../guazhan/main/gua';
import { YONGSHEN_CATEGORIES } from '../../liuyaoYongShen';

const yaoOf = (lines, moving = [])=>lines.map((v, i)=>({ value: v, change: moving.indexOf(i + 1) >= 0 }));
const NL = { time: '丙申', monthGanZi: '辛丑' };
const run = (up, lo, moving, extra = {})=>analyzeMeihua({ yao: yaoOf(linesOf(up, lo), moving), nongli: NL, askType: 'self', ...extra });

describe('六十四卦 × 六爻 = 384 组', ()=>{
	test('本、变、互与六爻页同一套卦;体用两半各归各位', ()=>{
		let n = 0;
		GUA_NAMES.forEach((up)=>GUA_NAMES.forEach((lo)=>{
			const lines = linesOf(up, lo);
			for(let d = 1; d <= 6; d++){
				n++;
				const a = run(up, lo, [d]);
				const ref = guaFromYaoValues(lines);
				expect(a.ben.name).toBe(ref.name);
				const bl = lines.map((v, i)=>(i === d - 1 ? 1 - v : v));
				expect(a.bian.name).toBe(guaFromYaoValues(bl).name);
				expect(a.bian.sameAsZhi).toBe(true);
				// 互:二三四、三四五;乾坤无互才取变卦的
				const src = (up === lo && (up === '乾' || up === '坤')) ? bl : lines;
				expect(a.hu.fromBian).toBe(src === bl);
				expect(linesOf(a.hu.up, a.hu.lo)).toEqual([src[1], src[2], src[3], src[2], src[3], src[4]]);
				// 动的一半是用
				expect(a.ti.gua).toBe(d <= 3 ? up : lo);
				expect(a.rows[0].gua).toBe(d <= 3 ? lo : up);
				expect(a.rows[3].gua).toBe(d <= 3 ? a.bian.lo : a.bian.up);
				expect(a.rows.every((r)=>REL_KEYS.indexOf(r.rel) >= 0)).toBe(true);
				// 大字与说明、占类断语都有内容
				expect(a.verdict.title).toBeTruthy();
				expect(a.topic.line).toContain(a.rows[0].rel);
				expect(guaBianAll(up, lo, d).hu.tiGua).toBe(a.ti.gua);
			}
		}));
		expect(n).toBe(384);
	});
});

describe('不止一爻动', ()=>{
	test('同在一半:一起变,变卦就是六爻的之卦;爻辞列出全部动爻', ()=>{
		const a = run('乾', '乾', [1, 3]);
		expect(a.dong).toMatchObject({ by: 'side', side: 'lo', all: [1, 3], pos: 3 });
		expect(a.bian.sameAsZhi).toBe(true);
		expect(a.bian.lo).toBe('坎');
		expect(a.yaoci.list.map((x)=>x.ti)).toEqual(['九三', '初九']);
		const b = run('离', '坎', [4, 5, 6]);
		expect(b.dong).toMatchObject({ by: 'side', side: 'up' });
		expect(b.bian.up).toBe('坎');
		expect(b.ti.gua).toBe('坎');
	});
	test('上下都动、一爻不动:按卦数加起卦那一刻的时辰取一爻,之后改时间不跟着跳', ()=>{
		const cast = { fa: 'coins', shi: 4 };
		const a = run('乾', '巽', [2, 5], { cast });
		expect(a.dong).toMatchObject({ by: 'shu', pos: 4 });   // 乾1 + 巽5 + 卯4 = 10
		expect(a.dong.calc).toBe('乾1 + 巽5 + 卯时4 = 10，÷6 余 4');
		expect(a.bian.sameAsZhi).toBe(false);
		expect(a.zhi.name).toBe(gua64Name([0, 0, 1, 1, 0, 1]));
		const later = run('乾', '巽', [2, 5], { cast, nongli: { ...NL, time: '甲子' } });
		expect(later.dong.pos).toBe(4);
		const none = run('坤', '坤', [], { cast: { shi: 1 } });
		expect(none.dong).toMatchObject({ by: 'shu', pos: 5, all: [] });   // 8 + 8 + 1 = 17
		expect(none.zhi).toBeNull();
	});
	test('旧事盘没有起卦时辰:从干支取;连干支也没有就只按卦数,算式里不提时辰', ()=>{
		expect(castShiOf(null, NL)).toBe(9);
		const a = run('乾', '巽', [2, 5], { cast: null, nongli: {} });
		expect(a.dong.calc).toBe('乾1 + 巽5 = 6，÷6 余 6');
		expect(a.ti.qi).toBe('');
	});
	test('三种别的取法:一律按卦数 / 取最上面的 / 每次自己点', ()=>{
		expect(run('乾', '乾', [1, 3], { settings: { multiDong: 'shu' } }).dong).toMatchObject({ by: 'shu', pos: 5 });   // 1 + 1 + 9 = 11
		expect(run('乾', '乾', [1, 3], { settings: { multiDong: 'top' } }).dong).toMatchObject({ by: 'top', pos: 3 });
		const p = run('乾', '乾', [1, 3], { settings: { multiDong: 'pick' } });
		expect(p.pending).toBe(true);
		expect(p).toMatchObject({ verdict: null, rows: [], bian: null });
		expect(run('乾', '乾', [1, 3], { settings: { multiDong: 'pick' }, pick: 1 }).dong).toMatchObject({ by: 'pick', pos: 1 });
		// 恰一爻动时四种取法都一样
		['auto', 'shu', 'top', 'pick'].forEach((m)=>expect(run('乾', '乾', [2], { settings: { multiDong: m } }).dong).toMatchObject({ by: 'single', pos: 2 }));
	});
});

describe('体用怎么分', ()=>{
	test('动者为体:体用两卦互换,变出来的仍是动的那一半变成的卦', ()=>{
		const a = run('兑', '离', [1]);
		const b = run('兑', '离', [1], { settings: { tiRule: 'dong' } });
		expect([a.ti.gua, a.rows[0].gua]).toEqual(['兑', '离']);
		expect([b.ti.gua, b.rows[0].gua]).toEqual(['离', '兑']);
		expect(b.rows[3].gua).toBe('艮');
		expect(b.rows[1].gua).toBe(a.rows[2].gua);
	});
	test('设置坏值回缺省', ()=>{
		expect(normalizeMeihuaSettings({ multiDong: 'x', tiRule: 1, ziShi: 'yes' })).toEqual(MEIHUA_PAGE_SETTINGS.defaults());
		expect(normalizeMeihuaSettings(null).multiDong).toBe('auto');
	});
});

describe('断语', ()=>{
	test('观梅:先凶后吉;丑月里兑金不旺不衰;艮生体主东北方之财,离克体主文书之忧', ()=>{
		const a = run('兑', '离', [1], { askType: 'lost' });
		expect(a.verdict.title).toBe('先凶后吉');
		expect(a.verdict.lines).toEqual(['眼前离火克体，是难处。', '末后变出艮土生体，有救。', '体卦兑金在丑月不旺不衰。']);
		expect(a.topic).toMatchObject({ key: 'shiwu', line: '用克体，不可寻' });
		expect(a.topic.byGua).toMatchObject({ on: 'bian', gua: '艮' });
		expect(a.zhushi.items.map((x)=>[x.gua, x.kind])).toEqual([['离', 'ke'], ['艮', 'sheng']]);
		expect(a.dang).toMatchObject({ ti: 1, yong: 0 });
		expect(a.yingqi.ji[0]).toMatchObject({ gua: '艮', speed: '稍迟', text: '戊己、辰戌丑未日' });
		expect(a.yingqi.xiong[0].text).toBe('丙丁、巳午日');
		expect(a.yingqi.zu).toEqual([{ gua: '离', n: 3 }]);
		expect(a.leixiang.map((x)=>[x.gua, x.roles.join('·')])).toEqual([['兑', '体'], ['离', '用'], ['乾', '体互'], ['巽', '用互'], ['艮', '变']]);
	});
	test('大字二十五格都有字;体克用在婚姻、求名等占里不写「顺」', ()=>{
		Object.values(VERDICT_TITLE).forEach((r)=>Object.values(r).forEach(([t, tone])=>{ expect(t.length).toBeGreaterThan(3); expect(['good', 'bad', 'mixed', 'flat']).toContain(tone); }));
		const ti = { gua: '乾', elem: '金' };
		const rows = [{ key: 'yong', gua: '震', elem: '木', rel: '体克用' }, { key: 'tiHu', gua: '乾', elem: '金', rel: '比和' }, { key: 'yongHu', gua: '乾', elem: '金', rel: '比和' }, { key: 'bian', gua: '坤', elem: '土', rel: '用生体' }];
		const t = (k)=>verdictOf({ ti, rows, topicKey: k, trigs: [] }).title;
		expect(t('qiucai')).toBe('前后都顺');
		['hunyin', 'qiumou', 'qiuming', 'xingren', 'shiwu'].forEach((k)=>expect(t(k)).toBe('成得慢，末后顺'));
		['yinshi', 'shengchan'].forEach((k)=>expect(t(k)).toBe('先有阻，末后顺'));
	});
	test('结论里不写生死:疾病占的「断无存日」只在看原文的长段里', ()=>{
		GUA_NAMES.forEach((up)=>GUA_NAMES.forEach((lo)=>{
			for(let d = 1; d <= 6; d++){
				const a = run(up, lo, [d], { askType: 'illness' });
				expect(`${a.verdict.title}${a.verdict.body}${a.topic.line}${a.topic.notes.join('')}`).not.toMatch(/死|亡|存日/);
			}
		}));
		expect(SHIBAZHAN.jibing.full.join('')).toContain('断无存日');
	});
	test('天时占看全部卦:坎多雨、离多晴;坎多离不晴,坤艮多坎无雨,乾兑多无雷无风', ()=>{
		expect(tianShi(['坎', '坎', '离', '震', '兑', '巽'], '酉').title).toBe('多主雨');
		expect(tianShi(['离', '离', '离', '巽', '兑', '巽'], '午')).toMatchObject({ title: '多主晴', extra: ['夏占离多而无坎，则亢旱炎炎。'] });
		expect(tianShi(['坎', '坎', '坤', '坤', '艮', '巽'], '子').title).toBe('多主阴');
		expect(tianShi(['乾', '兑', '乾', '震', '巽', '乾'], '卯').title).toBe('主晴');
		expect(tianShi(['坎', '坎', '坎', '震', '巽', '震'], '子').extra).toEqual(['冬占坎多而无离，则雨雪飘飘。']);
		const a = run('坎', '震', [1], { askType: 'weather_rain' });
		expect(a.topic).toMatchObject({ key: 'tianshi', line: '' });
		expect(a.verdict.tianshi).toBeTruthy();
	});
	test('外应拿来跟体卦比:内不吉外吉可解,内吉外不吉反破;最多三条,名目与卦不认得的丢掉', ()=>{
		const a = run('兑', '离', [1], { ying: [{ kind: '静物', gua: '坤', note: '瓦器' }, { kind: '五色', gua: '离' }, { kind: 'x', gua: '乾' }] });
		expect(a.ying.map((y)=>[y.gua, y.rel])).toEqual([['坤', '用生体'], ['离', '用克体']]);
		const bad = run('乾', '巽', [6]);   // 巽体,乾用克体,变兑克体
		expect(bad.verdict.tone).toBe('bad');
		const w = run('乾', '巽', [6], { ying: [{ kind: '静物', gua: '坎' }] });
		expect(w.ying[0]).toMatchObject({ effect: 'jie' });
		const good = run('坎', '震', [5], { ying: [{ kind: '静物', gua: '乾' }] });
		expect(good.ying[0].effect).toBe(good.verdict.tone === 'good' ? 'po' : 'tong');
		expect(normalizeYing([1, 2, 3, 4].map(()=>({ kind: '天时', gua: '乾', note: 'x' })))).toHaveLength(3);
	});
	test('内卦算不算吉:末后顺、眼前走得通而末后平才算;有阻、有耗费、不吉都不算', ()=>{
		const g = (front, end)=>innerGood({ front, end });
		['shun', 'chi', 'zu', 'ke', 'hao'].forEach((f)=>{ expect([f, g(f, 'shun'), g(f, 'ke'), g(f, 'hao')]).toEqual([f, true, false, false]); });
		expect(['shun', 'chi', 'zu', 'ke', 'hao'].filter((f)=>g(f, 'ping'))).toEqual(['shun', 'chi']);
	});
	test('天时占不分体用:见闻只记下来,不拿去跟体卦比', ()=>{
		const ying = [{ kind: '天时', gua: '坎', note: '下着雨' }];
		const w = run('坎', '坎', [2], { askType: 'weather_rain', ying });
		expect(w.ying[0]).toMatchObject({ gua: '坎', effect: 'none', outerGood: null });
		expect(w.ying[0].text).not.toMatch(/内|外/);
		expect(run('坎', '坎', [2], { ying }).ying[0].effect).not.toBe('none');
	});
	test('眼前那一句不跟原书那一占打架:体克用写「吉」不写「可成」,生产占体生用是「利于子」不写耗费', ()=>{
		const front = (rel, topicKey)=>verdictOf({ ti: { gua: '乾', elem: '金' }, topicKey, trigs: [], rows: [
			{ key: 'yong', gua: rel === '体克用' ? '震' : '坎', elem: rel === '体克用' ? '木' : '水', rel }, { key: 'bian', gua: '兑', elem: '金', rel: '比和' }] }).lines[0];
		['renshi', 'jibing', 'guansong', 'fenmu', 'jiazhai', 'yejian'].forEach((k)=>expect(front('体克用', k)).toBe('眼前震木受体克，吉。'));
		expect(front('体克用', 'hunyin')).toBe('眼前震木受体克，能成但慢。');
		expect(front('体克用', 'yinshi')).toBe('眼前震木受体克，有阻。');
		expect(front('体生用', 'shengchan')).toBe('眼前坎水泄体，利于孩子。');
		expect(front('体生用', 'qiucai')).toBe('眼前坎水泄体，有耗费。');
	});
	test('占测事项个个有对应的占;看成可换,换了只动这一占', ()=>{
		YONGSHEN_CATEGORIES.forEach((c)=>expect(SHIBAZHAN_KEYS).toContain(TOPIC_BY_ASK[c.key]));
		expect(topicOf('wealth')).toEqual({ key: 'qiucai', auto: 'qiucai', alts: ['qiucai', 'jiaoyi', 'qiumou'] });
		expect(topicOf('wealth', 'jiaoyi').key).toBe('jiaoyi');
		expect(topicOf('wealth', '乱写').key).toBe('qiucai');
		Object.keys(TOPIC_BY_ASK).forEach((k)=>topicOf(k).alts.forEach((x)=>expect(SHIBAZHAN_KEYS).toContain(x)));
	});
});

describe('原文表', ()=>{
	test('十八占除天时外五种关系各一条、都写着是哪种关系;每条有卷名', ()=>{
		expect(SHIBAZHAN_KEYS).toHaveLength(18);
		SHIBAZHAN_KEYS.forEach((k)=>{
			const z = SHIBAZHAN[k];
			expect(z.src).toMatch(/^卷二·.+占第/);
			if(k === 'tianshi'){ expect(z.lines).toBeNull(); return; }
			expect(Object.keys(z.lines).sort()).toEqual(REL_KEYS.slice().sort());
			REL_KEYS.forEach((r)=>expect(z.lines[r]).toContain(r));
			['byYong', 'byBian'].forEach((b)=>{ if(z[b]){ expect(Object.keys(z[b]).sort()).toEqual(GUA_NAMES.slice().sort()); } });
		});
	});
	test('生体、克体各八条;类象八卦各二十七项;端法取物八卦都有', ()=>{
		GUA_NAMES.forEach((g)=>{
			expect(SHENG_TI[g].startsWith(`${g}卦生体`)).toBe(true);
			expect(KE_TI[g].startsWith(`${g}卦克体`)).toBe(true);
			expect(Object.keys(LEIXIANG[g]).sort()).toEqual(LEIXIANG_ORDER.slice().sort());
			expect(DUANFA_WU[g].length).toBeGreaterThan(10);
		});
		Object.values(TOPIC_LEIXIANG).forEach((a)=>a.forEach((k)=>expect(LEIXIANG_ORDER).toContain(k)));
		expect(Object.keys(TOPIC_LEIXIANG).sort()).toEqual(SHIBAZHAN_KEYS.slice().sort());
	});
});

describe('起卦', ()=>{
	test('🔴 联网与断网的农历同一刻起出同一卦(2024-02-06 巳时,立春已过、还没到正月初一)', ()=>{
		const online = { year: '癸卯', yearJieqi: '甲辰', yearGanZi: '甲辰', yearGZByLunar: '癸卯', monthInt: 12, dayInt: 27, time: '己巳' };
		const offline = { ...online, year: '甲辰' };
		const g = (nl, o)=>{ const n = castNumbers(nl, o); const r = qiGuaByTime({ yearZhi: n.yearZhi, lunarMonth: n.month, lunarDay: n.day, hourZhi: n.hourZhi }); return [r.up, r.lo, r.dongYao]; };
		expect(g(online)).toEqual(['震', '兑', 2]);   // 缺省立春换年
		expect(g(offline)).toEqual(['震', '兑', 2]);
		expect(g(online, { yearBoundary: 'lunar' })).toEqual(['离', '乾', 1]);
		expect(g(offline, { yearBoundary: 'lunar' })).toEqual(['离', '乾', 1]);
		const page = (nl)=>{ const b = buildTimeGua(nl); return [gua64Name(b.yao.map((y)=>y.value)), b.yao.findIndex((y)=>y.change) + 1]; };
		expect(page(online)).toEqual(page(offline));
	});
	test('占时草稿的年是汉字:照样取得到年支', ()=>{
		expect(castYearZhi({ year: '二〇二四', yearGZByLunar: '甲辰' }, 'lunar')).toBe('辰');
		expect(castYearZhi({ year: '二〇二四' }, 'lunar')).toBeNull();
		expect(castNumbers({ year: '二〇二四', monthInt: 1, dayInt: 1, time: '甲子' })).toBeNull();
	});
	test('闰月、换日两项缺省都不动数;开了才变', ()=>{
		const nl = { year: '乙巳', monthInt: 6, dayInt: 20, leap: true, time: '甲子', dayBoundaryLunar: { monthNum: 6, dayNum: 21, leap: true, yearGZ: '乙巳' } };
		expect(castNumbers(nl)).toMatchObject({ month: 6, day: 20 });
		expect(castNumbers(nl, { leapMonth: 'half' })).toMatchObject({ month: 7, day: 20 });
		expect(castNumbers({ ...nl, dayInt: 15 }, { leapMonth: 'half' })).toMatchObject({ month: 6 });
		expect(castNumbers(nl, { dayRoll: 'follow' })).toMatchObject({ month: 6, day: 21 });
	});
	test('加数:同一时刻三家问,各加姓的笔画', ()=>{
		expect(qiGua('jiashu', { yearZhi: '寅', lunarMonth: 12, lunarDay: 1, hourZhi: '午' })).toBeNull();
		expect(qiGua('jiashu', { yearZhi: '寅', lunarMonth: 12, lunarDay: 1, hourZhi: '午', extra: 4, extraLabel: '王姓' }).steps[0].detail).toContain('王姓4');
	});
	test('先得数、先得卦各归各类', ()=>{
		['time', 'baoshu', 'wushu', 'shengyin', 'zizhan', 'zhangchi', 'chicun', 'jiashu'].forEach((f)=>expect(isXianTian(f)).toBe(true));
		['duanfa', 'dongwu', 'coins', 'yarrow', 'pick'].forEach((f)=>expect(isXianTian(f)).toBe(false));
		expect(['duanfa', 'dongwu', 'coins'].map(isDuanFa)).toEqual([true, true, false]);
	});
	test('笔画自动填:康熙笔画;简体先换正字;一至十按笔画不按数值;认不得的字空着', ()=>{
		expect(strokesOfText('王田韩')).toEqual([4, 5, 17]);
		expect(strokesOfText('四五，十')).toEqual([5, 4, 2]);
		expect(strokesOfText('A')).toEqual([null]);
		expect([1, 2, 3, 4, 10, 11, 100, 101].map(ziZhanWay)).toEqual(['yizi', 'bihua', 'bihua', 'shengdiao', 'shengdiao', 'zishu', 'zishu', null]);
	});
});

test('签名:凡会改变结果的入参都在里面', ()=>{
	const base = { yao: yaoOf(linesOf('兑', '离'), [1]), nongli: NL, askType: 'self' };
	const s0 = meihuaSignature(base);
	expect(meihuaSignature({ ...base })).toBe(s0);
	[{ askType: 'lost' }, { topic: 'jiaoyi' }, { pick: 2 }, { posture: 'xing' }, { settings: { tiRule: 'dong' } }, { settings: { multiDong: 'top' } },
		{ cast: { fa: 'time', shi: 3, xian: true } }, { cast: { cheng: 10 } }, { nongli: { ...NL, monthGanZi: '甲寅' } }, { ying: [{ kind: '天时', gua: '乾' }] }]
		.forEach((d)=>expect(meihuaSignature({ ...base, ...d })).not.toBe(s0));
	expect(yaoName(1, 1)).toBe('初九');
	expect(yaoName(5, 0)).toBe('六五');
	expect(XIANTIAN_NUM.坤).toBe(8);
});
test('六爻不全时不出盘', ()=>{ expect(analyzeMeihua({ yao: [{ value: 1 }] })).toBeNull(); expect(analyzeMeihua()).toBeNull(); });
test('动爻爻辞:引号不成对就去掉,成对的与字都不动', ()=>{
	const text = (t)=>run('坎', '离', [2], { guaDesc: { guaOrg: { 爻辞: ['', t, '', '', '', ''] } } }).yaoci.text;
	expect(text('六二，“妇丧其茀，勿逐，七日得。')).toBe('六二，妇丧其茀，勿逐，七日得。');
	expect(text('“勿逐”，七日得。')).toBe('“勿逐”，七日得。');
	expect(text('六二，勿逐。')).toBe('六二，勿逐。');
});
