// 打包时把星历库的级数求和循环换成按下标取(scripts/plain-loops-loader.js):求和次序不变,结果必须与原库逐位相同;
// 库升级、循环写法变了要当场报错,不能静默退回慢的那份。
import * as Astronomy from 'astronomy-engine';

const fs = require('fs');
const path = require('path');
const { rewrite } = require('../../../scripts/plain-loops-loader');

const ESM = path.join(path.dirname(require.resolve('astronomy-engine')), 'esm', 'astronomy.js');
const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const load = (code)=>{ const m = { exports: {} }; new Function('module', 'exports', 'require', code)(m, m.exports, require); return m.exports; };   // eslint-disable-line no-new-func

test('打包用的那份源码认得出全部级数循环,换完不再有逐项解构', ()=>{
	const out = rewrite(fs.readFileSync(ESM, 'utf8'));
	expect(out).not.toMatch(/for \(let \[\w+, \w+, \w+\] of /);
	expect(out).not.toMatch(/for \(let series of formula\)/);
});
test('十体位置与原库逐位相同(公元前到两千年后)', ()=>{
	const fast = load(rewrite(fs.readFileSync(path.join(path.dirname(require.resolve('astronomy-engine')), 'astronomy.js'), 'utf8')));
	let n = 0;
	[-1200, 1, 1066, 1600, 1990, 2026, 2500].forEach((y)=>[0, 7].forEach((mon)=>{
		const at = new Date(Date.UTC(2000, mon, 11, 5, 17)); at.setUTCFullYear(y);
		BODIES.forEach((b)=>{
			const a = Astronomy.GeoVector(b, Astronomy.MakeTime(at), true); const c = fast.GeoVector(b, fast.MakeTime(at), true);
			expect([y, mon, b, Object.is(a.x, c.x), Object.is(a.y, c.y), Object.is(a.z, c.z)]).toEqual([y, mon, b, true, true, true]);
			n += 1;
		});
	}));
	expect(n).toBe(140);
});
test('写法变了直接报错', ()=>{
	expect(()=>rewrite('export function f(){ return 1; }')).toThrow(/plain-loops-loader/);
});
