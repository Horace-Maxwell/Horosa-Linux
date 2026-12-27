// 浑天仪 · 主控:时刻与流速、镜头与过场、选中与量角、数据来没来;有变化才画一帧。与界面框架无关。
// 页面只跟它打交道:给命盘 / 显示设置,听 on('pick' | 'tick' | 'view' | 'data')。
import { ChartSky, findAspects, skyLooks, MAIN } from './chartSky';
import { Camera, GLOBE, DOME, ZOOM_MIN, ZOOM_MAX, uprightBase, slerpMatrix } from './camera';
import { Brush } from './brush';
import { StarField } from './stars';
import { paintSky } from './paint';
import { centreMoment, drawCentre } from './center';
import { backdrop } from './ground';
import { ballPalette } from './palette';
import { visibleBodies, wantedAspects } from './bodies';
import { mansionsOf } from './circles';
import { loadLand } from './earth';
import { directionOf, skyPoint, nameOfRef, namedAlready, kindOf, restOf } from './refs';
import { bindPointer, calm } from './pointer';
import { fetchCusps } from './service';
import { skyCatalog } from './catalog';
import { SKYBALL_PAGE_SETTINGS, speedHours, stepOf } from './settings';
import { ensureAstroFont } from '../labelSprite';
import { EphemerisStore, fetchEphemeris, decodeBlock, sampleBlock } from '../../planetarium/sky/ephemeris';
import { timeAt, dayStart, zoneDays } from '../../planetarium/sky/observer';
import { dayAlmanac } from '../../planetarium/sky/almanac';
import { applyT, rotZ, apply, clamp, norm360, wrap180, fromSpherical, IDENTITY, D2R } from '../../planetarium/sky/vec';
import { stageCentre } from '../../projection/camera';
import { currentScriptMode } from '../../../utils/scriptMode';
import { chart3dFirstSettleEnabled } from '../../../utils/perfFlags';

const PITCH = 22;
const smooth = (t)=>1 - ((1 - t) ** 3);
const MAJOR = [0, 60, 90, 120, 180];

export class SkyBallEngine{
	constructor({ canvas, settings, catalog }){
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d');
		this.listeners = {};
		this.set = settings || SKYBALL_PAGE_SETTINGS.load();
		this.catalog = catalog || skyCatalog();
		this.field = null;
		this.brush = new Brush();
		this.cam = new Camera();              // 地心:天球 / 抬头看
		this.orbit = new Camera();            // 换中心看
		this.orbit.margin = 40; this.orbit.yaw = 200; this.orbit.pitch = 52; this.orbit.refresh();
		this.cam.kind = this.set.view === 'dome' ? DOME : GLOBE;
		this.store = new EphemerisStore();
		this.store.onChange = ()=>this.dataArrived();
		this.disp = new Set();
		this.chartDisp = [];
		this.offset = 0;                      // 离起盘时刻多少小时;0 = 起盘那一刻,数全用命盘的
		this.playing = false; this.back = 1;
		this.pick = 'b:Sun'; this.focus = false;    // 开场右栏先说太阳;相位线全亮着,点了哪颗才只突出哪颗
		this.hover = null;
		this.measure = null;
		this.centreKey = 'geo'; this.centreState = null;
		this.anim = null; this.spinV = null; this.zoomGoal = null; this.ghost = null; this.slide = null;
		this.alive = true; this.awake = true;
		this.onDouble = null;
		this.frame = this.frame.bind(this);
		this.started = performance.now();
		this.repaint();
		this.offPointer = bindPointer(this, canvas);
		if(typeof document !== 'undefined'){
			this.seen = ()=>{ this.last = 0; if(!document.hidden){ this.invalidate(); } };
			document.addEventListener('visibilitychange', this.seen);
			if(document.fonts && document.fonts.ready){ document.fonts.ready.then(()=>this.fontsChanged()); }
		}
		if(typeof window !== 'undefined'){ Promise.resolve(ensureAstroFont()).then(()=>this.fontsChanged(), ()=>{}); }
	}

	// 星表、海岸线、银河到了再补画;没到之前球、圈与行星照画
	start(){
		const stale = ()=>!this.alive || !!this.field;   // 已经离开,或星表已经到了
		const ready = ()=>{ if(!stale()){ this.field = new StarField(this.catalog); this.invalidate(); this.emit('data'); this.warmWords(); } };
		if(this.catalog.tiers[0]){ ready(); }
		else { this.catalog.loadCore().then(ready, ()=>{ if(!stale()){ this.starFailed = true; this.emit('data'); } }); }
		loadLand(()=>this.invalidate());
		this.invalidate();
	}

	// 星官、星座的名字先译好、量好,闲时一小段一小段来:头一次打开那几层时不顿
	warmWords(){
		const L = this.brush.board, names = this.field.wordList(currentScriptMode());
		let i = 0;
		const go = ()=>{
			if(!this.alive || !this.now || !this.awake){ return; }
			const until = performance.now() + 3;
			while(i < names.length && performance.now() < until){ const [t, px, said] = names[i]; L.widthOf(this.ctx, { t: said ? t : L.say(t), px: this.brush.px(px) }); i += 1; }
			if(i < names.length){ this.warm = setTimeout(go, 40); }
		};
		clearTimeout(this.warm);
		this.warm = setTimeout(go, 900);
	}

