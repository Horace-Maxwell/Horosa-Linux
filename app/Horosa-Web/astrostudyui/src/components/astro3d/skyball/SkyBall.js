// 浑天仪:画布 + 时刻 + 缩放按钮 + 时间条。天球本身由 SkyBallEngine 画,这里只管界面与生命周期。
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { XQButton, XQSegmented, XQSelect, XQSlider } from '../../xq-ui';
import { offerSky } from '../../projection';
import { watchChartAppearance, watchChartScript } from '../../../utils/chartDrawGuard';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import { spaceTogglesPlayback, isTextEntryTarget, PLAYBACK_HOTKEY_OPEN_OVERLAYS } from '../../planetarium/sky/hotkey';
import { SkyBallEngine } from './SkyBallEngine';
import { SKYBALL_PAGE_SETTINGS, SPEEDS, STEPS, VIEWS } from './settings';
import './skyball.less';

/** 引擎有了这几类动静就重渲一次 */
export function useBall(engine, events){
	const [, again] = useReducer((n)=>n + 1, 0), key = events.join(' ');
	useEffect(()=>{
		if(!engine){ return undefined; }
		const offs = key.split(' ').map((e)=>engine.on(e, again));
		again();
		return ()=>offs.forEach((f)=>f());
	}, [engine, key]);
}

const pad = (n)=>String(n).padStart(2, '0');
// 离起盘时刻多远:+3h20m / −12d 3h
export function offsetText(h){
	const m = Math.round(Math.abs(h) * 60), d = Math.floor(m / 1440), s = h < 0 ? '−' : '+';
	if(d >= 1){ return `${s}${d}d ${Math.floor(m % 1440 / 60)}h`; }
	return `${s}${Math.floor(m / 60)}h${pad(m % 60)}m`;
}

function Clock({ engine, boxRef }){
	useBall(engine, ['tick', 'data']);
	if(!engine.sky){ return <div className="skyball-clock" ref={boxRef} />; }
	const t = engine.clock(), date = t.format('YYYY-MM-DD'), moved = engine.offset !== 0;
	return (
		<div className="skyball-clock" ref={boxRef}>
			<strong>{t.format('HH:mm')}</strong>
			<span className="skyball-date">{date}</span>
			<span className="skyball-when">{moved ? offsetText(engine.offset) : '起盘时刻'}</span>
			{engine.failed || engine.starFailed ? <button type="button" className="skyball-retry" onClick={()=>engine.retry()}>{engine.failed ? '星历没取到，点此重试' : '星表没取到，点此重试'}</button> : null}
		</div>
	);
}

function ZoomButtons({ engine, boxRef }){
	useBall(engine, ['view']);
	const z = engine.view.zoom;
	return (
		<div className="skyball-zoom" ref={boxRef}>
			<button type="button" aria-label="放大" title="放大" onClick={()=>engine.zoomIn()} disabled={z > 13.9}><span aria-hidden="true">+</span></button>
			<button type="button" aria-label="缩小" title="缩小" onClick={()=>engine.zoomBy(1 / 1.4)} disabled={z <= 1.001}><span aria-hidden="true">−</span></button>
			<button type="button" className="skyball-reset" onClick={()=>engine.reset()}>复位</button>
		</div>
	);
}

