// 地球仪 · 渲染器:海陆、影响带、热力、昼夜一遍画完,再叠背面淡影、垫底、正面的线。只管画,不管交互与文字。
import { compile } from '../../planetarium/sky/gl';
import { hexColor, SEGMENT_BYTES, BACK_DASH } from './lineSet';
import { QUAD_VS, GLOBE_FS, SHEET_VS, SHEET_FS, LINE_VS, LINE_FS, ZONE_FS, ZONE_MAX } from './shaders';

const ZONE_W = 2048, ZONE_H = 1024;
export const rgb01 = (h)=>hexColor(h).map((x)=>x / 255);

// 虚线一个单位合多少(每弧度几个):放大一倍换一档,虚线在屏幕上始终差不多长。摊平途中沿用球上的那一档,虚线不在半路上忽然换密度
export function dashUnit(scale, globe){
	const own = 340 * 2 ** Math.floor(Math.log2(scale / 340));
	if(!globe){ return own; }
	const kept = 340 * 2 ** Math.floor(Math.log2(globe / 340));
	return scale < kept / 2 || scale >= kept * 4 ? own : kept;
}

export class GlobeRenderer{
	// gentle:先只要到显卡上下文,编译留给调用方一步步做(steps)
	constructor(canvas, gentle){
		this.canvas = canvas;
		const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
		if(!gl){ throw new Error('globe.webgl2'); }
		this.gl = gl;
		this.prog = {};
		if(!gentle){ this.setup(); }
	}

	setup(){ this.steps().forEach((step)=>step()); }

	steps(){
		const src = { globe: [QUAD_VS, GLOBE_FS], sheet: [SHEET_VS, SHEET_FS], line: [LINE_VS, LINE_FS], zone: [QUAD_VS, ZONE_FS] };
		return Object.keys(src).map((k)=>()=>{ this.prog[k] = compile(this.gl, ...src[k], k); }).concat(()=>this.build());
	}

