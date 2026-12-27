// 地球仪 · 引擎:手势、惯性、飞行、按需重画、与平面图互相变形、上下文丢失恢复、截图。拖动时每帧只换镜头,停下来就不再画。
import { clamp, wrap180 } from '../../planetarium/sky/vec';
import { ease } from '../../projection/camera';
import { pointerLocalRatio, pointerToLocal } from '../../../utils/zoomDomain';
import { angleOf, angleToPath, latLonOf, slerp, unitOf } from '../../../utils/acgGeometry';
import { buildTreasureField, treasureScoreAt, treasureTint } from '../../../utils/acgTreasureScore';
import world from '../world.geo.json';
import { EarthView, MAX_ZOOM, MIN_ZOOM } from './EarthView';
import { GlobeRenderer } from './GlobeRenderer';
import { GlobeLabels } from './labels';
import { LineSet } from './lineSet';
import { buildShore, shoreJob } from './shore';
import { toneTowards } from './tone';

const DOUBLE = 230, HEAT_W = 360, HEAT_H = 180, SHORE_W = 2048, SHORE_H = 1024;
const D2R = Math.PI / 180;
// 地球 ⇄ 平面:走一整程多少秒;起步与收尾各占几成;淡入、淡出多少秒
const TRAVEL = 0.86, RAMP = 0.3, FADE_IN = 0.09, FADE_OUT = 0.14;
const CRUISE = 1 / (TRAVEL * (1 - RAMP)), PUSH = CRUISE / (TRAVEL * RAMP);      // 匀速那一段每秒走多少、起步时每秒快多少

// 从 p 往 goal 走 dt 秒:先加速、再匀速、快到时减速停住。半路换方向 = 先刹住再往回,位置与速度都不跳。返回 [位置, 速度]
export function glide(p, v, goal, dt){
	const dir = goal > p ? 1 : -1;
	let at = p, speed = v * dir;
	for(let left = dt; left > 1e-9; left -= 0.0005){
		const h = Math.min(0.0005, left), far = (goal - at) * dir;
		if(far <= 0 || (far < 5e-4 && speed >= 0 && speed < 0.1)){ return [goal, 0]; }
		speed += h * (speed < 0 ? PUSH * 3 : (speed * speed / (2 * PUSH) >= far ? -PUSH : PUSH));
		if(speed > CRUISE){ speed = CRUISE; }
		at += speed * dir * h;
	}
	return [at, speed * dir];
}
export const calm = ()=>{ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };

export class GlobeEngine{
	// stage:整块(淡入淡出它);canvas:显卡画布;labels:叠在上面写字、收手势的画布
	// gentle:先不编译、不算底图,由 steps() 交出一串小步,页面空闲时一步步做完(ready)才能画
	constructor({ stage, canvas, labels, on, from, gentle }){
		Object.assign(this, { stage, canvas, layer: labels, on: on || {} });
		this.view = new EarthView();
		if(from){ this.view.look(from.lon, from.lat, from.zoom); }
		this.renderer = new GlobeRenderer(canvas, gentle);                       // 不支持就在这里抛错,由组件退回平面图
		this.ctx = labels.getContext('2d');
		this.text = new GlobeLabels(this.ctx);
		this.alive = true; this.awake = true; this.dead = false; this.raf = 0; this.frames = 0;
		this.phase = 1; this.goal = 1; this.opacity = 1; this.speed = 0; this.hold = 0; this.inset = 0; this.ready = !gentle;
		this.frame = this.frame.bind(this);
		this.lost = (e)=>{ e.preventDefault(); this.dead = true; if(this.raf){ cancelAnimationFrame(this.raf); this.raf = 0; } };
		this.found = ()=>{ this.dead = false; this.renderer.setup(); this.loadGround(); this.ready = true; this.uploaded = {}; this.upload(); this.invalidate(); };
		canvas.addEventListener('webglcontextlost', this.lost);
		canvas.addEventListener('webglcontextrestored', this.found);
		this.uploaded = {};
		if(!gentle){ this.loadGround(); }
		this.bindPointer();
	}

