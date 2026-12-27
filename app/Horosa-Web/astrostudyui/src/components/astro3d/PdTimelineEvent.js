// 主限天球时间轴上的一个事件(章 / 分级点)。摆位不变、亮灭不变 = 不重画:拖时间轴时几百个里只有进出的两个要动。
import { memo } from 'react';
import { rowSummary } from './pdSphereText';

function PdTimelineEvent({ ev, chipMode, chipH, color, active, hover, onPick }){
	const hold = (e)=>e.stopPropagation();
	const pick = (e)=>{
		e.stopPropagation();
		onPick(ev.idx);
	};
	if(chipMode){
		// 车道装不下的溢出事件降级为小点(局部过密时章不硬叠;点击 / 悬停语义同章)
		if(ev.overflow && !active){
			return (
				<circle
					cx={ev.x} cy={ev.y + chipH / 2}
					r={hover ? 3.4 : 2.2}
					fill={color} fillOpacity={hover ? 1 : 0.5}
					style={{ cursor: 'pointer' }}
					onPointerDown={hold}
					onClick={pick}
				>
					<title>{rowSummary(ev.row)}</title>
				</circle>
			);
		}
		return (
			<g style={{ cursor: 'pointer' }} onPointerDown={hold} onClick={pick}>
				{/* 选中章:字体恒亮色(白),不描边(白描边框已撤,改同色粗边);
				    时间轴恒深底,一切颜色钉死、绝不随亮暗主题适配(用户定案) */}
				<rect x={ev.x - ev.w / 2} y={ev.y} width={ev.w} height={chipH} rx="4"
					fill={color} fillOpacity={active ? 0.5 : (hover ? 0.3 : 0.2)}
					stroke={color} strokeOpacity={active ? 0.95 : 0.7}
					strokeWidth={active ? 1.6 : 1.1} />
				<text x={ev.x} y={ev.y + chipH - 5} textAnchor="middle" fontSize="12.5"
					fill={active ? '#ffffff' : color} fillOpacity={1} style={{ userSelect: 'none' }}>
					{ev.segs.map((s, i)=>(
						<tspan key={`s-${i}`} style={s.astro ? { fontFamily: 'ywastrochart' } : null}>{s.t}</tspan>
					))}
				</text>
				<title>{rowSummary(ev.row)}</title>
			</g>
		);
	}
	return (
		<circle
			cx={ev.x}
			cy={ev.y}
			r={active ? ev.r + 2.4 : (hover ? ev.r + 1.6 : ev.r)}
			fill={color}
			fillOpacity={active || hover ? 1 : ev.op}
			stroke={active ? '#ffffff' : 'none'}
			strokeWidth={active ? 1.6 : 0}
			style={{ cursor: 'pointer' }}
			onPointerDown={hold}
			onClick={pick}
		>
			<title>{rowSummary(ev.row)}</title>
		</circle>
	);
}

export { PdTimelineEvent };
export default memo(PdTimelineEvent);
