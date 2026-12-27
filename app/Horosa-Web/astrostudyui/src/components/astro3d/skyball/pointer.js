// 浑天仪 · 指针:拖动转向(松手带一点惯性)、双指 / 触控板捏合、滚轮缩放、点选、悬停、双击进出全屏。
import { clamp } from '../../planetarium/sky/vec';
import { pointerToLocal } from '../../../utils/zoomDomain';

export const calm = ()=>!!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** 把指针事件接到引擎上;返回一次性撤掉全部监听的函数 */
export function bindPointer(engine, el){
	const at = (e)=>{ const p = pointerToLocal(e, el); return [p.x, p.y]; };
	const offs = [];
	const listen = (name, fn, opt)=>{ el.addEventListener(name, fn, opt); offs.push(()=>el.removeEventListener(name, fn, opt)); };
	const touches = new Map();
	const pinch = ()=>{ const [a, b] = Array.from(touches.values()); return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
	let down = null, two = null, gesture = null, hoverAt = 0;
	listen('pointerdown', (e)=>{
		if(e.button > 0){ return; }
		const p = at(e);
		touches.set(e.pointerId, p);
		if(el.setPointerCapture){ try{ el.setPointerCapture(e.pointerId); }catch(err){ /* 合成事件没有真实指针 */ } }
		engine.halt();
		if(touches.size === 2){ two = pinch(); down = null; return; }
		down = { p, start: p, moved: false, trace: [[performance.now(), p]] };
		el.style.cursor = 'grabbing';
	});
	listen('pointermove', (e)=>{
		const p = at(e);
		if(touches.has(e.pointerId)){ touches.set(e.pointerId, p); }
		if(two && touches.size === 2){ const n = pinch(); engine.zoomTo(engine.view.zoom * n.d / Math.max(1, two.d), [n.x, n.y]); two = n; return; }
		if(!down){
			const now = performance.now();
			if(now - hoverAt > 45 && !touches.size){ hoverAt = now; el.style.cursor = engine.hoverAt(p) ? 'pointer' : (engine.measure ? 'crosshair' : 'grab'); }
			return;
		}
		if(!down.moved && Math.hypot(p[0] - down.start[0], p[1] - down.start[1]) < 4){ return; }
		down.moved = true;
		engine.dragBy(p[0] - down.p[0], p[1] - down.p[1]);
		down.p = p;
		down.trace.push([performance.now(), p]);
		if(down.trace.length > 6){ down.trace.shift(); }
	});
	listen('pointerup', (e)=>{
		touches.delete(e.pointerId);
		if(two){ two = null; return; }
		const d = down;
		down = null;
		el.style.cursor = 'grab';
		if(!d){ return; }
		if(!d.moved){ engine.click(d.start); return; }
		const a = d.trace[0], b = d.trace[d.trace.length - 1], t = (performance.now() - a[0]) / 1000;
		if(performance.now() - b[0] < 60 && t > 0.01 && !calm()){ const x = (b[1][0] - a[1][0]) / t, y = (b[1][1] - a[1][1]) / t; if(Math.hypot(x, y) > 90){ engine.glide(clamp(x, -2200, 2200), clamp(y, -2200, 2200)); } }
	});
	listen('pointercancel', (e)=>{ touches.delete(e.pointerId); down = null; two = null; el.style.cursor = 'grab'; });
	listen('pointerleave', ()=>engine.hoverAt(null));
	listen('dblclick', (e)=>{ e.preventDefault(); if(engine.onDouble){ engine.onDouble(); } });
	listen('wheel', (e)=>{
		e.preventDefault();
		const unitPx = e.deltaMode === 1 ? 18 : (e.deltaMode === 2 ? 300 : 1), dy = clamp(e.deltaY * unitPx, -240, 240);
		engine.zoomBy(Math.exp(-dy * (e.ctrlKey ? 0.011 : 0.0021)), at(e));
	}, { passive: false });
	// 触控板捏合(系统浏览器内核用自己的手势事件)
	listen('gesturestart', (e)=>{ e.preventDefault(); gesture = { zoom: engine.view.zoom, p: at(e) }; }, { passive: false });
	listen('gesturechange', (e)=>{ e.preventDefault(); if(gesture && e.scale > 0){ engine.zoomTo(gesture.zoom * e.scale, gesture.p); } }, { passive: false });
	listen('gestureend', (e)=>{ e.preventDefault(); gesture = null; }, { passive: false });
	return ()=>offs.forEach((f)=>f());
}
