// 浑天仪 · 画布上的字:一帧里先把要写的都记下,最后按轻重排 —— 重的先占位,压着别的字就换边,实在没地方(且不是非写不可)就不写。
// 字下垫一小片柔和的底色让它读得清,不描边。字宽记在表里,换语言、换字体后清掉。
import { AstroChartFont } from '../../../constants/AstroConst';
import { rareSafeCanvasText } from '../../../utils/rareChars';
import { toDisplayScript } from '../../../utils/scriptMode';

export const SCOPE = 'planetarium';      // 天上的词(天顶、黄道、北斗 …)照天文馆那一套说法,不照星盘的四轴叫法
export const GLYPH_FONT = AstroChartFont;
export const AROUND = [[1, 0], [-1, 0], [0, -1.05], [0, 1.05], [0.8, -1], [-0.8, -1], [0.8, 1], [-0.8, 1], [1.5, 0], [-1.5, 0], [0, -2.1], [0, 2.1], [1.2, -1.9], [-1.2, -1.9], [1.2, 1.9], [-1.2, 1.9]];
export const ABOVE = [[0, -1.6], [0, 1.6], [1.1, 0], [-1.1, 0]];

const CELL = 64;

function padSprite(rgb){
	const c = document.createElement('canvas');
	c.width = 96; c.height = 48;
	const g = c.getContext('2d');
	// 中间实、四边化开:横竖各一道渐变相乘
	const x = g.createLinearGradient(0, 0, 96, 0), y = g.createLinearGradient(0, 0, 0, 48);
	[[0, 0], [0.16, 0.75], [0.3, 1], [0.7, 1], [0.84, 0.75], [1, 0]].forEach(([o, a])=>{ x.addColorStop(o, `rgba(${rgb}, ${a})`); });
	[[0, 0], [0.24, 0.75], [0.42, 1], [0.58, 1], [0.76, 0.75], [1, 0]].forEach(([o, a])=>{ y.addColorStop(o, `rgba(0, 0, 0, ${a})`); });
	g.fillStyle = x; g.fillRect(0, 0, 96, 48);
	g.globalCompositeOperation = 'destination-in';
	g.fillStyle = y; g.fillRect(0, 0, 96, 48);
	return c;
}

export class LabelBoard{
	constructor(){
		this.list = [];
		this.boxes = [];
		this.words = new Map();
		this.widths = new Map();
		this.grid = new Map();
		this.serif = 'serif';
		this.ui = 'sans-serif';
		this.pads = new Map();
		this.padScale = 1;               // 天亮时字下的底色收淡
	}

	setFonts(serif, ui){ if(serif !== this.serif || ui !== this.ui){ this.serif = serif; this.ui = ui; this.widths.clear(); } }

	forget(){ this.words.clear(); this.widths.clear(); }

	say(text){
		let s = this.words.get(text);
		if(s === undefined){ s = rareSafeCanvasText(toDisplayScript(text, SCOPE)); if(this.words.size > 4000){ this.words.clear(); } this.words.set(text, s); }
		return s;
	}

	fontOf(run){ return `${run.bold ? '600 ' : ''}${run.px}px ${run.glyph ? GLYPH_FONT : (run.num ? this.ui : this.serif)}`; }

	widthOf(ctx, run){
		const key = `${run.glyph ? 'g' : (run.num ? 'n' : 's')}${run.bold ? 'b' : ''}${run.px}|${run.t}`;
		let w = this.widths.get(key);
		if(w === undefined){ ctx.font = this.fontOf(run); w = ctx.measureText(run.t).width; if(this.widths.size > 6000){ this.widths.clear(); } this.widths.set(key, w); }
		return w;
	}

	begin(w, h){ this.w = w; this.h = h; this.list.length = 0; this.boxes.length = 0; this.grid.clear(); this.placed = []; }

