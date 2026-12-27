// 盘面文字排布(竖排 / 环排 / 径向列)与度数、宿度、速度文字
// 从 GuoLaoMoiraWheel.js 按职责拆出(门面保留原导入路径与对外导出;读源码的检查读「子模块 + 门面」全集,见 scripts/source-sets.json)。
import React from 'react';   // 下面的 JSX 按旧式编译成 React.createElement(测试环境不自动补)
import { perCharTextProps, toDisplayScript } from '../../../utils/scriptMode';
import { isUiEnglish } from '../../../utils/uiEnglish';
import { point, tangentRotate, norm, radialLine } from './geometry';
import { BLACK, GREEN, HALF_STELLAR, FULL_STELLAR } from './constants';

// 多字沿圆弧分开排布(各字正立,择日盘 arcUprightText 同款):字距按半径换算弧角,
// 下半圆字序翻转保证恒从左到右顺读——每字落在扇形中线附近,不越扇界。
export function arcUprightTextMoira(text, radius, centerTheta, opt = {}){
	const word = String(text || '');
	const chars = Array.from(word);
	const n = chars.length;
	if(!n){ return null; }
	const size = opt.size || 20;
	const stepDeg = (size * (opt.spacing || 1.12)) / Math.max(1, radius) * 180 / Math.PI;
	const dir = Math.sin(centerTheta * Math.PI / 180) > 0 ? -1 : 1;
	return chars.map((ch, k)=>{
		const t = centerTheta + dir * (k - (n - 1) / 2) * stepDeg;
		const pt = point(radius, t);
		return (
			<text key={`amt-${k}`} {...perCharTextProps(word, k, ch)} x={pt.x} y={pt.y} fill={opt.color || BLACK} fontSize={size} fontWeight={opt.weight || 600} textAnchor="middle" dominantBaseline="central">{ch}</text>
		);
	});
}

function cleanText(text){
	return `${text || ''}`.replace(/\s+/g, '');
}

export function formatGodName(name){
	let val = cleanText(name);
	if(!val){
		return '';
	}
	val = val.split(/[\/／]/)[0];
	const aliases = {
		天乙贵人: '天贵',
		玉堂贵人: '玉贵',
	};
	return aliases[val] || val;
}

function splitColumns(text, maxPerCol){
	const raw = cleanText(text);
	if(!raw){
		return [];
	}
	if(raw.indexOf('|') >= 0){
		return raw.split('|').filter(Boolean);
	}
	const cols = [];
	for(let i = 0; i < raw.length; i += maxPerCol){
		cols.push(raw.slice(i, i + maxPerCol));
	}
	return cols;
}

export function verticalText(text, x, y, opt = {}){
	const size = opt.size || 22;
	const gap = opt.gap || size * 1.02;
	const maxPerCol = opt.maxPerCol || 5;
	const cols = splitColumns(text, maxPerCol);
	const colGap = opt.colGap || size * 0.92;
	const fill = opt.color || BLACK;
	const weight = opt.weight || 400;
	const opacity = opt.opacity === undefined ? 1 : opt.opacity;
	const nodes = [];
	cols.forEach((col, colIdx)=>{
		const chars = Array.from(col);
		const startY = y - (chars.length - 1) * gap / 2;
		const colX = x + (cols.length - 1) * colGap / 2 - colIdx * colGap;
		chars.forEach((ch, i)=>{
			const textProps = {
				x: colX,
				y: startY + i * gap,
				fontSize: size,
				fontWeight: weight,
				textAnchor: 'middle',
				dominantBaseline: 'central',
				opacity,
			};
			nodes.push(
				<text
					key={`${text}-${colIdx}-${i}-${x}-${y}`}
					{...textProps}
					fill={fill}
				>
					{ch}
				</text>
			);
		});
	});
	return nodes;
}

export function horizontalRingText(text, radius, theta, opt = {}){
	const p = point(radius, theta);
	const rotate = tangentRotate(theta);
	return (
		<text
			x={p.x}
			y={p.y}
			fill={opt.color || BLACK}
			fontSize={opt.size || 22}
			fontWeight={opt.weight || 400}
			fontFamily={opt.family || undefined}
			textAnchor="middle"
			dominantBaseline="central"
			transform={opt.upright ? undefined : `rotate(${rotate} ${p.x} ${p.y})`}
			data-horosa-i18n={opt.i18n || undefined}
		>
			{text}
		</text>
	);
}

