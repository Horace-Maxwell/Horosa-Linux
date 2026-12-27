// 天文馆 · WebGL2 小工具:编译、缓冲、贴图(按需加载、只留最近用的)。
// 一次交出全部着色器,最后才逐个问结果:显卡驱动可以同时编译,打开快得多
export function compileAll(gl, list){
	const made = Object.keys(list).map((name)=>{
		const make = (type, src)=>{ const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
		const p = gl.createProgram(), a = make(gl.VERTEX_SHADER, list[name][0]), b = make(gl.FRAGMENT_SHADER, list[name][1]);
		gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
		return { name, p, a, b };
	});
	return made.reduce((m, x)=>{ m[x.name] = finish(gl, x); return m; }, {});
}
function finish(gl, { name, p, a, b }){
	if(!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()){ throw new Error(`planetarium.shader.${name}: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)}`); }
	gl.deleteShader(a); gl.deleteShader(b);
	const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
	for(let i = 0; i < n; i += 1){ const info = gl.getActiveUniform(p, i); if(info){ u[info.name] = gl.getUniformLocation(p, info.name); } }
	return { p, u };
}
export const compile = (gl, vs, fs, name)=>compileAll(gl, { [name]: [vs, fs] })[name];

const TILE = 1024;
function loadBitmap(url){
	const viaImage = (src, done)=>new Promise((ok, bad)=>{ const img = new Image(); img.decoding = 'async'; img.onload = ()=>{ if(done){ done(); } ok(img); }; img.onerror = bad; img.src = src; });
	if(typeof createImageBitmap !== 'function'){ return viaImage(url); }
	return fetch(url).then((r)=>{ if(!r.ok){ throw new Error(url); } return r.blob(); }).then((b)=>createImageBitmap(b));
}

export class TextureStore{
	constructor(gl, onReady, keep = 60){
		this.gl = gl;
		this.onReady = onReady;
		this.keep = keep;
		this.map = new Map();
		this.sheets = new Map();
		this.disposed = false;
		this.loading = 0;
	}

	// 取一张贴图;没有就开始加载并返回 null。pinned 的不淘汰。opts.repeat 横向循环
	get(url, opts = {}){
		const hit = this.map.get(url);
		if(hit){ hit.used = performance.now(); return hit.ready ? hit : null; }
		if(this.loading >= 6 && !opts.pinned){ return null; }
		const rec = { url, ready: false, used: performance.now(), tex: null, pinned: !!opts.pinned, born: 0 };
		this.map.set(url, rec);
		this.loading += 1;
		const img = new Image();
		img.decoding = 'async';
		img.onload = ()=>{ this.loading -= 1; if(this.disposed || this.map.get(url) !== rec){ return; } this.upload(rec, img, opts); };
		img.onerror = ()=>{ this.loading -= 1; rec.failed = true; };
		img.src = url;
		return null;
	}

	upload(rec, img, opts){
		const gl = this.gl, t = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		if(opts.mipmap === false){ gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
		else {
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			gl.generateMipmap(gl.TEXTURE_2D);
		}
		rec.tex = t;
		rec.ready = true;
		rec.born = performance.now();
		rec.aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
		this.trim();
		if(this.onReady){ this.onReady(); }
	}

	// 高清表面图:切成 1024 见方的小块。取文件与解码都不占画面那条线,每帧只交给显卡一块;全到齐才换上,之前照用小图
	fine(url, w, h){
		const hit = this.sheets.get(url);
		if(hit){ hit.used = performance.now(); return hit.ready ? hit : null; }
		const gl = this.gl, rec = { url, ready: false, used: performance.now(), tex: null, born: 0, w, h, left: (w / TILE) * (h / TILE), queue: [] };
		this.sheets.set(url, rec);
		for(let y = 0; y < h / TILE; y += 1){ for(let x = 0; x < w / TILE; x += 1){
			loadBitmap(`${url}-${x}-${y}.webp`).then((bmp)=>{ if(this.disposed || this.sheets.get(url) !== rec){ if(bmp.close){ bmp.close(); } return; } rec.queue.push({ x, y, bmp }); if(this.onReady){ this.onReady(); } }, ()=>{ rec.failed = true; });
		} }
		// 只留最近看的两颗
		Array.from(this.sheets.values()).sort((a, b)=>b.used - a.used).slice(3).forEach((r)=>{ if(r.tex){ gl.deleteTexture(r.tex); } this.sheets.delete(r.url); });
		return null;
	}

	// 每帧开头交一块给显卡
	pump(){
		const rec = Array.from(this.sheets.values()).find((r)=>r.queue.length);
		if(!rec){ return; }
		const gl = this.gl, { x, y, bmp } = rec.queue.shift();
		if(!rec.tex){ rec.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, rec.tex); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(rec.w)) + 1, gl.RGBA8, rec.w, rec.h); }
		else { gl.bindTexture(gl.TEXTURE_2D, rec.tex); }
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texSubImage2D(gl.TEXTURE_2D, 0, x * TILE, y * TILE, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
		if(bmp.close){ bmp.close(); }
		rec.left -= 1;
		if(!rec.left){
			gl.generateMipmap(gl.TEXTURE_2D);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			rec.ready = true;
			rec.born = performance.now();
		}
		if(this.onReady){ this.onReady(); }
	}

	trim(){
		const old = Array.from(this.map.values()).filter((r)=>r.ready && !r.pinned);
		if(old.length <= this.keep){ return; }
		old.sort((a, b)=>a.used - b.used).slice(0, old.length - this.keep).forEach((r)=>{ this.gl.deleteTexture(r.tex); this.map.delete(r.url); });
	}

	dispose(){
		this.disposed = true;
		this.map.forEach((r)=>{ if(r.tex){ this.gl.deleteTexture(r.tex); } });
		this.map.clear();
		this.sheets.forEach((r)=>{ if(r.tex){ this.gl.deleteTexture(r.tex); } });
		this.sheets.clear();
	}
}

