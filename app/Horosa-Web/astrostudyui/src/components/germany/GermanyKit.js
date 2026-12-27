// 量化盘四个视图共用的骨架与零件:三栏外框、视图切换、左栏「时间与地点 / 盘制」、因子字形、右栏的卡与行。
import React from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { composeShort, factorLabel } from '../../data/uranianMeanings';
import { geoNameRawPatch } from '../../utils/geoName';
import { warmCond } from '../../utils/optionIntent';
import { scriptWordAttrs } from '../../utils/scriptMode';
import { dstAwareZoneAt } from '../../utils/timezone';
import GeoCoordModal from '../amap/GeoCoordModal';
import PlusMinusTime from '../astro/PlusMinusTime';
import { convertLatToStr, convertLonToStr } from '../astro/AstroHelper';
import DateTime from '../comp/DateTime';
import { getHousesOption } from '../comp/CompHelper';
import TimeFieldTrigger from '../comp/QuickTimeField';
import { followZoneForNewDate } from '../comp/SpaceTimePanel';
import Hint from '../common/Hint';
import XQIcon from '../xq-icons';
import { XQSelect, XQSegmented, XQSideSection, XQSwitch } from '../xq-ui';
import { tnpGlyph } from './UranianGlyphs';
import { RING_TONE } from './uranianDialShared';
import './germany.less';

const { Option, OptGroup } = XQSelect;

// ── 因子字形 ──────────────────────────────────────────────
export const factorName = (id) => AstroText.AstroMsgCN[id] || (AstroText.AstroTxtMsg && AstroText.AstroTxtMsg[id]) || id;
export function factorTip(id){
	const name = factorName(id);
	const lab = factorLabel(id);
	return lab && lab !== name ? `${name} · ${lab}` : name;
}
// 「某星落在一对中点上」的一句话:前半是式子,后半是这一对的意思。各段用「 · 」隔开,译文按段对得上
export const midpointMeaning = (a, b, c) => `${factorLabel(c)} = ${composeShort(a, b)}`;
// 四角在列表里写字:星盘字体里它们是压窄的小字母,行里看不清
const ANGLE_TEXT = { [AstroConst.ASC]: 'Asc', [AstroConst.MC]: 'MC', [AstroConst.DESC]: 'Dsc', [AstroConst.IC]: 'IC' };
// 有手绘字形的(八虚星 / 东点 / 宿命点)画 path;白羊点取白羊座字形;其余走星盘字体;都没有退缩写
export function FactorGlyph({ id, size = 20, tone }){
	const svg = tnpGlyph(id, size, tone, 1.3);
	const ch = ANGLE_TEXT[id] ? null : (id === AstroConst.ARIES_POINT ? AstroText.AstroMsg[AstroConst.ARIES] : AstroText.AstroMsg[id]);
	return (
		<span className={`xq-ger-glyph${svg ? ' is-drawn' : (ch ? '' : ' is-text')}`} role="img" aria-label={factorName(id)} title={factorTip(id)} style={tone ? { color: tone } : undefined}>
			{svg || ch || ANGLE_TEXT[id] || AstroText.uranianGlyph(id)}
		</span>
	);
}
export const glyphOf = (id) => <FactorGlyph id={id} />;

// 接触符号的颜色:合 / 平行 = 金,刑 / 冲 / 反平行 = 红,其余随正文
const MARK_TONE = { 0: ' is-aspect', parallel: ' is-aspect', 90: ' is-aspect is-hard', 180: ' is-aspect is-hard', contraParallel: ' is-aspect is-hard' };
export const aspectMarkClass = (aspect) => `xq-ger-glyph${MARK_TONE[aspect] || ''}`;

// ── 三栏外框(与占星页同一副类名)──────────────────────────────
export function GermanyShell({ views, view, onView, left, right, children, foot, boardRef, className = '', title = '量化盘设置', navLabel }){
	return (
		<div className={`horosa-astro-page horosa-astro-redesign horosa-astro-no-bottom-dock xq-ger ${className}`}>
			<div className="horosa-astro-layout horosa-astro-redesign-layout">
				<div className="horosa-astro-redesign-grid">
					<div className="horosa-astro-context-panel horosa-astro-input-panel">
						<div className="horosa-panel-head"><div><div className="horosa-panel-kicker">{title}</div></div></div>
						{left}
					</div>
					<div className="horosa-chart-stage xq-ger-stage">
						<GermanyNav views={views} value={view} onChange={onView} label={navLabel} />
						<div className="horosa-chart-stage-redesign xq-ger-board" ref={boardRef}>{children}</div>
						{foot ? <div className="xq-ger-foot">{foot}</div> : null}
					</div>
					<div className="horosa-inspector-panel horosa-astro-content-panel xq-ger-side">{right}</div>
				</div>
			</div>
		</div>
	);
}

