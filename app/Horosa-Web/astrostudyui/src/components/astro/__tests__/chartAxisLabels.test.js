// 星盘四轴(Asc / MC / Desc / IC)的名牌:不压在自己的轴线与附近的宫头线上,沿圈让到较空的一侧;行星仍按原来的办法疏开。
import { axisLabelBlock, placementMethods } from '../chartCircle/placement';
import * as AstroConst from '../../../constants/AstroConst';

const OFF = 4;
const LINES = [100];   // 轴线所在黄经
const place = (list, blockOf, gap = 6)=>{
	const objects = list.map(([id, lon])=>({ id, lon }));
	placementMethods.declusterPlanetPositions(objects, new Set(list.map(([id])=>id)), gap, blockOf);
	return objects.reduce((m, o)=>({ ...m, [o.id]: o.poslon }), {});
};
const forAxis = (lines)=>(p)=>(p.id === AstroConst.ASC ? axisLabelBlock(p.lon, lines, OFF) : null);
const away = (a, b)=>Math.abs(((a - b + 540) % 360 + 360) % 360 - 180);

test('要让开的一段:一条线往两边各让一个名牌宽;几条线挨着连成一段;附近没有线就不让', ()=>{
	expect(axisLabelBlock(100, [100], OFF)).toEqual({ lo: -4, hi: 4 });
	expect(axisLabelBlock(100, [100, 102], OFF)).toEqual({ lo: -4, hi: 6 });
	expect(axisLabelBlock(100, [130], OFF)).toBeNull();
	expect(axisLabelBlock(359, [1], OFF)).toEqual({ lo: -2, hi: 6 });   // 跨 0° 照样认得
});

test('名牌离线至少一个名牌宽,往没有行星的那一侧让', ()=>{
	const right = place([[AstroConst.ASC, 100], [AstroConst.SUN, 108]], forAxis(LINES));
	expect(right[AstroConst.ASC]).toBeCloseTo(96, 6);
	expect(right[AstroConst.SUN]).toBe(108);
	const left = place([[AstroConst.ASC, 100], [AstroConst.SUN, 92]], forAxis(LINES));
	expect(left[AstroConst.ASC]).toBeCloseTo(104, 6);
	expect(left[AstroConst.SUN]).toBe(92);
});

test('两侧都挤时:名牌仍不压线,行星往外疏开,彼此不叠', ()=>{
	const p = place([[AstroConst.ASC, 100], [AstroConst.SUN, 97], [AstroConst.MOON, 103]], forAxis(LINES));
	expect(away(p[AstroConst.ASC], 100)).toBeGreaterThanOrEqual(OFF - 1e-6);
	const at = Object.values(p).sort((a, b)=>a - b);
	expect(at[1] - at[0]).toBeGreaterThanOrEqual(6 - 1e-6);
	expect(at[2] - at[1]).toBeGreaterThanOrEqual(6 - 1e-6);
});

test('没有轴线可让的点(行星)位置与原来一样', ()=>{
	const list = [[AstroConst.SUN, 40], [AstroConst.MOON, 42], [AstroConst.MARS, 200]];
	expect(place(list, forAxis([40]))).toEqual(place(list));
});
