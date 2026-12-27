// 从当前命盘里挑一颗星:一排星名,选中的加底线。
export default function StarPick({ stars, value, onPick }){
	if(!stars.length){ return null; }
	return (
		<div className="ctl-stars">
			<span className="ctl-stars-label">当前命盘里的</span>
			<div className="ctl-choices" role="group" aria-label="当前命盘里的星">
				{stars.map((s)=><button key={s.id} type="button" aria-pressed={s.id === value} onClick={()=>onPick(s)}>{s.name}</button>)}
			</div>
		</div>
	);
}
