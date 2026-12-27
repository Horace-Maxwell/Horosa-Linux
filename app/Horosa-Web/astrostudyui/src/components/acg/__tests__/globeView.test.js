// 地球仪的镜头、海陆底图与线段缓冲。
import { angleOf, angleToArc, latLonOf, splitCoastBorders, unitOf, wrapLon } from '../../../utils/acgGeometry';
import { buildAcgLines } from '../../../utils/acgLineModel';
import chart from '../../../utils/__tests__/fixtures/acgLondon1990.json';
import { acgTheme } from '../AcgD3Map';
import { GLOBE_FAR_DASH } from '../acgInk';
import { readPlace, withLand } from '../AcgPlaceSearch';
import { formatKm, formatPlace } from '../acgFormat';
import { EarthView, MAX_LAT, MAX_ZOOM, MIN_ZOOM } from '../globe/EarthView';
import { LineSet, pathOf, SEGMENT_BYTES } from '../globe/lineSet';
import { glide } from '../globe/GlobeEngine';
import { buildShore, SHORE_BAND, shoreJob } from '../globe/shore';
import { globeTone, toneTowards } from '../globe/tone';
import world from '../world.geo.json';

const D = Math.PI / 180;
const view = (lon, lat, zoom = 1)=>{ const v = new EarthView(); v.resize(1200, 800); v.look(lon, lat, zoom); return v; };

describe('镜头', ()=>{
	it('屏幕 ⇄ 地面往返不差(< 1e-9 弧度),各种朝向与倍数都一样', ()=>{
		[[0, 0, 1], [139.7, 35.7, 3], [-170, -60, 0.8], [30, 84, 10]].forEach(([lon, lat, zoom])=>{
			const v = view(lon, lat, zoom);
			[[600, 400], [640, 380], [560, 300], [700, 520]].forEach(([x, y])=>{ const u = v.fromScreen(x, y), p = v.toScreen(u); expect(Math.hypot(p[0] - x, p[1] - y)).toBeLessThan(1e-6); expect(p[2]).toBeGreaterThan(0); expect(angleOf(u, v.fromScreen(p[0], p[1]))).toBeLessThan(1e-9); });
		});
	});
	it('左右不反:东在右、北在上;正对着的地方在正中', ()=>{
		const v = view(10, 20), c = v.toScreen(unitOf(20, 10));
		expect(Math.hypot(c[0] - v.cx, c[1] - v.cy)).toBeLessThan(1e-9);
		expect(v.toScreen(unitOf(20, 15))[0]).toBeGreaterThan(c[0]);
		expect(v.toScreen(unitOf(25, 10))[1]).toBeLessThan(c[1]);
	});
	it('球外没有地方;背面的点朝着人的分量是负的', ()=>{
		const v = view(0, 0);
		expect(v.fromScreen(v.cx + v.radius + 2, v.cy)).toBeNull();
		expect(v.fromScreen(5, 5)).toBeNull();
		expect(v.toScreen(unitOf(0, 180))[2]).toBeCloseTo(-1, 12);
	});
	it('按住拖:手指下的地点一直在手指下,北永远朝上,纬度夹在 ±85°', ()=>{
		const v = view(100, 30), u = v.fromScreen(620, 380);
		[[660, 420], [540, 300], [700, 350]].forEach(([x, y])=>{ v.anchor(u, x, y); const p = v.toScreen(u); expect(Math.hypot(p[0] - x, p[1] - y)).toBeLessThan(1e-6); expect(v.matrix[2]).toBe(0); });
		v.anchor(unitOf(80, 0), v.cx, v.cy + v.radius * 0.9);
		expect(Math.abs(v.lat)).toBeLessThanOrEqual(MAX_LAT);
	});
	it('向光标处缩放:那里的地点不动;倍数夹在 0.8–10', ()=>{
		const v = view(120, 25), u = v.fromScreen(720, 330);
		v.zoomTo(4, 720, 330);
		const p = v.toScreen(u);
		expect(Math.hypot(p[0] - 720, p[1] - 330)).toBeLessThan(1e-6);
		v.zoomTo(99); expect(v.zoom).toBe(MAX_ZOOM);
		v.zoomTo(0.01); expect(v.zoom).toBe(MIN_ZOOM);
	});
	it('右边被面板盖住时,球心挪到剩下的正中', ()=>{ const v = view(0, 0); v.inset = 400; v.refresh(); expect(v.cx).toBe(400); });
});

