// 户型图两法的左栏(房屋下面几节):只放数值。门向 / 正北 → 盘面怎么画 → 这张图本身。
import React from 'react';
import { XQSideSection, XQSegmented, XQSlider, XQInputNumber } from '../../xq-ui';
import { sideSectionIcon } from '../../../constants/sideSectionIcons';
import { userNameClass } from '../../../utils/uiEnglish';
import { normalizeDeg } from '../fengshuiGeom';
import Field from './Field';
import { planKB } from './houseCase';

const SKINS = [{ value: 'draw', label: '画线' }, { value: 'naqi-luopan', label: '纳气罗盘' }, { value: 'bagua-24', label: '二十四山' }];
const CENTERS = [{ value: 'house', label: '房屋正中' }, { value: 'door', label: '入户门' }, { value: 'custom', label: '自定义点' }, { value: 'marker', label: '选中的标记' }];
const PERIODS = [{ value: 'current', label: '1964–2044' }, { value: 'reversed', label: '2044–2124' }];
const SIDES = [{ value: 0, label: '上边' }, { value: 90, label: '右边' }, { value: 180, label: '下边' }, { value: 270, label: '左边' }];
const isSet = (n)=>n !== null && n !== undefined;
const r1 = (n)=>(isSet(n) ? Math.round(n * 10) / 10 : n);

function SliderRow({ label, value, text, ...rest }){
	return (
		<div className="fsd-slide">
			<span className="fsd-field-label">{label}</span>
			<XQSlider value={value} ariaLabelForHandle={label} tooltip={{ open: false }} {...rest} />
			<span className="fsd-slide-val">{text}</span>
		</div>
	);
}

