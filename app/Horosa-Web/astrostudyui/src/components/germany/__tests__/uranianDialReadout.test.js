// 指针读数 / 盘上相位 / 太阳弧换算 / 盘位:量化盘重做时新加的纯函数,逐条手算对拍。
import { axisReadout, dialAspects, signedDial, solarArcDirections, spreadDialAngles } from '../../../utils/uranianDial';
import { SA_KEYS, SA_MULTIPLES, normalizeSaKey, solarArcOf, solarArcYears } from '../../../utils/uranianSolarArc';
import { dialPosition, dialSteps, degMinText } from '../uranianDialShared';
import { wheelOffset } from '../MidpointOverlay';
import { midpointMeaning } from '../GermanyKit';
import { conjunctionRows } from '../../auxchart/auxTableCells';
import { getStoredUranianDisplay, saveUranianDisplay, FRAME_OPTIONS } from '../UranianDialStyle';

const P = (id, lon)=>({ id, lon });
const hit = (list, kind, ...ids)=>list.find((h)=>h.kind === kind && (kind === 'body' ? h.id === ids[0] : [h.a, h.b].sort().join() === ids.slice().sort().join()));

describe('指针读数:近端 / 正对面 / 垂直的两头', ()=>{
	const pts = [P('Sun', 100), P('Moon', 10.4), P('Mars', 55.5), P('Venus', 32.4), P('Saturn', 90), P('Jupiter', 110)];
	it('90° 盘:指针 10° 上,相差 90° 倍数的算近端', ()=>{
		const r = axisReadout(pts, 10, 90, 1);
		expect(hit(r, 'body', 'Sun')).toMatchObject({ arm: 'near' });
		expect(hit(r, 'body', 'Sun').sep).toBeCloseTo(0, 9);
		expect(hit(r, 'body', 'Moon')).toMatchObject({ arm: 'near' });
		expect(hit(r, 'body', 'Moon').sep).toBeCloseTo(0.4, 9);
	});
	it('相差 45° / 135° 的在正对面(盘上隔半圈)', ()=>{
		const r = axisReadout(pts, 10, 90, 1);
		expect(hit(r, 'body', 'Mars')).toMatchObject({ arm: 'far' });
		expect(hit(r, 'body', 'Mars').sep).toBeCloseTo(0.5, 9);
		expect(hit(axisReadout(pts, 10, 90, 1, { far: false }), 'body', 'Mars')).toBeUndefined();
	});
	it('22.5° / 67.5° 只在开了十字指针时报', ()=>{
		expect(hit(axisReadout(pts, 10, 90, 1), 'body', 'Venus')).toBeUndefined();
		const r = axisReadout(pts, 10, 90, 1, { cross: true });
		expect(hit(r, 'body', 'Venus')).toMatchObject({ arm: 'cross' });
		expect(hit(r, 'body', 'Venus').sep).toBeCloseTo(0.1, 9);
	});
	it('指针两边隔得一样远的一对 = 中点在轴上,报出各隔几度', ()=>{
		const m = hit(axisReadout(pts, 100, 360, 0.5), 'mid', 'Saturn', 'Jupiter');   // 90 与 110 的中点是 100
		expect(m).toMatchObject({ arm: 'near' });
		expect(m.dist).toBeCloseTo(10, 9);
		expect(signedDial(90, 100, 360)).toBe(-10);
		expect(signedDial(110, 100, 360)).toBe(10);
	});
	it('同一对不重复报,只留误差最小的那一头', ()=>{
		const r = axisReadout(pts, 10, 90, 45, { cross: true });
		const keys = r.map((h)=>`${h.kind}|${h.kind === 'body' ? h.id : [h.a, h.b].sort().join('+')}`);
		expect(new Set(keys).size).toBe(keys.length);
	});
});

