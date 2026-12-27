// 天文馆 · 名牌:每个名字连同托底的暗影只画一次,存在一张大画布上,之后每一帧只贴图;出现与消失用淡入淡出,不闪。
// 逐字现画带暗影的字,在两倍屏上一帧要好几毫秒,转动天空时就会顿。

const WIDE = 2048, TALL = 2048, FADE = 0.18, BUDGET = 4;                    // BUDGET:一帧里最多花几毫秒画新名字

export class LabelSheet{
	constructor(){ this.canvas = null; this.dpr = 0; this.clear(); }

	clear(){ this.map = new Map(); this.x = 0; this.y = 0; this.row = 0; if(this.canvas){ this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, WIDE, TALL); } }

	ready(dpr){
		if(!this.canvas){ this.canvas = document.createElement('canvas'); this.canvas.width = WIDE; this.canvas.height = TALL; this.ctx = this.canvas.getContext('2d'); }
		if(this.dpr !== dpr){ this.dpr = dpr; this.clear(); }
	}

	// 量字宽(按字样与内容记住,量一次就够)
	width(text, font, spacing){
		const k = `${font}|${spacing || 0}|${text}`, hit = this.widths && this.widths.get(k);
		if(hit !== undefined){ return hit; }
		if(!this.widths || this.widths.size > 6000){ this.widths = new Map(); }
		const c = this.ctx;
		c.font = font;
		if('letterSpacing' in c){ c.letterSpacing = `${spacing || 0}px`; }
		const w = c.measureText(text).width;
		this.widths.set(k, w);
		return w;
	}

	peek(it){ return this.map.get(keyOf(it)) || null; }

	// 某个名字的贴图:{ x, y, w, h(设备像素), ox, oy(字的左端与中线在贴图里的位置) }
	get(it, w){
		const k = keyOf(it), hit = this.map.get(k);
		if(hit){ return hit; }
		const d = this.dpr, pad = Math.ceil((it.blur + 2) * d), W = Math.min(WIDE, Math.ceil(w * d) + pad * 2), H = Math.ceil(it.size * 1.5 * d) + pad * 2;
		if(this.x + W > WIDE){ this.x = 0; this.y += this.row; this.row = 0; }
		if(this.y + H > TALL){ this.clear(); this.full = true; }
		const s = { x: this.x, y: this.y, w: W, h: H, ox: pad, oy: H / 2 }, c = this.ctx;
		this.x += W; this.row = Math.max(this.row, H);
		c.setTransform(d, 0, 0, d, 0, 0);
		c.font = it.font;
		if('letterSpacing' in c){ c.letterSpacing = `${it.spacing || 0}px`; }
		c.textBaseline = 'middle'; c.textAlign = 'left';
		const tx = (s.x + s.ox) / d, ty = (s.y + s.oy) / d;
		c.shadowColor = it.shade; c.shadowBlur = it.blur * d;
		if(it.soft){ c.fillStyle = 'rgba(0,0,0,0.75)'; c.fillText(it.text, tx, ty); c.fillText(it.text, tx, ty); c.shadowBlur = 0; }
		c.fillStyle = it.color;
		c.fillText(it.text, tx, ty);
		c.shadowBlur = 0; c.shadowColor = 'transparent';
		this.map.set(k, s);
		return s;
	}
}

const keyOf = (it)=>`${it.look}|${it.color}|${it.shade}|${it.text}`;

// 哪些名字画、画多浓。已经在画面上的优先留着,换来换去才不会一闪一闪
export class LabelStage{
	constructor(){ this.sheet = new LabelSheet(); this.live = new Map(); this.at = 0; this.moving = false; }

	forget(){ this.live.clear(); this.sheet.clear(); if(this.sheet.widths){ this.sheet.widths.clear(); } }

	// items:{ key, under(挂在哪个名字下面:那个没画,它也不画), x, y, dx, dy, text, font, size, spacing, align, pr, keep, alpha, color, shade, blur, soft, clampIn, plate }
	draw(ctx, items, { taken, width, height, dpr, now, calm, still, whole }){
		const sheet = this.sheet, dt = this.at ? Math.min(0.1, (now - this.at) / 1000) : 1, step = calm ? 1 : dt / FADE;
		this.at = now;
		sheet.ready(dpr);
		items.forEach((it)=>{ it.was = it.key ? this.live.get(it.key) : undefined; it.rank = it.pr - (it.was ? 0.75 : 0); });
		items.sort((a, b)=>a.rank - b.rank);
		const next = new Map(), show = [], shown = new Set();
		let busy = false;
		items.forEach((it)=>{
			const w = sheet.width(it.text, it.font, it.spacing), h = it.size + 3, al = it.align || 'center';
			let x = it.x + (it.dx || 0), y = it.y + (it.dy || 0);
			if(al === 'center'){ x -= w / 2; } else if(al === 'right'){ x -= w; }
			if(it.clampIn){ x = Math.max(6, Math.min(width - w - 6, x)); y = Math.max(10, Math.min(height - 10, y)); }
			const box = [x - 3, y - h / 2, x + w + 3, y + h / 2];
			const fits = (it.keep || !it.under || shown.has(it.under)) && (it.keep || !taken.some((t)=>box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]));
			if(fits){ taken.push(box); shown.add(it.key); }
			let a = 1;
			if(it.key){
				const before = it.was === undefined ? (this.live.size ? 0 : 1) : it.was;
				a = fits ? Math.min(1, before + step) : Math.max(0, before - step);
				if(a > 0){ next.set(it.key, a); }
				if(a !== (fits ? 1 : 0)){ busy = true; }
			} else if(!fits){ a = 0; }
			if(a <= 0){ return; }
			it.w = w; it.left = x; it.mid = y; it.a = a * (it.alpha === undefined ? 1 : it.alpha);
			show.push(it);
		});
		this.live = next;
		// 先把没画过的都画进大画布,再一起贴:边画边贴会让显卡来回倒腾整张图。
		// 一下子来了几百个新名字(打开全部星官):这一帧画不完的下一帧接着画,画好一个淡入一个
		const t0 = performance.now();
		show.forEach((it)=>{
			it.pic = sheet.peek(it);
			if(it.pic){ return; }
			if(!whole && it.key && performance.now() - t0 > BUDGET){ next.set(it.key, 0.001); busy = true; return; }
			it.pic = sheet.get(it, it.w);
		});
		if(sheet.full){ sheet.full = false; show.forEach((it)=>{ if(it.pic){ it.pic = sheet.get(it, it.w); } }); }
		show.forEach((it)=>{
			const s = it.pic;
			if(!s){ return; }
			if(it.plate){ ctx.globalAlpha = it.a; ctx.fillStyle = 'rgba(16,14,12,0.86)'; ctx.fillRect(it.left - 9, it.mid - it.size / 2 - 6, it.w + 18, it.size + 12); }
			ctx.globalAlpha = it.a;
			let x = it.left - s.ox / dpr, y = it.mid - s.oy / dpr;
			if(still){ x = Math.round(x * dpr) / dpr; y = Math.round(y * dpr) / dpr; }      // 停下来时对齐到整像素,字最锐;动着时不取整,否则一格一格跳
			ctx.drawImage(sheet.canvas, s.x, s.y, s.w, s.h, x, y, s.w / dpr, s.h / dpr);
		});
		ctx.globalAlpha = 1;
		return busy;
	}
}