const DAY = 24;
function TimeBar({ engine, save }){
	useBall(engine, ['tick', 'set', 'view']);
	const mid = useRef(0), [own, setOwn] = useState(null), h = engine.offset;
	useEffect(()=>{ setOwn(null); }, [h]);
	if(Math.abs(h - mid.current) > DAY + 1e-6){ mid.current = Math.round(h / DAY) * DAY; }
	if(h === 0){ mid.current = 0; }
	const set = engine.set, still = h === 0;
	const slide = (v)=>{ const to = Math.abs(v) < 0.04 ? 0 : v; setOwn(to); engine.scrub(to); };
	const pick = (list, value, onChange, label)=>(
		<label className="skyball-pick"><span>{label}</span>
			<XQSelect size="small" value={value} onChange={onChange} dropdownMatchSelectWidth={false} aria-label={label}>
				{list.map((x)=><XQSelect.Option key={x.key} value={x.key}>{x.label}</XQSelect.Option>)}
			</XQSelect>
		</label>
	);
	return (
		<div className="skyball-bar">
			<div className="skyball-slide" data-home={mid.current === 0 ? 'yes' : 'no'}>
				<XQSlider min={mid.current - DAY} max={mid.current + DAY} step={1 / 60} value={own === null ? h : own} onChange={slide} tooltip={{ open: false }} aria-label="时刻" />
			</div>
			<div className="skyball-acts">
				<div className="skyball-group-a">
					<XQButton size="small" iconName="prev" onClick={()=>engine.step(-1)}>退一步</XQButton>
					<XQButton size="small" iconName={engine.playing ? 'pause' : 'play'} type="primary" className="skyball-play" onClick={()=>engine.play(!engine.playing)}>{engine.playing ? '暂停' : '播放'}</XQButton>
					<XQButton size="small" iconName="next" onClick={()=>engine.step(1)}>进一步</XQButton>
					<XQButton size="small" iconName="back" className={engine.back < 0 ? 'is-on' : ''} aria-pressed={engine.back < 0} onClick={()=>engine.reverse()}>倒着走</XQButton>
					<XQButton size="small" iconName="clock" disabled={still && !engine.playing} onClick={()=>{ engine.stop(); engine.setOffset(0); }}>回到起盘</XQButton>
				</div>
				<div className="skyball-group-b">
					{pick(STEPS, set.step, (v)=>save('step', v), '一步')}
					{pick(SPEEDS, set.speed, (v)=>save('speed', v), '快慢')}
					{engine.centreKey === 'geo' ? <XQSegmented className="skyball-view" value={set.view} options={VIEWS} onChange={(e)=>save('view', e.target.value)} aria-label="从哪里看" /> : null}
					{engine.centreKey === 'geo' ? <XQButton size="small" iconName="select" className={engine.measure ? 'is-on' : ''} aria-pressed={!!engine.measure} title="点两处，量出相隔多少度" onClick={()=>engine.setMeasure(!engine.measure)}>量角</XQButton> : null}
				</div>
			</div>
		</div>
	);
}

const idSet = (...lists)=>new Set([].concat(...lists.map((x)=>x || [])));

