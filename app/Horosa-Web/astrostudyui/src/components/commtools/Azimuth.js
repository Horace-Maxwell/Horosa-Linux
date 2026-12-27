// 地平坐标:一颗星(黄道或赤道坐标)在某时某地看出去,在什么方向、多高。改任何一项立刻重算。
import { useMemo, useState } from 'react';
import { XQSelect } from '../xq-ui';
import GeoCoordModal from '../amap/GeoCoordModal';
import DateTime from '../comp/DateTime';
import { convertLatStrToDegree, convertLonStrToDegree } from '../astro/AstroHelper';
import { ARC_UNIT, Choices, CopyButton, DateField, Field, NumBox, ToolActions, UseChartButton, useKept } from './parts';
import { bearingFromNorth, calcAzimuthLocal, dayTrack, directionWords, eclipticToEquatorial, equatorialToEcliptic, meanObliquity, mountainOf } from './calc/coords';
import { dmsText, trimNumber } from './calc/angle';
import { solarText } from './calc/dayText';
import { dayParts, jdnOf } from './calc/dates';
import { useChartStars } from './useChartStars';
import StarPick from './StarPick';
import { zoneOffsetsWith } from '../../utils/zoneOptions';

// 七政盘的方位标注也用这一份(0 = 南,顺时针)
export { calcAzimuthLocal } from './calc/coords';

const COORD = [{ value: 0, label: '黄道坐标' }, { value: 1, label: '赤道坐标' }];
const pad = (n)=>`${n}`.padStart(2, '0');

export function directionText(bearing){
	const w = directionWords(bearing);
	return w.side ? `${w.main}偏${w.side} ${w.deg}°` : `正${w.main}`;
}

const R = 150, C = 180;
const spot = (alt, bearing, r = R)=>{ const k = r * (90 - alt) / 90, a = bearing * Math.PI / 180; return [C + k * Math.sin(a), C - k * Math.cos(a)]; };

