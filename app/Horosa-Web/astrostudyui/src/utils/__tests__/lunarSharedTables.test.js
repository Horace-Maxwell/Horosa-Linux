// 农历库年表按年共用:同一年只推一次、取到的是同一份(冻结);打开与关闭两条路逐项相同。
import { Solar, Lunar, LunarYear } from 'lunar-javascript';
import { clearLunarSharedTables, lunarSharedTablesStats } from '../lunarSharedTables';

const KEY = 'horosa.perf.lunarSharedTables';
beforeEach(()=>{ localStorage.removeItem(KEY); clearLunarSharedTables(); });
afterAll(()=>localStorage.removeItem(KEY));

// 公元前、开历改历前后、闰月年、节气落在日界附近的年份都取
const YEARS = [-700, -45, 0, 1, 239, 619, 700, 1581, 1582, 1583, 1899, 1900, 1984, 2017, 2020, 2023, 2033, 2100, 3500, 9998];
const DAYS = [[1, 1, 0, 0], [1, 5, 23, 30], [2, 3, 23, 59], [2, 4, 10, 30], [3, 20, 12, 0], [6, 21, 5, 1], [8, 23, 0, 30], [12, 7, 23, 0], [12, 31, 23, 59]];
const read = ()=>YEARS.map((y)=>{
	const t = LunarYear.fromYear(y);
	const days = y < 1 ? [] : DAYS.map(([m, d, hh, mm])=>{
		const l = Solar.fromYmdHms(y, m, d, hh, mm, 0).getLunar();
		const jq = l.getJieQiTable();
		return [l.toFullString(), l.getPrevJie().getSolar().toYmdHms(), l.getNextQi().getSolar().toYmdHms(), Object.keys(jq).map((k)=>[k, jq[k].toYmd(), jq[k].toYmdHms(), jq[k].getJulianDay()])];
	});
	return [y, t.getJieQiJulianDays().slice(), t.getMonths().map((m)=>[m.getYear(), m.getMonth(), m.getDayCount(), m.getFirstJulianDay()]), days];
});

test('打开与关闭逐项相同(公元前到公元九千多年)', ()=>{
	const on = JSON.stringify(read());
	localStorage.setItem(KEY, '0');
	const off = JSON.stringify(read());
	expect(on).toBe(off);
	expect(on.length).toBeGreaterThan(200000);
});

test('在十几个年份之间来回换,每个年份只推一次', ()=>{
	const hop = ()=>{ for(let y = 1990; y < 2006; y += 1){ LunarYear.fromYear(y); } };
	hop(); hop(); hop();
	expect(lunarSharedTablesStats()).toMatchObject({ yearBuilds: 16, yearHits: 32, years: 16 });
	localStorage.setItem(KEY, '0');
	const kept = LunarYear.fromYear(1990);
	LunarYear.fromYear(1991);
	expect(LunarYear.fromYear(1990)).not.toBe(kept);
	expect(lunarSharedTablesStats().yearBuilds).toBe(16);
});

test('同一年表里的节气时刻只建一次公历对象', ()=>{
	const a = Lunar.fromYmd(2024, 3, 1).getJieQiTable();
	const b = Lunar.fromYmd(2024, 5, 9).getJieQiTable();
	expect(b['冬至']).toBe(a['冬至']);
	expect(b['立春'].toYmdHms()).toBe('2024-02-04 16:27:07');
});

test('共用的表冻住:谁改写,当场报错', ()=>{
	const t = LunarYear.fromYear(2025);
	expect(()=>t.getJieQiJulianDays().push(1)).toThrow();
	expect(()=>t.getMonths().pop()).toThrow();
});

test('只留六十四个年份', ()=>{
	for(let y = 1800; y < 1900; y += 1){ LunarYear.fromYear(y); }
	const s = lunarSharedTablesStats();
	expect(s.years).toBe(64);
	expect(s.instants).toBeLessThanOrEqual(64 * 50);
});
