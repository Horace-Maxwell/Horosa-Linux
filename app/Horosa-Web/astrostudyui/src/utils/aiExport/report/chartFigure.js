// 报告里的盘图:取页面上那张盘的亮色一套,按实际画到的范围整幅收进来 —— 伸出画布边的字也在内,一处不裁。
import { findChartExportRoot, captureChartVariants, takesFullRow, FIGURE_LAYER_ATTR } from '../../chartHtmlExport';
import { screenshotFontEmbedCssForMode, captureWebglEngineFrame } from '../../pageScreenshot';
import { SCRIPT_KEEP_CLASS } from '../../scriptMode';

const PAD = 6;
const FIGURE_DRAW_W = 620;   // 盘按这个宽度重画再收进报告:版心半幅上字仍看得清
const SVG_NS = 'http://www.w3.org/2000/svg';
const clear = (v)=>!v || v === 'none' || v === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(v);

// 真正画出来的元素(有字、有填充、有描边、图片)
function painted(el){
	const cs = window.getComputedStyle(el);
	if(cs.display === 'none' || cs.visibility === 'collapse' || cs.visibility === 'hidden' || Number(cs.opacity) === 0){ return false; }
	if(el.namespaceURI === SVG_NS){
		const tag = el.localName;
		if(el.closest('defs,clipPath,mask,symbol,marker')){ return false; }
		if(tag === 'text' || tag === 'image' || tag === 'foreignObject'){ return true; }
		if(!/^(path|circle|ellipse|line|polyline|polygon|rect|use)$/.test(tag)){ return false; }
		return (!clear(cs.fill) && Number(cs.fillOpacity) !== 0 && tag !== 'line') || (!clear(cs.stroke) && parseFloat(cs.strokeWidth) !== 0 && Number(cs.strokeOpacity) !== 0);
	}
	return true;
}
export function unionRect(rects){
	return rects.reduce((a, r)=>(!r || !(r.right > r.left) || !(r.bottom > r.top) ? a : { left: Math.min(a.left, r.left), top: Math.min(a.top, r.top), right: Math.max(a.right, r.right), bottom: Math.max(a.bottom, r.bottom) }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
}
// 一个 svg 元素的轮廓点(自身坐标)。圆与曲线取线上的点,不取外接方框的角:盘整体转过角度时,方框的角会伸到盘外好远
const ROUND = 24;
export function outlinePoints(el){
	const tag = el.localName;
	const num = (n)=>{ const v = el[n]; return v && v.baseVal ? v.baseVal.value : Number(el.getAttribute(n)) || 0; };
	if(tag === 'circle' || tag === 'ellipse'){
		const rx = tag === 'circle' ? num('r') : num('rx');
		const ry = tag === 'circle' ? rx : num('ry');
		const w = (parseFloat(window.getComputedStyle(el).strokeWidth) || 0) / 2;
		return Array.from({ length: 72 }, (_, i)=>({ x: num('cx') + (rx + w) * Math.cos(i * Math.PI / 36), y: num('cy') + (ry + w) * Math.sin(i * Math.PI / 36) }));
	}
	if(/^(path|polyline|polygon|line)$/.test(tag) && typeof el.getTotalLength === 'function'){
		const len = el.getTotalLength();
		return Array.from({ length: ROUND + 1 }, (_, i)=>el.getPointAtLength(len * i / ROUND));
	}
	const b = el.getBBox();
	if(!b.width && !b.height){ return []; }   // 空的文字节点:外框是 (0,0),不算画了东西
	return [{ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y }, { x: b.x, y: b.y + b.height }, { x: b.x + b.width, y: b.y + b.height }];
}
export const mapPoint = (m, p)=>({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f });

// 全部画出来的东西在盘自己坐标里占多大
function drawnBox(root, els){
	const inv = root.getScreenCTM().inverse();
	const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
	els.filter(painted).forEach((el)=>{
		try{
			const m = inv.multiply(el.getScreenCTM());
			outlinePoints(el).forEach((q)=>{
				const p = mapPoint(m, q);
				if(!Number.isFinite(p.x) || !Number.isFinite(p.y)){ return; }
				box.left = Math.min(box.left, p.x); box.right = Math.max(box.right, p.x); box.top = Math.min(box.top, p.y); box.bottom = Math.max(box.bottom, p.y);
			});
		}catch(_){ /* 没有版面的元素(defs 里的)量不了,也没画出来 */ }
	});
	return Number.isFinite(box.left) ? box : null;
}
const n1 = (v)=>Math.round(v * 100) / 100;

function mount(v){
	const host = document.createElement('div');
	host.className = SCRIPT_KEEP_CLASS;
	host.setAttribute('aria-hidden', 'true');
	host.setAttribute('style', 'position:fixed;left:-30000px;top:0;width:3000px;pointer-events:none');
	const shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
	const style = document.createElement('style');
	style.textContent = v.css;
	const box = document.createElement('div');
	box.setAttribute('style', `width:${v.w}px;height:${v.h}px`);
	box.innerHTML = v.html;
	shadow.appendChild(style);
	shadow.appendChild(box);
	document.body.appendChild(host);
	return { host, box, root: box.firstElementChild };
}

// 盘面快照的类名很短(l0、ls……),与版面自己的类名会撞:一律加前缀
export function ownNames(v){
	return {
		...v,
		css: `${v.css}`.replace(/(^|[}\n])(\s*)\.([a-z][0-9a-z]*)(?=[{:])/g, '$1$2.cf-$3'),
		html: `${v.html}`.replace(/(<[^>]*?\sclass=")([^"]*)"/g, (all, a, names)=>`${a}${names.split(/\s+/).filter(Boolean).map((n)=>`cf-${n}`).join(' ')}"`),
	};
}

// 不进纸面的:标明略去的,和一切真控件(见 chartHtmlExport 的 data-figure-control)
const NOT_ON_PAPER = '[data-figure-omit],[data-figure-control]';

// 会滚动的框:纸上没有滚动条。框放开,里头的东西比框高时把写死的高度一层层放掉,全部露出来
function unscroll(root, els){
	els.forEach((el)=>{
		const cs = window.getComputedStyle(el);
		if(!/auto|scroll/.test(`${cs.overflowX} ${cs.overflowY}`)){ return; }
		const tall = el.scrollHeight > el.clientHeight + 1;
		el.style.overflow = 'visible';
		for(let n = el; tall && n; n = n === root ? null : n.parentElement){ n.style.height = 'auto'; }
	});
}

// 这个框自己看得见:有底色 / 底图 / 边框
const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
const borderOn = (cs, side)=>parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none' && !clear(cs[`border${side}Color`]);
// 只有一两边的线(分隔线)只算那条线本身,不算整个框
function boxRects(el, cs){
	const r = el.getBoundingClientRect();
	const on = SIDES.filter((side)=>borderOn(cs, side));
	if(!clear(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none') || on.length === 4){ return [r]; }
	return on.map((side)=>{
		const w = parseFloat(cs[`border${side}Width`]);
		return { left: side === 'Right' ? r.right - w : r.left, right: side === 'Left' ? r.left + w : r.right, top: side === 'Bottom' ? r.bottom - w : r.top, bottom: side === 'Top' ? r.top + w : r.bottom };
	});
}

// 网页画的盘上真正有东西的地方:看得见的框、字、图。盘下撑高的空白不算
function inkRects(els){
	const rects = [];
	els.forEach((el)=>{
		if(!painted(el)){ return; }
		if(el.namespaceURI === SVG_NS || /^(img|canvas)$/.test(el.localName)){ rects.push(el.getBoundingClientRect()); }
		else{ rects.push(...boxRects(el, window.getComputedStyle(el))); }
		if(el.namespaceURI === SVG_NS){ return; }
		Array.from(el.childNodes).forEach((n)=>{
			if(n.nodeType !== 3 || !n.nodeValue.trim()){ return; }
			const range = document.createRange();
			range.selectNodeContents(n);
			const lines = Array.from(range.getClientRects ? range.getClientRects() : []);
			rects.push(...lines);
			if(lines.length > 1){ rects.push(el.getBoundingClientRect()); }   // 折了行的一段:放大重画时可能少折一行,整段的宽先留出来
		});
	});
	return rects;
}

// 铺满画布的底板(最先画、盖住整张画布的矩形)不要:纸就是底
function dropBackdrop(root){
	const vb = root.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
	const first = Array.from(root.getElementsByTagName('*')).find((el)=>!/^(g|defs|title|desc|style)$/.test(el.localName) && !el.closest('defs'));
	if(first && first.localName === 'rect' && Number(first.getAttribute('width')) >= vb[2] * 0.96 && Number(first.getAttribute('height')) >= vb[3] * 0.96){ first.remove(); }
}

// 系统网页视图出 PDF 时,渐变里的透明度会丢:渐隐的底纹成了一整块实色,透明的一端是黑的。纸上改成同色的淡淡一层平涂
export function flattenFades(root){
	const rgba = (el)=>{
		const cs = window.getComputedStyle(el);
		const pick = (k)=>`${cs.getPropertyValue(k) || el.getAttribute(k) || ''}`.trim();
		const color = pick('stop-color');
		const n = (color.match(/^rgba?\((.+)\)$/) || ['', ''])[1].split(/[\s,/]+/).filter(Boolean).map(Number);
		const alpha = color === 'transparent' ? 0 : (n.length === 4 ? n[3] : 1);
		const own = pick('stop-opacity');
		return { color: n.length >= 3 ? `rgb(${n.slice(0, 3).join(',')})` : color, a: alpha * (own === '' ? 1 : Number(own)) };
	};
	const all = Array.from(root.getElementsByTagName('*'));
	all.filter((el)=>/^(linear|radial)Gradient$/.test(el.localName)).forEach((g)=>{
		const stops = Array.from(g.children).filter((el)=>el.localName === 'stop').map(rgba);
		if(!stops.some((s)=>s.a < 1)){ return; }
		const strong = stops.reduce((a, b)=>(b.a > a.a ? b : a));
		const mean = stops.reduce((sum, s)=>sum + s.a, 0) / stops.length;
		all.forEach((el)=>['fill', 'stroke'].forEach((k)=>{
			const cs = window.getComputedStyle(el);
			const used = `${cs.getPropertyValue(k) || el.getAttribute(k) || ''}`;
			if(!used.replace(/["']/g, '').startsWith(`url(#${g.id})`)){ return; }
			const was = Number(cs.getPropertyValue(`${k}-opacity`) || el.getAttribute(`${k}-opacity`) || 1);
			el.style.setProperty(k, strong.color);
			el.style.setProperty(`${k}-opacity`, `${n1(mean * was)}`);
		}));
	});
}

