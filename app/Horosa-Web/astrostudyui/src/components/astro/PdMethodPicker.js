// 推运方法选择器:一个按钮写着当前的弧算法与度数换算,点开一张小表选方法。
// 左半边一行一项,右半边把应星 / 迫星扩展与取点设置直接铺开(不再点一次「扩展」才出)。
// 选项、预设、起不起作用的规则与主限法表完全同源(pdMethodConfig / primaryDirectionSync / PdTriggerChecks / PdExtensionPanel);
// 本组件不存值、不请求:改一项就把整套新设置交给宿主(onChange),由宿主落库并重算。
import React from 'react';
import { XQPopover, XQSelect, XQSegmented, XQCheckbox, XQInputNumber } from '../xq-ui';
import { PdExtensionBody } from './PdExtensionPanel';
import PdTriggerChecks from './PdTriggerChecks';
import { PD_SCHOOL_PRESET_OPTIONS, PD_SCHOOL_PRESET_CUSTOM } from './pdSchoolPresets';
import {
	PD_FIELD_HELP, PD_TYPE_OPTIONS, pdPresetPatch, pdPresetOfConfig, pdProjectionPatch, pdProjectionContextOf,
	pdMotionPatch, pdInertContextOf, pdMethodNameOf,
} from './pdMethodConfig';
import {
	SUPPORTED_PD_FRAMES, PD_FRAME_LABELS, SUPPORTED_PD_TIME_KEYS, PD_TIME_KEY_LABELS, getPdTimeKeyLabel,
	pdProjectionChoiceOptions, pdProjectionChoiceValue, pdSettingInertReason, pickPdExtraSettings,
} from '../../utils/primaryDirectionSync';
import './pdMethodPicker.less';

function Row({ label, title, scope, children }){
	return (
		<div className='pdm-row'>
			<span className='pdm-row-label' title={title}>{label}</span>
			<div className='pdm-row-control' data-horosa-i18n={scope}>{children}</div>
		</div>
	);
}

/** 自定义换算率:手打数字时停笔再提交,不一位数字算一次 */
function CustomRate({ value, onCommit }){
	const [v, setV] = React.useState(value);
	const timer = React.useRef(0);
	React.useEffect(()=>{ setV(value); }, [value]);
	React.useEffect(()=>()=>clearTimeout(timer.current), []);
	return (
		<XQInputNumber
			size='small' min={0.001} max={30} step={0.01} aria-label='每年推多少度' style={{ width: 78 }}
			value={v}
			onChange={(n)=>{
				setV(n);
				clearTimeout(timer.current);
				const num = Number(n);
				if(Number.isFinite(num) && num > 0 && num <= 30){ timer.current = setTimeout(()=>onCommit(num), 600); }
			}}
		/>
	);
}

/**
 * @param config 一套设置(pdConfigOf 的产物)
 * @param onChange (nextConfig)=>void
 * @param busy 正在按新设置重算(按钮上出一个小圆点)
 * @param variant 'theme' 跟随界面主题 | 'dark' 恒暗(主限天球)
 */