// 视图切换:方向键换、Home / End 到头到尾
export function GermanyNav({ views, value, onChange, label = '量化盘视图' }){
	const list = views || [];
	const onKeyDown = (e) => {
		const i = list.findIndex((v) => v.key === value);
		let to = -1;
		if (e.key === 'ArrowRight') to = (i + 1) % list.length;
		else if (e.key === 'ArrowLeft') to = (i - 1 + list.length) % list.length;
		else if (e.key === 'Home') to = 0;
		else if (e.key === 'End') to = list.length - 1;
		if (to < 0) return;
		e.preventDefault();
		// 焦点跟着走;换页会把切换条重画一份的那几页,由页面自己再交到新的那份上
		const next = e.currentTarget.children[to];
		if (next) next.focus();
		onChange(list[to].key, true);
	};
	return (
		<div className="xq-ger-nav" role="tablist" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
			{list.map((v) => (
				<button key={v.key} type="button" role="tab" aria-selected={v.key === value} tabIndex={v.key === value ? 0 : -1}
					className={v.key === value ? 'is-active' : ''} onClick={() => onChange(v.key)}>{v.label}</button>
			))}
		</div>
	);
}

// 大号度数:数字用衬线,° ′ 用界面字体(宋体里这两个符号占一整格,会把数字撑开)
export function Deg({ text, className = '' }){
	const whole = `${text}`;
	const parts = whole.split(/([°′])/);
	const from = (i) => parts.slice(0, i).join('').length;
	return (
		<span className={`xq-ger-deg ${className}`.trim()}>
			{parts.map((t, i) => (/[°′]/.test(t)
				? <i key={i} {...scriptWordAttrs(whole, from(i))}>{t}</i>
				: <span key={i} {...scriptWordAttrs(whole, from(i))}>{t}</span>))}
		</span>
	);
}

// ── 左栏:时间与地点 + 盘制(四个视图同一份)─────────────────────
const fv = (fields, key, fallback) => { const f = fields && fields[key]; return f && f.value !== undefined && f.value !== null ? f.value : fallback; };