	loadGround(){ this.renderer.setShore(buildShore(world.features, SHORE_W, SHORE_H), SHORE_W, SHORE_H); }

	// 准备工作拆成的小步(返回 true = 这一步还有剩的,再叫一次):编译、算海陆底图、一条条传上显卡
	steps(){
		if(this.ready){ return []; }
		const r = this.renderer, job = shoreJob(world.features, SHORE_W, SHORE_H);
		return r.steps().concat(job.steps, ()=>{ this.sending = r.shoreSteps(job.out, SHORE_W, SHORE_H); }, ()=>{ this.sending.shift()(); return this.sending.length > 0; }, ()=>{ this.sending = null; this.ready = true; this.upload(); });
	}

	// 用一张很小的画布把几种画法各走一遍:显卡头一回画才真正备好管线,别留到动画的第一帧
	prime(){
		if(!this.ready || !this.scene || this.dead || this.dpr){ return; }
		const v = this.view, { width, height } = v, was = [v.lon, v.lat, v.zoom];
		v.resize(64, 48); this.renderer.resize(64, 48, 1);
		[0.5, 0.95, 1].forEach((t)=>{ v.flat = t < 1 ? { t, mercator: false, scale: 20, x: 32, y: 24 } : null; this.renderer.draw(v, this.look()); });
		v.flat = null; v.resize(width, height); v.look(...was);
		this.shrink();
	}

	// 不看它的时候:两张大画布缩到最小,显存还掉大半;编译好的、传好的留着,再打开不用从头来
	shrink(){ this.setAwake(false); this.dpr = 0; this.inked = null; [this.canvas, this.layer].forEach((c)=>{ c.width = 1; c.height = 1; }); }

	// ---------- 换数据 ----------
	// s = { items(线表), bodies(星 → 序号), dash, minor(次要的星), zones, zoneWidth(英里), heat{ key, data, visible, dark }, tone, theme, sun, night, step,
	//       colors, picked, zeniths, birth, marker, cities, showLabels, rank, blocked, inset }
	setScene(s){
		const old = this.scene;
		this.scene = s;
		if(!old || old.items !== s.items){ this.set = new LineSet(s.items, s.bodies, s.dash, s.minor); this.hover = null; }
		if(s.inset !== this.inset){ this.inset = s.inset; if(!this.view.width || calm() || !this.awake){ this.view.inset = s.inset; this.view.refresh(); } }
		if(!this.dead && this.ready){ this.upload(); }
		this.invalidate();
	}

	upload(){
		const s = this.scene, done = this.uploaded;
		if(!s){ return; }
		if(done.items !== s.items){ done.items = s.items; this.renderer.setLines(this.set); }
		const zk = s.zones ? `${s.zoneWidth}|${s.zones.map((z)=>`${z.id}${z.color}`).join()}` : '';
		if(done.zones !== zk || (zk && done.zoneItems !== s.items)){ done.zones = zk; done.zoneItems = s.items; this.renderer.setZones(s.zones, s.zoneWidth * 1.609344 / 6371.0088, s.zoneInk); }
		const hk = s.heat ? s.heat.key : '';
		if(done.heat !== hk || (hk && (done.heatData !== s.heat.data || done.heatLines !== s.heat.lines))){ done.heat = hk; done.heatData = s.heat && s.heat.data; done.heatLines = s.heat && s.heat.lines; this.renderer.setHeat(s.heat ? heatPixels(s.heat) : null, HEAT_W, HEAT_H); }
	}

	// ---------- 画 ----------
	invalidate(){ if(!this.alive || !this.awake || this.dead || !this.ready || this.raf){ return; } this.raf = requestAnimationFrame(this.frame); }

	setAwake(on){ if(on === this.awake){ return; } this.awake = on; this.last = 0; if(on){ this.resize(); this.invalidate(); } else if(this.raf){ cancelAnimationFrame(this.raf); this.raf = 0; } }