describe('地球 ⇄ 平面', ()=>{
	const flat = { mercator: false, scale: 230, x: 610, y: 405 };
	it('t = 1 与球完全重合', ()=>{
		const v = view(40, 15), place = [[10, 60], [50, 20], [-20, 90]].map(([la, lo])=>[v.place(la, lo), v.toScreen(unitOf(la, lo))]);
		place.forEach(([a, b])=>{ expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-9); expect(a[2]).toBeCloseTo(b[2], 12); });
	});
	it('t → 0 就是平面图:横为经度、纵为纬度(墨卡托时纵按墨卡托)', ()=>{
		const v = view(0, 0);
		v.flat = { ...flat, t: 0 };
		[[35, 139], [-60, -170], [84, 10]].forEach(([la, lo])=>{ const p = v.place(la, lo); expect(Math.abs(p[0] - (610 + lo * D * 230))).toBeLessThan(0.01); expect(Math.abs(p[1] - (405 - la * D * 230))).toBeLessThan(0.01); });
		v.flat = { ...flat, mercator: true, t: 0 };
		expect(Math.abs(v.place(60, 0)[1] - (405 - Math.log(Math.tan(75 * D)) * 230))).toBeLessThan(0.05);
	});
	it('着色器在 t < 0.02 用的展开式与原式接得上(每弧度 300 像素时差不到 0.03 像素)', ()=>{
		const t = 0.02;
		[3.1, -2, 0.4].forEach((l)=>{
			expect(Math.abs(Math.sin(t * l) / t - l * (1 - t * t * l * l / 6))).toBeLessThan(1e-4);
			expect(Math.abs((Math.cos(t * l) - 1) / t - (-t * l * l / 2))).toBeLessThan(1e-4);
		});
	});
	it('卷起来的路上:上下两口与背面的缝越卷越小,到球时合上', ()=>{
		const v = view(0, 0), gap = (t)=>{
			v.flat = { mercator: false, scale: v.radius, x: v.cx, y: v.cy, t };
			const [w, e] = [v.place(90, -179.999), v.place(90, 179.999)], [a, b] = [v.place(0, -179.999), v.place(0, 179.999)];
			return [Math.hypot(w[0] - e[0], w[1] - e[1]), Math.hypot(a[0] - b[0], a[1] - b[1])].map((x)=>x / v.radius);
		};
		const steps = [0.1, 0.3, 0.5, 0.7, 0.9, 0.99].map(gap);
		steps.reduce((p, q)=>{ expect(q[0]).toBeLessThan(p[0]); expect(q[1]).toBeLessThan(p[1]); return q; });
		expect(steps[2][0]).toBeLessThan(1.2); expect(steps[5][0]).toBeLessThan(0.002); expect(steps[5][1]).toBeLessThan(0.07);
	});
	it('走一程不到 0.9 秒,头尾都慢;每一步与帧率无关,停在正好的地方', ()=>{
		const walk = (hz)=>{ let p = 0, v = 0, n = 0; const at = []; while(p < 1 && n < 999){ [p, v] = glide(p, v, 1, 1 / hz); n += 1; at.push(p); } return { sec: n / hz, at, v }; };
		const a = walk(60), b = walk(120);
		[a, b].forEach((x)=>{ expect(x.sec).toBeGreaterThan(0.7); expect(x.sec).toBeLessThan(0.9); expect([x.at[x.at.length - 1], x.v]).toEqual([1, 0]); });
		a.at.reduce((p, q)=>{ expect(q).toBeGreaterThan(p); return q; });
		expect(a.at[0]).toBeLessThan(0.003); expect(1 - a.at[a.at.length - 3]).toBeLessThan(0.02);
		[10, 25, 40].forEach((k)=>expect(Math.abs(a.at[k] - b.at[k * 2 + 1])).toBeLessThan(0.01));
	});
	it('半路折返:从当前位置刹住再往回,位置一步也不跳', ()=>{
		let p = 0, v = 0; const at = [0];
		for(let k = 0; k < 25; k += 1){ [p, v] = glide(p, v, 1, 1 / 60); at.push(p); }
		const turn = p;
		for(let k = 0; k < 90 && p > 0; k += 1){ [p, v] = glide(p, v, 0, 1 / 60); at.push(p); }
		expect(p).toBe(0);
		expect(Math.max(...at)).toBeLessThan(turn + 0.09);
		at.reduce((a, b)=>{ expect(Math.abs(b - a)).toBeLessThan(0.035); return b; });
	});
	it('颜色也跟着走到平面图那一套', ()=>{
		const th = acgTheme('dark', 'classic'), tone = globeTone('dark', 'classic');
		expect(toneTowards(tone, th, 0)).toBe(tone);
		toneTowards(tone, th, 1).ocean.forEach((v, i)=>expect(v).toBeCloseTo(parseInt(th.ocean.slice(1 + i * 2, 3 + i * 2), 16) / 255, 9));
	});
});

