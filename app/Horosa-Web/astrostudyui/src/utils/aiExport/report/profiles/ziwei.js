// 紫微斗数 · 导出文档。十二宫一宫一行;四化按生年、命宫、大限、流年分层列出落宫;大限与流年标出此刻。
import { ZW_SIHUA_SCHOOL_LABELS, sihuaTableFor } from '../../../../constants/ZWConst';
import { getFlowStars, getDouJun, ziweiFlowYearOfDate } from '../../../../components/ziwei/ZiWeiHelper';
import { STARS_BOSI, STARS_TAISUI, STARS_JIANG, XIAOXIAN_START } from '../../../../components/ziwei/data/ziweiTables';
import { xiaoxianClockwiseFor } from '../../../../components/ziwei/ziweiCore';
import { ZWEngineOptions } from '../../../../components/ziwei/ziweiOptions';
import { Solar, Lunar } from 'lunar-javascript';
import { raw, gz, num, list, join, stage, strong, table, kvs, bullets, subhead, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { GAN, ZHI, yearGanzhi } from '../ganzhi';
import { parseYmd, nowParts, fullAge, ymdText } from '../nowInfo';
import { infoHead, periodBar, restSections } from './kit';
import { SPARE, nowBlocks } from './ziweiKit';

const HUA = ['禄', '权', '科', '忌'];
const MAIN = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
const HELP = ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存', '天马'];
const HARM = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];
const MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
// 流曜次序与盘面同;流火、流铃、流鸾、流喜只在开关打开时有
const FLOW = ['流禄', '流羊', '流陀', '流魁', '流钺', '流昌', '流曲', '流马', '流火', '流铃', '流鸾', '流喜'];
// 正月建寅,年干定正月之干
const MONTH_STEM = { 甲: 2, 己: 2, 乙: 4, 庚: 4, 丙: 6, 辛: 6, 丁: 8, 壬: 8, 戊: 0, 癸: 0 };
const mod = (n, k)=>((n % k) + k) % k;
const zhiAt = (z, n)=>ZHI[mod(ZHI.indexOf(z) + n, 12)];
const splitOut = (s)=>`${s || ''}`.replace(/（[^（）]*）|\([^()]*\)/g, (x)=>x.replace(/、/g, '\u0001')).split('、').map((x)=>x.replace(/\u0001/g, '、').trim()).filter((x)=>x && x !== '无');
const palaceName = (s)=>(/[宫宮]$/.test(s) ? s : `${s}宫`);
const shortName = (s)=>(/^命/.test(s) ? s : `${s || ''}`.replace(/宫$/, ''));
const bareName = (s)=>`${s || ''}`.replace(/宫$/, '');   // 英文里宫名不带 Palace,一格一行放得下

// 「天同（生年忌）·旺」→ 星名、四化、庙旺
function starOf(text){
	const m = text.match(/^([^（·]+)(?:（(.+?)）)?(?:·(.+))?$/);
	return m ? { name: m[1].trim(), tags: m[2] ? m[2].split(/[，,]/).map((x)=>x.trim()).filter(Boolean) : [], light: m[3] || '' } : { name: text, tags: [], light: '' };
}
const withLight = (s)=>(s.light ? `${s.name} ${s.light}` : s.name);
const withLightEn = (s)=>(s.light ? join([s.name, s.light], '\u00a0·\u00a0') : s.name);   // 英文第一次出现要附原文,星名单独成格;星名与庙旺不拆到两行

// 博士、将前、岁前三组十二神混在星曜里,有几个名字两组都有(官符、小耗、病符、大耗),按各组起点的次序认
function spiritRings(houses, yearZhi){
	const at = (name)=>(houses.find((h)=>h.stars.some((s)=>s.name === name)) || {}).zhi || '';
	const has = (z, name)=>(houses.find((h)=>h.zhi === z) || { stars: [] }).stars.some((s)=>s.name === name);
	const ring = (start, names, step)=>{ const out = {}; if(start){ names.forEach((n, i)=>{ const z = zhiAt(start, i * step); if(has(z, n)){ out[z] = n; } }); } return out; };
	const doc = at('博士');
	const step = doc && has(zhiAt(doc, 1), '力士') ? 1 : -1;
	const jiang = {};
	const table0 = STARS_JIANG[yearZhi] || {};
	Object.keys(table0).forEach((n)=>{ if(has(table0[n], n)){ jiang[table0[n]] = n; } });
	return { bo: ring(doc, STARS_BOSI, step), jiang, sui: ring(yearZhi, STARS_TAISUI, 1) };
}