	resize(){
		const w = this.layer.clientWidth, h = this.layer.clientHeight;
		if(!w || !h){ return false; }
		// 界面放大(整页缩放)时画布跟着多画几倍,不然字和线会糊;最多两倍半
		const dpr = Math.min(2.5, Math.max(1, Math.round((window.devicePixelRatio || 1) / pointerLocalRatio(this.layer).kx * 100) / 100));
		if(this.view.width === w && this.view.height === h && this.dpr === dpr){ return true; }
		this.dpr = dpr;
		this.view.resize(w, h);
		this.renderer.resize(w, h, dpr);
		this.layer.width = Math.round(w * dpr); this.layer.height = Math.round(h * dpr); this.inked = null;
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		this.paint();                                                            // 画布改了尺寸就被清空,同一拍里补上,不闪
		return true;
	}

	frame(now){
		this.raf = 0;
		if(!this.alive || !this.awake || this.dead || !this.scene){ return; }
		if(this.view.width < 2 && !this.resize()){ return; }
		const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
		this.last = now;
		const busy = this.step(now, dt);
		this.paint();
		if(busy){ this.invalidate(); } else { this.last = 0; }
	}

	// 这一帧该往前走多少;还没停下 → true
	step(now, dt){
		let busy = this.morph(dt);
		const v = this.view;
		if(Math.abs(v.inset - this.inset) > 0.5){ v.inset += (this.inset - v.inset) * Math.min(1, dt * 9); if(Math.abs(v.inset - this.inset) <= 0.5){ v.inset = this.inset; } v.refresh(); busy = true; }
		if(v.flat){ return busy; }
		if(this.anim){
			const a = this.anim, p = a.ms ? clamp((now - a.at) / a.ms, 0, 1) : 1, k = ease(p), at = latLonOf(slerp(a.from, a.to, k)), arch = 1 - a.arch * Math.sin(Math.PI * k);
			v.look(at.lon, at.lat, Math.exp(Math.log(a.zoom0) + (Math.log(a.zoom1) - Math.log(a.zoom0)) * k) * arch);
			if(p >= 1){ this.anim = null; } else { busy = true; }
		} else if(this.spin){
			const s = this.spin, k = Math.exp(-dt * 3.4);
			v.look(v.lon + s.lon * dt, v.lat + s.lat * dt);
			s.lon *= k; s.lat *= k;
			if(Math.hypot(s.lon, s.lat) * v.radius * D2R < 6 || Math.abs(v.lat) >= 85){ this.spin = null; } else { busy = true; }
		}
		if(this.zoom){
			const z = this.zoom, k = Math.min(1, dt * 14), next = v.zoom * Math.exp(Math.log(z.to / v.zoom) * k);
			if(Math.abs(Math.log(z.to / next)) < 0.002){ v.zoomTo(z.to, z.x, z.y); this.zoom = null; } else { v.zoomTo(next, z.x, z.y); busy = true; }
		}
		return busy;
	}

	// 地球 ⇄ 平面:phase 1 = 球,0 = 平面。中途再点一次从当前位置折返。
	// 摊平:走到 0 → 叫页面把平面图露出来(onFlat),图停住一两拍等它画好 → 淡掉。慢了的那一拍少走一点,宁可晚几毫秒也不跳
	morph(dt){
		const up = !!this.goal, end = up ? 1 : 0, sec = Math.min(dt, 0.024);
		if(this.phase === end && this.opacity === end){ return false; }
		if(calm()){ this.phase = end; this.opacity = end; this.speed = 0; if(!up && this.on.onFlat){ this.on.onFlat(); } }
		else if(up || this.phase > 0){
			if(this.opacity < 1){ this.opacity = Math.min(1, this.opacity + sec / FADE_IN); }
			if(this.phase !== end){
				[this.phase, this.speed] = glide(this.phase, this.speed, end, sec);
				if(!up && this.phase === 0){ this.hold = 2; this.landing = true; }
			}
		}
		else if(this.landing){ this.landing = false; if(this.on.onFlat){ this.on.onFlat(); } }
		else if(this.hold > 0){ this.hold -= 1; }
		else { this.opacity = Math.max(0, this.opacity - sec / FADE_OUT); }
		if(up && this.phase === 1){ this.landed = true; }
		this.pose();
		if(this.phase === end && this.opacity === end){ if(this.on.onSettle){ this.on.onSettle(up); } return false; }
		return true;
	}

