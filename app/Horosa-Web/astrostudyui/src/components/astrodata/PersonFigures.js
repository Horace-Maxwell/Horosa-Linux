// 名人录右页:这个人的一张图 —— 占星圆盘 / 四柱 / 紫微十二宫 / 七政要点。只画要点,细看点「用某技法打开」。
import React, { useEffect, useMemo, useState } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import { signElementInk } from '../../utils/signElementInk';
import { watchChartAppearance } from '../../utils/chartDrawGuard';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { Han } from './RollList';
import { SIGN_IDS, degreeText, ganElement, lordName, pinyinOf, pointGlyph, pointName, signGlyph, signName, zhiElement } from './rollText';

const mod360 = (v)=>((v % 360) + 360) % 360;
const PLANETS = [AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO];
const ASPECTS = [{ angle: 60, orb: 4 }, { angle: 90, orb: 6 }, { angle: 120, orb: 6 }, { angle: 180, orb: 7 }];

// 挤在一起的星沿圈让开(角距不小于 gap),牵一根短线回到真位置。次序不变,只往两边推
export function spreadAngles(items, gap){
	const list = items.map((it)=>({ ...it, at: it.lon })).sort((a, b)=>a.lon - b.lon);
	const n = list.length;
	if(n < 2 || n * gap >= 360){ return list; }
	for(let round = 0; round < 200; round += 1){
		let moved = false;
		for(let k = 0; k < n; k += 1){
			const a = list[k];
			const b = list[(k + 1) % n];
			const d = b.at + (k === n - 1 ? 360 : 0) - a.at;   // 不取模:挤过头时 d 为负,照样推开
			if(d < gap - 1e-6){ const push = (gap - d) / 2; a.at -= push; b.at += push; moved = true; }
		}
		if(!moved){ break; }
	}
	return list;
}