// 编辑用的时刻:取已排好的盘的出生串(带秒);还没排出来用字段里的
export function editableTime(chart, fields){
	const dt = new DateTime();
	const params = chart && chart.params ? chart.params : null;
	dt.setZone((params && params.zone) || fv(fields, 'zone', '+08:00'));
	const birth = params ? params.birth : null;
	if (birth) dt.parse(birth, birth.length > 11 ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
	else {
		const d = fv(fields, 'date', null), t = fv(fields, 'time', null);
		if (d && d.format && t && t.format) dt.parse(`${d.format('YYYY-MM-DD')} ${t.format('HH:mm:ss')}`, 'YYYY-MM-DD HH:mm:ss');
	}
	return dt;
}

export function TimePlaceSection({ chart, fields, onChange, title = '时间与地点' }){
	const hook = React.useRef({ getValue: null }).current;
	const dt = editableTime(chart, fields);
	const commitTime = (tm) => {
		followZoneForNewDate(fields, tm);
		onChange({ tm: tm.time, ad: tm.ad, zone: tm.time.zone, confirmed: tm.confirmed, ...(tm.step ? { step: tm.step } : {}) });
	};
	const commitGeo = (rec) => {
		const patch = { lon: convertLonToStr(rec.lng), lat: convertLatToStr(rec.lat), gpsLon: rec.gpsLng, gpsLat: rec.gpsLat, ...geoNameRawPatch(rec) };
		const cur = hook.getValue ? hook.getValue().value : null;
		if (cur && cur.setZone){
			try {
				const z = rec.zone || (dstAwareZoneAt(rec.gpsLat, rec.gpsLng, cur.format ? cur.format('YYYY-MM-DD') : null) || {}).offset;
				if (z) cur.setZone(z);
			} catch (e) { /* 推不出时区就留原来的 */ }
			onChange({ ...patch, tm: cur, ad: cur.ad, zone: cur.zone });
		} else onChange(patch);
	};
	const timeText = `${dt.format('YYYY-MM-DD')} ${dt.format('HH:mm:ss')}`;
	const place = fv(fields, 'pos', '') || '未命名地点';
	return (
		<XQSideSection iconName={sideSectionIcon('time')} title={title} collapsible={false}>
			<div className="horosa-field-block">
				<div className="horosa-field-label">时间</div>
				<TimeFieldTrigger value={dt} timeText={timeText}
					popoverContent={<div className="horosa-time-popover"><PlusMinusTime value={dt} onChange={commitTime} /></div>}
					onQuickCommit={(v) => commitTime({ time: v, ad: v.ad, confirmed: true })} />
				<div className="horosa-time-adjust-inline"><PlusMinusTime value={dt} onChange={commitTime} hook={hook} adjustOnly /></div>
			</div>
			<div className="horosa-field-block">
				<div className="horosa-field-label">地点</div>
				<GeoCoordModal onOk={commitGeo} lat={fv(fields, 'gpsLat')} lng={fv(fields, 'gpsLon')} date={fv(fields, 'date')}>
					<button type="button" className="horosa-unified-field horosa-place-field">
						<XQIcon name="locastro" />
						<span><strong title={place}>{place}</strong><small>{fv(fields, 'lon', '')} · {fv(fields, 'lat', '')}</small></span>
						<XQIcon name="globe" />
					</button>
				</GeoCoordModal>
			</div>
		</XQSideSection>
	);
}

// 黄道 / 宫制 / 南天星座;children = 本视图另加的(90° 盘在最上面放流派);onWarm(改好的 fields) = 停在选项上时本视图自己要先取的
export function SystemSection({ fields, onChange, title = '盘制', children, onWarm }){
	const gpsLat = fv(fields, 'gpsLat', null);
	const northern = gpsLat === null || Number(gpsLat) >= 0;
	const zodiacPatch = (val) => {
		const parsed = AstroConst.parseZodiacSelectValue(val);
		return { zodiacal: parsed.zodiacal, siderealAyanamsa: parsed.siderealAyanamsa };
	};
	return (
		<XQSideSection iconName={sideSectionIcon('school')} title={title} storageKey="germany.system" className="horosa-side-input-section">
			{children}
			<div className="horosa-field-grid">
				<div className="horosa-field-block">
					<div className="horosa-field-label">黄道</div>
					<XQSelect size="small" style={{ width: '100%' }} aria-label="黄道" onChange={(v) => onChange(zodiacPatch(v))} onIntent={(v) => warmCond(zodiacPatch(v), fields, onWarm)}
						value={AstroConst.zodiacSelectValue(fv(fields, 'zodiacal'), fv(fields, 'siderealAyanamsa'))}>
						{AstroConst.groupOptions(AstroConst.buildZodiacOptions()).map((grp) => (
							<OptGroup label={grp.group} key={grp.group}>
								{grp.items.map((item) => (<Option value={item.value} key={item.value}>{item.label}</Option>))}
							</OptGroup>
						))}
					</XQSelect>
				</div>
				<div className="horosa-field-block">
					<div className="horosa-field-label">宫制</div>
					<XQSelect size="small" style={{ width: '100%' }} aria-label="宫制" onChange={(hsys) => onChange({ hsys })} onIntent={(hsys) => warmCond({ hsys }, fields, onWarm)} value={fv(fields, 'hsys')}>{getHousesOption(true)}</XQSelect>
				</div>
			</div>
			<div className="horosa-field-block" title={northern ? '只有出生在南半球时才用得上' : undefined}>
				<div className="horosa-field-label">南天星座</div>
				<XQSegmented aria-label="南天星座" onIntent={(v) => warmCond({ southchart: v }, fields, onWarm)} disabled={northern} value={fv(fields, 'southchart', 0)} onChange={(e) => { if (!northern) onChange({ southchart: e.target.value }); }}
					options={[{ value: 0, label: '天文星座' }, { value: 1, label: '涵义星座' }]} />
			</div>
		</XQSideSection>
	);
}

// ── 左栏小零件 ─────────────────────────────────────────────
export function Field({ label, children }){
	return <div className="horosa-field-block"><div className="horosa-field-label">{label}</div>{children}</div>;
}
// 几选一的格子(四到六项平铺):方向键在格子间走
export function Tiles({ label, value, options, onChange, columns = 2 }){
	const onKeyDown = (e) => {
		const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (!move) return;
		e.preventDefault();
		const at = Math.max(0, options.findIndex((o) => o.value === value));
		const to = (at + move + options.length) % options.length;
		onChange(options[to].value);
		const box = e.currentTarget;
		if (box.children[to]) box.children[to].focus();
	};
	const has = options.some((o) => o.value === value);
	return (
		<div className={`xq-ger-tiles is-${columns}`} role="radiogroup" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
			{options.map((o, i) => (
				<button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value || (!has && i === 0) ? 0 : -1}
					className={o.value === value ? 'is-active' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
			))}
		</div>
	);
}
// 一行一个开关:名字在左、开关在右;整行的名字也能点
export function SwitchRow({ label, hint, checked, disabled, onChange, dot }){
	return (
		<label className={`xq-ger-switch${disabled ? ' is-disabled' : ''}`} title={disabled ? hint : undefined}>
			<span className="xq-ger-switch-name">
				{dot ? <Dot ring={dot} /> : null}
				<span className="xq-ger-switch-text"><span>{label}</span>{hint && !disabled ? <small>{hint}</small> : null}</span>
			</span>
			<XQSwitch size="small" checked={!!checked} disabled={disabled} onChange={onChange} aria-label={label} />
		</label>
	);
}
export const Dot = ({ ring }) => <i className="xq-ger-dot" aria-hidden="true" style={{ background: RING_TONE[ring] || RING_TONE.natal }} />;

// ── 右栏:一段一卡,卡里只排字、细线分行 ─────────────────────────
// hint = 口径,收进标题旁的「?」;note = 必须当场看见的一行(近似、换算读数)
export function Card({ title, extra, note, hint, children }){
	return (
		<section className="horosa-info-card xq-ger-card">
			{title ? (
				<div className="xq-ger-card-head">
					<span className="horosa-info-card-title xq-ger-card-name">{title}{hint ? <Hint>{hint}</Hint> : null}</span>
					{extra !== undefined && extra !== null ? <span className="xq-ger-count">{extra}</span> : null}
				</div>
			) : null}
			{note ? <p className="xq-ger-note">{note}</p> : null}
			{children}
		</section>
	);
}
export const Empty = ({ children }) => <p className="xq-ger-empty">{children}</p>;
export const GroupHead = ({ children, count, ring }) => (
	<div className="xq-ger-group">{ring ? <Dot ring={ring} /> : null}<span>{children}</span>{count !== undefined ? <em>{count}</em> : null}</div>
);
// 可点的一行:左边式子、右边误差;点了盘上亮,这一行下面写出它的意思(没点时悬停看)。
// fine = 误差写到第三位小数,并分松紧:0.1° 以内加粗,0.5° 以外转淡
export function HitRow({ id, active, onClick, meaning, more, sep, fine, side, children }){
	const on = active === id;
	const grade = !fine ? '' : (sep <= 0.1 ? ' is-tight' : (sep > 0.5 ? ' is-loose' : ' is-mid'));
	return (
		<>
			<button type="button" className={`xq-ger-row${on ? ' is-active' : ''}`} aria-pressed={on} title={meaning} onClick={onClick}>
				<span className="xq-ger-row-main">{children}</span>
				{side !== undefined && side !== null ? <span className="xq-ger-row-side">{side}</span> : null}
				{sep !== undefined ? <span className={`xq-ger-row-sep${grade}`}>{Number(sep).toFixed(fine ? 3 : 2)}°</span> : null}
			</button>
			{on && (meaning || more) ? <p className="xq-ger-meaning">{meaning}{more ? <span>{more}</span> : null}</p> : null}
		</>
	);
}
export const Op = ({ children }) => <i className="xq-ger-op">{children}</i>;
export const Pane = ({ children }) => <div className="xq-ger-pane">{children}</div>;