	pose(){
		const v = this.view, g = this.ground, f = this.flatAt;
		this.stage.style.opacity = this.opacity === 1 ? '' : `${this.opacity}`;
		this.layer.style.opacity = this.phase === 1 ? '' : '0';                    // 字不跟着变形:摊开时淡掉,到位后淡入(过渡写在样式里)
		if(this.phase === 1 || !f || !g){ v.flat = null; if(g){ v.look(g.lon, g.lat, g.zoom); if(this.goal){ this.ground = null; } } return; }      // 正要摊平时(还在 1 上)记着的朝向不能丢,丢了就摊不开
		const t = this.phase, k = 1 - t;                                         // 位置、大小、朝向按 t 走;弯得快一点:背面的缝和上下两口早些合上,最后一段只剩转正
		v.look(g.lon * t, g.lat * t, g.zoom);
		v.flat = { t: 1 - k ** 1.6, mercator: f.mercator, scale: Math.exp(Math.log(v.radius) * t + Math.log(f.scale) * k), x: v.cx * t + f.x * k, y: v.cy * t + f.y * k };
	}

	// to:true 卷成球,false 摊成平面;at = 平面图此刻的比例与原点;instant = 不过渡
	turnInto(globe, at, instant){
		this.stop();
		this.hover = null; this.renderer.setHover(null);
		this.goal = globe ? 1 : 0;
		if(at){ this.flatAt = at; }
		if(instant || !this.flatAt || !this.awake){ this.phase = this.goal; this.opacity = this.goal; this.speed = 0; this.pose(); if(!globe && this.on.onFlat){ this.on.onFlat(); } if(this.on.onSettle){ this.on.onSettle(!!globe); } this.invalidate(); return; }
		if(!this.ground){ this.ground = { lon: this.view.lon, lat: this.view.lat, zoom: this.view.zoom }; }
		this.pose();
		this.paint();
		this.invalidate();
	}

	look(){
		const s = this.scene, v = this.view, t = v.flat ? v.flat.t : 1;
		return { tone: toneTowards(s.tone, s.theme, 1 - t), night: s.night * t, sun: s.sun, pick: s.picked && s.bodies.has(s.picked) ? s.bodies.get(s.picked) : -1, step: v.zoom >= 4.5 && !v.flat ? 5 : (v.zoom >= 2.2 && !v.flat ? 10 : 15) };
	}

	paint(){
		const s = this.scene, v = this.view;
		if(!s || !this.alive || this.dead || !this.ready || v.width < 2){ return; }
		this.renderer.draw(v, this.look());
		// 变形途中不动写字的那张画布:每帧清一遍几百万像素,只为画一张空的。卷回原来的地方时上面的字还是对的,也不重写(写一遍要十来毫秒,正赶上收尾)
		if(!v.flat){
			const now = [s, this.text.stamp, v.lon, v.lat, v.zoom, v.cx, v.cy, v.width, v.height, this.dpr];
			if(!this.landed || !this.inked || now.some((x, i)=>x !== this.inked[i])){ this.text.draw(v, { ...s, set: this.set, tone: s.tone.label }); this.inked = now; }
			this.landed = false;
		}
		this.frames += 1;
	}

	// 换外观、导出网页时要求当场画完
	paintNow(){ if(this.alive && this.awake && !this.dead){ this.paint(); } }

