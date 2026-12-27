// 黄赤坐标:黄经黄纬 ⇄ 赤经赤纬。写一边,另一边跟着出;交角默认用固定的 23.44 度,也可以取某一天的或自己填。
import { useMemo } from 'react';
import DateTime from '../comp/DateTime';
import XQIcon from '../xq-icons';
import { ARC_UNIT, Choices, CopyButton, DateField, Field, NumBox, ToolActions, UseChartButton, useKept } from './parts';
import { eclipticToEquatorial, equatorialToEcliptic, FIXED_OBLIQUITY, hoursOf, trueObliquity } from './calc/coords';
import { dmsText, SIGNS, trimNumber, zodiacOf } from './calc/angle';
import { jdnOf } from './calc/dates';
import { useChartStars } from './useChartStars';
import StarPick from './StarPick';
import Hint from '../common/Hint';

const DIRS = [{ value: 'ec', label: '黄道换赤道' }, { value: 'eq', label: '赤道换黄道' }];
const EPS_MODES = [{ value: 'fixed', label: '固定 23.44°' }, { value: 'date', label: '按某一天' }, { value: 'own', label: '自己填' }];
const pad = (n)=>`${n}`.padStart(2, '0');
export const raText = (ra)=>{ const [h, m, s] = hoursOf(ra); return `${h}ʰ${pad(m)}ᵐ${pad(s)}ˢ`; };

// 天球展开成一条带:横是赤经(东在左),竖是赤纬,弯的那条是黄道
function SkyBand({ ra, dec, eps }){
	const W = 720, H = 150, P = 8, x = (r)=>W - P - (((r % 360) + 360) % 360) / 360 * (W - P * 2), y = (d)=>H / 2 - d / 90 * (H / 2 - 6);
	const curve = [];
	for(let l = 0; l <= 360; l += 3){ const p = eclipticToEquatorial(l === 360 ? 359.9999 : l, 0, eps); curve.push(`${l ? 'L' : 'M'}${x(p.lon).toFixed(1)} ${y(p.lat).toFixed(1)}`); }
	return (
		<svg className="ctl-band" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="这个点在天球上的位置">
			<line x1="0" x2={W} y1={H / 2} y2={H / 2} className="is-axis" />
			{[6, 12, 18].map((h)=><g key={h}><line x1={x(h * 15)} x2={x(h * 15)} y1={H / 2 - 5} y2={H / 2 + 5} className="is-tick" /><text x={x(h * 15)} y={H - 4} textAnchor="middle">{`${h}ʰ`}</text></g>)}
			<path d={curve.join('')} className="is-ecliptic" />
			<text x="8" y={H / 2 - 8}>天赤道</text>
			<text x={x(95)} y={y(eps) - 10} textAnchor="middle">黄道</text>
			<line x1={x(ra)} x2={x(ra)} y1={y(dec)} y2={H / 2} className="is-drop" />
			<circle cx={x(ra)} cy={y(dec)} r="5" className="is-dot" />
		</svg>
	);
}

