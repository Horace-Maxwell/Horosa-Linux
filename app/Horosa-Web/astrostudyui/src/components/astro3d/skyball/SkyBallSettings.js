// 浑天仪 · 右栏「显示」:画哪些、怎么画、从哪看。改一项存一项,下次进来还是这样。
import { useCallback, useEffect, useState } from 'react';
import { XQButton, XQSegmented, XQSlider, XQSwitch } from '../../xq-ui';
import { SkyBallEngine } from './SkyBallEngine';
import { FOV_MIN, FOV_MAX } from './camera';
import { useBall } from './SkyBall';
import {
	SKYBALL_PAGE_SETTINGS, LAYER_GROUPS, LAYER_SETS, layersOfSet, setOfLayers, UPS, SPREADS, BACKDROPS, HOUSE_LABELS, BODY_COLORS, COLOR_KEYS, SLIDERS,
} from './settings';

const PAGES = [{ value: 'layers', label: '画哪些' }, { value: 'look', label: '样子' }, { value: 'view', label: '视角' }];
const WINDS = [['东', 90], ['南', 180], ['西', 270], ['北', 0], ['头顶', null]];

const Choice = ({ label, value, options, onChange })=>(
	<div className="skyball-choice"><span className="horosa-a3ds-label">{label}</span><XQSegmented value={value} options={options} onChange={(e)=>onChange(e.target.value)} aria-label={label} /></div>
);
const Card = ({ title, children, className = '' })=><div className={`horosa-info-card horosa-a3ds-sec ${className}`}>{title ? <div className="horosa-info-card-title">{title}</div> : null}{children}</div>;
// 拖着时滑块跟手走自己的数;镜头报来新数再对上
function Slide({ label, min, max, step, value, onChange, fmt }){
	const [own, setOwn] = useState(null), v = own === null ? value : own;
	useEffect(()=>{ setOwn(null); }, [value]);
	return (
		<div className="horosa-a3ds-sliderrow">
			<span className="horosa-a3ds-label">{label}</span>
			<XQSlider min={min} max={max} step={step} value={v} tooltip={{ open: false }} onChange={(x)=>{ setOwn(x); onChange(x); }} aria-label={label} />
			<em className="horosa-a3ds-val">{fmt(v)}</em>
		</div>
	);
}
const Toggle = ({ label, note, on, onChange })=>(
	<label className="horosa-a3ds-switchrow" title={note}><span className="horosa-a3ds-label">{label}</span><XQSwitch size="small" checked={on} onChange={onChange} /></label>
);

