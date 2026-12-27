// 黄道制 · 导出文档:同一批星按另一种分段落在哪里、天上真正在哪个星座、在银河黄道与十三宫的哪一处,以及何时换星座。
import { list, join, num, raw, table, kvs, section, trimTable, isBlankCell } from '../cells';
import { placeCell, whenCell } from '../castInfo';
import { fullName } from '../natalFacts';
import { restSections } from './kit';

const T = '黄道制';
// 这一页的座名照页面与盘图的写法(白羊、处女、水瓶)
const SIGN12 = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const ALIAS = { 凯龙星: '凯龙', '莉莉丝(暗月)': '暗月', '紫气-木余': '紫气', 天顶: '中天' };
const MAIN = ['上升', '中天', '太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星', '北交', '南交', '凯龙', '福点'];
const nameOf = (n)=>ALIAS[n] || fullName(n);
const place = (n)=>{ const i = MAIN.indexOf(n); return i < 0 ? 99 : i; };
// 快照只到两位小数,换成分会差一分,照写。一段可以长过三十度
const at = (sign, x)=>join([sign, raw(`${Number(x).toFixed(2)}°`)], ' ');
const signOf = (lon)=>SIGN12[Math.floor(((lon % 360) + 360) % 360 / 30)];
// 天文学的星座名与占星的座名不是一套译名,各查各的
const con = (n)=>`座·${n}`;
const SAME = { 射手: '人马', 水瓶: '宝瓶', 处女: '室女' };

function readRows(L, use){
	const out = [];
	L.forEach((l, i)=>{
		const m = l.match(/^(.+?)[:：]回归黄经 (-?[\d.]+)[°˚](.*)$/);
		if(!m){ return; }
		use(i);
		const parts = m[3].split(' · ').filter(Boolean);
		const star = (parts.find((x)=>/^星座 /.test(x)) || '').match(/^星座 (.+?)([(（]黄道外[)）])?$/);
		const gal = (parts.find((x)=>/^银河黄道 /.test(x)) || '').match(/^银河黄道 (\S+) ([\d.]+)/);
		const seg = parts.map((x)=>x.match(/^(\S+) ([\d.]+)[°˚]$/)).find((x)=>x && x[1] !== '银河黄道');
		out.push({ n: nameOf(m[1].trim()), lon: Number(m[2]), seg: seg ? { s: seg[1], d: Number(seg[2]) } : null, con: star ? star[1] : '', off: !!(star && star[2]), gal: gal ? { s: gal[1], d: Number(gal[2]) } : null });
	});
	return out.sort((a, b)=>place(a.n) - place(b.n));
}