const SkyBall = forwardRef(function SkyBall({ value, fields, chartDisplay, planetDisplay, lotsDisplay, awake, onToggleFullscreen, onEngine, skyPort, immersive }, ref){
	const canvas = useRef(null), page = useRef(null), clockBox = useRef(null), zoomBox = useRef(null), byKey = useRef(false);
	const [engine, setEngine] = useState(null);
	const live = useRef(null);
	const props = useRef({});
	props.current = { onToggleFullscreen, onEngine };

	useImperativeHandle(ref, ()=>({ get astro3d(){ return live.current; }, handleResize(){ if(live.current){ live.current.resize(); } } }), []);

	// 画布上的字给界面上的时刻与按钮让位
	const fit = useCallback(()=>{
		const e = live.current, c = clockBox.current, z = zoomBox.current;
		if(!e){ return; }
		e.resize();
		const r = [];
		if(c){ r.push([0, 0, c.offsetLeft + c.offsetWidth + 6, c.offsetTop + c.offsetHeight + 4]); }
		if(z){ r.push([z.offsetLeft - 6, z.offsetTop - 6, z.offsetLeft + z.offsetWidth + 6, z.offsetTop + z.offsetHeight + 6]); }
		e.setBlocked(r);
	}, []);

	useLayoutEffect(()=>{
		const e = new SkyBallEngine({ canvas: canvas.current, settings: SKYBALL_PAGE_SETTINGS.load() });
		live.current = e;
		e.onDouble = ()=>{ if(props.current.onToggleFullscreen){ props.current.onToggleFullscreen(); } };
		setEngine(e);
		e.resize();
		e.start();
		const ro = createDeferredResizeObserver(fit);
		if(ro){ ro.observe(canvas.current); }
		const offs = [watchChartAppearance(()=>{ e.repaint(); e.emit('set'); }), watchChartScript(()=>{ e.repaint(); e.emit('set'); })];
		return ()=>{ offs.forEach((f)=>f && f()); if(ro){ ro.disconnect(); } live.current = null; e.dispose(); if(props.current.onEngine){ props.current.onEngine(null); } };
	}, [fit]);

	useLayoutEffect(()=>{
		if(!engine){ return; }
		engine.setChart({ chartObj: value, planetDisp: idSet(planetDisplay, lotsDisplay), chartDisp: chartDisplay || [], fields });
	}, [engine, value, fields, chartDisplay, planetDisplay, lotsDisplay]);

	useEffect(()=>{ if(engine){ if(props.current.onEngine){ props.current.onEngine(engine); } fit(); } }, [engine, fit]);
	useEffect(()=>{ if(engine){ engine.setAwake(awake !== false); if(awake === false){ engine.stop(); } } }, [engine, awake]);
	useEffect(()=>{ fit(); }, [fit, immersive]);
	useEffect(()=>(engine && skyPort ? offerSky(skyPort, engine) : undefined), [engine, skyPort]);

	// 键盘:方向键转、+ − 缩放、空格播放
	useEffect(()=>{
		if(!engine || awake === false){ return undefined; }
		const overlay = ()=>Array.from(document.querySelectorAll(PLAYBACK_HOTKEY_OPEN_OVERLAYS)).some((x)=>x.getClientRects().length > 0);
		const down = (ev)=>{
			if(ev.key === 'Tab'){ byKey.current = true; }
			const root = page.current, t = ev.target;
			if(!root || !root.getClientRects().length){ return; }
			if(spaceTogglesPlayback(ev, root, byKey.current)){ ev.preventDefault(); ev.stopPropagation(); engine.play(!engine.playing); return; }
			if(ev.metaKey || ev.ctrlKey || ev.altKey || isTextEntryTarget(t) || overlay()){ return; }
			if(t && t.closest && t.closest('input, select, textarea, [role="slider"], [role="radio"], [role="tab"], [role="menu"], [role="listbox"]')){ return; }
			const turn = { ArrowLeft: [48, 0], ArrowRight: [-48, 0], ArrowUp: [0, 48], ArrowDown: [0, -48] }[ev.key];
			if(turn){ engine.nudge(turn[0], turn[1]); ev.preventDefault(); return; }
			if(ev.key === '+' || ev.key === '='){ engine.zoomBy(1.4); ev.preventDefault(); } else if(ev.key === '-' || ev.key === '_'){ engine.zoomBy(1 / 1.4); ev.preventDefault(); }
		};
		const press = ()=>{ byKey.current = false; };
		document.addEventListener('keydown', down, true);
		document.addEventListener('pointerdown', press, true);
		return ()=>{ document.removeEventListener('keydown', down, true); document.removeEventListener('pointerdown', press, true); };
	}, [engine, awake]);

	const save = useCallback((k, v)=>{ const e = live.current; if(e){ e.setSettings({ ...e.set, [k]: v }); } SKYBALL_PAGE_SETTINGS.save({ [k]: v }); }, []);

	return (
		<div className={`skyball${immersive ? ' is-immersive' : ''}`} ref={page}>
			<Sky engine={engine} canvas={canvas} clockBox={clockBox} zoomBox={zoomBox} />
			{engine ? <TimeBar engine={engine} save={save} /> : <div className="skyball-bar" />}
		</div>
	);
});

// 底色那一套里挑出界面要用的几支,交给样式
const inks = (pal)=>({ '--sb-text': pal.text, '--sb-gold': pal.gold, '--sb-alert': pal.axisText, '--sb-edge': pal.goldSoft, '--sb-plate': `rgba(${pal.pad}, 0.72)`, background: pal.back1 });

function Sky({ engine, canvas, clockBox, zoomBox }){
	useBall(engine, ['set']);
	return (
		<div className="skyball-sky" style={engine ? inks(engine.pal) : undefined}>
			<canvas ref={canvas} tabIndex={0} role="img" aria-label="浑天仪" />
			{engine ? <Clock engine={engine} boxRef={clockBox} /> : null}
			{engine ? <ZoomButtons engine={engine} boxRef={zoomBox} /> : null}
		</div>
	);
}

export default SkyBall;