describe('盘上相位', ()=>{
	it('90° 盘:0 / 90 / 180 重合,45 / 135 正对;写出实际是哪个相位', ()=>{
		const list = dialAspects([P('A', 0), P('B', 180.3), P('C', 44.8), P('D', 315.5)], 90, 1);
		const of = (a, b)=>list.find((x)=>x.a === a && x.b === b);
		expect(of('A', 'B')).toMatchObject({ aspect: 180, arm: 'near' });
		expect(of('A', 'B').sep).toBeCloseTo(0.3, 9);
		expect(of('A', 'C')).toMatchObject({ aspect: 45, arm: 'far' });
		expect(of('A', 'D')).toMatchObject({ aspect: 45, arm: 'far' });
		expect(of('B', 'C')).toMatchObject({ aspect: 135, arm: 'far' });
		expect(of('C', 'D')).toMatchObject({ aspect: 90, arm: 'near' });
	});
	it('容许度外不报;只看含个人点时按集合筛', ()=>{
		expect(dialAspects([P('A', 0), P('B', 92)], 90, 1)).toEqual([]);
		const personal = new Set(['A']);
		const list = dialAspects([P('A', 0), P('B', 90), P('C', 180)], 90, 1, { personal, onlyPersonal: true });
		expect(list.map((x)=>x.a + x.b).sort()).toEqual(['AB', 'AC']);
	});
});

describe('太阳弧换算', ()=>{
	// 星历(莫希尔)算出的太阳黄经增量:出生后第 N 天 = 第 N 岁
	const TRUE_ARC = [
		[2451545, [[10, 10.1952], [30, 30.5423], [60, 60.8408], [90, 90.705]]],
		[2448073.25, [[10, 9.5323], [30, 28.6287], [60, 57.4551], [90, 86.6695]]],
	];
	it('真太阳弧与星历逐点相差不到 0.01°', ()=>{
		TRUE_ARC.forEach(([jd, rows])=>rows.forEach(([years, arc])=>expect(Math.abs(solarArcOf('true', years, jd) - arc)).toBeLessThan(0.01)));
	});
	it('四种口径来回换算一致', ()=>{
		SA_KEYS.forEach((key)=>[1, 27.4, 63].forEach((y)=>expect(solarArcYears(key, solarArcOf(key, y, 2448073.25), 2448073.25)).toBeCloseTo(y, 6)));
	});
	it('没有出生儒略日时真太阳弧按均日弧;不认的键回均日弧', ()=>{
		expect(solarArcOf('true', 30, null)).toBe(solarArcOf('naibod', 30));
		expect(normalizeSaKey('whatever')).toBe('naibod');
		expect(solarArcOf('oneDeg', 30)).toBe(30);
		expect(SA_MULTIPLES).toEqual({ full: 1, half: 0.5, double: 2 });
	});
	it('到期表按传入的换算函数折岁数', ()=>{
		const rows = solarArcDirections([P('Sun', 0), P('Mars', 30)], 90, { yearsOf: (deg)=>deg * 2, maxAge: 1000 });
		const full = rows.find((r)=>r.a === 'Sun' && r.b === 'Mars' && r.type === 'full' && !r.fold);
		expect(full.age).toBeCloseTo(60, 9);
	});
});

describe('盘位与刻度', ()=>{
	it('90° 盘上一处对应四个座的同一度;360° 盘只有一个', ()=>{
		expect(dialPosition(192.5, 90)).toEqual({ deg: 12.5, signs: ['Aries', 'Cancer', 'Libra', 'Capricorn'], dial: 12.5 });
		expect(dialPosition(42, 90).signs).toEqual(['Taurus', 'Leo', 'Scorpio', 'Aquarius']);
		expect(dialPosition(192.5, 360).signs).toEqual(['Libra']);
		expect(dialPosition(100, 90, true)).toEqual({ deg: 10, signs: ['Cancer'], dial: 10 });
		expect(dialPosition(50, 45).signs).toEqual([]);   // 45° 盘折回去各处座内度数不同,不写座
	});
	it('大刻度不超过 12 条', ()=>{
		[360, 90, 45, 22.5, 11.25, 5.625].forEach((b)=>{
			const s = dialSteps(b);
			expect(b / s.major).toBeLessThanOrEqual(12);
			expect(s.minor).toBeLessThan(s.major);
		});
	});
	it('度分进位不出 60′', ()=>{
		expect(degMinText(12.9999)).toBe('13°00′');
		expect(degMinText(-3.5)).toBe('−3°30′');
		expect(degMinText(NaN)).toBe('—');
	});
});

