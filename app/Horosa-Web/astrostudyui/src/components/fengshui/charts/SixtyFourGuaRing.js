// 风水 · 玄空大卦 向/坐 六十四卦 六爻卦象 SVG（向卦·坐卦并列，阳实阴虚，卦名/卦运/零正）。
// 亮/暗双主题(--fs-* 令牌)。上卦(外)在上、下卦(内)在下，自下而上六爻。
import React from 'react';
import { hexYao } from './chartGeom';   // 八卦二进制取自 fengshuiData.GUA8_BIN(与此前本文件内那份逐值相同)

function Hexagram({ x, y, w, yao, accent, lineH, gap }) {
	const yaoW = w;
	const rows = [];
	for (let i = 0; i < 6; i++) {
		const yy = y + (5 - i) * (lineH + gap);   // 初爻在底
		if (yao[i]) {
			rows.push(<rect key={i} x={x} y={yy} width={yaoW} height={lineH} rx={2} fill={accent} />);
		} else {
			const seg = (yaoW - 10) / 2;
			rows.push(<rect key={`${i}a`} x={x} y={yy} width={seg} height={lineH} rx={2} fill={accent} />);
			rows.push(<rect key={`${i}b`} x={x + seg + 10} y={yy} width={seg} height={lineH} rx={2} fill={accent} />);
		}
	}
	return <g>{rows}</g>;
}

// props: xiang{name,lower,upper,yun,yuan}, zuo{...}, zheng{yun,text}, ling{yun,text}, flags[], size。
export default function SixtyFourGuaRing({ xiang, zuo, zheng, ling, flags = [], size = 620 }) {
	if (!xiang || !zuo) { return null; }
	const W = size; const LH = 14, GAP = 11, TOP = 84;
	const hexBottom = TOP + 6 * LH + 5 * GAP;
	const H = hexBottom + (zheng && ling ? 104 : 68);
	const colW = W / 2;
	const hexW = Math.min(176, colW - 90);
	const col = (cx, title, g, accent, badge)=>(
		<g>
			<text x={cx} y={24} textAnchor="middle" fontSize={14} fill="var(--fs-muted)">{title}</text>
			<text x={cx} y={56} textAnchor="middle" fontSize={24} fontWeight={600} fill={accent}>{g.name}</text>
			<Hexagram x={cx - hexW / 2} y={TOP} w={hexW} lineH={LH} gap={GAP} yao={hexYao(g.lower, g.upper)} accent={accent} />
			<text x={cx} y={hexBottom + 30} textAnchor="middle" fontSize={14} fill="var(--fs-muted)">{g.upper}上 · {g.lower}下</text>
			<text x={cx} y={hexBottom + 54} textAnchor="middle" fontSize={14} fontWeight={600} fill="var(--fs-text)">{badge}</text>
		</g>
	);
	return (
		<svg role="group" aria-label="向卦与坐卦六爻图" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: size, display: 'block' }} className="horosa-fs-dagua">
			<line x1={W / 2} y1={12} x2={W / 2} y2={hexBottom + 58} stroke="var(--fs-grid)" strokeWidth={1} />
			{col(colW / 2, '向卦', xiang, 'var(--fs-gold)', `卦运 ${xiang.yun} · ${xiang.yuan || ''}`)}
			{col(colW + colW / 2, '坐卦', zuo, 'var(--fs-text)', `卦运 ${zuo.yun} · ${zuo.yuan || ''}`)}
			{zheng && ling ? (
				<text x={W / 2} y={hexBottom + 92} textAnchor="middle" fontSize={14} fill="var(--fs-muted)">正神{zheng.yun} 宜山 · 零神{ling.yun} 宜水</text>
			) : null}
		</svg>
	);
}
