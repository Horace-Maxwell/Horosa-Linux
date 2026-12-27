// 3D 星盘「显示设置」右栏面板(双主题、走引擎 applyOption 单源)。
// 受控约定:面板 state 初始化自引擎 chartOpt(localStorage['chart3dOpt'] 已持久化),
// 每次变更调 engine.applyOption(key, val) —— 应用逻辑全在引擎,面板零业务分支。
import React from 'react';

import { XQSwitch, XQButton, XQSlider } from '../xq-ui';

// 键 = 引擎 chartOpt 的字段名;not = 存的是「隐藏…」,界面一律说成「显示什么」
const SWITCH_GROUPS = [
	{ title: '天球', rows: [
		{ key: '黄道盘', label: '黄道盘' }, { key: '宫位线', label: '宫位' },
		{ key: '地平圈', label: '地平圈' }, { key: '赤道圈', label: '赤道圈' },
		{ key: '子午圈', label: '子午圈' }, { key: '卯酉圈', label: '卯酉圈' },
		{ key: '经纬网', label: '经纬网' }, { key: '天顶朝上', label: '天顶朝上' },
	] },
	{ title: '地球与恒星', rows: [
		{ key: '隐藏地球', label: '地球', not: true }, { key: '地球自转轴', label: '自转轴' },
		{ key: '隐藏地球附近星体', label: '星下点', not: true, title: '每颗星此刻正照在地球上的哪一点' },
		{ key: '星名', label: '恒星名称' },
		{ key: '隐藏28宿距星', label: '二十八宿', not: true }, { key: '使用虚拟28宿', label: '虚拟距星' },
		{ key: '隐藏北极和北斗', label: '北极与北斗', not: true }, { key: '显示斗柄连线', label: '斗柄连线' },
		{ key: '隐藏其它恒星', label: '其他恒星', not: true }, { key: '摄像机旋转', label: '自动旋转' },
	] },
];

const pct = (max)=>(v)=>`${Math.round((v / max) * 100)}%`;
const deg = (v)=>`${Math.round(v)}°`;
const SLIDERS = [
	{ key: '摄像机视野', label: '视野', min: 30, max: 120, step: 1, fmt: deg },
	{ key: '摄像机天球经度', label: '经度', min: 0, max: 360, step: 1, fmt: deg },
	{ key: '摄像机天球纬度', label: '俯角', min: -90, max: 90, step: 1, fmt: deg },
	{ key: '摄像机与球心距离', label: '远近', min: 1.2, max: 8, step: 0.1, fmt: (v)=>`${Math.round(v * 10) / 10}` },
	{ key: '太阳光强度', label: '日晕亮度', min: 0, max: 6.5, step: 0.1, fmt: pct(6.5), halo: true },
	{ key: '环境光强度', label: '恒星亮度', min: 0, max: 0.3, step: 0.01, fmt: pct(0.3) },
	{ key: '恒星半径', label: '恒星大小', min: 0.5, max: 8, step: 0.1, fmt: pct(1.5) },
	{ key: '恒星距离行星圈', label: '恒星远近', min: 0, max: 500, step: 5, fmt: (v)=>`${Math.round(v)}` },
];

const COLORS = [
	{ key: '星盘背景', label: '背景', auto: 'bgInner' },
	{ key: '天球线条颜色', label: '线条', auto: 'line' },
	{ key: '文本颜色', label: '文字', auto: 'text' },
	{ key: '太阳光颜色', label: '日晕', halo: true },
	{ key: '环境光颜色', label: '恒星' },
];

const PRESET_ORDER = ['tilt', 'flat', 'side', 'asc', 'horizonAsc', 'northPole', 'eclipticPole', 'vernal'];

function toColorInput(v, fallback){
	if(typeof v === 'number'){ return `#${v.toString(16).padStart(6, '0')}`; }
	if(typeof v === 'string' && v.startsWith('#')){ return v; }
	return fallback || '#ffffff';
}

class Astro3DSettingsPanel extends React.Component {
	constructor(props){
		super(props);
		this.state = { opt: null };
	}

	componentDidMount(){
		this.syncFromEngine();
	}

	componentDidUpdate(prevProps){
		if(prevProps.engineTick !== this.props.engineTick){
			this.syncFromEngine();
		}
	}