// 一段格局:名、类、断语、条件、出处
function patternsOf(lines){
	const out = [];
	lines.forEach((l)=>{
		const c = l.match(/^(成局条件|破格条件)\((.+?)\)：(.+)$/);
		const s = l.match(/^出处：(.+)$/);
		const last = out[out.length - 1];
		if(c && last){ last[c[1] === '成局条件' ? 'need' : 'fail'] = `${c[2]}：${c[3].replace(/\s+/g, ' ').trim()}`; return; }
		if(s && last){ last.src = s[1]; return; }
		if(/^亮度条件/.test(l) && last){ last.more = l; return; }
		const m = l.match(/^(.+?)（(.*?)）：(.*)$/);
		if(m){ out.push({ name: m[1], kind: m[2], say: m[3] }); }
	});
	return out;
}

// [运限]:「◆ 流年：丙午（2026年），命宫【迁移】·对宫【命】」一层一段
function luckLayers(lines){
	const out = [];
	lines.forEach((l)=>{
		const h = l.match(/^◆\s*(.+?)：(.*?)(?:（(.+?)）)?(?:，命宫【(.+?)】·对宫【(.+?)】)?$/);
		if(h){ out.push({ level: h[1], gan: h[2], when: h[3] || '', ming: h[4] || '', opp: h[5] || '', more: [], extra: [] }); return; }
		const cur = out[out.length - 1];
		if(!cur){ return; }
		const kv = l.match(/^(小限|四化|流曜|流年神煞·将前|流年神煞·岁前)：(.+)$/);
		const run = l.match(/^运(.+?)宫?【(.+?)】：(.+)$/);
		if(kv){ cur[kv[1]] = kv[2]; }
		else if(run){ cur.more.push(run.slice(1)); }
		else if(!/^运限三合：$/.test(l)){ cur.extra.push(l); }
	});
	return out;
}