export function buildZodiacsystemsDoc(snap, { level = 'curated', extra = {} }){
	if(!snap.has(T)){ return null; }
	const L = snap.lines(T);
	const used = new Set();
	const use = (i)=>{ used.add(i); };
	const rows = readRows(L, use);
	if(!rows.length){ return null; }
	const line = (re)=>{ const i = L.findIndex((l)=>re.test(l)); if(i < 0){ return ''; } use(i); return L[i]; };
	const ver = line(/^黄道版本：/).replace(/^黄道版本：/, '').replace(/[(（]黄经不变[^)）]*[)）]$/, '').trim();
	const centre = Number((line(/^银心回归黄经/).match(/([\d.]+)/) || [])[1]);
	const houses = {};
	line(/^十三宫/).replace(/^十三宫.*?[:：]/, '').split('、').forEach((x)=>{ const m = x.match(/^(.+?) (\d+) 宫[(（]宫内折 30[°˚] 为 ([\d.]+)[°˚][)）]$/); if(m){ houses[nameOf(m[1])] = { h: Number(m[2]), d: m[3] }; } });
	const moves = {};
	L.forEach((l, i)=>{ const m = l.match(/^(\S+) (上次|下次)换星座：(\S+ \S+) (自|入)(\S+)$/); if(m){ use(i); const n = nameOf(m[1]); moves[n] = moves[n] || {}; moves[n][m[2] === '上次' ? 'last' : 'next'] = { at: m[3], con: m[5] }; } });

	const by = (n)=>rows.find((r)=>r.n === n);
	const show = level === 'full' ? rows : rows.filter((r)=>place(r.n) < 99);
	const changed = rows.filter((r)=>place(r.n) < 99 && r.seg && r.seg.s !== signOf(r.lon));
	const kept = rows.filter((r)=>place(r.n) < 99 && r.seg && r.seg.s === signOf(r.lon));
	const off = rows.filter((r)=>r.off);
	// 分段落在哪座,与天上真正所在的星座不是一座的
	const apart = rows.filter((r)=>place(r.n) < 99 && r.seg && r.con && !r.off && r.con !== (SAME[r.seg.s] || r.seg.s));
	// 快照里的时间、时区、经纬度;旧快照没有这几行时用调用处给的
	const own = (k)=>line(new RegExp(`^${k}：`)).slice(k.length + 1).trim();
	const at0 = own('时间');
	const zone0 = own('时区');
	const place0 = own('经纬度').split(/\s+/);
	const birth = extra.birth || {};
	const when = at0 || (birth.date ? `${birth.date} ${birth.time || ''}`.trim() : '');
	const head = [
		{ k: '姓名', v: birth.name ? raw(birth.name) : '' }, { k: '时间', v: when ? whenCell(when, zone0 || birth.zone) : '' }, { k: '地点', v: place0[1] ? placeCell(place0[0], place0[1]) : (birth.place ? raw(birth.place) : '') },
		{ k: '银心黄经', v: Number.isFinite(centre) ? at(signOf(centre), centre % 30) : '' },
	];
	const group = (l)=>{ const o = new Map(); l.forEach((r)=>{ const k = r.seg.s; o.set(k, (o.get(k) || []).concat(r.n)); }); return [...o.entries()]; };
	const sections = [
		section('bianhua', 'chart', '与回归黄道相比', kvs([
			{ k: '换了座', v: changed.length ? list(changed.map((r)=>r.n)) : '没有' },
			{ k: '仍在本座', v: kept.length ? list(kept.map((r)=>r.n)) : '没有' },
			{ k: '不在黄道星座', v: off.length ? list(off.map((r)=>join([r.n, con(r.con)], ' ')), '；') : '没有' },
			{ k: '分段与天上不同座', v: apart.length ? list(apart.map((r)=>join([r.n, join([r.seg.s, con(r.con)], ' / ')], ' ')), '；') : '没有' },
		]), { from: [T], lead: true }),
		section('zuoneixing', 'chart', '各座里的星', kvs(group(rows.filter((r)=>place(r.n) < 99 && r.seg)).map(([s, l])=>({ k: s, v: list(l) }))), { from: [T] }),
		section('xingbiao', 'chart', '各星位置', trimTable(table(['星', '回归黄道', '这种分段', '天上所在星座', '银河黄道', '十三宫'], show.map((r)=>[r.n, at(signOf(r.lon), r.lon % 30), r.seg ? at(r.seg.s, r.seg.d) : '', r.con ? con(r.con) : '', r.gal ? at(r.gal.s, r.gal.d) : '', houses[r.n] ? join([num(houses[r.n].h), raw(`${houses[r.n].d}°`)], ' · ') : '']), { aligns: ['left', 'left', 'left', 'left', 'left', 'right'] })), { from: [T], lead: true }),
		section('huanzuo', 'timeline', '进出星座的时刻', table(['星', '来自', '进入时刻', '现在', '离开时刻', '去往'], Object.keys(moves).sort((a, b)=>place(a) - place(b)).map((n)=>{ const m = moves[n]; const r = by(n); return [n, m.last ? con(m.last.con) : '', m.last ? raw(m.last.at) : '', r && r.con ? con(r.con) : '', m.next ? raw(m.next.at) : '', m.next ? con(m.next.con) : '']; }), { span: '7,8,12' }), { from: [T] }),
		section('ciyi', 'glossary', '词义', kvs([
			{ k: '这种分段', v: /^十二段/.test(ver) ? '黄经不变，只把黄道按长短不等的十二段来分；一段可以长过三十度，度数从段头起算。' : /^十四/.test(ver) ? '黄经不变，只把黄道分成十四段，多出鲸鱼与蛇夫；度数从段头起算。' : '黄经不变，只把黄道按长短不等的十三段来分，天蝎与射手之间多出蛇夫；一段可以长过三十度，度数从段头起算。' },
			{ k: '天上所在星座', v: '按天文学的八十八星座边界，由赤经赤纬定；星有黄纬，可能落在黄道以外的星座。' },
			{ k: '银河黄道', v: '以银河系中心的黄经为白羊零度，重新数十二座。' },
			{ k: '十三宫', v: Object.keys(houses).length ? '上升为第一宫头，各宫宽窄依次取十三星座的座长；宫号后面是宫内度数，按每宫三十度折算。' : '' },
		], { span: '12' }), { from: [T] }),
	].filter(Boolean);
	const left = L.filter((l, i)=>!used.has(i));
	if(left.length){ sections.push(section('qita', 'detail', '其他', left.map((l)=>({ type: 'p', text: raw(l) })), { from: [T] })); }
	return { key: 'zodiacsystems', tech: '黄道制', title: ver ? join(['黄道制', ver], ' · ') : '黄道制', head: head.filter((it)=>!isBlankCell(it.v)), sections: sections.concat(restSections(snap, [T])).filter(Boolean) };
}
