// 天文馆:整页一片天。左上是时刻与地点,右上找天体,底下一条是时间与工具;点到什么,右边出它的资料。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TimeFieldTrigger } from '../comp/QuickTimeField';
import GeoCoordModal from '../amap/GeoCoordModal';
import XQIcon from '../xq-icons';
import { XQPopover, XQSlider } from '../xq-ui';
import { flattenSky, offerSky } from '../projection';
import { FlattenMenu } from '../projection/FlattenMenu';
import { fieldsAtMoment, skyMomentOfCase, subscribeSkyMoment, takeSkyMoment } from '../../utils/skyMoment';
import { dstAwareZoneAt } from '../../utils/timezone';
import { watchChartScript } from '../../utils/chartDrawGuard';
import { useUiScriptMode, userNameClass } from '../../utils/uiEnglish';
import { useEscapeClose } from '../../utils/useEscapeClose';
import { SkyEngine } from './sky/SkyEngine';
import { supportsSky } from './sky/SkyRenderer';
import { SkySearch, resolveTarget } from './sky/search';
import { fetchSkyEvents, warmBlock } from './sky/ephemeris';
import { sharedCatalog, SKY_BASE } from './sky/catalog';
import { ridges } from './sky/horizon';
import { fetchHouses } from './sky/houses';
import { objectInfo } from './sky/info';
import { bodyPass, fixedPass, altitudeTrack, bestMoment } from './sky/almanac';
import { nightOf, nightPhase, deepSkyPicks, skyState, phaseName } from './sky/tonight';
import { placeFromFields, timeFromFields, timeAt, zoneDays, dayStart } from './sky/observer';
import { PLANETARIUM_PAGE_SETTINGS, loadPlanetariumSettings, SPEEDS, speedAt, speedText } from './sky/settings';
import { spaceTogglesPlayback, isTextEntryTarget, PLAYBACK_HOTKEY_OPEN_OVERLAYS } from './sky/hotkey';
import { registerWebglFrameProvider } from '../../utils/pageScreenshot';
import { dms, hms, fovText } from './sky/text';
import { angleBetween, fromHorizon, R2D } from './sky/vec';
import { SkySubject } from './SkySubject';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { mansionStarts } from './sky/astro';
import { useOwnExport } from '../../utils/pageOwnExport';
import { skyDoc } from './skyExport';
import { SkyTimePopover } from './SkyTimePopover';
import { IconButton, ObjectCard, BodyListPanel, SpeedMenu, StarCount, TonightPanel, LayerPanel, SkySearchBox } from './PlanetariumParts';
import './planetarium.less';

// 预先备好:星表、星云照片目录、银河图、地面轮廓、当前命盘那几天的星历
export async function warmSky(fields, breathe){
	const catalog = sharedCatalog();
	await catalog.loadCore();
	await breathe();
	ridges();
	const milky = new Image();
	milky.src = `${SKY_BASE}milkyway.webp`;
	await breathe();
	if(fields){ await warmBlock(timeFromFields(fields).jdn).catch(()=>{}); }
	await catalog.loadDeep();
}

const momentSig = (f)=>{ const p = placeFromFields(f); return `${timeFromFields(f).jdn}|${p.lat}|${p.lon}`; };
// 量角度的一头:点中的天体写名字,点在空处写赤经赤纬
function MeasureEnd({ label, name, at }){
	return <><i>{label}</i><b>{name || (at ? <><i>赤经</i> {hms(at[0], { seconds: false })} <i>赤纬</i> {dms(at[1], { sign: true, seconds: false })}</> : null)}</b></>;
}

const save = (k, v)=>PLANETARIUM_PAGE_SETTINGS.save({ [k]: v });
// 年月日写法与左上角的时刻一致;公元前的年份照软件的写法带负号
const dayText = (t)=>t.format('YYYY-MM-DD');
const PANELS = { bodies: '天体清单', tonight: '今夜', layers: '图层' };

