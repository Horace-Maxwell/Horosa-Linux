// 停着看时手上的星历前后都要够(升落往前看 1 天、往后看 1.6 天,今夜到次日正午);旧版存过的「星等上限」带得过来
import { EphemerisStore, blockPlan } from '../ephemeris';
import { loadPlanetariumSettings, PLANETARIUM_PAGE_SETTINGS } from '../settings';

const KEY = 'horosa.planetarium.settings.v1';
const f64 = (n)=>Buffer.from(new Float64Array(n).buffer).toString('base64');
const answer = (from, to, step)=>{
	const n = Math.round((to - from) / step) + 1;
	return { jd0: from, step, n, order: ['Sun'], pos: f64(n * 6), sidereal: [0, 360], nodes: { jd0: from, step: (to - from), n: 2, rot: f64(18), gst: f64(2), dt: f64(2), eps: f64(2), mag: f64(2) } };
};
const store = ()=>{ const asked = []; const s = new EphemerisStore((from, to, step)=>{ asked.push([from, to, step]); return Promise.resolve(answer(from, to, step)); }); return { s, asked }; };

describe('停着看时的星历', ()=>{
	it('退一天、进五天:边上那段会补取,补到之后不再取', async ()=>{
		for(const move of [-1.04, -1.9, 5.2, 5.9]){
			const { s, asked } = store();
			await s.ensure(1000, 0);
			expect(asked).toHaveLength(1);
			expect(s.ensure(1000.2, 0)).toBeNull();
			await s.ensure(1000 + move, 0);
			expect(asked).toHaveLength(2);
			[-1, 0, 1.6].forEach((d)=>expect(s.at(1000 + move + d)).toBeTruthy());
			expect(s.ensure(1000 + move, 0)).toBeNull();
		}
	});
	it('同一段还在路上就等它,不重复发', ()=>{
		const { s, asked } = store();
		const a = s.ensure(1000, 0), b = s.ensure(1000.5, 0);
		expect(b).toBe(a);
		expect(asked).toHaveLength(1);
	});
	it('从飞速播放停下来:换回最细的点距', async ()=>{
		const { s, asked } = store();
		await s.ensure(1000, 100);
		expect(asked[0][2]).toBe(blockPlan(1000, 100).step);
		await s.ensure(1010, 0);
		expect(asked[1][2]).toBe(0.25);
	});
	it('🔴 粗的那一段还在路上就停下来:不等它,另取细的', ()=>{
		const { s, asked } = store();
		s.ensure(1000, 100);
		const coarse = asked[0];
		s.ensure((coarse[0] + coarse[1]) / 2, 0);
		expect(asked.map((x)=>x[2])).toEqual([coarse[2], 0.25]);
		expect(coarse[2]).toBeGreaterThan(0.25);
	});
});

describe('旧版的星等上限', ()=>{
	const load = (values)=>{ localStorage.clear(); localStorage.setItem(KEY, JSON.stringify({ v: 1, values })); return loadPlanetariumSettings(); };
	it('改过的带过来,图层一并留着', ()=>{
		const a = load({ magLimit: 2.5, layers: { equator: false }, viewMode: 'orbit' });
		expect([a.starLimit, a.on.equator, a.viewMode]).toEqual([2.5, false, 'orbit']);
		expect(PLANETARIUM_PAGE_SETTINGS.load().starLimit).toBe(2.5);
		expect(load({ magLimit: 6.5 }).starLimit).toBe(6.5);
		expect(load({ magLimit: 1 }).starLimit).toBe(2);
	});
	it('没改过(出厂 4)的按现在的默认', ()=>{ expect(load({ magLimit: 4 }).starLimit).toBe(6); expect(load({}).starLimit).toBe(6); });
});
