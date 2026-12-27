// 人类图体图的几何(与画图同一份 bodyGraph)、玛雅两圈日轮与十三月亮历方阵的日子换算、右栏白话表的齐全。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BOARD, CENTERS, centerLabel, gateAt, channelPoints, halfOf } from '../bodyGraph';
import { CASTLES, DAY_SAY, HAAB_SAY, HD_CENTER_SAY, HD_CHANNEL, HD_GATE, HD_LINE_SAY, HOUSE_SAY, LETTERS, NUM13_SAY, SEAL_SAY, TONE_SAY, crossKind } from '../zhufangText';
import { tzolkinSlot, haabSlot, mayanOf, dreamOf, nearestKin, moonDayJdn, FIRST_JDN, TZOLKIN_DAYS, HAAB_DAYS, CALENDAR_ROUND } from '../dayMath';
import { MAYAN_CORRELATIONS, gregorianToJdn, mayanDate } from '../../../utils/zhufangArts';
import ZhufangBoard from '../ZhufangBoard';

global.React = React;

// 与计算端同一张通道表:两门与两门各自所在的中心
const ALL = [[1, 8, 'g', 'throat'], [2, 14, 'g', 'sacral'], [3, 60, 'sacral', 'root'], [4, 63, 'ajna', 'head'], [5, 15, 'sacral', 'g'], [6, 59, 'solar', 'sacral'],
	[7, 31, 'g', 'throat'], [9, 52, 'sacral', 'root'], [10, 20, 'g', 'throat'], [10, 34, 'g', 'sacral'], [10, 57, 'g', 'spleen'], [11, 56, 'ajna', 'throat'],
	[12, 22, 'throat', 'solar'], [13, 33, 'g', 'throat'], [16, 48, 'throat', 'spleen'], [17, 62, 'ajna', 'throat'], [18, 58, 'spleen', 'root'], [19, 49, 'root', 'solar'],
	[20, 34, 'throat', 'sacral'], [20, 57, 'throat', 'spleen'], [21, 45, 'heart', 'throat'], [23, 43, 'throat', 'ajna'], [24, 61, 'ajna', 'head'], [25, 51, 'g', 'heart'],
	[26, 44, 'heart', 'spleen'], [27, 50, 'sacral', 'spleen'], [28, 38, 'spleen', 'root'], [29, 46, 'sacral', 'g'], [30, 41, 'solar', 'root'], [32, 54, 'spleen', 'root'],
	[34, 57, 'sacral', 'spleen'], [35, 36, 'throat', 'solar'], [37, 40, 'solar', 'heart'], [39, 55, 'root', 'solar'], [42, 53, 'sacral', 'root'], [47, 64, 'ajna', 'head']];
