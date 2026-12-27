// 辅盘几张换算盘(调波 / 龙盘 / 变换 / 黄道制)同一副三栏骨架,与占星页一致:
// 左栏时间与地点、本盘设置、盘制;中间盘;右栏表。零件与量化盘同一份(GermanyKit)。
import React from 'react';
import { XQIconButton } from '../xq-ui';
import AstroChart from '../astro/AstroChart';
import HoldFrame, { chartPerson } from '../comp/HoldFrame';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { SystemSection, TimePlaceSection } from '../germany/GermanyKit';

// 占星页同款:盘右上角两个钮,开「星盘设置 / 相位设置」抽屉
export function WheelTools({ dispatch }){
	if(!dispatch){ return null; }
	const open = (key)=>dispatch({ type: 'astro/openDrawer', payload: { key } });
	return (
		<div className="horosa-chart-floating-tools">
			<XQIconButton size="small" iconName="chartPanel" tooltip="星盘设置" onClick={()=>open('selectchartdisplay')} />
			<XQIconButton size="small" iconName="aspectGeo" tooltip="相位设置" onClick={()=>open('selectasp')} />
		</div>
	);
}

// 换算出来的盘:画法与占星页的盘完全相同
export function LabWheel({ chart, wheelArt, lab }){
	return (
		<>
			<WheelTools dispatch={lab.dispatch} />
			<AstroChart value={chart} height="100%" chartStyle={lab.chartStyle} wheelArt={wheelArt}
				chartDisplay={lab.chartDisplay} planetDisplay={lab.planetDisplay} lotsDisplay={lab.lotsDisplay} showAstroMeaning={lab.showAstroMeaning} />
		</>
	);
}

// 需要定死边长的图:量出中栏能放下的最大正方形再画
export function SquareStage({ render }){
	const ref = React.useRef(null);
	const [size, setSize] = React.useState(0);
	React.useLayoutEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const read = ()=>{ const next = Math.floor(Math.min(el.clientWidth, el.clientHeight)); setSize((old)=>(next > 0 && Math.abs(next - old) > 1 ? next : old)); };
		read();
		const ro = createDeferredResizeObserver(read);
		if(ro){ ro.observe(el); }
		return ()=>{ if(ro){ ro.disconnect(); } };
	}, []);
	return <div className="xq-aux-square" ref={ref}>{size > 0 ? render(size) : null}</div>;
}

// ready = 结果到了;pending = 还在路上(中间的盘与右栏的表留着上一帧)
export default function AuxLabShell({ title, lab, settings, right, ready, pending, children }){
	return (
		<div className="horosa-astro-page horosa-astro-redesign horosa-astro-no-bottom-dock xq-ger xq-aux xq-chart-renderer xq-chart-renderer-hellen">
			<div className="horosa-astro-layout horosa-astro-redesign-layout">
				<div className="horosa-astro-redesign-grid">
					<div className="horosa-astro-context-panel horosa-astro-input-panel">
						<div className="horosa-panel-head"><div><div className="horosa-panel-kicker">{title}</div></div></div>
						{lab.onChange ? <TimePlaceSection chart={lab.value} fields={lab.fields} onChange={lab.onChange} /> : null}
						{settings}
						{lab.onChange ? <SystemSection fields={lab.fields} onChange={lab.onChange} /> : null}
					</div>
					<div className="horosa-chart-stage horosa-chart-stage-redesign"><HoldFrame ready={ready} pending={pending} who={chartPerson(lab.value)}>{children}</HoldFrame></div>
					<div className="horosa-inspector-panel horosa-astro-content-panel xq-ger-side"><HoldFrame ready={ready} pending={pending} who={chartPerson(lab.value)}>{right}</HoldFrame></div>
				</div>
			</div>
		</div>
	);
}
