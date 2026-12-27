// 导出用的盘面(画布):九宫盘,和叠在户型图上的九宫。数据与屏上同一份,定色亮底。
//   盘上的字在这里就换成界面语言(与屏上同一个分区,同一个词两处同一种说法),量宽也按换好的字量;
//   画的时候由调用方包在 withOriginalScript 里,画布那一层不再换第二遍。译文比中文长:一格里放不下就折行、缩小,不出格。
import { cellsOf, shanSpots, planGrid, planFan, tagAnchors, GONG_DIR } from './boardGeom';
import { GONG_GUA } from '../fengshuiData';
import { INK, SERIF, UI, wrapText } from './reportPage';
import { toDisplayScript } from '../../../utils/scriptMode';

const INKS = { good: INK.good, bad: INK.bad, wang: INK.gold, dim: INK.soft };
const ink = (t, alt = INK.text)=>INKS[t] || alt;
const word = (t)=>toDisplayScript(`${t}`, 'fengshui');
const mainsOf = (cell)=>cell.mains || (cell.main !== undefined && cell.main !== '' ? [{ t: cell.main, tone: cell.tone }] : []);
const fontOf = (p, k = 1)=>`${p.wt} ${p.px * k}px ${p.ff || UI}`;
// 一个词写在一处:超过 max 就缩小字号;回实际写了多宽
function put(ctx, text, x, y, max, p){
	ctx.font = fontOf(p); ctx.fillStyle = p.c;
	const w = ctx.measureText(text).width, k = w > max ? max / w : 1;
	if(k < 1){ ctx.font = fontOf(p, k); }
	ctx.fillText(text, x, y);
	return w * k;
}

