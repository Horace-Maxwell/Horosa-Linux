// 老黄历 · 导出文档。当日一页:宜忌 → 时辰 → 值日诸神 → 方位 → 神煞 → 时令;开过「年度吉日榜」的,完整档再加一张事项 × 日期的表。
import { raw, num, list, join, strong, mute, table, kvs, section, subhead, trimTable, isBlankCell } from '../cells';
import { nowParts, parseYmd } from '../nowInfo';
import { SANSHA_BY_JU, ZHI_TO_GONG } from '../../../../components/fengshui/fengshuiData';
import { items, pairs, readDate, dateCell, lunarOf, pillarsOf, pillarsCell, luckCell, SIDES, sideOf, sideOfGong, clashOf, animalOf, gzCell, some, word } from './almanacKit';

const [INFO, YIJI, ZHIRI, PENGZU, SHENSHA, FANGWEI, SHICHEN, SHILING, LIUNIAN, BANG, FANGFA] = ['起盘信息', '今日宜忌', '值神值宿', '彭祖百忌', '吉神凶煞', '冲煞·胎神·方位', '时辰吉凶', '物候·六曜·数九三伏', '流年年神方位', '年度吉日榜', '方法说明'];
const LUCKY = [['喜神', '喜神'], ['福神', '福神'], ['财神', '财神'], ['阳贵', '阳贵人'], ['阴贵', '阴贵人']];
const FOUR = { 东青龙: '东方青龙', 北玄武: '北方玄武', 西白虎: '西方白虎', 南朱雀: '南方朱雀' };

const NONE = { k: 'text', v: '无' };

// 一日的日课 → 各项。s 可以是整份快照,也可以是附在别页后面的一段
export function readDay(s){
	const date = readDate(s.kv(INFO, '公历'));
	const yi = s.kv(YIJI, '宜');
	const ji = s.kv(YIJI, '忌');
	if(!date.ymd || (!yi && !ji)){ return null; }
	const at = (k)=>s.kv(ZHIRI, k);
	const jian = at('建除十二神').match(/^(.日)(?:（(.+?)）)?$/) || [];
	const shen = at('黄黑道值神').match(/^(.+?)（(.+?)·(.+?)）$/) || [];
	const xiu = at('二十八宿').match(/^(.+?)（(.+?)·(.+?)(?:；只分吉凶的两分法作「(.)」)?）$/) || [];
	const wutu = at('乌兔九星').match(/^(.+?)（(\d)宫·(.)(?:·(.+?))?）$/) || [];
	const side = pairs(s.lines(FANGWEI));
	const chong = `${side['冲煞'] || ''}`.match(/^冲(.)（\(?(..)\)?.?）煞(.)$/) || [];
	const year = pairs(s.lines(LIUNIAN));
	const branch = (v)=>(`${v || ''}`.match(/[（(]([^（()）]*)[）)]\s*$/) || [])[1] || '';
	const ju = branch(year['三煞']);
	const jie = s.kv(INFO, '节气').match(/^(.+?)(?:（(?:交节 )?(.+?)）)?$/) || [];
	return {
		date, lunar: lunarOf(s.kv(INFO, '农历')), pillars: pillarsOf(s.kv(INFO, '干支')), animal: s.kv(INFO, '生肖'), fest: items(s.kv(INFO, '节日')),
		jieqi: jie[1] || '', jieqiAt: /\d/.test(jie[2] || '') ? jie[2] : '', monthNote: s.kv(INFO, '干支口径'),
		yi: items(yi), ji: items(ji), jian, shen, xiu, wutu, star: at('九星值日'), nayin: at('纳音'),
		pengzu: s.lines(PENGZU).join('；').split('；').filter(Boolean),
		good: items(s.kv(SHENSHA, '吉神宜趋')), bad: items(s.kv(SHENSHA, '凶煞宜忌')),
		side, chong, tai: side['胎神占方'] || '', lu: side['日禄'] || '',
		hours: (s.table(SHICHEN) || { rows: [] }).rows, season: pairs(s.lines(SHILING)),
		year, taisui: branch(year['太岁']), suipo: branch(year['岁破']), ju, noDig: items(year['忌动土方']),
	};
}

// 「癸不词讼理弱敌强」→ 癸日:不词讼,理弱敌强
const taboo = (v)=>{ const t = `${v || ''}`.trim(); return t.length === 8 ? { k: `${t.charAt(0)}日`, v: `${t.slice(1, 4)}，${t.slice(4)}` } : { k: '忌', v: t }; };