describe('海陆底图', ()=>{
	const w = 512, h = 256, map = buildShore(world.features, w, h), at = (lat, lon, slot = 0)=>map[(Math.min(h - 1, Math.floor((90 - lat) / 180 * h)) * w + Math.floor((lon + 180) / 360 * w) % w) * 2 + slot];
	it('陆地为正、海为负:内陆海、国中国、跨日界线、两极都对', ()=>{
		[[39.9, 116.4], [48.9, 2.4], [23, 10], [-29.5, 28.3], [67, 179], [67, -178], [-89.8, 0], [-85, 120], [72, -40]].forEach(([la, lo])=>expect([la, lo, at(la, lo) > 0]).toEqual([la, lo, true]));
		[[0, -150], [30, -40], [42.5, 51], [43, 34], [89.8, 0], [58, 20], [-55, 0], [0, 179.9]].forEach(([la, lo])=>expect([la, lo, at(la, lo) < 0]).toEqual([la, lo, true]));
	});
	it('拆成小步分次算,与一次算完逐格相同;没有哪一步要很久才还', ()=>{
		const job = shoreJob(world.features, w, h); let calls = 0;
		job.steps.forEach((step)=>{ do{ calls += 1; }while(step()); });
		expect(calls).toBeGreaterThan(150);
		expect(job.out.every((x, i)=>x === map[i])).toBe(true);
	});
	it('岸边的格子记的是到最近海岸的真距离(度);再远一律到头', ()=>{
		const { coast } = splitCoastBorders(world.features);
		let checked = 0;
		for(let y = 20; y < h - 20; y += 29){ for(let x = 3; x < w; x += 37){
			const lat = 90 - (y + 0.5) * 180 / h, lon = (x + 0.5) * 360 / w - 180, u = unitOf(lat, lon), d = Math.min(...coast.map(([a, b])=>angleToArc(u, unitOf(a[1], a[0]), unitOf(b[1], b[0])))) / D;
			const got = Math.abs(map[(y * w + x) * 2]);
			expect(Math.abs(got - Math.min(SHORE_BAND, d))).toBeLessThan(0.01);
			if(d < SHORE_BAND){ checked += 1; }
		} }
		expect(checked).toBeGreaterThan(3);
	});
});

describe('线段缓冲', ()=>{
	const items = buildAcgLines({ value: chart, lines: null, showGeo: true, showLS: true, showParans: true, paranAll: true, showPoints: true }, acgTheme('dark', 'classic'), true);
	const bodies = new Map(Object.keys(chart.planets).map((k, i)=>[k, i])), set = new LineSet(items, bodies, GLOBE_FAR_DASH);
	it('线表里每一条线都在缓冲里,一条不多一条不少;点另放', ()=>{
		expect(set.lines.map((l)=>l.item.id)).toEqual(items.filter((x)=>x.kind !== 'point').map((x)=>x.id));
		expect(set.points.map((x)=>x.id)).toEqual(items.filter((x)=>x.kind === 'point').map((x)=>x.id));
		expect(set.buffer.byteLength).toBe(set.count * SEGMENT_BYTES);
	});
	it('相邻两点不超过 2°;段的后一端经度接着前一端走,不绕圈', ()=>{
		const f = new Float32Array(set.buffer);
		for(let i = 0; i < set.count; i += 1){
			const [lo0, la0, lo1, la1, s0, s1] = f.subarray(i * 8, i * 8 + 6);
			expect(Math.abs(lo1 - lo0)).toBeLessThanOrEqual(Math.PI + 1e-6);
			expect(angleOf(unitOf(la0 / D, lo0 / D), unitOf(la1 / D, lo1 / D)) / D).toBeLessThan(2.01);
			expect(s1).toBeGreaterThanOrEqual(s0);
		}
	});
	it('经线一直画到两极;纬线整圈同一纬度', ()=>{
		const mc = pathOf(items.find((x)=>x.id === 'Sun:mc')), eq = pathOf(items.find((x)=>x.id === 'geo:tropicN'));
		expect([mc[0][0], mc[mc.length - 1][0]]).toEqual([-90, 90]);
		expect(new Set(eq.map((p)=>p[0])).size).toBe(1);
		expect([eq[0][1], eq[eq.length - 1][1]]).toEqual([-180, 180]);
	});
	it('落、天底线在地球上是虚线,升、中天是实线', ()=>{
		const b = new Uint8Array(set.buffer), dash = (id)=>b[set.lines.find((l)=>l.item.id === id).from * SEGMENT_BYTES + 29];
		expect([dash('Sun:mc'), dash('Sun:asc')]).toEqual([0, 0]);
		expect(dash('Sun:ic')).toBeGreaterThan(0); expect(dash('Sun:desc')).toBe(dash('Sun:ic'));
	});
});

describe('写法', ()=>{
	it('距离与经纬度', ()=>{
		expect([formatKm(3.21), formatKm(182.4), formatKm(182.4, true)]).toEqual(['3.2 公里', '182 公里', '182 km (113 mi)']);
		expect(formatPlace(-33.868, 151.209, 2)).toBe('33.87°S 151.21°E');
	});
	it('同名的外国城市带国家代码,汉字地名不带', ()=>{ expect([withLand('York', 'GB'), withLand('纽约', 'US'), withLand('Beijing', '中国')]).toEqual(['York, GB', '纽约', 'Beijing']); });
	it('找地点认得经纬度的几种写法,认不出就按地名查', ()=>{
		expect(readPlace('35.01, 135.77')).toEqual({ name: '', lat: 35.01, lng: 135.77 });
		expect(readPlace('-33.87 151.2')).toEqual({ name: '', lat: -33.87, lng: 151.2 });
		expect(readPlace('0w08 51n30')).toEqual({ name: '', lat: 51.5, lng: -8 / 60 });
		['京都', 'New York', '95, 10', '12', ''].forEach((t)=>expect(readPlace(t)).toBeNull());
		expect(wrapLon(latLonOf(unitOf(10, 190)).lon)).toBeCloseTo(-170, 9);
	});
});