	// 当前画面合成一张图;显卡画布不留底,必须画完立刻取
	captureFrame(){
		if(!this.alive || !this.awake || this.dead || !this.ready || !this.scene || this.view.width < 2 || !this.goal){ return null; }
		this.paint();
		const c = document.createElement('canvas');
		c.width = this.canvas.width; c.height = this.canvas.height;
		const x = c.getContext('2d');
		if(!x){ return null; }
		x.fillStyle = getComputedStyle(this.stage).backgroundColor || '#000';
		x.fillRect(0, 0, c.width, c.height);
		x.drawImage(this.canvas, 0, 0);
		if(!this.view.flat){ x.drawImage(this.layer, 0, 0, c.width, c.height); }
		return { dataUrl: c.toDataURL('image/png'), width: c.width, height: c.height };
	}

	// ---------- 视野 ----------
	stop(){ this.anim = null; this.spin = null; this.zoom = null; clearTimeout(this.tap); }

	flyTo(lat, lon, zoom){
		this.stop();
		if(this.view.flat){ if(this.ground){ this.ground = { lon, lat, zoom: zoom || this.ground.zoom }; } return; }
		const v = this.view, from = unitOf(v.lat, v.lon), to = unitOf(clamp(lat, -85, 85), lon), far = angleOf(from, to), z1 = clamp(zoom || v.zoom, MIN_ZOOM, MAX_ZOOM);
		const ms = calm() || !this.awake ? 0 : clamp(650 + far * 900, 650, 2600);
		this.anim = { from, to, zoom0: v.zoom, zoom1: z1, at: performance.now(), ms, arch: Math.min(0.42, far * 0.16 * Math.min(v.zoom, z1)) };
		this.invalidate();
	}

	zoomBy(k, x, y){
		if(this.view.flat){ return; }
		this.anim = null; this.spin = null;
		const to = clamp((this.zoom ? this.zoom.to : this.view.zoom) * k, MIN_ZOOM, MAX_ZOOM);
		if(calm()){ this.view.zoomTo(to, x, y); } else { this.zoom = { to, x, y }; }
		this.invalidate();
	}

	turn(lon, lat){ if(this.view.flat){ return; } this.stop(); this.view.look(this.view.lon + lon, this.view.lat + lat); this.invalidate(); }
	whole(){ this.flyTo(this.view.lat, this.view.lon, 1); }
	upright(){ this.flyTo(0, this.view.lon); }
	where(){ const g = this.ground; return g ? { ...g } : { lon: this.view.lon, lat: this.view.lat, zoom: this.view.zoom }; }

	// ---------- 点中了什么 ----------
	pick(x, y, reach = 5){
		const v = this.view, s = this.scene, u = v.fromScreen(x, y);
		if(!s || v.flat){ return null; }
		let best = null, near = reach + 5;
		s.zeniths.forEach((z)=>{ const p = v.toScreen(unitOf(z.lat, z.lon)), d = Math.hypot(p[0] - x, p[1] - y); if(p[2] > 0.02 && d < near){ near = d; best = { zenith: z, body: z.body }; } });
		if(best || !u){ return best; }
		near = reach;
		const toward = Math.max(0.3, v.toScreen(u)[2]);
		this.set.points.forEach((it)=>{ if(it.mark === 'zenith'){ return; } const d = angleOf(u, unitOf(it.at.lat, it.at.lon)) * v.radius; if(d < near){ near = d; best = { item: it, body: it.body }; } });
		this.set.lines.forEach((l)=>{
			// 先看最近的取点,明显够不着的不细算
			const d = l.dirs; let top = -2;
			for(let i = 0; i < d.length; i += 3){ const k = d[i] * u[0] + d[i + 1] * u[1] + d[i + 2] * u[2]; if(k > top){ top = k; } }
			if(top < Math.cos(Math.min(1.5, reach / v.radius + 0.026))){ return; }
			const px = angleToPath(u, Array.from({ length: d.length / 3 }, (_, i)=>[d[i * 3], d[i * 3 + 1], d[i * 3 + 2]])) * v.radius * toward;
			const own = px - (l.item.body && l.item.shape ? 1.5 : 0);                // 挤在一起时先给四角线
			if(px < reach && own < near){ near = own; best = { line: l, item: l.item, body: l.item.shape ? l.item.body : null }; }
		});
		return best;
	}

