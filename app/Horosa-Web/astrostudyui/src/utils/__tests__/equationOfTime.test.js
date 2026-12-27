// 均时差:一对星历表(瑞士星历),二对另外两处实现(Java RealSunTimeOffset / Python realsuntime.py 的测试读同一份表)
import { execFileSync } from 'child_process';
import path from 'path';
import { equationOfTimeAtJd, equationOfTime } from '../baziLunarLocal/timeFrame';
import table from './fixtures/equationOfTimeCases.json';

// 最远两头差几十秒,公元前 4000 – 公元 5000 年差不到 2.5 秒,近代差不到 0.15 秒
const LIMIT = (y)=>{ if(y < -11000 || y > 12000){ return 60; } if(y < -6000 || y > 6000){ return 13; } if(y < -1000 || y > 2600){ return 2.5; } return y < 1200 || y > 2050 ? 1.2 : 0.15; };

it('每个年代的均时差都落在该有的误差以内;三处实现逐位相同', ()=>{
	table.rows.forEach(([y, jd, sec, ours])=>{
		const got = equationOfTimeAtJd(jd);
		expect({ y, jd, off: Math.abs(got * 60 - sec) < LIMIT(y) }).toEqual({ y, jd, off: true });
		expect(got).toBeCloseTo(ours, 6);
	});
});

it('毫秒入口与儒略日入口同一个值;1850 / 2050 年两处接缝不跳', ()=>{
	expect(equationOfTime(Date.UTC(2026, 7, 31, 9, 15, 0))).toBeCloseTo(equationOfTimeAtJd(2461283.885416667), 6);
	[2451545 - 54786.5, 2451545 + 18262.5].forEach((jd)=>{
		const step = (equationOfTimeAtJd(jd + 0.01) - equationOfTimeAtJd(jd - 0.01)) * 60;
		expect(Math.abs(step)).toBeLessThan(0.8);
	});
});

it('Java 与 Python 的级数表就是排历库里的那一份', ()=>{
	const out = execFileSync(process.execPath, [path.join(__dirname, '../../../scripts/gen-sun-series.js'), '--check'], { encoding: 'utf8' });
	expect(out).toContain('一致');
});
