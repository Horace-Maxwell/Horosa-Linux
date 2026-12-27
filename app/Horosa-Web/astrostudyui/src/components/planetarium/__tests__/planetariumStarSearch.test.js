import {
	buildStarIndex,
	findStarByName,
	starProperName,
	starDisplayLabel,
} from '../planetariumStarSearch';

describe('planetariumStarSearch — 专名/中文名显示', () => {
	test('按 HR 编号取专名,组成「中文 英文」显示标签', () => {
		expect(starProperName({ id: 'bsc5-2491' })).toEqual({ zh: '天狼', proper: 'Sirius' });
		expect(starDisplayLabel({ id: 'bsc5-2491' })).toBe('天狼 Sirius');
		expect(starDisplayLabel({ id: 'bsc5-7001' })).toBe('织女一 Vega');
	});
	test('无专名的星返回 null(调用方回退星表名,不降级)', () => {
		expect(starProperName({ id: 'bsc5-99999' })).toBeNull();
		expect(starDisplayLabel({ id: 'bsc5-99999' })).toBeNull();
	});
});

describe('planetariumStarSearch — 按名搜索', () => {
	const catalog = [
		{ id: 'bsc5-2491', name: 'α CMa', bayer: 'α CMa', constellation: 'CMa', mag: -1.46 },
		{ id: 'bsc5-7001', name: 'α Lyr', bayer: 'α Lyr', constellation: 'Lyr', mag: 0.03 },
		{ id: 'bsc5-9999', name: 'HR 9999', constellation: 'And', mag: 5.2 },
	];
	const index = buildStarIndex(catalog);

	test('中文专名 / 英文专名 / HR 编号 都能命中', () => {
		expect(findStarByName(index, '天狼').id).toBe('bsc5-2491');   // zh
		expect(findStarByName(index, 'Sirius').id).toBe('bsc5-2491'); // proper
		expect(findStarByName(index, 'sirius').id).toBe('bsc5-2491'); // case-insensitive
		expect(findStarByName(index, '织女一').id).toBe('bsc5-7001');
		expect(findStarByName(index, 'Vega').id).toBe('bsc5-7001');
		expect(findStarByName(index, 'HR 9999').id).toBe('bsc5-9999');
	});
	test('未知名返回 null', () => {
		expect(findStarByName(index, '不存在xyz')).toBeNull();
	});
	test('星座缩写本身不是搜索目标:不再精确命中该座目录序第一颗;拜耳名里带缩写的照常命中', () => {
		const idx = buildStarIndex([
			{ id: 'bsc5-1', name: 'HR 1', constellation: 'And', mag: 6.7 },
			{ id: 'bsc5-15', name: 'α And', bayer: 'α And', constellation: 'And', mag: 2.06 },
		]);
		expect(idx.byKey.has('and')).toBe(false);
		expect(findStarByName(idx, 'And').id).toBe('bsc5-15');   // 经拜耳名「α And」命中(该座最亮的那颗),不是目录序第一颗
		expect(findStarByName(idx, 'HR 1').id).toBe('bsc5-1');
	});
});