// 拼音写法相同的宿:尾、危、胃都是 Wei,毕、壁都是 Bi。英文档里它们带上度主一起写(尾火 → Wei-Fire、壁水 → Bi-Water),
// 与右栏各表、盘心命度的写法一致;其余宿名、其余语言原样。
const SAME_PINYIN = ['尾', '危', '胃', '毕', '壁'];
export function mansionDisplayName(name){
	return isUiEnglish() && SAME_PINYIN.indexOf(name) >= 0 ? FULL_STELLAR[HALF_STELLAR.indexOf(name)] : name;
}
// 「危 0°12′」这种「宿名 + 空格 + 度数」的整句,只换开头的宿名
export function mansionDisplayText(text){
	return `${text || ''}`.replace(/^(\S)(?=\s)/, (name)=>mansionDisplayName(name));
}

// 拉丁字宽估算(em)。盘面字体是宋体类,西文偏宽;只用来定字号与让线,宁可估宽一点
export function latinTextEm(text){
	return Array.from(`${text || ''}`).reduce((sum, ch)=>sum + (/[MW]/.test(ch) ? 0.95 : (/[ijltfrI'. ]/.test(ch) ? 0.36 : (/[A-Zmw]/.test(ch) ? 0.74 : 0.53))), 0);
}

// 英文档的宿名带。拉丁字比汉字长得多:沿圈横写(与宫名带同向),字号按这一宿占的弧长收;
// 再窄也不小于 RING_MIN,多出来的宽度由两旁的宿名让:它们收一点字号、往外挪一点。被字盖到的宿界线在字的上下断开,线不从字里穿过。
//   sectors = [{ name, start, span }](start 起始角、span 跨度,均为度;角度随序号递减)
//   返回 { labels: [{ text, size, theta }], cut: (edgeTheta)=>是否要在字处断开 }
const RING_MAX = 20;
const RING_MIN = 14;
const RING_PAD = 3;   // 字与宿界线之间留的空
export function latinMansionLayout(sectors, radius){
	const unit = radius * Math.PI / 180;
	const n = sectors.length;
	const clamp = (v)=>Math.max(RING_MIN, Math.min(RING_MAX, v));
	const rows = sectors.map((s)=>{
		const text = toDisplayScript(mansionDisplayName(s.name), 'guolao');
		const em = Math.max(0.5, latinTextEm(text));
		const arc = s.span * unit;
		const size = clamp((arc - RING_PAD * 2) / em);
		return { text, em, arc, size, over: Math.max(0, em * size + RING_PAD * 2 - arc) / 2, at: 0, mid: s.start - s.span / 2 };
	});
	rows.forEach((row, i)=>{
		if(row.over > 0){ return; }
		const prev = rows[(i + n - 1) % n].over;
		const next = rows[(i + 1) % n].over;
		row.size = clamp((row.arc - RING_PAD * 2 - prev - next) / row.em);
		row.at = (prev - next) / 2;   // 往没有被占的那一边挪
	});
	// 仍挤在一起的(两个窄宿挨着)互相推开
	for(let round = 0; round < 12; round++){
		for(let i = 0; i < n; i++){
			const a = rows[i];
			const b = rows[(i + 1) % n];
			const apart = (a.arc + b.arc) / 2 + b.at - a.at;
			const need = (a.em * a.size + b.em * b.size) / 2 + RING_PAD;
			if(apart < need){ a.at -= (need - apart) / 2; b.at += (need - apart) / 2; }
		}
	}
	const labels = rows.map((row)=>({ text: row.text, size: row.size, theta: row.mid - row.at / unit }));
	const cut = (edgeTheta)=>rows.some((row, i)=>{
		const gap = Math.abs(((edgeTheta - labels[i].theta + 540) % 360 + 360) % 360 - 180) * unit;
		return gap < row.em * row.size / 2 + 2;
	});
	return { labels, cut };
}

// 宿界线:不与字相碰 → 整条;相碰 → 只画字的上下两小段
export function mansionEdgeLine(theta, inner, outer, broken, mid, half, opt){
	if(!broken){ return radialLine(theta, inner, outer, opt); }
	return (
		<g>
			{mid - half > inner ? radialLine(theta, inner, mid - half, opt) : null}
			{outer > mid + half ? radialLine(theta, mid + half, outer, opt) : null}
		</g>
	);
}

export function pairedRadialText(text, theta, inner, outer, opt = {}){
	const word = cleanText(text);
	const chars = Array.from(word);
	if(!chars.length){
		return null;
	}
	const band = Math.max(1, outer - inner);
	const branch = chars.slice(1).join('');
	const items = [
		{key: 'outer', value: chars[0], idx: 0, radius: inner + band * 0.68},
		{key: 'inner', value: branch || chars[1] || '', idx: 1, radius: inner + band * 0.34},
	].filter((item)=>item.value);
	return (
		<g className="moira-paired-radial-text">
			{items.map((item)=>{
				const p = point(item.radius, theta);
				return (
					<text
						key={`${text}-${item.key}-${theta}`}
						{...perCharTextProps(word, item.idx, item.value)}
						x={p.x}
						y={p.y}
						fill={item.key === 'outer' ? (opt.primaryColor || opt.color || BLACK) : (opt.secondaryColor || opt.color || BLACK)}
						fontSize={opt.size || 22}
						fontWeight={opt.weight || 600}
						textAnchor="middle"
						dominantBaseline="central"
					>
						{item.value}
					</text>
				);
			})}
		</g>
	);
}

export function radialStackText(text, theta, inner, outer, opt = {}){
	const word = cleanText(text);
	const chars = Array.from(word);
	if(!chars.length){
		return [];
	}
	const size = opt.size || 24;
	const step = opt.step || size * 1.04;
	const usableOuter = outer - size * 0.5;
	const usableInner = inner + size * 0.5;
	const stackHeight = (chars.length - 1) * step;
	const start = Math.min(usableOuter, (usableInner + usableOuter + stackHeight) / 2);
	const fill = opt.color || GREEN;
	const weight = opt.weight || 600;
	const opacity = opt.opacity === undefined ? 1 : opt.opacity;
	return chars.map((ch, idx)=>{
		const p = point(start - idx * step, theta);
		return (
			<text
				key={`${text}-${theta}-${idx}`}
				{...perCharTextProps(word, idx, ch)}
				x={p.x}
				y={p.y}
				fill={fill}
				fontSize={size}
				fontWeight={weight}
				textAnchor="middle"
				dominantBaseline="central"
				opacity={opacity}
			>
				{ch}
			</text>
		);
	});
}

export function radialColumns(items, centerTheta, inner, outer, opt = {}){
	const list = (items || []).filter(Boolean);
	if(!list.length){
		return [];
	}
	const arc = opt.arc || 24;
	const maxStep = opt.maxStep || 5.2;
	const minStep = opt.minStep || 2.8;
	const rawStep = list.length <= 1 ? 0 : arc / (list.length - 1);
	const step = list.length <= 1 ? 0 : (
		opt.fitArc ? Math.min(maxStep, rawStep) : Math.max(minStep, Math.min(maxStep, rawStep))
	);
	const start = centerTheta + step * (list.length - 1) / 2;
	const nodes = [];
	list.forEach((item, idx)=>{
		const theta = start - idx * step;
		nodes.push(...radialStackText(item, theta, inner, outer, opt));
	});
	return nodes;
}

export function godTextSize(count){
	if(count > 22){
		return 11;
	}
	if(count > 18){
		return 13;
	}
	if(count > 14){
		return 15;
	}
	if(count > 10){
		return 17;
	}
	if(count > 6){
		return 19;
	}
	return 21;
}

export function godColumnStep(count){
	if(count > 22){
		return {minStep: 0.9, maxStep: 1.25, arc: 27};
	}
	if(count > 18){
		return {minStep: 1.1, maxStep: 1.55, arc: 27};
	}
	if(count > 14){
		return {minStep: 1.35, maxStep: 1.9, arc: 27};
	}
	if(count > 10){
		return {minStep: 1.8, maxStep: 2.7, arc: 27};
	}
	return {minStep: 2.7, maxStep: 5.1, arc: 25};
}

// 一宫神煞的列距与字号:平常按上面两张表;一宫太多、贴里那排字会叠到一起时,先把整宫 30° 用满,还放不下才缩字号。
// gods 已按显示写法;inner / outer = 字所在的环带;dual = 奇偶分上下两层(同层相邻两列隔两个列距)
const GOD_GLYPH_W = 0.94;   // 汉字实际占字号的宽
export function godRingFit(gods, inner, outer, dual, fixedSize){
	const n = gods.length;
	const table = godColumnStep(n);
	let size = fixedSize || godTextSize(n);
	let step = n <= 1 ? 0 : Math.min(table.maxStep, table.arc / (n - 1));
	if(n > 1){
		const rows = Math.max(...gods.map((g)=>Array.from(cleanText(g)).length));
		const per = dual ? 2 : 1;
		const stack = (rows - 1) * size * 1.04;
		const rIn = Math.min(outer - size * 0.5, (inner + outer + stack) / 2) - stack;
		const need = size * GOD_GLYPH_W * 180 / Math.PI / rIn;
		if(step * per < need){
			step = Math.max(step, 30 / (n + 0.5));
			size = Math.min(size, rIn * step * per * Math.PI / 180);   // 字与字之间留一丝缝
		}
	}
	return { size, step };
}

export function signIndexFromDegree(degree){
	return Math.floor(norm(degree) / 30) % 12;
}

export function dmsText(value){
	let val = Number(value);
	if(!Number.isFinite(val)){
		return '';
	}
	val = ((val % 30) + 30) % 30;
	let deg = Math.floor(val);
	const minFloat = (val - deg) * 60;
	let min = Math.floor(minFloat);
	let sec = Math.round((minFloat - min) * 60);
	if(sec >= 60){
		sec = 0;
		min += 1;
	}
	if(min >= 60){
		min = 0;
		deg += 1;
	}
	return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}′${String(sec).padStart(2, '0')}″`;
}

// 宿内度专用度分秒(不做 %30 折叠——宿距可超 30°,如井宿 33°)。
function suDmsText(value){
	let val = Number(value);
	if(!Number.isFinite(val)){
		return '';
	}
	val = ((val % 360) + 360) % 360;
	let deg = Math.floor(val);
	const minFloat = (val - deg) * 60;
	let min = Math.floor(minFloat);
	let sec = Math.round((minFloat - min) * 60);
	if(sec >= 60){ sec = 0; min += 1; }
	if(min >= 60){ min = 0; deg += 1; }
	return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}′${String(sec).padStart(2, '0')}″`;
}

// 宿内度:显示度 − 所落宿的界起点(宿界表与显示度同口径,displayCoord 保证同体系)。
// 无宿界表回退 null(调用方退回旧行为)。
// 显示度落在哪一宿(与 suOffsetText 同一张宿界表、同一个度):赤仪「上升取法 · 经典」把上升换成东点黄经后,
// 宿名也要按换过的度取,不能用后端按真赤经算的 su28,否则宿名与宿内度不同源
export function suNameOf(degree, stars){
	if(!stars || !stars.length){ return null; }
	const d = norm(degree);
	let best = null;
	let maxStar = null;
	stars.forEach((s)=>{
		const r = Number(s.ra);
		if(!Number.isFinite(r)){ return; }
		if(r <= d && (best === null || r > Number(best.ra))){ best = s; }
		if(maxStar === null || r > Number(maxStar.ra)){ maxStar = s; }
	});
	const hit = best || maxStar;
	return hit ? (hit.name || HALF_STELLAR[stars.indexOf(hit)] || null) : null;
}

export function suOffsetText(degree, stars){
	if(!stars || !stars.length){
		return null;
	}
	const d = norm(degree);
	let bound = null;
	for(let i = 0; i < stars.length; i++){
		const r = Number(stars[i].ra);
		if(!Number.isFinite(r)){ continue; }
		if(r <= d && (bound === null || r > bound)){ bound = r; }
	}
	if(bound === null){
		let maxR = null;
		stars.forEach((s)=>{ const r = Number(s.ra); if(Number.isFinite(r) && (maxR === null || r > maxR)){ maxR = r; } });
		if(maxR === null){ return null; }
		bound = maxR - 360;
	}
	return suDmsText(d - bound);
}
