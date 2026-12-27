// 太乙 · 导出文档。十六宫一宫一行(神将、十二神、八门、旺衰、金函门星都落到宫上);主客定三算并成一张;断语集中一表。三式合一的太乙部分用同一套零件。
import { raw, gz, list, join, table, kvs, section, trimTable, isBlankCell, quoteText } from '../cells';
import { enT2s } from '../../../scriptConvert/enT2s';
import { solarCell, whenCell } from '../castInfo';
import { fullAge, parseYmd, nowParts } from '../nowInfo';
import { ZHI } from '../ganzhi';
import { infoHead, restSections } from './kit';

// 计算服务给的断语是繁体:中文版在这里换成简体(繁體版再由界面那一道换回去),英日两版仍按原句查译文
export const taiyiZh = (s)=>enT2s(`${s}`).replace(/筭/g, '算').replace(/尅/g, '克').replace(/闗/g, '关');
const S = taiyiZh;

const RING = ['子', '丑', '艮', '寅', '卯', '辰', '巽', '巳', '午', '未', '坤', '申', '酉', '戌', '乾', '亥', '中'];
// 太乙九宫:乾一起,与洛书数不同
const NINE = { 子: ['坎', 8], 艮: ['艮', 3], 卯: ['震', 4], 巽: ['巽', 9], 午: ['离', 2], 坤: ['坤', 7], 酉: ['兑', 6], 乾: ['乾', 1], 中: ['中', 5] };
const BY_GUA = Object.keys(NINE).reduce((a, k)=>({ ...a, [NINE[k][0]]: k }), {});
const BY_NUM = Object.keys(NINE).reduce((a, k)=>({ ...a, [NINE[k][1]]: k }), {});
const LONG = { 主大: '主大将', 主参: '主参将', 客大: '客大将', 客参: '客参将', 定大: '定大将', 定参: '定参将' };
const DOOR = { 休: '休门', 生: '生门', 伤: '伤门', 杜: '杜门', 景: '景门', 死: '死门', 惊: '惊门', 开: '开门' };
const isZhi = (p)=>ZHI.includes(p);
// 流派改了某几样、计算服务没有重推的条:注明从格子里取出来,同一种注明并成一行放在表下
const KEPT = /〔按底盘推出；所选流派改了(.+?)，此条未重推〕/;
const bare = (v)=>`${v || ''}`.replace(KEPT, '');
function baseNote(rows){
	const by = {};
	rows.forEach(([k, v])=>{ const m = `${v || ''}`.match(KEPT); if(m && !(by[m[1]] || []).includes(k)){ by[m[1]] = (by[m[1]] || []).concat(k); } });
	return kvs(Object.keys(by).map((what)=>({ k: '沿用底盘', v: list(by[what]), hint: `所选流派改了${what}，未重推` })));
}
export const tyGong = (p)=>(NINE[p] ? join([isZhi(p) ? gz(p) : '', `${NINE[p][0]}${NINE[p][1]}宫`], ' ') : (isZhi(p) ? gz(p) : p || ''));
const none = (v)=>(/^(无|無|—|-|关闭)?$/.test(`${v || ''}`.trim()) ? '' : v);
// 「坤宫（7）」→ 坤
const placeOf = (v)=>(`${v || ''}`.match(/^(.)[宫宮]?（?\(?\d*/) || [])[1] || '';
// 「数理」方括号里:一组标签
const tags = (v)=>list(`${v || ''}`.split('、').filter(Boolean));

export function taiyiFacts(snap, of = (t)=>t){
	const P = of('太乙盘');
	if(!snap.has(P)){ return null; }
	const kv = (k)=>snap.kv(P, k);
	const line = (re)=>{ const l = snap.lines(P).map((x)=>x.match(re)).filter(Boolean)[0]; return l || []; };
	const marks = {};
	snap.kvs(of('十六宫标记')).forEach(({ k, v })=>{ if(RING.includes(k)){ marks[k] = none(v) ? v.split('、').map((x)=>LONG[x] || x) : []; } });
	const eye = line(/^文昌：(\S+) 始[击擊]：(\S+) 定目：(\S+)/);
	const cal = line(/^主算：(\S+) 客算：(\S+) 定算：(\S+)/);
	if(!cal.length || !Object.keys(marks).length){ return null; }
	const god = line(/^太岁：(\S+) 合神：(\S+) 计神：(\S+)/);
	const at = (n)=>RING.find((p)=>(marks[p] || []).includes(n)) || '';
	const shuli = line(/^数理\(主\/客\/定算\)：主\[(.*?)\] 客\[(.*?)\] 定\[(.*?)\]/);
	const T = of('八门与宿曜');
	const dist = (k)=>{ const out = {}; S(snap.kv(T, k)).split('、').forEach((x)=>{ const m = x.match(/^(\d)(.)$/); if(m && BY_NUM[m[1]]){ out[BY_NUM[m[1]]] = m[2]; } }); return out; };
	const mirror = S(snap.kv(T, '金函玉镜'));
	const pick = (name)=>{ const out = {}; ((mirror.match(new RegExp(`${name}：([^；]+)`)) || [])[1] || '').split('、').forEach((x)=>{ const p = BY_GUA[x.charAt(0)]; if(p){ out[p] = x.slice(1); } }); return out; };
	const twelve = {};
	S(snap.kv(of('十二神'), '太乙当时法')).split('、').forEach((x)=>{ if(isZhi(x.charAt(0))){ twelve[x.charAt(0)] = x.slice(1); } });
	return {
		kv, marks, at, twelve, door: dist('八门分布'), power: dist('八宫旺衰'), jinDoor: pick('门'), jinStar: pick('星'),
		eye: { 主: eye[1] || '', 客: eye[2] || '', 定: eye[3] || '' }, cal: { 主: cal[1], 客: cal[2], 定: cal[3] }, god: { 太岁: god[1] || '', 合神: god[2] || '', 计神: god[3] || '' },
		shuli: { 主: shuli[1] || '', 客: shuli[2] || '', 定: shuli[3] || '' },
		home: placeOf(kv('太乙')),
	};
}

// 英文词长短悬殊,自动分栏会把首栏挤成四行:栏数齐全时按给定的比例分
const enWide = (t, widths)=>(t.headers.length === widths.length ? { ...t, en: [{ ...t, widths }] } : t);
export function ringTable(f, { empty = false } = {}){
	const rows = RING.filter((p)=>empty || (f.marks[p] || []).length || f.twelve[p] || f.door[p]).map((p)=>[tyGong(p), list(f.marks[p] || []), f.twelve[p] || '', DOOR[f.door[p]] || '', f.power[p] || '', DOOR[f.jinDoor[p]] || '', f.jinStar[p] || '']);
	return enWide(trimTable(table(['宫', '神将', '十二神', '八门', '旺衰', '金函门', '金函星'], rows), [0, 1]), [13, 31, 14, 13, 13, 8, 8]);
}

export function countTable(f, snap, of){
	const D = of('主客定算');
	const rows = [['主', '主大将', '主参将', '文昌'], ['客', '客大将', '客参将', '始击'], ['定', '定大将', '定参将', '定目']].map(([w, a, b, eye])=>{
		const say = `${snap.kv(D, `${w}算`)}`.replace(/^\d+(?:；|$)/, '').replace(/^\d+（(按所选流派重算)）$/, '$1');
		return [`${w}方`, f.cal[w], join([eye, tyGong(f.eye[w])], ' · '), tyGong(f.at(a)), tyGong(f.at(b)), tags(f.shuli[w]), say];
	});
	return enWide(trimTable(table(['方', '算', '目', '大将', '参将', '数理', '算之所主'], rows), [0, 1]), [9, 6, 17, 12, 12, 22, 22]);
}

// 「文昌囚(与太乙同宫…)；主大将囚(…)」:释义相同的并成一条
export function gejuTable(f){
	const out = [];
	`${f.kv('格局')}`.replace(/([^()；]+)\(((?:[^()]|\([^()]*\))*)\)/g, (x, n, t)=>{
		const hit = out.find((y)=>y.t === t);
		if(hit){ hit.n.push(n); }else{ out.push({ n: [n], t }); }
		return '';
	});
	return out.length ? table(['格局', '主'], out.map((x)=>[list(x.n), x.t])) : null;
}

// 断语:一法一行;以算多少占胜负的一句挨着主客胜负
export function verdictTable(f, snap, of){
	const D = of('断法');
	const rows = [['主客胜负', f.kv('主客胜负')]];
	const src = snap.kvs(D).filter((x)=>none(x.v)).map(({ k, v })=>({ k, v: bare(v), all: v }));
	src.forEach(({ k, v })=>{ if(k === '胜负'){ rows.splice(1, 0, ['多少占胜负', v]); }else{ rows.push([k, /主事$/.test(k) ? list(v.replace(/。(?=[君臣民五天地值直][基福乙符][與与])/g, '。\n').split('\n'), ' ') : v]); } });
	const fen = `${f.kv('分野占')}`.match(/^太乙临\d?(.)·(..)\((..)·(..?)\)·主象(.+?)(?:；始击临(..))?$/);
	if(fen){ rows.push(['分野', list([join(['太乙', fen[2], fen[3], fen[4]], ' · '), fen[5], fen[6] ? join(['始击', fen[6]], ' · ') : ''].filter(Boolean), '；')]); }
	const hui = `${f.kv('厄会')}`;
	if(none(hui)){ rows.push(['厄会', list(hui.split('、'))]); }
	return [enWide(table(['断法', '断语'], rows.filter((r)=>!isBlankCell(r[1]))), [26, 74]), baseNote(src.map(({ k, all })=>[k === '胜负' ? '多少占胜负' : k, all]))];
}

const mansion = (v)=>(v ? `${S(v)}宿`.replace(/宿宿$/, '宿') : '');
export function mansionTable(snap, of){
	const T = of('八门与宿曜');
	const src = ['值日宿', '太岁宿', '太岁宿断', '始击宿', '始击宿断', '始击预测'].map((k)=>[k, snap.kv(T, k)]);
	const g = (k)=>bare(src.find((x)=>x[0] === k)[1]);
	const rows = [['值日宿', mansion(g('值日宿')), ''], ['太岁宿', mansion(g('太岁宿')), g('太岁宿断')], ['始击宿', mansion(g('始击宿')), g('始击宿断')], ['始击落宫', '', g('始击预测')]];
	const ok = rows.filter((r)=>r[1] || r[2]);
	return ok.length ? [table(['宿曜', '宿', '断'], ok), baseNote(src.map(([k, v])=>[k === '始击预测' ? '始击落宫' : k.replace(/断$/, ''), v]))] : null;
}
export function baseTable(f){
	const rows = [];
	`${f.kv('诸神之算')}`.replace(/(..)算(\d+)\[(.*?)\]/g, (x, n, v, t)=>{ rows.push([n, tyGong(f.at(n)), v, tags(t)]); return ''; });
	return rows.length ? table(['神', '宫', '算', '数理'], rows) : null;
}
export function armyTable(snap, of){
	const src = snap.kvs(of('七大兵法')).filter((x)=>none(x.v));
	return src.length ? [table(['兵法', '宫'], src.map(({ k, v })=>[k, tyGong(bare(v))])), baseNote(src.map(({ k, v })=>[k, v]))] : null;
}
export function epochItems(f){
	const xian = `${f.kv('限运')}`.match(/^大限太乙临(.)\((.+?)\)、小限文昌临(.)\((.+?)\)、二限大游(\S*?)\/小游(\S*)$/);
	const nayin = `${f.kv('纳音')}`.match(/^(.柱) (..)·(.+)$/);
	const he = `${f.kv('合神六合')}`.match(/六合(.)$/);
	return [
		// 时计、日计的太岁神随时支、日支走,岁名却是当年的,不能写在一处
		{ k: '太岁', v: gz(f.god.太岁) },
		{ k: '岁名', v: f.kv('太岁古名') },
		{ k: '合神', v: he ? join([gz(f.god.合神), `与${he[1]}六合`], ' · ') : gz(f.god.合神) },
		{ k: '计神', v: gz(f.god.计神) },
		{ k: '纳音', v: nayin ? join([nayin[1], gz(nayin[2]), nayin[3]], ' ') : f.kv('纳音') },
		...(xian ? [{ k: '大限', v: join(['太乙', tyGong(xian[1]), xian[2]], ' · ') }, { k: '小限', v: join(['文昌', tyGong(xian[3]), xian[4]], ' · ') }, { k: '二限', v: list([join(['大游', tyGong(BY_NUM[xian[5].charAt(0)])], ' · '), join(['小游', tyGong(BY_NUM[xian[6].charAt(0)])], ' · ')]) }] : []),
	].filter((x)=>!isBlankCell(x.v));
}
export const tyBasis = (snap, of, P)=>{
	const kv = (k)=>snap.kv(P, k);
	const src = S(kv('古法出处'));
	return [
		{ k: '古法公式', v: none(kv('古法公式')) && kv('古法公式') !== '命法不适用' ? list([S(kv('古法公式')), src && S(src).replace(/[《》]/g, '') !== S(kv('古法公式')) ? src : ''].filter(Boolean)) : '' },
		{ k: '流派覆盖', v: none(kv('流派覆盖')) ? list(kv('流派覆盖').replace(/（其余从盘）$/, '').split('；'), '；') : '', hint: /（其余从盘）$/.test(kv('流派覆盖')) ? '其余从盘' : '' },
	];
};

// 命法:十二命宫、行限逐支一行;此刻按虚岁落在哪一限
const spans = (v)=>S(v).split('、').map((x)=>x.match(/^(\d+)-(\d+)：(.)$/)).filter(Boolean).map((m)=>({ a: Number(m[1]), b: Number(m[2]), z: m[3] }));
function lifeBlocks(snap, now){
	const L = '命宫行限';
	const life = snap.kvs('命法').filter((x)=>x.k !== '性别');
	const sky = {};
	S(snap.kv(L, '天盘')).split('、').forEach((x)=>{ if(x.length === 2){ sky[x.charAt(0)] = x.charAt(1); } });
	const house = {};
	S(snap.kv(L, '十二命宫')).split('、').forEach((x)=>{ const m = x.match(/^(.)(.+)$/); if(m){ house[m[1]] = m[2]; } });
	const y9 = spans(snap.kv(L, '阳九行限'));
	const b6 = spans(snap.kv(L, '百六行限'));
	const birth = parseYmd(snap.kv('起盘信息', '日期').replace(/^(\d+)年(\d+)月(\d+)日.*$/, '$1-$2-$3'));
	const age = birth && now ? nowParts(now).y - birth.y + 1 : null;
	const full = birth && now ? fullAge(birth, now) : null;
	const span = (l, z)=>{ const x = l.find((y)=>y.z === z); return x ? { k: 'raw', v: `${x.a}–${x.b}`, ...(age >= x.a && age <= x.b ? { strong: true } : {}) } : ''; };
	const on = (l)=>{ const x = age ? l.find((y)=>age >= y.a && age <= y.b) : null; return x ? join([gz(x.z), house[x.z] || '', raw(`${x.a}–${x.b}`)], ' ') : ''; };
	const start = Math.max(0, ZHI.findIndex((z)=>house[z] === '命宫'));
	const ring = ZHI.slice(start).concat(ZHI.slice(0, start));
	const gua = (v)=>`${S(v)}`.replace(/[\u4dc0-\u4dff]/g, '').replace(/^(.+?)卦?$/, '$1卦');
	return {
		now: full === null || !house.子 ? null : section('cike', 'now', '此刻', kvs([{ k: '虚岁', v: raw(`${age}`) }, { k: '阳九行限', v: on(y9) }, { k: '百六行限', v: on(b6) }], { variant: 'now' }), { from: [L] }),
		life: life.length ? section('mingfa', 'chart', '命法', kvs(life.map(({ k, v })=>({ k, v: /卦$/.test(k) ? gua(v) : tyGong(S(v)) }))), { from: ['命法'] }) : null,
		houses: Object.keys(house).length ? section('minggong', 'timeline', '十二命宫与行限', trimTable(table(['宫', '支', '天盘', '阳九行限', '百六行限'], ring.map((z)=>[house[z] || '', gz(z), gz(sky[z] || ''), span(y9, z), span(b6, z)]))), { from: [L] }) : null,
	};
}

const USED = ['起盘信息', '太乙盘', '起盘', '命法', '命宫行限', '太乙诸神', '风游', '主客定算', '八门与宿曜', '十二神', '断法', '七大兵法', '博弈', '十六宫标记'];
export function gameSection(snap, title){
	const said = snap.kvs(title).map((x)=>x.v).join('；');
	const v = bare(said);
	const items = v.split('；').map((x)=>x.match(/^([^：]{2,14})：(.+)$/)).filter(Boolean).map((m)=>({ k: S(m[1]), v: /^[旺相胎沒死囚休廢]$/.test(m[2]) ? S(m[2]) : m[2] }));
	const tail = v.split('；').filter((x)=>!/^[^：]{2,14}：/.test(x)).join('；');
	return items.length ? section('boyi', 'detail', '博弈分析', [kvs(items.concat(tail ? [{ k: '说明', v: tail }] : [])), baseNote([['博弈分析', said]])], { from: [title] }) : null;
}

export function buildTaiyiDoc(snap, { now, level = 'curated' } = {}){
	const of = (t)=>t;
	const f = taiyiFacts(snap, of);
	if(!f){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const pillars = `${info('干支')}`.split(/\s+/).map((x)=>x.replace(/^[年月日时]/, '')).filter(Boolean);
	const jie = snap.lines('起盘信息').filter((l)=>/^\S+[前后]第\d+天$/.test(l))[0] || '';
	const ju = `${f.kv('局式')}`.match(/^(.+?)（(.*)）$/) || [];
	const kook = S(snap.kv('起盘', '局式') || snap.kv('起盘', '命局'));
	const accum = (kook.match(/积([年月日时])数/) || [])[1];
	const win = `${f.kv('主客胜负')}`.match(/^(.+?) — /);
	const life = lifeBlocks(snap, now);
	const dateText = info('日期').replace(/^(\d+)年(\d+)月(\d+)日(\d+)[时時](\d+)分.*$/, (m, y, mo, d, h, mi)=>`${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')} ${h.padStart(2, '0')}:${mi.padStart(2, '0')}`);
	const base = infoHead(snap, { skip: snap.kvs('起盘信息').map((x)=>x.k).filter((k)=>!/^(日期|真太阳时)$/.test(k)) });
	// 命法一路的日期写成「1990年5月18日10時0分」
	if(!base.some((x)=>x.k === '时刻')){ base.length = 0; base.push({ k: '时刻', top: true, v: whenCell(dateText) }, { k: '真太阳时', v: solarCell(info('真太阳时'), dateText) }); }
	const sexOf = info('命式') || info('命法');
	const sex = /^坤造|女$/.test(sexOf) ? '女' : (sexOf ? '男' : '');
	const head = base.concat([
		{ k: '农历', top: true, v: info('农历') },
		{ k: '四柱', v: join(pillars.slice(0, 4).map((x, i)=>({ k: 'gzu', v: x, u: '年月日时'.charAt(i) })), ' ') },
		{ k: '节气', v: jie },
		{ k: '计式', v: info('起盘方式') },
		{ k: '局', v: ju[1] ? list([ju[1], ju[2]], ' · ') : f.kv('局式') },
		{ k: '纪元', v: f.kv('纪元') || info('太乙纪元') },
		{ k: '积数', v: f.kv('积数') && accum ? join([raw(f.kv('积数')), `积${accum}`], ' · ') : raw(f.kv('积数')) },
		{ k: '五子元局', v: S(snap.kv('起盘', '五子元局')) || f.kv('五子元') },
		{ k: '太乙', v: tyGong(f.home) },
		{ k: '主客胜负', v: win ? win[1] : '' },
		{ k: '值使门', v: f.kv('值使门') },
		{ k: '年号', v: none(info('历史年号')) ? quoteText(S(info('历史年号')), { plain: true, ink: true }) : '' },
		{ k: '性别', v: sex },
	]);
	const ring = section('shiliugong', 'chart', '十六宫', ringTable(f), { from: ['十六宫标记', '太乙诸神', '风游', '十二神', '八门与宿曜'] });
	const count = section('zhuke', 'chart', '主客定算', countTable(f, snap, of), { from: ['主客定算', '太乙盘'] });
	const geju = section('geju', 'pattern', '格局', gejuTable(f), { from: ['太乙盘', '太乙诸神'] });
	const verdict = section('duanfa', 'pattern', '断法', verdictTable(f, snap, of), { from: ['断法', '太乙盘'] });
	const star = section('suyao', 'detail', '宿曜', mansionTable(snap, of), { from: ['八门与宿曜'] });
	const bases = section('zhushen', 'detail', '诸神之算', baseTable(f), { from: ['太乙盘'] });
	const epoch = section('jiyuan', 'detail', '太岁与限运', kvs(epochItems(f).concat([{ k: '阳九', v: tyGong(S(snap.kv('起盘', '阳九'))) }, { k: '百六', v: tyGong(S(snap.kv('起盘', '百六'))) }])), { from: ['太乙盘', '起盘'] });
	const army = section('bingfa', 'detail', '七大兵法', armyTable(snap, of), { level: 'full', from: ['七大兵法'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs(tyBasis(snap, of, '太乙盘').concat([
		{ k: '时间基准', v: info('时间基准') }, { k: '换日', v: info('换日') }, { k: '年月计交界', v: info('年月计交界') }, { k: '日计积日', v: info('日计积日') },
		{ k: '分柱', v: level === 'full' ? gz(S(snap.kv('起盘', '干支') || snap.kv('起盘', '出生干支')).split('、')[4] || '') : '' },
	])), { from: ['起盘信息', '太乙盘'] });
	return {
		key: 'taiyi', tech: '太乙', title: info('起盘方式') === '太乙命法' ? '太乙命法' : '太乙', termNotes: true, head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [life.now, ring, count, life.life, geju, verdict, life.houses, star, bases, epoch, army, gameSection(snap, '博弈')].concat(restSections(snap, USED), [basis]).filter(Boolean),
	};
}

