// 盘面上「哪个字是哪颗星、哪个圈是黄道圈」的登记处:画盘的地方顺手登记,天空化成平面盘的动画按它找落点。
// 只登记、不改 DOM(不加属性、不加监听);WeakMap 随节点回收,盘重画后旧登记一起消失(与 chartTipRegistry 同一做法)。
const BODIES = new WeakMap(), RINGS = new WeakMap();

export function markChartBody(node, id){ if(node && typeof node === 'object' && id){ BODIES.set(node, id); } }
// kind:'zodiac' = 整圈黄道 / 十二宫的外缘
export function markChartRing(node, kind = 'zodiac'){ if(node && typeof node === 'object'){ RINGS.set(node, kind); } }

const BOARDS = 'svg, .xq-india-board';                                        // 印度盘是一格一格排的字,不是 svg
const visible = (r)=>!!r && r.width > 0 && r.height > 0;
// 盘常整体转过一个角度(上升点放正左):这时外接矩形比圈本身大一圈,半径、字号一律按「自身尺寸 × 变换倍率」算。
// 倍率取到 svg 视口为止(getCTM),再乘界面缩放;不用 getScreenCTM —— 界面缩放下各浏览器内核给的不一样
function drawnScale(node, zoom){ const m = node.getCTM ? node.getCTM() : null; return { k: (m ? Math.hypot(m.a, m.b) : 1) * zoom, angle: m ? Math.atan2(m.b, m.a) : 0 }; }

// 某一页里此刻画着的那张盘:黄道圈的圆心半径、各星所在的矩形(浏览器坐标)。没有盘 → null
export function readChartAnchors(root){
	const scope = root || (typeof document === 'undefined' ? null : document);
	if(!scope || !scope.querySelectorAll){ return null; }
	let best = null;
	Array.from(scope.querySelectorAll(BOARDS)).forEach((svg)=>{
		const box = svg.getBoundingClientRect();
		if(!visible(box)){ return; }
		const cssWidth = parseFloat(window.getComputedStyle(svg).width) || box.width, zoom = box.width / cssWidth, bodies = {};
		let ring = null, count = 0;
		svg.querySelectorAll('text, g, circle, path, span').forEach((n)=>{
			const id = BODIES.get(n);
			if(id && !bodies[id]){ const r = n.getBoundingClientRect(); if(visible(r)){ const t = n.tagName.toLowerCase() === 'text' ? n : (n.querySelector('text') || n); bodies[id] = { x: r.left + r.width / 2, y: r.top + r.height / 2, node: t, ...drawnScale(t, zoom) }; count += 1; } }
			if(!ring && RINGS.has(n)){ const r = n.getBoundingClientRect(); if(visible(r)){ ring = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: n.getBBox().width / 2 * drawnScale(n, zoom).k }; } }
		});
		if(count && (!best || count > best.count)){ best = { svg, box, bodies, ring, count }; }
	});
	return best;
}
