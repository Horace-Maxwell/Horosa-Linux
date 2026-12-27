// 左栏第一节「房屋」:坐向、入宅年与元运、命主、流年。二十种看法共用这一份,换看法不用重填。
import React from 'react';
import { message } from 'antd';
import { XQSideSection, XQSelect, XQSegmented, XQInputNumber, XQIconButton, XQPopover, XQDropdown } from '../../xq-ui';
import { sideSectionIcon } from '../../../constants/sideSectionIcons';
import { getLocalChart, listLocalCharts } from '../../../utils/localcharts';
import { parseDateTimeParts } from '../../../utils/dateTimeParse';
import { userNameClass } from '../../../utils/uiEnglish';
import { recentFirst, recentLabel, shortTime } from '../../common/recentRecords';
import ChartSearchModal from '../../astro/ChartSearchModal';
import { SHAN_OPTS, YUN_OPTS, YINYANG_OPTS, NUM_GUA, oppositeShan, yunName } from '../liqiWorkspace/options';
import { mingGua, mingGroup } from '../liqiCore';
import { liChunYearOfDate } from '../zeri';
import Field from './Field';
import ShanDial from './ShanDial';

const RECENT = 8;
const num = (v)=>(v === '' || v === null || v === undefined ? null : Number(v));
const out = (v)=>(v === null || v === undefined ? '' : v);

// 从一张命盘取命主:名字、按立春论的出生年、男女
export function personOfChart(rec){
	const p = rec ? parseDateTimeParts(`${rec.birth || ''}`) : null;
	if(!p || !(p.year > 0)){ return null; }
	const y = liChunYearOfDate(p.year, p.month, p.day);
	const g = `${rec.gender}`;
	return { zhuYear: Number.isInteger(y) ? y : p.year, zhuName: `${rec.name || ''}`, ...(g === '1' ? { zhuMale: true } : (g === '0' ? { zhuMale: false } : {})) };
}

function PersonPicker({ onPick, name }){
	const [open, setOpen] = React.useState(false);
	const [items, setItems] = React.useState([]);
	const take = (rec)=>{
		const p = personOfChart(rec);
		if(!p){ message.info('这张命盘没有可用的出生年'); return; }
		onPick(p);
	};
	const build = ()=>{
		const list = recentFirst(listLocalCharts({}), RECENT, '');
		return list.length ? [{ type: 'group', key: 'g', label: '最近打开的命盘', children: list.map((r)=>({ key: `${r.cid}`, label: recentLabel(r.name, shortTime(r.birth)) })) }] : [{ key: 'none', disabled: true, label: '还没有存过命盘' }];
	};
	return (
		<span className="fsd-person">
			<XQDropdown trigger={['click']} autoFocus overlayClassName="horosa-quick-menu horosa-quick-recent-menu" open={open} onOpenChange={(o)=>{ if(o){ setItems(build()); } setOpen(o); }}
				menu={{ items, onClick: ({ key })=>{ setOpen(false); if(key !== 'none'){ take(getLocalChart(key)); } } }}>
				<button type="button" className="fsd-link" aria-haspopup="menu" aria-expanded={open}>{name ? <b className={userNameClass(name)}>{name}</b> : '从命盘里选'}</button>
			</XQDropdown>
			<ChartSearchModal onOk={take}><span className="fsd-link">完整列表</span></ChartSearchModal>
		</span>
	);
}

