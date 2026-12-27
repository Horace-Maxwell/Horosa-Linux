// 高刷新率屏幕:按帧写的缓动折算后,同样的时间走同样远;60 帧及更慢与从前逐位相同。
import fs from 'fs';
import path from 'path';
import { frameShare, easePart, stepOrbits } from '../framePace';
import { readSource } from './helpers/sourceSet';

test('系数:60 赫兹、慢帧、第一帧恒为 1;120 赫兹约一半', ()=>{
	expect(frameShare(0, 5)).toBe(1);
	expect(frameShare(1000, 1000 + 1000 / 60)).toBe(1);
	expect(frameShare(1000, 1200)).toBe(1);
	expect(frameShare(1000, 1000)).toBe(1);
	expect(frameShare(1000, 1000 + 1000 / 120)).toBeCloseTo(0.5, 10);
	expect(easePart(0.08, 1)).toBe(0.08);
	expect(1 - Math.pow(1 - easePart(0.3, 0.5), 2)).toBeCloseTo(0.3, 12);
});

// 与轨道控制器同一套算法的小替身(测试环境里三维库是空壳):每推一次,位置走掉余量的一份、余量照份衰减;自动旋转按秒或按帧加量
function spin(hz, delta, auto){
	const orbits = {
		dampingFactor: 0, delta, angle: 0,
		update(dt = null){
			if(auto){ this.delta += (dt === null ? 1 / 60 : dt) * Math.PI / 15; }
			this.angle += this.delta * this.dampingFactor;
			this.delta *= 1 - this.dampingFactor;
		},
	};
	const engine = {};
	for(let i = 1; i <= hz / 2; i += 1){ stepOrbits(engine, orbits, 0.08, 1000 + i * 1000 / hz); }
	return orbits.angle;
}
test('余势与自动旋转:120 帧与 60 帧半秒后转到同一处', ()=>{
	const a = spin(60, 0.6, false); const b = spin(120, 0.6, false);
	expect(a).toBeGreaterThan(0.5);
	expect(Math.abs(b - a) / a).toBeLessThan(0.01);       // 第一帧两种都按整帧算,差一帧之内
	const c = spin(60, 0, true); const d = spin(120, 0, true);
	expect(c).toBeGreaterThan(0.05);
	expect(Math.abs(d - c) / c).toBeLessThan(0.08);
	expect(spin(240, 0.6, false)).toBeCloseTo(a, 1);
});
test('三维两台引擎都经折算推轨道,没有别处再按帧直推', ()=>{
	const dir = path.resolve(__dirname, '../../components/astro3d');
	['Astro3D.js', 'PDSphereEngine.js'].forEach((f)=>{
		const src = readSource(path.join(dir, f));
		expect(src).toMatch(/stepOrbits\(this, .*0\.08\)/);
		expect((src.match(/this\.orbits\.update\(/g) || []).length).toBeLessThanOrEqual(f === 'PDSphereEngine.js' ? 1 : 0);   // 那一处是换视角补间落位,按时间走
	});
	const lab = fs.readFileSync(path.join(dir, 'pdLabelDeclutter.js'), 'utf8');
	expect(lab).toMatch(/easePart\(0\.3, share\)/);
	expect(lab).not.toMatch(/\) \* 0\.3;|\) \* 0\.35;/);
});
