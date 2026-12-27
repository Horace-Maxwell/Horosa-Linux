// 占星地图 · 导出文档。第一页:地图、离所选地点最近的线(由近到远)、全部角线、各星本命状况;其后是开着的图层与整张本命盘。
// 距离按球面圆弧量,与地图上「离这里最近的线」同一套几何。
import { list, join, num, raw, mute, table, kvs, para, section, trimTable, isBlankCell } from '../cells';
import { whenCell, placeCell, solarCell } from '../castInfo';
import { fullName } from '../natalFacts';
import { unitOf, dot3, lineShape, angleToShape, kmOf, wrapLon, D2R, R2D } from '../../../acgGeometry';
import { restSections } from './kit';
import { CHART_SEGS, chartText, readChart, natalSections, ASPECT_IDS, basisOf, lonCell } from './auxKit';

const T = '占星地图';
const ANGLES = [['mc', '中天'], ['ic', '天底'], ['asc', '上升'], ['desc', '下降']];
const ALIAS = { 北交点: '北交', 南交点: '南交', 凯龙星: '凯龙', 莉莉丝: '暗月', 紫炁: '紫气' };
const nameOf = (n)=>ALIAS[`${n}`.trim()] || fullName(`${n}`.trim());
const CURATED = ['xingyao', 'xiangwei', ...ASPECT_IDS, 'gongwei', 'jiena', 'gudiange'];
const NEAR = 15;

// 「45.91°W」→ -45.91
const geo = (v)=>{ const m = `${v || ''}`.match(/^(-?[\d.]+)[°˚]\s*([EWNS])?$/); return m ? Number(m[1]) * (/[WS]/.test(m[2] || '') ? -1 : 1) : NaN; };
const lonText = (x)=>(Number.isFinite(x) ? raw(`${Math.abs(x).toFixed(2)}°${x < 0 ? 'W' : 'E'}`) : '');
const latText = (x)=>(Number.isFinite(x) ? raw(`${Math.abs(x).toFixed(2)}°${x < 0 ? 'S' : 'N'}`) : '');
const spot = (lat, lon)=>raw(`${latText(lat).v} ${lonText(lon).v}`);
const km = (v)=>raw(`${Math.round(v)}`);
const birthDeg = (v)=>{ const m = `${v || ''}`.match(/^(\d+)([nsew])(\d+)$/i); return m ? (Number(m[1]) + Number(m[3]) / 60) * (/[sw]/i.test(m[2]) ? -1 : 1) : NaN; };

// 主要行星角化线
function readLines(L, use){
	const out = [];
	L.forEach((l, i)=>{
		const m = l.match(/^- (\S+?)[:：]MC (\S+) \/ IC (\S+) \/ ASC (\S+) \/ DSC (\S+)(?: · (.+))?$/);
		if(!m){ return; }
		use(i);
		const more = (m[6] || '').split(' · ');
		const z = (more.find((x)=>/^星下点/.test(x)) || '').match(/^星下点 (\S+) (\S+)$/);
		const sid = (more.find((x)=>/^恒星黄经/.test(x)) || '').match(/([\d.]+)/);
		out.push({ n: nameOf(m[1]), lon: { mc: geo(m[2]), ic: geo(m[3]), asc: geo(m[4]), desc: geo(m[5]) }, zenith: z ? { lat: geo(z[1]), lon: geo(z[2]) } : null, oob: more.some((x)=>/^超界/.test(x)), sid: sid ? Number(sid[1]) : null });
	});
	return out;
}
// 一条角线在某纬度上的经度;这一纬度上不升不落的回空
function crossing(b, angle, lat, refraction){
	if(angle === 'mc' || angle === 'ic'){ return b.lon[angle]; }
	const p = lat * D2R;
	const d = b.zenith.lat * D2R;
	const c = (Math.sin(refraction ? -34 / 60 * D2R : 0) - Math.sin(p) * Math.sin(d)) / (Math.cos(p) * Math.cos(d));
	return Math.abs(c) > 1 ? NaN : wrapLon(b.zenith.lon + (angle === 'asc' ? -1 : 1) * Math.acos(c) * R2D);
}
function measure(bodies, at, refraction){
	const u = unitOf(at.lat, at.lon);
	const out = [];
	bodies.filter((b)=>b.zenith).forEach((b)=>ANGLES.forEach(([a, cn])=>{
		const shape = lineShape(a, b.zenith, refraction);
		if(!shape || !Number.isFinite(b.lon[a])){ return; }
		const x = crossing(b, a, at.lat, refraction);
		const d = wrapLon(x - at.lon);
		out.push({ n: b.n, a, shape, line: cn, km: kmOf(angleToShape(u, shape)), x, side: Number.isFinite(d) && Math.abs(d) >= 0.01 && Math.abs(d) < 179 ? (d > 0 ? '东' : '西') : '' });
	}));
	return out.sort((p, q)=>p.km - q.km);
}
const nearTable = (l)=>table(['星', '线', '距离（公里）', '在哪边', '同纬度处的经度'], l.map((x)=>[x.n, `线·${x.line}`, km(x.km), x.side, lonText(x.x)]), { aligns: ['left', 'left', 'right', 'left', 'right'], span: '6,7,8' });

