// 白天找恒星 / 星云:天光盖住它就先隐去;太阳、白天本来就看得见的月亮与金星不隐。
import { daylightLimit, veiledLimit, isDrowned } from '../SkyRenderer';

const star = { kind: 'star' }, body = (id)=>({ kind: 'body', id }), dso = { kind: 'dso' };

describe('天光与要找的天体', ()=>{
	it('白天:恒星与星云被盖住,月亮、金星、太阳不算', ()=>{
		expect(isDrowned(star, 0.42, 40, 60)).toBe(true);
		expect(isDrowned(dso, NaN, 40, 60)).toBe(true);
		expect(isDrowned(body('Moon'), -11, 40, 60)).toBe(false);
		expect(isDrowned(body('Sun'), -26.7, 40, 60)).toBe(false);
	});
	it('夜里谁也不算被盖住;没有星等的天体(月上地名之类)不动天光', ()=>{
		expect(isDrowned(star, 5, -30, 60)).toBe(false);
		expect(isDrowned(dso, NaN, -30, 60)).toBe(false);
		expect(isDrowned(body('Ketu'), NaN, 40, 60)).toBe(false);
		expect(isDrowned(null, 1, 40, 60)).toBe(false);
	});
	it('隐去是连续的:全隐 = 夜里一样看得见,半隐介于两者之间,照常不变', ()=>{
		const base = daylightLimit(30);
		expect(veiledLimit(base, 1)).toBe(base);
		expect(veiledLimit(base, 0.5)).toBeGreaterThan(base);
		expect(veiledLimit(base, 0.5)).toBeLessThan(7);
		expect(veiledLimit(base, 0)).toBe(99);
	});
});
