// 左边大框最上面一块:时间范围 · 地点 · 设置,底下一行用事人本命。「择日」整页与「看盘」里的小窗口用的是同一份。
import React, { useState } from 'react';
import { message } from 'antd';
import { XQButton, XQSelect } from '../xq-ui';
import { XQToggleCaret } from '../xq-icons';
import GeoCoordModal from '../amap/GeoCoordModal';
import IsoDateTimeField from '../comp/IsoDateTimeField';   // 日期 / 时刻走全站时间组件(不用系统原生日期框)
import { formatZoneLabel } from '../../utils/zoneText';   // 时区一律 UTC±HH:MM
import { resolveGeoZone } from '../../utils/timezone';
import { formatGpsDms } from '../../divination/zeri/tianxingSnapshot';
import { userNameClass } from '../../utils/uiEnglish';
import { ParamControl, ZeriSettingsChips, ZeriSettingsGrid, settingDiffs } from './ZeriCalibre';

const Option = XQSelect.Option;
const popupHost = (t)=>t.closest('.ant-modal-body') || t.closest('.zr-page') || t.parentElement;

function hasPlace(g){
	return !!g && g.gpsLat !== undefined && g.gpsLat !== null && g.gpsLat !== '';
}
// 地点:地名优先,否则度分 + 方位字母(与左栏同一种写法;裸经纬小数串太长且无方位)
function PlaceLabel({ g, none }){
	if(g && g.pos){ return <span className="zr-place">📍 <span className={userNameClass(g.pos)}>{g.pos}</span></span>; }
	return <span className="zr-place">{hasPlace(g) ? `📍 ${formatGpsDms(g.gpsLon, g.gpsLat)}` : none}</span>;
}
function ZoneLabel({ zone }){
	return <span className="zr-cap">时区 {zone !== undefined && zone !== null && zone !== '' ? (formatZoneLabel(zone) || zone) : '—'}</span>;
}

// 用事人本命(选填;解锁「本命」组条件,未设时该组判假并提示)。出生地定出生那一刻的时区(含夏令时):
// 此前时区写死东八区、也没有出生地,海外出生的节气 / 朔望附近年柱、月柱、命宫可能差一档
function NatalRow({ school, natal, natalInput, natalStale, onNatalInputChange, onResolveNatal, onClearNatal }){
	const ni = natalInput || {};
	const onNatalPlace = (rec)=>{
		if(!rec){ return; }
		const gpsLat = rec.gpsLat !== undefined ? rec.gpsLat : rec.lat;
		const gpsLon = rec.gpsLng !== undefined ? rec.gpsLng : rec.lng;
		const manual = rec.zone !== undefined && rec.zone !== null && rec.zone !== '';
		const auto = manual ? null : resolveGeoZone({ gpsLat, gpsLng: gpsLon }, ni.date || null);
		onNatalInputChange({ ...ni, gpsLat, gpsLon, pos: rec.name !== undefined ? `${rec.name || ''}` : (ni.pos || ''), zone: manual ? rec.zone : (auto || ni.zone), zoneAuto: !manual && !!auto });
	};
	const onNatalTime = (v)=>{
		const next = { ...ni, date: v.date, time: v.time };
		// 出生地按地点自动求的时区:换了出生日期按那天重求(夏令时)
		if(ni.zoneAuto && ni.gpsLat !== undefined && ni.gpsLat !== null && v.date){
			const z = resolveGeoZone({ gpsLat: ni.gpsLat, gpsLng: ni.gpsLon }, v.date);
			if(z){ next.zone = z; }
		}
		onNatalInputChange(next);
	};
	return (
		<div className="zr-natal">
			<span className="zr-natal-label">{school.natal.label}</span>
			<IsoDateTimeField date={ni.date || ''} time={ni.time || '12:00'} placeholder="出生时间" onChange={onNatalTime} />
			<XQSelect size="small" value={ni.gender} dropdownMatchSelectWidth={false} aria-label="性别" getPopupContainer={popupHost} onChange={(v)=>onNatalInputChange({ ...ni, gender: v })}>
				<Option value={1}><span data-horosa-i18n="gender">男</span></Option>
				<Option value={0}><span data-horosa-i18n="gender">女</span></Option>
			</XQSelect>
			<GeoCoordModal lat={ni.gpsLat} lng={ni.gpsLon} date={ni.date || undefined} onOk={onNatalPlace}>
				<XQButton size="small" title="出生地：定出生那一刻的时区(含夏令时)"><PlaceLabel g={ni} none="出生地…" /></XQButton>
			</GeoCoordModal>
			<ZoneLabel zone={ni.zone} />
			<XQButton size="small" disabled={!ni.date} onClick={()=>{ if(!onResolveNatal()){ message.error('没解析出本命：请检查出生日期与时刻'); } }}>解析本命</XQButton>
			{natal ? (
				<span className={`zr-natal-now${natalStale ? ' is-stale' : ''}`}>
					<span>{natal.label}</span>
					<XQButton type="link" size="small" onClick={onClearNatal}>清除</XQButton>
				</span>
			) : <span className="zr-cap">未设(「本命」组条件不生效)</span>}
			{natalStale ? <span role="status" className="zr-cap is-warn">出生信息已改，点「解析本命」更新(现用的仍是上一次解析的本命)</span> : null}
			{natal && !natalStale && school.natal.note ? school.natal.note(natal) : null}
		</div>
	);
}