// 量整幅 → { html, css, w, h, svg }
function whole(v){
	const m = mount(v);
	try{
		const root = m.root;
		if(!root){ return null; }
		Array.from(root.querySelectorAll(NOT_ON_PAPER)).forEach((el)=>el.remove());
		flattenFades(root);
		if(v.svg){
			if(!root.getAttribute('viewBox')){ root.setAttribute('viewBox', `0 0 ${v.w} ${v.h}`); }
			dropBackdrop(root);
			const els = Array.from(root.getElementsByTagName('*'));
			const box = drawnBox(root, els);
			if(box){
				const fit = { x: box.left - PAD, y: box.top - PAD, w: box.right - box.left + PAD * 2, h: box.bottom - box.top + PAD * 2 };
				root.setAttribute('viewBox', [fit.x, fit.y, fit.w, fit.h].map(n1).join(' '));
				root.setAttribute('width', `${n1(fit.w)}`);
				root.setAttribute('height', `${n1(fit.h)}`);
				root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
				root.style.overflow = 'visible';
				root.style.background = 'transparent';   // 纸上不垫底色
				root.style.width = '100%';
				root.style.height = '100%';
				root.style.maxWidth = 'none';
				return { html: root.outerHTML, xml: new XMLSerializer().serializeToString(root), css: v.css, w: fit.w, h: fit.h, svg: true, bg: v.bg };
			}
			return { html: root.outerHTML, xml: new XMLSerializer().serializeToString(root), css: v.css, w: v.w, h: v.h, svg: true, bg: v.bg };
		}
		// 网页画的盘:画到哪儿收到哪儿 —— 子孙伸出去的一起收,四周撑开的空白不带
		const els = Array.from(root.getElementsByTagName('*'));
		// 渐隐到透明的装饰底纹在 PDF 里会变成一块黑:纸上不要它,也不要整盘的底色
		root.style.background = 'transparent';
		root.style.position = 'relative';   // 牌面、宫格按盘自己的左上角定位:放到哪种版面里都跟着盘走
		// 纸上没有翻面:翻牌用的立体两面摊平,朝下的那面上头已经略去
		els.forEach((el)=>{ const cs = window.getComputedStyle(el); if(cs.transformStyle === 'preserve-3d'){ el.style.transformStyle = 'flat'; } if(cs.backfaceVisibility === 'hidden'){ el.style.backfaceVisibility = 'visible'; } });
		els.forEach((el)=>{ if(/gradient\(.*(rgba\([^)]*,\s*0\)|transparent)/.test(window.getComputedStyle(el).backgroundImage)){ el.style.backgroundImage = 'none'; } });
		const rcs = window.getComputedStyle(root);
		const clips = /^(hidden|clip)$/.test(rcs.overflowX) && /^(hidden|clip)$/.test(rcs.overflowY);   // 盘框自己收边的:屏上就看不见框外那一截线头,图里也不露
		if(clips){   // 里头全是绝对定位的,框自己没有高:照屏上的内宽内高给足,才有边可收
			root.style.boxSizing = 'border-box';
			root.style.width = `${v.w}px`;
			root.style.height = `${v.h}px`;
		}
		unscroll(root, [root].concat(els));
		const framed = SIDES.every((side)=>borderOn(rcs, side));
		if(!framed){ root.style.border = 'none'; }   // 只有一两边的线是页面里的分隔线,单独拿出来就成了一道孤线
		const rr = root.getBoundingClientRect();
		const within = (r)=>({ left: Math.max(r.left, rr.left), top: Math.max(r.top, rr.top), right: Math.min(r.right, rr.right), bottom: Math.min(r.bottom, rr.bottom) });
		const drawn = inkRects(els);
		const ink = unionRect((framed ? [rr] : []).concat(clips ? drawn.map(within) : drawn, framed ? [] : inkRects([root])));
		const box = Number.isFinite(ink.left) ? { left: ink.left - PAD, top: ink.top - PAD, right: ink.right + PAD, bottom: ink.bottom + PAD } : rr;
		if(!clips){ root.style.overflow = 'visible'; }
		return { html: root.outerHTML, xml: new XMLSerializer().serializeToString(root), css: v.css, w: Math.ceil(box.right - box.left), h: Math.ceil(box.bottom - box.top), dx: Math.round(rr.left - box.left), dy: Math.round(rr.top - box.top), rootW: Math.ceil(rr.width), svg: false, bg: v.bg };
	}finally{ m.host.remove(); }
}

