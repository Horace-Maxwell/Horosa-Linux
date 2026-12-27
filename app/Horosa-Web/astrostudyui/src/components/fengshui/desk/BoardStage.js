// 中栏的盘:九宫盘,或者把同一张盘叠到用户自己的户型图上(井字九宫 / 八方扇形,浓淡可调)。下面一行是看法开关。
import React from 'react';
import { XQSegmented, XQButton, XQSlider, XQPopover, XQIconButton, XQCheckbox } from '../../xq-ui';
import { useUiEnglish } from '../../../utils/uiEnglish';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import Field from './Field';
import NinePalaceBoard from './NinePalaceBoard';
import PlanOverlay from './PlanOverlay';
import { northOf } from './boardGeom';

export const ORIENTS = [{ value: 'south', label: '上南下北' }, { value: 'north', label: '上北下南' }, { value: 'xiang', label: '向首在上' }];
const BOARDS = [{ value: 'grid', label: '九宫盘' }, { value: 'plan', label: '叠到户型图' }];
const SPLITS = [{ value: 'grid', label: '井字' }, { value: 'fan', label: '扇形' }];
const FACES = [{ value: 'top', label: '上边' }, { value: 'right', label: '右边' }, { value: 'bottom', label: '下边' }, { value: 'left', label: '左边' }];

// 量盒子的内宽内高(排版像素)
export function useStageBox(){
	const ref = React.useRef(null);
	const [box, setBox] = React.useState({ w: 0, h: 0 });
	React.useEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const read = ()=>{
			const cs = window.getComputedStyle(el), px = (k)=>parseFloat(cs[k]) || 0;
			const w = el.clientWidth - px('paddingLeft') - px('paddingRight'), h = el.clientHeight - px('paddingTop') - px('paddingBottom');
			setBox((p)=>(Math.abs(p.w - w) > 2 || Math.abs(p.h - h) > 2 ? { w, h } : p));
		};
		read();
		const ro = createDeferredResizeObserver(read);
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	return [ref, box];
}

// 没有九宫的几法(三合、大卦、罗经、形势 …)用的中栏:内容自己画,bar = 下面那一行开关
export function FreeStage({ children, bar }){
	const [ref, box] = useStageBox();
	return (
		<>
			<div className="fsd-stage is-free" ref={ref}><div className="fsd-stage-inner">{typeof children === 'function' ? children(box) : children}</div></div>
			{bar ? <div className="fsd-stagebar">{bar}</div> : null}
		</>
	);
}

// 叠图时图上的正北:画布上量过就按画布;不然由「向首朝图的哪一边」推出来
export function overlayNorth(plan, opts, view){
	const known = plan && plan.north !== null && plan.north !== undefined;
	return !opts.planFacing && known ? plan.north : northOf(opts.planFacing || 'bottom', view.xiangDeg);
}

// 浓淡、标记、换图、重新框:用得少的收在一个小面板里
function PlanMore({ opts, onOpts, plan, onFrame, onPickImage, facing }){
	const [open, setOpen] = React.useState(false);
	const go = (fn)=>()=>{ setOpen(false); fn(); };
	return (
		<XQPopover trigger="click" placement="topRight" overlayClassName="horosa-settings-popover" destroyTooltipOnHide ariaLabel="叠图设置" open={open} onOpenChange={setOpen}
			content={(
				<div className="horosa-settings-popover-panel fsd-pop">
					<div className="horosa-settings-popover-title">叠图</div>
					<div className="fsd-fields">
						{facing ? <Field name="planFacing" label="向首朝图的" wide>{facing}</Field> : null}
						<div className="fsd-slide"><span className="fsd-field-label">浓淡</span><XQSlider min={0.2} max={1} step={0.05} value={opts.planAlpha} tooltip={{ open: false }} ariaLabelForHandle="叠图浓淡" onChange={(v)=>onOpts({ planAlpha: v })} /><span className="fsd-slide-val">{`${Math.round(opts.planAlpha * 100)}%`}</span></div>
						<div className="fsd-check"><XQCheckbox checked={opts.planMarks} disabled={!(plan.markers || []).length} onChange={(e)=>onOpts({ planMarks: e.target.checked })}>画出门、灶、床这些标记</XQCheckbox></div>
						<div className="fsd-links"><button type="button" className="fsd-link" onClick={go(onFrame)}>{plan.rect ? '重新框房屋' : '框出房屋'}</button><button type="button" className="fsd-link" onClick={go(onPickImage)}>换一张图</button></div>
					</div>
				</div>
			)}>
			<XQIconButton iconName="sliders" aria-label="叠图设置" title="浓淡、标记、换图" />
		</XQPopover>
	);
}

