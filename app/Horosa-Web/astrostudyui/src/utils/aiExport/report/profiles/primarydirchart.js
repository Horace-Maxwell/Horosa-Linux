// 主限法盘 · 导出文档。双盘:内圈本命,外圈推到所选时间的主限位。盘图旁先给所选时间与弧,
// 再是主限位触及本命的紧密相位(由两套位置算出)、星位与宫头的本命 / 主限对照,完整档接其余虚点。
import { raw, num, list, join, strong, table, kvs, section } from '../cells';
import { orbText } from '../natalFacts';
import { readBirth, stamp, ageOn, ageNow, bodyRows, cuspRows, moved } from './directionsKit';

const MAIN = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星', '北交', '南交', '福点', '精神点'];
const TWINS = [['弱点', '必然点'], ['爱点', '爱欲点'], ['勇点', '勇气点'], ['赢点', '胜利点'], ['罪点', '报应点']];
const ASPECTS = [[0, '合相'], [60, '六合'], [90, '刑'], [120, '拱'], [180, '冲']];
const ORB = 1;
const arcBetween = (a, b)=>((a - b) % 360 + 540) % 360 - 180;

// 主限位与本命位的黄经相位,容许 1 度;入相 / 离相按推进方向定
function touches(natal, moving, converse){
	const out = [];
	moving.forEach((p)=>natal.forEach((n)=>{
		if(p.name === n.name || p.pos.lon === null || n.pos.lon === null){ return; }
		const gap = arcBetween(p.pos.lon, n.pos.lon);
		ASPECTS.forEach(([deg, name])=>{
			[1, -1].forEach((side)=>{
				if((deg === 0 || deg === 180) && side < 0){ return; }
				const dev = arcBetween(gap, side * deg);
				if(Math.abs(dev) <= ORB){ out.push({ p, n, name, dev, applying: converse ? dev > 0 : dev < 0 }); }
			});
		});
	}));
	return out.sort((a, b)=>Math.abs(a.dev) - Math.abs(b.dev));
}
// 界主没变只写一个;推进后换了界,写成「旧 → 新」并着重
const termCell = (a, b)=>(!b || !a || a.term === b.term ? (a || b).term : strong(join([a.term, b.term], ' → ')));