	setHover(hit, u){
		const key = hit ? (hit.zenith ? `z:${hit.zenith.body}` : hit.item.id) : '';
		if(key !== (this.hover || '')){
			this.hover = key;
			this.renderer.setHover(hit && hit.line ? this.set.bytes(hit.line) : null);
			this.layer.style.cursor = hit ? 'pointer' : '';
			this.invalidate();
		}
		if(this.on.onHover){ this.on.onHover(u ? { ...latLonOf(u), hit } : null); }
	}

	bindPointer(){
		const el = this.layer, at = (e)=>{ const p = pointerToLocal(e, el); return [p.x, p.y]; };
		const listen = (name, fn, opt)=>{ el.addEventListener(name, fn, opt); return ()=>el.removeEventListener(name, fn, opt); };
		const touches = new Map();
		let down = null, two = null, quiet = 0;
		const pinch = ()=>{ const [a, b] = Array.from(touches.values()); return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
		const locked = ()=>this.view.flat || !this.goal;
		this.unbind = [
			listen('pointerdown', (e)=>{
				if(e.button > 0 || locked()){ return; }
				const p = at(e);
				touches.set(e.pointerId, p);
				if(el.setPointerCapture){ try{ el.setPointerCapture(e.pointerId); }catch(err){ /* 合成事件没有真实指针 */ } }
				this.anim = null; this.spin = null; this.zoom = null;
				if(touches.size === 2){ two = pinch(); down = null; return; }
				down = { p, start: p, hold: this.view.fromScreen(p[0], p[1]), moved: false, trace: [[performance.now(), this.view.lon, this.view.lat]] };
			}),
			listen('pointermove', (e)=>{
				const p = at(e), v = this.view;
				if(touches.has(e.pointerId)){ touches.set(e.pointerId, p); }
				if(two && touches.size === 2){ const n = pinch(); v.zoomTo(v.zoom * n.d / Math.max(1, two.d), n.x, n.y); two = n; this.invalidate(); return; }
				if(!down){
					const now = performance.now();
					if(now - quiet < 40 || locked() || this.anim || this.spin){ return; }
					quiet = now;
					const u = v.fromScreen(p[0], p[1]);
					this.setHover(this.pick(p[0], p[1]), u);
					return;
				}
				if(!down.moved && Math.hypot(p[0] - down.start[0], p[1] - down.start[1]) < 4){ return; }
				if(!down.moved){ down.moved = true; el.style.cursor = 'grabbing'; this.setHover(null, null); el.style.cursor = 'grabbing'; }
				const off = Math.hypot(p[0] - v.cx, p[1] - v.cy) / v.radius;
				// 手指在球面里:那个地点一直压在手指下;到了球边或球外:按挪动的距离转,重新抓一处
				if(down.hold && off < 0.94){ v.anchor(down.hold, p[0], p[1]); }
				else { v.look(v.lon - (p[0] - down.p[0]) / v.radius / D2R / Math.max(0.35, Math.cos(v.lat * D2R)), v.lat + (p[1] - down.p[1]) / v.radius / D2R); down.hold = off < 0.94 ? v.fromScreen(p[0], p[1]) : null; }
				down.p = p;
				down.trace.push([performance.now(), v.lon, v.lat]);
				if(down.trace.length > 6){ down.trace.shift(); }
				this.invalidate();
			}),
			listen('pointerup', (e)=>{
				touches.delete(e.pointerId);
				if(two){ two = null; return; }
				const d = down;
				down = null; el.style.cursor = '';
				if(!d){ return; }
				if(!d.moved){ this.click(d.start); return; }
				// 松手有惯性;按住停了一会儿再松就不甩
				const a = d.trace[0], b = d.trace[d.trace.length - 1], t = (b[0] - a[0]) / 1000;
				if(performance.now() - b[0] > 100 || t < 0.01 || calm()){ return; }
				const lon = wrap180(b[1] - a[1]) / t, lat = (b[2] - a[2]) / t, px = Math.hypot(lon, lat) * this.view.radius * D2R;
				if(px > 90){ const k = Math.min(1, 2600 / px); this.spin = { lon: lon * k, lat: lat * k }; this.last = 0; this.invalidate(); }
			}),
			listen('pointercancel', (e)=>{ touches.delete(e.pointerId); down = null; two = null; el.style.cursor = ''; }),
			listen('pointerleave', ()=>{ if(!down){ this.setHover(null, null); } }),
			listen('dblclick', (e)=>{
				clearTimeout(this.tap);
				if(locked()){ return; }
				const p = at(e), hit = this.pick(p[0], p[1]), u = this.view.fromScreen(p[0], p[1]);
				if(hit && hit.zenith){ if(this.on.onPick){ this.on.onPick(hit.body, true); } this.flyTo(hit.zenith.lat, hit.zenith.lon, 1); return; }     // 飞到它正上方:它的升落线正好压在球的边缘
				if(u){ const q = latLonOf(u); this.flyTo(q.lat, q.lon, this.view.zoom * 1.9); }
			}),
			listen('wheel', (e)=>{
				e.preventDefault();
				if(locked()){ return; }
				const p = at(e), unitPx = e.deltaMode === 1 ? 18 : (e.deltaMode === 2 ? 300 : 1), dy = clamp(e.deltaY * unitPx, -240, 240);
				this.zoomBy(Math.exp(-dy * (e.ctrlKey ? 0.011 : 0.0021)), p[0], p[1]);
			}, { passive: false }),
			// 触控板捏合(系统浏览器内核用自己的手势事件)
			listen('gesturestart', (e)=>{ e.preventDefault(); this.stop(); this.gesture = { zoom: this.view.zoom, p: at(e) }; }, { passive: false }),
			listen('gesturechange', (e)=>{ e.preventDefault(); if(this.gesture && e.scale > 0 && !locked()){ this.view.zoomTo(this.gesture.zoom * e.scale, this.gesture.p[0], this.gesture.p[1]); this.invalidate(); } }, { passive: false }),
			listen('gestureend', (e)=>{ e.preventDefault(); this.gesture = null; }, { passive: false }),
		];
	}

	// 单击:星下点或角线 → 选中那颗星;地面 → 落点(等一下,免得双击也开落点);球外 → 取消选中
	click(p){
		const hit = this.pick(p[0], p[1]), u = this.view.fromScreen(p[0], p[1]);
		clearTimeout(this.tap);
		if(hit && hit.body){ if(this.on.onPick){ this.on.onPick(hit.body); } return; }
		if(!u){ if(this.on.onPick){ this.on.onPick(null); } return; }
		const q = latLonOf(u);
		this.tap = setTimeout(()=>{ if(this.alive && this.on.onGround){ this.on.onGround(q.lat, q.lon); } }, DOUBLE);
	}

	dispose(){
		if(!this.alive){ return; }
		this.alive = false;
		this.stop();
		if(this.raf){ cancelAnimationFrame(this.raf); this.raf = 0; }
		this.unbind.forEach((off)=>off());
		this.canvas.removeEventListener('webglcontextlost', this.lost);
		this.canvas.removeEventListener('webglcontextrestored', this.found);
		if(!this.dead){ this.renderer.dispose(); }
		this.canvas.width = 1; this.canvas.height = 1; this.layer.width = 1; this.layer.height = 1;
	}
}

// 寻宝热力贴图:每度一格,与平面图同一套评分与颜色(utils/acgTreasureScore)
function heatPixels({ data, visible, dark }){
	const field = buildTreasureField(data, visible), out = new Uint8Array(HEAT_W * HEAT_H * 4);
	for(let y = 0; y < HEAT_H; y += 1){
		const lat = 89.5 - y;
		if(Math.abs(lat) > 85){ continue; }
		for(let x = 0; x < HEAT_W; x += 1){
			const tint = treasureTint(treasureScoreAt(field, lat, x - 179.5), dark);
			if(tint){ out.set(tint, (y * HEAT_W + x) * 4); }
		}
	}
	return out;
}