	dispose(){
		this.alive = false;
		clearTimeout(this.warm); clearTimeout(this.turnTimer);
		if(this.raf){ cancelAnimationFrame(this.raf); }
		clearTimeout(this.slow); clearTimeout(this.houseTimer); clearTimeout(this.tail); clearTimeout(this.dayTimer); clearTimeout(this.viewTail);
		this.offPointer();
		if(this.seen){ document.removeEventListener('visibilitychange', this.seen); }
		this.store.dispose();
		if(this.yearAbort){ this.yearAbort.abort(); }
		this.listeners = {}; this.ghost = null; this.field = null;
		if(typeof window !== 'undefined' && window.__horosaSkyBall === this){ window.__horosaSkyBall = null; }
	}

	on(type, fn){ (this.listeners[type] = this.listeners[type] || new Set()).add(fn); return ()=>{ if(this.listeners[type]){ this.listeners[type].delete(fn); } }; }

	emit(type){ if(type === 'tick'){ this.toTell = null; } (this.listeners[type] || []).forEach((fn)=>fn(this)); }

	// 时刻在走时,右栏、时钟、时间条轮着更新:一帧只动一处,谁也不和画面挤在同一帧里。后面没有下一帧了(drain)就隔几毫秒办一处
	pass(){ if(!this.toTell || !this.toTell.length){ this.toTell = null; return; } const fn = this.toTell.shift(); if(this.listeners.tick && this.listeners.tick.has(fn)){ fn(this); } }
	drain(){ clearTimeout(this.turnTimer); if(!this.alive || !this.toTell){ return; } this.pass(); if(this.toTell){ this.turnTimer = setTimeout(()=>this.drain(), 6); } }

	get view(){ return this.centreKey === 'geo' ? this.cam : this.orbit; }

	get jd(){ return this.sky ? this.sky.jd + this.offset / 24 : null; }

	// ---------- 命盘与设置 ----------
	setChart({ chartObj, planetDisp, chartDisp, fields }){
		if(!chartObj || !chartObj.chart || chartObj.err){ return; }
		this.fields = fields;
		this.disp = planetDisp || new Set();
		this.chartDisp = chartDisp || [];
		if(this.sky && this.sky.chartObj === chartObj){ this.moment(true); this.invalidate(); this.emit('tick'); return; }
		const old = this.sky, first = !old;
		this.sky = new ChartSky(chartObj);
		this.origin = null; this.exact = null; this.year = null; this.mansions = null;
		this.playing = false;
		// 新盘与旧盘挨得近(拨钟点、步进):天从旧时刻转过去;离得远、换了地方:旧画面化开
		const gap = old ? (old.jd + this.offset / 24 - this.sky.jd) * 24 : 0, near = old && Math.abs(gap) < 30 && Math.abs(old.lat - this.sky.lat) < 0.01 && Math.abs(old.lon - this.sky.lon) < 0.01;
		this.offset = 0; this.slide = null;
		if(near && Math.abs(gap) > 1e-6 && !calm()){ this.slide = { from: gap, t0: 0, ms: 620 }; this.offset = gap; }
		else if(old){ this.fade(420); }
		this.store.ensure(this.jd, 0);
		this.moment(true);
		if(first){ Object.assign(this.cam, this.homeView()); this.cam.refresh(); }
		this.invalidate();
		this.emit('tick'); this.emit('pick');
	}

	setSettings(next){
		const was = this.set;
		this.set = next;
		if(was.view !== next.view){ this.changeKind(next.view === 'dome' ? DOME : GLOBE); }
		if(was.up !== next.up){ this.turnUpright(); }
		if(was.layers.virtualMansions !== next.layers.virtualMansions){ this.mansions = null; }
		// 换了颜色才重新配色;译好、量好的字留着,开关图层不必重来
		if(was.backdrop !== next.backdrop || was.colors !== next.colors){ this.pal = ballPalette(next.backdrop, next.colors); }
		this.moment(true);
		this.invalidate();
		this.emit('set'); this.emit('tick');
	}

	repaint(){
		this.pal = ballPalette(this.set.backdrop, this.set.colors);
		const css = typeof window !== 'undefined' && window.getComputedStyle ? getComputedStyle(document.documentElement) : null, font = (k, d)=>((css && css.getPropertyValue(k).trim()) || d);
		this.brush.board.setFonts(font('--horosa-font-ui', 'sans-serif'), font('--horosa-font-ui', 'sans-serif'));
		this.brush.board.forget();
		if(this.field){ this.field.names = null; this.warmWords(); }
		this.invalidate();
	}

	fontsChanged(){ if(this.alive){ this.brush.board.widths.clear(); this.invalidate(); } }

	setAwake(on){ if(this.awake === on){ return; } this.awake = on; this.last = 0; if(on){ this.resize(); this.invalidate(); } else if(this.raf){ cancelAnimationFrame(this.raf); this.raf = 0; } }

	// ---------- 时刻 ----------
	setOffset(h){
		if(!this.sky){ return; }
		this.slide = null;
		this.offset = Number.isFinite(h) ? h : 0;
		this.store.ensure(this.jd, 0);
		this.moment(true);
		this.invalidate();
		this.emit('tick');
	}