	engine(){
		return typeof this.props.getEngine === 'function' ? this.props.getEngine() : null;
	}

	syncFromEngine(){
		const eng = this.engine();
		if(eng && eng.chartOpt){
			this.setState({ opt: { ...eng.chartOpt } });
		}
	}

	apply(key, val){
		const eng = this.engine();
		if(!eng || typeof eng.applyOption !== 'function'){
			return;
		}
		eng.applyOption(key, val);
		this.setState((s)=>({ opt: { ...s.opt, [key]: val } }));
	}

	reset(){
		const eng = this.engine();
		if(!eng || typeof eng.resetOptions !== 'function'){ return; }
		eng.resetOptions();
		this.syncFromEngine();
	}

	render(){
		const { opt } = this.state;
		const eng = this.engine();
		if(!opt || !eng){
			return (
				<div className="horosa-astro3d-settings">
					<div className="horosa-info-card horosa-a3ds-sec horosa-a3ds-blank">
						<div className="horosa-empty-line">出盘后可调显示设置。</div>
						<XQButton size="small" iconName="refresh" onClick={()=>this.syncFromEngine()}>刷新</XQButton>
					</div>
				</div>
			);
		}
		const drawn = (x)=>!(x.halo && typeof eng.plain === 'function' && eng.plain());          // 「简洁」画法不画日晕,那两项不出
		const presets = typeof eng.getCameraPresets === 'function' ? eng.getCameraPresets() : {};
		return (
			<div className="horosa-astro3d-settings">
				<div className="horosa-info-card horosa-a3ds-sec">
					<div className="horosa-info-card-title">视角</div>
					<div className="horosa-a3ds-presets">
						{PRESET_ORDER.filter((k)=>presets[k]).map((k)=>(
							<XQButton key={k} size="small" block onClick={()=>eng.flyToPreset(k)}>{presets[k].name}</XQButton>
						))}
					</div>
				</div>
				{SWITCH_GROUPS.map((group)=>(
					<div key={group.title} className="horosa-info-card horosa-a3ds-sec">
						<div className="horosa-info-card-title">{group.title}</div>
						<div className="horosa-a3ds-switchgrid">
							{group.rows.map(({ key, label, not, title })=>(
								<label key={key} className="horosa-a3ds-switchrow" title={title}>
									<span className="horosa-a3ds-label">{label}</span>
									<XQSwitch size="small" checked={not ? !opt[key] : !!opt[key]} onChange={(v)=>this.apply(key, not ? !v : v)} />
								</label>
							))}
						</div>
					</div>
				))}
				<div className="horosa-info-card horosa-a3ds-sec">
					<div className="horosa-info-card-title">画面</div>
					{SLIDERS.filter(drawn).map(({ key, label, min, max, step, fmt })=>{
						const value = opt[key] === null && key === '摄像机天球经度' ? Math.round(eng.cameraLongitude()) : (Number(opt[key]) || 0);
						return (
							<div key={key} className="horosa-a3ds-sliderrow">
								<span className="horosa-a3ds-label">{label}</span>
								<XQSlider min={min} max={max} step={step} value={value} tooltip={{ open: false }} onChange={(v)=>this.apply(key, v)} aria-label={label} />
								<em className="horosa-a3ds-val">{fmt(value)}</em>
							</div>
						);
					})}
				</div>
				<div className="horosa-info-card horosa-a3ds-sec">
					<div className="horosa-info-card-title">颜色</div>
					<div className="horosa-a3ds-colorgrid">
						{COLORS.filter(drawn).map(({ key, label, auto })=>(
							<label key={key} className="horosa-a3ds-colorrow">
								<input type="color" value={toColorInput(opt[key], auto && eng.pal ? eng.pal[auto] : null)}
									onChange={(e)=>this.apply(key, e.target.value)} className="horosa-a3ds-swatch" />
								<span className="horosa-a3ds-label">{label}</span>
							</label>
						))}
					</div>
					<XQButton size="small" block className="horosa-a3ds-reset" onClick={()=>this.reset()}>全部恢复默认</XQButton>
				</div>
			</div>
		);
	}
}

export default Astro3DSettingsPanel;