export default function BoardStage({ data, view, opts, onOpts, plan, onPickImage, onFrame, picked, hover, onPick, onHover, extra, label }){
	const [ref, box] = useStageBox();
	const onPlan = opts.board === 'plan';
	const least = useUiEnglish() ? 440 : 360;   // 英文的方位、山名都长,盘再小就叠字了:宁可滚
	const size = Math.max(least, Math.min(700, Math.floor(Math.min(box.w || 560, box.h || 560))));
	const set = (key)=>(e)=>onOpts({ [key]: e && e.target ? e.target.value : e });
	const known = plan && plan.north !== null && plan.north !== undefined;
	const face = opts.planFacing || (known ? 'canvas' : 'bottom');
	const faces = known ? [{ value: 'canvas', label: '已量好' }, ...FACES] : FACES;
	// 图上的正北量过了,向首朝哪边就是现成的:这一项收进设置里;没量过要靠它,摆在外面
	const facing = <XQSegmented aria-label="向首在图上朝哪一边" value={face} options={faces} onChange={(e)=>onOpts({ planFacing: e.target.value === 'canvas' ? '' : e.target.value })} />;
	return (
		<>
			<div className="fsd-stage" ref={ref}>
				{!onPlan ? <NinePalaceBoard data={data} view={view} orient={opts.orient} size={size} picked={picked} hover={hover} onPick={onPick} onHover={onHover} label={label} /> : null}
				{onPlan && plan ? <PlanOverlay data={data} plan={plan} north={overlayNorth(plan, opts, view)} opts={opts} box={box} picked={picked} hover={hover} onPick={onPick} onHover={onHover} /> : null}
				{onPlan && !plan ? (
					<div className="fsd-start">
						<h3>把这张盘铺到你家的户型图上</h3>
						<p>选一张户型图，或者直接拖进来。</p>
						<XQButton type="primary" onClick={onPickImage}>选一张户型图</XQButton>
					</div>
				) : null}
			</div>
			{onPlan && plan && !plan.rect ? <p className="fsd-stage-tip"><span>现在按整张图分九宫。框出房屋，八方才对得准。</span><button type="button" className="fsd-link" onClick={onFrame}>框出房屋</button></p> : null}
			<div className="fsd-stagebar">
				<XQSegmented aria-label="盘的画法" value={opts.board} options={BOARDS} onChange={set('board')} />
				{!onPlan ? <XQSegmented aria-label="盘的朝向" value={opts.orient} options={ORIENTS} onChange={set('orient')} /> : null}
				{onPlan && plan ? (
					<>
						<XQSegmented aria-label="分法" value={opts.planSplit} options={SPLITS} onChange={set('planSplit')} />
						{known ? null : <span className="fsd-stagebar-item"><span>向首朝图的</span>{facing}</span>}
						<PlanMore opts={opts} onOpts={onOpts} plan={plan} onFrame={onFrame} onPickImage={onPickImage} facing={known ? facing : null} />
					</>
				) : null}
				{data.legend && !onPlan ? <span className="fsd-legend">{data.legend.map((x)=><i key={x.t} className={`is-${x.tone}`}>{x.t}</i>)}</span> : null}
				{!onPlan ? extra : null}
			</div>
		</>
	);
}