// 线段缓冲:每段 28 字节 = 两端方向 + 颜色与粗细
export const SEGMENT_BYTES = 28;
export class SegmentList{
	constructor(capacity = 2048){
		this.buf = new ArrayBuffer(capacity * SEGMENT_BYTES);
		this.f = new Float32Array(this.buf);
		this.u = new Uint8Array(this.buf);
		this.capacity = capacity;
		this.count = 0;
	}

	reset(){ this.count = 0; return this; }

	add(a, b, color, width = 1){
		if(this.count >= this.capacity){
			const next = new ArrayBuffer(this.capacity * 2 * SEGMENT_BYTES);
			new Uint8Array(next).set(this.u);
			this.buf = next; this.f = new Float32Array(next); this.u = new Uint8Array(next); this.capacity *= 2;
		}
		const i = this.count * 7, k = this.count * SEGMENT_BYTES + 24;
		this.f[i] = a[0]; this.f[i + 1] = a[1]; this.f[i + 2] = a[2];
		this.f[i + 3] = b[0]; this.f[i + 4] = b[1]; this.f[i + 5] = b[2];
		this.u[k] = color ? color[0] : 0; this.u[k + 1] = color ? color[1] : 0; this.u[k + 2] = color ? color[2] : 0; this.u[k + 3] = Math.max(1, Math.round(width * 255));
		this.count += 1;
	}

	// 多段线:每一段再按大圆细分,放得多大都是弧线
	path(points, color, width, maxStep = 0.05){
		for(let i = 1; i < points.length; i += 1){ this.arc(points[i - 1], points[i], color, width, maxStep); }
	}

	arc(a, b, color, width, maxStep = 0.05){
		const d = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
		const n = Math.max(1, Math.ceil(d / maxStep)), s = Math.sin(d);
		let last = a;
		for(let i = 1; i <= n; i += 1){
			let p = b;
			if(i < n && s > 1e-9){ const x = Math.sin((1 - i / n) * d) / s, y = Math.sin(i / n * d) / s; p = [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y]; }
			this.add(last, p, color, width);
			last = p;
		}
	}

	bytes(){ return new Uint8Array(this.buf, 0, this.count * SEGMENT_BYTES); }
}
