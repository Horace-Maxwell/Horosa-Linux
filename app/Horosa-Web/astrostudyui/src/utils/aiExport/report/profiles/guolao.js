// 七政四余 · 导出文档。星曜一曜一行(宫位、宿度、庙旺、行度、化曜、难仇恩用),十二宫一宫一行;大限标出此刻。
import { raw, gz, num, zod, list, join, stage, strong, table, kvs, subhead, bullets, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { ZHI, yearGanzhi } from '../ganzhi';
import { parseYmd, nowParts, ymdText } from '../nowInfo';
import { SIGN_LORD, signIndex, orbText, degText } from '../natalFacts';
import { infoHead, periodBar, restSections } from './kit';
import { SPARE, nowBlocks, seatOf, enSeat } from './ziweiKit';

const T_SEAT = '七政四余宫位与二十八宿星曜';
const T_STATE = '星曜庙旺与星点动态（殿垣庙旺乐喜怒 · 顺逆留伏迟速）';
// 从命宫起,地支顺行的十二宫次序
const NAMES = ['命宫', '相貌', '福德', '官禄', '迁移', '疾厄', '夫妻', '奴仆', '男女', '田宅', '兄弟', '财帛'];
const FULL = { 计: '计都', 罗: '罗睺', 炁: '紫气', 孛: '月孛', 暗月: '月孛', 天: '天王', 海: '海王', 冥: '冥王', 升: '上升', 顶: '中天' };
const ORDER = ['日', '月', '金', '木', '水', '火', '土', '计都', '罗睺', '紫气', '月孛'];
const OUTER = ['天王', '海王', '冥王'];
const ASPECT = { 會: '会', 衝: '冲' };
const fullStar = (s)=>FULL[s] || s;
// 「土计」「木炁」连写的几曜拆开
const starsIn = (s)=>`${s || ''}`.replace(/[\s、]/g, '').split('').filter((c)=>c && c !== '-').map(fullStar);
const wide = (s)=>`${s || ''}`.replace(/\(/g, '（').replace(/\)/g, '）').replace(/,/g, '，').trim();
const zhiAt = (z, n)=>ZHI[(((ZHI.indexOf(z) + n) % 12) + 12) % 12];
const dm = (d, m)=>`${Number(d)}°${`${Number(m)}`.padStart(2, '0')}′`;
const HERE = '此刻';

// 段内按「◆ 小标题」分组
function groups(lines){
	const out = [];
	lines.forEach((l)=>{
		const m = l.match(/^◆\s*(.+)$/);
		if(m){ out.push({ title: m[1], lines: [] }); }else{ if(!out.length){ out.push({ title: '', lines: [] }); } out[out.length - 1].lines.push(l); }
	});
	return out;
}
const groupOf = (list0, head)=>(list0.find((g)=>g.title.indexOf(head) === 0) || { lines: [], title: '' });
// 「月：化天权（同归：值难、天权）」
function changesOf(lines){
	const out = {};
	lines.forEach((l)=>{ const m = l.match(/^(.+?)：化(.*?)(?:（同归：(.+)）)?$/); if(m){ out[fullStar(m[1])] = { to: m[2] === '-' ? '' : m[2], with: (m[3] || '').split('、').filter(Boolean) }; } });
	return out;
}
// 「命宫：月（权印；强、正宫 · 午 · 狮子）」
function palaceStars(lines){
	const out = {};
	lines.forEach((l)=>{ const m = l.match(/^(.+?)：(.+?)（([^；）]*)(?:；(.+))?）$/); if(!m){ return; } const pos = (m[4] || '').split(' · '); const zhi = pos.find((x)=>ZHI.indexOf(x) >= 0) || ''; out[m[1]] = { star: fullStar(m[2] === '-' ? '' : m[2]), kind: m[3] === '-' ? '' : m[3], zhi, force: pos[0] && ZHI.indexOf(pos[0]) < 0 ? pos[0].split('、').map((x)=>x.replace(/^([强弱])宫$/, '$1')) : [] }; });
	return out;
}

export function buildGuolaoDoc(snap, { now, level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const seatTable = snap.table(T_SEAT);
	const state = snap.table(T_STATE);
	if(!seatTable || !state){ return null; }
	// ── 十二宫:支、次、星座、西洋宫序
	const seats = {};
	const mansions = {};   // 曜 → 宿度
	const placed = {};     // 曜 → 支
	seatTable.rows.forEach((r)=>{
		const m = `${r[0]}`.match(/^(.)—(.+?)—(.+?)座?—第(\d+)宫$/);
		if(!m || ZHI.indexOf(m[1]) < 0){ return; }
		seats[m[1]] = { area: m[2].replace('实沉', '实沈'), sign: m[3], no: Number(m[4]) };
		`${r[2]}`.split('；').forEach((x)=>{
			const s = x.trim().match(/^(.+?) (\d+)˚(.)(\d+)分$/);
			if(!s){ return; }
			// 井宿宽三十余度,快照按三十度一段写,过三十度的少写了三十;午宫里的井宿必在末几度
			const deg = s[3] === '井' && m[1] === '午' && Number(s[2]) < 4 ? Number(s[2]) + 30 : Number(s[2]);
			mansions[fullStar(s[1])] = `${s[3]} ${dm(deg, s[4])}`;
			placed[fullStar(s[1])] = m[1];
		});
	});
	if(Object.keys(seats).length !== 12){ return null; }
	const states = {};
	state.rows.forEach((r)=>{ const n = fullStar(r[0]); states[n] = { light: `${r[2]}`.split('·').filter((x)=>x && x !== '-'), move: `${r[3]}`.split('·').filter((x)=>x && x !== '-') }; if(ZHI.indexOf(r[1]) >= 0){ placed[n] = r[1]; } });

	// ── 化曜、宫位化曜
	const birthG = groups(snap.lines('本命化曜'));
	const yearG = groups(snap.lines('流年流曜'));
	const natal = changesOf(groupOf(birthG, '本命化曜').lines);
	const flow = changesOf(groupOf(yearG, '流年化曜').lines);
	const natalHouse = palaceStars(groupOf(birthG, '命曜落宫').lines);
	const flowHouse = palaceStars(groupOf(yearG, '流曜落宫').lines);
	const birthGz = snap.kv('本命化曜', '本命年柱');
	const flowGz = snap.kv('流年流曜', '流年干支');

	// ── 起盘信息:一行里用「；」并着几项的先拆开
	const facts = {};
	snap.lines('起盘信息').forEach((l)=>l.split('；').forEach((x)=>{ const m = x.match(/^([^：]{1,14})：(.*)$/); if(m && facts[m[1].trim()] === undefined){ facts[m[1].trim()] = m[2].trim(); } }));
	const anchor = (s)=>{ const m = `${s || ''}`.match(/^(.*?)(?:（(.+)）)?$/); const d = m[1].match(/^(\S+?)座? (\d+)度(\d+)分$/); const tail = (m[2] || '').split(' · '); return { pos: d ? zod(d[1], d[2], d[3]) : (/随盘面/.test(m[1]) ? '' : m[1]), zhi: tail.find((x)=>ZHI.indexOf(x) >= 0) || '' }; };
	const host = (s)=>{ const m = `${s || ''}`.match(/^(.) (\d+)度(\d+)分$/); return m ? `${m[1]} ${dm(m[2], m[3])}` : ''; };
	const life = anchor(facts['命度']);
	const body = anchor(facts['身度']);
	const lifeZhi = (natalHouse['命宫'] || flowHouse['命宫'] || {}).zhi || ZHI.find((z)=>seats[z].no === 1) || life.zhi;
	const nameOf = (z)=>(ZHI.indexOf(z) < 0 ? '' : NAMES[(ZHI.indexOf(z) - ZHI.indexOf(lifeZhi) + 12) % 12]);
	const zhiOf = (name)=>zhiAt(lifeZhi, NAMES.indexOf(name));
	const seatCell = (z)=>(z ? seatOf(nameOf(z), z) : '');
	const lordOf = (z)=>{ const i = signIndex(seats[z].sign); return i < 0 ? '' : fullStar(SIGN_LORD[i].replace('太阳', '日').replace('月亮', '月').replace('星', '')); };

	// ── 三主、难仇恩用
	const masterG = groups(snap.lines('三主与化曜'));
	const master = {};
	groupOf(masterG, '三主').lines.forEach((l)=>{ const m = l.match(/^([^：(]+)(?:\((.+?)\))?：(.+)$/); if(m){ master[m[1]] = { by: m[2] || '', v: m[3] }; } });
	const mv = (k)=>fullStar((master[k] || {}).v || '');
	const helpers = groupOf(masterG, '难仇恩用').lines.map((l)=>{ const m = l.match(/^(.)\((.+?)\)：(.+)$/); if(!m){ return null; } const roles = {}; m[3].split('，').forEach((x)=>{ const [k, v] = x.split('='); roles[k] = starsIn(v); }); return { head: m[1] === '度' ? '度主' : '宫主', main: fullStar(m[2]), roles }; }).filter(Boolean);
	const roleIn = (h, star)=>(!h ? '' : (h.main === star ? h.head : Object.keys(h.roles).find((k)=>h.roles[k].indexOf(star) >= 0) || ''));

	// ── 限:快照的虚岁与流年干支是导出那一刻的;另选了流年时照快照写,不说「此刻」
	const calcG = groups(snap.lines('限法实算'));
	const calc = groupOf(calcG, '飞限');
	const head0 = calc.title.match(/（(-?\d+) 岁 · (..)年）/);
	const t = nowParts(now);
	const birth = parseYmd(`${facts['日期'] || ''}`.replace(/\//g, '-'));
	const age = head0 ? Number(head0[1]) : (birth ? t.y - birth.y + 1 : null);
	const live = !head0 || !flowGz || flowGz === yearGanzhi(t.y) || (t.m <= 2 && flowGz === yearGanzhi(t.y - 1));
	const items = {};
	calc.lines.forEach((l)=>l.split('；').forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); if(m){ items[m[1]] = m[2]; } }));
	const zhiSpan = (s)=>{ const m = `${s || ''}`.match(/^([^（]+)(?:（(.+)）)?$/); if(!m){ return ''; } const l = m[1].split('/').filter((x)=>ZHI.indexOf(x) >= 0).map(seatCell); return m[2] && l.length > 1 ? join([list(l), m[2]], ' ') : list(l); };
	const degAt = (s)=>`${s || ''}`.match(/^(\d+)(.)(\d+)$/);
	// 一年之内多半不出本宫,同宫只写一次宫名;度数另作小字,与大限的岁数同一写法
	const limitDeg = (a, b)=>{
		const [m, n] = [degAt(a), degAt(b)];
		if(!m){ return { v: '' }; }
		const at = (x)=>dm(x[1], x[3]);
		if(!n){ return { v: seatCell(m[2]), hint: raw(at(m)) }; }
		return { v: m[2] === n[2] ? seatCell(m[2]) : join([seatCell(m[2]), seatCell(n[2])], ' → '), hint: raw(`${at(m)} → ${at(n)}${SPARE}`) };
	};
	const limitTable = snap.table('大限');
	const limits = (limitTable && limitTable.headers[0] === '限' ? limitTable.rows : []).map((r)=>{
		const a = `${r[2]}`.match(/(\d+)-(\d+)/);
		const y = `${r[3]}`.match(/(-?\d+)-(-?\d+)年/);
		return a && y && NAMES.indexOf(r[1]) >= 0 ? { no: Number((r[0].match(/\d+/) || [])[0]), name: r[1], zhi: zhiOf(r[1]), from: Number(a[1]), to: Number(a[2]), y1: Number(y[1]), y2: Number(y[2]), years: (r[4].match(/[\d.]+/) || [''])[0] } : null;
	}).filter(Boolean);
	const cur = age === null ? -1 : limits.findIndex((h)=>age >= h.from && age <= h.to);
	const curZhi = cur >= 0 ? limits[cur].zhi : '';
	const limitCell = (h)=>seatOf(h.name, h.zhi);
	const limitHint = (h)=>raw(`${h.from}~${h.to} · ${h.y1}~${h.y2}`);

	// ── 题头
	const head = infoHead(snap, { skip: snap.kvs('起盘信息').map((x)=>x.k).filter((k)=>['日期', '时区', '经纬度'].indexOf(k) < 0) }).concat([
		{ k: '命度', v: join([life.pos, host(facts['命度宿主'])].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '命宫', v: join([gz(mv('命宫配干') || lifeZhi), seats[lifeZhi].area], ' · ') },
		{ k: '身度', v: join([body.pos, host(facts['身度宿主'])].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '身宫', v: body.zhi ? join([seatCell(body.zhi), seats[body.zhi].area], ' · ') : '' },
		{ k: '命主', v: master['命主'] ? join([mv('命主'), (master['命主'] || {}).by === '度主' ? '取度主' : '取宫主'], ' · ') : '' },
		{ k: '度主', v: mv('命度度主') },
		{ k: '身主', v: mv('身主') },
		{ k: '生年化曜', v: mv('生年化曜') ? join([birthGz ? gz(birthGz) : '', mv('生年化曜')].filter(Boolean), ' ') : '' },
	]).filter((it)=>!isBlankCell(it.v));

	// ── 此刻
	const next = limits[cur + 1];
	const nowSec = age === null ? null : section('cike', 'now', live ? '此刻' : '所选流年', nowBlocks([
		{ k: '日期', v: live ? raw(ymdText(t)) : '', hint: `虚岁 ${age}${SPARE}` },
		{ k: '虚岁', v: live ? '' : num(age) },
		{ k: '大限', v: cur >= 0 ? limitCell(limits[cur]) : (limits.length && age < limits[0].from ? '未起限' : ''), hint: cur >= 0 ? limitHint(limits[cur]) : '' },
		{ k: '流年', v: flowGz || head0 ? join([gz(flowGz || head0[2]), nameOf((flowGz || head0[2]).charAt(1))], ' ') : '' },
		{ k: '童限', v: zhiSpan(items['童限']) },
		{ k: '小限', v: zhiSpan(items['小限']) },
		{ k: '飞限', v: zhiSpan(items['飞限']) },
		{ k: '月限', v: zhiSpan(items['月限']) },
		{ k: '本年限度', ...limitDeg(items['限度'], items['至']) },
		{ k: '下一大限', v: next && cur >= 0 ? limitCell(next) : '', hint: next && cur >= 0 ? limitHint(next) : '' },
	]), { from: ['限法实算', '大限'] });

	// ── 难仇恩用
	const helper = section('nanchou', 'chart', '难仇恩用', table(['主星', '难', '仇', '恩', '用'], helpers.map((h)=>[join([h.head, h.main], ' ')].concat(['难', '仇', '恩', '用'].map((k)=>list(h.roles[k]))))), { from: ['三主与化曜'] });

	// ── 星曜:一曜一行
	const [byDu, byGong] = ['度主', '宫主'].map((x)=>helpers.find((h)=>h.head === x));
	const known = ORDER.concat(OUTER, ['上升', '中天', '福点']);
	const shown = known.concat(Object.keys(placed).filter((n)=>known.indexOf(n) < 0)).filter((n)=>placed[n]);   // 星曜设置里另开的点(凯龙、谷神 …)排在后面
	const starRow = (n)=>[n, seatCell(placed[n]), mansions[n] || '', list((states[n] || {}).light), list((states[n] || {}).move), (natal[n] || {}).to || '', (flow[n] || {}).to || '', roleIn(byDu, n), roleIn(byGong, n)];
	const starHead = ['星曜', '宫位', '宿度', '庙旺', '行度', '本命化曜', '流年化曜', '对度主', '对宫主'];
	const stars = section('xingyao', 'chart', '星曜', enSeat({
		...trimTable(table(starHead, shown.map(starRow))),
		en: [trimTable(table(starHead, shown.map(starRow), { widths: [11, 14, 12, 12, 11, 11, 11, 9, 9] }))],
	}), { from: [T_SEAT, T_STATE, '本命化曜', '流年流曜', '三主与化曜'] });

	// ── 十二宫;神煞另成一表(每宫十来个,挤在一起就看不清)
	const spiritLines = {};
	let at = '';
	snap.lines('神煞').forEach((l)=>{
		const m = l.match(/^(.)：(.+)$/);
		if(m && ZHI.indexOf(m[1]) >= 0){ spiritLines[m[1]] = m[2].split('、').filter((x)=>x && x !== '无'); return; }
		// 没有规则层时按「宫位：… / 神煞：… / 太岁神：…」三行一宫写
		const p = l.match(/^宫位：(.)—/);
		if(p){ at = p[1]; spiritLines[at] = []; return; }
		const g = l.match(/^(?:神煞|太岁神)：(.+)$/);
		if(g && spiritLines[at]){ spiritLines[at].push(...g[1].split('、').filter((x)=>x && x !== '无' && spiritLines[at].indexOf(x) < 0)); }
	});
	const STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
	const phase = {};
	ZHI.forEach((z)=>{ const l = spiritLines[z]; if(l && STAGES.indexOf(l[0]) >= 0){ phase[z] = l[0]; spiritLines[z] = l.slice(1); } });
	// 「实时」单写会被读成(繁体还会被转成)「即時」:柱名放进括号里
	const pillarsOf = (x)=>x.replace(/^(虚|实)([年月日时]+)$/, (m, a, b)=>`${a}（${b.split('').join('、')}）`);
	const empties = {};
	(snap.table('虚实') || { rows: [] }).rows.forEach((r)=>{ empties[r[0]] = `${r[1]}`.split('、').filter((x)=>x && x !== '—').map(pillarsOf); });
	const inPalace = (z)=>shown.filter((n)=>placed[n] === z);
	const hi = (z, r)=>(z === curZhi ? r.map(strong) : r);
	const zhis = NAMES.map(zhiOf);
	const kindOf = (n)=>(natalHouse[n] || flowHouse[n] || {});
	const palaceA = NAMES.map((n, i)=>{ const z = zhis[i]; return [seatCell(z), join([seats[z].area, seats[z].sign], ' · '), lordOf(z), list(inPalace(z)), phase[z] ? stage(phase[z]) : '', list(kindOf(n).force), list(empties[n])]; });
	const palaceB = NAMES.map((n)=>[kindOf(n).kind || '', (natalHouse[n] || {}).star || '', (flowHouse[n] || {}).star || '']);
	const headA = ['宫位', '星次与星座', '宫主', '落曜', '长生位', '强弱', '虚实'];
	const headB = ['宫位化曜', '命曜', '流曜'];
	const mark = (rows)=>rows.map((x, i)=>hi(zhis[i], x));
	const palace = section('shiergong', 'chart', '十二宫', {
		...trimTable(table(headA.concat(headB), mark(palaceA.map((x, i)=>x.concat(palaceB[i]))))),
		// 英文十列放不下,化曜三列另成一张
		en: [trimTable(table(headA, mark(palaceA), { widths: [17, 20, 9, 17, 13, 13, 11] })), subhead('宫位化曜'), enSeat(trimTable(table(['宫位'].concat(headB), mark(palaceB.map((x, i)=>[palaceA[i][0]].concat(x))), { span: '6,7,12' }))).en[0]],
	}, { from: [T_SEAT, T_STATE, '虚实', '本命化曜', '流年流曜', '神煞'] });
	// 神煞里的福德与宫名同字,英文另写,免得译成 Fortune 宫
	const spiritTable = (w)=>trimTable(table(['宫位', '神煞'], NAMES.map((n, i)=>hi(zhis[i], [seatCell(zhis[i]), list((spiritLines[zhis[i]] || []).map(w))])).filter((r)=>!isBlankCell(r[1])), { widths: [14, 86], span: '7,8,12' }));
	const spirits = section('shensha', 'detail', '神煞', enSeat({ ...spiritTable((x)=>x), en: [spiritTable((x)=>(x === '福德' ? '福德（煞）' : x))] }), { from: ['神煞'] });

	// ── 格局
	const pats = [];
	snap.lines('政余格局').forEach((l)=>{ const m = l.match(/^(喜格|忌格|察看)：(.+)$/); if(!m){ return; } m[2].split('；').forEach((x)=>{ const p = x.match(/^(.+?)（(.*)）$/); if(p && p[1] !== ''){ pats.push([p[1], m[1], p[2].replace(/^政余[喜忌]格：/, '')]); } }); });
	const pattern = section('geju', 'pattern', '格局', pats.length ? table(['格局', '类别', '条件'], pats) : bullets(['未见喜格、忌格']), { from: ['政余格局'] });

	// ── 大限
	const barOf = (name)=>periodBar(limits.map((h)=>({ name: name(h), from: `${h.y1}-01-01`, to: `${h.y2 + 1}-01-01`, label: `${h.from}~${h.to}` })), now);
	const plainBar = limits.length ? barOf((h)=>h.name) : null;
	const bar = plainBar ? { ...plainBar, en: [barOf((h)=>(h.y2 - h.y1 >= 6 ? h.name : `${h.no}`))] } : null;   // 英文宫名长,四五年的窄格写限序
	const near = limits.map((h, i)=>({ h, i })).filter(({ i })=>fullDoc || (cur < 0 ? i < 5 : i >= cur - 1 && i <= cur + 3));
	const limitRow = ({ h, i })=>[num(h.no), limitCell(h), lordOf(h.zhi), raw(`${h.from}~${h.to}`), raw(`${h.y1}~${h.y2}`), raw(h.years), list(inPalace(h.zhi)), i === cur ? (live ? HERE : '所选') : ''];
	const limitHead = ['限序', '宫位', '宫主', '虚岁', '起止年', '年数', '落曜', '标记'];
	const limitRows = near.map((x)=>(x.i === cur ? limitRow(x).map(strong) : limitRow(x)));
	// 另选的行运法(洞微、童限、小限、月限)接在大限表后面
	const runOf = (name)=>calcG.find((g)=>g.title.indexOf(name) === 0 || g.title.indexOf(`行运法实算 · ${name}`) === 0) || null;
	const runText = (g)=>(g ? [g.title].concat(g.lines).join('；') : '');
	const got = (s, re)=>(`${s}`.match(re) || [])[1] || '';
	const dongTable = snap.tables('大限').find((x)=>x.headers.indexOf('吊度') >= 0);
	const dong = runText(runOf('洞微大限'));
	const tong = runText(runOf('童限'));
	const month = runOf('月限');
	const minor = runText(runOf('小限'));
	const runBlocks = [
		...(dong || dongTable ? [subhead('洞微大限'), kvs([
			{ k: '出命宫', v: got(dong, /（(\d+) 岁出命宫/) ? { k: 'age', v: got(dong, /（(\d+) 岁出命宫/) } : '' },
			{ k: '本年飞星吊度', v: raw(degText(got(dong, /吊度 ≈ ([\d.]+˚)/))) },
		]), dongTable ? table(['限序', '宫位', '虚岁', '年数', '入宫吊度', '每年吊度'], dongTable.rows.map((r)=>{
			const a = `${r[2]}`.match(/([\d.]+)-([\d.]+)/) || ['', '', ''];
			const d = `${r[4]}`.match(/入([\d.]+˚)·每年吊度([\d.]+˚)/) || ['', r[4], ''];
			const row = [num(Number(got(r[0], /(\d+)/))), NAMES.indexOf(r[1]) >= 0 ? limitCell({ name: r[1], zhi: zhiOf(r[1]) }) : r[1], raw(`${a[1]}~${a[2]}`), raw(got(r[3], /([\d.]+)/)), raw(degText(d[1])), raw(degText(d[2]))];
			return age !== null && age >= Number(a[1]) && age < Number(a[2]) ? row.map(strong) : row;
		})) : null] : []),
		...(tong ? [subhead('童限'), kvs([
			{ k: '童限基数', v: got(tong, /基数([^）]+)）/) },
			{ k: '童限顺排', v: list(got(tong, /童限顺排：([^；]+)/).split('→'), ' → ') },
			{ k: '出童限', v: got(tong, /出童限\(约\)：([\d.]+)/) ? { k: 'age', v: got(tong, /出童限\(约\)：([\d.]+)/) } : '' },
		])] : []),
		...(month ? [subhead('月限'), kvs([
			{ k: '月限法', v: '生月起在当年小限宫，逐月逆退一宫；生月以前用去年的小限宫。按节气月。' },
			{ k: '生月', v: num(Number(got(month.title, /生月（(\d+) 月）/)) || NaN) },
		]), table(['节气月', '月限宫', '标记'], [].concat(...month.lines.map((l)=>l.split('；'))).map((x)=>x.match(/^(\d+)月 (.+?)（(.)）(·流年当月)?$/)).filter(Boolean).map((m)=>{ const row = [num(Number(m[1])), join([m[2], gz(m[3])], ' '), m[4] ? '流年当月' : '']; return m[4] ? row.map(strong) : row; }))] : []),
		...(minor && /小限\(/.test(minor) ? [subhead('小限'), kvs([{ k: '小限法', v: '生年支加命宫逆数，逐年逆退一宫，十二年一轮。' }, { k: '本年小限', v: (()=>{ const m = minor.match(/小限\(\d+岁\)：(.+?)（(.)）/); return m ? join([m[1], gz(m[2])], ' ') : ''; })() }])] : []),
	];
	const timeline = section('daxian', 'timeline', '大限', [
		bar, onPaper(enSeat(table(limitHead.slice(0, 7), limitRows.map((r)=>r.slice(0, 7))))), inText(enSeat(table(limitHead, limitRows))),
	], { from: ['大限'] });
	const runLaw = section('xingyun', 'timeline', '所选行运法', runBlocks, { from: ['限法实算', '大限'] });

	// ── 择日双轮:页面开着择日时才有
	const T_ELECT = '天星择日双轮';
	const elect = snap.table(T_ELECT);
	const electText = snap.lines(T_ELECT).join('；');
	const electOf = (k)=>got(electText, new RegExp(`${k}：([^；]+?)(?: · |；|$)`));
	const election = section('zeri', 'chart', T_ELECT, elect ? [kvs([
		{ k: '择时时刻', v: raw(got(electText, /择时时刻：([^；|]+)/).replace(/\//g, '-')) },
		{ k: '动盘', v: wide(electOf('动盘')) }, { k: '子正', v: wide(degText(electOf('子正'))) }, { k: '二十四山', v: electOf('二十四山') },
		{ k: '立命', v: got(electText, /(日出立命|正午立命|日落立命)/) }, { k: '座山', v: got(electText, /座山：[-\d.]+˚ (.山)/), hint: raw(degText(got(electText, /座山：([-\d.]+˚)/))) },
	]), table(['星曜', '黄道静盘', '动盘', '地平', '状态'], elect.rows.map((r)=>{
		const a = degAt(r[1]);
		const m = `${r[2]}`.match(/^(.*?)\((地平[上下])\)$/) || ['', r[2], ''];
		const d = m[1].match(/^(\d+)(.)山(\d+)$/);
		return [fullStar(r[0]), a ? join([gz(a[2]), raw(dm(a[1], a[3]))], ' ') : r[1], d ? `${d[2]}山 ${dm(d[1], d[3])}` : m[1], m[2], list(`${r[3]}`.split('·'))];
	}))] : null, { from: [T_ELECT] });

	// ── 相位
	const asp = snap.table('相位');
	const aspRows = (asp ? asp.rows : []).map((r)=>{ const m = `${r[1]}`.match(/^(\S+) (\d+)˚?$/); return [fullStar(r[0]), m ? `${ASPECT[m[1]] || m[1]} ${m[2]}°` : r[1], fullStar(r[2]), r[3], raw(orbText(r[4]))]; });
	const aspects = section('xiangwei', 'detail', '相位', trimTable(table(['主体', '相位', '对象', '状态', '误差'], aspRows.filter((r)=>fullDoc || OUTER.concat('中天').every((x)=>r[0] !== x && r[2] !== x)), { aligns: ['left', 'left', 'left', 'left', 'right'] })), { from: ['相位'] });

	// ── 化曜同归:某化曜当年兼管哪些星(科名、天马……)
	const together = section('tonggui', 'detail', '化曜同归', trimTable(table(['星曜', '本命化曜', '本命同归', '流年化曜', '流年同归'], ORDER.filter((n)=>natal[n] || flow[n]).map((n)=>[n, (natal[n] || {}).to || '', list((natal[n] || {}).with), (flow[n] || {}).to || '', list((flow[n] || {}).with)]), { widths: [11, 14, 32, 14, 29], span: '5,6,7,12' })), { level: 'full', from: ['本命化曜', '流年流曜'] });
	const seq = (k)=>snap.kv('本命化曜', k).split('、').filter(Boolean);
	const org = seq('原十神序');
	const alt = seq('替代十神序');
	const heads = {};
	groupOf(birthG, '天禄至天权').lines.forEach((l)=>{ const m = l.match(/^(.+?)：(.+)$/); if(m){ heads[m[1]] = m[2] === '主项' ? [] : m[2].split('、'); } });
	const kin = org.filter((x)=>x !== '天嗣');   // 十神只有十位,天嗣不配
	const refer = section('nianyao', 'glossary', '化曜与年曜', trimTable(table(['化曜', '十神', '年曜'], org.map((x)=>[x, alt.length === kin.length ? alt[kin.indexOf(x)] || '' : '', list(heads[x])]))), { level: 'full', from: ['本命化曜'] });

	const hour = `${facts['报时星太阳时'] || ''}`.match(/^(.+?)(?:（行星时制式：([^,，）]+).*）)?$/) || [];
	const basis = [
		{ k: '命度取法', v: facts['七政命度'] }, { k: '身宫法', v: wide(facts['身宫法']) }, { k: '宿度制', v: wide(facts['宿度制']) },
		{ k: '罗计', v: facts['罗计'] }, { k: '命主取法', v: facts['命主取法'] }, { k: '行运法', v: facts['行运法'] }, { k: '时间基准', v: wide(facts['时间基准']) },
	].concat(!fullDoc ? [] : [
		{ k: '晚子时归次日', v: facts['晚子时归次日'] }, { k: '23 点换日', v: facts['23 点换日'] }, { k: '四柱时标', v: wide((facts['本页两套时标'] ? (snap.lines('起盘信息').join('；').match(/四柱由排盘服务按(.+?)另算/) || [])[1] : '') || '') },
		{ k: '琴堂逢酉的时支', v: /琴堂逢酉身宫的时支按钟面时刻取/.test(snap.lines('起盘信息').join('')) ? '钟面时刻' : '' },
		{ k: '罗计取法', v: facts['罗计取法'] }, { k: '月孛取法', v: facts['月孛取法'] }, { k: '上升取法', v: wide(facts['上升取法']) }, { k: '日出口径', v: wide(facts['日出口径']) },
		{ k: '报时星太阳时', v: wide(hour[1]) }, { k: '行星时制式', v: hour[2] || '' },
	]);
	const koujing = section('koujing', 'glossary', '计算口径', kvs(basis), { from: ['起盘信息'] });
	const words = section('ciyi', 'glossary', '词义', kvs([
		{ k: '对度主、对宫主', v: '该曜对度主、宫主为难、仇、恩、用。' },
		{ k: '命曜、流曜', v: '宫位化曜在本命年、流年所属之星。' },
		{ k: '虚实', v: '虚宫按四柱旬空推；实宫按四柱地支定。' },
		{ k: '岁数', v: '一律虚岁。' },
	]), { from: ['三主与化曜', '虚实', '本命化曜'] });

	const used = ['起盘信息', T_SEAT, T_STATE, '神煞', '大限', '三主与化曜', '限法实算', '虚实', '本命化曜', '流年流曜', '政余格局', '相位', T_ELECT];
	return {
		key: 'guolao', tech: '七政四余', title: '七政四余', termNotes: true,
		head,
		sections: [nowSec, election, helper, stars, palace, spirits, pattern, timeline, runLaw, aspects, together, koujing, refer, words].concat(restSections(snap, used)).filter(Boolean),
	};
}
