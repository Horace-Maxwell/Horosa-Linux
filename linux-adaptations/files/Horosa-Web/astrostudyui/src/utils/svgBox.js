// 盘面 svg 的布局尺寸。直接读 clientWidth 会逼浏览器当场把整页排一遍版(WebKitGTK 上一次 4~50 毫秒),而一次重画要读好几回。
// 这里由 ResizeObserver 记着每个 svg 的尺寸:尺寸变了它在同一帧里先更新,盘面自己的观察器随后重画。
// 记着的是 0(收起的页面)时不作数,照样现读;换缩放档、拖窗、取盘图时临时改尺寸,由调用方先 forgetSvgBoxes()。
let boxes = new WeakMap();
let observer;

function read(node){
	return { width: node.clientWidth || 0, height: node.clientHeight || 0 };
}

export function svgBox(node){
	if(!node){ return { width: 0, height: 0 }; }
	const known = boxes.get(node);
	if(known && known.width > 0 && known.height > 0 && node.isConnected){ return known; }
	const box = read(node);
	if(typeof ResizeObserver === 'undefined'){ return box; }
	if(!observer){
		observer = new ResizeObserver((entries)=>entries.forEach((e)=>{ boxes.set(e.target, read(e.target)); }));
	}
	boxes.set(node, box);
	observer.observe(node);
	return box;
}

export function forgetSvgBoxes(){
	boxes = new WeakMap();
}

if(typeof window !== 'undefined' && window.addEventListener){
	window.addEventListener('resize', forgetSvgBoxes, true);
}