const areaOf = (el)=>{ const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null; return r ? r.width * r.height : 0; };
const FRAME_MAX_W = 2000;

// 画布四周的空底收掉:从四边往里走,到第一处明显不同于底色的笔画为止,再留一圈边。px = 缩小后的像素(RGBA)
export function inkBox(px, w, h, { min = 60, pad = 0.05 } = {}){
	const lum = (i)=>0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
	const base = lum(0);
	let x0 = w, x1 = -1, y0 = h, y1 = -1;
	for(let y = 0; y < h; y += 1){
		for(let x = 0; x < w; x += 1){
			if(Math.abs(lum((y * w + x) * 4) - base) <= min){ continue; }
			if(x < x0){ x0 = x; } if(x > x1){ x1 = x; } if(y < y0){ y0 = y; } if(y > y1){ y1 = y; }
		}
	}
	if(x1 < x0){ return { x: 0, y: 0, w: 1, h: 1 }; }
	const l = Math.max(0, x0 / w - pad), t = Math.max(0, y0 / h - pad);
	return { x: l, y: t, w: Math.min(1, (x1 + 1) / w + pad) - l, h: Math.min(1, (y1 + 1) / h + pad) - t };
}
const SCAN_W = 480;
// 整块一个颜色 = 还没画上东西(刚打开的页,底图与字体没到齐)
function blankPixels(px){
	for(let i = 4; i < px.length; i += 4){ if(px[i] !== px[0] || px[i + 1] !== px[1] || px[i + 2] !== px[2] || px[i + 3] !== px[3]){ return false; } }
	return true;
}
const PAINT_TRIES = 24;
const PAINT_GAP_MS = 250;

