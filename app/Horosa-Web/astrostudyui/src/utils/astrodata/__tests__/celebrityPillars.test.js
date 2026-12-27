// 名人录按四柱 / 命宫 / 七政宫筛人用的是快推(几万人几秒钟推完),点开人看到的是主功能起的整张盘。
// 两边必须是同一个结果:这里拿固定的三十二位逐项对照 —— 寻常的几位之外,专挑容易错的:
// 离节气交接不到二十分钟的、夜里十一点以后的、闰月十五十六的、正月初一凌晨的、南半球的、公元 973 年到 1600 年的。
import { Solar } from 'lunar-javascript';
import { PEOPLE } from './celebrityPeople.fixture';
import { baziChartOf, exactZiwei, ziweiChartOf } from '../../../components/astrodata/personCharts';
import { branchesOfLord, LORD_ORDER } from '../../../components/astrodata/rollText';
import { GZ60, MAIN_STARS, ZHI, NO_PILLAR, calibreSignature, createPillarIndex, fastPillars, fastZiwei, mainStarsAt, readCelebrityCalibre, yearOfDay } from '../celebrityPillars';
import { buildQizhengPalaces, qizhengFrame, settlePalace } from '../celebrityQizheng';
import { civilBirthOf } from '../celebrityCalendar';

const base = readCelebrityCalibre();
// 缺省口径之外再走三套:每一项设置都至少换过一次
const CALIBRES = {
	新命盘缺省: base,
	'平太阳时 · 不换日 · 立春换年 · 南半球对冲月': { ...base, timeAlg: 1, after23NewDay: 0, lateZiHourUseNextDay: 0, southMonth: 'chong', jieqiFrame: 'absolute', ziwei: { ...base.ziwei, lateZi: 'zi_chu', yearBoundary: 'lichun', leapMonth: 'next', sanPan: 'di' } },
	'节气随纬度 · 闰月对半分': { ...base, adjustJieqi: 1, after23NewDay: 1, lateZiHourUseNextDay: 0, ziwei: { ...base.ziwei, lateZi: 'quanshu_hai', yearBoundary: 'lichun', leapMonth: 'split_days', sanPan: 'ren' } },
	'晚子时用次日干': { ...base, after23NewDay: 0, lateZiHourUseNextDay: 1, southMonth: 'chong', ziwei: { ...base.ziwei, lateZi: 'zi_zheng', yearBoundary: 'lunar_1_1', leapMonth: 'split_star_month', sanPan: 'tian' } },
};

describe('样本本身', ()=>{
	test('三十位以上;南半球、远年、夜里十一点后、闰月都有', ()=>{
		expect(PEOPLE.length).toBeGreaterThanOrEqual(30);
		expect(PEOPLE.filter((p)=>p.gpsLat < 0).length).toBeGreaterThanOrEqual(6);
		expect(PEOPLE.filter((p)=>+p.birth.slice(0, 4) < 1600).length).toBeGreaterThanOrEqual(6);
		expect(PEOPLE.filter((p)=>/ 23:/.test(p.birth)).length).toBeGreaterThanOrEqual(5);
		expect(PEOPLE.filter((p)=>(fastZiwei(p, base) || {}).leap).length).toBeGreaterThanOrEqual(4);
	});
});

describe.each(Object.keys(CALIBRES))('%s', (name)=>{
	const c = CALIBRES[name];
	test('四柱与八字页逐人相同', ()=>{
		const mine = PEOPLE.map((p)=>{ const f = fastPillars(p, c); return `${p.name} ${[f.year, f.month, f.day, f.hour].map((k)=>GZ60[k]).join(' ')}`; });
		const page = PEOPLE.map((p)=>{ const f = baziChartOf(p, c).fourColumns; return `${p.name} ${[f.year, f.month, f.day, f.time].map((x)=>x.ganzi).join(' ')}`; });
		expect(mine).toEqual(page);
	});
	test('命宫、五行局、紫微所在、命宫主星与紫微页逐人相同', ()=>{
		const line = (p, life, ju, ziwei, stars)=>`${p.name} 命${ZHI[life]} 局${ju} 紫微${ZHI[ziwei]} ${stars.join('、')}`;
		const mine = PEOPLE.map((p)=>{ const z = fastZiwei(p, c); return line(p, z.life, z.ju, z.ziwei, mainStarsAt(z.ziwei, z.life)); });
		const page = PEOPLE.map((p)=>{
			const z = ziweiChartOf(p, c);
			const seated = z.houses.find((h)=>h.isLife).starsMain.map((x)=>x.name);
			return line(p, z.lifeHouseIndex, z.wuxingJu, z.ziweiIndex, MAIN_STARS.filter((x)=>seated.indexOf(x) >= 0));
		});
		expect(mine).toEqual(page);
	});
});