export function buildLocastroDoc(snap, { now, level = 'curated', extra = {} }){
	const text = chartText(snap);
	const c = readChart(text);
	if(!snap.has(T) || !c){ return null; }
	const L = snap.lines(T);
	const used = new Set();
	const use = (i)=>{ used.add(i); };
	const bodies = readLines(L, use);
	if(!bodies.length){ return null; }
	const b = basisOf(c.snap);
	const kou = (L.find((l, i)=>/^口径 /.test(l) && (use(i), true)) || '').split(' · ').map((x)=>x.trim());
	// 「本体(in-mundo·真黄纬)」里自带间隔号,口径那一项从整行取
	const mode = /黄道度/.test(kou[0]) ? '按黄道度（黄纬取零）' : '按天体本体（含黄纬）';
	const coord = (kou.find((x)=>/^坐标系 /.test(x)) || '').slice(4);
	const flags = kou.slice(kou.findIndex((x)=>/^坐标系 /.test(x)) + 1).filter(Boolean).map((x)=>x.replace(/˚/g, '°').replace(/^Lilith /, '莉莉丝 '));
	const refraction = kou.some((x)=>/折射地平/.test(x));
	L.forEach((l, i)=>{ if(/^主要行星角化线/.test(l)){ use(i); } });
	const home = { lat: birthDeg(b.lat), lon: birthDeg(b.lon) };
	const pick = pointOf(L, use);
	const hasHome = Number.isFinite(home.lat) && Number.isFinite(home.lon);
	const near = hasHome ? measure(bodies, home, refraction) : [];
	const nearPick = pick ? measure(bodies, pick, refraction) : [];
	const got = natalSections(text, { level, now, extra, split: true, from: null });
	const birth = extra.birth || {};
	const head = [
		{ k: '姓名', v: birth.name ? raw(birth.name) : '' },
		{ k: '时间', v: whenCell(b.when, b.zone) }, { k: '真太阳时', v: solarCell(b.solar, b.when) }, { k: '地点', v: placeCell(b.lon, b.lat) },
		{ k: '所选地点', v: pick ? spot(pick.lat, pick.lon) : '' },
		{ k: '上升', v: c.asc ? c.asc.cell : '' }, { k: '中天', v: c.mc ? c.mc.cell : '' }, { k: '昼夜', v: b.sect }, ...b.rulers,
		{ k: '画线', v: join([mode, coord], ' · ') }, { k: '其他口径', v: flags.length ? list(flags, ' · ') : '' },
		{ k: '宫制', v: b.house }, { k: '黄道', v: b.zodiac },
	];
	const nearAt = (id, title, l, lead)=>(l.length ? section(id, 'chart', title, nearTable(l.slice(0, NEAR)), { from: [T], lead }) : null);
	const full = { level: 'full' };
	const sections = [
		pick ? nearAt('zuijin', '离所选地点最近的线', nearPick, true) : null,
		pick ? section('luodian', 'chart', '落在所选地点的线', pick.hits.length ? table(['星', '线', '偏差'], pick.hits.map((h)=>[h.n, `线·${h.line}`, raw(`${h.orb}°`)]), { aligns: ['left', 'left', 'right'] }) : para('没有线经过'), { from: [T] }) : null,
		nearAt(pick ? 'zuijin2' : 'zuijin', '离出生地最近的线', near, !pick),
		section('quanxian', 'chart', '全部角线', trimTable(table(['星', '中天线', '天底线', '上升线（赤道处）', '下降线（赤道处）', '星下点', '恒星黄经'], bodies.map((x)=>[x.n].concat(ANGLES.map(([a])=>lonText(x.lon[a])), [x.zenith ? (x.oob ? join([spot(x.zenith.lat, x.zenith.lon), mute('超界')], ' ') : spot(x.zenith.lat, x.zenith.lon)) : '', x.sid === null ? '' : raw(`${x.sid.toFixed(2)}°`)])), { aligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right'] })), { from: [T] }),
		pick ? distances('juli', '各线离所选地点的距离（公里）', bodies, nearPick, pick, full) : null,
		hasHome ? distances('juli2', '各线离出生地的距离（公里）', bodies, near, home, full) : null,
	].concat(layers(snap, L, use), Object.keys(got).map((i)=>(CURATED.includes(i) ? got[i] : { ...got[i], level: 'full' }))).filter(Boolean);
	const left = L.filter((l, i)=>!used.has(i) && !/^\|/.test(l));
	if(left.length){ sections.push(section('qita', 'detail', '其他图层', left.map((l)=>para(raw(l))), { from: [T] })); }
	return { key: 'locastro', tech: '占星地图', title: '占星地图', head: head.filter((it)=>!isBlankCell(it.v)), sections: sections.concat(restSections(snap, CHART_SEGS.concat(T))).filter(Boolean) };
}

// 各星四条角线与天顶、对跖纬圈离某地多远。纬圈 = 该星从头顶(或脚下)过的那一圈纬线
function distances(id, title, bodies, l, at, more){
	const u = unitOf(at.lat, at.lon);
	// 角线只有半圈:所量之地在另外半圈时,最近的是线的端点(中天、天底就是极点),这个数没有用处
	const of = (n, a)=>{ const x = l.find((y)=>y.n === n && y.a === a); return !x ? '' : (dot3(u, x.shape.side) >= 0 ? km(x.km) : mute('对侧')); };
	const ring = (lat)=>km(kmOf(Math.abs(at.lat - lat) * D2R));
	const rows = bodies.map((b)=>[b.n].concat(ANGLES.map(([a])=>of(b.n, a)), b.zenith ? [ring(b.zenith.lat), ring(-b.zenith.lat)] : ['', '']));
	return section(id, 'detail', title, trimTable(table(['星', '中天线', '天底线', '上升线', '下降线', '星下纬圈', '对跖纬圈'], rows, { aligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right'] })), { from: [T], ...more });
}

// 落点分析:所选地点与压在上面的线
function pointOf(L, use){
	let out = null;
	L.forEach((l, i)=>{
		const m = l.match(/^落点分析[(（](\S+) (\S+?)[,，]\s*orb ([\d.]+)[°˚][)）][:：](.*)$/);
		if(m){
			use(i);
			const hits = m[4].split('、').map((x)=>x.match(/^(\S+?)(上升|下降|中天|天底)线[(（]偏差 (-?[\d.]+)[°˚][)）]$/)).filter(Boolean).map((x)=>({ n: nameOf(x[1]), line: x[2], orb: x[3] }));
			out = { lat: geo(m[1]), lon: geo(m[2]), orb: m[3], hits };
		}
		if(/^离这里最近的线/.test(l)){ use(i); }   // 上面按同一套几何全部重量过
	});
	return out && Number.isFinite(out.lat) && Number.isFinite(out.lon) ? out : null;
}

// 开着的图层:有才出
function layers(snap, L, use){
	const at = (re)=>{ const i = L.findIndex((l)=>re.test(l)); if(i >= 0){ use(i); } return i; };
	// 从某行往下,连着合乎写法的几行
	const run = (i, re)=>{ const out = []; for(let k = i + 1; i >= 0 && k < L.length; k += 1){ const m = L[k].match(re); if(!m){ break; } use(k); out.push(m); } return out; };
	const tab = (head)=>{ const t = snap.table(T, head); at(new RegExp(`^◆ ${head}`)); return t ? t.rows : []; };
	const title = (head)=>(snap.tables(T).find((t)=>t.sub.indexOf(head) === 0) || { sub: '' }).sub;
	const sec = (id, name, blocks)=>section(id, 'detail', name, blocks, { from: [T] });
	const lon = (v)=>(Number.isFinite(geo(v)) ? lonText(geo(v)) : '');
	const lines = (v, re)=>v.split(/[;；]/).map((x)=>x.trim().match(re)).filter(Boolean);
	const out = [];

	const cc = at(/^CCG 时间地图/);
	const cm = cc >= 0 ? L[cc].match(/^CCG 时间地图[(（](.+?) · (.+?)[)）]/) : null;
	const cr = run(cc, /^- (行运|二次推运)?(\S+?)[:：]MC (\S+?)[(（]黄经 (.+?)[°˚][)）]$/);
	out.push(sec('shijian', '时间地图', [kvs([{ k: '推到', v: cm ? raw(cm[1].trim()) : '' }, { k: '用哪种', v: cm ? cm[2] : '' }]), table(['星', '取自', '中天线', '黄经'], cr.map((m)=>[nameOf(m[2]), m[1] || '', lon(m[3]), Number.isFinite(Number(m[4])) ? lonCell(Number(m[4])) : raw(m[4])]), { aligns: ['left', 'left', 'right', 'left'] })]));

	const bi = at(/^B 盘[(（]双人叠加[)）]四轴 MC/);
	const br = bi >= 0 ? lines(L[bi].replace(/^.+?四轴 MC[:：]/, ''), /^(\S+) MC (\S+)$/) : [];
	out.push(sec('yipan', '乙方的中天线', table(['星', '中天线'], br.map((m)=>[nameOf(m[1]), lon(m[2])]), { aligns: ['left', 'right'] })));

	const si = at(/^固定星线/);
	const sr = si >= 0 ? lines(L[si].replace(/^固定星线[(（].+?[)）][:：]/, ''), /^(.+) MC (\S+)$/) : [];
	out.push(sec('hengxingxian', '恒星的中天线', table(['恒星', '中天线'], sr.map((m)=>[m[1], lon(m[2])]), { aligns: ['left', 'right'] })));

	out.push(sec('alaboxian', '阿拉伯点的线', trimTable(table(['点', '黄经', '中天线', '天底线'], tab('阿拉伯点线').map((r)=>[/^自定义/.test(r[0]) ? join(['自定义', raw(r[0].replace(/^自定义[(（]|[)）]$/g, ''))], ' ') : r[0], Number.isFinite(parseFloat(r[1])) ? lonCell(parseFloat(r[1])) : '', lon(r[2]), lon(r[3])]), { aligns: ['left', 'left', 'right', 'right'] }))));

	const ti = at(/^◆ 寻宝图评分/);
	const total = ti >= 0 ? L[ti].split(/[)）][:：]/).pop() : '';
	const tr = run(ti, /^- (\S+?)(上升|下降|中天|天底)线[:：]相距 ([\d.]+)[°˚][,，]贡献 (\S+)$/);
	out.push(sec('xunbao', '所选地点的线力评分', [kvs([{ k: '总分', v: raw(total.replace(/[(（].*$/, '')) }]), table(['星', '线', '相距', '得分'], tr.map((m)=>[nameOf(m[1]), `线·${m[2]}`, raw(`${m[3]}°`), raw(m[4])]), { aligns: ['left', 'left', 'right', 'right'] })]));

	const ls = title('本地空间线').match(/画法 ([^;；]+)/);
	out.push(sec('bendi', '本地空间线', [table(['星', '方位角', '高度角'], tab('本地空间线').map((r)=>[nameOf(r[0]), raw(r[1].replace('˚', '°')), raw(r[2].replace('˚', '°'))]), { aligns: ['left', 'right', 'right'] }), ls ? kvs([{ k: '画法', v: ls[1].trim() }]) : null]));

	const gt = title('地理等价线').match(/流派 (\S+) · 取数 (\S+) · 0[°˚]♈ 子午线 (\S+?)[(（](.+?)[)）]/);
	out.push(sec('dili', '地理等价线', [table(['星', '中天线', '天底线'], tab('地理等价线').map((r)=>[nameOf(r[0]), lon(r[1]), lon(r[2])]), { aligns: ['left', 'right', 'right'] }), gt ? kvs([{ k: '流派', v: gt[1] }, { k: '取数', v: gt[2] }, { k: '白羊零度的经度', v: join([lon(gt[3]), gt[4]], ' · ') }]) : null]));

	const cross = (id, name, head)=>out.push(sec(id, name, table([id === 'jiaoying' ? '星' : '恒星', '在', '星', '在', '纬度'], tab(head).map((r)=>[id === 'jiaoying' ? nameOf(r[0]) : r[0], `角·${r[1]}`, nameOf(r[2]), `角·${r[3]}`, latText(geo(r[4]))]), { aligns: ['left', 'left', 'left', 'left', 'right'] })));
	cross('jiaoying', '行星同时在四轴的纬度', '行星交映');
	cross('jiaoying2', '恒星与行星同时在四轴的纬度', '固定星交映');

	const ei = at(/^◆ 日食路径/);
	const er = ei >= 0 ? L.slice(ei + 1).findIndex((l)=>/^◆/.test(l)) : -1;
	const E = ei >= 0 ? L.slice(ei + 1, er < 0 ? L.length : ei + 1 + er) : [];
	E.forEach((_, k)=>use(ei + 1 + k));
	const e1 = (E[0] || '').match(/^(出生前最近一次|出生后最近一次)?(中心)?日食：(\S+?)，食甚 (.*?)[(（]出生地时区[)）]\/ (.*?)[(（]UT[)）]，(.*)$/);
	const e2 = (E.find((l)=>/^食甚地点/.test(l)) || '').match(/^食甚地点 (\S+) (\S+?)(?:，食分 ([\d.]+))?(?:，(食甚处食带宽约|本影直径) (\d+) km.*)?$/);
	const e3 = (E.find((l)=>/→/.test(l)) || '').match(/^(中心线|最大食分点轨迹)[:：](\S+) (\S+) → (\S+) (\S+)$/);
	const known = e1 && e2;
	out.push(sec('rishi', '日食路径', known ? kvs([
		{ k: '哪一次', v: e1[1] || '' }, { k: '食型', v: join([e1[2] ? '中心食' : '', e1[3]], ' · ') }, { k: '食甚', v: raw(`${e1[5].trim()} UT`) }, { k: '出生地时间', v: raw(e1[4].trim()) }, { k: '离出生', v: e1[6] },
		{ k: '食甚地点', v: spot(geo(e2[1]), geo(e2[2])) }, { k: '食分', v: e2[3] ? raw(e2[3]) : '' }, { k: e2[4] === '本影直径' ? '本影直径（公里）' : '食带宽（公里）', v: e2[5] ? raw(e2[5]) : '' },
		{ k: e3 ? e3[1] : '中心线', v: e3 ? raw(`${spot(geo(e3[2]), geo(e3[3])).v} → ${spot(geo(e3[4]), geo(e3[5])).v}`) : '' },
	]) : E.map((l)=>para(raw(l)))));

	const ci = at(/^◆ (七气候带|托勒密纬圈)/);
	if(ci >= 0){
		use(ci + 1);
		const cap = L[ci].match(/^◆ (\S+?)[(（]黄赤交角 ([\d.]+)[°˚][,，](.+?)[)）]/) || [];
		const cells = `${L[ci + 1] || ''}`.split('；').map((x)=>x.trim().match(/^(?:第 (\d+) 带 · (\S+)|最长昼 (\S+) 时) (\S+)$/)).filter(Boolean);
		out.push(sec('weiquan', cap[1] || '七气候带', [table(cap[1] === '托勒密纬圈' ? ['最长昼（时）', '纬度'] : ['带', '地名', '纬度'], cells.map((m)=>(m[1] ? [num(m[1]), m[2], latText(geo(m[4]))] : [raw(m[3]), latText(geo(m[4]))])), { aligns: cap[1] === '托勒密纬圈' ? ['left', 'right'] : ['right', 'left', 'right'] }), kvs([{ k: '黄赤交角', v: cap[2] ? join([raw(`${cap[2]}°`), cap[3]], ' · ') : '' }])]));
	}
	return out;
}