// 天球 / 地球仪 / 三维盘画在画布上:眼前最大的那块画布比找到的盘还大,就取它此刻的样子(带着自己的底色,像一张照片)。
// 画布还空着就等它画上;一直没画上 → { blank: true },报告不带图,不放一张白纸
export async function canvasFigure(scope, root, tries = PAINT_TRIES){
	const pane = scope || document.getElementById('mainContent');
	if(!pane || (root && root.matches && root.matches('[data-horosa-export-root]'))){ return null; }
	const cv = Array.from(pane.querySelectorAll('canvas')).filter((c)=>c.offsetParent !== null && !c.closest('[data-figure-omit]')).sort((a, b)=>areaOf(b) - areaOf(a))[0];
	if(!cv || cv.clientWidth < 240 || cv.clientHeight < 180 || areaOf(cv) <= areaOf(root)){ return null; }
	// 三维引擎画完即清:要由引擎重画一帧当场读;长宽比对得上的才是眼前这块
	const live = captureWebglEngineFrame();
	const own = live && live.width && Math.abs(live.width / live.height - cv.width / cv.height) < 0.02;
	const src = own ? live.dataUrl : cv.toDataURL('image/png');
	if(!src || src.length < 2000){ return null; }
	const img = new Image();
	await new Promise((ok, bad)=>{ img.onload = ok; img.onerror = ()=>bad(new Error('frame')); img.src = src; });
	const nw = img.naturalWidth, nh = img.naturalHeight;
	const paint = (w, h, box)=>{
		const c = document.createElement('canvas');
		c.width = w; c.height = h;
		const g = c.getContext('2d');
		g.drawImage(img, box.x * nw, box.y * nh, box.w * nw, box.h * nh, 0, 0, w, h);
		return [c, g];
	};
	const sh = Math.round(SCAN_W * nh / nw);
	const px = paint(SCAN_W, sh, { x: 0, y: 0, w: 1, h: 1 })[1].getImageData(0, 0, SCAN_W, sh).data;
	if(blankPixels(px)){
		if(tries <= 0){ return { blank: true }; }
		await new Promise((ok)=>setTimeout(ok, PAINT_GAP_MS));
		return canvasFigure(scope, root, tries - 1);
	}
	const box = inkBox(px, SCAN_W, sh);
	const w = Math.round(Math.min(FRAME_MAX_W, box.w * nw));
	const h = Math.round(w * (box.h * nh) / (box.w * nw));
	const dataUrl = paint(w, h, box)[0].toDataURL('image/png');
	const cw = Math.round(cv.clientWidth * box.w), ch = Math.round(cv.clientHeight * box.h);
	return { html: `<img alt="" src="${dataUrl}" style="display:block;width:${cw}px;height:${ch}px;max-width:none">`, xml: '', css: '', fontCss: '', w: cw, h: ch, svg: false, png: { dataUrl, width: w, height: h } };
}

