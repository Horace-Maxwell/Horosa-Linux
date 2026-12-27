// 风水 · 二十四山环 SVG（三合长生环 / 坐向 dial）。外环 24 山(各15°)+ 长生阶(内环) + 坐向高亮。
// 成熟设计:暖金外环 + 柔色内盘 + 长生阶语义色 + 坐向高亮。亮/暗双主题(--fs-* 令牌)。
// 尺寸/字号加大版:山名带更宽、长生阶自成一环、字体放大,便于阅读。
import React from 'react';
import { polar } from './chartGeom';
import { SHAN_ORDER, SHAN_CENTER_DEG } from '../fengshuiData';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { UI_EN, toDisplayScript } from '../../../utils/scriptMode';

const STAGE_JX_COLOR = { good: 'var(--fs-good)', bad: 'var(--fs-bad)', neutral: 'var(--fs-muted)' };

const mountainsOf = (pair)=>Array.from(pair || '');       // 双山「壬子」→ 两座山

// 英文的长生阶是「Di Wang (Prime)」这样一长串,一座山写一次就叠在一起:双山两座同一阶,英文合写一次,拼音一行、意思一行。
// data-fsd-zh = 原字,导出时换回去(导出恒为简体原文)
function StageEn({ c, at, r, turn, font }) {
	const [a, b] = mountainsOf(c.shuangshan).map((s)=>SHAN_CENTER_DEG[s]);
	const mid = a + (((b - a + 540) % 360) - 180) / 2 + turn;
	const [x, y] = polar(at, at, r, mid);
	const [, name, mean] = toDisplayScript(c.stage, 'fengshui').match(/^([^(]+?)\s*(?:\((.+)\))?$/) || [null, c.stage, ''];
	return (
		<text x={x} y={mean ? y - font * 0.12 : y + font * 0.34} fontSize={font} textAnchor="middle" fontWeight={660} fill={STAGE_JX_COLOR[c.jx] || 'var(--fs-muted)'} data-fsd-zh={c.stage}>
			{name}{mean ? <tspan x={x} dy={font * 1.08} fontSize={font * 0.86} fontWeight={500}>{mean}</tspan> : null}
		</text>
	);
}

// 长生阶一圈:中文、日文一座山写一次,英文双山合写一次
function Stages({ ring, at, r, turn, size }) {
	if (useUiScriptMode() === UI_EN) { return ring.map((c)=><StageEn key={c.shuangshan} c={c} at={at} r={r} turn={turn} font={Math.round(size * 0.0215)} />); }
	const font = Math.round(size * 0.027);                // ~19@700
	return ring.map((c)=>mountainsOf(c.shuangshan).map((s)=>{
		const [x, y] = polar(at, at, r, SHAN_CENTER_DEG[s] + turn);
		return <text key={s} x={x} y={y + font * 0.34} fontSize={font} textAnchor="middle" fontWeight={660} fill={STAGE_JX_COLOR[c.jx] || 'var(--fs-muted)'}>{c.stage}</text>;
	}));
}

// props: ring[{shuangshan, zhi, stage, jx}]、zuoShan、xiangShan、waterShan(净阴净阳的来水)、names 三山各叫什么、size、turn 整盘转多少度(0 = 正北在上)。
export default function TwentyFourShanRing({ ring = null, zuoShan = null, xiangShan = null, waterShan = null, names = ['坐', '向', '水'], size = 700, turn = 0 }) {
	const cx = size / 2; const cy = size / 2;
	const hasRing = Array.isArray(ring) && ring.length > 0;
	const rOuter = size / 2 - 6;                          // 外缘
	const rShanIn = rOuter - Math.round(size * 0.118);    // 山名带内缘(带宽 ~83@700)
	const rShan = (rOuter + rShanIn) / 2;                 // 山名半径
	const rStage = rShanIn - Math.round(size * 0.052);    // 长生阶半径(内一环)
	// 无长生阶(如净阴净阳)时中心圆更大,充分利用中间空间;有长生阶时给其留环。
	const rCenter = (hasRing ? rStage - Math.round(size * 0.05) : rShanIn - Math.round(size * 0.02));
	const shanFont = Math.round(size * 0.034);            // 山名字号 ~24@700
	const centerFont = Math.round(size * 0.033);          // 坐向字号 ~23@700

	const sectors = SHAN_ORDER.map((s)=>{
		const deg = SHAN_CENTER_DEG[s] + turn;
		const [lx, ly] = polar(cx, cy, rOuter, deg - 7.5);
		const [rx, ry] = polar(cx, cy, rOuter, deg + 7.5);
		const [lix, liy] = polar(cx, cy, rShanIn, deg - 7.5);
		const [rix, riy] = polar(cx, cy, rShanIn, deg + 7.5);
		const [tx, ty] = polar(cx, cy, rShan, deg);
		const isZuo = s === zuoShan; const isXiang = s === xiangShan;
		const hot = isZuo || isXiang || s === waterShan;
		const path = `M ${lix} ${liy} L ${lx} ${ly} A ${rOuter} ${rOuter} 0 0 1 ${rx} ${ry} L ${rix} ${riy} A ${rShanIn} ${rShanIn} 0 0 0 ${lix} ${liy} Z`;
		return (
			<g key={s}>
				<path d={path} fill={isXiang ? 'var(--fs-xiang)' : (hot ? 'var(--fs-zuo)' : 'var(--fs-tile)')}
					stroke={hot ? 'var(--fs-gold)' : 'var(--fs-grid)'} strokeWidth={hot ? 1.2 : 0.8} />
				<text x={tx} y={ty + shanFont * 0.34} fontSize={hot ? shanFont + 3 : shanFont} textAnchor="middle"
					fill={hot ? 'var(--fs-gold)' : 'var(--fs-text)'}
					fontWeight={hot ? 800 : 560}>{s}</text>
			</g>
		);
	});

	return (
		<svg role="group" aria-label="二十四山图" viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size, display: 'block' }} className="horosa-fs-ring">
			{/* 长生阶所在中间环底(有长生阶时) */}
			<circle cx={cx} cy={cy} r={rShanIn} fill="var(--fs-tile)" stroke="none" />
			{/* 中心圆(坐向) */}
			<circle cx={cx} cy={cy} r={rCenter} fill="var(--horosa-surface-raised)" stroke="var(--fs-grid)" strokeWidth={0.8} />
			{/* 外缘暖金环 + 山名带内缘线 */}
			<circle cx={cx} cy={cy} r={rOuter} fill="none" stroke="var(--fs-gold)" strokeWidth={1.4} strokeOpacity={0.55} />
			<circle cx={cx} cy={cy} r={rShanIn} fill="none" stroke="var(--fs-grid)" strokeWidth={0.9} />
			{hasRing ? <circle cx={cx} cy={cy} r={rCenter} fill="none" stroke="var(--fs-grid)" strokeWidth={0.7} /> : null}
			{sectors}
			{hasRing ? <Stages ring={ring} at={cx} r={rStage} turn={turn} size={size} /> : null}
			{(zuoShan || xiangShan) ? (
				<text x={cx} y={cy + centerFont * 0.34} fontSize={centerFont} textAnchor="middle" fontWeight={720} fill="var(--fs-text)">{[[names[0], zuoShan], [names[1], xiangShan], [names[2], waterShan]].filter((x)=>x[1]).map((x)=>`${x[0]}${x[1]}`).join('　')}</text>
			) : null}
		</svg>
	);
}