export function buildZiweiDoc(snap, { now, level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const main = snap.table('宫位总览');
	if(!main || !main.rows.length || main.headers.length < 4){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const houses = main.rows.map((r)=>{
		const [name, phase] = r[0].split('·');
		const span = `${r[2]}`.match(/(\d+)\s*[~～-]\s*(\d+)/);
		return { name: name.trim(), phase: phase || '', gz: r[1], gan: `${r[1]}`.charAt(0), zhi: `${r[1]}`.charAt(1), from: span ? Number(span[1]) : null, to: span ? Number(span[2]) : null, stars: splitOut(r[3]).map(starOf), ages: r[4] || '' };
	});
	if(houses.some((h)=>ZHI.indexOf(h.zhi) < 0)){ return null; }
	const first = houses.findIndex((h)=>/^命宫?$/.test(h.name));
	if(first > 0){ houses.push(...houses.splice(0, first)); }   // 从命宫起列
	const houseAt = (z)=>houses.find((h)=>h.zhi === z) || null;
	const nameAt = (z)=>(houseAt(z) || {}).name || '';
	const homeOf = (star)=>(houses.find((h)=>h.stars.some((s)=>s.name === star)) || {}).name || '';
	const life = houses[0];
	const bodyName = (snap.lines('身宫').join('').match(/身宫落(.+?)(?:（|$)/) || [])[1] || '';
	const origin = snap.lines('来因宫').join('、').split('、').map((x)=>x.replace(/（.*$/, '').trim()).filter(Boolean);
	const pillars = info('四柱').split(/\s+/).filter(Boolean);
	const lunarYear = (info('农历').match(/^(..)年/) || [])[1] || '';
	const birthGz = GAN.indexOf(lunarYear.charAt(0)) >= 0 ? lunarYear : (pillars[0] || '');
	const yearGan = info('生年天干') || birthGz.charAt(0);
	const suiZhi = (houses.find((h)=>h.stars.some((s)=>s.name === '岁建')) || {}).zhi || birthGz.charAt(1);
	const rings = spiritRings(houses, suiZhi);
	const wideMarks = (x)=>x.replace(/\(/g, '（').replace(/\)/g, '）').replace(/;/g, '；');
	const setup = splitOut(info('传本设置')).map(wideMarks);

	// ── 四化表随快照里写的流派;与盘上已标的生年四化对不上(自定义表换过)就不往下推
	const school = Object.keys(ZW_SIHUA_SCHOOL_LABELS).find((k)=>ZW_SIHUA_SCHOOL_LABELS[k] === info('四化流派'));
	const huaTable = school ? sihuaTableFor(school) : null;
	const tagged = (tag)=>{ let hit = ''; houses.forEach((h)=>h.stars.forEach((s)=>{ if(s.tags.indexOf(tag) >= 0){ hit = s.name; } })); return hit; };
	const huaOk = !!huaTable && !!huaTable[yearGan] && HUA.every((x, i)=>{ const t = tagged(`生年${x}`); return !t || t === huaTable[yearGan][i]; });
	const fly = (star, w = (x)=>x)=>(star ? join([star, w(homeOf(star)) || '盘中无'], ' → ') : '');
	const huaCells = (gan, tag, w)=>HUA.map((x, i)=>fly(huaOk && huaTable[gan] ? huaTable[gan][i] : (tag ? tagged(`${tag}${x}`) : ''), w));

	// ── 年份与虚岁:以快照里的「公历年-干支」为准,缺这一段就从生年干支推
	const overview = snap.table('运限概览');
	const yearsOf = {};   // 起始虚岁 → [{ y, gz }]
	(overview ? overview.rows : []).forEach((r)=>{ const a = Number((r[0].match(/^\d+/) || [])[0]); yearsOf[a] = r[3].split('、').map((x)=>x.match(/^(-?\d+)-(..)$/)).filter(Boolean).map((m)=>({ y: Number(m[1]), gz: m[2] })); });
	const birth = parseYmd(info('日期'));
	const firstAge = Object.keys(yearsOf).map(Number).filter((a)=>yearsOf[a].length).sort((a, b)=>a - b)[0];
	const birthYear = firstAge !== undefined ? yearsOf[firstAge][0].y - firstAge + 1 : (birth ? [birth.y, birth.y - 1, birth.y + 1].find((y)=>yearGanzhi(y) === birthGz) : undefined);
	const limits = houses.filter((h)=>h.from !== null).sort((a, b)=>a.from - b.from);
	const yearList = (h)=>(yearsOf[h.from] && yearsOf[h.from].length ? yearsOf[h.from] : (birthYear > 0 ? Array.from({ length: h.to - h.from + 1 }, (_, i)=>({ y: birthYear + h.from - 1 + i, gz: yearGanzhi(birthYear + h.from - 1 + i) })) : []));
	const yearSpan = (h)=>{ const l = yearList(h); return l.length ? `${l[0].y}~${l[l.length - 1].y}` : ''; };
	const boundary = setup.some((x)=>/^定年界线=立春/.test(x)) ? 'lichun' : 'lunar_1_1';
	// 题头的生年与流年表推出的生年差出一年以上 = 这份快照的题头与盘不是同一人:虚岁与当前大限不能认,整栏不写
	const alive = birth && fullAge(birth, now) !== null && birthYear > 0 && Math.abs(birthYear - birth.y) <= 1;
	const flowYear = alive ? ziweiFlowYearOfDate(now, boundary) : null;
	const age = alive ? flowYear - birthYear + 1 : null;
	const cur = alive ? limits.findIndex((h)=>age >= h.from && age <= h.to) : -1;
	const flowGz = alive ? yearGanzhi(flowYear) : '';
	// 小限:年支定起宫,一岁一宫
	const male = !/女/.test(info('性别'));
	const smallAt = (n)=>{
		const start = XIAOXIAN_START[suiZhi];
		if(!start){ return ''; }
		const forward = xiaoxianClockwiseFor(ZWEngineOptions.xiaoxianMode, male, GAN.indexOf(yearGan) % 2 === 0);
		return zhiAt(start, forward ? n - 1 : 1 - n);
	};
	// 流月:农历月,斗君宫起正月
	const month = (()=>{
		if(!alive){ return null; }
		try{
			const t = nowParts(now);
			const m = Math.abs(Solar.fromYmdHms(t.y, t.m, t.d, t.h, t.mi, 0).getLunar().getMonth());
			const anchor = setup.some((x)=>/^流月=太岁宫/.test(x)) ? flowGz.charAt(1) : (ZHI.indexOf(info('子年斗君')) >= 0 ? getDouJun(info('子年斗君'), flowGz.charAt(1)) : '');
			const stem = GAN[(MONTH_STEM[flowGz.charAt(0)] + m - 1) % 10];
			return anchor ? { name: MONTHS[m - 1], gz: `${stem}${zhiAt('寅', m - 1)}`, zhi: zhiAt(anchor, m - 1) } : null;
		}catch(e){ return null; }
	})();
	const flowStem = setup.some((x)=>/^流年四化=依流年命宫天干/.test(x)) ? (houseAt(flowGz.charAt(1)) || {}).gan : flowGz.charAt(0);
	const curHouse = cur >= 0 ? limits[cur] : null;
	const ageSpan = (h)=>`${h.from}~${h.to}`;
	const luckHint = (h)=>raw([ageSpan(h), yearSpan(h)].filter(Boolean).join(' · '));

	// ── 题头
	const head = infoHead(snap, {
		skip: ['时间算法', '直接时间', '四化流派', '生年天干', '命宫', '命宫天干', '子年斗君', '斗君', '性别', '传本设置', '未生效的排盘设置', '安星时辰', '晚子时双盘', '初一口径年柱', '命局', '四柱', '命主', '身主'],
	}).concat([
		{ k: '命局', v: info('命局') || info('性别') },
		{ k: '四柱', v: join(pillars.map((g)=>gz(g)), ' ') },
		{ k: '命宫', v: gz(life.gz) },
		{ k: '身宫', v: bodyName ? join([bodyName, gz((houses.find((h)=>h.name === bodyName) || {}).gz)], ' ') : '' },
		{ k: '来因宫', v: list(origin.map((n)=>join([n, gz((houses.find((h)=>h.name === n) || {}).gz)], ' '))) },
		{ k: '命主、身主', v: join([info('命主'), info('身主')], ' · ') },
		{ k: '斗君', v: join([gz(info('斗君')), info('子年斗君') ? join(['子年斗君', gz(info('子年斗君'))], ' ') : ''].filter(Boolean), ' · ') },
		{ k: '四化流派', v: info('四化流派') },
	]).filter((it)=>!isBlankCell(it.v));

	// ── 此刻
	const smallNow = alive ? houseAt(smallAt(age)) : null;
	const next = limits[cur + 1];
	const nowRows = (w)=>[
		{ k: '日期', v: raw(ymdText(nowParts(now))), hint: `虚岁 ${age}${SPARE}` },
		{ k: '大限', v: curHouse ? join([w(curHouse.name), gz(curHouse.gz)], ' ') : (limits.length && age < limits[0].from ? '未起限' : ''), hint: curHouse ? luckHint(curHouse) : '' },
		{ k: '流年', v: join([gz(flowGz), w(nameAt(flowGz.charAt(1)))], ' '), hint: raw(`${flowYear}`) },
		{ k: '小限', v: smallNow ? join([w(smallNow.name), gz(smallNow.gz)], ' ') : '' },
		{ k: '流月', v: month ? join([month.name, gz(month.gz), join([w(nameAt(month.zhi)), raw(SPARE)], '')], ' ') : '' },
		{ k: '下一大限', v: next ? join([w(next.name), gz(next.gz)], ' ') : '', hint: next ? luckHint(next) : '' },
	];
	const [nowPaper, nowText] = nowBlocks(nowRows((x)=>x));
	const nowSec = !alive ? null : section('cike', 'now', '此刻', [{ ...nowPaper, en: [nowBlocks(nowRows(bareName))[0]] }, nowText], { from: ['运限概览', '宫位总览'] });

	// ── 四化:一层一行;流曜随干支
	const layers = [
		{ name: '生年', gan: yearGan, tag: '生年' }, { name: '命宫宫干', gan: life.gan, tag: '命宫' },
		...(curHouse ? [{ name: '大限', gan: curHouse.gan, gz: curHouse.gz, live: true }] : []),
		...(alive ? [{ name: '流年', gan: flowStem, gz: flowGz, live: true }] : []),
		...(month ? [{ name: '流月', gan: month.gz.charAt(0), gz: month.gz, live: true }] : []),
	].filter((l)=>GAN.indexOf(l.gan) >= 0 && (huaOk || l.tag));
	const flowOf = (l)=>getFlowStars(l.gz.charAt(0), l.gz.charAt(1), (pillars[3] || '').charAt(1)) || [];
	const live = layers.filter((l)=>l.live && l.name !== '流月');
	const sihuaHead = ['层次', '天干', '化禄', '化权', '化科', '化忌'];
	const sihuaRows = (w)=>layers.map((l)=>[l.name, gz(l.gan)].concat(huaCells(l.gan, l.tag, w)));
	const sihua = section('sihua', 'chart', '四化', [
		{ ...table(sihuaHead, sihuaRows()), en: [table(sihuaHead, sihuaRows(bareName))] },
	], { from: ['宫位总览', '运限概览'] });
	const flowTable = (w)=>trimTable(table(['层次'].concat(FLOW), live.map((l)=>{
		const all = flowOf(l);
		return [join([l.name, gz(l.gz)], ' ')].concat(FLOW.map((n)=>w(nameAt((all.find((x)=>x.name === n) || {}).zhi))));
	})));
	const flow = section('liuyao', 'chart', '大限与流年流曜', live.length ? { ...flowTable(shortName), en: [flowTable(bareName)] } : null, { from: ['运限概览'] });

	// ── 十二宫
	const bookKong = !houses.some((h)=>h.stars.some((s)=>s.name === '地空')) && setup.some((x)=>/^空劫=天空/.test(x));
	const harm = bookKong ? HARM.concat('天空') : HARM;
	const pick = (h, names)=>h.stars.filter((s)=>names.indexOf(s.name) >= 0);
	const known = MAIN.concat(HELP, harm);
	const ringOf = (h)=>[rings.bo[h.zhi], rings.jiang[h.zhi], rings.sui[h.zhi]];
	// 十二神依次排在星曜最后(博士、将前、岁前);与杂曜同名的那一位快照只列一次,留在杂曜里
	const minor = (h)=>{
		const l = h.stars.filter((s)=>known.indexOf(s.name) < 0);
		ringOf(h).reverse().forEach((n)=>{ if(n && l.length && l[l.length - 1].name === n){ l.pop(); } });
		return l;
	};
	const changes = (h)=>list(h.stars.filter((s)=>s.tags.length).map((s)=>`${s.name} ${s.tags.join('、')}`), '；');
	const mark = (h)=>[h.name === bodyName ? '身宫' : '', origin.indexOf(h.name) >= 0 ? '来因宫' : ''].filter(Boolean);
	const title = (h)=>(mark(h).length ? join([h.name, list(mark(h))], ' · ') : h.name);
	const colsA = ['宫位', '干支', '大限', '主星', '辅星', '煞星', '四化', '杂曜'];
	const rowA = (h, w = withLight)=>[title(h), gz(h.gz), h.from === null ? '' : raw(ageSpan(h)), list(pick(h, MAIN).map(w)), list(pick(h, HELP).map(w)), list(pick(h, harm).map(w)), changes(h), list(minor(h).map(w))];
	const colsB = ['长生位', '博士', '将前', '岁前'];
	const rowB = (h)=>[h.phase ? stage(h.phase) : ''].concat(ringOf(h).map((x)=>x || ''));
	const hi = (r, h)=>(curHouse && h.name === curHouse.name ? r.map(strong) : r);
	const palace = section('gongwei', 'chart', '十二宫', trimTable(table(colsA.concat(colsB), houses.map((h)=>hi(rowA(h).concat(rowB(h)), h)), {
		widths: [8, 4.4, 7.4, 9.6, 9.6, 9.6, 17.4, 16, 4.5, 4.5, 4.5, 4.5],
		en: [
			trimTable(table(['宫位', '干支', '大限', '主星', '辅星与煞星', '四化'], houses.map((h)=>hi([title(h), gz(h.gz), h.from === null ? '' : raw(ageSpan(h)), list(pick(h, MAIN).map(withLightEn)), list(pick(h, HELP.concat(harm)).map(withLightEn)), changes(h)], h)))),
			subhead('杂曜与十二神'),
			trimTable(table(['宫位', '杂曜'].concat(colsB), houses.map((h)=>[h.name, list(minor(h).map(withLightEn))].concat(rowB(h))))),
		],
	})), { from: ['宫位总览', '身宫', '来因宫'] });

	// ── 三方四正:对宫隔六位,三合隔四位、八位
	const starsAt = (h)=>{ const l = pick(h, known).map((s)=>{ const t = s.tags.filter((x)=>/^生年/.test(x)).map((x)=>x.slice(2))[0]; return t ? `${s.name}化${t}` : s.name; }); return l.length ? l : ['无主星']; };
	const meetRows = (one)=>houses.map((h)=>[h.name].concat([6, 4, 8].map((n)=>{ const x = houseAt(zhiAt(h.zhi, n)); return x ? one(x) : ''; })));
	const meetHead = ['宫位', '对宫', '三合（官禄位）', '三合（财帛位）'];
	const meet = section('sanfang', 'relation', '三方四正', table(meetHead, meetRows((h)=>join([h.name, list(starsAt(h))], '：')), {
		span: '7,8,12', en: [table(meetHead, meetRows((h)=>`${h.name}：${starsAt(h).join('、')}`), { span: '7,8,12' })],
	}), { from: ['宫位总览'] });

	// ── 格局
	const pats = patternsOf(snap.lines('命中格局'));
	const patTable = trimTable(table(['格局', '类别', '断语'], pats.map((p)=>[p.name, p.kind, p.say])));
	const pattern = section('geju', 'pattern', '格局', pats.length ? { ...patTable, en: [patTable.headers.length === 3 ? { ...patTable, widths: [21, 16, 63] } : patTable] } : null, { from: ['命中格局'] });
	const proof = section('geju2', 'detail', '成格条件', [
		trimTable(table(['格局', '成局条件', '破格条件', '出处'], pats.map((p)=>[p.name, p.need, p.fail, p.src]), { widths: [13, 42, 26, 19] })),
		bullets(pats.map((p)=>p.more).filter((x, i, a)=>x && a.indexOf(x) === i)),
	], { level: 'full', from: ['命中格局'] });

	// ── 十干四化:宫干飞化、大限、流年都查这一张
	const stemTable = (w)=>table(['天干', '宫干相同的宫', '化禄', '化权', '化科', '化忌'], GAN.map((g)=>[gz(g), list(houses.filter((h)=>h.gan === g).map((h)=>w(h.name)))].concat(huaCells(g, '', w))));
	const stems = section('shigan', 'detail', '十干四化落宫', huaOk ? { ...stemTable((x)=>x), en: [stemTable(bareName)] } : null, { from: ['宫位总览'] });

	// ── 大限与流年
	const dateOf = (y)=>{ try{ return boundary === 'lichun' ? `${y}-02-04` : Lunar.fromYmd(y, 1, 1).getSolar().toYmd(); }catch(e){ return `${y}-02-01`; } };
	const bar = birthYear > 0 && limits.length ? periodBar(limits.map((h)=>{ const l = yearList(h); return { name: h.name.replace(/宫$/, ''), from: dateOf(l[0].y), to: dateOf(l[l.length - 1].y + 1), label: ageSpan(h) }; }), now) : null;
	const limitRow = (h, i)=>{ const r = [raw(ageSpan(h)), raw(yearSpan(h)), h.name, gz(h.gz), list(pick(h, MAIN).map(withLight)), i === cur ? '此刻' : '']; return i === cur ? r.map(strong) : r; };
	const limitHead = ['虚岁', '起止年', '宫位', '干支', '主星', '标记'];
	const near = limits.map((h, i)=>({ h, i })).filter(({ i })=>cur < 0 ? i < 5 : i >= cur - 1 && i <= cur + 3);
	const tens = limits.every((h)=>yearList(h).length === 10);
	const cellOf = (h, n)=>{ const y = yearList(h)[n]; const a = h.from + n; return { year: raw(y.y), age: num(a), gz: gz(y.gz), god: nameAt(y.gz.charAt(1)).replace(/宫$/, ''), small: gz((houseAt(smallAt(a)) || {}).gz), now: y.y === flowYear }; };
	const grid = fullDoc && tens && limits.length ? {
		type: 'luckgrid', on: 'paper', current: cur,
		cols: limits.map((h)=>({ no: raw(''), from: raw(yearSpan(h)), gz: gz(h.gz), gods: h.name, age: { k: 'age', v: ageSpan(h) } })),
		rows: Array.from({ length: 10 }, (_, n)=>({ stem: gz(yearList(limits[0])[n].gz.charAt(0)), god: '', cells: limits.map((h)=>cellOf(h, n)) })),
		legend: '每格：左上流年，右上虚岁；中间流年干支；右侧上为流年命宫，下为小限所在宫的干支。',
	} : null;
	const wide = grid ? inText : (b)=>b;
	const longList = table(['虚岁', '宫位', '宫干支', '该限流年'], limits.map((h, i)=>{ const r = [raw(ageSpan(h)), h.name, gz(h.gz), list(yearList(h).map((y)=>join([raw(y.y), gz(y.gz)], '-')))]; return i === cur ? r.map(strong) : r; }));
	const agesOf = (h, at)=>{ const l = []; for(let n = 1; n <= 120; n += 1){ if(at(n) === h.zhi){ l.push(n); } } return raw(l.join(' ')); };
	const ageTable = table(['宫位', '流年到宫（虚岁）', '小限到宫（虚岁）'], houses.map((h)=>[h.name, agesOf(h, (n)=>zhiAt(suiZhi, n - 1)), agesOf(h, smallAt)]));
	const timeline = section('daxian', 'timeline', fullDoc ? '大限、流年与小限' : '大限', fullDoc
		? [bar, grid, wide(longList), wide(ageTable)]
		: [bar, onPaper(table(limitHead.slice(0, 5), near.map(({ h, i })=>limitRow(h, i).slice(0, 5)))), inText(table(limitHead, near.map(({ h, i })=>limitRow(h, i))))], { from: ['运限概览', '宫位总览'] });
	const yearRow = (h, n)=>{ const y = yearList(h)[n]; const a = h.from + n; const r = [raw(y.y), num(a), gz(y.gz), nameAt(y.gz.charAt(1)), nameAt(smallAt(a))]; return y.y === flowYear ? r.map(strong) : r; };
	const yearHead = ['流年', '虚岁', '干支', '流年命宫', '小限命宫'];
	const yearRows = curHouse ? yearList(curHouse).map((_, n)=>yearRow(curHouse, n)) : [];
	const yearsNow = fullDoc || !curHouse ? null : section('liunian', 'timeline', '本限流年', [onPaper(table(yearHead, yearRows)), inText(table(yearHead.concat('标记'), yearRows.map((x, n)=>x.concat(yearList(curHouse)[n].y === flowYear ? '此刻' : ''))))], { from: ['运限概览'] });

	// ── 所选运限
	const chosen = luckLayers(snap.lines('运限'));
	const landed = (s)=>list(splitOut(s).map((x)=>{ const m = x.match(/^(.+?)（(.+?)）$/); return m ? join([m[1], palaceName(m[2])], ' → ') : x; }));
	const picked = section('yunxian', 'timeline', '所选运限', chosen.length ? [
		trimTable(table(['运限', '时段', '干支', '命宫', '对宫', '小限', '四化', '流曜'], chosen.map((c)=>[c.level, c.when, GAN.indexOf(c.gan.charAt(0)) >= 0 ? gz(c.gan) : c.gan, c.ming ? palaceName(c.ming) : '', c.opp ? palaceName(c.opp) : '', (()=>{ const m = `${c['小限'] || ''}`.match(/^(..)（(\d+)虚岁），命宫【(.+?)】$/); return m ? join([gz(m[1]), palaceName(m[3])], ' ') : (c['小限'] || ''); })(), landed(c['四化']), landed(c['流曜'])]))),
		// 选了几个流年就各写一组,带上是哪一年
		...[].concat(...chosen.map((c)=>['流年神煞·将前', '流年神煞·岁前'].filter((k)=>c[k]).map((k)=>kvs([{ k: chosen.filter((x)=>x[k]).length > 1 ? join([c.when, k], ' · ') : k, v: list(splitOut(c[k]).map((x)=>{ const m = x.match(/^(.+?)\((.)\)$/); return m ? join([m[1], gz(m[2])], ' ') : x; })) }])))),
		subhead('运限三合'),
		table(['运限', '时段', '运限宫', '本命宫', '星曜'], [].concat(...chosen.map((c)=>c.more.map((m)=>{ const [p, g] = m[1].split('·'); return [c.level, c.when, palaceName(m[0]), join([palaceName(p), gz(g || '')], ' '), m[2].replace(/^\((.+)\)$/, '$1') === '无主辅星' ? '无主星' : list(splitOut(m[2]))]; })))),
		bullets([].concat(...chosen.map((c)=>c.extra))),
	] : null, { from: ['运限'] });

	// ── 流派叠层:「· 标题」下逐行
	const layersText = [];
	snap.lines('流派叠层').forEach((l)=>{
		const t = l.match(/^·\s*(.+)$/);
		if(t){ layersText.push({ title: t[1], rows: [] }); }else if(layersText.length){ layersText[layersText.length - 1].rows.push(l); }
	});
	const paren = (s, re)=>{ const m = `${s}`.match(re); return m ? m.slice(1) : null; };
	const overlayOf = {
		童限: (rows)=>[table(['虚岁', '宫位'], splitOut(rows[0]).map((x)=>paren(x, /^(\d+)岁·(.+)$/)).filter(Boolean).map(([a, h])=>[num(Number(a)), h]), { aligns: ['left'] })],
		河洛气数位: (rows)=>{
			const seat = paren(rows[0], /\((.+?)\)，宫干(.)/) || [];
			const land = splitOut((rows[1] || '').replace(/^四化落宫：/, '').replace(/；/g, '、')).map((x)=>paren(x, /^([禄权科忌])(.+?)→([^(]+)(?:\((.+?)\))?$/)).filter(Boolean);
			const pair = paren(rows[2] || '', /命↔疾厄\((.+?)\)、命↔官禄气数位\((.+?)\)/) || [];
			return [kvs([
				{ k: '气数位', v: seat[0] ? join([seat[0], gz(seat[1])], ' ') : '' },
				{ k: '四化落宫', v: list(land.map(([h, star, to, back])=>join([`${star}化${h}`, back ? `${to}（${back}）` : to], ' → '))) },
				{ k: '一六共宗', v: list(pair.map((x)=>join(['命宫', x], ' ↔ '))) },
			])];
		},
		中州借宫安星: (rows)=>[table(['空宫', '借对宫之星'], rows.map((r)=>paren(r, /^(.+?)\(空\)借对宫：(.+)$/)).filter(Boolean).map(([h, l])=>[h, list(splitOut(l).map(starOf).map(withLight))]))],
		紫云太岁入卦: (rows)=>[trimTable(table(['生肖支', '关系', '落宫', '斗分'], splitOut(rows[0]).map((x)=>paren(x, /^生肖(.)(?:\((.*?)\))?→(.+?)·(.+)$/)).filter(Boolean).map(([z, who, h, dou])=>[gz(z), who || '', h, dou.replace('(', '（').replace(')', '）')])))],
		活盘太极点: (rows)=>[kvs([{ k: '太极点', v: palaceName((paren(rows[0], /^以本命(.+?)为太极点$/) || [''])[0]) }]), table(['地支', '本命宫', '活盘宫'], splitOut(rows[1]).map((x)=>paren(x, /^(.)·(.+?)→(.+)$/)).filter(Boolean).map(([z, a, b])=>[gz(z), a, palaceName(b)]))],
		宫干飞化: (rows)=>[table(['宫位', '化禄', '化权', '化科', '化忌'], rows.map((r)=>paren(r, /^(.+?)\((.)\):(.+)$/)).filter(Boolean).map(([h, g, l])=>[join([h, gz(g)], ' ')].concat(HUA.map((x)=>{ const [a, b] = (l.split(' ').find((y)=>y.charAt(0) === x) || '').slice(1).split('→'); return b ? join([a, b], ' → ') : ''; }))))],
	};
	const overlay = section('liupai', 'detail', '流派叠层', [].concat(...layersText.map((x)=>{
		const made = overlayOf[x.title] ? overlayOf[x.title](x.rows) : null;
		return [subhead(x.title)].concat(made || bullets(x.rows));
	})), { from: ['流派叠层'] });

	// ── 八字大运
	const bz = snap.table('八字大运');
	// 快照只写到起运年份,没有交运月日:今年正好换运时不标,免得标错一步
	const thisYear = nowParts(now).y;
	const bzAt = bz && alive && !bz.rows.some((r)=>Number(r[1]) === thisYear) ? bz.rows.reduce((a, r, i)=>(Number(r[1]) < thisYear ? i : a), -1) : -1;
	const bazi = section('bazidayun', 'detail', '八字大运', bz ? table(['起始年份', '起运虚岁', '大运干支'], bz.rows.map((r, i)=>{ const c = [raw(r[1]), num(Number(r[0])), gz(r[2])]; return i === bzAt ? c.map(strong) : c; }), { aligns: ['left', 'left'] }) : null, { level: 'full', from: ['八字大运'] });

	const koujing = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '时间算法', v: info('时间算法') },
		{ k: '性别', v: /未知/.test(info('性别')) ? info('性别') : '' },
		{ k: '安星时辰', v: wideMarks(info('安星时辰')) },
		{ k: '晚子时双盘', v: (info('晚子时双盘').match(/按(.+?)排/) || ['', info('晚子时双盘')])[1] },
		{ k: '初一口径年柱', v: info('初一口径年柱') },
		{ k: '传本设置', v: list(setup, '；') },
		{ k: '未生效的排盘设置', v: list(splitOut(info('未生效的排盘设置').replace(/（本盘年份超出.*$/, '')).map(wideMarks), '；'), hint: info('未生效的排盘设置') ? '本盘年份超出本地引擎范围（公元 1~9999 年）' : '' },
		{ k: '定年界线', v: boundary === 'lichun' ? '立春换年' : '正月初一换年' },
		{ k: '小限', v: `${ZWEngineOptions.xiaoxianMode}` === '1' ? '阳男阴女顺行，阴男阳女逆行' : '男顺行，女逆行' },
	]), { from: ['起盘信息'] });
	const words = section('ciyi', 'glossary', '词义', kvs([
		{ k: '生年', v: '生年天干引动的四化。' },
		{ k: '命宫宫干', v: '命宫天干引动的四化，表中写「命宫禄」等。' },
		{ k: '自化', v: '星所在宫的宫干引动的四化。' },
		{ k: '对宫', v: '隔六位的宫；加三合两宫，合称三方四正。' },
		{ k: '来因宫', v: '宫干与生年天干相同的宫，不取子丑。' },
		{ k: '岁数', v: '一律虚岁。' },
	]), { from: ['宫位总览'] });

	const used = ['起盘信息', '宫位总览', '身宫', '来因宫', '八字大运', '命中格局', '运限概览', '运限', '流派叠层'];
	return {
		key: 'ziwei', tech: '紫微斗数', title: '紫微斗数', termNotes: true,
		head,
		sections: [nowSec, sihua, flow, palace, pattern, meet, stems, timeline, yearsNow, picked, proof, overlay, bazi, koujing, words].concat(restSections(snap, used)).filter(Boolean),
	};
}
