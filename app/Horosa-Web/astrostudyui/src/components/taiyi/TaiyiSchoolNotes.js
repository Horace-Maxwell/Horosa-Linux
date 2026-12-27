// 右栏「流派」一行:哪几项改了、改成哪一档(太乙页与三式合一同一份)。每项各自成块,四种界面语言都逐项译,不必把几百种组合逐条列进译文表。
import React from 'react';

export default function TaiyiSchoolNotes({ pan }){
	const list = (pan && pan._schoolNotes) || [];
	if(!list.length){ return <span>默认(从盘)</span>; }
	return (
		<span>
			{list.map(([name, label])=>(
				<span key={name} style={{ display: 'block' }}>
					<span style={{ color: 'var(--horosa-text-secondary)', marginRight: 6 }}>{name}</span>
					<span>{label}</span>
				</span>
			))}
			{pan._geoSuan ? <span style={{ display: 'block' }}>主客定算按古法重数</span> : null}
		</span>
	);
}