export default function HouseSection({ house, view, onHouse, yearRange }){
	const [dial, setDial] = React.useState(false);
	const facing = React.useRef(null);   // 光标进「向首度数」那一刻的向首:逐字删空途中的半截数字会把向首带走,删空了就回到它
	const g = view.zhuYear !== '' ? mingGua(view.zhuYear, view.zhuMale) : null;
	const seg = (key, map)=>(e)=>onHouse({ [key]: map ? map(e.target.value) : e.target.value });
	const jian = view.jian;
	const degHint = !jian ? null : (jian.off < 0.05 ? '正中，不兼' : (jian.kong ? '压在两山交界，立向最忌' : (jian.over ? `兼${jian.zuoAdj}${jian.xiangAdj} ${jian.off.toFixed(1)}°` : `偏${jian.xiangAdj} ${jian.off.toFixed(1)}°，不算兼向`)));
	return (
		<XQSideSection iconName={sideSectionIcon('houses')} title="房屋" storageKey="fengshui.house">
			<div className="fsd-fields">
				<Field name="xiang" label="坐向" wide>
					<div className="fsd-axis">
						<XQSelect value={view.zuo} options={SHAN_OPTS} aria-label="坐山" onChange={(v)=>onHouse({ xiang: oppositeShan(v) })} />
						<i>山</i>
						<XQSelect value={view.xiang} options={SHAN_OPTS} aria-label="向首" onChange={(v)=>onHouse({ xiang: v })} />
						<i>向</i>
						<XQPopover trigger="click" placement="rightTop" overlayClassName="horosa-settings-popover" destroyTooltipOnHide ariaLabel="在罗盘上选坐向" open={dial} onOpenChange={setDial}
							content={<div className="horosa-settings-popover-panel fsd-pop-dial"><div className="horosa-settings-popover-title">点一座山定向首，拖圆点定到度</div><ShanDial view={view} onShan={(s)=>onHouse({ xiang: s })} onDeg={(d)=>onHouse({ deg: d })} /></div>}>
							<XQIconButton iconName="fengshui" aria-label="在罗盘上选坐向" title="在罗盘上选" />
						</XQPopover>
					</div>
				</Field>
				<Field name="deg" label="向首度数" hint={degHint}>
					<XQInputNumber value={num(house.deg)} min={0} max={360} step={0.5} placeholder="没量过就空着" aria-label="向首度数" onFocus={()=>{ facing.current = view.xiang; }} onBlur={()=>{ facing.current = null; }}
						onChange={(v)=>onHouse(out(v) === '' && facing.current ? { deg: '', xiang: facing.current } : { deg: out(v) })} />
				</Field>
				<Field name="moveYear" label="入宅年">
					<XQInputNumber value={num(house.moveYear)} min={1} max={9999} precision={0} placeholder="没有就填建成年" aria-label="入宅年" onChange={(v)=>onHouse({ moveYear: out(v) })} />
				</Field>
				<Field name="yun" label="元运" hint={view.yunHand ? <button type="button" className="fsd-link" onClick={()=>onHouse({ yun: '' })}>{`手改过，换回按年推的${yunName(view.autoYun)}`}</button> : null}>
					<XQSelect value={view.yun} options={YUN_OPTS} aria-label="元运" onChange={(v)=>onHouse({ yun: Number(v) === view.autoYun ? '' : Number(v) })} />
				</Field>
				<Field name="zhuYear" label="命主" wide>
					<div className="fsd-pair">
						<XQInputNumber value={num(house.zhuYear)} min={1} max={9999} precision={0} placeholder="出生年" aria-label="命主出生年" onChange={(v)=>onHouse({ zhuYear: out(v) })} />
						<XQSegmented aria-label="命主性别" value={view.zhuMale ? 'm' : 'f'} options={[{ value: 'm', label: '男' }, { value: 'f', label: '女' }]} onChange={seg('zhuMale', (v)=>v === 'm')} />
					</div>
					<div className="fsd-under"><PersonPicker name={house.zhuName} onPick={onHouse} />{g ? <span className="fsd-dim"><span>命卦</span> <span>{NUM_GUA[g]}</span> · <span>{mingGroup(g)}</span></span> : null}</div>
				</Field>
				<Field name="flowYear" label="流年">
					<XQInputNumber value={num(house.flowYear)} min={yearRange ? yearRange[0] : 1} max={yearRange ? yearRange[1] : 9999} precision={0} placeholder={`${view.thisYear}`} aria-label="流年" onChange={(v)=>onHouse({ flowYear: out(v) })} />
				</Field>
				<Field name="zhai" label="阳宅阴宅">
					<XQSegmented aria-label="阳宅还是阴宅" value={view.zhai} options={YINYANG_OPTS} onChange={seg('zhai')} />
				</Field>
			</div>
		</XQSideSection>
	);
}
