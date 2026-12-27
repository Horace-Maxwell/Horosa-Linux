// 3D 星盘的两种画法(简洁 / 浑天仪)与名牌排版。
import { STYLE_PLAIN, STYLE_ARMILLARY, defaultChartOpt, migrateChartOpt, switchStyle, styleOf } from '../astro3dMain/sceneConst';
import { steadyScale, separate } from '../astro3dMain/labelLayout';

test('没选过画法的先出浑天仪;旧存档按浑天仪的开关来,自己改过的颜色仍在', ()=>{
	expect(styleOf(defaultChartOpt())).toBe(STYLE_PLAIN);
	expect(styleOf(null)).toBe(STYLE_ARMILLARY);
	const next = migrateChartOpt({ '隐藏地球': false, '经纬网': true, '文本颜色': '#123456' });
	expect(styleOf(next)).toBe(STYLE_ARMILLARY);
	expect(next['隐藏地球']).toBe(false);
	expect(next['经纬网']).toBe(false);
	expect(next['文本颜色']).toBe('#123456');
});

test('两种画法各记各的开关:切过去再切回来,原来改过的都在', ()=>{
	const plain = { ...defaultChartOpt(), '赤道圈': false };
	const arm = switchStyle(plain, STYLE_ARMILLARY);
	expect(styleOf(arm)).toBe(STYLE_ARMILLARY);
	expect(arm['隐藏地球']).toBe(false);
	const back = switchStyle({ ...arm, '地平圈': false }, STYLE_PLAIN);
	expect(back['赤道圈']).toBe(false);
	expect(back['隐藏地球']).toBe(true);
	expect(switchStyle(back, STYLE_ARMILLARY)['地平圈']).toBe(false);
});

test('选了画法的存档重开后不变', ()=>{
	const arm = { ...switchStyle(defaultChartOpt(), STYLE_ARMILLARY), '子午圈': true };
	expect(migrateChartOpt(JSON.parse(JSON.stringify(arm)))).toEqual(arm);
});

test('两种画法都画赤道圈;画法缺省换版后,上一版存着的开关不再压住新缺省', ()=>{
	expect(defaultChartOpt(STYLE_PLAIN)['赤道圈']).toBe(true);
	expect(defaultChartOpt(STYLE_ARMILLARY)['赤道圈']).toBe(true);
	const next = migrateChartOpt({ look: 2, '样式': STYLE_ARMILLARY, '赤道圈': false, '文本颜色': '#123456' });
	expect(styleOf(next)).toBe(STYLE_ARMILLARY);
	expect(next['赤道圈']).toBe(true);
	expect(next['文本颜色']).toBe('#123456');
});

test('字牌远近大小接近:远处放大、近处缩小,球心处不变', ()=>{
	expect(steadyScale(300, 300)).toBe(1);
	const seen = (d)=>steadyScale(d, 300) / d;   // 屏幕上的大小
	expect(seen(400) / seen(200)).toBeGreaterThan(0.8);
	expect(seen(400) / seen(200)).toBeLessThan(1);
});

test('挤在一起的名牌互相让开,固定的(四轴)不动,让的距离有上限', ()=>{
	const boxes = [{ x: 0, y: 0, w: 40, h: 40, fixed: true }, { x: 10, y: 4, w: 40, h: 40 }, { x: 14, y: 30, w: 40, h: 40 }, { x: 400, y: 0, w: 40, h: 40 }];
	const m = separate(boxes, 80);
	expect(m[0]).toEqual({ dx: 0, dy: 0 });
	expect(m[3]).toEqual({ dx: 0, dy: 0 });
	const at = boxes.map((b, i)=>({ ...b, x: b.x + m[i].dx, y: b.y + m[i].dy }));
	for(let i = 0; i < 3; i += 1){
		for(let j = i + 1; j < 3; j += 1){
			const apart = Math.abs(at[i].x - at[j].x) > 39 || Math.abs(at[i].y - at[j].y) > 39;
			expect(apart).toBe(true);
		}
	}
	separate(boxes, 5).forEach((d)=>{ expect(Math.abs(d.dx)).toBeLessThanOrEqual(5); expect(Math.abs(d.dy)).toBeLessThanOrEqual(5); });
});