describe('盖在星盘上的标记:盘的转角', ()=>{
	it('上升在正左时按上升黄经取准值;样本与它差得远(盘按别的方式摆)就用样本', ()=>{
		expect(wheelOffset([], 100)).toBe(80);
		expect(wheelOffset([{ lon: 10, angle: 91 }, { lon: 200, angle: 279.5 }], 100)).toBe(80);
		expect(wheelOffset([{ lon: 10, angle: 190 }, { lon: 200, angle: 20 }], 100)).toBeCloseTo(180, 6);
	});
});

describe('显示偏好:旧存档照样读', ()=>{
	const KEY = 'horosa.uranian.dial.v1';
	const keep = localStorage.getItem(KEY);
	afterAll(()=>{ if(keep === null){ localStorage.removeItem(KEY); }else{ localStorage.setItem(KEY, keep); } });
	it('以前存的右栏页签对应到现在的那一页', ()=>{
		const map = { reading: 'axis', midpoint: 'tree', solararc: 'timing', contact: 'aspect', rectify: 'timing', tnp: 'reference', picture: 'picture', 乱写: 'axis' };
		Object.keys(map).forEach((old)=>{
			localStorage.setItem(KEY, JSON.stringify({ activeRightTab: old }));
			expect([old, getStoredUranianDisplay().activeRightTab]).toEqual([old, map[old]]);
		});
	});
	it('选过的框、弧的倍数、真太阳弧存得下;不认的回缺省', ()=>{
		saveUranianDisplay({ houseFrame: 'moon', saMul: 'half', saKey: 'true' });
		expect(getStoredUranianDisplay()).toMatchObject({ houseFrame: 'moon', saMul: 'half', saKey: 'true' });
		localStorage.setItem(KEY, JSON.stringify({ houseFrame: 'x', saMul: 'x', saKey: 'x' }));
		expect(getStoredUranianDisplay()).toMatchObject({ houseFrame: 'meridian', saMul: 'full', saKey: 'naibod' });
		expect(FRAME_OPTIONS).toHaveLength(6);
	});
});

describe('挤在一起的星名错开', ()=>{
	const at = (list)=>list.map((lon)=>({ displayAngle: lon }));
	// 按画出来的先后量相邻两颗隔多远(末一颗接回头一颗)
	const gaps = (rows)=>{ const a = rows.map((x)=>((x.glyphAngle % 360) + 360) % 360).sort((x, y)=>x - y); return a.map((v, i)=>(i ? v - a[i - 1] : v + 360 - a[a.length - 1])); };
	it('一串跨过 0° 也错得开', ()=>{
		[undefined, { center: true }].forEach((opts)=>{
			const rows = spreadDialAngles(at([356.5, 356.53, 0, 3.24, 6.52, 200]), 6.4, opts);
			expect(rows).toHaveLength(6);
			expect(Math.min(...gaps(rows))).toBeGreaterThanOrEqual(6.4 - 1e-9);
		});
	});
	it('往两边匀开:一串的正中不动,单独的星不挪', ()=>{
		const rows = spreadDialAngles(at([359, 1, 90]), 6, { center: true });
		const of = (lon)=>rows.find((r)=>r.displayAngle === lon).glyphAngle % 360;
		expect(of(359)).toBeCloseTo(357, 9);
		expect(of(1)).toBeCloseTo(3, 9);
		expect(of(90)).toBeCloseTo(90, 9);
	});
	it('多到一圈放不下时平分一圈', ()=>{
		const rows = spreadDialAngles(at(Array.from({ length: 40 }, (_, i)=>i)), 20, { center: true });
		expect(Math.min(...gaps(rows))).toBeCloseTo(9, 6);
	});
});

describe('右栏的文字', ()=>{
	it('一颗星落在一对中点上:先写式子,再写这一对的意思', ()=>{
		expect(midpointMeaning('Sun', 'Moon', 'Saturn')).toMatch(/^土星 = 太阳\/月亮 · ./);
	});
	it('合相表同一对只列一次', ()=>{
		const rows = conjunctionRows([{ a: 'Venus', b: 'Asc', orb: 0.5 }, { a: 'Asc', b: 'Venus', orb: 0.5 }, { a: 'Sun', b: 'Moon', orb: 1 }]);
		expect(rows.map((r)=>r.key)).toEqual(['Venus-Asc', 'Sun-Moon']);
	});
});
