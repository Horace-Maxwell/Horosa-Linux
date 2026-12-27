// 天空化成平面盘:在页面上盖一层画布,把天球当着人的面投影成盘(或反过来),落到页面上那张盘自己的位置,再撤掉画布。
//
// 时间线 τ:0 = 天空原样,1 = 平面盘。正着放是「化成盘」,倒着放是「看那时的星空 / 立成 3D」,画法完全相同。
//   0    → 0.10  画布淡入盖严,原来的页面还在底下;盖严了才真正换页(o.go),换页与起盘的动静都看不见
//   0.10 → 0.60  镜头从天球里退出来,转到黄道北极正上方(camera.js)
//   0.40 → 0.66  地平圈收成升降轴,子午圈收成天顶天底轴,天体沿黄纬落到黄道上
//   0.66         等另一头准备好(平面盘算完画出来 / 天文馆开好)
//   0.66 → 0.90  黄道圈缩放到盘上那一圈、转到那张盘的朝向,每颗星沿弧线落到盘上自己的位置(转得多就多给点时间)
//   0.90 → 1     撤掉画布,底下就是真盘
// 它只看、只画:不碰命盘数据,不改两头的页面。点一下、按 Esc、系统要求减少动态效果 → 直接到结果。
import './projection.less';
import { ecliptic, project, between, chartFrame, greatCircle, foldToAxis, dropToEcliptic, fitRing, arc, clamp01, lerp, span } from './camera';

const COVER = 0.1, HOLD = 0.66, LAND = 0.9, RUN_MS = 2900, WAIT_MS = 9000;
const SKY_TONES = { Sun: '#ffd98a', Moon: '#efe9d8', Mercury: '#cdbb9f', Venus: '#f6e6bd', Mars: '#e58a68', Jupiter: '#e6c594', Saturn: '#dcc684', Uranus: '#a5d3d9', Neptune: '#8fb0e6', Pluto: '#c0adcf' };
const NODE_TONE = '#c9c4b6';

const rgb = (css)=>{
	const t = `${css || ''}`.trim();
	let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(t);
	if(m){ const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map((i)=>parseInt(h.substr(i, 2), 16)); }
	m = /rgba?\(([^)]+)\)/.exec(t);
	return m ? m[1].split(/[\s,/]+/).slice(0, 3).map(Number) : [200, 196, 182];
};
const mixed = (a, b, t, alpha = 1)=>{ const x = rgb(a), y = rgb(b); return `rgba(${x.map((v, i)=>Math.round(lerp(v, y[i], clamp01(t)))).join(',')},${alpha})`; };

