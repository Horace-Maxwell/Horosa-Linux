// 风水纳气盘引擎 · 画布绘制:户型图、房屋框、包住房子的圆盘(或罗盘图片)、门向、标记、正在画的那条线
// 从 fengshuiEngine.js 按职责拆出的 FengShuiEngine 方法:this 仍是 FengShuiEngine 实例,门面里 mixinMethods(FengShuiEngine, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
//
// 屏上和导出走同一个 paintScene:差别只在三处 —— 墨色(屏上跟主题,导出固定亮底)、字号倍数(导出按图的原始像素放大)、看不看得见的范围。
import { GUA_8 } from '../baguaCore';
import { currentAppearance, APPEARANCE_DARK } from '../../../utils/appearance';
import { isUiEnglish, isUiPhraseMode } from '../../../utils/uiEnglish';
import { toDisplayScript } from '../../../utils/scriptMode';
import { SECTORS, DISK_SKINS } from './constants';

export const BAND = 30;        // 外圈一环的宽(屏上像素)
const PAD_FACING = 26;         // 外圈外面给门向标签留的位置
const UI_FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif';
const SERIF = UI_FONT;
const RAD = Math.PI / 180;

// 气位暖、水位冷:两种底色各配一套字色(亮底 / 暗底)
const TONES = {
	light: { wind: '#a63f28', water: '#24577f', good: '#18773f', bad: '#c0392b', gold: '#9a6a25', windFill: '176,66,44', waterFill: '44,96,138', goodFill: '24,119,63', badFill: '192,57,43', goldFill: '184,134,47', facing: '#a63f28', image: '' },
	dark: { wind: '#f0a18d', water: '#a3cbe8', good: '#66c486', bad: '#ff8d85', gold: '#f2cf91', windFill: '214,96,70', waterFill: '72,132,180', goodFill: '56,160,96', badFill: '222,84,72', goldFill: '216,173,99', facing: '#a63f28', image: '#dccfb4' },
};
// 导出:定色亮底
export const PAPER_INK = Object.freeze({ ...TONES.light, dark: false, text: '#2b2620', soft: '#5f584c', line: '#9a6a25', panel: '#fdfbf6', rule: 'rgba(154,106,37,.5)' });

// 屏上的墨色:从画布所在处读主题令牌
export function inkNow(canvas) {
	const dark = currentAppearance() === APPEARANCE_DARK;
	const cs = canvas && typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(canvas) : null;
	const read = (name, alt) => { const v = cs ? `${cs.getPropertyValue(name) || ''}`.trim() : ''; return v && !/var\(|color-mix/.test(v) ? v : alt; };
	return {
		...(dark ? TONES.dark : TONES.light), dark,
		text: read('--horosa-text', dark ? '#ede6d8' : PAPER_INK.text), soft: read('--horosa-text-soft', dark ? '#cfc6b6' : PAPER_INK.soft),
		line: read('--horosa-accent', dark ? '#e7bd75' : PAPER_INK.line), panel: read('--horosa-surface-solid', dark ? '#161410' : PAPER_INK.panel),
		rule: read('--horosa-border-strong', PAPER_INK.rule),
	};
}

const midOf = (s) => { const m = s.start > s.end ? (s.start + s.end + 360) / 2 : (s.start + s.end) / 2; return m % 360; };
const dirName = (s) => s.name.replace(/\(.\)/, '');
const guaName = (s) => (s.name.match(/\((.)\)/) || [])[1] || '';
export const guaOfSector = (s) => GUA_8.find((g) => g.gua === guaName(s)) || null;

function roundRect(ctx, x, y, w, h, r) {
	const k = Math.max(0, Math.min(r, w / 2, h / 2));
	ctx.beginPath();
	ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k);
	ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}

// 从 (cx, cy) 沿某方向(图上角度,上为 0、顺时针)走到方框边;方框以原点为中心、半宽 hw 半高 hh
export function rayToBox(cx, cy, deg, hw, hh) {
	const dx = Math.sin(deg * RAD), dy = -Math.cos(deg * RAD);
	const tx = dx > 1e-9 ? (hw - cx) / dx : (dx < -1e-9 ? (-hw - cx) / dx : Infinity);
	const ty = dy > 1e-9 ? (hh - cy) / dy : (dy < -1e-9 ? (-hh - cy) / dy : Infinity);
	const t = Math.min(tx, ty);
	return { t, x: cx + dx * t, y: cy + dy * t };
}