	/** 拖时间滑杆:画面当帧就跟,旁边的字轮着跟 */
	scrub(h){
		if(!this.sky){ return; }
		this.slide = null;
		if(this.playing){ this.play(false); }
		this.offset = Number.isFinite(h) ? h : 0;
		this.store.ensure(this.jd, 0);
		this.moment(true);
		this.stir = true;
		this.invalidate();
	}

	step(n){
		const s = stepOf(this.set.step);
		this.stop();
		if(s.hours){ this.setOffset(this.offset + n * s.hours); return; }
		// 按月、按年走:从此刻的当地日期起算,没有那一天就取月末
		const t = this.clock().clone();
		t.addCalendar(n * (s.months === 12 ? 1 : s.months), s.months === 12 ? 'y' : 'm');
		this.setOffset((t.jdn - this.sky.jd) * 24);
	}

	play(on){
		if(this.playing === on || !this.sky){ return; }
		this.playing = on; this.waiting = false; this.last = 0; this.slide = null;
		if(on){ this.store.ensure(this.jd, this.rate()); }
		this.moment(true);
		this.invalidate();
		this.emit('tick');
	}

	stop(){ if(this.playing){ this.play(false); } }

	reverse(){ this.back = -this.back; this.last = 0; if(this.playing){ this.store.ensure(this.jd, this.rate()); } this.emit('tick'); }

	rate(){ return this.playing ? speedHours(this.set.speed) * this.back / 24 : 0; }   // 天 / 秒

	clock(){ return timeAt(this.jd, this.sky.base); }

	// 命盘那一刻的取样(两刻之差 = 移动量);没到就先等
	anchor(){
		if(!this.origin){ this.origin = this.store.at(this.sky.jd); }
		return this.origin;
	}

	moment(force){
		if(!this.sky){ return; }
		if(!force && this.now && this.now.jd === this.jd){ return; }
		const still = this.offset === 0, origin = this.anchor(), sample = this.store.at(this.jd), exact = this.exact && Math.abs(this.exact.jd - this.jd) < 1e-6 ? this.exact.cusps : null;
		this.sample = sample;
		this.now = this.sky.moment(this.jd, sample, origin, exact);
		this.mansions = mansionsOf(this.now, this.set.layers.virtualMansions);
		this.bodies = visibleBodies(this.now, this.disp, this.set.layers, this.pick);
		this.aspects = this.aspectList();
		this.looksAt = null;
		if(this.centreState){ this.around = centreMoment(this.centreState, sample, origin, still, this.now.shift); }
		if(!still && !this.playing && !this.slide){ this.wantCusps(); }
	}

	// 起盘那一刻:命盘算好的那份(或按自定的容许度重挑);推动以后按同一套角度、同一套容许度就地重算
	aspectList(){
		const own = this.set.chartOrbs;
		if(this.now.still && own){ return wantedAspects(this.sky.aspects, this.chartDisp); }
		const list = this.bodies.filter((x)=>x.kind !== 'lot' || x.id === 'Pars Fortuna');
		return wantedAspects(findAspects(list, own ? this.sky.aspectAngles : MAJOR, own ? null : this.set.orb), this.chartDisp);
	}

	// 停下来以后,十二宫头按命盘的宫制重新要一遍准数
	wantCusps(){
		clearTimeout(this.houseTimer);
		if(!this.set.layers.houses || this.centreKey !== 'geo'){ return; }
		if(this.exact && Math.abs(this.exact.jd - this.jd) < 1e-6){ return; }
		// 服务只按回归黄道回宫头:恒星黄道的盘减去这一刻的岁差再用。按整座分宫的不能这样减(座的边界不同),就地推的本来就准
		const shift = this.now ? this.now.shift : 0;
		if(shift && this.sky.bySign){ return; }
		const jd = this.jd, sky = this.sky, stale = ()=>!this.alive || this.sky !== sky || this.jd !== jd || this.playing;
		this.houseTimer = setTimeout(()=>{
			if(stale()){ return; }
			fetchCusps(this.clock(), sky, this.fields).then((cusps)=>{
				if(stale() || !cusps){ return; }
				this.exact = { jd, cusps: shift ? cusps.map((x)=>norm360(x - shift)) : cusps };
				this.moment(true); this.invalidate(); this.emit('tick');
			}, ()=>{});
		}, 180);
	}

	dataArrived(){
		if(!this.alive){ return; }
		this.failed = this.store.failed && ((this.playing && this.waiting) || !this.store.find(this.jd)) ? this.store.failed : null;   // 只是边上那几天没补到:眼前这一刻照常;播到头接不上了就算没取到
		this.moment(true);
		const running = this.store.steady && this.playing && !this.waiting;
		if(!this.store.steady || !this.playing){ this.last = 0; }              // 正播着就接着走:清掉上一帧的时刻,这一帧会白白停住
		this.invalidate();
		this.emit('data');
		if(!running){ this.emit('tick'); }                                     // 播放中旁边的字照旧一帧一处轮着更新,不挤在取到数据的这一帧
	}

	retry(){ this.store.failed = null; this.failed = null; this.starFailed = false; this.store.ensure(this.jd, 0); if(!this.field){ this.start(); } this.emit('data'); }

	/** 观测地看到的样子:星等、圆面、照亮多少、距离(细目用);星历没到 = null */
	looks(){
		if(!this.looksAt && this.sample){ this.looksAt = skyLooks(this.sample, this.sky); }
		return this.looksAt;
	}

