// 圆周上的字形避让(星盘行星字形、轮盘标签共用):按黄经排序后,相邻间距不足 minSep 的两两推开,迭代到稳定;
// 只动显示角,引线 / 刻度仍指向真实黄经。返回值与输入同序(未取模,调用方需要时自己归一)。
// 不能对相邻间距取模:推开时相邻两点会暂时换位,取模后间距变成「将近一整圈」被当成够远,两颗星就叠在一起不动了
// (双黄道日月同度叠字即此)。排序后的展开值直接相减,换位算出负数照样继续推;只有末首那一对跨 360。
export function spreadAngles(lons, minSep){
	const n = lons.length;
	const order = lons.map((lon, idx) => ({ idx, lon: ((lon % 360) + 360) % 360 })).sort((a, b) => a.lon - b.lon);
	const pos = order.map((o) => o.lon);
	if(n < 2){ return lons.slice(); }
	for(let round = 0; round < 200; round++){
		let moved = false;
		for(let i = 0; i < n; i++){
			const j = (i + 1) % n;
			const gap = i === n - 1 ? pos[0] + 360 - pos[i] : pos[j] - pos[i];
			if(gap < minSep - 1e-6){
				const push = (minSep - gap) / 2;
				pos[i] -= push;
				pos[j] += push;
				moved = true;
			}
		}
		if(!moved){ break; }
	}
	const out = new Array(n);
	order.forEach((o, i) => { out[o.idx] = pos[i]; });
	return out;
}

// 圈上一个字框在切线方向的半长:字是正着写的,盘在转,同一个字在左右两侧占高、在上下两头占宽。
// ang = 盘内角度(弧度,0 在盘内正上、逆时针),turn = 把盘内坐标转成屏幕方向的角(弧度)
export function tangentHalf(ang, turn, halfW, halfH){
	const x = -Math.cos(ang), y = Math.sin(ang);
	return halfW * Math.abs(x * Math.cos(turn) - y * Math.sin(turn)) + halfH * Math.abs(x * Math.sin(turn) + y * Math.cos(turn));
}

// 圈外横写的名字:挨得近的竖着错开,一律往离水平中线更远的一边让,不会压回盘上。
// items = [{ x, y, w, h, right }](h 不给 = 一行)(x / y 以盘心为原点,right = 写在右侧、从 x 往右写),返回每项该挪多少 y
export function stackOutsideLabels(items, lineH){
	const hOf = (i)=>items[i].h || lineH;
	const dy = items.map(()=>0);
	const span = (i)=>(items[i].right ? [items[i].x, items[i].x + items[i].w] : [items[i].x - items[i].w, items[i].x]);
	const placed = [];
	items.map((_, i)=>i).sort((a, b)=>Math.abs(items[a].y) - Math.abs(items[b].y)).forEach((i)=>{
		const dir = items[i].y < 0 ? -1 : 1, s = span(i);
		let y = items[i].y;
		for(let moved = true, n = 0; moved && n <= placed.length; n += 1){
			moved = false;
			placed.forEach((p)=>{ const need = (hOf(i) + p.h) / 2; if(s[0] < p.s[1] && s[1] > p.s[0] && Math.abs(y - p.y) < need - 0.01){ y = p.y + dir * need; moved = true; } });
		}
		dy[i] = y - items[i].y;
		placed.push({ s, y, h: hOf(i) });
	});
	return dy;
}
