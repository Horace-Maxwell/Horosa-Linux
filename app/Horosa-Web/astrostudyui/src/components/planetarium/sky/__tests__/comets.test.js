// 周期彗星:位置与另一套独立算法(XEphem 的公式,直接吃公布的轨道要素)对得上;要素表接得上每一组公布的要素;亮度按公布的总星等参数。
import table from '../comets.json';
import reference from './fixtures/comets.json';
import { COMETS, cometAt, cometElements, cometHelio, cometSpan, cometYears, nearestPerihelion } from '../comets';
import { angleBetween, fromSpherical, len, unit, R2D } from '../vec';

const still = [0, 0, 0];

describe('周期彗星', ()=>{
	// 两组公布的要素接口处本来就差一点(豪厄尔彗星 1993 与 2026 之间最多),那里放宽到 0.02 度;一半以上的时刻不到 4 角秒
	it('要素历元前后的地心方向与距离,同独立算法相差不过 0.02 度', ()=>{
		const worst = reference.map((r)=>{
			const c = cometAt(r.id, r.jd, r.sun, still);
			return { what: `${r.ref} ${r.jd}`, off: angleBetween(unit(c.pos), fromSpherical(r.ra, r.dec)) * R2D, far: Math.abs(len(c.pos) - r.far) };
		}).sort((a, b)=>b.off - a.off);
		expect(worst.length).toBe(40);
		expect(worst.filter((x)=>x.off > 0.02 || x.far > 3e-4)).toEqual([]);
		expect(worst[20].off * 3600).toBeLessThan(4);
	});

	it('每一组公布的要素:那一刻的近日距、离心率、过近日点时刻都读得回来,每组都写着历元与出处', ()=>{
		table.comets.forEach((c)=>c.sets.forEach((s)=>{
			const el = cometElements(c.id, s.epoch);
			expect([c.id, s.epoch, Math.abs(el.q - s.q) < 1e-4, Math.abs(el.e - s.e) < 1e-4, Math.abs(nearestPerihelion(el, s.epoch) - s.T) < 0.01]).toEqual([c.id, s.epoch, true, true, true]);
			expect(Number.isFinite(s.epoch) && s.ref.length > 3).toBe(true);
		}));
	});

	it('哈雷彗星过近日点:1910 年 4 月 20 日、1986 年 2 月 9 日、2061 年 7 月 29 日前后', ()=>{
		[[2418781.68, 2418500.5], [2446470.96, 2446600.5], [2474034.63, 2474000.5]].forEach(([T, near])=>expect(Math.abs(nearestPerihelion(cometElements('1P', near), near) - T)).toBeLessThan(0.05));
		expect(cometYears(cometElements('1P', 2446480.5))).toBeCloseTo(76, 0);
	});

	it('表里每一段都首尾相接、时刻递增,逐日走没有跳动;表外不给位置', ()=>{
		COMETS.forEach((id)=>{
			const c = table.comets.find((x)=>x.id === id), [from, to] = cometSpan(id);
			c.segments.forEach((s, i)=>{ expect(s.every((r, k)=>!k || r[0] > s[k - 1][0])).toBe(true); if(i){ expect(s[0][0]).toBe(c.segments[i - 1][c.segments[i - 1].length - 1][0]); } });
			for(let t = from + 5; t < to - 5; t += (to - from) / 400){ const a = cometHelio(cometElements(id, t), t), b = cometHelio(cometElements(id, t + 1), t + 1); expect(len([a[0] - b[0], a[1] - b[1], a[2] - b[2]])).toBeLessThan(0.034); }
			expect(cometAt(id, from - 1, [1, 0, 0], still)).toBe(null);
			expect(cometAt(id, to + 1, [1, 0, 0], still)).toBe(null);
		});
	});

	it('亮度:公布的总星等参数加上离地球、离太阳的远近', ()=>{
		const r = reference.find((x)=>x.ref === '1P/Halley (1986)' && x.jd === 2446480.5), c = cometAt('1P', r.jd, r.sun, still);
		const helio = cometHelio(cometElements('1P', r.jd - len(c.pos) / 173.1446), r.jd - len(c.pos) / 173.1446);
		expect(c.mag).toBeCloseTo(4.3 + 5 * Math.log10(len(c.pos)) + 2.5 * 4.9 * Math.log10(len(helio)), 6);
		expect(c.mag).toBeLessThan(3);
	});
});