export default function ZeriRangeBox({
	school, vocab, cfg, onCfgChange, geo, onGeoChange, onReloadFromBoard, onPreset, settingFields, natalFields, options, optionDefaults, onOptionsChange, pageDiffs, dstNote,
	natal, natalInput, natalStale, onNatalInputChange, onResolveNatal, onClearNatal,
}){
	const day = !!school.dayGrain;
	const opts = options || {};
	const [open, setOpen] = useState(false);	// 设置缺省收起:只写与缺省不同的几项,把高度让给「构造条件」
	const diffs = settingDiffs(settingFields, opts, optionDefaults);
	const changed = diffs.length + (pageDiffs || []).length;
	const time = (which)=>(day
		? <IsoDateTimeField showTime={false} date={cfg[`${which}Date`]} onChange={(v)=>onCfgChange({ ...cfg, [`${which}Date`]: v.date })} />
		: <IsoDateTimeField date={cfg[`${which}Date`]} time={cfg[`${which}Time`]} onChange={(v)=>onCfgChange({ ...cfg, [`${which}Date`]: v.date, [`${which}Time`]: v.time })} />);
	return (
		<div className="zr-top horosa-zeri-wb-top">
			<h3 className="zr-top-title">{vocab.rangeTitle}</h3>
			<div className="zr-row">
				{time('start')}
				<span className="zr-arrow" aria-hidden="true">→</span>
				{time('end')}
				<span className="zr-presets">
					{vocab.presets.map(([label, days])=>(<XQButton key={label} size="small" onClick={()=>onPreset(days)}>{label}</XQButton>))}
				</span>
			</div>
			{day ? (school.rangeNote ? <p className="zr-cap">{school.rangeNote}</p> : null) : (
				<div className="zr-row">
					<GeoCoordModal lat={geo && geo.gpsLat} lng={geo && geo.gpsLon} date={cfg && cfg.startDate ? cfg.startDate : undefined} onOk={(rec)=>onGeoChange(rec)}>
						<XQButton size="small"><PlaceLabel g={geo} none="选择地点…" /></XQButton>
					</GeoCoordModal>
					<ZoneLabel zone={geo && geo.zone} />
					{school.reloadFromBoard ? (
						<XQButton size="small" onClick={onReloadFromBoard} disabled={typeof onReloadFromBoard !== 'function'}
							title={typeof school.reloadFromBoard === 'string' ? school.reloadFromBoard : '用主盘当前值覆盖本面板的地点'}>从主盘重载</XQButton>
					) : null}
					{settingFields.length ? (
						<span className="zr-settings">
							{!open ? <span className="zr-cap">{changed ? null : '都用默认'}</span> : null}
							<XQButton size="small" aria-expanded={open} onClick={()=>setOpen(!open)}>{open ? '收起设置' : '编辑设置'}<XQToggleCaret open={open} /></XQButton>
						</span>
					) : null}
				</div>
			)}
			{dstNote ? <p className="zr-cap is-warn horosa-zeri-dst-note">{dstNote}</p> : null}
			{settingFields.length ? (open
				? <ZeriSettingsGrid fields={settingFields} opts={opts} defaults={optionDefaults} onChange={onOptionsChange} changed={!!diffs.length} pageDiffs={pageDiffs} />
				: <ZeriSettingsChips fields={settingFields} opts={opts} diffs={diffs} pageDiffs={pageDiffs} />) : null}
			{school.natal ? (
				<NatalRow school={school} natal={natal} natalInput={natalInput} natalStale={natalStale} onNatalInputChange={onNatalInputChange} onResolveNatal={onResolveNatal} onClearNatal={onClearNatal} />
			) : null}
			{natalFields && natalFields.length ? (
				<div className="zr-natal">
					<span className="zr-natal-label">用事人本命</span>
					{natalFields.map((f)=>(<label key={f.key} className="zr-natal-field"><span className="zr-cap">{f.label}</span><ParamControl f={f} opts={opts} onChange={onOptionsChange} /></label>))}
				</div>
			) : null}
		</div>
	);
}