// 盘还没画齐:页上还亮着「重算中 / 更新中」的角标(屏上仍是上一张盘,或有一部分还空着),或整块还盖着加载圈
const badgeOn = (el, under)=>{
	const cs = window.getComputedStyle(el);
	const r = el.getBoundingClientRect();
	return r.width > 0 && (cs.visibility !== 'hidden' || !!(under && under.contains(el))) && cs.opacity !== '0' && !!`${el.textContent || ''}`.trim();
};
const unready = (root)=>!!root.closest('.ant-spin-blur') || Array.from(document.querySelectorAll('.horosa-workspace-updating')).some((el)=>badgeOn(el, root.closest(`[${FIGURE_LAYER_ATTR}]`)));
const READY_MS = 20000;
async function readyRoot(scope){
	const until = Date.now() + READY_MS;
	let root = findChartExportRoot(scope);
	while(root && unready(root) && Date.now() < until){
		await new Promise((ok)=>setTimeout(ok, 120));
		root = findChartExportRoot(scope);
	}
	return root && unready(root) ? null : root;
}

// 择日页:文字写的是「看盘」里那一刻,图也取那一块 —— 哪怕眼前是找时辰的一页,旁边那张小盘画的是另一刻
const boardLayer = ()=>Array.from(document.querySelectorAll(`#mainContent [${FIGURE_LAYER_ATTR}]`)).find((el)=>el.offsetParent !== null) || undefined;