export default function CoordTrans({ fields }){
	const [dir, setDir] = useKept('trans.dir', 'ec');
	const [lon, setLon] = useKept('trans.lon', 0);
	const [lat, setLat] = useKept('trans.lat', 0);
	const [mode, setMode] = useKept('trans.mode', 'fixed');
	const [day, setDay] = useKept('trans.day', ()=>new DateTime());
	const [own, setOwn] = useKept('trans.own', FIXED_OBLIQUITY);
	const [star, setStar] = useKept('trans.star', '');
	const chart = useChartStars(fields);
	const eps = mode === 'fixed' ? FIXED_OBLIQUITY : (mode === 'own' ? own : trueObliquity(jdnOf(day)));
	const out = useMemo(()=>(dir === 'ec' ? eclipticToEquatorial(lon, lat, eps) : equatorialToEcliptic(lon, lat, eps)), [dir, lon, lat, eps]);
	const eq = dir === 'ec' ? out : { lon, lat };
	const names = dir === 'ec' ? ['黄经', '黄纬', '赤经', '赤纬'] : ['赤经', '赤纬', '黄经', '黄纬'];
	const typed = (fn)=>(v)=>{ setStar(''); fn(v); };
	const pick = (s)=>{
		setStar(s.id);
		setMode('date');
		if(fields && fields.date && fields.date.value){ setDay(fields.date.value.clone()); }
		setLon(Number((dir === 'ec' ? s.lon : s.ra).toFixed(4)));
		setLat(Number((dir === 'ec' ? s.lat : s.dec).toFixed(4)));
	};
	const turn = (next)=>{ if(next === dir){ return; } setDir(next); setLon(Number(out.lon.toFixed(4)) % 360); setLat(Number(out.lat.toFixed(4))); };
	const sideNote = (name, v)=>{ if(name === '赤经'){ return raText(v); } if(name === '黄经'){ const z = zodiacOf(v); return `${SIGNS[z.sign]} ${z.text}`; } return dmsText(v); };
	const text = ()=>`${names[0]} ${trimNumber(lon, 4)}°，${names[1]} ${trimNumber(lat, 4)}°\n${names[2]} ${trimNumber(out.lon, 4)}°（${sideNote(names[2], out.lon)}），${names[3]} ${trimNumber(out.lat, 4)}°（${dmsText(out.lat)}）\n黄赤交角 ${trimNumber(eps, 5)}°`;
	const first = chart.stars[0];
	return (
		<div className="ctl-cotrans">
			<ToolActions>
				<UseChartButton fields={fields} onUse={()=>pick(chart.stars.find((s)=>s.id === star) || first)} disabled={!first} />
				<CopyButton text={text} />
			</ToolActions>
			<div className="ctl-bar"><Choices label="换算方向" value={dir} options={DIRS} onChange={turn} /></div>
			<div className="ctl-trans">
				<div className="ctl-trans-side">
					<Field label={names[0]}><NumBox label={names[0]} angle decimals={6} size={8} min={0} max={360} unit="度" unitScope={ARC_UNIT} value={trimNumber(lon, 6)} onCommit={typed(setLon)} /><span className="ctl-quiet">{sideNote(names[0], lon)}</span></Field>
					<Field label={names[1]}><NumBox label={names[1]} angle decimals={6} size={8} min={-90} max={90} unit="度" unitScope={ARC_UNIT} value={trimNumber(lat, 6)} onCommit={typed(setLat)} /><span className="ctl-quiet">{dmsText(lat)}</span></Field>
				</div>
				<button type="button" className="ctl-swap" onClick={()=>turn(dir === 'ec' ? 'eq' : 'ec')} aria-label="拿结果反过来算" title="拿结果反过来算"><XQIcon name="sync" /></button>
				<div className="ctl-trans-side is-out" aria-live="polite">
					<div><div className="ctl-field-label">{names[2]}</div><div className="ctl-big">{`${trimNumber(out.lon, 4)}°`}</div><div className="ctl-quiet">{sideNote(names[2], out.lon)}</div></div>
					<div><div className="ctl-field-label">{names[3]}</div><div className="ctl-big">{`${trimNumber(out.lat, 4)}°`}</div><div className="ctl-quiet">{dmsText(out.lat)}</div></div>
				</div>
			</div>
			<StarPick stars={chart.stars} value={star} onPick={pick} />
			<SkyBand ra={eq.lon} dec={eq.lat} eps={eps} />
			<div className="ctl-eps">
				<Field label={<>黄赤交角<Hint>黄道和赤道的夹角每年都在变一点。要和命盘上的赤经赤纬对得上，选「按某一天」。</Hint></>}>
					<Choices label="黄赤交角" value={mode} options={EPS_MODES} onChange={setMode} />
					{mode === 'own' ? <NumBox label="黄赤交角" decimals={5} size={8} min={0} max={90} unit="度" unitScope={ARC_UNIT} value={own} onCommit={setOwn} /> : null}
					{mode === 'date' ? <span className="ctl-quiet">{`这一天是 ${trimNumber(eps, 5)}°`}</span> : null}
				</Field>
				{mode === 'date' ? <DateField label="取哪一天的交角" value={day} onChange={setDay} /> : null}
			</div>
		</div>
	);
}