// 八方:吉神在哪、凶煞在哪、哪方不可动土,一张表看完
function sideTable(d){
	const good = {};
	const bad = {};
	const put = (map, side, name)=>{ if(side){ (map[side] = map[side] || []).push(name); } };
	LUCKY.forEach(([k, name])=>put(good, sideOf(d.side[k]), name));
	put(bad, sideOf(d.chong[3]), '日煞');
	put(bad, sideOf(d.year['太岁']), '太岁');
	put(bad, sideOf(d.year['岁破']), '岁破');
	const three = SANSHA_BY_JU[`${d.ju}`.charAt(0)] || [];
	items(`${d.year['三煞'] || ''}`.replace(/（.*$/, '')).forEach((name, i)=>put(bad, three[i] ? sideOfGong(ZHI_TO_GONG[three[i]]) : sideOf(name), name.slice(0, 2)));
	put(bad, sideOf(d.year['五黄']), '五黄');
	const dig = d.noDig.map(sideOf);
	const rows = SIDES.concat(bad['中宫'] || dig.indexOf('中宫') >= 0 ? [['中宫', '']] : []).map(([side, gua])=>[word(side), gua, list(good[side] || []), list(bad[side] || []), dig.indexOf(side) >= 0 ? word('忌') : '']);
	return trimTable(table(['方位', '卦', '吉神', '凶煞', '动土'], rows));
}

// 十三时辰:时冲哪个生肖由时支推出;看的正是今天,就标出此刻那一个时辰
function hourTable(d, now){
	const t = now ? nowParts(now) : null;
	const day = parseYmd(d.date.ymd);
	const today = t && day && t.y === day.y && t.m === day.m && t.d === day.d;
	const clock = t ? `${`${t.h}`.padStart(2, '0')}:${`${t.mi}`.padStart(2, '0')}` : '';
	return table(['时辰', '时段', '冲', '吉凶', '宜'], d.hours.map((r)=>{
		const [from, to] = `${r[1] || ''}`.split('-');
		const c = clashOf(`${r[0] || ''}`.charAt(1));
		const row = [gzCell(r[0]), raw(`${from}–${to}`), word(animalOf(c)), luckCell(r[2]), list(items(r[3]))];
		return today && clock >= from && clock <= to ? row.map((x)=>(isBlankCell(x) ? x : strong(x))) : row;
	}));
}

export const dayHead = (d)=>some([
	{ k: '公历', top: true, v: dateCell(d.date) },
	{ k: '农历', top: true, v: d.lunar },
	{ k: '干支', v: pillarsCell(d.pillars) },
	{ k: '生肖', v: d.animal },
	{ k: '节日', v: list(d.fest) },
]);
const seasonItems = (d)=>[
	{ k: '节气', v: d.jieqi ? join([d.jieqi, d.jieqiAt ? raw(d.jieqiAt) : ''], ' ') : '' },
	{ k: '物候', v: d.season['物候'] }, { k: '月相', v: d.season['月相'] }, { k: '六曜', v: d.season['六曜'] }, { k: '数九', v: d.season['数九'] }, { k: '三伏', v: d.season['三伏'] },
];
// 值日诸神:名目、值、所属、吉凶
const officers = (d)=>[
	['建除', d.jian[1], '', luckCell(d.jian[2])],
	['黄黑道', d.shen[1], word(d.shen[2]), luckCell(d.shen[3])],
	['二十八宿', d.xiu[1], word(FOUR[d.xiu[2]] || d.xiu[2]), d.xiu[4] ? join([luckCell(d.xiu[3]), mute(`两分法作${d.xiu[4]}`)], ' · ') : luckCell(d.xiu[3])],
	['紫白九星', d.star, '', ''],
	['乌兔九星', d.wutu[1], d.wutu[2] ? join([{ k: 'text', v: `${d.wutu[2]}宫` }, d.wutu[4]], ' · ') : '', luckCell(d.wutu[3])],
	['日纳音', d.nayin, '', ''],
].filter((r)=>r[1]);
const yijiItems = (d)=>[{ k: '宜', v: d.yi.length ? strong(list(d.yi)) : NONE }, { k: '忌', v: d.ji.length ? list(d.ji) : NONE }];
function sideItems(d){
	const c = d.chong;
	return [
		{ k: '日冲', v: c[1] ? join([c[1], gzCell(c[2])], ' ') : d.side['冲煞'] || '' },
		{ k: '日煞', v: c[3] ? sideOf(c[3]) : '' },
		{ k: '胎神', v: d.tai ? join(d.tai.split(/\s+/), ' ') : '' },
		{ k: '日禄', v: d.lu },
		{ k: '三煞', v: d.ju ? join([d.ju, list((SANSHA_BY_JU[d.ju.charAt(0)] || []).map(gzCell))], ' · ') : '' },
		{ k: '太岁', v: d.taisui ? gzCell(d.taisui) : '' }, { k: '岁破', v: d.suipo ? gzCell(d.suipo) : '' },
	];
}
const spirits = (d)=>[{ k: '吉神宜趋', v: list(d.good) }, { k: '凶煞宜忌', v: list(d.bad) }];