export default function SkyBallSettings({ engine }){
	const [page, setPage] = useState('layers');
	useBall(engine, ['set', 'view']);
	const save = useCallback((k, v)=>{ if(engine){ engine.setSettings({ ...engine.set, [k]: v }); } SKYBALL_PAGE_SETTINGS.save({ [k]: v }); }, [engine]);
	if(!engine){ return <div className="horosa-astro3d-settings" />; }
	const s = engine.set, L = s.layers, cam = engine.view, geo = engine.centreKey === 'geo', globe = cam.kind === 'globe' || !geo;
	const layer = (k, v)=>save('layers', { ...L, [k]: v });
	const preset = (p)=>{ if(p.up !== s.up){ save('up', p.up); } if(s.view !== 'globe'){ save('view', 'globe'); } engine.flyPreset(p.key); };
	const reset = ()=>{ const d = SKYBALL_PAGE_SETTINGS.reset(); engine.setSettings(d); engine.reset(); };
	return (
		<div className="horosa-astro3d-settings skyball-settings">
			<XQSegmented className="skyball-pages" value={page} options={PAGES} onChange={(e)=>setPage(e.target.value)} aria-label="显示设置" />
			{page === 'layers' ? (
				<>
					<Card title="一键搭配">
						<div className="skyball-sets">
							{LAYER_SETS.map((x)=><XQButton key={x.key} size="small" className={setOfLayers(L) === x.key ? 'is-on' : ''} aria-pressed={setOfLayers(L) === x.key} onClick={()=>save('layers', layersOfSet(x.key))}>{x.label}</XQButton>)}
						</div>
					</Card>
					{LAYER_GROUPS.map((g)=>(
						<Card key={g.title} title={g.title}>
							<div className="horosa-a3ds-switchgrid">{g.rows.map((r)=><Toggle key={r.key} label={r.label} note={r.note} on={!!L[r.key]} onChange={(v)=>layer(r.key, v)} />)}</div>
						</Card>
					))}
				</>
			) : null}
			{page === 'look' ? (
				<>
					<Card title="写法">
						<Choice label="底色" value={s.backdrop} options={BACKDROPS} onChange={(v)=>save('backdrop', v)} />
						<Choice label="宫名" value={s.houseLabel} options={HOUSE_LABELS} onChange={(v)=>save('houseLabel', v)} />
						<Choice label="行星颜色" value={s.bodyColor} options={BODY_COLORS} onChange={(v)=>save('bodyColor', v)} />
						<Toggle label="相位容许度跟命盘走" on={s.chartOrbs} onChange={(v)=>save('chartOrbs', v)} />
						{s.chartOrbs ? null : <Slide label="容许度" min={1} max={10} step={0.5} value={s.orb} onChange={(v)=>save('orb', v)} fmt={(v)=>`${v}°`} />}
					</Card>
					<Card title="大小与明暗">
						{SLIDERS.map((x)=><Slide key={x.key} label={x.label} min={x.min} max={x.max} step={x.step} value={s[x.key]} fmt={x.fmt} onChange={(v)=>save(x.key, v)} />)}
					</Card>
					<Card title="颜色">
						<div className="horosa-a3ds-colorgrid">
							{COLOR_KEYS.map((c)=>(
								<label key={c.key} className="horosa-a3ds-colorrow">
									<input type="color" className="horosa-a3ds-swatch" value={s.colors[c.key] || engine.colorNow(c.key)} onChange={(e)=>save('colors', { ...s.colors, [c.key]: e.target.value })} />
									<span className="horosa-a3ds-label">{c.label}</span>
								</label>
							))}
						</div>
						<XQButton size="small" block className="horosa-a3ds-reset" onClick={reset}>全部恢复默认</XQButton>
					</Card>
				</>
			) : null}
			{page === 'view' ? (
				<>
					{geo && globe ? (
						<Card title="天球">
							<Choice label="哪头朝上" value={s.up} options={UPS} onChange={(v)=>save('up', v)} />
							<Toggle label="自动旋转" on={s.spin} onChange={(v)=>save('spin', v)} />
						</Card>
					) : null}
					{geo ? null : <Card title="轨道"><Choice label="远近" value={s.spread} options={SPREADS} onChange={(v)=>save('spread', v)} /></Card>}
					{geo ? (
						<Card title="转到">
							<div className="horosa-a3ds-presets skyball-three">{SkyBallEngine.presets().map((p)=><XQButton key={p.key} size="small" block onClick={()=>preset(p)}>{p.label}</XQButton>)}</div>
							<div className="horosa-a3ds-presets skyball-five">{WINDS.map(([t, az])=><XQButton key={t} size="small" block onClick={()=>engine.face(az)}>{t}</XQButton>)}</div>
						</Card>
					) : null}
					<Card title="镜头">
						<Slide label="俯角" min={globe ? -90 : 5} max={90} step={1} value={globe ? cam.pitch : cam.alt} fmt={(v)=>`${Math.round(v)}°`} onChange={(v)=>engine.tilt(v)} />
						<Slide label="经度" min={0} max={360} step={1} value={Math.round(engine.longitude)} fmt={(v)=>`${Math.round(v)}°`} onChange={(v)=>engine.turn(v)} />
						{globe ? <Slide label="远近" min={1} max={14} step={0.1} value={cam.zoom} fmt={(v)=>`${(Math.round(v * 10) / 10).toFixed(1)}×`} onChange={(v)=>engine.zoomTo(v, null)} />
							: <Slide label="视野" min={FOV_MIN} max={FOV_MAX} step={1} value={Math.round(cam.fov)} fmt={(v)=>`${Math.round(v)}°`} onChange={(v)=>engine.widen(v)} />}
					</Card>
				</>
			) : null}
		</div>
	);
}