	build(){
		const gl = this.gl;
		this.empty = gl.createVertexArray();
		this.main = this.segments();
		this.hover = this.segments();
		this.shoreTex = this.texture(gl.REPEAT);
		this.zoneTex = this.texture(gl.REPEAT);
		this.heatTex = this.texture(gl.REPEAT);
		[this.shoreTex, this.zoneTex, this.heatTex].forEach((t)=>{ gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); });
		this.frame = gl.createFramebuffer();
		this.zones = false; this.zoneSized = false; this.heat = false;                // 丢失恢复后贴图是新的,影响带那张要重新开尺寸
	}

	texture(wrap){
		const gl = this.gl, t = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, t);
		[[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v])=>gl.texParameteri(gl.TEXTURE_2D, k, v));
		return t;
	}

	segments(){
		const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		[[0, 4, gl.FLOAT, false, 0], [1, 2, gl.FLOAT, false, 16], [2, 4, gl.UNSIGNED_BYTE, true, 24], [3, 4, gl.UNSIGNED_BYTE, true, 28]].forEach(([i, n, type, norm, at])=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, SEGMENT_BYTES, at); gl.vertexAttribDivisor(i, 1); });
		gl.bindVertexArray(null);
		return { vao, buf, count: 0 };
	}

	// ---------- 换数据时才走的几步(转动、缩放一概不碰)----------
	setShore(data, w, h){ const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.shoreTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, data); }

	// 同上,一次传一条:整张一口气传要十几毫秒
	shoreSteps(data, w, h, rows = 64){
		const gl = this.gl, bind = ()=>{ gl.bindTexture(gl.TEXTURE_2D, this.shoreTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }, out = [()=>{ bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, null); }];
		for(let y = 0; y < h; y += rows){ const n = Math.min(rows, h - y); out.push(()=>{ bind(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RG, gl.FLOAT, data.subarray(y * w * 2, (y + n) * w * 2)); }); }
		return out;
	}

	fill(target, bytes){ const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, target.buf); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW); target.count = bytes.byteLength / SEGMENT_BYTES; }

	setLines(set){
		this.dashes = new Float32Array(64);
		set.dashes.forEach((d, i)=>this.dashes.set(d, i * 4));
		this.dashes.set([1, 5, 0, 0], BACK_DASH * 4);
		this.fill(this.main, set.bytes());
		this.setHover(null);
	}

	setHover(bytes){ if(bytes){ this.fill(this.hover, bytes); } else { this.hover.count = 0; } }

	// 影响带:list = [{ shape, color }],wide = 单侧宽(弧度);null = 不画
	setZones(list, wide, alpha){
		const gl = this.gl;
		this.zones = !!(list && list.length);
		if(!this.zones){ return; }
		if(!this.zoneSized){ gl.bindTexture(gl.TEXTURE_2D, this.zoneTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ZONE_W, ZONE_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.zoneSized = true; }
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.zoneTex, 0);
		gl.viewport(0, 0, ZONE_W, ZONE_H);
		gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		const { p, u } = this.prog.zone;
		gl.useProgram(p); gl.bindVertexArray(this.empty);
		gl.uniform1f(u.u_wide, wide);
		for(let at = 0; at < list.length; at += ZONE_MAX){
			const part = list.slice(at, at + ZONE_MAX), pole = new Float32Array(ZONE_MAX * 4), side = new Float32Array(ZONE_MAX * 4), hue = new Float32Array(ZONE_MAX * 4);
			part.forEach(({ shape, color }, i)=>{ pole.set([...shape.pole, shape.radius], i * 4); side.set([...shape.side, 0], i * 4); hue.set([...rgb01(color), alpha], i * 4); });
			gl.uniform4fv(u['u_pole[0]'], pole); gl.uniform4fv(u['u_side[0]'], side); gl.uniform4fv(u['u_hue[0]'], hue);
			gl.uniform1i(u.u_count, part.length);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		gl.disable(gl.BLEND);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	}

	setHeat(pixels, w, h){
		const gl = this.gl;
		this.heat = !!pixels;
		if(pixels){ gl.bindTexture(gl.TEXTURE_2D, this.heatTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels); }
	}

	resize(w, h, dpr){
		this.w = w; this.h = h; this.dpr = dpr;
		const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
		if(this.canvas.width !== W || this.canvas.height !== H){ this.canvas.width = W; this.canvas.height = H; }
	}

	// ---------- 每一帧:只换镜头 ----------
	// look = { tone(各处颜色 0–1), night(昼夜深浅), sun(太阳正在头顶的方向,没有 = 不分昼夜), pick(选中的星的序号), step(经纬网间隔) }
	draw(view, look){
		const gl = this.gl, m = view.uniforms(), T = look.tone, round = !view.flat, halo = Math.max(0, 1 - (1 - m.t) / 0.12);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, this.canvas.width, this.canvas.height);
		gl.disable(gl.BLEND);
		gl.bindVertexArray(this.empty);
		const cam = [m.lon, m.lat, m.t, m.mercator], frame = [m.scale, m.x, m.y];
		const surface = ({ p, u })=>{
			gl.useProgram(p);
			[[this.shoreTex, 'u_shore'], [this.zoneTex, 'u_zone'], [this.heatTex, 'u_heat']].forEach(([t, n], i)=>{ gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
			['ocean', 'deep', 'land', 'coast', 'frontier', 'grid', 'glow', 'night'].forEach((k)=>{ if(u[`u_${k}`]){ gl.uniform3fv(u[`u_${k}`], T[k]); } });
			gl.uniform4f(u.u_ink, T.coastInk, T.borders, T.gridInk, look.sun ? look.night : 0);
			gl.uniform3fv(u.u_sun, look.sun || [0, 0, 1]);
			gl.uniform4f(u.u_view, 180 / Math.PI / m.scale, look.step, this.zones ? 1 : 0, this.heat ? 1 : 0);
			gl.uniform1f(u.u_dpr, this.dpr);
			gl.uniform3f(u.u_frame, ...frame);
			gl.uniform2f(u.u_res, this.w, this.h);
			if(u.u_cam){ gl.uniform4f(u.u_cam, ...cam); }
			gl.uniform3f(u.u_shade, T.glowInk * m.t, T.shade * m.t, round ? 0 : 1);
			if(u.u_halo){ gl.uniform1f(u.u_halo, halo); }
		};
		if(!round){
			// 摊平途中:四周的底色从球外那种渐渐换成平面图的海色,收尾与平面图接得上
			const k = 1 - m.t;
			gl.clearColor(T.ocean[0] * k, T.ocean[1] * k, T.ocean[2] * k, k); gl.clear(gl.COLOR_BUFFER_BIT);
			gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		}
		if(round || halo > 0){
			surface(this.prog.globe);
			// 着色器里写的是 v * M:列向量依次是 M 的三列,即「镜头 → 地面」的行
			gl.uniformMatrix3fv(this.prog.globe.u.u_rot, false, [view.matrix[0], view.matrix[3], view.matrix[6], view.matrix[1], view.matrix[4], view.matrix[7], view.matrix[2], view.matrix[5], view.matrix[8]]);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
		gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		if(!round){ surface(this.prog.sheet); gl.drawArrays(gl.TRIANGLES, 0, 180 * 90 * 6); }
		if(this.main.count){
			const { p, u } = this.prog.line, unit = dashUnit(m.scale, round ? 0 : view.radius);
			gl.useProgram(p);
			gl.uniform4f(u.u_cam, ...cam); gl.uniform3f(u.u_frame, ...frame); gl.uniform2f(u.u_res, this.w, this.h);
			gl.uniform4fv(u['u_dashes[0]'], this.dashes); gl.uniform1f(u.u_dashPx, m.scale / unit); gl.uniform1f(u.u_dpr, this.dpr);
			gl.uniform4f(u.u_casing, ...T.casing, T.casingInk);
			gl.uniform1f(u.u_pick, look.pick);
			gl.bindVertexArray(this.main.vao);
			const back = T.backInk * Math.max(0, m.t * 4 - 3);
			(back > 0 ? [0, 1, 2] : [1, 2]).forEach((pass)=>{
				gl.uniform4f(u.u_pass, pass, 0, unit, back);
				(round ? [0] : [0, 1]).forEach((copy)=>{ gl.uniform1f(u.u_copy, copy); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.main.count); });
			});
			gl.uniform1f(u.u_copy, 0);
			if(this.hover.count){ gl.uniform4f(u.u_pass, 2, 1.4, unit, 0); gl.bindVertexArray(this.hover.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.hover.count); }
		}
		gl.bindVertexArray(null);
		gl.disable(gl.BLEND);
	}

	// 离开页面:立刻把显存还回去(不等垃圾回收)
	dispose(){
		const gl = this.gl, lose = gl.getExtension('WEBGL_lose_context');
		Object.values(this.prog).forEach(({ p })=>gl.deleteProgram(p));
		[this.shoreTex, this.zoneTex, this.heatTex].forEach((t)=>gl.deleteTexture(t));
		[this.main, this.hover].filter(Boolean).forEach((b)=>{ gl.deleteBuffer(b.buf); gl.deleteVertexArray(b.vao); });
		gl.deleteFramebuffer(this.frame); gl.deleteVertexArray(this.empty);
		if(lose){ lose.loseContext(); }
	}
}
