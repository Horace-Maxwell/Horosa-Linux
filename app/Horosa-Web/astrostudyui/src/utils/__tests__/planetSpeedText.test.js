// 行星速度那一行:有的点(界、映点、部分阿拉伯点)不带速度,不许算出「NaN度」
import { formatSpeed } from '../astroAiSnapshot/format';

describe('行星速度的文字', ()=>{
	it('没有速度 → 空;有速度照写', ()=>{
		expect([formatSpeed({}), formatSpeed({ lonspeed: NaN }), formatSpeed({ lonspeed: null, meanSpeed: 1 }), formatSpeed(null)]).toEqual(['', '', '', '']);
		expect(formatSpeed({ lonspeed: 0.9856, meanSpeed: 0.9856 })).toMatch(/^0\.986度/);
		expect(formatSpeed({ lonspeed: -0.04, meanSpeed: 0.03 })).toContain('逆行');
	});
	it('行星卡同一判据:没有速度的点不列「平均速度」「当前速度」两行', ()=>{
		const code = require('fs').readFileSync(require('path').join(__dirname, '../../components/astro/AstroPlanet.js'), 'utf8');
		expect(code).toMatch(/const hasSpeed = Number\.isFinite\(obj\.lonspeed\)/);
		expect(code.match(/\{hasSpeed \? <Row/g)).toHaveLength(2);
	});
});
