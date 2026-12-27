// 还没有盘时中栏的空盘:就是我们自己那张星盘(AstroChartCircle 的经典盘面)什么都还没填的样子 ——
// 同样的圈距与线宽、十二宫头上的星座字、里圈宫号、四轴加粗、同一份盘面墨色;没有度数、没有星、没有相位线。
// 用 svg 画:宽窄高矮按中栏自己缩放,不用量尺寸。children = 落在盘心的一句话或一颗按钮。
import React, { useEffect, useState } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { watchChartAppearance } from '../../utils/chartDrawGuard';
import './blankWheel.less';

// 圈的半径(盘半径 288):外圈 · 宫头字圈内缘 · 宫号圈外缘 · 宫号圈内缘;比例取自经典盘面
const R = 288;
const RINGS = [R, R * 0.923, R * 0.529, R * 0.475];
// 上升在左,逆时针排;deg = 从上升起算的角度
const at = (deg, r) => {
	const t = (deg * Math.PI) / 180;
	return { x: 300 - Math.cos(t) * r, y: 300 + Math.sin(t) * r };
};
const ray = (deg) => {
	const a = at(deg, RINGS[3]);
	const b = at(deg, RINGS[1]);
	return `M${a.x} ${a.y}L${b.x} ${b.y}`;
};
const HOUSES = Array.from({ length: 12 }, (_, i) => i);
const CUSPS = HOUSES.filter((i) => i % 3 !== 0).map((i) => ray(i * 30)).join('');
const AXES = HOUSES.filter((i) => i % 3 === 0).map((i) => ray(i * 30)).join('');

export default function BlankWheel({ children, className = '' }) {
	const [, redraw] = useState(0);
	useEffect(() => watchChartAppearance(() => redraw((n) => n + 1)), []);   // 盘面墨色画的那一刻读:切亮暗重画
	const ink = AstroConst.AstroColor.Stroke;
	return (
		<div className={`xq-blank-wheel ${className}`.trim()}>
			<svg className="horosa-plain-text-board" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
				<g fill="none" stroke={ink}>
					{RINGS.map((r, i) => <circle key={r} cx={300} cy={300} r={r} strokeWidth={i ? 0.75 : 0.95} />)}
					<path d={CUSPS} strokeWidth={0.7} />
					<path d={AXES} strokeWidth={1.4} />
				</g>
				{HOUSES.map((i) => {
					const sign = AstroConst.LIST_SIGNS[i];
					const p = at(i * 30, (RINGS[0] + RINGS[1]) / 2);
					const q = at(i * 30 + 15, (RINGS[2] + RINGS[3]) / 2);
					return (
						<g key={sign}>
							<text x={p.x} y={p.y} className="xq-blank-wheel-sign" fontSize={17} style={{ fontFamily: AstroConst.AstroChartFont, fill: AstroConst.AstroColor[sign] }}>{AstroText.AstroMsg[sign]}</text>
							<text x={q.x} y={q.y} className="xq-blank-wheel-house" fontSize={12} fill={ink}>{i + 1}</text>
						</g>
					);
				})}
			</svg>
			{children ? <div className="xq-blank-wheel-core">{children}</div> : null}
		</div>
	);
}