	sampler(jd){ return this.store.at(jd); }

	/** 当地这一天各星的升、中天、落。算一次管一整天;拖动与播放时不算,停下来闲着再补。刚打开的头一次不等,画完就算 */
	wantDay(from){
		const d = this.day;
		if(d && d.sky === this.sky && Math.abs(d.from - from) < 1e-6){ return d.table; }
		if(this.dayFor === from){ return null; }
		this.dayFor = from;
		clearTimeout(this.dayTimer);
		this.dayTimer = setTimeout(()=>{
			this.dayFor = null;
			if(!this.alive || !this.sky || this.playing){ return; }
			const now = dayStart(this.jd, zoneDays(this.sky.base));
			if(!this.sampler(now) || !this.sampler(now + 1)){ return; }                    // 星历到了会再来问
			this.day = { sky: this.sky, from: now, table: dayAlmanac((t)=>this.sampler(t), { lat: this.sky.lat, lon: this.sky.lon, height: 0 }, now, now + 1) };
			this.emit('data');
		}, !d && chart3dFirstSettleEnabled() ? 0 : 220);
		return null;
	}

	// 日行迹与走过的路要前后各半年的星历
	wantYear(){
		if(!this.sky || (this.year && Math.abs(this.year.mid - this.jd) < 6)){ return; }
		if(this.yearFor !== undefined && (this.playing || Math.abs(this.yearFor - this.jd) < 6)){ return; }
		if(this.yearMissed && performance.now() - this.yearMissed < 1500){ return; }    // 刚才没取到:歇一会儿再要,别一帧发一次
		if(this.yearAbort){ this.yearAbort.abort(); }
		const mine = typeof AbortController === 'function' ? new AbortController() : { abort(){}, signal: undefined }, mid = this.jd, stale = ()=>this.yearAbort !== mine || !this.alive;
		this.yearAbort = mine; this.yearFor = mid;
		fetchEphemeris(mid - 200, mid + 200, 1, mine.signal).then((d)=>{
			if(stale()){ return; }
			const block = decodeBlock(d);
			this.year = { mid, at: (jd)=>(jd < block.jd0 || jd > block.end ? null : sampleBlock(block, jd)) };
			this.yearFor = undefined;
			this.invalidate();
		}, ()=>{ if(!stale()){ this.yearFor = undefined; this.yearMissed = performance.now(); } });
	}

	// ---------- 换中心 ----------
	setCenterMode(key, state){
		const c = key || 'geo';
		if(c === 'geo'){
			if(this.centreKey === 'geo'){ return; }
			this.fade(520);
			this.centreKey = 'geo'; this.centreState = null; this.around = null;
		}
		else {
			if(!state || !state.bodies || !state.bodies.length){ return; }
			if(this.centreKey !== c){ this.fade(520); this.measure = null; }
			this.centreKey = c; this.centreState = state;
			if(kindOf(this.pick) !== 'b' || !state.bodies.some((x)=>x.id === restOf(this.pick))){ this.pick = `b:${state.bodies[0].id}`; }
		}
		this.zoomGoal = null; this.spinV = null; this.anim = null;
		// 回到地心:原来选着的是地球这类地心盘上没有的星,改选太阳
		if(c === 'geo' && kindOf(this.pick) === 'b' && this.sky && !this.sky.objects[restOf(this.pick)]){ this.pick = 'b:Sun'; }
		this.moment(true);
		this.invalidate();
		this.emit('view'); this.emit('pick'); this.emit('tick');
	}

	getCenterMode(){ return this.centreKey; }

	// ---------- 画 ----------
	invalidate(){
		if(!this.alive || !this.awake || this.raf){ return; }
		clearTimeout(this.slow);
		this.raf = requestAnimationFrame(this.frame);
	}

	resize(){
		const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
		if(!w || !h){ return; }
		const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
		if(this.cam.w === w && this.cam.h === h && this.dpr === dpr){ return; }
		this.dpr = dpr;
		this.cam.setSize(w, h); this.orbit.setSize(w, h);
		this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
		this.ghost = null;
		// 换尺寸会清空画布:当场补画,不留一帧空白
		if(this.now && this.awake){ this.paint(); }
		this.invalidate();
	}

	frame(now){
		this.raf = 0;
		if(!this.alive || !this.awake){ return; }
		if(this.cam.w < 2){ this.resize(); }
		if(this.cam.w < 2 || !this.sky){ return; }
		const dt = this.last ? Math.min(0.12, (now - this.last) / 1000) : 0;
		this.last = now;
		let moved = false;
		if(this.slide){
			const s = this.slide, t = clamp((now - (s.t0 || (s.t0 = now))) / s.ms, 0, 1);
			this.offset = t >= 1 ? 0 : s.from * (1 - smooth(t));
			if(t >= 1){ this.slide = null; }
			moved = true;
		}
		if(this.playing && dt){
			const next = this.jd + this.rate() * dt;
			this.store.ensure(next, this.rate());
			if(this.store.find(next) && this.anchor()){ this.offset += this.rate() * dt * 24; moved = true; this.waiting = false; }
			else { this.waiting = true; }
		}
		if(moved || !this.now){ this.moment(false); }
		const busy = this.moveCamera(now, dt);
		this.paint();
		if(moved || this.stir){ this.stir = false; this.tick(); }
		if(busy || this.slide || this.ghost){ this.pass(); this.invalidate(); return; }
		if(this.playing){
			// 转得慢时不必每帧都画:画面挪不到三分之一像素就等一等
			const px = Math.abs(this.rate()) * 2 * Math.PI * this.view.R, wait = px > 20 ? 0 : clamp(330 / Math.max(px, 0.33), 0, 1000);
			if(wait < 20){ this.pass(); this.invalidate(); } else { this.drain(); clearTimeout(this.slow); this.slow = setTimeout(()=>this.invalidate(), wait); }
			return;
		}
		this.drain();
		this.last = 0;
	}