export function AstroFigure({ sky, sun, moon, asc, timed }){
	const [, redraw] = useState(0);
	useEffect(()=>watchChartAppearance(()=>redraw((n)=>n + 1)), []);   // 相位线用盘面配色,切亮暗要重画
	const model = useMemo(()=>{
		const objects = sky ? sky.chart.objects : [];
		const find = (id)=>objects.find((o)=>o.id === id);
		const ascLon = timed ? (find(AstroConst.ASC) ? find(AstroConst.ASC).lon : asc) : null;
		const mc = timed && find(AstroConst.MC) ? find(AstroConst.MC).lon : null;
		const planets = sky ? PLANETS.map((id)=>find(id)).filter(Boolean).map((o)=>({ id: o.id, lon: o.lon, retro: o.lonspeed < 0 && o.id !== AstroConst.SUN && o.id !== AstroConst.MOON }))
			: [{ id: AstroConst.SUN, lon: sun }, { id: AstroConst.MOON, lon: moon }];
		const houses = timed && sky ? (sky.chart.houses || []).map((h)=>({ n: +`${h.id}`.replace('House', ''), lon: h.lon })).sort((a, b)=>a.n - b.n) : [];
		const lines = [];
		planets.forEach((a, x)=>planets.slice(x + 1).forEach((b)=>{
			const d = Math.abs(((a.lon - b.lon + 540) % 360) - 180);
			const asp = ASPECTS.find((t)=>Math.abs(d - t.angle) <= t.orb);
			if(asp){ lines.push({ a: a.lon, b: b.lon, angle: asp.angle }); }
		}));
		return { ascLon, mc, planets: spreadAngles(planets, 11.5), houses, lines };
	}, [sky, sun, moon, asc, timed]);
	const start = model.ascLon === null || Number.isNaN(model.ascLon) ? 0 : model.ascLon;
	const at = (lon, r)=>{ const a = (180 + (lon - start)) * Math.PI / 180; return [200 + r * Math.cos(a), 200 - r * Math.sin(a)]; };
	const seg = (lon, r1, r2)=>{ const [x1, y1] = at(lon, r1); const [x2, y2] = at(lon, r2); return { x1, y1, x2, y2 }; };
	const R = { out: 192, zod: 162, star: 137, house: 104, core: 92 };
	const band = (lon)=>{ const [x1, y1] = at(lon, 177); const [x2, y2] = at(lon + 30, 177); return `M${x1} ${y1}A177 177 0 0 0 ${x2} ${y2}`; };
	return (
		<svg className="adb-wheel" viewBox="0 0 400 400" role="img" aria-label="本命盘缩图">
			<circle cx="200" cy="200" r={R.out} />
			<circle cx="200" cy="200" r={R.zod} />
			<circle className="is-faint" cx="200" cy="200" r={R.house} />
			<circle className="is-faint" cx="200" cy="200" r={R.core} />
			{SIGN_IDS.map((id, k)=>{ const [x, y] = at(k * 30 + 15, 177); return (<g key={id}><path className="adb-band" d={band(k * 30)} style={{ stroke: signElementInk(id) }} /><line {...seg(k * 30, R.zod, R.out)} /><text className="adb-glyph" x={x} y={y} style={{ fill: signElementInk(id) }}>{signGlyph(k)}</text></g>); })}
			{Array.from({ length: 72 }, (_, k)=>(k % 6 ? <line key={k} className="is-faint" {...seg(k * 5, R.zod - (k % 2 ? 3 : 5), R.zod)} /> : null))}
			{model.houses.map((h, k)=>{
				const next = model.houses[(k + 1) % model.houses.length];
				const mid = h.lon + mod360(next.lon - h.lon) / 2;
				const [x, y] = at(mid, 98);
				return (<g key={h.n}>{(h.n - 1) % 3 ? <line className="is-faint" {...seg(h.lon, R.core, R.zod)} /> : null}<text className="adb-wheel-house" x={x} y={y}>{h.n}</text></g>);
			})}
			{model.lines.map((l, k)=>{ const [x1, y1] = at(l.a, R.core); const [x2, y2] = at(l.b, R.core); return <line key={k} className="adb-asp" style={{ stroke: AstroConst.AstroColor[`Asp${l.angle}`] }} x1={x1} y1={y1} x2={x2} y2={y2} />; })}
			{model.ascLon !== null && !Number.isNaN(model.ascLon) ? (
				<g className="adb-axis"><line {...seg(model.ascLon, R.core, R.zod)} /><line {...seg(model.ascLon + 180, R.core, R.zod)} />
					{model.mc === null ? null : <><line {...seg(model.mc, R.core, R.zod)} /><line {...seg(model.mc + 180, R.core, R.zod)} /></>}</g>
			) : null}
			{model.planets.map((p)=>{
				const [x, y] = at(p.at, R.star);
				return (<g key={p.id} className="adb-planet"><line {...seg(p.lon, R.zod - 7, R.zod)} /><text className="adb-glyph" x={x} y={y} style={{ fill: signElementInk(SIGN_IDS[Math.floor(mod360(p.lon) / 30)]) }}>{pointGlyph(p.id)}</text></g>);
			})}
		</svg>
	);
}
const ANGLE_SHORT = { [AstroConst.ASC]: { en: 'Asc', ja: 'ASC' }, [AstroConst.MC]: { en: 'MC', ja: 'MC' } };
export function AstroTable({ sky, sun, moon, asc, timed, lang }){
	const rows = useMemo(()=>{
		if(!sky){ return [{ id: AstroConst.SUN, lon: sun }, { id: AstroConst.MOON, lon: moon }].concat(timed ? [{ id: AstroConst.ASC, lon: asc }] : []); }
		const want = timed ? [AstroConst.ASC, AstroConst.MC] : [];
		return PLANETS.concat(want).map((id)=>sky.chart.objects.find((o)=>o.id === id)).filter(Boolean)
			.map((o)=>({ id: o.id, lon: o.lon, house: timed && PLANETS.indexOf(o.id) >= 0 ? +`${o.house}`.replace('House', '') : 0, retro: o.lonspeed < 0 && PLANETS.indexOf(o.id) > 1 }));
	}, [sky, sun, moon, asc, timed]);
	return (
		<ul className="adb-placements">
			{rows.map((r)=>{
				const k = Math.floor(mod360(r.lon) / 30);
				const ink = { color: signElementInk(SIGN_IDS[k]) };
				const short = ANGLE_SHORT[r.id] ? ANGLE_SHORT[r.id][lang] : '';
				return (
					<li key={r.id}>
						<i className="adb-glyph" aria-hidden="true">{pointGlyph(r.id)}</i><span>{short || pointName(r.id)}</span>
						{lang === 'en' ? <i className="adb-glyph" style={ink} title={signName(k)}>{signGlyph(k)}</i> : <span style={ink}>{signName(k)}</span>}
						<span className="adb-num">{degreeText(r.lon)}{r.retro ? (lang === 'en' ? ' R' : ' 逆') : ''}</span>
						<span className="adb-num">{r.house ? `${r.house}宫` : ''}</span>
					</li>
				);
			})}
		</ul>
	);
}