export function buildPrimaryDirChartDoc(snap, { now, level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	const A = '本命盘配置';
	const B = '主限法盘配置';
	const natal = bodyRows(snap, A);
	const moving = bodyRows(snap, B);
	if(!natal.length || !moving.length){ return null; }
	const birth = readBirth(snap, extra);
	const set = {};
	snap.kvs('主限法盘设置').forEach((it)=>{ set[it.k] = it.v; });
	const at = stamp(set['时间选择']);
	const arc = `${set['当前Arc'] || ''}`.match(/^(-?)(\d+)度(\d+)分$/);
	const dirs = `${set['向运方向'] || ''}`;
	const converse = !/顺向/.test(dirs) && /逆向/.test(dirs);

	const when = section('shijian', 'now', '所选时间', kvs([
		{ k: '时刻', v: raw(set['时间选择']) }, { k: '该时年龄', v: at ? num(ageOn(birth.day, at.day)) : '' },
		{ k: '主限弧', v: raw(arc ? `${arc[1]}${Number(arc[2])}°${arc[3].padStart(2, '0')}′` : set['当前Arc']) }, { k: '向运方向', v: /顺向.*逆向/.test(dirs) ? list(['顺向', '逆向']) : (converse ? '逆向' : dirs && '顺向') },
		{ k: '度数换算', v: set['度数换算'] }, { k: '弧算法', v: set['弧算法（主限法表用）'] }, { k: '盘面宫制', v: set['盘面宫制（外圈宫头）'] }, { k: '日期年长', v: set['日期年长'] },
	]), { from: ['主限法盘设置'], lead: true });

	const cusp0 = cuspRows(snap, A);
	const cusp1 = cuspRows(snap, B);
	const axis = (l)=>[[1, '上升'], [10, '中天']].map(([h, name])=>{ const c = l.find((x)=>x.house === h); return c ? { name, pos: c.pos } : null; }).filter(Boolean);
	const key = (l)=>l.filter((x)=>MAIN.slice(0, 11).concat('福点').includes(x.name));
	const hits = touches(key(natal).concat(axis(cusp0)), key(moving).concat(axis(cusp1)), converse);
	const both = /顺向.*逆向/.test(dirs);
	const touch = hits.length ? section('chuji', 'relation', '主限位触及本命（1 度内）', table(['主限', '相位', '本命', '误差'].concat(both ? [] : ['入离']), hits.map((h)=>[h.p.name, h.name, h.n.name, raw(orbText(h.dev))].concat(both ? [] : [h.applying ? '入相' : '离相'])), { aligns: ['left', 'left', 'left', 'right'] }), { from: [A, B] }) : null;

	const find = (l, n)=>(l.find((x)=>x.name === n) || {}).pos;
	const names = natal.map((x)=>x.name).concat(moving.map((x)=>x.name)).filter((x, i, a)=>a.indexOf(x) === i);
	const info = (n)=>natal.find((x)=>x.name === n) || moving.find((x)=>x.name === n);
	const place = (x)=>(x ? x.cell : '');
	const main = names.filter((n)=>MAIN.includes(n));
	const stars = section('xingwei', 'chart', '星位对照', table(['星', '宫', '主宰宫', '本命', '主限', '界主', '位移', '顺逆'], main.map((n)=>{
		const a = find(natal, n);
		const b = find(moving, n);
		const x = info(n);
		return [n, num(x.house), list(x.rules.map((r)=>num(r)), ', '), place(a), place(b), termCell(a, b), raw(moved(a, b)), x.retro ? '逆行' : ''];
	}), { aligns: ['left', 'right'] }), { from: [A, B] });
	// 同一个点快照里有两个叫法、宫与两处位置全同:并成一行,两个名字都留
	const same = (p, q)=>(p ? p.lon : null) === (q ? q.lon : null);
	const twin = (n)=>TWINS.find((t)=>t.includes(n) && names.includes(t[0]) && names.includes(t[1]) && num(info(t[0]).house).v === num(info(t[1]).house).v && same(find(natal, t[0]), find(natal, t[1])) && same(find(moving, t[0]), find(moving, t[1])));
	const label = (n)=>(twin(n) ? twin(n).join('、') : n);
	const others = names.filter((n)=>!MAIN.includes(n) && !(twin(n) && twin(n)[1] === n));
	const points = others.length ? section('xudian', 'detail', '其余虚点', table(['点', '宫', '本命', '主限', '界主'], others.map((n)=>{ const a = find(natal, n); const b = find(moving, n); const x = info(n); return [x.retro ? join([label(n), '逆行'], ' · ') : label(n), num(x.house), place(a), place(b), termCell(a, b)]; }), { aligns: ['left', 'right'] }), { level: 'full', from: [A, B] }) : null;
	const cusps = cusp0.length ? section('gongtou', 'chart', '宫头对照', table(['宫', '本命', '主限', '界主', '位移'], cusp0.map((c)=>{ const b = (cusp1.find((x)=>x.house === c.house) || {}).pos; return [num(c.house), place(c.pos), place(b), termCell(c.pos, b), raw(moved(c.pos, b))]; })), { from: [A, B] }) : null;
	// 本命圈取平交点时,南北交的位移里掺着平、真两种交点之差
	const gap = (n)=>{ const a = find(natal, n); const b = find(moving, n); return a && b && a.lon !== null && b.lon !== null ? ((b.lon - a.lon + 540) % 360) - 180 : null; };
	const nodeOff = gap('北交') !== null && gap('太阳') !== null && Math.abs(gap('北交') - gap('太阳')) > 0.25;
	const notes = section('dupan', 'glossary', '读盘', kvs([
		{ k: '内圈', v: '本命盘。' }, { k: '外圈', v: '按所选时间与上列口径推出的主限位，投影回黄道后套在本命盘外。' },
		nodeOff ? { k: '南北交', v: '本命盘按「月交点」的设置取平交点，主限一圈用真交点推，所以南北交的位移与别的星不同。' } : null,
		fullDoc ? { k: '位移', v: '主限位减本命位的黄经差；逆行星盘面仍按本命标注逆行。' } : null,
	]), { from: ['主限法盘说明'] });

	const age = ageNow(birth, now);
	return { key: 'primarydirchart', tech: '主限法盘', title: '主限法盘', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [when, touch, stars, cusps, points, notes].filter(Boolean) };
}