	// 右栏与时钟跟着走,一秒几次就够;停下来补一次准的
	tick(){
		const now = performance.now();
		clearTimeout(this.tail);
		if(!this.tickAt || now - this.tickAt > 160){ this.tickAt = now; this.toTell = Array.from(this.listeners.tick || []); }
		else { this.tail = setTimeout(()=>{ if(this.alive){ this.tickAt = performance.now(); this.emit('tick'); } }, 170); }
	}

	paint(){
		if(!this.now || this.cam.w < 2){ return; }
		const t0 = performance.now(), { ctx, brush } = this, L = this.set.layers;
		this.cam.base = this.baseOf(this.set.up); this.cam.refresh();
		ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		ctx.globalAlpha = 1;
		brush.begin({ ctx, cam: this.view, pal: this.pal, now: this.now, set: this.set, layers: L, field: this.field, chosen: this.pick, focus: this.focus, blocked: this.blocked });
		if(this.centreKey === 'geo'){
			if(L.trail || L.analemma){ this.wantYear(); }
			if(L.milky && this.field){ this.field.wantMilky(()=>this.invalidate()); }
			if(L.dso && this.field && !this.catalog.dso.length){ this.catalog.loadDeep().then(()=>this.invalidate(), ()=>{}); }
			paintSky(brush, this);
		}
		else {
			backdrop(brush);
			if(this.around){ drawCentre(brush, this.around, this.set.spread); }
			brush.board.flush(ctx, this.pal);
		}
		if(this.ghost){
			const g = this.ghost, t = clamp((performance.now() - g.t0) / g.ms, 0, 1);
			if(t < 1){ ctx.globalAlpha = 1 - smooth(t); ctx.drawImage(g.canvas, 0, 0, this.cam.w, this.cam.h); ctx.globalAlpha = 1; } else { this.ghost = null; }
		}
		this.paintMs = performance.now() - t0;
		if(!this.firstMs){ this.firstMs = performance.now() - this.started; if(typeof window !== 'undefined'){ window.__horosaSkyBall = this; } }
	}

	// 旧画面留一份,盖在新画面上化开
	fade(ms){
		if(calm() || !this.now || this.cam.w < 2 || typeof document === 'undefined'){ return; }
		const c = document.createElement('canvas');
		c.width = this.canvas.width; c.height = this.canvas.height;
		c.getContext('2d').drawImage(this.canvas, 0, 0);
		this.ghost = { canvas: c, t0: performance.now(), ms };
	}

	/** 界面上的字与按钮占着的地方:画布上的字让开 */
	setBlocked(rects){ this.blocked = rects; this.invalidate(); }

	// ---------- 镜头 ----------
	baseOf(up){
		const n = this.now;
		if(up === 'pole'){ const pole = apply(n.eqToHor, [0, 0, 1]); return uprightBase(pole, Math.abs(pole[2]) > 0.999 ? [1, 0, 0] : [0, 0, 1]); }
		if(up === 'ecliptic'){ return uprightBase(apply(n.eclToHor, [0, 0, 1]), apply(n.eclToHor, [1, 0, 0])); }
		return IDENTITY;
	}

	// 开场从哪面看:正南(南半球正北)左右各半侧里,挑看得见的星最多、上升点也在近侧的那一面;抬头看先朝天上诸星居中的方位
	home(){
		const n = this.now, south = this.sky.lat >= 0 ? 0 : 180, cp = Math.cos(PITCH * D2R), sp = Math.sin(PITCH * D2R), asc = apply(n.eclToHor, fromSpherical(n.axes.Asc + n.shift, 0));
		let best = south, top = -1;
		[-24, 24, -36, 36, -48, 48].forEach((d)=>{
			const y = (south + d) * D2R, c = [cp * Math.sin(y), -cp * Math.cos(y), sp], on = (v)=>(v[0] * c[0] + v[1] * c[1] + v[2] * c[2] > 0.12 ? 1 : 0);
			const score = on(asc) * 2.5 - Math.abs(d) * 0.002 + MAIN.reduce((k, id)=>k + (n.byId[id] ? on(n.byId[id].hor) : 0), 0);
			if(score > top){ top = score; best = south + d; }
		});
		let x = 0, y = 0;
		MAIN.forEach((id)=>{ const v = n.byId[id] && n.byId[id].hor; if(v && v[2] > 0){ x += v[0]; y += v[1]; } });
		return { yaw: norm360(best), pitch: PITCH, az: Math.hypot(x, y) > 0.4 ? norm360(Math.atan2(x, y) / D2R) : norm360(180 - south), alt: 32, zoom: 1 };
	}

