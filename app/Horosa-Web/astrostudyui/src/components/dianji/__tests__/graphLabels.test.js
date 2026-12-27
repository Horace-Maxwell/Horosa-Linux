// 关系图谱的节点名:中心以上的节点,连线从名字正下方过来,名字挪到图形上面;挪上去会压到别人的不挪;顶上不够高时画布往上让
import { liftLabels } from '../search/graphLabels';

const box = (x, y, w = 40, h = 30)=>({ x: x - w / 2, y, w, h });
const node = (id, x, y, more)=>({ id, kind: 'term', x, y, r: 10, anchor: 'middle', lbox: box(x, y + 14), ly: y + 26, lsy: y + 40, ...more });
const graph = (nodes, edges)=>({ center: { x: 200, y: 200, r: 24 }, nodes, edges: edges || [] });

test('🔴 中心以上的节点:名字整块挪到图形上面,图形与名字的两行一起动;原图不改', ()=>{
	const src = node('a', 200, 100);
	const g = graph([src]);
	const out = liftLabels(g);
	const a = out.nodes[0];
	expect(a.lbox.y + a.lbox.h).toBeLessThanOrEqual(100 - 12.5);          // 在菱形上角以上
	expect(a.ly - src.ly).toBe(a.lbox.y - src.lbox.y);
	expect(a.lsy - src.lsy).toBe(a.lbox.y - src.lbox.y);
	expect(src.lbox.y).toBe(114);
	expect(out.top).toBe(0);
});

test('中心以下的节点、出自的书、名字写在侧面的:照旧', ()=>{
	const list = [node('b', 200, 300), node('s', 120, 100, { kind: 'source' }), node('e', 300, 100, { anchor: 'start' })];
	expect(liftLabels(graph(list)).nodes).toEqual(list);
});

test('挪上去会压到别的图形、别的名字或线上的字:不挪', ()=>{
	const up = node('up', 200, 70, { kind: 'source', lbox: null });
	expect(liftLabels(graph([node('a', 200, 100), up])).nodes[0].lbox.y).toBe(114);
	const edge = { label: '忌', lx: 200, ly: 75, lw: 20 };
	expect(liftLabels(graph([node('a', 200, 100)], [edge])).nodes[0].lbox.y).toBe(114);
});

test('顶上不够高:画布往上让出一截,名字不被裁掉', ()=>{
	const out = liftLabels(graph([node('a', 200, 30)]));
	expect(out.nodes[0].lbox.y).toBeLessThan(0);
	expect(out.top).toBeLessThan(out.nodes[0].lbox.y);
});
