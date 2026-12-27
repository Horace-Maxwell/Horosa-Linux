// 一排小分:每项一格,名字在上、分数在下(形势五诀 / 九纲、水龙逐项)。
import React from 'react';

export default function ScoreStrip({ items }){
	return (
		<dl className="fsd-scores">
			{items.map((x)=>(
				<div key={x.k} className={`fsd-score${x.jx === 'good' || x.jx === 'bad' ? ` is-${x.jx}` : ''}`}>
					<dt>{x.k}</dt><dd>{x.score > 0 ? `+${x.score}` : x.score}</dd>
				</div>
			))}
		</dl>
	);
}
