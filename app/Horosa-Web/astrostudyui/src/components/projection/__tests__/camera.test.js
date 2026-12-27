import { chartFrame, lookFrame, turn, project, between, ecliptic, greatCircle, foldToAxis, fitRing, arc, dropToEcliptic, dot, cross, unit } from '../camera';

const near = (a, b, d = 9)=>a.forEach((v, i)=>expect(v).toBeCloseTo(b[i], d));
const top = (asc, extra)=>({ frame: chartFrame(asc), k: 0, scale: 100, x: 0, y: 0, ...extra });

describe('天空化成平面盘 · 镜头', ()=>{
	it('平面盘的方位:上升在左、下降在右、黄经逆时针增加', ()=>{
		[0, 77, 213.4].forEach((asc)=>{
			const cam = top(asc);
			near(project(cam, ecliptic(asc, 0)).slice(0, 2), [-100, 0]);
			near(project(cam, ecliptic(asc + 180, 0)).slice(0, 2), [100, 0]);
			near(project(cam, ecliptic(asc + 90, 0)).slice(0, 2), [0, 100]);       // 屏幕 y 向下:逆时针先到下方(第一宫在地平下)
			near(project(cam, ecliptic(asc + 270, 0)).slice(0, 2), [0, -100]);
		});
	});

	it('k = 1 就是立体投影:离视线 θ 处的半径 = 2 tan(θ / 2)', ()=>{
		const f = unit([0.3, -0.8, 0.4]), frame = lookFrame(f, [0, 0, 1]), side = unit(cross(f, [0, 0, 1]));
		[10, 60, 120].forEach((d)=>{
			const a = d * Math.PI / 180, v = f.map((x, i)=>x * Math.cos(a) + side[i] * Math.sin(a));
			const p = project({ frame, k: 1, scale: 50, x: 0, y: 0 }, v);
			expect(p[0]).toBeCloseTo(50 * 2 * Math.tan(a / 2), 9);
			expect(p[1]).toBeCloseTo(0, 9);
		});
	});

	it('转镜头途中始终是正交的左手架,两头分毫不差', ()=>{
		const a = lookFrame(unit([0.2, 0.9, -0.1]), [0, 0, 1]), b = chartFrame(140);
		near(turn(a, b, 0).flat(), a.flat()); near(turn(a, b, 1).flat(), b.flat());
		[0.001, 0.25, 0.5, 0.9, 0.999].forEach((t)=>{
			const m = turn(a, b, t);
			m.forEach((r)=>expect(dot(r, r)).toBeCloseTo(1, 9));
			near(cross(m[0], m[1]), m[2].map((v)=>-v));
		});
		near(turn(a, b, 1e-6).flat(), a.flat(), 4);
	});

	it('整段镜头连续:每走千分之一,黄道上的点位移都不大', ()=>{
		const from = { frame: lookFrame(unit([0.5, -0.5, 0.3]), [0, 0.3, 1]), k: 1, scale: 900, x: 640, y: 400 }, to = top(30, { scale: 280, x: 700, y: 420 });
		for(let lon = 0; lon < 360; lon += 30){
			let last = null;
			for(let i = 0; i <= 1000; i += 1){
				const p = project(between(from, to, i / 1000), ecliptic(lon, 0));
				if(p && last && Math.abs(p[0] - 640) < 900 && Math.abs(p[1] - 400) < 700){ expect(Math.hypot(p[0] - last[0], p[1] - last[1])).toBeLessThan(40); }
				last = p;
			}
		}
	});

	it('地平圈收成升降轴:两头不动,别处落到轴上;天体沿黄纬落到黄道', ()=>{
		const asc = ecliptic(50, 0), pole = unit([0.2, 0.4, 0.7].map((v, i)=>v - asc[i] * dot(asc, [0.2, 0.4, 0.7])));
		const ring = greatCircle(asc, pole, 72);
		ring.forEach((p)=>expect(dot(p, pole)).toBeCloseTo(0, 9));
		const flat = foldToAxis(ring, asc, 1);
		near(flat[0], asc);
		flat.forEach((p)=>near(cross(p, asc), [0, 0, 0]));
		near(dropToEcliptic(210, 5, 0), ecliptic(210, 5)); near(dropToEcliptic(210, 5, 1), ecliptic(210, 0));
	});

	it('盘的朝向从星的落点量出来;顺时针的盘不硬转;罗计对调过的认得出来', ()=>{
		const asc = 52, bodies = [['Sun', 270], ['Moon', 66], ['Mars', 158], ['Saturn', 8], ['North Node', 323], ['South Node', 143]].map(([id, lon])=>({ id, lon })), ring = { x: 400, y: 300 };
		const place = (rot, way, names = {})=>bodies.reduce((o, b)=>{ const a = (way * (180 + b.lon - asc) + rot) * Math.PI / 180; o[names[b.id] || b.id] = { x: ring.x + 200 * Math.cos(a), y: ring.y - 200 * Math.sin(a) }; return o; }, {});
		[0, 37, -140, 179].forEach((rot)=>{ const f = fitRing(bodies, place(rot, 1), ring, asc); expect(f.turn).toBeCloseTo(rot, 6); expect(f.swap).toBe(false); });
		expect(fitRing(bodies, place(20, -1), ring, asc).turn).toBe(null);
		const f = fitRing(bodies, place(-130, 1, { 'North Node': 'South Node', 'South Node': 'North Node' }), ring, asc);
		expect(f.turn).toBeCloseTo(-130, 6); expect(f.swap).toBe(true);
		// 转过之后,天球上的星正落在盘上的星那里
		const at = place(-130, 1), p = project(top(asc - f.turn, { scale: 200, x: ring.x, y: ring.y }), ecliptic(270, 0));
		near(p.slice(0, 2), [at.Sun.x, at.Sun.y], 6);
	});

	it('弧线过渡:两头准,途中不穿过圆心', ()=>{
		const c = { x: 0, y: 0 };
		near(arc([100, 0], [-60, 1], c, 0), [100, 0]); near(arc([100, 0], [-60, 1], c, 1), [-60, 1]);
		[0.2, 0.5, 0.8].forEach((t)=>expect(Math.hypot(...arc([100, 0], [-60, 1], c, t))).toBeGreaterThan(59));
	});
});
