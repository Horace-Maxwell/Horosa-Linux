// 神煞环:一宫再多,贴里那排字也不相叠;不挤的宫照原来的字号与列距
import { godRingFit, godTextSize, godColumnStep } from '../moiraWheel/text';

const GLYPH = 0.94;
// 环带取真盘的四种:双盘内圈 / 外圈、单盘的下层、择日轮
const BANDS = [[348, 424, false], [434, 508, false], [352, 424, true], [300, 372, false]];
const names = (n)=>Array.from({ length: n }, (x, i)=>['天德', '月空', '劫煞', '长'][i % 4]);

function rowGap(n, inner, outer, dual, size, step){
	const rows = 2, stack = (rows - 1) * size * 1.04;
	const rIn = Math.min(outer - size * 0.5, (inner + outer + stack) / 2) - stack;
	return rIn * step * (dual ? 2 : 1) * Math.PI / 180 - size * GLYPH;
}

test('两到二十八个,每一种环带上相邻两列都不相叠,整宫不越出 30°', ()=>{
	BANDS.forEach(([inner, outer, dual])=>{
		for(let n = 2; n <= 28; n++){
			const { size, step } = godRingFit(names(n), inner, outer, dual);
			expect(rowGap(n, inner, outer, dual, size, step)).toBeGreaterThan(-0.6);
			expect((n - 1) * step).toBeLessThan(30);
			expect(size).toBeGreaterThan(6);
			expect(size).toBeLessThanOrEqual(godTextSize(n));
		}
	});
});
test('不挤的宫与原来的字号、列距相同', ()=>{
	[1, 3, 6, 8].forEach((n)=>{
		const t = godColumnStep(n);
		expect(godRingFit(names(n), 434, 508, false)).toEqual({ size: godTextSize(n), step: n <= 1 ? 0 : Math.min(t.maxStep, t.arc / (n - 1)) });
	});
});