	// home() 说的是地平方向;竖轴不是天顶时换到当前的架子里再用
	homeView(){
		const h = this.home();
		if(!this.set.up || this.set.up === 'zenith'){ return h; }
		this.cam.base = this.baseOf(this.set.up);   // 开场时还没画过第一帧,镜头用的坐标架得先定下来
		const y = h.yaw * D2R, p = h.pitch * D2R;
		return { ...h, ...this.cam.aimGlobe([Math.cos(p) * Math.sin(y), -Math.cos(p) * Math.cos(y), Math.sin(p)]) };
	}

	fly(to, ms = 620){
		const cam = this.view;
		this.zoomGoal = null; this.spinV = null;
		if(calm()){ Object.assign(cam, to); cam.refresh(); this.anim = null; this.changed(); return; }
		const from = { yaw: cam.yaw, pitch: cam.pitch, az: cam.az, alt: cam.alt, zoom: cam.zoom };
		this.anim = { cam, from, to: { ...from, ...to }, t0: 0, ms };
		this.changed();
	}

	// 换竖轴:镜头姿态整体转过去,不跳
	turnUpright(){
		const cam = this.cam;
		if(!this.now || cam.kind !== GLOBE || calm()){ this.changed(); return; }
		this.anim = { cam, pose: cam.m.slice(), from: null, to: { zoom: cam.zoom }, t0: 0, ms: 620 };
		this.changed();
	}

	changeKind(kind){
		if(this.cam.kind === kind){ return; }
		this.fade(420);
		this.cam.kind = kind; this.cam.zoom = 1; this.cam.pose = null; this.anim = null; this.zoomGoal = null; this.spinV = null;
		this.cam.refresh();
		this.emit('view');
	}

	moveCamera(now, dt){
		let busy = false;
		const a = this.anim;
		if(a){
			const t = clamp((now - (a.t0 || (a.t0 = now))) / a.ms, 0, 1), s = smooth(t);
			if(a.pose){
				a.cam.base = this.baseOf(this.set.up); a.cam.pose = null; a.cam.refresh();
				if(t < 1){ a.cam.pose = slerpMatrix(a.pose, a.cam.m, s); }
			}
			else {
				['yaw', 'az'].forEach((k)=>{ a.cam[k] = norm360(a.from[k] + wrap180(a.to[k] - a.from[k]) * s); });
				['pitch', 'alt'].forEach((k)=>{ a.cam[k] = a.from[k] + (a.to[k] - a.from[k]) * s; });
				a.cam.zoom = Math.exp(Math.log(a.from.zoom) + (Math.log(a.to.zoom) - Math.log(a.from.zoom)) * s);
			}
			a.cam.refresh();
			if(t >= 1){ this.anim = null; this.emit('view'); }
			busy = true;
		}
		if(this.zoomGoal){
			const g = this.zoomGoal, z = this.view.zoom, k = 1 - Math.exp(-(dt || 0.016) * 14), next = Math.exp(Math.log(z) + (Math.log(g.zoom) - Math.log(z)) * k), done = Math.abs(Math.log(next / g.zoom)) < 0.004;
			this.zoomAt(done ? g.zoom : next, g.at);
			if(done){ this.zoomGoal = null; this.emit('view'); }
			busy = true;
		}
		if(this.spinV){
			const f = Math.exp(-(dt || 0.016) * 4.4), s = this.spinV;
			this.view.drag(s.x * (dt || 0.016), s.y * (dt || 0.016));
			s.x *= f; s.y *= f;
			if(Math.hypot(s.x, s.y) < 6){ this.spinV = null; }
			busy = true;
		}
		if(this.set.spin && !this.dragging && this.view.kind === GLOBE && !a){ this.view.yaw = norm360(this.view.yaw + (dt || 0) * 9); this.view.refresh(); busy = true; }
		return busy;
	}