test('闰月按节气分界那一档快推推不了:交回整张盘,结果仍与紫微页相同', ()=>{
	const c = { ...base, ziwei: { ...base.ziwei, leapMonth: 'solar_term' } };
	const leap = PEOPLE.filter((p)=>(fastZiwei(p, base) || {}).leap);
	leap.forEach((p)=>expect(fastZiwei(p, c)).toBe(null));
	const index = createPillarIndex(leap.length, (i)=>leap[i], c, { exactZiwei });
	leap.forEach((p, i)=>{ const z = ziweiChartOf(p, c); expect([index.at(i).life, index.at(i).ju, index.at(i).ziwei]).toEqual([z.lifeHouseIndex, z.wuxingJu, z.ziweiIndex]); });
});

test('整库索引:分段推与逐个问结果一样;推完返回 0;认不出的生辰留空', ()=>{
	const list = PEOPLE.concat([{ name: '缺', birth: '', zone: '+00:00' }]);
	const index = createPillarIndex(list.length, (i)=>list[i], base);
	expect(index.at(3).day).toBe(fastPillars(PEOPLE[3], base).day);
	let rounds = 0;
	while(index.step(null, 1) && rounds < 1000){ rounds += 1; }
	expect(index.done).toBe(list.length);
	PEOPLE.forEach((p, i)=>{ const f = fastPillars(p, base); expect([index.cols.year[i], index.cols.month[i], index.cols.day[i], index.cols.hour[i]]).toEqual([f.year, f.month, f.day, f.hour]); });
	expect(index.at(PEOPLE.length).day).toBe(NO_PILLAR);
});

test('会动四柱或命宫的每一项设置都进口径指纹;不相干的不进', ()=>{
	const seen = new Set([calibreSignature(base)]);
	const add = (c)=>{ const s = calibreSignature(c); expect(seen.has(s)).toBe(false); seen.add(s); };
	[['timeAlg', 3], ['adjustJieqi', 9], ['after23NewDay', 9], ['lateZiHourUseNextDay', 9], ['southMonth', 'x'], ['jieqiFrame', 'x']].forEach(([k, v])=>add({ ...base, [k]: v }));
	['lateZi', 'yearBoundary', 'leapMonth', 'sanPan'].forEach((k)=>add({ ...base, ziwei: { ...base.ziwei, [k]: 'x' } }));
	expect(calibreSignature({ ...base, luRenGe: 'x', dayunPrecision: 'x' })).toBe(calibreSignature(base));
});

