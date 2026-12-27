// 天文馆 · 渲染器:把某一刻的天空画到 WebGL2 画布上。只管画,不管时间、交互与文字。
import { STAR_VS, STAR_FS, LINE_VS, LINE_FS, SCREEN_VS, ATMOSPHERE_FS, SKY_FS, GROUND_FS, BODY_VS, BODY_FS, GLOW_FS, PICTURE_VS, PICTURE_FS } from './shaders';
import { compileAll, TextureStore, SEGMENT_BYTES } from './gl';
import { SKY_BASE, starTemperature, temperatureRgb, magnitudeLimitForFov } from './catalog';
import { buildFixedLines } from './lines';
import { mul, transpose, apply, dot, len, sub, scale, unit, clamp, IDENTITY, R2D, AU_KM, fromSpherical } from './vec';
import { SATURN_RING, BODY_SIZE } from './solar';
import { frameOf, starDirection } from './scene';
import { ridges, RIDGE_WIDTH, RIDGE_ROWS } from './horizon';

const UPLOAD = 24000;                                         // 一帧往显卡送多少颗星
const NIGHT = [0.036, 0.033, 0.032];
const POINT_COLOR = { Sun: [1, 0.96, 0.86], Moon: [0.96, 0.95, 0.92], Mercury: [0.9, 0.86, 0.8], Venus: [1, 0.97, 0.88], Mars: [1, 0.66, 0.44], Jupiter: [1, 0.93, 0.82], Saturn: [1, 0.9, 0.7], Uranus: [0.74, 0.93, 0.97], Neptune: [0.62, 0.76, 1], Pluto: [0.9, 0.85, 0.8], Titan: [1, 0.81, 0.45] };
const TEXTURED = { Sun: 'sun', Moon: 'moon', Mercury: 'mercury', Venus: 'venus', Mars: 'mars', Jupiter: 'jupiter', Saturn: 'saturn', Uranus: 'uranus', Neptune: 'neptune', Pluto: 'pluto', Io: 'io', Europa: 'europa', Ganymede: 'ganymede', Callisto: 'callisto', Titan: 'titan' };
export const FINE = { Sun: 4096, Moon: 4096 };                // 有高清表面图的天体与图宽
const SMOOTH = ['Saturn', 'Uranus', 'Neptune', 'Titan'];      // 表面本来就只有柔和的云雾:放大也不显糊
const LIMB = { Venus: 0.45, Jupiter: 0.4, Saturn: 0.35, Uranus: 0.5, Neptune: 0.5, Titan: 0.6 };   // 有厚大气的:边缘比中间暗
// 圆面最多画到多大(像素,半径)。表面图每一格摊到的像素有个上限,再推近只会把小图拉糊;small = 画面短边
export function discMost(id, small){
	if(FINE[id]){ return clamp(FINE[id] * 0.48, small * 0.62, 2600); }
	if(!TEXTURED[id]){ return 60; }                             // 没有表面图,画的是素面的球
	return SMOOTH.indexOf(id) >= 0 ? small * 0.62 : Math.min(small * 0.62, 340);
}

// 天光下还看得见几等星(太阳高度 → 极限星等)
const DAYLIGHT = [[-18, 9], [-15, 6.2], [-12, 5], [-9, 3.4], [-6, 1.2], [-4, -0.6], [0, -3.6], [6, -5]];
export function daylightLimit(sunAlt, eclipse = 0){
	if(eclipse >= 0.999){ return 2.6; }
	if(sunAlt <= -18){ return 99; }
	for(let i = 1; i < DAYLIGHT.length; i += 1){
		const [h1, m1] = DAYLIGHT[i], [h0, m0] = DAYLIGHT[i - 1];
		if(sunAlt <= h1){ return m0 + (m1 - m0) * (sunAlt - h0) / (h1 - h0); }
	}
	return -5;
}
// 天光隐去几成时(light:1 = 照常,0 = 全隐)看得见几等
export function veiledLimit(base, light){ return light <= 0 ? 99 : Math.max(base, base + (7 - base) * (1 - light)); }
// 这个天体此刻被天光盖住了吗:太阳永远不算;星云与星座的线要天够黑才看得见
export function isDrowned(target, mag, sunAlt, fov, eclipse = 0){
	if(!target || target.id === 'Sun'){ return false; }
	const need = target.kind === 'dso' ? 5 : (target.kind === 'star' || target.kind === 'body' ? mag : 3.5);
	if(!Number.isFinite(need)){ return false; }
	return daylightLimit(sunAlt, eclipse) + Math.max(0, Math.log2(60 / Math.max(fov, 0.05))) * 0.6 < need + 0.4;
}
// 地平附近的光被大气染红(天顶为 1)
export function airTint(alt){
	if(alt > 60 || alt < -1.2){ return [1, 1, 1]; }                           // 在地平线下时没有大气可穿
	const m = Math.min(26, 1 / Math.max(0.035, Math.sin(Math.max(alt, 0) / R2D) + 0.02)) - 1;
	return [Math.exp(-0.028 * m), Math.exp(-0.075 * m), Math.exp(-0.17 * m)];
}

