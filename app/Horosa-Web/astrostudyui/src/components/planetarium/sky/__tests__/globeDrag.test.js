import { SkyView } from '../view';
import { SkyEngine } from '../SkyEngine';

// 从外面看天球:按住的那一点跟着指针走
function view(over = {}){
	const v = new SkyView();
	Object.assign(v, { globe: true, fov: 70, lon: 30, lat: 20 }, over);
	v.resize(1600, 870);
	return v;
}
describe('开场就是「星空不动」', ()=>{
	it('朝向仍是南方(南半球北方)离地 28 度,之后一帧帧跟着星走', ()=>{
		const turn = (deg)=>{ const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = Math.cos(0.9), t = Math.sin(0.9); return [c, -s, 0, s * k, c * k, -t, s * t, c * t, k]; };
		[-90, 90].forEach((lon)=>{
			const o = Object.create(SkyEngine.prototype);
			o.view = new SkyView(); o.view.resize(900, 600); o.view.mount = 'equator'; o.view.lon = lon; o.view.refresh();
			const want = o.view.center();
			o.scene = { eqToHor: turn(200) }; o.seat();
			o.view.center().forEach((x, i)=>expect(x).toBeCloseTo(want[i], 6));
			const { lon: ra, lat: dec } = o.view;
			o.scene = { eqToHor: turn(215) }; o.seat();
			expect([o.view.lon, o.view.lat]).toEqual([ra, dec]);
		});
	});
});

describe('从外面看天球时的拖动', ()=>{
	test.each([
		[[800, 435], [900, 435]], [[800, 435], [800, 330]], [[700, 500], [830, 380]], [[950, 300], [860, 420]], [[620, 450], [980, 520]],
	])('按住 %j 拖到 %j,那一点落在指针下面', (from, to)=>{
		[70, 30, 8].forEach((fov)=>{
			const v = view({ fov }), held = v.fromScreen(from[0], from[1]);
			v.drag(from, to);
			const now = v.toScreen(held);
			expect(now).not.toBeNull();
			expect(Math.hypot(now[0] - to[0], now[1] - to[1])).toBeLessThan(0.01);
		});
	});

	test('按在球外也往拖的方向转', ()=>{
		const v = view(), mark = v.fromScreen(800, 435);
		v.drag([60, 435], [120, 465]);
		const now = v.toScreen(mark);
		expect(now[0]).toBeGreaterThan(810);
		expect(now[1]).toBeGreaterThan(440);
	});

	test('一小步一小步地拖过球边,不会猛跳', ()=>{
		const v = view();
		let last = [v.lon, v.lat];
		for(let x = 800; x < 1500; x += 6){
			v.drag([x, 435], [x + 6, 435]);
			expect(Math.abs(v.lon - last[0])).toBeLessThan(6);
			last = [v.lon, v.lat];
		}
	});

	test('滚轮放大:指针下的那一点不动', ()=>{
		const v = view(), p = v.fromScreen(930, 380);
		v.zoomTo(12, 930, 380);
		const now = v.toScreen(p);
		expect(Math.hypot(now[0] - 930, now[1] - 380)).toBeLessThan(0.5);
	});
});