export function motionReduced(){ return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

// 盘上的落点(readChartAnchors 的结果,浏览器坐标)→ 画布坐标;连同字体、字号、颜色、转角一起取,落下时才严丝合缝
export function anchorsOnStage(found, box, k){
	if(!found){ return null; }
	const at = (x, y)=>[(x - box.left) / k, (y - box.top) / k], out = { bodies: {}, ring: null };
	if(found.ring){ const c = at(found.ring.x, found.ring.y); out.ring = { x: c[0], y: c[1], r: found.ring.r / k }; }
	Object.keys(found.bodies).forEach((id)=>{
		const b = found.bodies[id], node = b.node, css = window.getComputedStyle(node);
		const c = at(b.x, b.y), size = parseFloat(css.fontSize) || 16, ink = !node.ownerSVGElement ? css.color : css.fill && css.fill !== 'none' && !/^rgba\(0, 0, 0, 0\)$/.test(css.fill) ? css.fill : css.stroke;
		out.bodies[id] = { x: c[0], y: c[1], text: (node.textContent || '').trim(), font: css.fontFamily, weight: css.fontWeight, size: size * b.k / k, angle: b.angle, color: node.getAttribute('stroke') && node.getAttribute('stroke') !== 'none' ? node.getAttribute('stroke') : ink };
	});
	return out;
}

export class ProjectionStage{
	/**
	 * @param {object} o
	 * @param {DOMRect} o.box 盖住哪一块(浏览器坐标)
	 * @param {object} o.sky { cam, bodies:[{ id, lon, lat }], stars:[[方向, 星等]], lines:[[方向, 方向]], asc, mc, zenith, east, indoors:底色跟页面走(3D 星盘) }
	 * @param {Function} o.go 真正换页(画布盖严时调一次;提前跳过也会补调)
	 * @param {Function} o.glyph 天体标识 → { text, font, color }
	 * @param {string[]} o.signs 十二宫在圈上的字 @param {string} o.signFont
	 * @param {boolean} [o.toSky] true = 倒着放(平面盘 → 天空)
	 * @param {Function} o.other 另一头好了没有:正放返回盘上的落点(readChartAnchors),倒放返回 { cam };没好返回 null
	 * @param {Function} [o.onDone] @param {string} [o.waitText]
	 */
	constructor(o){
		this.o = o;
		this.el = document.createElement('div');
		this.el.className = 'horosa-projection';
		this.el.setAttribute('aria-hidden', 'true');
		this.canvas = document.createElement('canvas');
		this.el.appendChild(this.canvas);
		document.body.appendChild(this.el);
		const probe = this.el.getBoundingClientRect(), k = this.el.offsetWidth ? probe.width / this.el.offsetWidth : 1;   // 界面缩放
		this.k = k; this.box = o.box;
		Object.assign(this.canvas.style, { left: `${(o.box.left - probe.left) / k}px`, top: `${(o.box.top - probe.top) / k}px`, width: `${o.box.width / k}px`, height: `${o.box.height / k}px` });
		this.w = o.box.width / k; this.h = o.box.height / k;
		const dpr = Math.min(2, (window.devicePixelRatio || 1) * k);
		this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
		this.c = this.canvas.getContext('2d');
		this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
		const css = window.getComputedStyle(document.documentElement), v = (n, d)=>css.getPropertyValue(n).trim() || d;
		this.look = { sky: '#0a0b0e', page: v('--horosa-surface-solid', '#15130f'), line: '#c9a45c', lineTo: v('--horosa-gold', '#c9a45c'), soft: '#8b8778', softTo: v('--horosa-muted', '#8b8778') };
		if(o.sky && o.sky.indoors){ Object.assign(this.look, { sky: this.look.page, line: this.look.lineTo, soft: this.look.softTo }); }   // 3D 星盘不是夜空:底色一路跟着页面
		this.t = o.toSky ? 1 : 0;
		this.anchors = o.toSky ? anchorsOnStage(o.anchors, o.box, k) : null;
		this.sky = o.sky || null;
		this.top = this.topCamera();
		this.refit();
		this.waited = 0; this.last = 0; this.over = false; this.gone = false;
		this.stop = this.stop.bind(this);
		this.key = (e)=>{ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); this.stop(); } };
		this.canvas.addEventListener('pointerdown', this.stop);
		window.addEventListener('keydown', this.key, true);
		this.step = this.step.bind(this);
		this.draw();
		this.raf = window.requestAnimationFrame(this.step);
	}

	// 俯视黄道时天球画多大:对准盘上那一圈(还不知道时取页面中间)
	topCamera(){
		const r = this.anchors && this.anchors.ring;
		return { frame: chartFrame(this.sky ? this.sky.asc : 0), k: 0, scale: r ? r.r / BAND : Math.min(this.w, this.h) * 0.36, x: r ? r.x : this.w / 2, y: r ? r.y : this.h / 2 };
	}

	// 盘的朝向与两交点的归属
	refit(){
		const a = this.anchors;
		this.fit = a && a.ring && this.sky ? fitRing(this.sky.bodies, a.bodies, a.ring, this.sky.asc) : { turn: null, swap: false };
	}

	step(now){
		if(this.over){ return; }
		const dt = this.last ? Math.min(48, now - this.last) : 16, forward = !this.o.toSky, slow = this.t > HOLD && this.t < LAND ? 1 + Math.abs(this.fit.turn || 0) / 110 : 1, next = this.t + (forward ? dt : -dt) / RUN_MS / slow;   // 页面在底下起盘会占住一两帧:不追赶,动作才不跳
		this.last = now;
		if(!this.ready && (forward ? next >= HOLD : next <= HOLD)){
			const got = this.o.other();
			if(!got){
				this.waited += dt; this.t = HOLD;
				if(this.waited > WAIT_MS){ this.stop(); return; }
			}else{
				this.ready = true;
				if(forward){ this.anchors = anchorsOnStage(got, this.box, this.k); this.refit(); } else { this.sky = { ...this.sky, ...got }; }
			}
		}
		if(this.ready || (forward ? next < HOLD : next > HOLD)){ this.t = next; }
		this.frames = (this.frames || 0) + 1;
		// 盘刚画出来的头几百毫秒里还可能挪一下(字体到了、右栏展开):落下途中隔几帧再对一次
		if(forward && this.ready && this.t < LAND && this.frames % 6 === 0){ this.anchors = anchorsOnStage(this.o.other(), this.box, this.k) || this.anchors; }
		if(forward ? this.t >= COVER : this.t <= LAND){ this.leave(); }
		if(this.t >= 1 || this.t <= 0){ this.stop(); return; }
		this.draw();
		this.raf = window.requestAnimationFrame(this.step);
	}

	leave(){ if(!this.gone){ this.gone = true; if(this.o.go){ this.o.go(); } } }

	stop(){
		if(this.over){ return; }
		this.over = true;
		this.leave();
		window.cancelAnimationFrame(this.raf);
		window.removeEventListener('keydown', this.key, true);
		this.el.remove();
		if(this.o.onDone){ this.o.onDone(); }
	}

	draw(){
		const { c, w, h, t, sky, look } = this, seg = (a, b)=>span(t, a, b);
		c.clearRect(0, 0, w, h);
		const veil = seg(0, COVER) * (1 - seg(LAND, 1)), light = seg(0.5, 0.86);
		c.globalAlpha = veil;
		c.fillStyle = mixed(look.sky, look.page, light);
		c.fillRect(0, 0, w, h);
		if(!sky){ return; }
		const land = seg(HOLD, LAND), ring = this.anchors && this.anchors.ring;
		const goal = { ...this.top }, { turn, swap } = this.fit, twin = { 'North Node': 'South Node', 'South Node': 'North Node' };
		if(turn){ goal.frame = chartFrame(sky.asc - turn * seg(HOLD, 0.87)); }
		if(ring){ goal.scale = lerp(this.top.scale, ring.r / BAND, land); goal.x = lerp(this.top.x, ring.x, land); goal.y = lerp(this.top.y, ring.y, land); }
		const cam = t >= 0.6 ? goal : between(sky.cam, goal, clamp01((t - COVER) / (0.6 - COVER))), fold = seg(0.4, HOLD), away = 1 - seg(0.52, 0.76), leave = 1 - land;
		// 星与星座连线:近侧(朝着镜头这一面)淡一些,像隔着玻璃看
		if(away > 0.01){
			c.lineWidth = 1;
			c.strokeStyle = mixed(look.soft, look.softTo, light, 0.34);
			c.globalAlpha = veil * away;
			c.beginPath();
			(sky.lines || []).forEach(([a, b])=>{ const p = project(cam, a), q = project(cam, b); if(p && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < w){ c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); } });
			c.stroke();
			(sky.stars || []).forEach(([v, mag])=>{
				const p = project(cam, v);
				if(!p || p[0] < -4 || p[1] < -4 || p[0] > w + 4 || p[1] > h + 4){ return; }
				c.globalAlpha = veil * away * (0.35 + 0.65 * clamp01(0.5 + p[2] * 0.8)) * clamp01((5.4 - mag) / 3);
				c.fillStyle = mixed(sky.indoors ? look.softTo : '#f4f1e8', look.softTo, light);
				c.beginPath(); c.arc(p[0], p[1], Math.max(0.5, 2.3 - mag * 0.36), 0, 7); c.fill();
			});
		}
		this.circle(cam, foldToAxis(greatCircle(ecliptic(sky.asc, 0), sky.zenith, 144), ecliptic(sky.asc, 0), fold), veil * leave * 0.9, light);
		this.circle(cam, foldToAxis(greatCircle(ecliptic(sky.mc, 0), sky.east, 144), ecliptic(sky.mc, 0), fold), veil * leave * 0.6, light);
		this.zodiac(cam, veil * (ring ? 1 : leave), light);
		// 行星:天上的光点 → 沿黄纬落下 → 飞到盘上自己的位置
		sky.bodies.forEach((b)=>{
			const p = project(cam, dropToEcliptic(b.lon, b.lat, fold)), foot = project(cam, ecliptic(b.lon, 0)), to = this.anchors && this.anchors.bodies[(swap && twin[b.id]) || b.id];
			if(!p){ return; }
			const own = this.o.glyph(b.id) || {}, tone = (sky.indoors && ((to && to.color) || own.color)) || SKY_TONES[b.id] || NODE_TONE;
			if(foot && fold < 0.98){ c.globalAlpha = veil * 0.5 * (1 - fold); c.strokeStyle = tone; c.lineWidth = 1; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(foot[0], foot[1]); c.stroke(); }
			const [x, y] = !to ? p : (turn !== null ? arc(p, [to.x, to.y], goal, land) : [lerp(p[0], to.x, land), lerp(p[1], to.y, land)]), alpha = to ? 1 : leave;
			const disc = b.id === 'Sun' ? 15 : b.id === 'Moon' ? 13 : 8, glow = disc * (1 - land);
			if(glow > 0.6){
				const g = c.createRadialGradient(x, y, 0, x, y, glow * 1.9);
				g.addColorStop(0, mixed(tone, tone, 0, 0.95)); g.addColorStop(0.22, mixed(tone, tone, 0, 0.62)); g.addColorStop(1, mixed(tone, tone, 0, 0));
				c.globalAlpha = veil * alpha * (1 - land); c.fillStyle = g;
				c.beginPath(); c.arc(x, y, glow * 1.9, 0, 7); c.fill();
			}
			const text = to ? to.text : own.text;
			if(!text){ return; }
			const lift = (disc * 1.3 + 10) * (1 - land), size = to ? lerp(19, to.size, land) : 19;
			this.glyph(text, x, y - lift, size, to ? to.font : own.font, to ? to.weight : 400, to ? to.angle * land : 0, to ? mixed(tone, to.color, land) : mixed(tone, look.softTo, light * 0.5), veil * alpha * seg(COVER, 0.34));
		});
		if(this.t === HOLD && this.waited > 900 && this.o.waitText){ c.globalAlpha = Math.min(1, (this.waited - 900) / 400); c.fillStyle = mixed(look.soft, look.softTo, 1); c.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(this.o.waitText, w / 2, h - 46); }
		c.globalAlpha = 1;
	}

	glyph(text, x, y, size, font, weight, angle, color, alpha){
		const c = this.c;
		if(alpha <= 0.01){ return; }
		c.save();
		c.globalAlpha = alpha; c.fillStyle = color;
		c.font = `${weight} ${size}px ${font && font.indexOf(',') < 0 && font.indexOf('"') < 0 && / /.test(font) ? `"${font}"` : font || 'serif'}`;
		c.textAlign = 'center'; c.textBaseline = 'alphabetic';
		const m = c.measureText(text), up = m.fontBoundingBoxAscent === undefined ? size * 0.35 : (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
		c.translate(x, y); c.rotate(angle); c.fillText(text, 0, up);
		c.restore();
	}

	circle(cam, pts, alpha, light){
		const c = this.c;
		if(alpha <= 0.01){ return; }
		c.globalAlpha = alpha; c.strokeStyle = mixed(this.look.soft, this.look.softTo, light); c.lineWidth = 1.1;
		this.trace(cam, pts);
	}

	// 黄道带:内圈就是黄道,外圈宽出一截放十二宫
	zodiac(cam, alpha, light){
		const c = this.c, wide = (lon, k)=>ecliptic(lon, 0).map((v)=>v * k), ink = mixed(this.look.line, this.look.lineTo, light);
		if(alpha <= 0.01){ return; }
		c.globalAlpha = alpha; c.strokeStyle = ink; c.lineWidth = 1.25;
		[1, BAND].forEach((k)=>{ const pts = []; for(let i = 0; i <= 180; i += 1){ pts.push(wide(i * 2, k)); } c.globalAlpha = alpha; this.trace(cam, pts); });
		c.beginPath();
		for(let d = 0; d < 360; d += 5){ const a = project(cam, wide(d, d % 30 ? BAND - 0.022 : 1)), b = project(cam, wide(d, BAND)); if(a && b){ c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } }
		c.globalAlpha = alpha * 0.8; c.stroke();
		(this.o.signs || []).forEach((s, i)=>{ const p = project(cam, wide(i * 30 + 15, (1 + BAND) / 2)); if(p && p[0] > -30 && p[1] > -30 && p[0] < this.w + 30 && p[1] < this.h + 30){ this.glyph(s, p[0], p[1], Math.max(10, Math.min(20, cam.scale * (BAND - 1) * 0.62)), this.o.signFont, 400, 0, ink, alpha); } });
	}

	trace(cam, pts){
		const c = this.c;
		let pen = false;
		c.beginPath();
		pts.forEach((v)=>{ const p = project(cam, v); if(!p || Math.abs(p[0]) > 6000 || Math.abs(p[1]) > 6000){ pen = false; return; } if(pen){ c.lineTo(p[0], p[1]); } else { c.moveTo(p[0], p[1]); pen = true; } });
		c.stroke();
	}
}
export const BAND = 1.15;     // 黄道带外缘是天球半径的几倍