export function daySections(d, now){
	return [
		section('yiji', 'chart', '宜忌', kvs(yijiItems(d)), { from: [YIJI], lead: true }),
		section('shichen', 'chart', '时辰吉凶', hourTable(d, now), { from: [SHICHEN] }),
		section('zhiri', 'chart', '值日诸神', trimTable(table(['项', '值', '所属', '吉凶'], officers(d))), { from: [ZHIRI] }),
		section('fangwei', 'chart', '冲煞与方位', [sideTable(d), kvs(sideItems(d))], { from: [FANGWEI, LIUNIAN] }),
		section('shensha', 'pattern', '吉神凶煞', kvs(spirits(d)), { from: [SHENSHA] }),
		section('pengzu', 'pattern', '彭祖百忌', kvs(d.pengzu.map(taboo)), { from: [PENGZU] }),
		section('shiling', 'pattern', '时令', kvs(seasonItems(d)), { from: [SHILING, INFO] }),
	];
}
// 附在别页后面的一日:名目都收进一段键值,时辰与方位各一张表,表名带上日期,拆开排也不会认错是哪一天
export function dayDigest(d, now){
	const day = raw(d.date.ymd.replace(/^-?\d+-/, ''));
	return [
		kvs(dayHead(d).filter((it)=>it.k !== '公历').concat(yijiItems(d), seasonItems(d))),
		subhead(join([day, '值日诸神'], ' ')), kvs(officers(d).map((r)=>({ k: r[0], v: join(r.slice(1), ' · ') })).concat(spirits(d), d.pengzu.map(taboo))),
		subhead(join([day, '时辰吉凶'], ' ')), hourTable(d, now),
		subhead(join([day, '冲煞与方位'], ' ')), sideTable(d), kvs(sideItems(d)),
	];
}

// 「婚嫁：2026-05-15(9)、…」→ 一行一日、一列一事,格里是分
export function yearBest(s){
	const ls = s.kvs(BANG).filter((it)=>/\d\(\d+\)/.test(it.v));
	if(!ls.length){ return null; }
	const best = {};
	ls.forEach((it, i)=>items(it.v).forEach((x)=>{ const m = x.match(/^(\S+?)\((-?\d+)\)$/); if(m){ (best[m[1]] = best[m[1]] || [])[i] = Number(m[2]); } }));
	const days = Object.keys(best).sort((a, b)=>{ const x = parseYmd(a); const y = parseYmd(b); return x.y - y.y || x.m - y.m || x.d - y.d; });
	const year = (s.lines(BANG)[0] || '').match(/^年份：(\S+)/);
	return section('nianbang', 'timeline', year ? join([raw(year[1]), '年度吉日'], ' ') : '年度吉日', table(['日期'].concat(ls.map((it)=>it.k)), days.map((d)=>[raw(d)].concat(ls.map((_, i)=>(best[d][i] === undefined ? '' : num(best[d][i]))))), { aligns: ['left'].concat(ls.map(()=>'right')) }), { from: [BANG], level: 'full' });
}

// 口径:交节当日历书与按时刻排的盘不一样,必须写明;合参一条是用法
export const dayNotes = (d, s)=>[
	{ k: '月柱', v: d && d.monthNote },
	{ k: '合参', v: s.lines(FANGFA).some((l)=>/坐向、主事年命/.test(l)) ? '宜忌须与坐向、主事年命合参，忌逢关键凶煞' : '' },
	{ k: '年度吉日', v: s.has(BANG) ? '格内为得分，不含敏感事项，各事取前十二日' : '' },
];

export function buildHuangliDoc(snap, { now } = {}){
	const d = readDay(snap);
	if(!d){ return null; }
	return {
		key: 'huangli', tech: '老黄历', title: '老黄历', termNotes: true, head: dayHead(d),
		sections: daySections(d, now).concat([
			yearBest(snap),
			section('koujing', 'glossary', '计算口径', kvs(dayNotes(d, snap)), { from: [INFO, FANGFA] }),
		]).filter(Boolean),
	};
}
