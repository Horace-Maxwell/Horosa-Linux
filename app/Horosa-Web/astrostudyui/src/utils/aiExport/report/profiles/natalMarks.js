// 本命星盘里三处容易漏的内容:相位动态的各种情形、歧度与燃烧之路上的点、不带标记的恒星。本命、辅盘、合盘共用。
import { list, join, raw, isBlankCell } from '../cells';
import { bodyOf, posOf, fullName, SEVEN, orbText } from '../natalFacts';

// 相位动态里:收光、空亡、阻止、挫败、收回、交点弯曲、度数围攻。每行写成「谁对谁」
const MOTIONS = {
	聚光: [/^(\S+) 聚 (\S+?)、(\S+?) 之光$/, (m)=>join([list([fullName(m[2]), fullName(m[3])]), fullName(m[1])], ' → ')],
	空亡: [/^(\S+) 空亡（(.+?)）$/, (m)=>join([fullName(m[1]), m[2].replace(/˚/g, '°')], ' · ')],
	阻止: [/^(\S+) 阻止 (\S+?)→(\S+) 入相$/, (m)=>`${fullName(m[1])} 截 ${fullName(m[2])} → ${fullName(m[3])}`],
	挫败: [/^(\S+) 挫败（(\S+) 先成相 (\S+)）$/, (m)=>`${fullName(m[1])}未及${fullName(m[2])}，${fullName(m[2])}先与${fullName(m[3])}成相`],
	收回: [/^(\S+) 收回（趋留撤离 (\S+)）$/, (m)=>`${fullName(m[1])}未及${fullName(m[2])}而退`],
	交点弯曲: [/^(\S+) 交点弯曲(?:（(.+?)）)?$/, (m)=>join([fullName(m[1]), m[2]], ' · ')],
	度数围攻: [/^(\S+) 被 (\S+?)\/(\S+) 度数围攻$/, (m)=>join([fullName(m[1]), join([fullName(m[2]), fullName(m[3])], ' – ')], ' · ')],
};
export function motionItems(snap){
	return Object.keys(MOTIONS).map((k)=>{
		const l = snap.lines('古典格局').find((x)=>x.indexOf(`${k}：`) === 0);
		if(!l){ return null; }
		const [re, say] = MOTIONS[k];
		return { k, v: list(l.slice(k.length + 1).split('；').map((x)=>{ const m = x.trim().match(re); return m ? say(m) : x; }), '；') };
	}).filter(Boolean);
}
// 落在歧度、燃烧之路上的星,以及七政以外被太阳遮蔽的点:快照写在各星的格子里,这里按状态归在一起
export function sunMarks(snap){
	const out = {};
	(snap.table('行星', '尊贵与主宰') || { rows: [] }).rows.forEach((r)=>{ const k = { 灼伤: '焦伤', 日光蔽匿: '日光束下' }[r[7]]; if(k){ out[bodyOf(r[0]).name] = k; } });
	return out;
}
export function markItems(snap){
	const T = (sub)=>(snap.table('行星', sub) || { rows: [] }).rows;
	const by = {};
	const add = (k, n)=>{ if(n){ by[k] = (by[k] || []).concat(n); } };
	const place = T('位置与速度');
	(place.length ? place : T('位置')).forEach((r)=>{ const n = bodyOf(r[0]).name; `${r[1] || ''}`.split('；').forEach((x)=>{ const m = x.match(/^位于(歧度|燃烧之路|压抑之路)$/); if(m){ add(m[1], n); } }); });
	// 七政的写在各星「与太阳」一格里;没有「古典」一段的盘没有那一格,一并列在这里
	const own = snap.has('古典');
	const marks = sunMarks(snap);
	Object.keys(marks).forEach((n)=>{ if(!own){ add(marks[n], n); }else if(!SEVEN.includes(n)){ add(`${marks[n]}（七政以外）`, n); } });
	return ['歧度', '燃烧之路', '压抑之路', '焦伤', '日光束下', '焦伤（七政以外）', '日光束下（七政以外）'].filter((k)=>by[k]).map((k)=>({ k, v: list(by[k]) }));
}
// 恒星触发里不带「比尼」标记的几行补进恒星表;同一颗星碰同一颗恒星只留一行
export function starRows(snap, b){
	const at = (h)=>b.headers.indexOf(h);
	const [who, asp, star, pos, off] = ['星', '相位', '恒星', '恒星位置', '误差'].map(at);
	if([who, asp, star, off].some((i)=>i < 0)){ return b; }
	const base = (c)=>`${c && Array.isArray(c.v) ? c.v[0] : c}`.split('·')[0].trim();
	const point = (n)=>(n === '天顶' ? '中天' : n);
	const key = (r)=>`${point(r[who])}|${r[asp]}|${base(r[star])}`;
	const seen = new Set();
	const rows = b.rows.filter((r)=>{ const k = key(r); if(seen.has(k)){ return false; } seen.add(k); return true; });
	const L = snap.lines('古典格局');
	(L[L.indexOf('恒星触发') + 1] || '').split('；').reduce((l, x)=>{ if(/^\S+ 合 /.test(x)){ l.push(x); } else if(l.length){ l[l.length - 1] += `；${x}`; } return l; }, []).forEach((x)=>{
		const m = x.match(/^(\S+) 合 ([^·]+)·(-?\d+˚.+?分)；位于 . 界·容许([\d.]+)[˚°](.*)$/);
		if(!m){ return; }
		const r = b.headers.map(()=>'');
		r[who] = point(fullName(m[1])); r[asp] = '合'; r[star] = m[5] ? `${m[2]}${m[5]}` : m[2]; r[off] = raw(orbText(m[4]));
		if(pos >= 0){ r[pos] = posOf(m[3]).cell; }
		const had = rows.find((y)=>key(y) === `${r[who]}|合|${base(m[2])}`);
		if(had){ if(pos >= 0 && isBlankCell(had[pos])){ had[pos] = r[pos]; } return; }
		// 同一颗星的几行放在一起
		const last = rows.reduce((n, y, i)=>(point(y[who]) === r[who] ? i + 1 : n), 0);
		rows.splice(last || rows.length, 0, r);
	});
	return { ...b, rows };
}

// 宫制本身就是整宫时,十二宫表里「本宫制」与「整宫制」两组完全一样,只留前一组
export function oneSystem(b){
	const g = b.groups || [];
	const n = g.length;
	if(n < 2 || g[n - 1].n !== 4 || g[n - 2].n !== 3){ return b; }
	const w = b.headers.length;
	const txt = (c)=>JSON.stringify(c === undefined ? '' : c);
	if(!b.rows.every((r)=>[0, 1, 2].every((i)=>txt(r[w - 7 + i]) === txt(r[w - 3 + i])))){ return b; }
	const cut = (arr)=>(arr ? arr.slice(0, w - 4) : arr);
	return { ...b, headers: cut(b.headers), rows: b.rows.map(cut), aligns: cut(b.aligns), groups: g.slice(0, n - 1) };
}
