// 主限天球 · 「显示」小窗:画哪些圈、球怎么动。只摆开关,状态与生效都在宿主(AstroPDSphere)。
import { XQPopover, XQButton, XQCheckbox, XQSegmented } from '../xq-ui';

// 圈层开关(键 = 引擎 frameLayers;色 = 球上那一圈的颜色,值在 pdSphere.less)
export const SPHERE_CIRCLES = [
	{ key: 'ecliptic', label: '黄道圈', color: 'var(--pds-ring-ecliptic)' },
	{ key: 'equator', label: '天赤道', color: 'var(--pds-ring-equator)' },
	{ key: 'horizon', label: '地平圈', color: 'var(--pds-ring-horizon)' },
	{ key: 'meridian', label: '子午圈', color: 'var(--pds-ring-meridian)' },
	{ key: 'primeVertical', label: '卯酉圈', color: 'var(--pds-ring-prime-vertical)' },
	{ key: 'grid', label: '网格', color: 'var(--pds-ring-grid)' },
];

const VIEW_OPTIONS = [
	{ value: 'globe', label: '天球仪' },
	{ value: 'observer', label: '观测者' },
	{ value: 'center', label: '球心' },
];
const FOCUS_OPTIONS = [
	{ value: 'focus', label: '聚焦' },
	{ value: 'all', label: '全显' },
];

export default function PdSphereDisplay({
	layers, onLayer, aspects, onAspects, houses, onHouses,
	trueMotion, onTrueMotion, autoReset, onAutoReset, viewMode, onViewMode, focusMode, onFocusMode,
}){
	const shown = layers || {};
	const box = (checked, onChange, label, title, color)=>(
		<XQCheckbox className='horosa-pdsphere-check' checked={checked} onChange={(e)=>onChange(e.target.checked)}>
			<span title={title}>{color ? <i className='pds-swatch' style={{ background: color }} aria-hidden='true' /> : null}{label}</span>
		</XQCheckbox>
	);
	const content = (
		<div className='pds-display'>
			<h4>画哪些圈</h4>
			<div className='pds-display-grid'>
				{SPHERE_CIRCLES.map((c)=>(
					<div key={c.key}>{box(shown[c.key] !== false, (on)=>onLayer(c.key, on), c.label, undefined, c.color)}</div>
				))}
				<div>{box(shown.labels !== false, (on)=>onLayer('labels', on), '标注', '圈名、四方点与星座符号')}</div>
				<div>{box(aspects, onAspects, '相位点', '每颗星的六分、四分、三分、对分点。挤在一起的先收成小点，指上去就显出来')}</div>
				<div>{box(houses, onHouses, '宫位', '在黄道上标十二宫首(按主限法标签设的盘面宫制；只是显示，不改弧)')}</div>
			</div>
			<h4>怎么动</h4>
			<div className='pds-display-grid'>
				<div>{box(trueMotion, onTrueMotion, '复合运动', '播放时同时呈现周日旋转与诸曜黄道自行(真位)；冻结迫星仍精确命中，真位点显示同一时间星体实际所在')}</div>
				<div>{box(autoReset, onAutoReset, '播完回位', '播完停一下，再自己转回本命的样子')}</div>
			</div>
			<div className='pds-display-row' title='天球仪：站在天球外面看；观测者：面朝正南看；球心：站在球里往外看，拖动环视、滚轮放大'>
				<span>视角</span>
				<XQSegmented aria-label='视角' value={viewMode} options={VIEW_OPTIONS} onChange={(e)=>onViewMode(e.target.value)} />
			</div>
			<div className='pds-display-row' title='聚焦：看一次推运时只留相关的两颗星；全显：其余的星淡着留在原处'>
				<span>看推运时</span>
				<XQSegmented aria-label='看推运时' value={focusMode ? 'focus' : 'all'} options={FOCUS_OPTIONS} onChange={(e)=>onFocusMode(e.target.value === 'focus')} />
			</div>
		</div>
	);
	return (
		<XQPopover ariaLabel='显示' placement='bottomRight' overlayClassName='pdm-pop pdm-pop-dark' content={content}>
			<XQButton size='small' iconName='sliders'>显示</XQButton>
		</XQPopover>
	);
}