export default function PlanetariumPage({ fields, active, dispatch }){
	const canvas = useRef(null), labels = useRef(null), page = useRef(null), engine = useRef(null), finder = useRef(null);
	const mode = useUiScriptMode();
	const saved = useMemo(()=>loadPlanetariumSettings(), []);
	const [moment, setMoment] = useState(()=>takeSkyMoment());                   // 正看着某一课起课那时(只看,不动当前命盘);null = 跟着当前命盘
	const home = moment ? moment.fields : fields;
	const [base, setBase] = useState(()=>timeFromFields(home));                   // 时区与历法从它来
	const [place, setPlace] = useState(()=>placeFromFields(home));
	const [away, setAway] = useState(null);                                      // 离开命盘地点时,记住原来的地点与时区
	const [sky, setSky] = useState({ jd: null, scene: null });
	const [selected, setSelected] = useState(null);
	const [measure, setMeasure] = useState(null);
	const [measuring, setMeasuring] = useState(false);
	const [layers, setLayers] = useState(saved.on);
	const [starLimit, setStarLimit] = useState(saved.starLimit);
	const [mount, setMount] = useState(saved.mount);
	const [bigDiscs, setBigDiscs] = useState(saved.bigDiscs);
	const [globe, setGlobe] = useState(saved.viewMode === 'orbit'), approach = useRef(null);
	const [view, setView] = useState({ fov: 70, follow: false });
	const [level, setLevel] = useState(0);
	const lastLevel = useRef(1);
	const [panel, setPanel] = useState('');
	const [wide, setWide] = useState(false);
	const [status, setStatus] = useState('loading');
	const [arrived, setArrived] = useState(0);                                   // 又到了一段星历(眼前这一刻早就有了,状态不变,升落与今夜也要重算)
	const [broken, setBroken] = useState('');
	const [ready, setReady] = useState(false);
	const [events, setEvents] = useState(null);
	const [cusps, setCusps] = useState(null);                                    // { jd, list }:哪一刻的十二宫头
	const [size, setSize] = useState('');
	const zone = zoneDays(base);
	const state = useRef({});
	state.current = { ...state.current, base, place, layers, level, selected, measuring, mode };
	const opening = useRef({ zone, lat: place.lat, lon: place.lon, jdn: base.jdn, layers, starLimit, mount, bigDiscs, globe });   // 开场的样子;以后的改动各自推给引擎

	// ---------- 引擎 ----------
	useEffect(()=>{
		if(!supportsSky()){ setBroken('webgl'); return undefined; }
		let e = null, cancelled = false;
		try{
			e = new SkyEngine({
				canvas: canvas.current, labels: labels.current,
				onTick: (jd, scene)=>{ if(!cancelled){ setSky({ jd, scene }); } },
				onSelect: (sel, m)=>{ if(!cancelled){ setSelected(sel); if(m !== undefined){ setMeasure(m); } } },
				onStatus: (s)=>{ if(!cancelled){ setStatus(s); } },
				onData: ()=>{ if(!cancelled){ setArrived((n)=>n + 1); } },
				onView: (v)=>{ if(!cancelled){ setView(v); } },
				onApproach: (t)=>{ if(!cancelled){ approach.current(t); } },
			});
		}catch(err){ setBroken(`${(err && err.message) || err}`); return undefined; }
		const o = opening.current;
		engine.current = e;
		e.zoneDays = o.zone;
		e.setObserver({ lat: o.lat, lon: o.lon });
		e.big = o.bigDiscs;
		e.view.mount = o.mount;
		e.setLayers(o.layers);
		e.setBaseLimit(o.starLimit);
		if(o.globe){ e.setGlobe(true); }
		// 南半球先朝北看
		if(o.lat < 0){ e.view.lon = 90; e.view.refresh(); }
		e.resize();
		e.setTime(o.jdn);
		const withdraw = offerSky('planetarium', e);
		e.start().then(()=>{ if(!cancelled){ setReady(true); } }, (err)=>{ if(!cancelled){ setBroken(`${(err && err.message) || err}`); } });
		const ro = createDeferredResizeObserver((list)=>{ e.resize(); const r = list[0] && list[0].contentRect; if(r && !cancelled){ setSize(`${Math.round(r.width)}x${Math.round(r.height)}`); } });
		if(ro){ ro.observe(labels.current); }
		const off = watchChartScript(()=>e.invalidate()), unregister = registerWebglFrameProvider(()=>e.captureFrame());
		return ()=>{ cancelled = true; unregister(); withdraw(); engine.current = null; if(ro){ ro.disconnect(); } if(off){ off(); } e.dispose(); };
	}, []);
	useEffect(()=>{ if(engine.current){ engine.current.setAwake(active !== false); } }, [active]);
	const search = useMemo(()=>(engine.current && ready ? new SkySearch(engine.current.catalog, (id)=>{ const e = engine.current; return !e || !e.scene || !!e.scene.bodies[id]; }) : { find: ()=>[] }), [ready]);

	// ---------- 时刻 ----------
	const setSpeed = useCallback((n)=>{ setLevel(n); if(n){ lastLevel.current = n; } if(engine.current){ engine.current.setRate(speedAt(n)); } }, []);
	const goTo = useCallback((jd)=>{ setSpeed(0); if(engine.current){ engine.current.setTime(jd); } }, [setSpeed]);
	const setClock = useCallback((dt)=>{ const t = dt.clone(); t.calcJdn(); setBase(t); if(engine.current){ engine.current.zoneDays = zoneDays(t); } goTo(t.jdn); }, [goTo]);
	const step = (d)=>{ if(engine.current && engine.current.jd !== null){ goTo(engine.current.jd + d); } };
	const chartTime = timeFromFields(home), homePlace = placeFromFields(home);
	const homeSig = `${chartTime.jdn}|${homePlace.lat}|${homePlace.lon}|${homePlace.name}`, lastHome = useRef(homeSig), lastFields = useRef(fields);
	useEffect(()=>subscribeSkyMoment(()=>setMoment(takeSkyMoment())), []);
	// 从列表 / 别的窗口换了当前命盘:不再看那一课
	useEffect(()=>{
		const a = lastFields.current, b = fields;
		lastFields.current = b;
		if(a !== b && momentSig(a) !== momentSig(b)){ setMoment(null); }
	}, [fields]);
	useEffect(()=>{
		if(lastHome.current === homeSig){ return; }
		lastHome.current = homeSig;
		// 换了命盘(或换看某一课):时刻、地点都跟过去
		const t = timeFromFields(home), p = placeFromFields(home);
		setAway(null); setPlace(p); setBase(t); setEvents(null);
		const e = engine.current;
		if(e){ e.zoneDays = zoneDays(t); e.select(null); e.setObserver({ lat: p.lat, lon: p.lon }); }
		goTo(t.jdn);
	}, [homeSig, home, goTo]);
	const goNow = ()=>{ const t = new Date(); goTo(t.getTime() / 86400000 + 2440587.5); };
	const now = sky.jd === null ? base : timeAt(sky.jd, base);
	state.current.now = now;
	const atChart = sky.jd !== null && Math.abs(sky.jd - chartTime.jdn) < 1 / 86400;

	// ---------- 地点 ----------
	const movePlace = (rec)=>{
		if(!rec){ return; }
		const lat = Number(rec.gpsLat !== undefined && rec.gpsLat !== null ? rec.gpsLat : rec.lat), lon = Number(rec.gpsLng !== undefined && rec.gpsLng !== null ? rec.gpsLng : rec.lng);
		if(!Number.isFinite(lat) || !Number.isFinite(lon)){ return; }
		if(!away){ setAway({ place, zone: base.zone }); }
		// 钟面时刻不动,换成新地点的时区(弹窗里手选过时区就用手选的)
		const t = now.clone(), z = rec.zone ? { offset: rec.zone } : dstAwareZoneAt(lat, lon, t.format('YYYY-MM-DD'));
		if(z && z.offset){ t.zone = z.offset; }
		setPlace({ lat, lon, name: rec.name ? `${rec.name}` : '' });
		setEvents(null);
		if(engine.current){ engine.current.setObserver({ lat, lon }); }
		setClock(t);
	};
	const backHome = ()=>{
		if(!away){ return; }
		const t = now.clone();
		t.zone = away.zone;
		setPlace(away.place); setAway(null); setEvents(null);
		if(engine.current){ engine.current.setObserver({ lat: away.place.lat, lon: away.place.lon }); }
		setClock(t);
	};

	// ---------- 显示 ----------
	const changeLayers = (next)=>{ setLayers(next); save('on', next); if(engine.current){ engine.current.setLayers(next); } };
	const changeLimit = (v)=>{ setStarLimit(v); if(engine.current){ engine.current.setBaseLimit(v); } clearTimeout(state.limitTimer); state.limitTimer = setTimeout(()=>save('starLimit', v), 250); };
	const changeMount = (m)=>{ setMount(m); save('mount', m); if(engine.current){ engine.current.setMount(m); } };
	const changeDiscs = (v)=>{ setBigDiscs(v); save('bigDiscs', v); if(engine.current){ engine.current.big = v; engine.current.invalidate(); } };
	const changeGlobe = (v)=>{ setGlobe(v); save('viewMode', v ? 'orbit' : 'ground'); if(engine.current){ engine.current.setGlobe(v); } };
	// 放大看:从外面看天球时一路飞进去,落在地面视角里;圆面和星云只有从地面才放得大。再按「从外面看天球」就回去
	approach.current = (t)=>{ const x = engine.current; if(x && t){ if(x.view.globe && (t.kind === 'body' || t.kind === 'dso')){ x.dive(t, ()=>changeGlobe(false)); } else { x.flyTo(t); } } };
	const toggleMeasure = ()=>{ const v = !measuring; setMeasuring(v); setMeasure(null); if(engine.current){ engine.current.setMeasure(v); } };

	// ---------- 选中 ----------
	const pick = useCallback((entry, jd)=>{
		const e = engine.current;
		if(!e){ return; }
		if(jd){ goTo(jd); }
		const go = ()=>{ const t = resolveTarget(entry, e); if(t){ e.select(t); e.flyTo(t, { fov: entry.wide }); } };
		if(jd && !e.store.find(jd)){ const p = e.store.ensure(jd, 0); if(p){ p.then(()=>setTimeout(go, 60)); return; } }
		setTimeout(go, jd ? 60 : 0);
	}, [goTo]);
	const site = useMemo(()=>({ lat: place.lat, lon: place.lon, height: 0 }), [place.lat, place.lon]);
	// 取某一刻的星历;补到新的一段(status 变)就换一个,用到它的都重算
	const sampler = useMemo(()=>Object.assign((t)=>(engine.current ? engine.current.store.at(t) : null), { status, arrived }), [status, arrived]);
	const goEvent = (jd, t)=>{
		// 流星雨:去那前后半天里天够暗、辐射点升得最高的时刻看
		if(t && t.radiant){
			const e = engine.current, target = resolveTarget({ ...t.radiant, days: [t.radiant.from, t.radiant.to].map((x)=>{ const d = timeAt(x, base); return `${d.month}月${d.date}日`; }).join(' – ') }, e);
			const go = ()=>{ const best = bestMoment(altitudeTrack(sampler, site, jd - 0.5, jd + 0.5, target, 144)); goTo(best ? best.t : jd); setTimeout(()=>{ e.select(target); e.flyTo(target, { fov: target.wide }); }, 60); };
			const wait = e.store.ensure(jd, 0);
			if(wait){ wait.then(go); } else { go(); }
			return;
		}
		if(t && t.look){ pick({ kind: 'body', id: t.look, wide: t.span ? Math.max(1.2, t.span * 4) : undefined }, jd); return; }
		goTo(jd);
	};
	// 宫头是问来的:时刻一下跳开、新的还没到,就先不说第几宫
	const houses = cusps && sky.jd !== null && Math.abs(cusps.jd - sky.jd) < 5 / 1440 ? cusps.list : null;
	const info = useMemo(()=>(selected && sky.scene && ready ? objectInfo(selected, sky.scene, engine.current.catalog, mode, { cusps: houses, starts: mansionStarts(engine.current.catalog, sky.scene) }, (jd)=>dayText(timeAt(jd, base))) : null), [selected, sky, mode, ready, houses, base]);
	// 这一趟的升、最高、落:换目标、换地点、过了十分钟才重算;飞速播放时不算
	const fast = Math.abs(speedAt(level)) > 1.1 / 24;
	const slot = sky.jd === null ? null : Math.round(sky.jd * 144) / 144;
	const pass = useMemo(()=>{
		if(slot === null || fast || !selected || selected.kind === 'point' || !ready){ return null; }
		return selected.kind === 'body' ? bodyPass(sampler, site, slot, selected.id) : fixedPass(sampler, site, slot, selected.kind === 'star' ? selected.star : { dir: selected.dir });
	}, [slot, fast, site, sampler, selected, ready]);

	// ---------- 今夜 ----------
	const noon = sky.jd === null ? null : dayStart(sky.jd - 0.5, zone) + 0.5;
	const lune = useMemo(()=>(noon === null ? null : nightPhase(sampler, site, noon)), [noon, site, sampler]);
	const phase = lune ? lune.name : (sky.scene ? phaseName(sky.scene.moonAge) : '');
	const track = useMemo(()=>(!selected || noon === null || fast || !ready || (selected.kind !== 'body' && !selected.star && !selected.dir) ? null : altitudeTrack(sampler, site, noon, noon + 1, selected)), [selected, noon, fast, site, sampler, ready]);
	const night = useMemo(()=>(panel !== 'tonight' || noon === null || fast || !ready ? null : nightOf(sampler, site, noon)), [panel, noon, fast, site, sampler, ready]);
	const [deepReady, setDeepReady] = useState(false);
	useEffect(()=>{ if(!ready){ return undefined; } let cancelled = false; engine.current.catalog.loadDeep().then(()=>{ if(!cancelled){ setDeepReady(true); } }, ()=>{}); return ()=>{ cancelled = true; }; }, [ready]);
	const deep = useMemo(()=>(night && deepReady ? deepSkyPicks(engine.current.catalog.dso, sampler, site, night) : []), [night, deepReady, sampler, site]);
	useEffect(()=>{
		if(panel !== 'tonight' || noon === null || fast){ return undefined; }
		let cancelled = false;
		const abort = typeof AbortController === 'function' ? new AbortController() : null;
		const t = setTimeout(()=>{ fetchSkyEvents({ jd: noon, lat: site.lat, lon: site.lon, days: 400 }, abort ? abort.signal : undefined).then((d)=>{ if(!cancelled){ setEvents(d.events || []); } }, ()=>{ if(!cancelled){ setEvents([]); } }); }, 200);
		return ()=>{ cancelled = true; clearTimeout(t); if(abort){ abort.abort(); } };
	}, [panel, noon, fast, site]);

	// ---------- 化成平面盘 ----------
	const turnInto = (key)=>{
		const e = engine.current, sky = e && ready ? e.projectionScene() : null, box = canvas.current && canvas.current.getBoundingClientRect();
		const same = atChart && !away && !moment;                                 // 看的就是当前命盘那一刻:盘已经有了,换页就行
		const next = same ? null : fieldsAtMoment(fields, { time: now, lat: place.lat, lon: place.lon, place: place.name });
		setSpeed(0);
		flattenSky({ sky, box, key, fresh: !same, go: ()=>{
			window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key } }));
			if(next){ dispatch({ type: 'astro/nowChart', payload: { fields: next, asNewChart: true } }); }
		} });
	};

	// ---------- 宫位 ----------
	const hsys = fields && fields.hsys ? fields.hsys.value : 1;
	const minute = sky.jd === null ? null : Math.round(sky.jd * 1440 / 2);
	useEffect(()=>{
		if(minute === null){ return undefined; }
		const rate = speedAt(level);
		if(Math.abs(rate) > 3700 / 86400){ setCusps(null); if(engine.current){ engine.current.setHouses(null); } return undefined; }
		if(Math.abs(rate) > 200 / 86400){ return undefined; }   // 播得快:由下面那一段一份接一份地问
		let cancelled = false;
		const at = minute * 2 / 1440;
		const t = setTimeout(()=>fetchHouses(state.current.now, state.current.place, hsys).then((h)=>{ if(!cancelled && engine.current){ setCusps(h ? { jd: at, list: h } : null); engine.current.setHouses(h); } }, ()=>{}), 120);
		return ()=>{ cancelled = true; clearTimeout(t); };
	}, [minute, site, hsys, level]);

	// 播得快时一两分钟一晃就过,等停稳再问就永远问不到:一份回来接着问下一份,时刻往前估一段来回的工夫
	useEffect(()=>{
		const rate = speedAt(level), v = Math.abs(rate);
		if(!ready || v <= 200 / 86400 || v > 3700 / 86400){ return undefined; }
		let cancelled = false, timer = 0, lag = 0.15;
		const ask = ()=>{
			const e = engine.current;
			if(cancelled || !e || e.jd === null){ return; }
			const from = performance.now(), at = e.jd + rate * lag;
			fetchHouses(timeAt(at, state.current.base), state.current.place, hsys).then((h)=>{
				if(cancelled || !engine.current){ return; }
				lag = Math.min(1, lag * 0.6 + (performance.now() - from) / 1000 * 0.4);
				setCusps(h ? { jd: at, list: h } : null); engine.current.setHouses(h);
				timer = setTimeout(ask, 60);
			}, ()=>{ if(!cancelled){ timer = setTimeout(ask, 1000); } });
		};
		ask();
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [level, ready, site, hsys]);

	// ---------- 键盘 ----------
	const byKey = useRef(false);
	useEffect(()=>{
		if(active === false){ return undefined; }
		const overlay = ()=>Array.from(document.querySelectorAll(PLAYBACK_HOTKEY_OPEN_OVERLAYS)).some((x)=>x.getClientRects().length);
		const down = (ev)=>{
			if(ev.key === 'Tab'){ byKey.current = true; }
			if(spaceTogglesPlayback(ev, page.current, byKey.current)){ ev.preventDefault(); ev.stopPropagation(); setSpeed(state.current.level ? 0 : lastLevel.current); return; }
			const e = engine.current, t = ev.target;
			if(!e || !page.current || !page.current.getClientRects().length || ev.metaKey || ev.ctrlKey || ev.altKey || isTextEntryTarget(t) || overlay()){ return; }
			if(t && t.closest && !page.current.contains(t) && t.closest('input, select, [role="tab"], [role="slider"], [role="menu"]')){ return; }
			if(t && t.closest && t.closest('[role="slider"], [role="radio"], input, select')){ return; }
			const pan = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[ev.key];
			if(pan){ e.panBy(pan[0], pan[1]); ev.preventDefault(); return; }
			if(ev.key === '+' || ev.key === '='){ e.zoomBy(0.7); ev.preventDefault(); } else if(ev.key === '-' || ev.key === '_'){ e.zoomBy(1 / 0.7); ev.preventDefault(); } else if(ev.key === '/' && finder.current){ finder.current.focus(); ev.preventDefault(); }
		};
		const press = ()=>{ byKey.current = false; };
		document.addEventListener('keydown', down, true);
		document.addEventListener('pointerdown', press, true);
		return ()=>{ document.removeEventListener('keydown', down, true); document.removeEventListener('pointerdown', press, true); };
	}, [active, setSpeed]);
	const closeOne = ()=>{ if(measuring){ toggleMeasure(); } else if(panel){ setPanel(''); } else if(selected){ engine.current.select(null); } else if(wide){ setWide(false); } };
	useEscapeClose(closeOne, active !== false && !!(measuring || panel || selected || wide), page);
	useEffect(()=>{ const t = setTimeout(()=>{ if(engine.current){ engine.current.resize(); } }, 30); return ()=>clearTimeout(t); }, [wide]);
	// 天上的字让开界面上的字与面板
	const carded = !!info, moved = !!away;
	useEffect(()=>{
		if(!engine.current || !page.current){ return; }
		const o = page.current.getBoundingClientRect(), k = page.current.offsetWidth ? o.width / page.current.offsetWidth : 1;
		engine.current.setBlocked(Array.from(page.current.querySelectorAll('[data-sky-ui]')).map((x)=>{ const r = x.getBoundingClientRect(); return [(r.left - o.left) / k - 8, (r.top - o.top) / k - 6, (r.right - o.left) / k + 8, (r.bottom - o.top) / k + 6]; }));
	}, [panel, wide, mode, measuring, carded, moved, atChart, status, size]);

	// 「AI 导出」导出眼前这一刻的天;「今夜」没开着也现算一份
	useOwnExport('planetarium', (c)=>{
		const x = engine.current;
		if(broken || !ready || !x || !sky.scene){ return null; }
		const n = night || (noon === null ? null : nightOf(sampler, site, noon));
		return skyDoc(c, {
			scene: sky.scene, catalog: x.catalog, phase, cusps: houses, minors: !!layers.minorPlanets, info, place: { ...place, name: place.name || (away ? '自选地点' : '') }, base, stars: x.renderer.drawnStars,
			time: `${now.format('YYYY-MM-DD HH:mm:ss')}${now.zone ? ` UTC${now.zone}` : ''}`, night: n, deep: deep.length ? deep : (n && deepReady ? deepSkyPicks(x.catalog.dso, sampler, site, n) : []),
			nameOf: (e)=>{ const t = resolveTarget(e, x); return t ? x.nameOf(t) : ''; }, events, frame: ()=>x.captureFrame(),
		});
	});
	if(broken){
		return (
			<div className="sky-page is-broken"><div className="sky-stop">
				<h1>{broken === 'webgl' ? '这台机器打不开三维画面' : '星空没有载入'}</h1>
				<p>{broken === 'webgl' ? '请确认系统设置里没有关掉硬件加速，再重新打开本页。' : '请离开本页再进来一次。如果还是这样，请重启软件。'}</p>
			</div></div>
		);
	}
	const e = engine.current, sunAlt = sky.scene ? sky.scene.sunAlt : 0, below = info && info.at.alt < 0 && view.follow;
	const placeName = place.name || (away ? '自选地点' : '未命名地点');
	const latText = `${place.lat < 0 ? '南纬' : '北纬'} ${dms(Math.abs(place.lat), { seconds: false })}`, lonText = `${place.lon < 0 ? '西经' : '东经'} ${dms(Math.abs(place.lon), { seconds: false })}`;
	const gap = measure && measure.a && measure.b ? dms(angleBetween(measure.a, measure.b) * R2D) : '';
	const look = (az)=>{ if(e){ e.look(fromHorizon(az, az === null ? 90 : 25)); } };
	return (
		<div ref={page} className={`sky-page${wide ? ' is-wide' : ''}${size && parseInt(size, 10) < 1340 ? ' is-narrow' : ''}`} data-status={status}>
			<canvas ref={canvas} className="sky-canvas" aria-hidden="true" />
			<canvas ref={labels} className="sky-labels" tabIndex={-1} role="img" aria-label="星空画面。用上方的查找或“今夜”里的清单可以用键盘选天体" />
			<header className="sky-head">
				<div className="sky-when" data-sky-ui="">
					<TimeFieldTrigger className="sky-clock" showIcon={false} value={now} zone={now.zone} timeText={<><b>{now.format('YYYY-MM-DD')}</b><i>{now.format('HH:mm:ss')}</i></>} popoverContent={<SkyTimePopover time={now} onChange={setClock} onNow={goNow} />} onQuickCommit={setClock} placement="bottomLeft" />
					<div className="sky-where">
						<SkySubject moment={moment} dispatch={dispatch} onCase={(rec)=>setMoment(rec ? skyMomentOfCase(rec, fields) : null)} />
						<GeoCoordModal onOk={movePlace} lat={place.lat} lng={place.lon}><button type="button" className="sky-link" title={`${latText}，${lonText}`}><span className={userNameClass(place.name) || undefined}>{placeName}</span></button></GeoCoordModal>
						<span className="sky-coord">{`${place.lat < 0 ? 'S' : 'N'} ${dms(Math.abs(place.lat), { seconds: false })}`} {`${place.lon < 0 ? 'W' : 'E'} ${dms(Math.abs(place.lon), { seconds: false })}`}</span>
						{now.zone ? <span className="sky-coord">{`UTC${now.zone}`}</span> : null}
						<span>{skyState(sunAlt)}</span>
						{phase ? <span>{phase}</span> : null}
					</div>
					{sky.scene ? (
						<dl className="sky-read">
							<div><dt>儒略日</dt><dd>{sky.jd.toFixed(3)}</dd></div>
							<div><dt>本地恒星时</dt><dd>{hms(sky.scene.lst)}</dd></div>
							<div><dt>黄赤交角</dt><dd>{dms(sky.scene.eps)}</dd></div>
							<div><dt>太阳高度</dt><dd>{dms(sunAlt, { sign: true, seconds: false })}</dd></div>
							<StarCount engine={e} />
						</dl>
					) : null}
					{sky.jd !== null ? (
						<div className="sky-home">
							<button type="button" className="sky-link" onClick={goNow}>此刻的天空</button>
							{away ? <button type="button" className="sky-link" onClick={backHome}>{moment ? '回起课地点' : '回命盘地点'}</button> : null}
							{atChart ? null : <button type="button" className="sky-link" onClick={()=>setClock(timeAt(chartTime.jdn, away ? base : chartTime))}>{moment ? '回起课时间' : '回命盘时间'}</button>}
						</div>
					) : null}
				</div>
				<div className="sky-tools" data-sky-ui="">
					<SkySearchBox search={search} catalog={e ? e.catalog : null} nameOf={(x)=>{ const t = e && resolveTarget(x, e); return t ? e.nameOf(t) : ''; }} onPick={pick} inputRef={finder} />
					<IconButton name={wide ? 'fullscreenExit' : 'fullscreen'} label={wide ? '退出全屏' : '全屏'} onClick={()=>setWide(!wide)} />
				</div>
			</header>

			{panel ? (
				<aside className={`sky-panel is-${panel}`} data-sky-ui="" aria-label={PANELS[panel]}>
					<div className="sky-panel-head"><h2>{PANELS[panel]}</h2><IconButton name="close" label="收起" onClick={()=>setPanel('')} /></div>
					{panel === 'bodies' ? <BodyListPanel scene={ready ? sky.scene : null} catalog={e ? e.catalog : null} cusps={houses} minors={!!layers.minorPlanets} stars={e ? e.renderer.drawnStars : 0} selected={selected && selected.kind === 'body' ? selected.id : ''} onPick={pick} /> : null}
					{panel === 'tonight'
						? <TonightPanel night={night} deep={deep} nameOf={(x)=>{ const t = resolveTarget(x, e); return t ? e.nameOf(t) : ''; }} events={events} base={base} from={noon} onGo={goEvent} onPick={pick} south={place.lat < 0} loading={status === 'loading'} mode={mode} />
						: null}
					{panel === 'layers' ? <LayerPanel layers={layers} onLayers={changeLayers} starLimit={starLimit} onStarLimit={changeLimit} mount={mount} onMount={changeMount} bigDiscs={bigDiscs} onBigDiscs={changeDiscs} globe={globe} /> : null}
				</aside>
			) : null}

			{info ? <ObjectCard info={info} day={pass} track={track} jd={sky.jd} base={base} catalog={e.catalog} followed={view.follow} measuring={measuring} onPick={pick} onGo={(jd)=>goTo(jd)} onFly={()=>approach.current(selected)} onFollow={()=>e.setFollow(!view.follow)} onClose={()=>e.select(null)} /> : null}

			<div className="sky-say" role="status">
				{!ready || status === 'loading' ? <span>正在取这一刻的星空…</span> : null}
				{status === 'failed' ? <span>计算服务没有回应。<button type="button" className="sky-link" onClick={()=>e.retry()}>再试一次</button></span> : null}
				{measuring && !(measure && measure.a) ? <span>点两个地方，量它们之间的角度</span> : null}
				{measure && measure.a ? <span className="sky-say-ends"><MeasureEnd label="起点" name={measure.aName} at={measure.aAt} />{measure.b ? <MeasureEnd label="终点" name={measure.bName} at={measure.bAt} /> : null}</span> : null}
				{measuring && measure && measure.a && !gap ? <span>再点第二个地方</span> : null}
				{gap ? <span>{`相距 ${gap}`}</span> : null}
				{below && !measuring ? <span>{view.veil ? '它在地平线下，地面和天光已暂时隐去' : '它在地平线下，地面已变透明'}</span> : null}
				{view.veil && !below && !measuring ? <span>白天的天光会盖住它，已暂时隐去</span> : null}
			</div>

			<footer className="sky-dock">
				<div className="sky-dock-side">
					<button type="button" className="sky-tab" aria-pressed={panel === 'bodies'} onClick={()=>setPanel(panel === 'bodies' ? '' : 'bodies')}><XQIcon name="list" /><span>天体清单</span></button>
					<button type="button" className="sky-tab" aria-pressed={panel === 'tonight'} onClick={()=>setPanel(panel === 'tonight' ? '' : 'tonight')}><XQIcon name="history" /><span>今夜</span></button>
					<button type="button" className="sky-tab" aria-pressed={panel === 'layers'} onClick={()=>setPanel(panel === 'layers' ? '' : 'layers')}><XQIcon name="sliders" /><span>图层</span></button>
					<FlattenMenu onPick={turnInto}>
						<button type="button" className="sky-tab" aria-haspopup="menu" disabled={!ready || sky.jd === null} title="把此刻这片天投影成平面盘"><XQIcon name="newChart" /><span>化成盘</span></button>
					</FlattenMenu>
				</div>
				<div className="sky-time">
					<button type="button" className="sky-step" onClick={()=>step(-1)}>−1 天</button>
					<button type="button" className="sky-step" onClick={()=>step(-1 / 24)}>−1 时</button>
					<button type="button" className="sky-play" aria-label={level ? '暂停' : '播放'} title={level ? '暂停（空格）' : '播放（空格）'} onClick={()=>setSpeed(level ? 0 : lastLevel.current)}><svg viewBox="0 0 24 24" aria-hidden="true">{level ? <path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" /> : <path d="M8.5 5.2v13.6L19 12z" />}</svg></button>
					<button type="button" className="sky-step" onClick={()=>step(1 / 24)}>+1 时</button>
					<button type="button" className="sky-step" onClick={()=>step(1)}>+1 天</button>
					<div className="sky-speed">
						<XQSlider min={-SPEEDS.length} max={SPEEDS.length} step={1} value={level} onChange={setSpeed} included={false} marks={{ 0: ' ' }} tooltip={{ open: false }} ariaLabelForHandle="流速" />
						<XQPopover ariaLabel="选快慢" placement="top" overlayClassName="sky-speed-pop" content={<SpeedMenu level={level} onSpeed={setSpeed} />}><button type="button" className="sky-pace" title="选快慢"><span>{level < 0 ? '倒退，' : ''}{speedText(level)}</span><XQIcon name="chevronUp" /></button></XQPopover>
					</div>
				</div>
				<div className="sky-dock-side is-right">
					<IconButton name="aspectGeo" label="量角度" active={measuring} onClick={toggleMeasure} />
					<IconButton name="sphere3d" label={globe ? '回到地面看' : '从外面看天球'} active={globe} onClick={()=>changeGlobe(!globe)} />
					<XQPopover ariaLabel="朝哪边看" placement="top" overlayClassName="sky-compass-pop" content={<div className="sky-compass">{[['北', 0], ['东', 90], ['南', 180], ['西', 270]].map(([n, az])=><button key={az} type="button" onClick={()=>look(az)}>{n}</button>)}<button type="button" onClick={()=>{ if(e){ e.look([0, 0.02, 1], 100); } }}>天顶</button></div>}>
						<IconButton name="target" label="朝哪边看" disabled={globe} />
					</XQPopover>
					<div className="sky-fov"><IconButton name="minus" label="缩小" onClick={()=>e && e.zoomBy(1 / 0.6)} />{globe ? <span title="放大倍数">{`${(70 / view.fov).toFixed(1)}×`}</span> : <span title="画面上下看得到的角度">{fovText(view.fov)}</span>}<IconButton name="plus" label="放大" onClick={()=>e && e.zoomBy(0.6)} /></div>
				</div>
			</footer>
		</div>
	);
}
