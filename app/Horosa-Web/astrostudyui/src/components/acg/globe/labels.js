// 地球仪 · 画布上的点与字:出生地、落点、星下点、交叉点,线上的星符,放大后的城市名。按重要程度依次放,放不下就让位。
import * as AstroConst from '../../../constants/AstroConst';
import { bodyGlyph } from '../../../utils/acgLineModel';
import { toDisplayScript } from '../../../utils/scriptMode';
import { unitOf } from '../../../utils/acgGeometry';

const UI = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Helvetica Neue", sans-serif';
const EDGE = 0.5;                                                              // 星符贴在离球边约 0.86 半径处:那里朝着人的分量是 0.5
const TOP = 26, SIDE = 26, BOTTOM = 26;

// 圆角长方形(旧系统的画布没有现成的 roundRect)
function slab(c, x, y, w, h, r){
	c.beginPath();
	c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
	c.closePath();
}
const hits = (a, b)=>a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export class GlobeLabels{
	constructor(ctx){ this.ctx = ctx; this.last = new Map(); this.widths = new Map(); this.stamp = 0; }

	// 换字体、换语言后:量过的字宽作废
	reset(){ this.widths.clear(); this.stamp += 1; }

	width(font, text){
		const k = `${font}|${text}`;
		let w = this.widths.get(k);
		if(w === undefined){ this.ctx.font = font; w = this.ctx.measureText(text).width; this.widths.set(k, w); }
		return w;
	}

	free(r){ return !this.rects.some((x)=>hits(x, r)); }

	// 圆角底片 + 一行字;放不下返回 false
	chip(x, y, parts, { force = false, alpha = 1, pad = 5, h = 19, bare = false } = {}){
		const c = this.ctx, T = this.tone;
		let w = 0;
		parts.forEach((p)=>{ p.w = this.width(p.font, p.text); w += p.w + (p.gap || 0); });
		const r = [x - w / 2 - pad, y - h / 2, x + w / 2 + pad, y + h / 2];
		if(r[0] < 3 || r[1] < 3 || r[2] > this.view.width - this.view.inset - 3 || r[3] > this.view.height - 3){ if(!force){ return false; } }
		if(!force && !this.free([r[0] - 2, r[1] - 2, r[2] + 2, r[3] + 2])){ return false; }
		this.rects.push(r);
		c.globalAlpha = alpha;
		if(!bare){ c.fillStyle = T.chip; slab(c, r[0], r[1], r[2] - r[0], h, 5); c.fill(); }
		c.textAlign = 'left'; c.textBaseline = 'middle';
		let at = x - w / 2;
		parts.forEach((p)=>{ at += p.gap || 0; c.font = p.font; c.fillStyle = p.color; c.fillText(p.text, at, y + (p.dy || 0)); at += p.w; });
		c.globalAlpha = 1;
		return true;
	}

	// 一条线上放标签的候选处:线从球边那一圈(或画面边)里穿过去的地方;整段都在里面的取中间
	spots(line, edge = EDGE){
		const { view } = this, m = view.matrix, d = line.dirs, n = d.length / 3, R = view.radius, right = view.width - view.inset - SIDE, bottom = view.height - BOTTOM, out = [];
		let px = 0, py = 0, pe = 0, was = false, run = -1, longest = [0, -1];
		for(let i = 0; i < n; i += 1){
			const a = d[i * 3], b = d[i * 3 + 1], e = d[i * 3 + 2];
			const x = view.cx + (m[0] * a + m[1] * b + m[2] * e) * R, y = view.cy - (m[3] * a + m[4] * b + m[5] * e) * R, z = m[6] * a + m[7] * b + m[8] * e;
			const inside = z > edge && x > SIDE && x < right && y > TOP && y < bottom;
			if(inside && run < 0){ run = i; if(i){ out.push([x, y, e]); } }
			if(!inside && was){ out.push([px, py, pe]); }
			if(run >= 0 && (!inside || i === n - 1)){ if(i - run > longest[0]){ longest = [i - run, (run + i) >> 1]; } run = -1; }
			px = x; py = y; pe = e; was = inside;
		}
		if(longest[1] >= 0){ [0, 0.24, -0.24].forEach((k)=>{ const i = Math.round(longest[1] + k * longest[0]) * 3, u = [d[i], d[i + 1], d[i + 2]], p = view.toScreen(u); out.push([p[0], p[1], u[2]]); }); }
		return out;
	}

	// 上端偏好:中天标在上、天底标在下,升落按离球心远近,免得同一颗星的四个符挤在一处
	order(list, angle){
		const cy = this.view.cy, polar = (p)=>(Math.abs(p[2]) > 0.88 ? 9999 : 0);      // 六十多度以上经线挤成一束,能不放就不放
		const score = angle === 'mc' ? (p)=>p[1] + polar(p) : (angle === 'ic' ? (p)=>polar(p) - p[1] : (p)=>polar(p) - Math.abs(p[1] - cy));
		const ends = Math.max(0, list.length - 3);
		return list.slice(0, ends).sort((a, b)=>score(a) - score(b)).concat(list.slice(ends)).sort((a, b)=>polar(a) - polar(b));
	}

	lineLabel(line, parts, alpha, opts){
		let list = this.order(this.spots(line), line.item.angle);
		const key = line.item.id;
		if(!list.length && opts && opts.rim){ list = this.order(this.spots(line, -0.04), line.item.angle); }      // 选中的星正好整条线压在球边:标在边上,不然看不出左升右落
		if(!list.length){ return false; }
		// 上一帧用第几个候选,这一帧先试它:转动时标签不来回跳
		const at = this.last.get(key), tries = at !== undefined && at < list.length ? [at].concat(list.map((_, i)=>i).filter((i)=>i !== at)) : list.map((_, i)=>i);
		for(let i = 0; i < tries.length; i += 1){ const p = list[tries[i]]; if(this.chip(p[0], p[1], parts, { ...opts, alpha })){ this.last.set(key, tries[i]); return true; } }
		return false;
	}

	dot(x, y, r, fill, stroke, width){ const c = this.ctx; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); if(fill){ c.fillStyle = fill; c.fill(); } if(stroke){ c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); } }

	// s = { set(线段集), tone, colors, picked, zeniths, birth, marker, cities, showLabels, hover }
	draw(view, s){
		const c = this.ctx, T = this.tone = s.tone;
		this.view = view; this.rects = (s.blocked || []).slice();
		c.clearRect(0, 0, view.width, view.height);
		c.save();
		c.globalAlpha = 1;
		const seen = (lat, lon)=>{ const p = view.toScreen(unitOf(lat, lon)); return p[2] > 0.015 ? p : null; };
		const dim = (body)=>(s.picked && body !== s.picked ? 0.26 : 1);

		// 交叉点、食甚点
		s.set.points.forEach((it)=>{
			if(it.mark === 'zenith'){ return; }
			const p = seen(it.at.lat, it.at.lon);
			if(!p){ return; }
			c.globalAlpha = it.opacity * (s.picked ? 0.3 : 1) * Math.min(1, p[2] * 5);
			if(it.mark === 'crossing'){ const k = it.size; c.beginPath(); c.moveTo(p[0], p[1] - k); c.lineTo(p[0] + k, p[1]); c.lineTo(p[0], p[1] + k); c.lineTo(p[0] - k, p[1]); c.closePath(); c.fillStyle = it.color; c.fill(); }
			else { this.dot(p[0], p[1], 4.5, it.color, T.halo, 1.5); }
		});
		c.globalAlpha = 1;

		// 星下点:这一刻这颗星正在它头顶。整张图的主角,先画点,名字随后按次序放
		const near = [];
		s.zeniths.forEach((z)=>{
			const p = seen(z.lat, z.lon);
			if(!p){ return; }
			const a = dim(z.body) * Math.min(1, p[2] * 6), big = z.body === s.picked;
			c.globalAlpha = a * 0.3; this.dot(p[0], p[1], big ? 10 : 8, z.color);
			c.globalAlpha = a; this.dot(p[0], p[1], big ? 4.6 : 3.8, z.color, T.halo, 1.2);
			if(z.oob){ this.dot(p[0], p[1], big ? 12.5 : 10.5, null, z.color, 1); }
			c.globalAlpha = 1;
			this.rects.push([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7]);
			near.push({ z, p, a });
		});

		// 出生地
		if(s.birth){
			const p = seen(s.birth.lat, s.birth.lon);
			if(p){
				this.dot(p[0], p[1], 4.2, T.home, T.halo, 2);
				this.rects.push([p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6]);
				if(s.showLabels && s.birth.name){ this.beside(p, s.birth.name, `600 12px ${UI}`, T.ink); }
			}
		}
		if(s.marker){
			const p = seen(s.marker.lat, s.marker.lon);
			if(p){
				this.dot(p[0], p[1], 6.5, null, T.pin, 2.2);
				c.strokeStyle = T.pin; c.lineWidth = 1.4; c.beginPath(); [[-11, -3], [3, 11]].forEach(([a, b])=>{ c.moveTo(p[0] + a, p[1]); c.lineTo(p[0] + b, p[1]); c.moveTo(p[0], p[1] + a); c.lineTo(p[0], p[1] + b); }); c.stroke();
				this.rects.push([p[0] - 11, p[1] - 11, p[0] + 11, p[1] + 11]);
			}
		}
		if(s.showLabels){
			const sorted = (list, body)=>list.slice().sort((a, b)=>s.rank(body(a)) - s.rank(body(b)));
			sorted(near, (q)=>q.z.body).forEach(({ z, p, a })=>{
				const part = { font: `17px ${AstroConst.AstroFont}`, text: bodyGlyph(z.body), color: z.color };
				const w = this.width(part.font, part.text) / 2 + 13;
				[[w, 0], [-w, 0], [0, -20], [0, 20]].some(([dx, dy])=>this.chip(p[0] + dx, p[1] + dy, [{ ...part }], { alpha: a, pad: 3, h: 20 }));
			});
			const named = s.set.lines.filter((l)=>l.item.label), mains = named.filter((l)=>!l.item.label.kind);
			sorted(mains, (l)=>l.item.body).forEach((l)=>{
				if(s.picked && l.item.body !== s.picked){ return; }
				this.lineLabel(l, [{ font: `14px ${AstroConst.AstroFont}`, text: l.item.label.glyph, color: l.item.color }], 1, { rim: !!s.picked });
			});
			if(!s.picked){ named.filter((l)=>l.item.label.kind).forEach((l)=>this.lineLabel(l, [{ font: `11px ${UI}`, text: toDisplayScript(l.item.label.text), color: l.item.color }], 1, { h: 17 })); }
		}
		// 城市:放大以后才出,只为认得出这是哪里
		if(view.zoom >= 1.5){
			const font = `11.5px ${UI}`;
			c.globalAlpha = Math.min(1, (view.zoom - 1.5) * 5);
			(s.cities || []).forEach((city)=>{
				const p = seen(city.lat, city.lon);
				if(!p || p[2] < 0.25 || p[0] < 0 || p[1] < 0 || p[0] > view.width || p[1] > view.height){ return; }
				const w = this.width(font, city.name), r = [p[0] - 3, p[1] - 8, p[0] + 9 + w, p[1] + 8];
				if(!this.free(r)){ return; }
				this.rects.push(r);
				this.dot(p[0], p[1], 1.7, T.muted);
				c.font = font; c.fillStyle = T.muted; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(city.name, p[0] + 6, p[1] + 0.5);
			});
			c.globalAlpha = 1;
		}
		c.restore();
	}

	// 点旁边的名字:右、左、上、下依次试
	beside(p, text, font, color){
		const w = this.width(font, text) / 2 + 13;
		return [[w, 0], [-w, 0], [0, -17], [0, 17]].some(([dx, dy])=>this.chip(p[0] + dx, p[1] + dy, [{ font, text, color }], { h: 18 }));
	}
}