// 取图;页面上没有盘 / 取不下来 → null(报告照出,不带图)
export async function captureReportFigure(from){
	try{
		const scope = from || boardLayer();
		const start = document.querySelector('#mainContent .horosa-cast-act');
		if(start && start.offsetParent !== null){ return null; }   // 还没起课:中间是空盘式,不当盘图放
		const root = await readyRoot(scope);
		const frame = await canvasFigure(scope, root).catch(()=>null);
		if(frame){ return frame.blank ? null : frame; }
		if(!root){ return null; }
		const fontCss = await screenshotFontEmbedCssForMode().catch(()=>'');
		const cap = captureChartVariants(root, { width: FIGURE_DRAW_W });
		const v = cap.variants.light || cap.variants[cap.current];
		if(!v){ return null; }
		const f = whole(ownNames(v));
		if(!f || !(f.w > 60) || !(f.h > 60)){ return null; }
		return { ...f, fontCss, wide: takesFullRow(root) };
	}catch(e){ console.warn('[report] 盘图没取到:', e && e.message); return null; }
}

// 放进版面:等比缩到不超过给定宽高
export function figureMarkup(f, { maxW = 640, maxH = 560 } = {}){
	if(!f){ return null; }
	const k = Math.min(maxW / f.w, maxH / f.h, f.svg ? 4 : 1.25);
	const w = n1(f.w * k);
	const h = n1(f.h * k);
	const css = `.fig :where(:not(svg,svg *)){all:revert}\n${f.fontCss || ''}\n${f.css}`;
	const box = (inner)=>`<div style="width:${w}px;height:${h}px;margin:0 auto"><div style="width:${w}px;height:${h}px;position:relative;text-align:left;transform-origin:0 0">${inner}</div></div>`;   // 分页时页尾不够高,外层缩小、里层按比例缩放
	if(f.svg){ return { css, w, h, wide: !!f.wide, html: box(f.html) }; }
	return { css, w, h, wide: !!f.wide, html: box(`<div style="position:absolute;left:${n1((f.dx || 0) * k)}px;top:${n1((f.dy || 0) * k)}px;width:${f.rootW || f.w}px;transform:scale(${Math.round(k * 1e4) / 1e4});transform-origin:0 0">${f.html}</div>`) };
}

// Word 与旧式 PDF 用的位图:2.5 倍清晰度,白底
export async function figurePng(f, { scale = 2.5, maxEdge = 3200 } = {}){
	if(!f){ return null; }
	if(f.png){ return f.png; }
	try{
		const k = Math.min(scale, maxEdge / Math.max(f.w, f.h));
		const css = `${f.fontCss || ''}\n${f.css}`.replace(/]]>/g, '');
		const w = Math.round(f.w * k);
		const h = Math.round(f.h * k);
		const face = "font-family:'Helvetica Neue','PingFang SC','Hiragino Sans',sans-serif";   // 当图片画时不继承页面字体
		// 网页画的盘放大用 zoom,不靠 viewBox:系统网页视图里,带定位的元素(角标、牌面、整盘)不跟着 viewBox 走,会缩在左上角一小块
		const inner = f.svg
			? `<svg xmlns="${SVG_NS}" style="${face}" width="${w}" height="${h}" viewBox="0 0 ${n1(f.w)} ${n1(f.h)}"><style><![CDATA[${css}]]></style><g>${f.xml.replace(/^<\?xml[^>]*\?>/, '')}</g></svg>`
			: `<svg xmlns="${SVG_NS}" style="${face}" width="${w}" height="${h}"><style><![CDATA[${css}]]></style><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="zoom:${Math.round(k * 1e4) / 1e4}"><div style="margin:${f.dy || 0}px 0 0 ${f.dx || 0}px;width:${f.rootW || f.w}px">${f.xml}</div></div></foreignObject></svg>`;
		const img = new Image();
		img.decoding = 'sync';
		await new Promise((ok, bad)=>{ img.onload = ok; img.onerror = ()=>bad(new Error('svg image')); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(inner)}`; });
		const canvas = document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext('2d');
		const paint = ()=>{ ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h); };
		// 内嵌字体在系统网页视图里第一次画时可能还没解出来:隔一小会儿再画一遍
		paint();
		await new Promise((ok)=>setTimeout(ok, 120));
		paint();
		const dataUrl = canvas.toDataURL('image/png');
		return dataUrl && dataUrl.length > 3000 ? { dataUrl, width: w, height: h, wide: !!f.wide } : null;
	}catch(e){ console.warn('[report] 盘图转位图失败:', e && e.message); return null; }
}