	/** 占住一块:这里不写字 */
	block(x0, y0, x1, y1){
		const b = [x0, y0, x1, y1];
		this.boxes.push(b);
		for(let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1){ for(let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j += 1){ const k = i * 4096 + j, l = this.grid.get(k); if(l){ l.push(b); } else { this.grid.set(k, [b]); } } }
	}

	free(x0, y0, x1, y1){
		for(let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1){
			for(let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j += 1){
				const l = this.grid.get(i * 4096 + j);
				if(l && l.some((b)=>x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])){ return false; }
			}
		}
		return true;
	}

	/**
	 * 记一块字。runs = [{ t, px, color, glyph, num, bold }](同一行接着写);at = 候选锚点 [[x, y], …];
	 * spots = 相对锚点往哪边放(单位:半宽 / 半高);gap = 与锚点多留多少;must = 没地方也写;ref = 点到它算点了谁;once = 同名只写一次;avoid(x, y, 半高) = 这里不要写
	 */
	add(runs, at, o){ this.list.push({ runs: Array.isArray(runs) ? runs : [runs], at, pri: 0, alpha: 1, spots: null, gap: 0, must: false, ref: null, once: null, pad: 0.62, ...o }); }

	flush(ctx, pal){
		const done = new Set();
		this.list.sort((a, b)=>b.pri - a.pri);
		if(!this.pads.has(pal.pad)){ this.pads.set(pal.pad, padSprite(pal.pad)); }
		const pad = this.pads.get(pal.pad);
		ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
		this.list.forEach((g)=>{
			if(g.once && done.has(g.once)){ return; }
			let w = 0, px = 0;
			g.runs.forEach((r)=>{ if(!r.glyph && !r.num && !r.said){ r.t = this.say(r.t); r.said = true; } r.w = this.widthOf(ctx, r); w += r.w + (r.gap || 0); px = Math.max(px, r.px); });
			const hw = w / 2 + 2, hh = px * 0.58 + 1, spots = g.spots || [[0, 0]];
			let hit = null;
			for(let a = 0; a < g.at.length && !hit; a += 1){
				for(let i = 0; i < spots.length; i += 1){
					const s = spots[i], x = g.at[a][0] + s[0] * (hw + g.gap), y = g.at[a][1] + s[1] * (hh + g.gap);
					if(x - hw < 1 || y - hh < 1 || x + hw > this.w - 1 || y + hh > this.h - 1){ continue; }
					if(g.avoid && g.avoid(x, y, hh)){ continue; }
					if(this.free(x - hw, y - hh, x + hw, y + hh)){ hit = [x, y]; break; }
				}
			}
			if(!hit){
				if(!g.must){ return; }
				const s = spots[0];
				hit = [g.at[0][0] + s[0] * (hw + g.gap), g.at[0][1] + s[1] * (hh + g.gap)];
			}
			else { this.block(hit[0] - hw, hit[1] - hh, hit[0] + hw, hit[1] + hh); }
			if(g.once){ done.add(g.once); }
			let x = hit[0] - w / 2;
			const y = hit[1];
			if(g.pad){ ctx.globalAlpha = Math.max(g.alpha, 0.9) * g.pad * this.padScale; ctx.drawImage(pad, hit[0] - hw - 7, y - hh - 5, hw * 2 + 14, hh * 2 + 10); }
			g.runs.forEach((r)=>{ ctx.globalAlpha = g.alpha * (r.alpha === undefined ? 1 : r.alpha); ctx.fillStyle = r.color; ctx.font = this.fontOf(r); x += r.gap || 0; ctx.fillText(r.t, x, y + (r.glyph ? r.px * 0.03 : 0)); x += r.w; });
			if(g.ref){ this.placed.push([hit[0] - hw, hit[1] - hh, hit[0] + hw, hit[1] + hh, g.ref]); }
		});
		ctx.globalAlpha = 1;
	}

	/** 某点压着哪块字 */
	at(x, y){ for(let i = this.placed.length - 1; i >= 0; i -= 1){ const b = this.placed[i]; if(x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]){ return b[4]; } } return null; }
}