const GATES = Array.from({ length: 64 }, (_, i)=>i + 1);
const R = 10.5;
const dist = (p, q)=>Math.hypot(p[0] - q[0], p[1] - q[1]);
const segDist = (p, a, b)=>{ const l = dist(a, b) ** 2; const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0; return dist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); };
const inside = (p, poly)=>poly.reduce((on, a, i)=>{ const b = poly[(i + 1) % poly.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !on : on; }, false);
const centerOfGate = {};
HD_CHANNEL.forEach(([a, b, ca, cb])=>{ centerOfGate[a] = ca; centerOfGate[b] = cb; });

describe('人类图体图', ()=>{
	test('三十六条通道的两门与中心,跟计算端的表一条不差', ()=>{
		const norm = (list)=>list.map(([a, b, ca, cb])=>(a < b ? `${a}-${b} ${ca}-${cb}` : `${b}-${a} ${cb}-${ca}`)).sort();
		expect(norm(HD_CHANNEL)).toEqual(norm(ALL));
	});
	test('六十四门都落在自己的中心里,门与门、门与中心名互不压', ()=>{
		GATES.forEach((g)=>{
			const p = gateAt(g);
			expect([g, centerOfGate[g], inside(p, CENTERS[centerOfGate[g]])]).toEqual([g, centerOfGate[g], true]);
			GATES.filter((x)=>x > g).forEach((x)=>expect([g, x, dist(p, gateAt(x)) >= 2 * R]).toEqual([g, x, true]));
			// 中心名按 26 × 14 的字框算
			Object.keys(CENTERS).forEach((c)=>{ const [lx, ly] = centerLabel(c); expect([g, c, Math.hypot(Math.max(0, Math.abs(p[0] - lx) - 13), Math.max(0, Math.abs(p[1] - ly) - 7)) < R]).toEqual([g, c, false]); });
		});
	});
	test('通道线从一头的门走到另一头的门,不穿过别的门,不出画布', ()=>{
		HD_CHANNEL.forEach(([a, b])=>{
			const pts = channelPoints(a, b);
			expect(pts[0]).toEqual(gateAt(a));
			expect(pts[pts.length - 1]).toEqual(gateAt(b));
			pts.forEach(([x, y])=>expect(x > 0 && x < BOARD.w && y > 0 && y < BOARD.h).toBe(true));
			GATES.filter((g)=>g !== a && g !== b).forEach((g)=>{
				const near = Math.min(...pts.slice(1).map((p, i)=>segDist(gateAt(g), pts[i], p)));
				expect([`${a}-${b}`, g, near > R - 4]).toEqual([`${a}-${b}`, g, true]);
			});
		});
	});
	test('半条通道:两半接在同一点,合起来正好是整条', ()=>{
		const len = (pts)=>pts.slice(1).reduce((s, p, i)=>s + dist(pts[i], p), 0);
		HD_CHANNEL.forEach(([a, b])=>{
			const pts = channelPoints(a, b);
			const h1 = halfOf(pts, true), h2 = halfOf(pts, false);
			expect(dist(h1[h1.length - 1], h2[h2.length - 1])).toBeLessThan(0.01);
			expect(len(h1) + len(h2)).toBeCloseTo(len(pts), 3);
		});
	});
	test('轮回交叉三类:人生角色定左右', ()=>{
		expect(['1/3', '2/4', '3/5', '4/6', '4/1', '5/1', '6/3'].map((x)=>crossKind([Number(x[0]), Number(x[2])]))).toEqual(['right', 'right', 'right', 'right', 'fixed', 'left', 'left']);
	});
});

describe('日子的换算', ()=>{
	const J = gregorianToJdn(2026, 12, 22);
	test('圈上第几格 ↔ 日数、日名、月日:三种关联常数下连着 800 天都对得上', ()=>{
		MAYAN_CORRELATIONS.forEach((c)=>{
			for(let j = J; j < J + 800; j += 1){
				const m = mayanOf(j, c);
				const t = tzolkinSlot(m.days), h = haabSlot(m.days);
				expect([t % 13 + 1, t % 20]).toEqual([m.tzolkin.number, m.tzolkin.sign]);
				expect([Math.floor(h / 20), h % 20]).toEqual([m.haab.month, m.haab.day]);
			}
		});
	});
	test('同一对名字 18,980 天后再碰上,中间没有', ()=>{
		const a = mayanOf(J, 584283).days;
		expect(CALENDAR_ROUND % TZOLKIN_DAYS).toBe(0);
		expect(CALENDAR_ROUND % HAAB_DAYS).toBe(0);
		for(let d = TZOLKIN_DAYS; d < CALENDAR_ROUND; d += TZOLKIN_DAYS){ expect(haabSlot(a + d)).not.toBe(haabSlot(a)); }
	});
	test('方阵里点一格:到离得最近的那一天;近公元元年时不越过头一天', ()=>{
		for(let kin = 1; kin <= 260; kin += 7){
			const j = nearestKin(J, kin);
			expect(dreamOf(j).kin).toBe(kin);
			expect(Math.abs(j - J)).toBeLessThanOrEqual(132);
			expect(nearestKin(FIRST_JDN, kin)).toBeGreaterThanOrEqual(FIRST_JDN);
		}
	});
	test('十三月亮历的月历:点第几天就到那一天(跨闰日的那个月也对)', ()=>{
		[J, gregorianToJdn(2028, 2, 27), gregorianToJdn(2028, 3, 2)].forEach((j)=>{
			const x = dreamOf(j);
			for(let d = 1; d <= 28; d += 1){
				const y = dreamOf(moonDayJdn(j, x.year, x.moonDate.moon, d));
				expect([y.year, y.moonDate.moon, y.moonDate.day]).toEqual([x.year, x.moonDate.moon, d]);
			}
		});
	});
});

test('白话表齐全:二十日名、十三数、十九月、十三调性、二十图腾、六十四门、二十二字母、九中心、六爻、十二宫、五城堡', ()=>{
	expect([DAY_SAY.length, NUM13_SAY.length, HAAB_SAY.length, TONE_SAY.length, SEAL_SAY.length, LETTERS.length, CASTLES.length]).toEqual([20, 13, 19, 13, 20, 22, 5]);
	expect(GATES.every((g)=>HD_GATE[g] && HD_GATE[g][0] && HD_GATE[g][1])).toBe(true);
	expect(Object.keys(HD_CENTER_SAY).sort()).toEqual(Object.keys(CENTERS).sort());
	expect(Object.keys(HD_LINE_SAY)).toHaveLength(6);
	expect(Object.keys(HOUSE_SAY)).toHaveLength(12);
});

describe('中栏没东西可排时', ()=>{
	const jdn = gregorianToJdn(2026, 12, 22);
	const base = { onTab: ()=>{}, onReload: ()=>{}, onGo: ()=>{}, onHdPick: ()=>{}, onLetterPick: ()=>{}, correlation: 584283, jdn, birth: jdn };
	const html = (p)=>renderToStaticMarkup(<ZhufangBoard {...base} {...p} />);
	test('公元前的日子:说清楚不排', ()=>{
		expect(html({ tab: 'mayan', local: { mayan: null } })).toContain('公元前日期不排玛雅历');
		expect(html({ tab: 'dreamspell', local: { mayan: null } })).toContain('公元前日期不排十三月亮历');
	});
	test('十三月亮历两种看法:方阵 260 格,圆盘 20 图腾 + 13 调性', ()=>{
		const local = { mayan: mayanDate(jdn, 584283) };
		expect(html({ tab: 'dreamspell', local, dreamView: 'grid' })).toContain('260 天方阵');
		const wheel = html({ tab: 'dreamspell', local, dreamView: 'wheel' });
		expect((wheel.match(/zfx-dw-seal /g) || []).length).toBe(20);
		expect((wheel.match(/class="zfx-dw-tone/g) || []).length).toBe(13);
	});
	test('公元后的日子:日轮在;挪开后给出回去的那一天', ()=>{
		const local = { mayan: mayanDate(jdn, 584283) };
		expect(html({ tab: 'mayan', local })).toContain('玛雅日轮');
		expect(html({ tab: 'mayan', local, jdn: jdn + 3 })).toContain('回到 2026-12-22');
	});
	test('后端没回结果:给「再试一次」', ()=>{
		expect(html({ tab: 'hd', local: null, remote: null, loading: false, error: '' })).toContain('再试一次');
		expect(html({ tab: 'hd', local: null, remote: null, loading: true })).not.toContain('再试一次');
	});
});