export default function PdMethodPicker({ config, onChange, busy, variant = 'theme' }){
	const cfg = config;
	const dark = variant === 'dark';
	const change = (patch)=>{ if(patch){ onChange({ ...cfg, ...patch }); } };
	const inert = (key)=>pdSettingInertReason(key, pdInertContextOf(cfg));
	const dropCls = dark ? 'horosa-pdsphere-dark-pop' : undefined;
	const select = (props)=>(
		<XQSelect size='small' style={{ width: '100%' }} popupClassName={dropCls} {...props} />
	);
	const ctx = pdProjectionContextOf(cfg);
	const preset = pdPresetOfConfig(cfg);
	const extra = pickPdExtraSettings(cfg.pdExtra);
	const motion = (key, label)=>{
		const why = inert(key);
		return (
			<XQCheckbox checked={cfg[key] === 1} onChange={(e)=>change(pdMotionPatch(cfg, key, e.target.checked))}>
				<span title={why ? `当前不起作用：${why}` : ''}>{label}</span>
			</XQCheckbox>
		);
	};
	const content = (
		<div className='pdm-panel'>
			<div className='pdm-main'>
			<Row label='流派'>
				{select({
					'aria-label': '流派', value: preset, onChange: (v)=>change(pdPresetPatch(v, extra)),
					options: PD_SCHOOL_PRESET_OPTIONS.map((o)=>({ ...o, disabled: o.value === PD_SCHOOL_PRESET_CUSTOM })),
				})}
			</Row>
			<Row label='弧算法' title={PD_FIELD_HELP.projection}>
				{select({
					'aria-label': '弧算法', value: pdProjectionChoiceValue(ctx, extra.pdGeometry),
					onChange: (v)=>change(pdProjectionPatch(v, extra)), options: pdProjectionChoiceOptions(ctx),
				})}
			</Row>
			<Row label='度数换算'>
				{select({
					'aria-label': '度数换算', value: cfg.pdTimeKey, onChange: (v)=>change({ pdTimeKey: v }),
					options: SUPPORTED_PD_TIME_KEYS.map((k)=>({ value: k, label: PD_TIME_KEY_LABELS[k] || k })),
				})}
				{cfg.pdTimeKey === 'User' ? <CustomRate value={cfg.pdTimeKeyCustom || 1} onCommit={(n)=>change({ pdTimeKeyCustom: n })} /> : null}
			</Row>
			<Row label='盘面宫制' title={PD_FIELD_HELP.frame}>
				{select({
					'aria-label': '盘面宫制', value: cfg.pdFrame, onChange: (v)=>change({ pdFrame: v }),
					options: SUPPORTED_PD_FRAMES.map((k)=>({ value: k, label: PD_FRAME_LABELS[k] || k })),
				})}
			</Row>
			<Row label='方向'>
				<XQSegmented
					value={cfg.pdtype} options={PD_TYPE_OPTIONS} aria-label='方向'
					onChange={(e)=>{ const t = Number(e.target.value); change({ pdtype: t, ...(t === 1 ? {} : { pdRaptParallel: 0 }) }); }}
				/>
			</Row>
			{/* 主限的顺推 / 逆推,与主限表「顺 / 逆」同一个分区、同一对词 */}
			<Row label='向运' scope='pdmotion direction'>
				{motion('pdDirect', '顺推')}
				{motion('pdConverse', '逆推')}
			</Row>
			<Row label='附加促发'>
				<PdTriggerChecks values={cfg} inertReason={inert} onChange={change} popupClassName={dropCls} />
			</Row>
			</div>
			<PdExtensionBody
				className='pdm-ext' dark={dark}
				significators={cfg.pdSignificators}
				promissorTypes={cfg.pdPromissorTypes}
				onSignificatorsChange={(v)=>change({ pdSignificators: v })}
				onPromissorTypesChange={(v)=>change({ pdPromissorTypes: v })}
				extraSettings={extra}
				onExtraSettingChange={(k, v)=>change({ pdExtra: pickPdExtraSettings({ ...extra, [k]: v }) })}
				inertContext={pdInertContextOf(cfg)}
			/>
		</div>
	);
	return (
		<XQPopover
			ariaLabel='推运方法' placement='bottomLeft' content={content}
			overlayClassName={`pdm-pop${dark ? ' pdm-pop-dark' : ''}`}
		>
			<button type='button' className={`pdm-trigger${busy ? ' is-busy' : ''}`} aria-label='选择推运方法'>
				<span className='pdm-trigger-pair'>
					<span className='pdm-trigger-key'>弧算法</span>
					<span className='pdm-trigger-val'>{pdMethodNameOf(cfg)}</span>
				</span>
				<span className='pdm-trigger-pair'>
					<span className='pdm-trigger-key'>度数换算</span>
					<span className='pdm-trigger-val'>{getPdTimeKeyLabel(cfg.pdTimeKey)}</span>
				</span>
				<span className='pdm-trigger-caret' aria-hidden='true' />
			</button>
		</XQPopover>
	);
}