const inkOfGan = (c)=>({ color: `var(--horosa-bazi-${ganElement(c)})` });
const inkOfZhi = (c)=>({ color: `var(--horosa-bazi-${zhiElement(c)})` });
const ELEMENT_EN = { Wood: 'Wood', Fire: 'Fire', Earth: 'Earth', Metal: 'Metal', Water: 'Water' };
const TEN = { 比: '比肩', 劫: '劫财', 食: '食神', 伤: '伤官', 才: '偏财', 财: '正财', 杀: '七杀', 官: '正官', 枭: '偏印', 印: '正印' };
const ten = (t)=>TEN[t] || t || '';
export function BaziFigure({ bazi, timed, lang }){
	const fc = bazi.fourColumns;
	const cols = [['年柱', fc.year], ['月柱', fc.month], ['日柱', fc.day], ['时柱', timed ? fc.time : null]];
	const yun = (bazi.direction || []).slice(0, 8);
	const stat = bazi.wuxingStat && Array.isArray(bazi.wuxingStat.scores) ? bazi.wuxingStat.scores : [];
	const geju = bazi.gejuYongShen && bazi.gejuYongShen.geju ? bazi.gejuYongShen.geju.name : '';
	return (
		<div className="adb-bazi">
			<div className="adb-pillars">
				{cols.map(([label, col], k)=>(
					<div key={label} className={k === 2 ? 'is-day' : ''}>
						<span className="adb-cap">{label}</span>
						{col ? (<>
							<span className="adb-ten">{k === 2 ? '日主' : ten(col.stem.relative)}</span>
							<b className={EN_KEEP_CLASS} style={inkOfGan(col.stem.cell)}>{col.stem.cell}</b>
							<b className={EN_KEEP_CLASS} style={inkOfZhi(col.branch.cell)}>{col.branch.cell}</b>
							{lang === 'en' ? <span className="adb-py">{pinyinOf(col.stem.cell + col.branch.cell)}</span> : null}
							<span className="adb-cang">{(col.stemInBranch || []).map((s)=><span key={s.cell}><i className={EN_KEEP_CLASS} style={inkOfGan(s.cell)}>{s.cell}</i><span>{ten(s.relative)}</span></span>)}</span>
							<span className="adb-nayin">{col.naying}</span>
						</>) : <span className="adb-none adb-notime">没有出生时刻</span>}
					</div>
				))}
			</div>
			{timed && (geju || stat.length) ? (
				<p className="adb-bazi-line">{geju ? <span className="adb-geju">{geju}</span> : null}{stat.map((s)=><span key={s.key}><i style={{ color: `var(--horosa-bazi-${`${s.key}`.toLowerCase()})` }}>{lang === 'en' ? ELEMENT_EN[s.key] || s.label : s.label}</i> {s.percent}%</span>)}</p>
			) : null}
			{timed && yun.length ? (
				<div className="adb-yun">
					<span className="adb-cap">大运</span>
					<ol>{yun.map((d)=>(<li key={d.startYear}><b><Han text={d.mainDirect.ganzi} lang={lang} /></b><span>{lang === 'en' ? d.age : `${d.age}岁`}</span><span>{d.startYear}</span></li>))}</ol>
				</div>
			) : null}
		</div>
	);
}

