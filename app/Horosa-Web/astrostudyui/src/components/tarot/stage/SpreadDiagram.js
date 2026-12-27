// 牌阵的小示意图:每张牌一个小方块,摆法与牌桌同一份。
import React from 'react';
import { diagramOf } from './spreadLayouts';

export default function SpreadDiagram({ type, width = 64, height = 44 }){
	const g = React.useMemo(()=>diagramOf(type), [type]);
	if(!g){ return null; }
	// 张数少的不放得过大:一张牌最高占框的八成
	const k = Math.min((width - 2) / g.w, (height - 2) / g.h, height * 0.8 / 16);
	const w = g.w * k;
	const h = g.h * k;
	return (
		<svg className="trt-diagram" width={width} height={height} viewBox={`${-(width - w) / 2} ${-(height - h) / 2} ${width} ${height}`} aria-hidden="true" focusable="false">
			{g.cards.map((c, i)=>{
				const cw = (c.rot ? 16 : 10) * k;
				const ch = (c.rot ? 10 : 16) * k;
				return <rect key={i} className={c.rot ? 'is-over' : undefined} x={c.x * k - cw / 2} y={c.y * k - ch / 2} width={cw} height={ch} rx={Math.min(1.6, cw * 0.14)} />;
			})}
		</svg>
	);
}