// 圆环上的一段字怎么转:上半圈字头朝外,下半圈字头朝里,左右两边(中文)竖着一个字一个字往下写
export function ringTurn(deg, upright) {
	const a = ((deg % 360) + 360) % 360;
	const side = (a > 60 && a < 120) || (a > 240 && a < 300);
	if (side && upright) return { stack: true, rot: a < 180 ? a - 90 : a - 270, step: a < 180 ? 1 : -1 };
	const low = a > 90 && a < 270;
	return { stack: false, rot: low ? a - 180 : a, step: low ? -1 : 1 };
}

export const drawMethods = {
	// ── 绘制 ───────────────────────────────────────────────────
	drawAll() {
		const { ctx, canvas } = this;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		this.hits = {};
		if (!this.imgLoaded) return;
		this.paintScene(ctx, this.getCombinedScale(), this.viewOffset, { ink: inkNow(canvas), vs: 1, view: this.viewBox(), hits: this.hits });
	},

	// 图、框、盘、门向、标记依次画上;opt.view 给了才把画到外面去的方位字拉回看得见的地方
	paintScene(ctx, sf, off, opt) {
		const { ink } = opt;
		this.inEnglish = isUiEnglish();
		const phrases = isUiPhraseMode();
		this.say = phrases ? (t) => toDisplayScript(t, 'fengshui') : (t) => t;   // 画布上的字不会自己按词换,英文、日文在这里先换好
		this.inPhrases = phrases;
		const w = this.img.width * sf, h = this.img.height * sf;
		ctx.save();
		ctx.imageSmoothingEnabled = true;
		const g = ink.image && this.rect.active && this.getSkinImage() ? this.getDiskGeom(sf, off) : null;
		if (g) {   // 罗盘图片是深色的线:暗色界面里伸到图外面的那一圈也要有纸垫着
			ctx.beginPath(); ctx.arc(g.cx, g.cy, g.radius, 0, Math.PI * 2);
			ctx.fillStyle = ink.image; ctx.fill();
		}
		ctx.drawImage(this.img, off.x, off.y, w, h);
		if (ink.image) {   // 暗色界面里白底的图太刺眼:压成旧纸的颜色
			ctx.globalCompositeOperation = 'multiply';
			ctx.fillStyle = ink.image;
			ctx.fillRect(off.x, off.y, w, h);
		}
		ctx.restore();
		this.pins = [];
		if (this.rect.active) this.drawDisk(ctx, sf, off, opt);
		if (this.rect.w !== 0 && this.rect.h !== 0 && (this.rect.active || this.mode === 'drawRect')) this.drawHouse(ctx, sf, off, opt);
		this.drawMarkers(ctx, sf, off, opt);
		this.drawDraft(ctx, opt);
	},

	// 圆盘在屏上的位置:盘心、内圆(包住整套房子)、外圈那一环有多宽
	getRing(sf, off, vs = 1) {
		const g = this.getDiskGeom(sf, off);
		return g ? { cx: g.cx, cy: g.cy, r: g.radius, band: BAND * vs, out: g.radius + BAND * vs } : null;
	},

	// 按模式 + 盘面样式选择画法
	drawDisk(ctx, sf, off, opt) {
		const skin = this.getSkinImage();
		if (skin) this.drawDiskSkin(ctx, sf, off, skin);
		this.drawSectors(ctx, sf, off, opt, !!skin);
		this.drawFacings(ctx, sf, off, opt);
	},

	getDiskGeom(sf, off) {
		const center = this.getDiskCenter();
		if (!center) return null;
		const cx = center.x * sf + off.x;
		const cy = center.y * sf + off.y;
		const radius = this.getMaxDiskRadius(center) * this.diskScale * sf;
		if (radius <= 0) return null;
		return { cx, cy, radius, diskRotation: this.getDiskRotation() };
	},

	// 透明罗盘图片:旋转贴图(南上图 + northOffset 校准)
	drawDiskSkin(ctx, sf, off, { img, skin }) {
		const g = this.getDiskGeom(sf, off);
		if (!g) return;
		const r = g.radius * (skin.scale || 1);
		ctx.save();
		ctx.translate(g.cx, g.cy);
		ctx.rotate((g.diskRotation + (skin.northOffset || 0)) * RAD);
		ctx.globalAlpha = Math.min(1, this.globalAlpha + 0.5);
		ctx.drawImage(img, -r, -r, r * 2, r * 2);
		ctx.restore();
	},

	getSkinImage() {
		const skin = DISK_SKINS.find((s) => s.key === this.diskSkin);
		if (!skin || !skin.src) return null;
		const img = this.skinImages[skin.src];
		return img && img.complete && img.naturalWidth ? { img, skin } : null;
	},

	// 一方的名字:南 · 离9;英文写成一段 S (Li)
	placeParts(s, ink, num) {
		if (this.inEnglish) return [{ t: this.say(s.name), c: ink.text, bold: true, keep: 3 }, { t: `${num}`, c: ink.soft, keep: 1 }];
		return [{ t: this.say(dirName(s)), c: ink.text, serif: true, keep: 3 }, { t: `${this.say(guaName(s))}${num}`, c: ink.soft, keep: 1 }];
	},

	// 八方各写什么、什么底色:纳气 = 气位水位;八卦 = 哪一方住了人,按得的卦吉凶着色
	sectorLooks(ink) {
		if (this.techMode !== 'bagua') {
			return SECTORS.map((s) => {
				const wind = this.isWindSector(s.num);
				return { s, fill: wind ? ink.windFill : ink.waterFill, parts: [
					...this.placeParts(s, ink, s.num), { t: this.say(wind ? '气位' : '水位'), c: wind ? ink.wind : ink.water, bold: true, keep: 2 }] };
			});
		}
		const an = this.buildBaguaAnalysis();
		return SECTORS.map((s) => {
			const gua = guaOfSector(s);
			const live = an.members.filter((m) => m.hex && gua && m.roomGua === gua.gua);
			const tags = live.map((m) => (m.meta && m.meta.tag) || 'neutral');
			const fill = !live.length ? '' : (tags.indexOf('caution') >= 0 ? ink.badFill : (tags.indexOf('auspicious') >= 0 ? ink.goodFill : ink.goldFill));
			return { s, fill, live: live.length > 0, parts: [
				...this.placeParts(s, ink, ''), { t: gua ? this.say(gua.family) : '', c: live.length ? ink.gold : ink.soft, bold: live.length > 0, keep: 2 }] };
		});
	},

	// 圆盘:里面淡淡一层分区色、八条分界线,外圈一环写方位、卦数、气位水位
	drawSectors(ctx, sf, off, opt, hasSkin) {
		const { ink, vs } = opt;
		const f = this.getRing(sf, off, vs);
		if (!f || !(f.r > 0)) return;
		const turn = this.getDiskRotation();
		const looks = this.sectorLooks(ink);
		const span = (s) => [(s.start + turn - 90) * RAD, ((s.end < s.start ? s.end + 360 : s.end) + turn - 90) * RAD];
		const rays = (from, to, color, width) => {
			ctx.strokeStyle = color; ctx.lineWidth = width;
			looks.forEach(({ s }) => {
				const a = (s.start + turn - 90) * RAD, x = Math.cos(a), y = Math.sin(a);
				ctx.beginPath(); ctx.moveTo(f.cx + x * from, f.cy + y * from); ctx.lineTo(f.cx + x * to, f.cy + y * to); ctx.stroke();
			});
		};
		const circle = (r, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(f.cx, f.cy, r, 0, Math.PI * 2); ctx.stroke(); };
		ctx.save();
		looks.forEach(({ s, fill, live }) => {
			if (!fill || (hasSkin && !live)) return;
			const [a, b] = span(s);
			ctx.beginPath(); ctx.moveTo(f.cx, f.cy); ctx.arc(f.cx, f.cy, f.r, a, b); ctx.closePath();
			ctx.fillStyle = `rgba(${fill},${Math.min(0.62, this.globalAlpha * (this.techMode === 'bagua' ? 0.75 : 0.62)).toFixed(3)})`;
			ctx.fill();
		});
		if (hasSkin) { ctx.restore(); return; }
		ctx.save();
		ctx.globalAlpha = 0.75;
		rays(0, f.r, ink.dark ? '#8a5f22' : ink.line, vs);   // 线画在(压过的)纸上,暗色界面也用深色
		ctx.restore();
		// 外圈一环
		ctx.beginPath(); ctx.arc(f.cx, f.cy, f.out, 0, Math.PI * 2); ctx.arc(f.cx, f.cy, f.r, 0, Math.PI * 2, true); ctx.closePath();
		ctx.fillStyle = ink.panel; ctx.fill();
		looks.forEach(({ s, fill }) => {
			if (!fill) return;
			const [a, b] = span(s);
			ctx.beginPath(); ctx.arc(f.cx, f.cy, f.out, a, b); ctx.arc(f.cx, f.cy, f.r, b, a, true); ctx.closePath();
			ctx.fillStyle = `rgba(${fill},${ink.dark ? 0.3 : 0.14})`; ctx.fill();
		});
		rays(f.r, f.out, ink.rule, vs);
		circle(f.r, ink.rule, vs); circle(f.out, ink.rule, vs);
		// 方位字
		const mid = f.r + f.band / 2, len = mid * Math.PI / 4;
		const away = [], here = [];
		looks.forEach((look) => {
			const deg = midOf(look.s) + turn, a = (deg - 90) * RAD;
			const at = { deg, r: mid, len, cx: f.cx, cy: f.cy, x: f.cx + Math.cos(a) * mid, y: f.cy + Math.sin(a) * mid };
			if (!opt.view || this.inView(at, opt.view, 6)) { here.push({ look, at }); } else { away.push(look); }
		});
		// 有一方写不下卦名与数,八方就都不写,免得长短不齐
		const short = here.some(({ look }) => !this.fitsWhole(ctx, look.parts, len, vs));
		here.forEach(({ look, at }) => this.drawRingLabel(ctx, short ? look.parts.filter((p) => p.keep >= 2) : look.parts, at, f.band, vs));
		ctx.restore();
		if (opt.view && away.length) this.drawPinnedLabels(ctx, away, f, opt);
	},

	inView(p, v, m = 0) { return p.x >= v.l + m && p.x <= v.r - m && p.y >= v.t + m && p.y <= v.b - m; },

	// 一段里写不下就先去掉卦名与数,再去掉气位水位,最后缩字号;还写不下就不写(方位在右栏每一行里都有)
	fitParts(ctx, parts, room, vs) {
		const list = parts.filter((p) => p.t);
		const measure = (ps, size) => ps.map((p) => { ctx.font = `${p.bold ? 600 : (p.serif ? 600 : 400)} ${size}px ${p.serif ? SERIF : UI_FONT}`; return ctx.measureText(p.t).width; });
		const gap = 7 * vs;
		for (let size = 13; size >= 11; size -= 1) {
			for (let keep = 1; keep <= 3; keep += 1) {
				const ps = list.filter((p) => p.keep >= keep);
				const ws = measure(ps, size * vs);
				const total = ws.reduce((a, b) => a + b, 0) + gap * (ps.length - 1);
				if (total <= room) return { ps, ws, total, size: size * vs, gap };
			}
		}
		return null;
	},

	fitsWhole(ctx, parts, room, vs) {
		const fit = this.fitParts(ctx, parts, room - 12 * vs, vs);
		return !!fit && fit.ps.length === parts.filter((p) => p.t).length;
	},

	// 环上的一段字:一个字一个字沿着弧摆
	drawRingLabel(ctx, parts, at, band, vs) {
		const fit = this.fitParts(ctx, parts, at.len - 12 * vs, vs);
		if (!fit) return;
		const { stack, rot, step } = ringTurn(at.deg, !this.inEnglish);
		const units = [];
		fit.ps.forEach((p, i) => {
			if (i) { units.push({ w: fit.gap }); }
			ctx.font = `${p.bold || p.serif ? 600 : 400} ${fit.size}px ${p.serif ? SERIF : UI_FONT}`;
			(this.inEnglish ? `${p.t}`.match(/\S+\s*/g) || [] : `${p.t}`.split('')).forEach((t) => units.push({ t, p, w: stack ? 15 * vs : ctx.measureText(t).width }));
		});
		const total = units.reduce((a, u) => a + u.w, 0);
		let run = -total / 2;
		ctx.save();
		ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
		units.forEach((u) => {
			const here = run + u.w / 2; run += u.w;
			if (!u.t) return;
			const deg = at.deg + step * (here / at.r) * 180 / Math.PI, a = (deg - 90) * RAD;
			ctx.save();
			ctx.translate(at.cx + Math.cos(a) * at.r, at.cy + Math.sin(a) * at.r);
			ctx.rotate((rot + (stack ? 0 : step * (here / at.r) * 180 / Math.PI)) * RAD);
			ctx.font = `${u.p.bold || u.p.serif ? 600 : 400} ${fit.size}px ${u.p.serif ? SERIF : UI_FONT}`;
			ctx.fillStyle = u.p.c;
			ctx.fillText(u.t, 0, 0.5 * vs);
			ctx.restore();
		});
		ctx.restore();
	},

	// 横着的一段字(收在画面边上的方位、门向的度数)
	drawFlatLabel(ctx, parts, at, band, vs) {
		const fit = this.fitParts(ctx, parts, at.len - 12 * vs, vs);
		if (!fit) return;
		ctx.save();
		ctx.translate(at.x, at.y);
		ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
		let x = -fit.total / 2;
		fit.ps.forEach((p, i) => {
			ctx.font = `${p.bold || p.serif ? 600 : 400} ${fit.size}px ${p.serif ? SERIF : UI_FONT}`;
			ctx.fillStyle = p.c;
			ctx.fillText(p.t, x, Math.min(1, band / 28) * 0.5 * vs);
			x += fit.ws[i] + fit.gap;
		});
		ctx.restore();
	},

	// 放大以后外圈出了画面:方位字沿着那个方向收到画面边上
	drawPinnedLabels(ctx, looks, f, opt) {
		const { ink, view: v, vs } = opt;
		const c = { x: f.cx, y: f.cy };
		if (!this.inView(c, v, 30)) return;
		const rot = this.getDiskRotation();
		this.pins = [];
		const w = (v.r - v.l) / 2, h = (v.b - v.t) / 2, mx = (v.l + v.r) / 2, my = (v.t + v.b) / 2;
		looks.forEach(({ s, parts, fill }) => {
			const short = parts.filter((p) => p.t && p.keep >= 2);
			const fit = this.fitParts(ctx, short, 260 * vs, vs);
			if (!fit) return;
			const bw = fit.total + 18, bh = 24;
			const p = rayToBox(c.x - mx, c.y - my, midOf(s) + rot, w - bw / 2 - 4, h - bh / 2 - 4);
			if (p.t < 60) return;
			const x = p.x + mx, y = p.y + my;
			this.pins.push({ x, y, w: bw, h: bh });
			roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 6);
			ctx.fillStyle = ink.panel; ctx.fill();
			if (fill) { ctx.fillStyle = `rgba(${fill},${ink.dark ? 0.3 : 0.14})`; ctx.fill(); }
			ctx.strokeStyle = ink.rule; ctx.lineWidth = 1; ctx.stroke();
			this.drawFlatLabel(ctx, short, { x, y, len: bw }, bh, vs);
		});
	},

	// 房屋框与四角把手、盘心
	drawHouse(ctx, sf, off, opt) {
		const { ink, vs, view } = opt;
		const rc = this.getRectCenter();
		const line = ink.dark ? '#8a5f22' : ink.line;
		ctx.save();
		ctx.translate(rc.x * sf + off.x, rc.y * sf + off.y);
		ctx.rotate((this.rect.rotation || 0) * RAD);
		const sw = this.rect.w * sf, sh = this.rect.h * sf;
		ctx.strokeStyle = line; ctx.lineWidth = 2 * vs;
		if (this.mode === 'drawRect') { ctx.fillStyle = `rgba(${ink.goldFill},.14)`; ctx.fillRect(-sw / 2, -sh / 2, sw, sh); }
		ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
		if (view && this.rect.active && this.mode !== 'drawRect') {
			[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => {
				roundRect(ctx, (i * sw) / 2 - 5, (j * sh) / 2 - 5, 10, 10, 2);
				ctx.fillStyle = '#fffdf8'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
			});
		}
		ctx.restore();
		const c = this.rect.active ? this.getDiskCenter() : null;
		if (!c) return;
		const x = c.x * sf + off.x, y = c.y * sf + off.y;
		ctx.beginPath(); ctx.arc(x, y, 7 * vs, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,253,248,.86)'; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 1.5 * vs; ctx.stroke();
		ctx.beginPath(); ctx.arc(x, y, 2.5 * vs, 0, Math.PI * 2); ctx.fillStyle = line; ctx.fill();
	},

	// 门向(从盘心往外一条线,出了外框是箭头和度数);八卦另标正北
	facingList() {
		const has = (n) => n !== null && n !== undefined && !Number.isNaN(n);
		const out = [];
		const unit = has(this.unitAzimuth) ? this.unitAzimuth + this.getDiskRotation() : null;   // 单元门是真北角度:随盘一起转到图上
		const door = has(this.doorImageAngle) ? this.doorImageAngle : null;
		const deg = has(this.unitAzimuth) ? `${Math.round(this.unitAzimuth)}°` : '';
		const same = unit !== null && door !== null && Math.abs(((unit - door + 540) % 360) - 180) < 0.5;
		if (same) { out.push({ deg: door, parts: ['门向', deg] }); } else {
			if (door !== null) { out.push({ deg: door, parts: ['入户门'], dash: true }); }
			if (unit !== null) { out.push({ deg: unit, parts: ['单元门', deg] }); }
		}
		if (this.techMode === 'bagua' && has(this.baguaOrient)) { out.push({ deg: this.baguaOrient, parts: ['正北'], north: true }); }
		return out;
	},

	drawFacings(ctx, sf, off, opt) {
		const { ink, vs, view } = opt;
		const list = this.facingList();
		if (!list.length) return;
		const f = this.getRing(sf, off, vs);
		if (!f || !(f.r > 0)) return;
		const past = this.getSkinImage() ? 4 * vs : f.band;   // 罗盘图片自己带着外圈
		const spot = (deg, r) => { const k = (deg - 90) * RAD; return { x: f.cx + Math.cos(k) * r, y: f.cy + Math.sin(k) * r }; };
		list.forEach((it) => {
			const color = it.north ? (ink.dark ? '#8a5f22' : ink.line) : ink.facing;
			const tag = it.north ? ink.gold : ink.wind;
			const a = { x: f.cx, y: f.cy }, b = spot(it.deg, f.r + past), in1 = spot(it.deg, f.r);
			ctx.save();
			ctx.strokeStyle = color; ctx.lineWidth = 2 * vs; ctx.lineCap = 'round';
			ctx.setLineDash(it.dash ? [2 * vs, 6 * vs] : [7 * vs, 5 * vs]);
			ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(in1.x, in1.y); ctx.stroke();
			ctx.setLineDash([]);
			ctx.translate(b.x, b.y);
			ctx.rotate(it.deg * RAD);
			ctx.beginPath(); ctx.moveTo(0, -11 * vs); ctx.lineTo(7 * vs, 1 * vs); ctx.lineTo(-7 * vs, 1 * vs); ctx.closePath();
			ctx.fillStyle = tag; ctx.fill();
			ctx.restore();
			// 度数写在箭头旁边;出了画面就收回来
			const parts = it.parts.map((t, i) => ({ t: this.say(t), c: i ? ink.soft : tag, bold: !i, keep: 3 }));
			const fit = this.fitParts(ctx, parts, 240 * vs, vs);
			if (!fit) return;
			const bw = fit.total + 12 * vs, bh = 20 * vs;
			const dx = Math.sin(it.deg * RAD), dy = -Math.cos(it.deg * RAD);
			let x = b.x + (Math.abs(dy) > 0.7 ? (bw / 2 + 12 * vs) : dx * (bw / 2 + 14 * vs));
			let y = b.y + (Math.abs(dy) > 0.7 ? dy * 9 * vs : -(bh / 2 + 10 * vs));
			if (view) { x = Math.min(view.r - bw / 2, Math.max(view.l + bw / 2, x)); y = Math.min(view.b - bh / 2, Math.max(view.t + bh / 2, y)); }
			(this.pins || []).forEach((q) => {   // 收到画面边上的方位字、同一个方向的另一条线也写在那里:挪到它旁边
				if (Math.abs(x - q.x) < (bw + q.w) / 2 + 4 && Math.abs(y - q.y) < (bh + q.h) / 2 + 4) { if (Math.abs(dy) > 0.7) { x = q.x + (bw + q.w) / 2 + 6; } else { y = q.y - (bh + q.h) / 2 - 6; } }
			});
			this.pins = (this.pins || []).concat({ x, y, w: bw, h: bh });
			roundRect(ctx, x - bw / 2, y - bh / 2, bw, bh, 5 * vs);
			ctx.fillStyle = ink.panel; ctx.fill();
			this.drawFlatLabel(ctx, parts, { x, y, len: bw + 6 * vs }, bh, vs);
		});
	},

	// 扣子上写什么:中文用一个字(八卦用称呼),英文、日文一个字看不懂,写全名;日文太长的退回一个字
	markText(m, bagua) {
		if (!this.inPhrases) return bagua ? (m.role || m.label) : m.short;
		const full = this.say(m.role || m.label);
		return this.inEnglish || full.length <= 5 ? full : this.say(m.short);
	},

	// 标记:一颗带字的扣子。冲突的外面一圈红,选中的外面一圈金;灶台画过朝向的多一个小箭头
	drawMarkers(ctx, sf, off, opt) {
		const { ink, vs, hits } = opt;
		const bagua = this.techMode === 'bagua';
		const list = this.currentModeMarkers();
		const top = list.filter((m) => m.id === this.selectedMarkerId);
		list.filter((m) => m.id !== this.selectedMarkerId).concat(top).forEach((m) => {
			const x = m.x * sf + off.x, y = m.y * sf + off.y;
			const selected = opt.view && m.id === this.selectedMarkerId;
			const text = this.markText(m, bagua);
			ctx.font = `600 ${13 * vs}px ${UI_FONT}`;
			const h = 25 * vs, w = Math.max(h, ctx.measureText(text).width + (`${text}`.length > 1 ? 16 : 0) * vs);
			const box = (grow) => roundRect(ctx, x - w / 2 - grow, y - h / 2 - grow, w + grow * 2, h + grow * 2, h / 2 + grow);
			const ev = bagua ? null : this.evaluateMarker(m);
			if (m.type === 'stove' && m.facingAngle !== null && m.facingAngle !== undefined) {
				ctx.save(); ctx.translate(x, y); ctx.rotate(m.facingAngle * RAD);
				ctx.strokeStyle = m.color; ctx.fillStyle = m.color; ctx.lineWidth = 2.5 * vs;
				ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26 * vs); ctx.stroke();
				ctx.beginPath(); ctx.moveTo(0, -34 * vs); ctx.lineTo(6 * vs, -24 * vs); ctx.lineTo(-6 * vs, -24 * vs); ctx.closePath(); ctx.fill();
				ctx.restore();
			}
			if (selected) { box(6 * vs); ctx.fillStyle = 'rgba(255,253,248,.9)'; ctx.fill(); ctx.strokeStyle = ink.dark ? '#c08a34' : ink.line; ctx.lineWidth = 2.5 * vs; ctx.stroke(); }
			box(2 * vs); ctx.fillStyle = '#fffdf8'; ctx.fill();
			box(0); ctx.fillStyle = m.color; ctx.fill();
			if (ev && !ev.ok && ev.sector) {
				box(3 * vs); ctx.strokeStyle = '#d0342c'; ctx.lineWidth = 2 * vs; ctx.stroke();
				ctx.beginPath(); ctx.arc(x + w / 2 + 1 * vs, y - h / 2 - 1 * vs, 6.5 * vs, 0, Math.PI * 2); ctx.fillStyle = '#d0342c'; ctx.fill();
				ctx.fillStyle = '#fff'; ctx.font = `700 ${10 * vs}px ${UI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x + w / 2 + 1 * vs, y - h / 2 - 0.5 * vs);
			}
			ctx.fillStyle = '#fff'; ctx.font = `600 ${13 * vs}px ${UI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			ctx.fillText(text, x, y + 0.5 * vs);
			if (hits) { hits[m.id] = { x, y, w: w / 2 + 4, h: h / 2 + 4 }; }
		});
	},

	// 正在画的门向 / 灶口 / 正北:一条带箭头的线
	drawDraft(ctx, opt) {
		const d = this.draft;
		if (!d || !opt.view) return;
		const a = Math.atan2(d.to.y - d.from.y, d.to.x - d.from.x);
		const color = this.mode === 'drawBaguaNorth' ? '#8a5f22' : '#a63f28';
		ctx.save();
		ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
		ctx.beginPath(); ctx.arc(d.from.x, d.from.y, 4, 0, Math.PI * 2); ctx.fill();
		ctx.beginPath(); ctx.moveTo(d.from.x, d.from.y); ctx.lineTo(d.to.x, d.to.y); ctx.stroke();
		ctx.translate(d.to.x, d.to.y); ctx.rotate(a);
		ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
		ctx.restore();
	},

	// 看盘时要留给外圈与门向标签的地方(屏上像素)
	framePad() { return this.getSkinImage() ? 6 : BAND + (this.facingList().length ? PAD_FACING : 8); },
};