export default function PlanSide({ vm, engine: e, view, onSkin, onPickImage, onDrop, centerHint }){
	const naqi = vm.techMode !== 'bagua';
	const kb = React.useMemo(()=>(vm.imgLoaded ? planKB(e) : 0), [e, vm.imgLoaded, vm.planName, vm.imgW, vm.imgH]);   // eslint-disable-line react-hooks/exhaustive-deps
	const turn = isSet(vm.unitAzimuth) && isSet(vm.doorImageAngle) ? Math.round(normalizeDeg(vm.doorImageAngle - vm.unitAzimuth) * 10) / 10 : null;
	return (
		<>
			{naqi ? (
				<XQSideSection iconName={sideSectionIcon('direction')} title="门向" storageKey="fengshui.door">
					<div className="fsd-fields">
						<Field name="unit" label="单元门" hint={view.hasDeg && vm.unitAzimuth !== view.xiangDeg ? <button type="button" className="fsd-link" onClick={()=>e.setUnitAngle(view.xiangDeg)}>{`照房屋的向首填 ${view.xiangDeg}°`}</button> : null}>
							<XQInputNumber value={r1(vm.unitAzimuth)} min={0} max={360} step={0.1} placeholder="朝外几度（真北）" aria-label="单元门真北角度" onChange={(v)=>e.setUnitAngle(v)} />
						</Field>
						<Field name="door" label="入户门" hint={turn !== null ? `正北在图上转了 ${turn}°` : null}>
							<XQInputNumber value={r1(vm.doorImageAngle)} min={0} max={360} step={1} placeholder="图上朝几度，上为 0" aria-label="入户门在图上的方向" onChange={(v)=>e.setDoorAngle(v)} />
						</Field>
					</div>
				</XQSideSection>
			) : (
				<XQSideSection iconName={sideSectionIcon('direction')} title="正北" storageKey="fengshui.north">
					<div className="fsd-fields">
						<Field name="northSide" label="朝图的">
							<XQSegmented aria-label="正北朝图的哪一边" value={vm.baguaOrient} options={SIDES} onChange={(ev)=>e.setBaguaOrient(ev.target.value)} />
						</Field>
						<Field name="north" label="度数" hint={turn !== null && r1(vm.baguaOrient) !== turn ? <button type="button" className="fsd-link" onClick={()=>e.setBaguaOrient(turn)}>{`照纳气的门向推，填 ${turn}°`}</button> : null}>
							<XQInputNumber value={r1(vm.baguaOrient)} min={0} max={360} step={1} placeholder="上为 0，顺时针" aria-label="正北在图上的度数" onChange={(v)=>e.setBaguaOrient(v)} />
						</Field>
					</div>
				</XQSideSection>
			)}
			<XQSideSection iconName={sideSectionIcon('chartStyle')} title="盘面" storageKey="fengshui.disk">
				<div className="fsd-fields">
					<Field name="skin" label="样式" wide><XQSegmented aria-label="盘面样式" value={vm.diskSkin} options={SKINS} onChange={(ev)=>onSkin(ev.target.value)} /></Field>
					<SliderRow label="浓淡" min={0.2} max={0.95} step={0.05} value={vm.globalAlpha} text={`${Math.round(vm.globalAlpha * 100)}%`} onChange={(v)=>e.setOpacity(v)} />
					<SliderRow label="大小" min={1} max={1.6} step={0.05} value={vm.diskScale} text={`${Math.round(vm.diskScale * 100)}%`} onChange={(v)=>e.setDiskScale(v)} />
					{naqi ? (
						<>
							<Field name="center" label="盘心" wide hint={vm.diskCenterMode === 'custom' ? centerHint : (vm.diskCenterMode === 'marker' ? '选中床、书桌或沙发，就以它为太极看四周。' : null)}>
								<div className="fsd-quad" role="radiogroup" aria-label="盘心位置">
									{CENTERS.map((c)=><button type="button" key={c.value} role="radio" aria-checked={vm.diskCenterMode === c.value} className={`fsd-chip${vm.diskCenterMode === c.value ? ' is-on' : ''}`} onClick={()=>e.setDiskCenterMode(c.value)}>{c.label}</button>)}
								</div>
							</Field>
							<Field name="period" label="运期" wide hint="2044 年以后，气位与水位对调。"><XQSegmented aria-label="运期" value={vm.periodMode} options={PERIODS} onChange={(ev)=>e.setPeriodMode(ev.target.value)} /></Field>
						</>
					) : null}
				</div>
			</XQSideSection>
			{vm.imgLoaded ? (
				<XQSideSection iconName={sideSectionIcon('archive')} title="户型图" storageKey="fengshui.plan">
					<div className="fsd-fields">
						<div className="fsd-planfile">
							<b className={vm.planBlank ? '' : userNameClass(vm.planName)}>{vm.planBlank ? '练手用的空白方格' : (vm.planName || '户型图')}</b>
							<span><span>{`${vm.imgW} × ${vm.imgH}`}</span>{kb ? <span>{`存档约占 ${kb} KB`}</span> : null}</span>
						</div>
						{vm.rectActive ? (
							<div className="fsd-slide is-num">
								<span className="fsd-field-label">框转角</span>
								<XQSlider min={-45} max={45} step={0.5} value={vm.rectRotation} ariaLabelForHandle="房屋框转多少度" tooltip={{ open: false }} onChange={(v)=>e.setRectRotation(v)} />
								<XQInputNumber value={vm.rectRotation} min={-45} max={45} step={0.5} aria-label="房屋框的角度" onChange={(v)=>e.setRectRotation(v)} />
							</div>
						) : null}
						<div className="fsd-links">
							<button type="button" className="fsd-link" title="整张图就是房屋时用，不用在图上拖" onClick={()=>e.frameWholeImage()}>整张图作框</button>
							{vm.rectActive ? <button type="button" className="fsd-link" onClick={()=>e.resetRect()}>去掉框</button> : null}
							<button type="button" className="fsd-link" onClick={onPickImage}>换一张</button>
							<button type="button" className="fsd-link" onClick={onDrop}>拿掉图</button>
						</div>
					</div>
				</XQSideSection>
			) : null}
		</>
	);
}