// 十二宫照紫微页的位置:巳午未申在上,寅丑子亥在下
const CELL_AT = { 巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4], 酉: [2, 4], 戌: [3, 4], 亥: [4, 4], 子: [4, 3], 丑: [4, 2], 寅: [4, 1], 卯: [3, 1], 辰: [2, 1] };
export function ZiweiFigure({ chart, lang }){
	return (
		<div className="adb-ziwei">
			{chart.houses.map((h)=>{
				const zhi = h.ganzi.slice(-1);
				const [row, col] = CELL_AT[zhi];
				return (
					<div key={zhi} className={`${h.isLife ? 'is-life' : ''}${h.isBody ? ' is-body' : ''}`} style={{ gridRow: row, gridColumn: col }}>
						<span className="adb-zw-stars">{h.starsMain.length ? h.starsMain.map((s)=><b key={s.name}>{s.name}{s.sihua ? <i>{s.sihua}</i> : null}</b>) : <span className="adb-none">无主星</span>}</span>
						<span className="adb-zw-foot"><span>{h.name}{h.isBody ? ' · 身' : ''}</span><span>{lang === 'en' ? pinyinOf(h.ganzi) : h.ganzi}</span></span>
						<span className="adb-zw-foot"><span className="adb-num">{h.direction ? `${h.direction[0]}–${h.direction[1]}` : ''}</span></span>
					</div>
				);
			})}
			<div className="adb-zw-core" style={{ gridRow: '2 / 4', gridColumn: '2 / 4' }}>
				<b>{chart.wuxingJuText}</b>
				<span>命主 {chart.lifeMaster}</span>
				<span>身主 {chart.bodyMaster}</span>
			</div>
		</div>
	);
}

const degreeOf = (p)=>`${p.compactDegree || ''}`.replace(/^0*(\d+)\.(\d+)$/, '$1°$2′') || p.degree;
const suText = (s)=>`${s || ''}`.replace(/^(\S)\s*(\d+)度(\d+)分$/, (_, su, d, m)=>`${su} ${d}°${m.padStart(2, '0')}′`);
// 二十八宿:单写宿名,译文走宿名专用的那一份
const Su = ({ name })=><span data-horosa-i18n="xiu">{name}</span>;
export function QizhengFigure({ facts, lang }){
	const m = facts.masters;
	const [su, deg] = suText(facts.lifeSu).split(' ');
	const cells = [
		{ k: '命宫', v: facts.lifeZi ? <span className={EN_KEEP_CLASS}>{facts.lifeZi}</span> : '', s: m.mingStem && m.mingPalaceZi ? <Han text={`${m.mingStem}${m.mingPalaceZi}`} lang={lang} /> : '' },
		{ k: '命主', v: lordName(m.lifeMasterStar, lang), s: m.lifeMasterStar === m.lifeMaster ? '取宫主' : '取度主' },
		{ k: '度主', v: lordName(m.degMaster, lang), s: deg ? <span><Su name={su} /> {deg}</span> : su },
		{ k: '身主', v: lordName(m.bodyMaster, lang), s: facts.bodyZi ? `身宫在${facts.bodyZi}` : '' },
	];
	return (
		<div className="adb-qizheng">
			<div className="adb-masters">{cells.map((c)=>(<div key={c.k}><span className="adb-cap">{c.k}</span><b>{c.v || '—'}</b><span>{c.s}</span></div>))}</div>
			<ul className="adb-yao">
				{facts.planets.map((p)=>(<li key={p.id}><b>{lordName(p.name, lang)}</b><span>{p.signName}</span><span className="adb-num">{degreeOf(p)}</span>{p.su28 ? <span className="adb-su"><Su name={`${p.su28}`[0]} />{lang === 'zh' ? '宿' : null}</span> : <span />}</li>))}
			</ul>
		</div>
	);
}