// 抬头看到的天:圆边是地平线,正中是头顶,上北右东;虚线是这颗星一天里走过的路
function SkyDisc({ alt, bearing, dec, lat }){
	const parts = [];
	let run = [];
	dayTrack(dec, lat, 3).forEach((p)=>{ if(p.alt >= 0){ run.push(spot(p.alt, p.bearing)); }else if(run.length){ parts.push(run); run = []; } });
	if(run.length){ parts.push(run); }
	const up = alt >= 0, [x, y] = up ? spot(alt, bearing) : spot(0, bearing, R + 13);
	return (
		<svg className="ctl-sky" viewBox="0 0 360 360" role="img" aria-label="这颗星在天上的位置">
			<circle cx={C} cy={C} r={R} className="is-rim" />
			<circle cx={C} cy={C} r={R / 3} className="is-ring" />
			<circle cx={C} cy={C} r={R * 2 / 3} className="is-ring" />
			{Array.from({ length: 24 }, (_, i)=>{ const [a, b] = spot(0, i * 15), [c, d] = spot(0, i * 15, R - (i % 6 ? 5 : 10)); return <line key={i} x1={a} y1={b} x2={c} y2={d} className="is-tick" />; })}
			{parts.map((pts, i)=><path key={i} d={pts.map((p, k)=>`${k ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')} className="is-track" />)}
			{[['北', 0], ['东', 90], ['南', 180], ['西', 270]].map(([t, b])=>{ const [a, c] = spot(0, b, R + 18); return <text key={t} x={a} y={c} textAnchor="middle" dominantBaseline="central">{t}</text>; })}
			{up ? <line x1={C} y1={C} x2={x} y2={y} className="is-ray" /> : null}
			<circle cx={x} cy={y} r={up ? 6 : 5} className={up ? 'is-dot' : 'is-dot is-under'} />
		</svg>
	);
}

const HEMI = { lon: [{ value: 1, label: '东经' }, { value: -1, label: '西经' }], lat: [{ value: 1, label: '北纬' }, { value: -1, label: '南纬' }] };
// 经纬度:东西 / 南北 + 度 + 分
function GeoAxis({ kind, value, onChange }){
	const total = Math.round(Math.abs(value) * 60), sign = value < 0 ? -1 : 1, max = kind === 'lon' ? 180 : 90;
	const put = (s, d, m)=>onChange(s * Math.min(max, d + m / 60));
	return (
		<div className="ctl-geo">
			<Choices label={kind === 'lon' ? '东经或西经' : '北纬或南纬'} value={sign} options={HEMI[kind]} onChange={(s)=>onChange(s * Math.abs(value))} />
			<NumBox label={kind === 'lon' ? '经度的度' : '纬度的度'} unit="度" unitScope={ARC_UNIT} size={3} min={0} max={max} value={Math.floor(total / 60)} onCommit={(d)=>put(sign, d, total % 60)} />
			<NumBox label={kind === 'lon' ? '经度的分' : '纬度的分'} unit="分" unitScope={ARC_UNIT} size={2} min={0} max={59} value={total % 60} onCommit={(m)=>put(sign, Math.floor(total / 60), m)} />
		</div>
	);
}

const placeOf = (fields)=>{
	const v = (k)=>(fields && fields[k] ? fields[k].value : undefined);
	const lat = Number(v('gpsLat')), lon = Number(v('gpsLon'));
	const ok = v('gpsLat') !== undefined && v('gpsLat') !== null && v('gpsLat') !== '' && Number.isFinite(lat) && Number.isFinite(lon);
	return { lat: ok ? lat : convertLatStrToDegree(v('lat') || '30n00'), lon: ok ? lon : convertLonStrToDegree(v('lon') || '120e00') };
};
const timeOf = (fields)=>{
	const v = (k)=>(fields && fields[k] ? fields[k].value : undefined);
	const d = v('date'), t = v('time') || d;
	if(!d || typeof d.clone !== 'function'){ return new DateTime(); }
	const m = d.clone();
	m.hour = t.hour; m.minute = t.minute; m.second = t.second;
	if(v('zone')){ m.zone = v('zone'); }
	return m;
};

export default function Azimuth({ fields }){
	const [time, setTime] = useKept('sky.time', ()=>timeOf(fields));
	const [place, setPlace] = useKept('sky.place', ()=>placeOf(fields));
	const [type, setType] = useKept('sky.type', 0);
	const [lon, setLon] = useKept('sky.lon', 0);
	const [lat, setLat] = useKept('sky.lat', 0);
	const [temp, setTemp] = useKept('sky.temp', 0);
	const [press, setPress] = useKept('sky.press', 1000);
	const [star, setStar] = useKept('sky.star', '');
	const [air, setAir] = useState(false);
	const chart = useChartStars(fields);
	const res = useMemo(()=>{
		const t = time.clone();
		t.calcJdn();
		const jdn = Number(t.jdn);
		const r = calcAzimuthLocal({ jdn, latObs: place.lat, lonObs: place.lon, coordLon: lon, coordLat: lat, coordType: type, temp, press });
		const eq = type === 0 ? eclipticToEquatorial(lon, lat, meanObliquity(jdn)) : { lon, lat };
		return { ...r, jdn, bearing: bearingFromNorth(r.azimuth), dec: eq.lat };
	}, [time, place, lon, lat, type, temp, press]);
	const put = (patch)=>{ const t = time.clone(); Object.assign(t, patch); setTime(t); };
	// 时分秒走一步会进位,过了半夜日期跟着走
	const shift = (sec)=>{
		const total = time.hour * 3600 + time.minute * 60 + time.second + sec;
		const d = Math.floor(total / 86400), s = total - d * 86400;
		setTime(new DateTime({ ...dayParts(jdnOf(time) + d), hour: Math.floor(s / 3600), minute: Math.floor(s / 60) % 60, second: s % 60, zone: time.zone }));
	};
	const pick = (s)=>{ setStar(s.id); setLon(Number((type === 0 ? s.lon : s.ra).toFixed(4))); setLat(Number((type === 0 ? s.lat : s.dec).toFixed(4))); };
	const fromChart = ()=>{ setTime(timeOf(fields)); setPlace(placeOf(fields)); const s = chart.stars.find((x)=>x.id === star) || chart.stars[0]; if(s){ pick(s); } };
	// 换坐标种类时把同一个点换算过去,不是只换个名字
	const turn = (next)=>{
		if(next === type){ return; }
		const s = star ? chart.stars.find((x)=>x.id === star) : null;
		if(s){ setType(next); setLon(Number((next === 0 ? s.lon : s.ra).toFixed(4))); setLat(Number((next === 0 ? s.lat : s.dec).toFixed(4))); return; }
		const eps = meanObliquity(res.jdn), p = next === 1 ? eclipticToEquatorial(lon, lat, eps) : equatorialToEcliptic(lon, lat, eps);
		setType(next); setLon(Number(p.lon.toFixed(4)) % 360); setLat(Number(p.lat.toFixed(4)));
	};
	const typed = (fn)=>(v)=>{ setStar(''); fn(v); };
	const up = res.altitudeAppa >= 0;
	const starName = star ? (chart.stars.find((s)=>s.id === star) || {}).name : '';
	const moved = star && chart.jd !== null && Math.abs(res.jdn - chart.jd) > 0.02;
	const zones = zoneOffsetsWith(time.zone);
	const text = ()=>[
		`${solarText(jdnOf(time))} ${pad(time.hour)}:${pad(time.minute)}:${pad(time.second)}（${time.zone}）`,
		`${place.lon < 0 ? '西经' : '东经'} ${dmsText(Math.abs(place.lon))}，${place.lat < 0 ? '南纬' : '北纬'} ${dmsText(Math.abs(place.lat))}`,
		`${starName ? `${starName}　` : ''}${type === 0 ? '黄经' : '赤经'} ${trimNumber(lon, 4)}°，${type === 0 ? '黄纬' : '赤纬'} ${trimNumber(lat, 4)}°`,
		`方向 ${directionText(res.bearing)}（自北起 ${trimNumber(res.bearing, 3)}°，${mountainOf(res.bearing)}山）`,
		`真高度 ${trimNumber(res.altitudeTrue, 3)}°，看上去的高度 ${trimNumber(res.altitudeAppa, 3)}°`,
	].join('\n');
	return (
		<div className="ctl-azimuth">
			<ToolActions>
				<UseChartButton fields={fields} onUse={fromChart} />
				<CopyButton text={text} />
			</ToolActions>
			<div className="ctl-az-in">
				<Field label="什么时候">
					<DateField label="什么时候" today="此刻" value={time} onChange={setTime} />
					<div className="ctl-date-row">
						<NumBox label="时" unit="时" size={2} min={0} max={23} value={time.hour} onCommit={(n)=>put({ hour: n })} onStep={(d)=>shift(d * 3600)} />
						<NumBox label="分" unit="分" size={2} min={0} max={59} value={time.minute} onCommit={(n)=>put({ minute: n })} onStep={(d)=>shift(d * 60)} />
						<NumBox label="秒" unit="秒" size={2} min={0} max={59} value={time.second} onCommit={(n)=>put({ second: n })} onStep={(d)=>shift(d)} />
						<XQSelect className="ctl-zone" size="small" value={time.zone} onChange={(z)=>put({ zone: z })} aria-label="时区" showSearch options={zones.map((z)=>({ value: z, label: `UTC${z}` }))} />
					</div>
				</Field>
				<Field label="在哪里看">
					<GeoAxis kind="lon" value={place.lon} onChange={(v)=>setPlace({ ...place, lon: v })} />
					<GeoAxis kind="lat" value={place.lat} onChange={(v)=>setPlace({ ...place, lat: v })} />
					<GeoCoordModal lat={place.lat} lng={place.lon} onOk={(geo)=>setPlace({ lat: Number(geo.gpsLat), lon: Number(geo.gpsLng) })}>
						<button type="button" className="ctl-link ctl-az-more">在地图上选</button>
					</GeoCoordModal>
				</Field>
				<Field label="看哪一点" className="is-point">
					<Choices label="坐标种类" value={type} options={COORD} onChange={turn} />
					<div className="ctl-pair"><span className="ctl-unit">{type === 0 ? '黄经' : '赤经'}</span>
						<NumBox label={type === 0 ? '黄经' : '赤经'} angle decimals={6} size={8} min={0} max={360} unit="度" unitScope={ARC_UNIT} value={trimNumber(lon, 6)} onCommit={typed(setLon)} />
					</div>
					<div className="ctl-pair"><span className="ctl-unit">{type === 0 ? '黄纬' : '赤纬'}</span>
						<NumBox label={type === 0 ? '黄纬' : '赤纬'} angle decimals={6} size={8} min={-90} max={90} unit="度" unitScope={ARC_UNIT} value={trimNumber(lat, 6)} onCommit={typed(setLat)} />
					</div>
				</Field>
			</div>
			<StarPick stars={chart.stars} value={star} onPick={pick} />
			{moved ? <p className="ctl-note">星的位置取自命盘那一刻，时间已经改过</p> : null}
			<div className="ctl-split is-sky">
				<SkyDisc alt={res.altitudeAppa} bearing={res.bearing} dec={res.dec} lat={place.lat} />
				<div className="ctl-result" aria-live="polite">
					<div className="ctl-big">{directionText(res.bearing)}</div>
					<div className="ctl-big is-second">{up ? `高 ${trimNumber(res.altitudeAppa, 2)}°` : `在地平线下 ${trimNumber(-res.altitudeAppa, 2)}°`}</div>
					<dl className="ctl-kv">
						<div><dt>自北起</dt><dd className="ctl-tnum">{`${trimNumber(res.bearing, 3)}°`}</dd></div>
						<div><dt>自南起</dt><dd className="ctl-tnum">{`${trimNumber(res.azimuth, 3)}°`}</dd></div>
						<div><dt>二十四山</dt><dd data-horosa-i18n="commtools cntradition">{mountainOf(res.bearing)}</dd></div>
						<div><dt>真高度</dt><dd className="ctl-tnum">{`${trimNumber(res.altitudeTrue, 3)}°`}</dd></div>
						<div><dt>看上去的高度</dt><dd className="ctl-tnum">{`${trimNumber(res.altitudeAppa, 3)}°`}</dd></div>
					</dl>
					<button type="button" className="ctl-link ctl-az-more" aria-expanded={air} onClick={()=>setAir(!air)}>气温和气压</button>
					{air ? (
						<div className="ctl-air">
							<NumBox label="气温" unit="摄氏度" size={3} min={-80} max={60} decimals={1} value={temp} onCommit={setTemp} />
							<NumBox label="气压" unit="百帕" size={5} min={300} max={1100} decimals={1} step={10} value={press} onCommit={setPress} />
						</div>
					) : null}
				</div>
			</div>
		</div>
	);
}