describe('七政:命宫、身宫', ()=>{
	// 主功能的结果是从运行中的七政页取下来的(见 fixture 开头)
	const n = PEOPLE.length;
	const store = {
		count: n, civilAt: (i)=>PEOPLE[i].birth, text: { zone: PEOPLE.map((p)=>p.zone) },
		columns: { asc: Float32Array.from(PEOPLE.map((p)=>p.asc)), moon: Float32Array.from(PEOPLE.map((p)=>p.moon)), time: new Uint8Array(n).fill(1) },
	};
	const zi = (v)=>ZHI[v] || '';
	test.each([['赤道宿度', 0, 'equatorial'], ['黄道宿度', 2, 'ecliptic']])('%s:与七政页逐人相同', (_, su28, key)=>{
		const got = buildQizhengPalaces(store, qizhengFrame({ su28, life: 'asc', body: 'taiyin' }));
		// 离宫界不到一分的,快推只标出来,以整张盘为准;其余必须一次就对
		got.close.slice().forEach((i)=>{ settlePalace(got, i, { lifeZi: PEOPLE[i][key][0], bodyZi: PEOPLE[i][key][1] }); });
		expect(PEOPLE.map((p, i)=>`${p.name} 命${zi(got.life[i])} 身${zi(got.body[i])}`)).toEqual(PEOPLE.map((p)=>`${p.name} 命${p[key][0]} 身${p[key][1]}`));
	});
	test('没有时刻的人不给命宫、身宫;要逐人起盘的宿度制与命度法不冒充能推', ()=>{
		const one = { ...store, columns: { ...store.columns, time: new Uint8Array(n) } };
		const got = buildQizhengPalaces(one, qizhengFrame({ su28: 0, life: 'asc', body: '' }));
		expect(got.life.every((v)=>v === 255) && got.body.every((v)=>v === 255)).toBe(true);
		expect(qizhengFrame({ su28: 5, life: 'asc', body: 'taiyin' })).toMatchObject({ life: false, body: false });
		expect(qizhengFrame({ su28: 0, life: 'taiyang', body: 'taiyin' })).toMatchObject({ life: false, body: true });
	});
	test('月亮正压在宫界上的人(Arthur Dee)标为要起盘核定;核定后改过来、不再标;没有命宫的不会被填上', ()=>{
		const at = PEOPLE.findIndex((p)=>p.name === 'Arthur Dee');
		const got = buildQizhengPalaces(store, qizhengFrame({ su28: 0, life: 'asc', body: 'taiyin' }));
		expect(got.close).toEqual([at]);
		expect(zi(got.body[at])).toBe('亥');
		expect(settlePalace(got, at, { lifeZi: '午', bodyZi: '戌' })).toBe(true);
		expect(zi(got.body[at])).toBe('戌');
		expect(got.close).toEqual([]);
		expect(settlePalace(got, 0, { lifeZi: PEOPLE[0].equatorial[0], bodyZi: '' })).toBe(false);
		got.life[1] = 255;
		expect(settlePalace(got, 1, { lifeZi: '子', bodyZi: '' })).toBe(false);
	});
	test('命主:七曜管的宫合起来正好十二宫,一宫只归一曜', ()=>{
		expect(LORD_ORDER.map(branchesOfLord).reduce((a, b)=>a.concat(b), []).sort((a, b)=>a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
	});
});

describe('出生记录标明的历法', ()=>{
	test('儒略历写的近代生日换成通行历法:查理二世 1630-05-29 = 格里历 6 月 8 日', ()=>{
		expect(civilBirthOf('1630-05-29 12:00:00', '29 May 1630 Jul.Cal. (8 June 1630 greg.) at 12:00')).toBe('1630-06-08 12:00:00');
		expect(civilBirthOf('1917-12-31 23:30:00', '31 December 1917 Jul.Cal.')).toBe('1918-01-13 23:30:00');
	});
	test('1582 年改历以前标「格里历」的换回儒略历;与软件口径一致的、没标的一律不动', ()=>{
		expect(civilBirthOf('1500-03-01 08:00:00', '1 March 1500 (greg.)')).toBe('1500-02-20 08:00:00');
		expect(civilBirthOf('1452-04-15 22:30:00', '15 April 1452 Jul.Cal.')).toBe('1452-04-15 22:30:00');
		expect(civilBirthOf('1879-03-14 11:30:00', '14 March 1879 at 11:30')).toBe('1879-03-14 11:30:00');
		expect(civilBirthOf('1879-03-14 11:30:00', undefined)).toBe('1879-03-14 11:30:00');
	});
});

describe('某一天算在哪一年里(年表上的流年与虚岁)', ()=>{
	test('立春换年、正月初一换年,与历书逐日一致;只知道年份的照年份', ()=>{
		[1601, 1884, 1904, 1946, 1985, 2000, 2024].forEach((y)=>{
			[[1, 1], [1, 20], [1, 31], [2, 2], [2, 6], [2, 11], [2, 25], [7, 1], [12, 31]].forEach(([m, d])=>{
				const lunar = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
				expect([y, m, d, GZ60[(yearOfDay({ year: y, month: m, day: d }, 'lichun') - 4) % 60]]).toEqual([y, m, d, lunar.getYearInGanZhiExact()]);
				expect([y, m, d, yearOfDay({ year: y, month: m, day: d }, 'lunar')]).toEqual([y, m, d, lunar.getYear()]);
			});
		});
		expect(yearOfDay({ year: 1904, month: 0, day: 0 }, 'lichun')).toBe(1904);
		expect(yearOfDay({ year: 1904, month: 1, day: 0 }, 'lunar')).toBe(1903);
	});
});
