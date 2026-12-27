// 天文馆 · 主控:时刻与流速、视线与缩放、选中与跟随、拾取、轨迹;有变化才画一帧。
// 页面只跟它打交道:给时刻 / 地点 / 图层 / 目标,听 onTick(时刻与天象)、onSelect(选中了什么)、onStatus(数据来没来)。
import { SkyRenderer, isDrowned, discMost } from './SkyRenderer';
import { SkyView, MIN_FOV, divePath, globeToGround, groundToGlobe } from './view';
import { sharedCatalog, starName, dsoName } from './catalog';
import { EphemerisStore, fetchEphemeris, decodeBlock, sampleBlock } from './ephemeris';
import { computeScene, starDirection, eclipticOf, equatorialOf } from './scene';
import { Overlay } from './overlay';
import { say, mode, BODY_NAMES } from './text';
import { apply, applyT, unit, dot, angleBetween, clamp, norm360, wrap180, refractVector, unrefractVector, D2R, R2D, fromSpherical } from './vec';
import { stageCentre } from '../../projection/camera';
import { pointerToLocal } from '../../../utils/zoomDomain';
import { civilYmdOfJdn } from '../../../utils/civilCalendar';

export const REAL_TIME = 1 / 86400;                                              // 实际流速:每秒走多少天
const MINOR = ['Ceres', 'Pallas', 'Juno', 'Vesta'];
const ease = (t)=>(t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
// 天文馆里的天体 → 盘上的天体标识
const PROJECTED = { Sun: 'Sun', Moon: 'Moon', Mercury: 'Mercury', Venus: 'Venus', Mars: 'Mars', Jupiter: 'Jupiter', Saturn: 'Saturn', Uranus: 'Uranus', Neptune: 'Neptune', Pluto: 'Pluto', Node: 'North Node', SouthNode: 'South Node' };
const calm = ()=>!!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function slerp(a, b, t){
	const w = angleBetween(a, b);
	if(w < 1e-9){ return b; }
	if(w > 3.1){ const m = Math.abs(a[2]) < 0.9 ? [a[1], -a[0], 0] : [0, a[2], -a[1]]; const q = unit(m); return t < 0.5 ? slerp(a, q, t * 2) : slerp(q, b, t * 2 - 1); }
	const s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s;
	return unit([a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y]);
}

export class SkyEngine{
	constructor({ canvas, labels, catalog, onTick, onSelect, onStatus, onView, onApproach, onData }){
		this.canvas = canvas;
		this.labels = labels;
		this.ctx = labels.getContext('2d');
		this.on = { onTick, onSelect, onStatus, onView, onApproach, onData };
		this.catalog = catalog || sharedCatalog();
		this.unwatch = this.catalog.watch(()=>this.invalidate());
		this.renderer = new SkyRenderer(canvas, this.catalog, ()=>this.invalidate());
		this.overlay = new Overlay(this.catalog);
		this.view = new SkyView();
		this.store = new EphemerisStore();
		this.store.onChange = ()=>this.dataArrived();
		this.observer = { lat: 0, lon: 0, height: 0, refraction: true };
		this.layers = {};
		this.baseLimit = 6;
		this.big = true;
		this.jd = null;
		this.rate = 0;                                                             // 天 / 秒
		this.scene = null;
		this.selected = null;
		this.follow = false;
		this.houses = null;
		this.trails = null;
		this.analemma = null;
		this.measure = null;
		this.hover = null;
		this.anim = null;
		this.zoom = null;
		this.spin = null;
		this.alive = true;
		this.awake = true;
		this.frames = 0;
		this.fps = 0;
		this.quality = 1;                                                          // 星空层的细密程度:机器跟不上时,动着的时候降一点,停下立刻恢复
		this.pace = 0;
		this.frame = this.frame.bind(this);
		this.bindPointer();
		this.lost = (e)=>{ e.preventDefault(); this.dead = true; };
		this.found = ()=>{ this.dead = false; this.renderer.restore(); this.renderer.tierBuf = [null, null, null, null]; this.invalidate(); };
		canvas.addEventListener('webglcontextlost', this.lost);
		canvas.addEventListener('webglcontextrestored', this.found);
		if(typeof document !== 'undefined'){ this.seen = ()=>{ this.last = 0; if(!document.hidden){ this.invalidate(); } }; document.addEventListener('visibilitychange', this.seen); }
		this.started = performance.now();
	}

	async start(){
		await this.catalog.loadCore();
		if(!this.alive){ return; }
		this.invalidate();
		this.catalog.loadDeep().catch(()=>{});
		this.warmWords();
	}

	// 星座、星官的名字先译好、量好,闲时一小段一小段来:头一次打开那几层时不顿
	warmWords(){
		let i = 0, words = null;
		const go = ()=>{
			if(!this.alive || !this.awake){ return; }
			if(this.raf){ this.warm = setTimeout(go, 200); return; }
			if(!words){ words = this.overlay.words(); }
			const until = performance.now() + 3;
			while(i < words.length && performance.now() < until){ this.overlay.measure(words[i], this.dpr || 1); i += 1; }
			if(i < words.length){ this.warm = setTimeout(go, 40); }
		};
		clearTimeout(this.warm);
		this.warm = setTimeout(go, 1200);
	}

	dispose(){
		this.alive = false;
		if(typeof window !== 'undefined' && window.__horosaPlanetarium && window.__horosaPlanetarium.engine === this){ window.__horosaPlanetarium = null; }
		if(this.raf){ cancelAnimationFrame(this.raf); }
		clearTimeout(this.slow);
		clearTimeout(this.tail);
		clearTimeout(this.rest);
		clearTimeout(this.warm); clearTimeout(this.starTail);
		this.store.dispose();
		if(this.yearAbort){ this.yearAbort.abort(); }
		this.unbind.forEach((f)=>f());
		this.canvas.removeEventListener('webglcontextlost', this.lost);
		this.canvas.removeEventListener('webglcontextrestored', this.found);
		if(this.seen){ document.removeEventListener('visibilitychange', this.seen); }
		this.renderer.dispose();
		this.unwatch();
	}

	// ---------- 状态 ----------
	// 宫头要去计算服务取:新的没到之前留着旧的,不然每挪一步宫位都要闪一下
	setObserver(o){ this.observer = { ...this.observer, ...o }; this.analemma = null; this.invalidate(); }

	setTime(jd){ this.jd = jd; this.need(); this.invalidate(); this.wantYear(); }

	setRate(rate){
		if(this.rate === rate){ return; }
		this.rate = rate;
		this.last = 0;
		this.need();
		this.invalidate();
		this.tick(true);
	}

	setLayers(layers){
		this.layers = { ...layers };
		this.observer.refraction = layers.atmosphere !== false;
		this.wantYear();
		this.invalidate();
	}

	setBaseLimit(v){ this.baseLimit = v; this.invalidate(); }

	setHouses(list){ this.houses = list; this.invalidate(); }

	setGlobe(on){
		if(this.view.globe === on){ return; }
		this.view.globe = on;
		this.view.fov = 70;
		this.follow = false;
		this.anim = null; this.zoom = null; this.spin = null;
		this.view.refresh();
		this.invalidate();
		this.viewChanged();
	}

	// 每一帧把「星空不动」的架子摆到此刻。开场就是这一档时,开场朝向说的是地平方向:头一帧先换算再转架子(以后换档走 setMount)
	seat(){
		if(this.view.mount === 'equator'){
			const c = this.seated ? null : this.view.center();
			this.view.setBase(this.scene.eqToHor);
			if(c){ this.view.lookAt(c); }
		}
		this.seated = true;
	}

	// 转动方式:以天顶为准(地面不动)/ 以天极为准(星空不动)
	setMount(m){
		if(this.view.mount === m){ return; }
		const c = this.view.center();
		this.view.mount = m;
		this.view.setBase(this.scene ? this.scene.eqToHor : undefined);
		this.view.lookAt(c);
		this.invalidate();
	}

	// ---------- 数据 ----------
	need(){
		if(this.jd === null){ return; }
		const p = this.store.ensure(this.jd, this.rate);
		if(this.store.find(this.jd)){ this.status('ready'); } else if(p){ this.status('loading'); }
	}

	dataArrived(){
		if(!this.alive){ return; }
		this.status(this.store.failed && (this.stuck || !this.store.find(this.jd)) ? 'failed' : 'ready');   // 只是边上那几天没补到:眼前这一刻照常;播到头接不上了(stuck)就算没取到
		if(this.on.onData && !this.store.failed){ this.on.onData(); }                       // 没取到 = 没有新的一段,升落与今夜不用重算
		if(!this.store.steady || !this.rate || !this.scene){ this.last = 0; }              // 正播着就接着走:清掉上一帧的时刻,这一帧会白白停住
		this.invalidate();
	}

	status(s){ if(this.state !== s){ this.state = s; if(this.on.onStatus){ this.on.onStatus(s, this.store.failed); } } }

	retry(){ this.store.failed = null; this.yearMissed = 0; this.state = null; this.need(); }

	// 轨迹与日行迹要的一整年
	wantYear(){
		if(!(this.layers.planetTrails || this.layers.analemma) || this.jd === null){ return; }
		if(this.year && Math.abs(this.jd - this.year.mid) < 12){ return; }
		// 上一次还没回来:停着时换了日子才作废重取;播放中等它回来再说(每帧作废就永远取不到)
		if(this.yearFor !== undefined && (this.rate || Math.abs(this.jd - this.yearFor) < 12)){ return; }
		if(this.yearMissed && performance.now() - this.yearMissed < 1500){ return; }        // 刚才没取到:歇一会儿再要,别一帧发一次
		if(this.yearAbort){ this.yearAbort.abort(); }
		const mine = typeof AbortController === 'function' ? new AbortController() : { abort(){}, signal: undefined };
		this.yearAbort = mine;
		this.yearFor = this.jd;
		const mid = this.jd, stale = ()=>this.yearAbort !== mine || !this.alive;
		fetchEphemeris(mid - 200, mid + 200, 1, mine.signal).then((d)=>{
			if(stale()){ return; }
			this.year = { ...decodeBlock(d), mid };
			this.trails = null; this.analemma = null;
			this.yearFor = undefined;
			this.invalidate();
		}, ()=>{ if(!stale()){ this.yearFor = undefined; this.yearMissed = performance.now(); } });
	}

	buildTrails(){
		const y = this.year, out = {};
		['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].forEach((id)=>{ out[id] = { points: [], marks: [] }; });
		let month = null;
		for(let k = -182; k <= 182; k += 1){
			const jd = y.mid + k, s = sampleBlock(y, jd), c = this.civil(jd), first = month !== null && c.month !== month;
			month = c.month;
			Object.keys(out).forEach((id)=>{ if(s.bodies[id]){ const dir = unit(s.bodies[id].pos); out[id].points.push(dir); if(first){ out[id].marks.push({ dir, text: `${c.month}月` }); } } });
		}
		this.trails = out;
	}

	buildAnalemma(){
		const y = this.year, points = [];
		let month = null;
		for(let k = -183; k <= 183; k += 3){
			const jd = this.scene.jd + k;
			if(jd < y.jd0 || jd > y.end){ continue; }
			const c = this.civil(jd), sc = computeScene(sampleBlock(y, jd), this.observer, '');
			points.push({ dir: sc.bodies.Sun.seen, text: c.month !== month && month !== null ? `${c.month}月` : null });
			month = c.month;
		}
		this.analemma = { points, jd: this.scene.jd };
	}

	// 当地民用日历的月日(只用来标月份)
	civil(jd){
		return civilYmdOfJdn(Math.floor(jd + 0.5 + (this.zoneDays || 0)));
	}

	// ---------- 画 ----------
	invalidate(){
		if(!this.alive || !this.awake || this.raf){ return; }
		clearTimeout(this.slow);
		this.raf = requestAnimationFrame(this.frame);
	}

	setAwake(on){ this.awake = on; this.last = 0; if(on){ this.invalidate(); } else if(this.raf){ cancelAnimationFrame(this.raf); this.raf = 0; } }

	resize(){
		const w = this.labels.clientWidth, h = this.labels.clientHeight;
		if(!w || !h){ return; }
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		if(this.view.width === w && this.view.height === h && this.dpr === dpr){ return; }
		this.dpr = dpr;
		this.view.resize(w, h);
		this.renderer.resize(w, h, dpr * this.quality);
		this.labels.width = Math.round(w * dpr); this.labels.height = Math.round(h * dpr);
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		this.invalidate();
	}

	frame(now){
		this.raf = 0;
		if(!this.alive || !this.awake || this.dead){ return; }
		if(!this.view.width || this.view.width < 2){ this.resize(); }
		const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
		this.last = now;
		if(this.jd === null){ return; }
		if(!this.rate){ this.stuck = false; }
		if(this.rate && dt){
			const next = this.jd + this.rate * dt;
			this.store.ensure(next, this.rate);
			this.stuck = !this.store.find(next);
			if(!this.stuck){ this.jd = next; if(this.state !== 'ready'){ this.status('ready'); } }
			else { this.status(this.store.failed ? 'failed' : 'loading'); }
		}
		this.lookUp();
		if(!this.scene){ if(!this.store.failed){ this.need(); } return; }   // 没取到就停在那里,等人点「再试一次」;一帧接一帧地重取会把请求发个不停
		this.seat();
		this.wake = false;
		const moving = this.move(now, dt), stirring = moving || !!this.dragged || !!this.rate;
		this.dragged = false;
		this.keepUp(dt, stirring);
		this.still = !stirring;
		this.paint();
		this.count(now);
		this.tellStars();
		this.tick(false);
		if(moving || this.wake){ this.invalidate(); return; }
		// 刚停下:补一张最清楚的
		if(stirring && !this.rate){ clearTimeout(this.rest); this.rest = setTimeout(()=>{ if(this.alive){ this.settle(); } }, 140); }
		if(this.rate){
			// 转得极慢(一秒挪不到两三个像素)才歇一歇再画;再快一点就每帧都画,不然一格一格跳
			const px = Math.abs(this.rate) * 2 * Math.PI * this.view.pxPerRad * (this.follow ? 0.05 : 1), wait = px > 2.5 ? 0 : clamp(330 / Math.max(px, 0.33), 0, 1000);
			if(wait < 20){ this.invalidate(); } else { clearTimeout(this.slow); this.slow = setTimeout(()=>{ if(this.alive){ this.invalidate(); } }, wait); }
		} else { this.last = 0; }
	}

	// 这一刻的天象:时刻、地点、星历段都没变(只是转动、放大)就用上一帧算好的
	lookUp(){
		const block = this.store.find(this.jd), o = this.observer, c = this.sceneOf, air = o.refraction !== false;
		if(!block || (this.scene && c && c.jd === this.jd && c.block === block && c.o === o && c.air === air)){ return; }
		this.scene = computeScene(this.store.at(this.jd), o);
		this.sceneOf = { jd: this.jd, block, o, air };
		this.wantYear();
	}

	// 连着几帧都赶不上屏幕,就把星空层画粗一档;画得动就不碰。一直在播放时不会停下来补精,所以顺畅满一秒就试着升回一档,升完又跟不上则隔更久再试
	keepUp(dt, stirring){
		if(!stirring){ return; }
		if(!dt || dt > 0.2){ return; }
		this.pace = this.pace ? this.pace * 0.8 + dt * 1000 * 0.2 : dt * 1000;
		this.late = this.pace > 21 ? (this.late || 0) + 1 : 0;
		this.fine = this.pace < 18.5 ? (this.fine || 0) + 1 : 0;
		if(this.late >= 5 && this.quality > 0.5){
			this.late = 0; this.fine = 0; this.pace = 0;
			this.patience = Math.min(1800, (this.patience || 30) * 2);
			this.setQuality(this.quality > 0.8 ? 0.7 : 0.5);
		} else if(this.quality < 1 && this.fine > (this.patience || 60)){
			this.fine = 0; this.pace = 0;
			this.setQuality(this.quality < 0.6 ? 0.7 : 1);
		}
	}

	setQuality(q){ if(this.quality === q){ return; } this.quality = q; if(this.dpr){ this.renderer.resize(this.view.width, this.view.height, this.dpr * q); } }

	settle(){
		if(this.rate || this.anim || this.zoom || this.spin || this.raf){ return; }
		this.setQuality(1);
		this.pace = 0; this.late = 0; this.fine = 0; this.patience = 0;
		this.invalidate();
	}

	count(now){
		this.frames += 1;
		if(!this.firstMs){ this.firstMs = now - this.started; }
		if(!this.fpsAt || now - this.fpsAt > 1000){ this.fps = this.fpsAt ? Math.round(this.frames * 1000 / (now - this.fpsAt)) : 0; this.frames = 0; this.fpsAt = now; }
		if(typeof window !== 'undefined'){ window.__horosaPlanetarium = { engine: this, fps: this.fps, firstFrameMs: Math.round(this.firstMs), stars: this.renderer.drawnStars, paintMs: this.paintMs }; }
	}

	// 选中的天体此刻在地平坐标里的(视)方向
	seenOf(sel){
		const sc = this.scene;
		if(!sel || !sc){ return null; }
		if(sel.kind === 'body'){ return sc.bodies[sel.id] ? sc.bodies[sel.id].seen : null; }
		const dir = this.dirOf(sel);
		if(!dir){ return null; }
		const h = apply(sc.toHor, dir);
		return this.observer.refraction === false || this.view.globe ? h : refractVector(h);
	}

	dirOf(sel){
		if(!sel || !this.scene){ return null; }
		if(sel.kind === 'body'){ const b = this.scene.bodies[sel.id]; return b ? b.dir : null; }
		if(sel.kind === 'star'){ return starDirection(sel.star.pos, sel.star.move, this.scene); }
		return sel.dir || null;
	}

	// whole:一张就要齐全(导出附图);平时新名字多了分几帧画
	paint(whole){
		const t0 = performance.now(), sel = this.selected, L = this.layers;
		if(L.planetTrails && this.year && !this.trails){ this.buildTrails(); }
		if(L.analemma && this.year){
			const off = this.analemma ? Math.abs(wrap180((this.scene.jd - this.analemma.jd) * 360)) : 999;
			if(off > 1 && (!this.anaAt || t0 - this.anaAt > 120)){ this.buildAnalemma(); this.anaAt = t0; }
		}
		const seen = this.seenOf(sel);
		// 选中的在地平线下而人正看着它:地面变透明
		const under = !!(seen && seen[2] < 0.004 && this.view.radius() + 0.05 > angleBetween(seen, this.view.center()));
		this.groundAlpha = this.approach(this.groundAlpha === undefined ? 1 : this.groundAlpha, under ? (this.view.fov < 12 ? 0 : 0.18) : 1);     // 放大看时连一层薄影也不要,天体的颜色才准
		// 正看着的天体被天光盖住(白天找恒星、星云),或在地平线下:天光也隐去,不然说好了看得见却看不见
		const veil = !!(seen && (this.follow || (this.anim && this.anim.dive)) && L.atmosphere !== false && !this.view.globe && this.scene.sunAlt > -18 && sel.id !== 'Sun' && (under || this.drowned(sel)));
		this.daylight = this.approach(this.daylight === undefined ? 1 : this.daylight, veil ? 0 : 1);
		if(veil !== this.veil){ this.veil = veil; this.viewChanged(); }
		const st = {
			layers: this.groundAlpha < 0.6 ? { ...L, ground: false } : L, selected: sel, selectedDir: sel && sel.kind !== 'body' ? this.dirOf(sel) : null,
			blocked: this.blocked, houses: this.houses, trails: this.trails, analemma: this.analemma, measure: this.measure, hover: this.hover && !(sel && this.hover.key === sel.key) ? this.hover : null,
			dpr: this.dpr, whole: !!whole, still: this.still !== false, calm: calm(), coarse: Math.abs(this.rate) > 1 / 24,
		};
		const batches = this.overlay.lines(this.scene, this.view, st);
		this.renderer.draw(this.scene, this.view, { layers: L, baseLimit: this.baseLimit, batches, big: this.big, picked: sel && sel.kind === 'body' ? sel.id : '', groundAlpha: this.groundAlpha, daylight: this.daylight, whole: whole === true, wantTier: (t)=>{ this.catalog.loadTier(t).catch(()=>{}); } });
		if(this.renderer.unfinished){ this.wake = true; }
		const moonLike = L.bodies !== false && ['Moon', 'Mars', 'Mercury', 'Venus'].some((id)=>{ const b = this.scene.bodies[id]; return b && b.px >= 150 && this.view.inside(b.screen, b.px); });
		if(moonLike){ this.catalog.loadFeatures().catch(()=>{}); }
		this.overlay.showFeatures = moonLike && L.surfaceNames !== false;
		if(this.overlay.draw(this.ctx, this.scene, this.view, st, this.renderer)){ this.wake = true; }
		this.paintMs = Math.round((performance.now() - t0) * 10) / 10;
	}

	drowned(sel){
		const b = sel.kind === 'body' ? this.scene.bodies[sel.id] : null, mag = b ? b.mag : (sel.star ? sel.star.mag : null);
		return isDrowned(sel, mag === null ? NaN : Number(mag), this.scene.sunAlt, this.view.fov, this.scene.totality ? 1 : 0);
	}

	approach(v, to){ if(Math.abs(v - to) < 0.01 || calm()){ return to; } this.wake = true; return v + (to - v) * 0.16; }

	// 画面里有多少颗恒星:转动时每帧都变,攒着四分之一秒报一次
	tellStars(){
		if(!this.on.onStars || this.starTail || this.toldStars === this.renderer.drawnStars){ return; }
		this.starTail = setTimeout(()=>{ this.starTail = 0; if(this.alive && this.on.onStars){ this.toldStars = this.renderer.drawnStars; this.on.onStars(this.toldStars); } }, this.toldStars === undefined ? 0 : 250);
	}

	tick(force){
		if(!this.on.onTick || !this.scene){ return; }
		const now = performance.now(), send = ()=>{ this.tickAt = performance.now(); this.tickJd = this.scene.jd; this.on.onTick(this.jd, this.scene); };
		clearTimeout(this.tail);
		if(force || !this.tickAt || now - this.tickAt > 120){ if(force || this.tickJd !== this.scene.jd || this.tickObserver !== this.scene.observer){ this.tickObserver = this.scene.observer; send(); } }
		else { this.tail = setTimeout(()=>{ if(this.alive && this.scene){ send(); } }, 130); }
	}

	viewChanged(){
		if(!this.on.onView){ return; }
		clearTimeout(this.viewTail);
		this.viewTail = setTimeout(()=>{ if(this.alive){ this.on.onView({ fov: this.view.fov, globe: this.view.globe, follow: this.follow, veil: !!this.veil }); } }, 60);
	}

	// 当前画面(星空 + 标名)合成一张图,供导出文件附图;显卡画布不留底,必须画完立刻取
	captureFrame(){
		if(!this.alive || !this.awake || this.dead || !this.scene || this.view.width < 2){ return null; }
		this.paint(true);
		const out = document.createElement('canvas');
		out.width = this.labels.width; out.height = this.labels.height;
		const c = out.getContext('2d');
		c.drawImage(this.canvas, 0, 0, out.width, out.height);
		c.drawImage(this.labels, 0, 0);
		return { dataUrl: out.toDataURL('image/png'), width: out.width, height: out.height };
	}

	// 化成平面盘的动画要的整套东西:此刻的镜头、天体黄道坐标、亮星与星座连线、上升与天顶,全折到当日黄道坐标里(见 components/projection)
	projectionScene(box){
		const sc = this.scene, v = this.view;
		if(!sc || v.width < 2 || this.state !== 'ready' || !this.catalog.tiers[0]){ return null; }
		const toEcl = (h)=>applyT(sc.eclToHor, h), fromSky = (d)=>applyT(sc.eclToEq, apply(sc.rot, d)), rows = [0, 3, 6].map((i)=>toEcl(v.matrix.slice(i, i + 3)));
		// 从球外看:镜头在朝向的那一头往回看,右与前都反过来
		const frame = v.globe ? [rows[0].map((x)=>-x), rows[1], rows[2].map((x)=>-x)] : rows;
		const zenith = toEcl([0, 0, 1]), east = toEcl([1, 0, 0]), n = Math.hypot(zenith[0], zenith[1]) || 1;
		let rise = [-zenith[1] / n, zenith[0] / n, 0];                            // 黄道与地平的交点,取东边那个
		if(dot(rise, east) < 0){ rise = rise.map((x)=>-x); }
		const lst = sc.lst * D2R, eps = sc.eps * D2R, stars = [], lines = [], t0 = this.catalog.tiers[0];
		if(t0){ for(let i = 0; i < t0.count; i += 1){ if(t0.mag[i] < 4.9){ stars.push([fromSky([t0.pos[i * 3], t0.pos[i * 3 + 1], t0.pos[i * 3 + 2]]), t0.mag[i]]); } } }
		const spot = (p)=>fromSky(fromSpherical(p.ra, p.decl));
		if(this.layers.xingguan){ this.catalog.asterisms.forEach((a)=>(a.lines || []).forEach(([i, j])=>{ if(a.stars[i] && a.stars[j]){ lines.push([spot(a.stars[i]), spot(a.stars[j])]); } })); }
		else { this.catalog.lines.forEach((f)=>f.lines.forEach((l)=>{ for(let i = 1; i < l.length; i += 1){ lines.push([spot(l[i - 1]), spot(l[i])]); } })); }
		const [x, y] = stageCentre(this.canvas, box, v.width, v.height);
		return {
			cam: { frame, k: v.globe ? 0 : 1, scale: v.pxPerRad, x, y }, stars, lines, zenith, east,
			asc: norm360(Math.atan2(rise[1], rise[0]) * R2D), mc: norm360(Math.atan2(Math.sin(lst), Math.cos(lst) * Math.cos(eps)) * R2D),
			bodies: Object.keys(PROJECTED).filter((id)=>sc.bodies[id]).map((id)=>{ const e = eclipticOf(sc, sc.bodies[id].dir); return { id: PROJECTED[id], lon: e[0], lat: e[1] }; }),
		};
	}

	// ---------- 视线 ----------
	move(now, dt){
		const v = this.view;
		let busy = false;
		if(this.anim){
			const a = this.anim, t = a.ms ? clamp((now - (a.t0 || (a.t0 = now))) / a.ms, 0, 1) : 1, s = ease(t);
			const to = this.seenOf(a.target) || a.dir;
			if(a.dive){ return this.diveOn(a, t, s, to); }
			if(to){ v.lookAt(slerp(a.from, to, s)); }
			// 离得远就先拉开一点再推近
			const lift = a.lift * Math.sin(Math.PI * s);
			v.zoomTo(Math.exp(Math.log(a.fov0) * (1 - s) + Math.log(a.fov1) * s + lift));
			if(t >= 1){ this.anim = null; this.follow = !!a.follow; }
			busy = true;
			this.viewChanged();
			return busy;
		}
		if(this.zoom){
			const k = 1 - Math.exp(-(dt || 0.016) * 13), now1 = Math.exp(Math.log(v.fov) + (Math.log(this.zoom.fov) - Math.log(v.fov)) * k);
			const done = Math.abs(Math.log(now1 / this.zoom.fov)) < 0.002;
			this.reach(this.zoom.x, this.zoom.y);
			this.zoom.fov = Math.max(this.zoom.fov, v.closest);                       // 推到一半圆面变大、到头了:就停在头上
			if(this.follow && !this.holdSpot()){ v.zoomTo(done ? this.zoom.fov : now1); } else { v.zoomTo(done ? this.zoom.fov : now1, this.zoom.x, this.zoom.y); this.holdSpot(); }
			if(done){ this.zoom = null; }
			busy = true;
			this.viewChanged();
		}
		if(this.spin){
			const f = Math.exp(-(dt || 0.016) * 4.2), s = this.spin;
			v.drag([v.width / 2, v.height / 2], [v.width / 2 + s.x * (dt || 0.016), v.height / 2 + s.y * (dt || 0.016)]);
			s.x *= f; s.y *= f;
			if(Math.hypot(s.x, s.y) < 6){ this.spin = null; }
			busy = true;
		}
		if(this.follow && this.selected){
			const to = this.seenOf(this.selected), b = this.spot && this.selected.kind === 'body' ? this.scene.bodies[this.selected.id] : null;
			if(to){ v.lookAt(to); }
			if(b){ const r = v.radiusPx(b.seen, b.radius), c = [v.width / 2, v.height / 2]; v.drag(c, [c[0] + this.spot.x * r, c[1] + this.spot.y * r]); }
		}
		return busy;
	}

	// 从外面看天球时飞进去看一颗天体:一路转到正对着它、推近、穿过天球,落在地面视角里又大又居中。through = 穿过的那一刻告诉页面
	dive(target, through){
		const v = this.view, to = this.seenOf(target) || target.dir;
		if(!to){ return; }
		if(!v.globe){ this.flyTo(target); return; }
		if(target.kind === 'body'){ this.renderer.fetchMaps(target.id); }
		const gap = angleBetween(v.center(), to) * R2D, from = globeToGround(v.fov), near = this.closeFov(target);
		this.zoom = null; this.spot = null; this.spin = null; this.follow = false;
		this.anim = { dive: true, target, dir: target.dir, from: v.center(), fov0: from, fov1: near, t0: 0, through, ms: calm() ? 0 : clamp(900 + gap * 6 + Math.abs(Math.log(from / near)) * 190, 1100, 3000) };
		this.invalidate();
	}

	diveOn(a, t, s, to){
		const v = this.view, at = divePath(a.fov0, a.fov1, s);
		if(!at.out && v.globe){
			// 穿过天球:天光与地面从没有开始渐渐显出来
			v.globe = false;
			this.daylight = 0; this.groundAlpha = 0;
			v.closest = Math.min(MIN_FOV, a.fov1);
			if(a.through){ a.through(); }
		}
		if(to){ v.lookAt(slerp(a.from, to, ease(at.turn) * 0.4 + at.turn * 0.6)); }
		v.zoomTo(v.globe ? groundToGlobe(at.fov) : at.fov);
		if(t >= 1){ this.anim = null; this.follow = true; }
		this.viewChanged();
		return true;
	}

	// 飞过去看:行星放大到看得出圆面,星云星系放到占满半屏,恒星给它周围几度
	flyTo(target, opts = {}){
		const to = this.seenOf(target) || target.dir;
		if(!to){ return; }
		const v = this.view, gap = angleBetween(v.center(), to) * R2D;
		const fov1 = v.globe ? v.fov : clamp(opts.fov || this.closeFov(target), 1e-5, 120);
		if(target.kind === 'body' && fov1 < 3){ this.renderer.fetchMaps(target.id); }
		v.closest = Math.min(MIN_FOV, fov1);                                       // 小圆面(天王星、海王星、卫星)要推到平常的下限以下才看得大
		this.zoom = null; this.spot = null; this.spin = null; this.follow = false;
		this.anim = { target, dir: target.dir, from: v.center(), fov0: v.fov, fov1, t0: 0, follow: opts.follow !== false && !v.globe, ms: calm() ? 0 : clamp(650 + gap * 9 + Math.abs(Math.log(v.fov / fov1)) * 190, 650, 2600), lift: gap > Math.max(v.fov, fov1) * 0.8 ? clamp(Math.log(gap / Math.max(v.fov, fov1) + 1), 0, 3) * 0.8 : 0 };
		this.invalidate();
	}

	// 这颗天体最多推多近:圆面放到表面图还撑得住的大小为止
	nearestFov(b){
		const v = this.view, small = Math.min(v.width, v.height), most = discMost(b.id, small);
		return 4 * Math.atan(b.radius * small / 4 / most) * R2D;
	}

	// 眼下最多推多近。正看着的圆面(跟着的那颗,或者 (x, y) 与画面中心底下最靠前的那颗)推到它的表面图撑不住为止;
	// 没有正看着的,画面里有小圆面就放宽到够看清它,别的照平常的下限
	reach(x, y){
		const sc = this.scene, v = this.view, spots = [[v.width / 2, v.height / 2]].concat(x === undefined ? [] : [[x, y]]);
		let best = MIN_FOV, front = null;
		if(sc && !v.globe && v.fov < 3){
			const mine = this.follow && this.selected && this.selected.kind === 'body' ? this.selected.id : '';
			Object.values(sc.bodies).forEach((b)=>{
				if(b.point || b.hidden || !b.radius || !b.seen){ return; }
				const p = v.toScreen(b.seen), r = v.radiusPx(b.seen, b.radius);
				if(!v.inside(p, r)){ return; }
				best = Math.min(best, this.nearestFov(b));
				if(b.id === mine || (!(front && front.id === mine) && r > 4 && spots.some((s)=>Math.hypot(s[0] - p[0], s[1] - p[1]) < r) && (!front || b.dist < front.dist))){ front = b; }
			});
			if(front){ best = this.nearestFov(front); }
		}
		v.closest = Math.min(best, v.fov);                                         // 已经比这更近的不往外推
	}

	// 圆面放得比画面还大时,跟着天体也能拖着看它的别处:记下拖开了几个半径,天转它也不跑
	holdSpot(){
		const b = this.follow && this.selected && this.selected.kind === 'body' && this.scene ? this.scene.bodies[this.selected.id] : null, v = this.view;
		if(!b || !b.radius || v.globe){ this.spot = null; return false; }
		const r = v.radiusPx(b.seen, b.radius), p = v.toScreen(b.seen);
		if(!p || r < Math.min(v.width, v.height) * 0.16){ this.spot = null; return false; }
		const x = (p[0] - v.width / 2) / r, y = (p[1] - v.height / 2) / r, far = Math.hypot(x, y);
		if(far > (b.id === 'Saturn' ? 2.4 : 1.3)){ this.spot = null; return false; }
		this.spot = far > 0.01 ? { x, y } : null;
		return true;
	}

	closeFov(target){
		if(target.kind === 'body'){
			const b = this.scene && this.scene.bodies[target.id];
			if(b && b.comet){ return 12; }
			if(!b || b.point || !b.radius){ return 30; }
			if(b.hidden && b.parent){ return this.closeFov(this.bodyTarget(b.parent)); }   // 转到行星背后了:看它在行星后面的哪里
			return Math.max(b.radius * 2 * R2D * (target.id === 'Saturn' ? 2.9 : 1.6), this.nearestFov(b));
		}
		if(target.kind === 'dso'){ return clamp(target.size * R2D * 2.6, 0.12, 30); }
		// 就在眼前的不往外退;远处找来的给一个看得出周围的视野(刚看完行星圆面时视野只有一两角分)
		const at = this.seenOf(target) || target.dir, near = !!at && angleBetween(this.view.center(), at) < this.view.radius();
		const fov = (most)=>(near ? Math.min(this.view.fov, most) : most);
		if(target.kind === 'star'){ return fov(8); }
		return target.span ? clamp(target.span * R2D * 1.7, 4, 75) : fov(30);
	}

	look(dirHor, fov){ this.follow = false; this.anim = { target: null, dir: unit(dirHor), from: this.view.center(), fov0: this.view.fov, fov1: fov || this.view.fov, t0: 0, ms: calm() ? 0 : 700, lift: 0 }; this.invalidate(); }

	zoomBy(k, x, y){
		this.reach(x, y);
		const lim = this.view.limits(), base = this.zoom ? this.zoom.fov : this.view.fov;
		this.anim = null;
		this.zoom = { fov: clamp(base * k, lim[0], lim[1]), x, y };
		if(calm()){ const free = !this.follow || this.holdSpot(); this.view.zoomTo(this.zoom.fov, free ? x : undefined, free ? y : undefined); this.holdSpot(); this.zoom = null; this.viewChanged(); }
		this.invalidate();
	}

	panBy(x, y){ this.follow = false; this.anim = null; const v = this.view; v.drag([v.width / 2, v.height / 2], [v.width / 2 + x, v.height / 2 + y]); this.invalidate(); this.viewChanged(); }

	setFollow(on){ this.follow = !!(on && this.selected); this.invalidate(); this.viewChanged(); }

	// ---------- 选 ----------
	select(sel, silent){
		this.selected = sel;
		if(!sel){ this.follow = false; this.viewChanged(); }
		if(!silent && this.on.onSelect){ this.on.onSelect(sel); }
		this.invalidate();
	}

	bodyTarget(id){ return { kind: 'body', id, key: `b:${id}` }; }

	starTarget(star){ return { kind: 'star', star, key: star.key }; }

	dsoTarget(o){ return { kind: 'dso', o, dir: o.dir, size: Math.max(o.maj || 1, 1) / 60 * D2R, key: `d${o.i}` }; }

	pointTarget(dir){ return { kind: 'point', dir, key: `p${dir.map((x)=>x.toFixed(6)).join(',')}` }; }

	// 屏幕上这一点是什么
	pick(x, y, reach = 13){
		const sc = this.scene, v = this.view, L = this.layers;
		if(!sc){ return null; }
		let best = null, score = Infinity;
		const offer = (s, make)=>{ if(s < score){ score = s; best = make; } };
		const over = (h)=>v.globe || L.ground === false || this.groundAlpha < 0.6 || h[2] > 0;
		if(L.bodies !== false){
			Object.values(sc.bodies).forEach((b)=>{
				if(b.hidden || (b.point && !L.nodes) || (MINOR.indexOf(b.id) >= 0 && !L.minorPlanets) || (b.comet && !L.comets) || !over(b.seen)){ return; }
				if((b.parent || b.comet) && (b.mag === null || b.mag > this.renderer.limit + 0.6)){ return; }
				const p = v.toScreen(b.seen);
				if(!p){ return; }
				const d = Math.hypot(p[0] - x, p[1] - y), r = b.px || 3;
				if(d < Math.max(r + 3, reach + 2)){ offer(d < r ? -20 + d / r : d - (b.parent ? 3 : 6), ()=>this.bodyTarget(b.id)); }   // 卫星和行星挤在一处分不开时,点到的是行星
			});
		}
		const h = v.fromScreen(x, y);
		if(!h){ return best ? best() : null; }
		const dir = unit(applyT(sc.toHor, this.observer.refraction === false || v.globe ? h : unrefractVector(h)));
		if(L.stars !== false && over(h)){
			const max = reach / v.pxPerRad * (v.globe ? 1 : 1), cosMax = Math.cos(Math.min(max * 1.3, 0.5)), limit = this.renderer.limit + 0.4;
			for(let t = 0; t < 4; t += 1){
				const d = this.catalog.tiers[t];
				if(!d || d.from > limit){ break; }
				const scan = (from, to)=>{
					for(let i = from; i < to; i += 1){
						if(d.mag[i] > limit){ if(!d.cells){ return; } continue; }
						const k = i * 3;
						if(d.pos[k] * dir[0] + d.pos[k + 1] * dir[1] + d.pos[k + 2] * dir[2] < cosMax){ continue; }
						const p = v.toScreen(this.seenOf({ kind: 'star', star: { pos: [d.pos[k], d.pos[k + 1], d.pos[k + 2]], move: [d.move[k], d.move[k + 1], d.move[k + 2]] } }));
						if(!p){ continue; }
						const px = Math.hypot(p[0] - x, p[1] - y);
						if(px < reach){ offer(px + Math.max(0, d.mag[i] + 1) * 0.9, ()=>this.starTarget(this.catalog.star(t, i))); }
					}
				};
				if(!d.cells){ scan(0, d.count); continue; }
				for(let c = 0; c < this.catalog.cones.length; c += 1){ const q = this.catalog.cones[c]; if(Math.acos(clamp(dot(q.dir, dir), -1, 1)) < q.radius + max * 1.3){ scan(d.cells[c], d.cells[c + 1]); } }
			}
		}
		if(L.dso !== false && this.renderer.limit > 1 && over(h)){
			const zoom = clamp(Math.log2(70 / Math.max(v.fov, 0.05)), -0.3, 9), lim = Math.min(this.renderer.limit + 1.2, 4.2 + zoom * 1.6);
			this.catalog.dso.forEach((o)=>{
				if(o.mag !== null && o.mag > lim){ return; }
				if(o.mag === null && !(this.renderer.photoShown && o.photo && this.renderer.photoShown.has(o.photo.i))){ return; }
				const a = angleBetween(o.dir, dir), px = a * v.pxPerRad, r = Math.max(o.maj, o.min) / 120 * D2R * v.pxPerRad;
				if(px < clamp(r, reach, 260)){ offer(3 + px * 0.5 + Math.min(r, 200) * 0.05, ()=>this.dsoTarget(o)); }
			});
		}
		return best ? best() : null;
	}

	directionAt(x, y){
		const h = this.view.fromScreen(x, y);
		return h && this.scene ? unit(applyT(this.scene.toHor, this.observer.refraction === false || this.view.globe ? h : unrefractVector(h))) : null;
	}

	nameOf(t){
		const m = mode();
		if(t.kind === 'body'){ return say(BODY_NAMES[t.id]); }
		if(t.kind === 'star'){ const n = starName(t.star, m); return m === 'hant' ? say(n) : n; }
		if(t.kind === 'dso'){ const n = dsoName(t.o, m); return m === 'hant' && !(t.o.tr && t.o.tr[1]) ? say(n) : n; }
		return t.name || '';
	}

	// ---------- 量角 ----------
	setBlocked(rects){ this.blocked = rects; this.invalidate(); }
	setMeasure(on){ this.measure = on ? { a: null, b: null, hover: null } : null; this.invalidate(); }

	measureAt(x, y){
		const hit = this.pick(x, y), dir = hit ? this.dirOf(hit) : this.directionAt(x, y), m = this.measure;
		if(!dir){ return; }
		const at = this.scene ? equatorialOf(this.scene, dir) : null, name = hit ? this.nameOf(hit) : '';   // 点在空处:没有名字,报赤经赤纬
		if(!m.a || m.b){ this.measure = { a: dir, aName: name, aAt: at, b: null, hover: null }; }
		else { this.measure = { ...m, b: dir, bName: name, bAt: at, hover: null }; }
		if(this.on.onSelect){ this.on.onSelect(this.selected, this.measure); }
		this.invalidate();
	}

	// ---------- 指针 ----------
	bindPointer(){
		const el = this.labels, at = (e)=>{ const p = pointerToLocal(e, el); return [p.x, p.y]; };
		const listen = (name, fn, opt)=>{ el.addEventListener(name, fn, opt); return ()=>el.removeEventListener(name, fn, opt); };
		let down = null;
		const touches = new Map();
		const pinch = ()=>{ const [a, b] = Array.from(touches.values()); return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
		let two = null;
		this.unbind = [
			listen('pointerdown', (e)=>{
				if(e.button > 0){ return; }
				const p = at(e);
				touches.set(e.pointerId, p);
				if(el.setPointerCapture){ try{ el.setPointerCapture(e.pointerId); }catch(err){ /* 合成事件没有真实指针 */ } }
				if(touches.size === 2){ two = pinch(); down = null; return; }
				down = { p, start: p, moved: false, trace: [[performance.now(), p]] };
				this.spin = null; this.zoom = null; this.hover = null;
				el.style.cursor = 'grabbing';
			}),
			listen('pointermove', (e)=>{
				const p = at(e);
				if(touches.has(e.pointerId)){ touches.set(e.pointerId, p); }
				if(two && touches.size === 2){ const n = pinch(); this.reach(n.x, n.y); this.view.zoomTo(this.view.fov * two.d / Math.max(1, n.d), n.x, n.y); this.holdSpot(); two = n; this.viewChanged(); this.invalidate(); return; }
				if(!down){ this.hoverAt(p); return; }
				if(!down.moved && Math.hypot(p[0] - down.start[0], p[1] - down.start[1]) < 4){ return; }
				if(!down.moved){ down.moved = true; this.anim = null; }
				this.view.drag(down.p, p);
				if(this.follow && !this.holdSpot()){ this.follow = false; this.viewChanged(); }
				this.dragged = true;
				down.p = p;
				down.trace.push([performance.now(), p]);
				if(down.trace.length > 6){ down.trace.shift(); }
				this.invalidate();
			}),
			listen('pointerup', (e)=>{
				touches.delete(e.pointerId);
				if(two){ two = null; return; }
				const d = down;
				down = null;
				el.style.cursor = '';
				if(!d){ return; }
				if(!d.moved){ this.click(d.start); return; }
				if(this.follow){ return; }
				const a = d.trace[0], b = d.trace[d.trace.length - 1], t = (performance.now() - a[0]) / 1000;
				if(performance.now() - b[0] < 60 && t > 0.01 && !calm()){ const x = (b[1][0] - a[1][0]) / t, y = (b[1][1] - a[1][1]) / t; if(Math.hypot(x, y) > 90){ this.spin = { x: clamp(x, -2600, 2600), y: clamp(y, -2600, 2600) }; this.last = 0; this.invalidate(); } }
			}),
			listen('pointercancel', (e)=>{ touches.delete(e.pointerId); down = null; two = null; el.style.cursor = ''; }),
			listen('pointerleave', ()=>{ if(this.hover){ this.hover = null; this.invalidate(); } }),
			listen('dblclick', (e)=>{ const p = at(e); if(this.measure){ return; } const hit = this.pick(p[0], p[1]); if(!hit || (hit.kind === 'body' && this.view.fov < this.closeFov(hit) * 1.1)){ this.zoomBy(0.45, p[0], p[1]); } else { this.select(hit); (this.on.onApproach || ((t)=>this.flyTo(t)))(hit); } }),
			listen('wheel', (e)=>{
				e.preventDefault();
				const p = at(e), unitPx = e.deltaMode === 1 ? 18 : (e.deltaMode === 2 ? 300 : 1), dy = clamp(e.deltaY * unitPx, -240, 240);
				this.zoomBy(Math.exp(dy * (e.ctrlKey ? 0.011 : 0.0021)), p[0], p[1]);
			}, { passive: false }),
			// 触控板捏合(系统浏览器内核用自己的手势事件)
			listen('gesturestart', (e)=>{ e.preventDefault(); this.gesture = { fov: this.view.fov, p: at(e) }; }, { passive: false }),
			listen('gesturechange', (e)=>{ e.preventDefault(); if(this.gesture && e.scale > 0){ this.anim = null; this.zoom = null; this.reach(this.gesture.p[0], this.gesture.p[1]); const free = !this.follow || this.holdSpot(); this.view.zoomTo(this.gesture.fov / e.scale, free ? this.gesture.p[0] : undefined, free ? this.gesture.p[1] : undefined); this.holdSpot(); this.viewChanged(); this.invalidate(); } }, { passive: false }),
			listen('gestureend', (e)=>{ e.preventDefault(); this.gesture = null; }, { passive: false }),
		];
	}

	hoverAt(p){
		const now = performance.now();
		if(this.measure && this.measure.a && !this.measure.b){ this.measure.hover = this.directionAt(p[0], p[1]); this.invalidate(); return; }
		if(this.hoverAtMs && now - this.hoverAtMs < 45){ return; }
		this.hoverAtMs = now;
		const hit = this.anim ? null : this.pick(p[0], p[1], 10), key = hit ? hit.key : '';
		if((this.hover ? this.hover.key : '') === key){ return; }
		this.hover = hit ? { ...hit, text: this.nameOf(hit) } : null;
		this.labels.style.cursor = this.measure ? 'crosshair' : (hit ? 'pointer' : '');
		this.invalidate();
	}

	click(p){
		if(this.measure){ this.measureAt(p[0], p[1]); return; }
		const hit = this.pick(p[0], p[1]);
		if(hit){ this.select(hit); return; }
		const h = this.view.fromScreen(p[0], p[1]);
		// 点在地面上:取消选中;点在空白天区:给出那里的坐标
		if(!h || (this.layers.ground !== false && !this.view.globe && this.groundAlpha > 0.6 && h[2] < 0)){ this.select(null); return; }
		this.select(this.pointTarget(this.directionAt(p[0], p[1])));
	}
}
export { fromSpherical };
