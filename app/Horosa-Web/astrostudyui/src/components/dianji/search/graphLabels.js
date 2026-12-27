// 图谱上节点名的收尾摆位:中心以上的节点,连线从名字正下方那一侧过来 —— 名字写在图形下面就被线穿过去。
// 能挪到图形上面的挪上去(不压别的图形、别的名字、线上的字);顶上不够高时画布往上让出一截(top 为负)。只动坐标,不改谁出现、写几个字。
const GAP = 3;
const hit = (a, b)=>a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// 菱形的上角比半径高出四分之一
const topOf = (n)=>n.y - n.r * (n.kind === 'person' ? 1 : 1.25);

export function liftLabels(g){
	const nodes = g.nodes.map((n)=>({ ...n }));
	const words = g.edges.filter((e)=>e.label).map((e)=>({ x: e.lx - e.lw / 2, y: e.ly - 9, w: e.lw, h: 18 }));
	nodes.forEach((n)=>{
		if(n.kind === 'source' || !n.lbox || n.anchor !== 'middle' || n.y > g.center.y - g.center.r || n.lbox.y < n.y){ return; }
		const box = { ...n.lbox, y: topOf(n) - GAP - n.lbox.h };
		const taken = nodes.some((o)=>o.id !== n.id && (hit(box, { x: o.x - o.r, y: o.y - o.r, w: o.r * 2, h: o.r * 2 }) || (o.lbox && hit(box, o.lbox)))) || words.some((w)=>hit(box, w));
		if(taken){ return; }
		const d = box.y - n.lbox.y;
		n.lbox = box; n.ly += d; n.lsy += d;
	});
	const top = Math.min(0, ...nodes.map((n)=>(n.lbox ? Math.floor(n.lbox.y - 4) : 0)));
	return { ...g, nodes, top };
}
