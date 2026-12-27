// 大限岁数「91 ~ 100」「111 ~ 120」:整行收在格子里,两个数字各在「~」一侧,不相叠。
import { ageRangeFit } from '../ZWCommHouse';
import { starMargin } from '../ZWHouse';

const DIGIT = 0.64;
const extent = (from, to, f)=>{
	const side = (n)=>`${n}`.length * f.size * DIGIT;
	return { left: side(from), right: side(to) };
};
test.each([[6, 15], [56, 65], [91, 100], [101, 110], [111, 120], [116, 125]])('%i ~ %i 收在格里', (from, to)=>{
	[[70, 26], [54, 22], [96, 30], [40, 18]].forEach(([w, h])=>{
		const f = ageRangeFit(from, to, w, h, 2);
		const e = extent(from, to, f);
		expect(f.size).toBeLessThanOrEqual(h);
		expect(f.gap).toBeGreaterThan(0);
		expect(Math.max(e.left, e.right) + f.gap).toBeLessThanOrEqual(w / 2 + 0.01);
	});
});
test('放得下时字号只看格高:两位数与三位数不因此忽大忽小地差出一档', ()=>{
	expect(ageRangeFit(6, 15, 300, 24, 2).size).toBe(ageRangeFit(111, 120, 300, 24, 2).size);
});

test('杂曜列压窄时字两边少留:列越窄字仍不缩成一点;列够宽照旧', ()=>{
	const size = (w)=>w - 2 * starMargin(w);
	expect(starMargin(24)).toBe(2);
	expect(starMargin(18)).toBe(2);
	expect(size(12)).toBeGreaterThan(10);
	[11, 12, 13, 14, 15, 16, 17, 18, 19].reduce((a, w)=>{ expect(size(w)).toBeGreaterThan(a); return size(w); }, 0);
});