export function supportsSky(){
	try{ const c = document.createElement('canvas'); return !!(c.getContext && c.getContext('webgl2')); }catch(e){ return false; }
}

export class SkyRenderer{
	constructor(canvas, catalog, onReady){
		this.canvas = canvas;
		this.catalog = catalog;
		this.onReady = onReady;
		const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
		if(!gl){ throw new Error('planetarium.webgl2'); }
		this.gl = gl;
		this.setup();
	}

	setup(){
		const gl = this.gl;
		this.prog = compileAll(gl, {
			star: [STAR_VS, STAR_FS], line: [LINE_VS, LINE_FS], air: [SCREEN_VS, ATMOSPHERE_FS], sky: [SCREEN_VS, SKY_FS],
			ground: [SCREEN_VS, GROUND_FS], body: [BODY_VS, BODY_FS], glow: [BODY_VS, GLOW_FS], picture: [PICTURE_VS, PICTURE_FS],
		});
		this.tex = new TextureStore(gl, ()=>{ if(this.onReady){ this.onReady(); } });
		this.empty = gl.createVertexArray();
		this.tierBuf = [null, null, null, null];
		this.fixed = {};
		this.dynamic = this.segmentBuffer();
		this.points = this.pointBuffer();
		this.pictures = this.pictureBuffer();
		// 天光表
		this.air = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, this.air);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 192, 96, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		[[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v])=>gl.texParameteri(gl.TEXTURE_2D, k, v));
		this.airFrame = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.airFrame);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.air, 0);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		this.airSun = null;
		// 地面的轮廓:四层山林一圈的高度
		this.ridge = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, this.ridge);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, RIDGE_WIDTH, RIDGE_ROWS, 0, gl.RGBA, gl.FLOAT, ridges());
		[[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v])=>gl.texParameteri(gl.TEXTURE_2D, k, v));
		this.plain = {};
		this.blank = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, this.blank);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 0]));
	}

	// 显卡上下文丢失后恢复:重建一切
	restore(){ this.tex.dispose(); this.setup(); }

	resize(w, h, dpr){
		this.dpr = dpr;
		const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
		if(this.canvas.width !== W || this.canvas.height !== H){ this.canvas.width = W; this.canvas.height = H; }
	}

	segmentBuffer(){
		const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		[[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 4, gl.UNSIGNED_BYTE, true, 24]].forEach(([i, n, t, norm, o])=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, SEGMENT_BYTES, o); gl.vertexAttribDivisor(i, 1); });
		gl.bindVertexArray(null);
		return { vao, buf, count: 0 };
	}

	pointBuffer(){
		const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		[[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 1, gl.FLOAT, false, 24], [3, 4, gl.UNSIGNED_BYTE, true, 28]].forEach(([i, n, t, norm, o])=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 32, o); });
		gl.bindVertexArray(null);
		return { vao, buf, count: 0 };
	}

	pictureBuffer(){
		const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(), idx = gl.createBuffer();
		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
		gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
		gl.bindVertexArray(null);
		return { vao, buf, idx, key: null, count: 0 };
	}

	// 一档星送进显卡:一帧只送一段(全送完才画这一档),几十万颗暗星头一回要画时不顿;whole = 这一帧就要全的(存图)
	uploadTier(t, whole){
		const d = this.catalog.tiers[t], gl = this.gl;
		if(!d){ return null; }
		let b = this.tierBuf[t];
		if(!b){
			b = this.tierBuf[t] = Object.assign(this.pointBuffer(), { count: d.count, at: 0, colors: new Map() });
			gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
			gl.bufferData(gl.ARRAY_BUFFER, d.count * 32, gl.STATIC_DRAW);
		}
		if(b.at >= d.count){ return b; }
		const from = b.at, n = Math.min(whole ? d.count : UPLOAD, d.count - from), data = new ArrayBuffer(n * 32), f = new Float32Array(data), u = new Uint8Array(data), colors = b.colors;
		for(let j = 0; j < n; j += 1){
			const i = from + j, k = j * 8, key = Math.round(d.bv[i] * 50);
			let c = colors.get(key);
			if(!c){ c = temperatureRgb(starTemperature(d.bv[i])).map((x)=>Math.round(x * 255)); colors.set(key, c); }
			f[k] = d.pos[i * 3]; f[k + 1] = d.pos[i * 3 + 1]; f[k + 2] = d.pos[i * 3 + 2];
			f[k + 3] = d.move[i * 3]; f[k + 4] = d.move[i * 3 + 1]; f[k + 5] = d.move[i * 3 + 2];
			f[k + 6] = d.mag[i];
			u[j * 32 + 28] = c[0]; u[j * 32 + 29] = c[1]; u[j * 32 + 30] = c[2]; u[j * 32 + 31] = 255;
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
		gl.bufferSubData(gl.ARRAY_BUFFER, from * 32, data);
		b.at = from + n;
		return b.at >= d.count ? b : null;
	}

	fixedLines(name){
		if(!this.fixedSets){ this.fixedSets = buildFixedLines(this.catalog); }
		if(!this.fixed[name] && this.fixedSets[name]){
			const gl = this.gl, b = this.segmentBuffer(), s = this.fixedSets[name];
			gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
			gl.bufferData(gl.ARRAY_BUFFER, s.bytes(), gl.STATIC_DRAW);
			b.count = s.count;
			this.fixed[name] = b;
		}
		return this.fixed[name];
	}

	use(p, frame, bend){
		const gl = this.gl, { u } = p;
		gl.useProgram(p.p);
		if(u.u_enu){ gl.uniformMatrix3fv(u.u_enu, true, frame || IDENTITY); }
		if(u.u_view){ gl.uniformMatrix3fv(u.u_view, true, this.view.matrix); }
		if(u.u_proj){ gl.uniform4f(u.u_proj, this.view.sx, this.view.sy, this.view.globe ? 1 : 0, bend && this.bend ? 1 : 0); }
		if(u.u_night){ gl.uniform4f(u.u_night, NIGHT[0], NIGHT[1], NIGHT[2], this.airOn ? 1 : 0); }
		if(u.u_air){ this.bindTexture(3, this.air); gl.uniform1i(u.u_air, 3); }
		if(u.u_sunDir){ const s = this.scene.bodies.Sun.seen; gl.uniform4f(u.u_sunDir, s[0], s[1], s[2], this.airGain); }
		return u;
	}

	bindTexture(unitNo, t){ const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, t); }

	refreshAir(sunAlt){
		const gl = this.gl;
		if(this.airSun !== null && Math.abs(this.airSun - sunAlt) < 0.02){ return; }
		this.airSun = sunAlt;
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.airFrame);
		gl.viewport(0, 0, 192, 96);
		gl.disable(gl.BLEND);
		gl.useProgram(this.prog.air.p);
		gl.uniform1f(this.prog.air.u.u_sun, sunAlt / R2D);
		gl.bindVertexArray(this.empty);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	}

	// 画一帧。opts:layers、baseLimit(60 度视场时画到几等)、batches(动态线)、points(额外的亮点)、big(日月放大)
	draw(scene, view, opts){
		const gl = this.gl, { layers } = opts;
		if(gl.isContextLost()){ return; }
		this.scene = scene; this.view = view;
		this.tex.pump();
		this.bend = scene.observer.refraction !== false && !view.globe;
		this.airOn = layers.atmosphere !== false && !view.globe;
		const eclipseLight = (1 - scene.solarEclipse + 0.0016) ** 0.42;
		const light = opts.daylight === undefined ? 1 : opts.daylight;
		this.airGain = this.airOn && scene.sunAlt > -18.4 ? eclipseLight * light : 0;
		if(this.airGain > 0){ this.refreshAir(scene.sunAlt); }
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.disable(gl.BLEND);
		gl.bindVertexArray(this.empty);
		// 夜空、银河、天光
		const day = this.airOn ? veiledLimit(daylightLimit(scene.sunAlt, scene.totality ? 1 : 0), light) : 99;
		this.limit = Math.min(view.globe ? Math.min(opts.baseLimit, 5) : magnitudeLimitForFov(view.fov, opts.baseLimit), day + Math.max(0, Math.log2(60 / Math.max(view.fov, 0.05))) * 0.6);
		const milky = layers.milkyWay ? this.tex.get(`${SKY_BASE}milkyway.webp`, { repeat: true, mipmap: false, pinned: true }) : null;
		this.gain = view.globe ? 0.72 : 1;                                     // 从外面看:星收小一号,球面才透气
		let u = this.use(this.prog.sky);
		gl.uniformMatrix3fv(u.u_toJ2000, true, transpose(scene.toHor));
		this.bindTexture(0, milky ? milky.tex : this.blank);
		gl.uniform1i(u.u_milky, 0);
		const wide = clamp((view.fov - 4) / 26, 0, 1);
		gl.uniform1f(u.u_milkyGain, milky ? 0.62 * clamp((day - 3.2) / 3, 0, 1) * (0.35 + 0.65 * wide) * (view.globe ? 0.7 : 1) : 0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

		const dark = clamp((day + 1) / 6, 0, 1);
		if(layers.figures){ this.drawFigures(scene, 0.24 * dark * clamp((view.fov - 5) / 20, 0.15, 1)); }
		if(layers.photos !== false){ this.drawPhotos(scene, clamp((day - 1.5) / 4, 0, 1)); }
		// 固定在星空上的线
		const lineSets = [['constellationBounds', 0.3, 1], ['constellationLines', 0.62, 1.1], ['threeEnclosures', 0.8, 1.3], ['xingguan', 0.7, 1.1], ['su28', 0.85, 1.4], ['beidou', 0.9, 1.5]];
		lineSets.forEach(([name, alpha, w])=>{ if(layers[name] && !(name === 'su28' && layers.xingguan)){ this.drawSegments(this.fixedLines(name), scene.toHor, alpha * (0.35 + 0.65 * dark), w, true); } });
		(opts.batches || []).filter((b)=>!b.top).forEach((b)=>this.drawBatch(b));
		this.drawStars(scene, view, opts);
		if(layers.bodies !== false){ this.drawBodies(scene, view, opts); }
		if(layers.ground !== false && !view.globe){
			const g = this.use(this.prog.ground), moon = scene.bodies.Moon;
			gl.uniform1f(g.u_alpha, opts.groundAlpha === undefined ? 1 : opts.groundAlpha);
			const md = moon ? moon.seen : [0, 0, -1], glow = this.airOn && moon ? clamp((md[2] + 0.05) * 2.2, 0, 1) * moon.lit * (1 - scene.lunarEclipse) : 0;
			gl.uniform4f(g.u_moonDir, md[0], md[1], md[2], glow);                // 有月亮的夜里山影略亮,水上有一道月光
			this.bindTexture(0, this.ridge); gl.uniform1i(g.u_ridge, 0);
			gl.bindVertexArray(this.empty);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		(opts.batches || []).filter((b)=>b.top).forEach((b)=>this.drawBatch(b));
		gl.bindVertexArray(null);
	}

	drawSegments(b, frame, alpha, width, bend, color){
		if(!b || !b.count || alpha <= 0.002){ return; }
		const gl = this.gl, u = this.use(this.prog.line, frame, bend), c = color || [200, 180, 140];
		gl.uniform2f(u.u_res, this.canvas.width, this.canvas.height);
		gl.uniform1f(u.u_width, width * this.dpr);
		gl.uniform4f(u.u_color, c[0] / 255, c[1] / 255, c[2] / 255, alpha);
		gl.bindVertexArray(b.vao);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.count);
	}

	drawBatch(b){
		if(!b.list.count){ return; }
		const gl = this.gl, d = this.dynamic;
		gl.bindBuffer(gl.ARRAY_BUFFER, d.buf);
		gl.bufferData(gl.ARRAY_BUFFER, b.list.bytes(), gl.STREAM_DRAW);
		d.count = b.list.count;
		this.drawSegments(d, b.frame, b.alpha, b.width, b.bend !== false, b.color);
	}

	starUniforms(scene, limit, still){
		const gl = this.gl, u = this.use(this.prog.star, scene.toHor, true);
		gl.uniform3f(u.u_beta, still ? 0 : scene.beta[0], still ? 0 : scene.beta[1], still ? 0 : scene.beta[2]);
		gl.uniform1f(u.u_years, still ? 0 : scene.years);
		gl.uniform1f(u.u_limit, limit);
		gl.uniform1f(u.u_dpr, this.dpr);
		gl.uniform1f(u.u_gain, this.gain);
		gl.uniform1f(u.u_extinct, this.airOn ? 0.2 : 0);
		return u;
	}

	drawStars(scene, view, opts){
		const gl = this.gl, { catalog } = this, limit = this.limit;
		this.drawnStars = 0;
		this.unfinished = false;
		if(opts.layers.stars === false || limit < -2){ return; }
		this.starUniforms(scene, limit);
		const c = apply(transpose(scene.toHor), view.center()), radius = view.radius();
		for(let t = 0; t < 4; t += 1){
			const info = catalog.meta && catalog.meta.tiers[t];
			if(!info || info.from > limit){ break; }
			if(!catalog.tiers[t]){ if(opts.wantTier){ opts.wantTier(t); } continue; }
			const b = this.uploadTier(t, opts.whole), d = catalog.tiers[t];
			if(!b){ this.unfinished = true; break; }                                 // 还没送完:下一帧接着送
			gl.bindVertexArray(b.vao);
			if(!d.cells){
				// 第一档按亮度排:只取比极限星等亮的前几颗
				let lo = 0, hi = d.count;
				while(lo < hi){ const m = (lo + hi) >> 1; if(d.mag[m] < limit){ lo = m + 1; } else { hi = m; } }
				if(lo){ gl.drawArrays(gl.POINTS, 0, lo); this.drawnStars += lo; }
				continue;
			}
			let from = -1, to = 0;
			const flush = ()=>{ if(from >= 0 && to > from){ gl.drawArrays(gl.POINTS, from, to - from); this.drawnStars += to - from; } from = -1; };
			for(let i = 0; i < catalog.cones.length; i += 1){
				const k = catalog.cones[i], seen = radius >= 3 || Math.acos(clamp(dot(k.dir, c), -1, 1)) < k.radius + radius + 0.02;
				if(!seen){ flush(); continue; }
				if(from < 0){ from = d.cells[i]; }
				to = d.cells[i + 1];
			}
			flush();
		}
	}

	drawPoints(list, limit){
		const gl = this.gl;
		if(!list.length){ return; }
		const data = new ArrayBuffer(list.length * 32), f = new Float32Array(data), u = new Uint8Array(data);
		list.forEach((p, i)=>{
			f.set(p.dir, i * 8);
			f[i * 8 + 6] = p.mag;
			[0, 1, 2].forEach((k)=>{ u[i * 32 + 28 + k] = Math.round(p.color[k] * 255); });
			u[i * 32 + 31] = 255;
		});
		this.starUniforms(this.scene, limit, true);
		gl.bindVertexArray(this.points.vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.points.buf);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
		gl.drawArrays(gl.POINTS, 0, list.length);
	}

	// 屏幕上画多大(像素,半径)。日月在广角里按真实大小只有几个像素,可放大显示;靠近真实大小时自然过渡
	bodyRadius(b, view, big){
		const real = view.radiusPx(b.seen, b.radius);
		const floor = big && (b.id === 'Sun' || b.id === 'Moon') ? 11 : 0;
		return Math.max(real, floor);
	}

	drawBodies(scene, view, opts){
		const sun = scene.bodies.Sun, moon = scene.bodies.Moon;
		// 日月靠近时一律按真实大小画,食象才对
		const close = dot(sun.dir, moon.dir) > 0.9986 || scene.shadow.near;
		const list = Object.values(scene.bodies).filter((b)=>!b.point && !b.hidden && (opts.layers.minorPlanets || ['Ceres', 'Pallas', 'Juno', 'Vesta'].indexOf(b.id) < 0) && (!b.comet || opts.layers.comets || b.id === opts.picked)).sort((a, b)=>b.dist - a.dist);
		const points = [];
		this.bodyPx = {};
		list.forEach((b)=>{
			const px = this.bodyRadius(b, view, opts.big !== false && !close), p = view.toScreen(b.seen);
			this.bodyPx[b.id] = px;
			b.screen = p; b.px = px;
			if(b.id !== 'Sun' && b.id !== 'Moon' && b.mag !== null && b.mag !== undefined && px < 7){ points.push({ dir: b.dir, mag: b.mag, color: POINT_COLOR[b.id] || [0.92, 0.88, 0.82] }); }
		});
		this.drawPoints(points, Math.max(this.limit, this.airOn && scene.sunAlt > -6 ? Math.min(this.limit, -3) : this.limit));
		list.forEach((b)=>{
			if(!b.screen){ return; }
			if(b.id === 'Sun'){ this.drawSunGlow(b, scene, view); }
			if(b.id === 'Moon' && !scene.solarEclipse){ this.drawGlow(b, 0, Math.max(7, 70 / b.px), 0.16 * b.lit * (scene.lunarEclipse > 0.9 ? 0.2 : 1), 0.85, [0.86, 0.88, 0.92]); }
			if(b.px >= 1.3 && view.inside(b.screen, b.px * 3)){ this.drawBody(b, scene, view); }
			if(b.id === 'Moon' && scene.totality){ this.drawGlow(b, 1, 6, 1, 1, [1, 0.97, 0.93]); }
		});
	}

	place(b, ext){
		const gl = this.gl, v = this.view, p = b.screen, u = this.current;
		gl.uniform4f(u.u_place, p[0] / v.width * 2 - 1, 1 - p[1] / v.height * 2, b.px * 2 / v.width, b.px * 2 / v.height);
		gl.uniform1f(u.u_ext, ext);
	}

	drawGlow(b, mode, extent, strength, falloff, color){
		const gl = this.gl;
		if(strength <= 0.003){ return; }
		this.current = this.use(this.prog.glow);
		this.place(b, extent);
		gl.uniform4f(this.current.u_glow, mode, extent, strength, falloff);
		const tint = this.airOn ? airTint(Math.asin(clamp(b.seen[2], -1, 1)) * R2D) : [1, 1, 1];
		gl.uniform4f(this.current.u_glowColor, color[0] * tint[0], color[1] * tint[1], color[2] * tint[2], 1);
		gl.bindVertexArray(this.empty);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	drawSunGlow(b, scene, view){
		const left = 1 - scene.solarEclipse;
		if(left <= 0){ return; }
		const reach = Math.max(9, (this.airOn ? 260 : 130) / b.px);
		this.drawGlow(b, 0, reach, (this.airOn ? 0.62 : 0.42) * Math.sqrt(left) * clamp(1.25 - b.px / 260, 0.16, 1), clamp(26 / b.px, 0.22, 1.6), [1, 0.93, 0.8]);
	}

	// 高清表面图:圆面大到小图不够用时才取;选中要飞过去的先取
	smallMap(id){ return TEXTURED[id] ? this.tex.get(`${SKY_BASE}bodies/${TEXTURED[id]}.webp`, { repeat: true, pinned: true }) : null; }

	// 选中要飞过去的:图先取着,到了就是清楚的
	fetchMaps(id){ this.smallMap(id); this.fineMap(id); }

	fineMap(id){ const w = FINE[id]; return w ? this.tex.fine(`${SKY_BASE}bodies/fine/${TEXTURED[id]}`, w, w / 2) : null; }

	// 没有表面图的天体:一整面它自己的颜色
	plainMap(id){
		if(!this.plain[id]){
			const gl = this.gl, c = POINT_COLOR[id] || [0.92, 0.88, 0.82];
			this.plain[id] = { tex: gl.createTexture() };
			gl.bindTexture(gl.TEXTURE_2D, this.plain[id].tex);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...c.map((x)=>Math.round(x * 214)), 255]));
		}
		return this.plain[id];
	}

	drawBody(b, scene, view){
		const gl = this.gl, id = b.id;
		const map = this.smallMap(id) || this.plainMap(id);                         // 图还在路上:先画素面的球
		const fine = b.px * (this.dpr || 1) > 70 ? this.fineMap(id) : null, clear = fine ? clamp((performance.now() - fine.born) / 260, 0, 1) : 0;
		if(fine && clear < 1 && this.onReady){ this.onReady(); }
		const local = view.localFrame(b.seen);                                     // 地平 → 该处的局部视野坐标
		const toBody = mul(frameOf(scene, id), mul(transpose(scene.toHor), transpose(local)));
		const u = this.use(this.prog.body);
		this.current = u;
		const ring = id === 'Saturn' ? this.tex.get(`${SKY_BASE}bodies/saturn-ring.png`, { mipmap: false, pinned: true }) : null;
		const bump = id === 'Moon' && b.px > 60 ? this.tex.fine(`${SKY_BASE}bodies/fine/moon-normal`, 2048, 1024) : null;
		this.place(b, ring ? SATURN_RING[1] * 1.02 : 1.02);
		gl.uniformMatrix3fv(u.u_body, true, toBody);
		const sunDir = id === 'Sun' ? [0, 0, -1] : apply(local, apply(scene.toHor, unit(sub(scene.bodies.Sun.pos, b.pos))));
		gl.uniform3fv(u.u_light, sunDir);
		gl.uniform4f(u.u_kind, id === 'Sun' ? 1 : (id === 'Moon' ? 2 : 0), 1 / (1 - (BODY_SIZE[id] ? BODY_SIZE[id][1] : 0)), bump ? clamp((performance.now() - bump.born) / 260, 0.01, 1) : 0, b.px);
		gl.uniform1f(u.u_clear, clear);
		gl.uniform1f(u.u_limb, LIMB[id] || 0);
		const moon = id === 'Moon', sh = scene.shadow;
		const off = moon && sh.near ? apply(local, apply(scene.toHor, sh.offset)) : [0, 0, 0];
		// 地照:新月前后地球照亮月亮的暗面
		gl.uniform4f(u.u_shadow, off[0], off[1], moon && sh.near ? sh.umbra : 0, moon ? clamp(1 - b.lit * 1.6, 0, 1) * (this.airGain > 0.4 && scene.sunAlt > -4 ? 0 : 1) : 0);
		if(u.u_shadowAxis){ gl.uniform3fv(u.u_shadowAxis, apply(local, apply(scene.toHor, sh.axis))); }
		gl.uniform2f(u.u_ring, ring ? SATURN_RING[0] : (moon ? sh.penumbra : 0), ring ? SATURN_RING[1] : 0);
		gl.uniform3fv(u.u_here, b.seen);
		gl.uniform3fv(u.u_tint, this.airOn ? airTint(Math.asin(clamp(b.seen[2], -1, 1)) * R2D) : [1, 1, 1]);
		this.bindTexture(0, map.tex); gl.uniform1i(u.u_map, 0);
		this.bindTexture(1, bump ? bump.tex : this.blank); if(u.u_bump){ gl.uniform1i(u.u_bump, 1); }
		this.bindTexture(4, fine ? fine.tex : this.blank); if(u.u_fine){ gl.uniform1i(u.u_fine, 4); }	// 3 号槽是天光图(见 use),占了它背光面就会发灰
		this.bindTexture(2, ring ? ring.tex : this.blank); if(u.u_ringMap){ gl.uniform1i(u.u_ringMap, 2); }
		gl.bindVertexArray(this.empty);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	drawPicture(tex, verts, index, color, alpha, edge, frame){
		const gl = this.gl, pb = this.pictures, u = this.use(this.prog.picture, frame, true);
		gl.uniform4f(u.u_tint, color[0], color[1], color[2], alpha);
		gl.uniform1f(u.u_edge, edge);
		this.bindTexture(0, tex.tex); gl.uniform1i(u.u_map, 0);
		gl.bindVertexArray(pb.vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, pb.buf); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STREAM_DRAW);
		gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
	}

	drawPhotos(scene, light){
		const { catalog, view } = this;
		this.photoShown = new Set();
		if(light <= 0.01 || !catalog.photos.length){ return; }
		const now = performance.now(), idx = new Uint16Array([0, 1, 2, 0, 2, 3]);
		let fading = false;
		catalog.photos.forEach((p)=>{
			const h = apply(scene.toHor, p.dir), px = view.radiusPx(h, p.radius);
			if(px < 16){ return; }
			const s = view.toScreen(h);
			if(!view.inside(s, px)){ return; }
			const t = this.tex.get(`${SKY_BASE}photos/${p.file}`);
			if(!t){ return; }
			const age = clamp((now - t.born) / 350, 0, 1);
			if(age < 1){ fading = true; }
			const f = clamp((px - 16) / 40, 0, 1) * age * light;
			if(!p.verts){ p.verts = new Float32Array([0, 1, 2, 3].reduce((a, k)=>a.concat(p.corners[k], [p.uv[k * 2], 1 - p.uv[k * 2 + 1]]), [])); }
			this.drawPicture(t, p.verts, idx, [1, 1, 1], 0.95 * f * (0.42 + 0.58 * clamp((48 - view.fov) / 26, 0, 1)), 0.13, scene.toHor);
			this.photoShown.add(p.i);
		});
		if(fading && this.onReady){ this.onReady(); }
	}

	// 古典星座图画:三颗定位星把画钉在天上(画上的点 → 天球方向的线性映射)
	drawFigures(scene, alpha){
		const { catalog, view } = this;
		if(alpha <= 0.01){ return; }
		catalog.figures.forEach((g)=>{
			if(!g.img || !g.at || g.at.length < 3){ return; }
			if(!g.mesh){ g.mesh = figureMesh(g.at); }
			const h = apply(scene.toHor, g.mesh.dir);
			if(!view.inside(view.toScreen(h), view.radiusPx(h, g.mesh.radius))){ return; }
			const t = this.tex.get(`${SKY_BASE}figures/${g.img}`, { pinned: true });
			if(t){ this.drawPicture(t, g.mesh.verts, g.mesh.index, [1, 0.86, 0.64], alpha, 0, scene.toHor); }
		});
	}

	dispose(){
		this.onReady = null;
		this.tex.dispose();
		const ext = this.gl.getExtension('WEBGL_lose_context');
		if(ext){ ext.loseContext(); }
	}
}

