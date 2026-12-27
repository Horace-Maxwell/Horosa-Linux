// 校时(只看不改盘):生平大事的日期 → 周岁 → 太阳弧 → 推进天顶 / 上升,看碰到本命哪颗星。
// 「上升微调」只在这里试,不写回出生时间。
import { Component } from 'react';
import { XQButton, XQInput, XQSelect, XQDatePicker, XQSlider, XQIconButton } from '../xq-ui';
import { rectificationHits } from '../../utils/uranianDial';
import { solarArcOf, saKeyLabel } from '../../utils/uranianSolarArc';
import { composeShort } from '../../data/uranianMeanings';
import { userNameClass } from '../../utils/uiEnglish';
import { Card, Empty, GroupHead, Op, glyphOf, factorName } from './GermanyKit';

// 事件类型只作标注,不参与计算
const EVENT_TYPES = [
	{ value: 'marriage', label: '婚姻' },
	{ value: 'children', label: '生育' },
	{ value: 'career', label: '事业' },
	{ value: 'move', label: '迁居' },
	{ value: 'loss', label: '丧亲' },
	{ value: 'accident', label: '意外' },
	{ value: 'other', label: '其他' },
];
const YEAR_MS = 86400000 * 365.2422;

// 出生时刻(毫秒)+ 事件日期 → 周岁;任一缺失 → null
function yearsBetween(birthMs, when){
	if (!Number.isFinite(birthMs) || !when || typeof when.valueOf !== 'function') return null;
	const ms = when.valueOf() - birthMs;
	return Number.isFinite(ms) ? ms / YEAR_MS : null;
}
const finite = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : null);

export default class UranianRectify extends Component {
	constructor(props){
		super(props);
		this.state = { ascNudge: 0 };   // 上升微调(度)
		this.addEvent = this.addEvent.bind(this);
	}

	// 事件由父组件保存;这里只读 props.events、改了就回调 props.onChange
	list(){ return Array.isArray(this.props.events) ? this.props.events : []; }
	patchEvents(next){ if (this.props.onChange) this.props.onChange(next); }
	addEvent(){ this.patchEvents(this.list().concat([{ label: '', date: null, type: 'other' }])); }
	removeEvent(i){ this.patchEvents(this.list().filter((_, k) => k !== i)); }
	setEvent(i, patch){ this.patchEvents(this.list().map((e, k) => (k === i ? { ...e, ...patch } : e))); }

	render(){
		const { birthMs, birthJd, saKey } = this.props;
		const events = this.list();
		const { ascNudge } = this.state;
		const mc = finite(this.props.mc), ascBase = finite(this.props.asc);
		const angles = {};
		if (mc !== null) angles.mc = mc;
		if (ascBase !== null) angles.asc = ((ascBase + ascNudge) % 360 + 360) % 360;
		const nameOf = (e, i) => ((e.label && `${e.label}`.trim()) ? e.label : (EVENT_TYPES.find((t) => t.value === e.type && e.type !== 'other') || { label: `第 ${i + 1} 件` }).label);
		const results = rectificationHits(events.map((e, i) => {
			const years = yearsBetween(birthMs, e.date);
			return { label: nameOf(e, i), years: years === null ? NaN : years };
		}), angles, Array.isArray(this.props.natalPts) ? this.props.natalPts : [], this.props.base || 90, this.props.orb || 1, (y) => solarArcOf(saKey, y, birthJd));
		const total = results.reduce((n, r) => n + r.hits.length, 0);
		return (
			<>
				<Card title="生平大事" extra={events.length || null} hint="推进后的上升、天顶碰到本命哪颗星；不会改出生时间。">
					<div className="xq-ger-form">
						{events.map((e, i) => (
							<div className="xq-ger-event" key={i}>
								<XQDatePicker size="small" value={e.date || null} format="YYYY-MM-DD" placeholder="哪一天" aria-label="哪一天" onChange={(v) => this.setEvent(i, { date: v })} />
								<XQSelect size="small" value={e.type || 'other'} aria-label="哪一类事" onChange={(v) => this.setEvent(i, { type: v })} options={EVENT_TYPES} />
								<XQIconButton className="xq-ger-event-del" iconName="delete" tooltip="删掉这件事" size="small" onClick={() => this.removeEvent(i)} />
								<XQInput size="small" value={e.label || ''} placeholder="写几个字记一下" aria-label="备注" onChange={(ev) => this.setEvent(i, { label: ev.target.value })} />
							</div>
						))}
						<XQButton size="small" onClick={this.addEvent}>添一件事</XQButton>
					</div>
				</Card>
				{ascBase === null ? <Card title="上升微调"><Empty>这张盘没有上升点，只能看天顶</Empty></Card> : (
					<Card title="上升微调" extra={`${ascNudge > 0 ? '+' : ''}${ascNudge.toFixed(2)}°`} note={`约等于出生时间差 ${(ascNudge * 4).toFixed(1)} 分钟；太阳弧按${saKeyLabel(saKey)}`}>
						<XQSlider min={-3} max={3} step={0.05} value={ascNudge} onChange={(v) => this.setState({ ascNudge: Number(v) })} />
					</Card>
				)}
				{events.length ? (
					<Card title="碰到的星" extra={total || null}>
						{results.map((r, i) => (
							<div key={i}>
								<GroupHead count={Number.isFinite(r.arc) ? `弧 ${r.arc.toFixed(2)}°` : '还没填日期'}><span className={events[i] && `${events[i].label || ''}`.trim() ? userNameClass(r.event) : undefined}>{r.event}</span></GroupHead>
								{r.hits.length ? r.hits.map((h, k) => (
									<div className="xq-ger-row is-static" key={k} title={composeShort(h.factor)}>
										<span className="xq-ger-row-main"><span>{h.angle === 'Asc' ? '上升' : '天顶'}</span><Op>→</Op>{glyphOf(h.factor)}<span>{factorName(h.factor)}</span></span>
										<span className="xq-ger-row-sep">{h.sep.toFixed(2)}°</span>
									</div>
								)) : (Number.isFinite(r.arc) ? <Empty>没有碰到</Empty> : null)}
							</div>
						))}
					</Card>
				) : null}
			</>
		);
	}
}