	// 放大时让指针底下那一点留在原处
	zoomAt(zoom, at){
		const cam = this.view, keep = at && zoom > cam.zoom ? cam.unproject(at[0], at[1]) : null;
		cam.pose = null; cam.zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX); cam.refresh();
		if(!keep || (cam.kind === GLOBE && Math.hypot(at[0] - cam.cx, at[1] - cam.cy) > cam.R * 0.9)){ return; }
		for(let i = 0; i < 2; i += 1){ const p = cam.project(keep); cam.drag(clamp(at[0] - p[0], -160, 160), clamp(at[1] - p[1], -160, 160)); }
	}

	halt(){ if(this.anim && this.anim.pose){ this.anim.cam.pose = null; } this.anim = null; this.spinV = null; this.zoomGoal = null; }

	dragBy(dx, dy){ this.view.drag(dx, dy); this.changed(); }

	glide(x, y){ this.spinV = { x, y }; this.changed(); }

	zoomTo(z, at){ this.halt(); this.zoomAt(z, at); this.changed(); }

	zoomBy(k, at){
		const base = this.zoomGoal ? this.zoomGoal.zoom : this.view.zoom;
		this.anim = null;
		this.zoomGoal = { zoom: clamp(base * k, ZOOM_MIN, ZOOM_MAX), at };
		if(calm()){ this.zoomAt(this.zoomGoal.zoom, at); this.zoomGoal = null; }
		this.changed();
	}

	/** 「+」:头一次放大对准选中的那颗,免得放到一片空处 */
	zoomIn(){
		const v = this.centreKey === 'geo' && this.view.zoom < 1.01 && !this.zoomGoal ? this.where(this.pick) : null;
		if(v && (this.cam.kind === GLOBE || v[2] > 0.04)){ this.fly({ ...this.cam.aim(v), zoom: 1.6 }); return; }
		this.zoomBy(1.4);
	}

	reset(){ if(this.centreKey === 'geo'){ this.fly(this.homeView()); } else { this.fly({ yaw: 200, pitch: 52, zoom: 1 }); } }

	/** 俯角 / 抬头的高低 */
	tilt(deg){ this.halt(); const cam = this.view; cam.pose = null; if(cam.kind === GLOBE){ cam.pitch = clamp(deg, -90, 90); } else { cam.alt = clamp(deg, 0, 90); } cam.refresh(); this.changed(); }

	/** 镜头停在经度几度:照竖轴说 —— 头顶朝上 = 方位,天极朝上 = 赤经,黄极朝上 = 黄经;抬头看 = 面朝的方位 */
	get longitude(){
		const cam = this.view, n = this.now;
		if(cam.kind !== GLOBE){ return norm360(cam.az); }
		if(this.centreKey !== 'geo' || !n || this.set.up === 'zenith'){ return norm360(180 - cam.yaw); }
		return norm360(cam.yaw - 90 + (this.set.up === 'pole' ? n.lst : -n.shift));
	}
	turn(deg){
		this.halt();
		const cam = this.view, n = this.now;
		cam.pose = null;
		if(cam.kind !== GLOBE){ cam.az = norm360(deg); }
		else if(this.centreKey !== 'geo' || !n || this.set.up === 'zenith'){ cam.yaw = norm360(180 - deg); }
		else { cam.yaw = norm360(deg + 90 - (this.set.up === 'pole' ? n.lst : -n.shift)); }
		cam.refresh(); this.changed();
	}

	/** 抬头看时左右看得到多少度 */
	widen(deg){ this.halt(); this.view.fov = deg; this.changed(); }

	/** 取色器上显示的现用色(没有自选时 = 当前底色那一套里的) */
	colorNow(key){ const p = this.pal; return { back: p.ball, line: p.gold, text: p.text, glow: p.sun, star: p.star }[key] || p.text; }

	nudge(dx, dy){ this.halt(); this.view.drag(dx, dy); this.changed(); }

	changed(){ this.invalidate(); clearTimeout(this.viewTail); this.viewTail = setTimeout(()=>{ if(this.alive){ this.emit('view'); } }, 90); }

	// 固定几个看法。返回要不要换竖轴,由页面存进设置后调 flyPreset
	static presets(){
		return [
			{ key: 'tilt', label: '斜看', up: 'zenith' }, { key: 'flat', label: '平面盘', up: 'ecliptic' }, { key: 'side', label: '侧看', up: 'ecliptic' },
			{ key: 'asc', label: '上升点', up: 'zenith' }, { key: 'horizon', label: '出生地地平', up: 'zenith' }, { key: 'pole', label: '北天极', up: 'pole' },
			{ key: 'ecliptic', label: '黄道极', up: 'ecliptic' }, { key: 'vernal', label: '春分点', up: 'zenith' },
		];
	}

	flyPreset(key){
		if(!this.now){ return; }
		const n = this.now, ecl = (lon)=>apply(n.eclToHor, fromSpherical(lon, 0)), home = this.home(), at = (v)=>{ const a = this.cam.aim(v); return { yaw: a.yaw, pitch: clamp(a.pitch, -60, 60) }; };
		const old = this.cam.m.slice();
		this.cam.base = this.baseOf(this.set.up); this.cam.pose = null;
		const to = {
			tilt: ()=>({ yaw: home.yaw, pitch: 34 }), flat: ()=>({ yaw: norm360(n.axes.Asc + n.shift + 180), pitch: 89.9 }), side: ()=>({ yaw: norm360(n.axes.Asc + n.shift + 180), pitch: 4 }),
			asc: ()=>at(ecl(n.axes.Asc + n.shift)), horizon: ()=>({ yaw: at(ecl(n.axes.Asc + n.shift)).yaw, pitch: 15 }), pole: ()=>({ yaw: 0, pitch: 89.9 }), ecliptic: ()=>({ yaw: norm360(90 + n.shift), pitch: 89.9 }), vernal: ()=>at(ecl(0)),
		}[key];
		if(!to){ return; }
		// 竖轴可能同时换了:从当前姿态整体转到目标姿态
		Object.assign(this.cam, to(), { zoom: 1 });
		if(calm()){ this.cam.refresh(); this.changed(); return; }
		this.zoomGoal = null; this.spinV = null;
		this.anim = { cam: this.cam, pose: old, from: null, to: {}, t0: 0, ms: 760 };
		this.cam.pose = old;
		this.changed();
	}

	face(az){
		const tilted = this.set.up && this.set.up !== 'zenith', a = (az || 0) * D2R, p = 20 * D2R;
		if(az === null){ this.fly(this.cam.kind !== GLOBE ? { alt: 90 } : (tilted ? this.cam.aimGlobe([0, 0, 1]) : { pitch: 88 })); return; }
		this.fly({ ...(tilted ? this.cam.aimGlobe([Math.cos(p) * Math.sin(a), Math.cos(p) * Math.cos(a), Math.sin(p)]) : { yaw: norm360(180 - az), pitch: 20 }), az, alt: 32 });
	}

	// ---------- 选 ----------
	where(ref){ return ref && this.now ? directionOf(ref, this.brushNow(), this.mansions) : null; }

	brushNow(){ const b = this.brush; b.now = this.now; b.field = this.field; return b; }

	nameOf(ref, mode){ return nameOfRef(ref, this.field, this.sky, mode || currentScriptMode()); }

	// 点一颗星 = 只突出它的相位;再点它一次、或点到别的东西,全部相位回来
	select(ref){
		const same = this.pick === ref;
		this.focus = kindOf(ref) === 'b' && !(same && this.focus);
		this.pick = ref;
		this.moment(true);
		this.invalidate();
		this.emit('pick');
	}

	/** 转过去看:选中它,镜头对准它。在地平线下的,换到天外看 */
	goTo(ref){
		if(this.pick !== ref){ this.select(ref); }
		const v = this.where(ref);
		if(v && v[2] < 0.02 && this.cam.kind === DOME && this.centreKey === 'geo'){ this.setSettings({ ...this.set, view: 'globe' }); }      // 在脚下的,抬头看不到
		if(v && this.centreKey === 'geo'){ const a = this.cam.aim(v); this.fly({ yaw: a.yaw, pitch: clamp(a.pitch, -80, 80), az: a.az, alt: clamp(a.alt || 0, 5, 88) }); }
	}

	click(p){
		if(!this.now){ return; }
		const ref = this.brush.under(p[0], p[1]);
		if(this.measure){ this.measureAt(ref, p); return; }
		if(ref){ this.select(ref); return; }
		if(this.centreKey !== 'geo'){ return; }
		const v = this.cam.unproject(p[0], p[1]);
		if(v && (this.cam.kind === GLOBE || v[2] > 0)){ this.select(skyPoint(this.now, v)); }
	}

	hoverAt(p){
		if(!this.now || this.anim){ return null; }
		const ref = p ? this.brush.under(p[0], p[1]) : null;
		if((this.hover || null) !== (ref || null)){
			this.hover = ref;
			this.invalidate();
		}
		return ref;
	}

	hoverText(){
		const ref = this.hover;
		if(!ref || kindOf(ref) === 'r' || (kindOf(ref) === 'b' && ref === this.pick)){ return null; }
		const mode = currentScriptMode(), text = this.nameOf(ref, mode);
		return text ? { ref, text, said: namedAlready(ref, mode), at: this.where(ref) } : null;
	}

	// ---------- 量角 ----------
	setMeasure(on){ this.measure = on ? [] : null; this.invalidate(); this.emit('view'); }

	measureAt(ref, p){
		if(this.measure.length > 1){ this.measure = []; }
		let mark = ref;
		if(!ref || !this.where(ref)){ const v = this.cam.unproject(p[0], p[1]); if(!v){ return; } mark = skyPoint(this.now, v); }
		this.measure = this.measure.concat([mark]);
		this.invalidate();
		this.emit('view');
	}

	// ---------- 化成平面盘 ----------
	// 平面盘是起盘那一刻的,先回到那一刻;把此刻的镜头、星体、亮星与星官连线换成盘上的黄道坐标交出去(见 components/projection)
	projectionScene(box){
		if(!this.sky || this.centreKey !== 'geo' || this.cam.w < 2 || !this.now){ return null; }
		if(this.offset !== 0){ this.stop(); this.setOffset(0); this.paint(); }
		const n = this.now, turn = rotZ(n.shift), toEcl = (h)=>apply(turn, applyT(n.eclToHor, h)), m = this.cam.m, rows = [0, 3, 6].map((i)=>toEcl(m.slice(i, i + 3))), globe = this.cam.kind === GLOBE;
		const d = this.catalog.tiers[0], stars = [], lines = [], fromSky = (v)=>toEcl(apply(n.j2000ToHor, v));
		if(d && this.set.layers.stars){ for(let i = 0; i < d.count; i += 1){ if(d.mag[i] < 4.6){ stars.push([fromSky([d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]]), d.mag[i]]); } } }
		if(this.field && this.set.layers.mansionLines){ this.field.asterisms.forEach((a)=>{ if(a.main || a.dipper){ a.lines.forEach(([i, j])=>{ if(a.dirs[i] && a.dirs[j]){ lines.push([fromSky(a.dirs[i]), fromSky(a.dirs[j])]); } }); } }); }
		const [x, y] = stageCentre(this.canvas, box, this.cam.w, this.cam.h);
		return {
			cam: { frame: [rows[0], rows[1], globe ? rows[2].map((q)=>-q) : rows[2]], k: globe ? 0 : 1, scale: this.cam.R, x, y }, indoors: true, stars, lines, asc: n.axes.Asc, mc: n.axes.MC, zenith: toEcl([0, 0, 1]), east: toEcl([1, 0, 0]),
			bodies: n.bodies.filter((o)=>!this.disp.size || this.disp.has(o.id)).map((o)=>({ id: o.id, lon: o.lon, lat: o.lat })),
		};
	}
}