export function figureMesh(at){
	const m = at.slice(0, 3).map((a)=>[a[0], a[1], 1]), v = at.slice(0, 3).map((a)=>fromSpherical(a[2], a[3]));
	const det = m[0][0] * (m[1][1] - m[2][1]) - m[0][1] * (m[1][0] - m[2][0]) + (m[1][0] * m[2][1] - m[2][0] * m[1][1]);
	const inv = [
		[(m[1][1] - m[2][1]) / det, (m[2][1] - m[0][1]) / det, (m[0][1] - m[1][1]) / det],
		[(m[2][0] - m[1][0]) / det, (m[0][0] - m[2][0]) / det, (m[1][0] - m[0][0]) / det],
		[(m[1][0] * m[2][1] - m[2][0] * m[1][1]) / det, (m[2][0] * m[0][1] - m[0][0] * m[2][1]) / det, (m[0][0] * m[1][1] - m[1][0] * m[0][1]) / det],
	];
	const at2 = (x, y)=>unit([0, 1, 2].map((k)=>[x, y, 1].reduce((s, c, i)=>s + c * (inv[i][0] * v[0][k] + inv[i][1] * v[1][k] + inv[i][2] * v[2][k]), 0)));
	const N = 9, verts = [], index = [];
	for(let j = 0; j <= N; j += 1){ for(let i = 0; i <= N; i += 1){ verts.push(...at2(i / N, j / N), i / N, j / N); } }
	for(let j = 0; j < N; j += 1){ for(let i = 0; i < N; i += 1){ const a = j * (N + 1) + i; index.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } }
	const dir = at2(0.5, 0.5);
	return { verts: new Float32Array(verts), index: new Uint16Array(index), dir, radius: Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y])=>Math.acos(clamp(dot(at2(x, y), dir), -1, 1)))) };
}
export { starDirection, len, scale, AU_KM };
