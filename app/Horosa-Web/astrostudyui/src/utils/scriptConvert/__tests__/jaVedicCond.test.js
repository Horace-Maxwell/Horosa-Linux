import { vedicCondJa } from '../jaVedicCond';

describe('印占瑜伽条件(日文)', () => {
	test.each([
		'(月亮在2宫,且水星在2宫),或(1宫主在2宫,且2宫主在2宫,且太阳在2宫)',
		'(水星照7宫主,或木星照7宫主),且(水星照金星,或木星照金星)',
		'10宫主在6、8、12宫',
		'11宫主入旺,且金星与11宫主同座,且11宫主在角宫',
	])('%s 整句译出、不留中文虚词', (zh) => {
		const out = vedicCondJa(zh);
		expect(typeof out).toBe('string');
		expect(out).not.toMatch(/[在且或照与宫]/);
		(zh.match(/\d+/g) || []).forEach((n) => expect(out).toContain(n));
	});
	test('不是条件句的不接手', () => {
		expect(vedicCondJa('设置')).toBeUndefined();
	});
});