// 一格里的字:一行一行自上而下。回 { w, h, draw(x, y) },(x, y) = 这一叠字的正中;opt.maxW / maxH = 这一格放得下多大
function face(ctx, cell, u, opt = {}){
	const maxW = opt.maxW || Infinity, mains = mainsOf(cell), rows = [];
	const texts = (t, p, h)=>{ ctx.font = fontOf(p); wrapText(ctx, t, maxW).forEach((x)=>rows.push({ h, parts: [{ ...p, t: x }] })); };
	if(opt.head){ rows.push({ h: 17 * u, parts: [{ t: word(opt.head), c: INK.soft, wt: 400, px: 12.5 * u }] }); }
	const labelled = mains.some((m)=>m.label);
	if(mains.length){
		const size = (cell.mainSize === 'small' ? opt.small || 24 : (opt.big || 40)) * u;
		rows.push({ h: size * 1.22 + (labelled && !opt.inline ? 15 * u : 0), gap: (opt.inline ? 9 : 16) * u, parts: mains.map((m)=>({ t: word(m.t), c: ink(m.tone), wt: 600, px: size, ff: SERIF, label: m.label ? word(m.label) : '' })) });
	}
	if(cell.sub){ texts(word(cell.sub), { c: INK.soft, wt: 400, px: 14 * u }, 21 * u); }
	if(!opt.brief){
		// 三行以内一行一条;再多就两条并一行(并得下才并),全部写出
		const notes = (cell.lines || []).filter(Boolean).map((l)=>(l.t === undefined ? { t: l } : l)).filter((l)=>l.t).map((l)=>({ t: word(l.t), c: ink(l.tone, INK.soft), wt: 400, px: 13 * u }));
		const wide = (list)=>list.reduce((n, p)=>{ ctx.font = fontOf(p); return n + ctx.measureText(p.t).width; }, 8 * u * (list.length - 1));
		for(let i = 0; i < notes.length;){
			const two = notes.length > 3 ? notes.slice(i, i + 2) : [];
			if(two.length === 2 && wide(two) <= maxW){ rows.push({ h: 19 * u, gap: 8 * u, parts: two }); i += 2; }else{ texts(notes[i].t, notes[i], 19 * u); i += 1; }
		}
	}
	const tag = { wt: 400, px: 12 * u };
	const measure = (r, k)=>{
		r.k = k;
		r.box = r.parts.map((p)=>{ ctx.font = fontOf(tag, k); const l = p.label ? ctx.measureText(p.label).width + (opt.inline ? 2 * u : 0) : 0; ctx.font = fontOf(p, k); const t = ctx.measureText(p.t).width; return { l, t, w: opt.inline ? l + t : Math.max(l, t) }; });
		r.w = r.box.reduce((n, x)=>n + x.w, 0) + (r.gap || 0) * (r.parts.length - 1);
	};
	rows.forEach((r)=>{ measure(r, 1); for(let i = 0; i < 3 && r.w > maxW; i += 1){ measure(r, r.k * maxW / r.w * 0.995); } });
	const h = rows.reduce((a, r)=>a + r.h, 0), w = rows.reduce((a, r)=>Math.max(a, r.w), 0);
	if(opt.maxH && h > opt.maxH && !opt.shrunk){ return face(ctx, cell, u * opt.maxH / h, { ...opt, shrunk: true }); }
	return { w, h, draw(x, y){
		let top = y - h / 2;
		ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
		rows.forEach((r)=>{
			let at = x - r.w / 2;
			r.parts.forEach((p, i)=>{
				const b = r.box[i];
				if(p.label){ ctx.font = fontOf(tag, r.k); ctx.fillStyle = INK.faint; ctx.fillText(p.label, opt.inline ? at : at + (b.w - b.l) / 2, opt.inline ? top + r.h / 2 + 2 * u : top + 7 * u); }
				ctx.font = fontOf(p, r.k); ctx.fillStyle = p.c;
				ctx.fillText(p.t, opt.inline ? at + b.l : at + (b.w - b.t) / 2, top + r.h / 2 + (p.label && !opt.inline ? 7 * u : 0));
				at += b.w + (r.gap || 0);
			});
			top += r.h;
		});
	} };
}
const line = (ctx, x1, y1, x2, y2)=>{ ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
function box(ctx, x, y, w, h, r){
	ctx.beginPath(); ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function paintBoard({ data, view, orient }){
	const S = 1760, u = S / 640, band = 6.4;
	const cv = document.createElement('canvas');
	cv.width = S; cv.height = S;
	const c = cv.getContext('2d');
	c.fillStyle = INK.paper; c.fillRect(0, 0, S, S);
	const B = S * band / 100, cell = (S - 2 * B) / 3;
	c.lineWidth = 1.4 * u; c.strokeStyle = 'rgba(122,84,28,.55)';
	box(c, u, u, S - 2 * u, S - 2 * u, 8 * u); c.stroke();
	c.fillStyle = 'rgba(154,106,37,.05)'; c.fillRect(B + cell, B + cell, cell, cell);
	c.lineWidth = u; c.strokeStyle = INK.line;
	for(let i = 0; i <= 3; i += 1){ line(c, B, B + cell * i, S - B, B + cell * i); line(c, B + cell * i, B, B + cell * i, S - B); }
	shanSpots(orient, view.gXiang, band).forEach((s)=>{
		const role = s.shan === view.zuo ? '坐' : (s.shan === view.xiang ? '向' : '');
		c.textAlign = 'center'; c.textBaseline = 'middle';
		const tint = role ? INK.gold : INK.faint, room = B - 5 * u;
		put(c, word(s.shan), S * s.x / 100, S * s.y / 100 + (role ? 7 * u : 0), room, { wt: role ? 700 : 500, px: 16 * u, ff: SERIF, c: tint });
		if(role){ put(c, word(role), S * s.x / 100, S * s.y / 100 - 9 * u, room, { wt: 400, px: 11 * u, c: tint }); }
	});
	cellsOf(orient, view.gXiang).forEach(({ gong, r, c: col })=>{
		const x = B + cell * col, y = B + cell * r, mid = gong === 5;
		const d = mid ? (data.center || {}) : ((data.cells || {})[gong] || {});
		if(!mid && d.mains && (d.tone === 'good' || d.tone === 'bad')){ c.lineWidth = 1.6 * u; c.strokeStyle = d.tone === 'good' ? 'rgba(24,119,63,.5)' : 'rgba(178,51,39,.5)'; c.strokeRect(x + 1.6 * u, y + 1.6 * u, cell - 3.2 * u, cell - 3.2 * u); }
		if(!mid){
			c.textAlign = 'left'; c.textBaseline = 'middle';
			const w = put(c, word(GONG_DIR[gong]), x + 10 * u, y + 17 * u, cell * 0.45, { wt: 500, px: 14 * u, c: INK.soft });
			const w2 = put(c, word(GONG_GUA[gong]), x + 15 * u + w, y + 17 * u, cell * 0.25, { wt: 400, px: 13 * u, c: INK.faint });
			if(gong === view.gZuo || gong === view.gXiang){ c.textAlign = 'right'; put(c, word(gong === view.gZuo ? '坐方' : '向方'), x + cell - 10 * u, y + 17 * u, cell - w - w2 - 32 * u, { wt: 400, px: 13 * u, c: INK.gold }); }
		}
		face(c, d, u, { maxW: cell - 22 * u, maxH: cell - (mid ? 16 : 40) * u }).draw(x + cell / 2, y + cell / 2 + (mid ? 0 : 10 * u));
	});
	return cv;
}

export function paintOverlay({ data, plan, img, north, opts }){
	const w0 = plan.w || img.width, h0 = plan.h || img.height;
	const k = Math.max(1, Math.min(3, 1600 / Math.max(w0, h0))), u = Math.max(w0, h0) * k / 700;
	const rect = plan.rect || { x: 0, y: 0, w: w0, h: h0, rotation: 0 };
	const cells = data.cells || {};
	const probe = document.createElement('canvas').getContext('2d');
	const tags = tagAnchors(rect, north, opts.planSplit).map((t)=>{
		const d = cells[t.gong] || {}, tone = d.tone === 'good' || d.tone === 'bad' ? d.tone : '';
		const f = face(probe, d, u, { head: GONG_DIR[t.gong], brief: true, inline: true, big: 25, small: 18, maxW: 176 * u });
		const w = Math.max(56 * u, f.w + 18 * u), h = f.h + 9 * u;
		return { d, tone, head: GONG_DIR[t.gong], w, h, x: t.at[0] * k + t.dir[0] * (w / 2 + 13 * u), y: t.at[1] * k + t.dir[1] * (h / 2 + 13 * u) };
	});
	const pad = 14 * u;
	const l = Math.min(0, ...tags.map((t)=>t.x - t.w / 2 - pad)), r = Math.max(w0 * k, ...tags.map((t)=>t.x + t.w / 2 + pad));
	const top = Math.min(0, ...tags.map((t)=>t.y - t.h / 2 - pad)), bot = Math.max(h0 * k, ...tags.map((t)=>t.y + t.h / 2 + pad));
	const cv = document.createElement('canvas');
	cv.width = Math.round(r - l); cv.height = Math.round(bot - top);
	const c = cv.getContext('2d');
	c.fillStyle = INK.paper; c.fillRect(0, 0, cv.width, cv.height);
	c.translate(-l, -top);
	c.drawImage(img, 0, 0, w0 * k, h0 * k);
	c.lineJoin = 'round';
	(opts.planSplit === 'fan' ? planFan(rect, north) : planGrid(rect, north)).forEach((p)=>{
		const d = p.gong === 5 ? {} : (cells[p.gong] || {});
		c.beginPath(); p.poly.forEach((q, i)=>(i ? c.lineTo(q[0] * k, q[1] * k) : c.moveTo(q[0] * k, q[1] * k))); c.closePath();
		if(d.tone === 'good'){ c.fillStyle = `rgba(31,138,76,${(opts.planAlpha * 0.36).toFixed(3)})`; c.fill(); }
		if(d.tone === 'bad'){ c.fillStyle = `rgba(192,57,43,${(opts.planAlpha * 0.32).toFixed(3)})`; c.fill(); }
		c.strokeStyle = '#a87a36'; c.lineWidth = 1.2 * u; c.stroke();
	});
	if(opts.planMarks){
		(plan.markers || []).forEach((m)=>{
			const x = m.x * k, y = m.y * k, full = word(m.label || m.short), name = /[A-Za-z]/.test(full) ? full : word(m.short);   // 与屏上那张图一样:拉丁字母的写全名,汉字的写一两个字
			c.font = `600 ${11 * u}px ${UI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
			const w = Math.max(20 * u, c.measureText(name).width + 10 * u);
			box(c, x - w / 2, y - 10 * u, w, 20 * u, 10 * u); c.fillStyle = m.color; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = u; c.stroke();
			c.fillStyle = '#fff'; c.fillText(name, x, y);
		});
	}
	const plate = (x, y, w, h, tone, f)=>{ box(c, x - w / 2, y - h / 2, w, h, 7 * u); c.fillStyle = INK.paper; c.fill(); c.strokeStyle = tone === 'good' ? 'rgba(24,119,63,.55)' : (tone === 'bad' ? 'rgba(178,51,39,.55)' : INK.line); c.lineWidth = u; c.stroke(); f.draw(x, y); };
	if(data.center && (data.center.main || data.center.mains || data.center.sub)){
		const f = face(c, data.center, u, { brief: true, inline: true, big: 20, small: 16, maxW: 150 * u });
		plate((rect.x + rect.w / 2) * k, (rect.y + rect.h / 2) * k, f.w + 16 * u, f.h + 8 * u, '', f);
	}
	tags.forEach((t)=>plate(t.x, t.y, t.w, t.h, t.tone, face(c, t.d, u, { head: t.head, brief: true, inline: true, big: 25, small: 18, maxW: 176 * u })));
	return cv;
}
