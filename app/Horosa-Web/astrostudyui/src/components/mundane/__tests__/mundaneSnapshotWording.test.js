// 世俗盘写给 AI 与导出的文字:盘没按盘种那一刻排的照实写;没有英文代号;恒星按盘自己的年份与黄道比对。
import MundaneMain, { buildMundaneCardSections, formatMundaneChorographyTable } from '../MundaneMain';
import { buildMockResult } from '../../../divination/election/__tests__/electionFixture';
import { buildFacts } from '../../../divination/engine/chartFacts';
import { computeConjunctionEras, ERA_KIND_CN } from '../../../divination/mundane/conjunctionEras';
import { mundaneFixedStarHits, mundaneStarFrame, mundaneStarLon, MUNDANE_FIXED_STARS } from '../../../divination/mundane/describe';
import { describeWarQuestion, describeWeatherQuestion } from '../../../divination/mundane/mundaneHorary';
import { mundaneFirdaria, mundaneProfection } from '../../../divination/mundane/progressions';
import { eclipseTypeCn } from '../../../divination/mundane/eclipseTypes';
import { SIGNS } from '../../../divination/data/signs';

jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn(async ()=>({ Result: { rows: [{ solarAsc: { lon: 16 } }] } })), requestRaw: jest.fn(), setLoading: jest.fn() }));

const chartAt = (birth, params)=>{ const c = buildMockResult(); c.params = { ...c.params, birth, ...(params || {}) }; return c; };
const snap = (chart, extra, state)=>MundaneMain.prototype.buildAiSnapshot.call({ state: state || {} }, chart, {}, extra);
const head = (t)=>t.split('\n\n')[0].split('\n').slice(2);
const HERE = '2025-03-15 10:30:00';

describe('盘头:起盘的那一刻', ()=>{
	const ing = { mundaneType: 'ingress', ingressTerm: '春分', ingressYear: 2025 };
	test('左栏选着入宫盘、还没排:不写节气与年份', ()=>{
		expect(head(snap(chartAt(HERE), ing))).toEqual(['起盘：所选时刻（还没排入宫盘）']);
	});
	test('按入宫时刻排的:节气与年份照写;排后又改了时间:加一句', ()=>{
		expect(head(snap(chartAt(HERE), { ...ing, ingressMoment: '2025-03-15 10:30:41' }))).toEqual(['入宫节气：春分', '年份：2025']);
		expect(head(snap(chartAt(HERE), { ...ing, ingressMoment: '2025-03-20 17:01:28' }))).toEqual(['入宫节气：春分', '年份：2025', '起盘：所选时刻（不是入宫时刻）']);
	});
	test('盘上没带时刻的不下断', ()=>{
		const c = buildMockResult(); delete c.params.birth;
		expect(head(snap(c, { ...ing, ingressMoment: '2025-03-20 17:01:28' }))).toEqual(['入宫节气：春分', '年份：2025']);
	});
	test('朔望、日月食、地区:没选定的也照实写,不出「时刻：-」', ()=>{
		expect(head(snap(chartAt(HERE), { mundaneType: 'newmoon' }))).toEqual(['起盘：所选时刻（还没选定新月）']);
		expect(head(snap(chartAt(HERE), { mundaneType: 'lunecl' }))).toEqual(['起盘：所选时刻（还没选定月食）']);
		expect(head(snap(chartAt(HERE), { mundaneType: 'region' }))).toEqual(['起盘：所选时刻（还没选地区盘）']);
		expect(head(snap(chartAt(HERE), { mundaneType: 'solecl', selectedMoment: HERE, eclipseTypeText: 'total' }))).toEqual([`时刻：${HERE}`, '类型：全食']);
	});
	test('恒星入境、吠陀世运:盘还是回归黄道时不说自己是恒星黄道', ()=>{
		expect(head(snap(chartAt(HERE, { zodiacal: 'Tropical' }), { mundaneType: 'solunar' })).pop()).toBe('起盘：所选时刻（还没排恒星入境盘）');
		expect(head(snap(chartAt(HERE, { zodiacal: 'Sidereal', siderealAyanamsa: 'fagan_bradley' }), { mundaneType: 'solunar' })).pop()).toBe('体系：恒星黄道 Fagan/Bradley · Campanus 量角化');
		expect(head(snap(chartAt(HERE, { zodiacal: 'Tropical' }), { mundaneType: 'vedicmundane', vedicYear: 2025 })).pop()).toBe('起盘：所选时刻（还没排梅沙入境盘）');
	});
});

test('食的类型:代号、并见、早先存下的代号都写成中文;已是中文的不动', ()=>{
	expect(['total', 'annular', 'partial', 'penumbral', 'annular/hybrid', '全食', ''].map(eclipseTypeCn)).toEqual(['全食', '环食', '偏食', '半影食', '环食/全环食', '全食', '']);
});

test('地理分野:列头是四轴,座名写在旁边', ()=>{
	const t = formatMundaneChorographyTable([{ cn: '上升(国民)', sign: 'virgo', regions: { countries: ['希腊'] } }]).split('\n');
	expect(t[0]).toBe('| 四轴 | 星座 | 分野 |');
	expect(t[2]).toBe('| 上升(国民) | 处女 | 希腊 |');
});

describe('会合分期', ()=>{
	const row = (year, month, sign)=>({ year, month, sign });
	const real = [row(1901, 11, 9), row(1921, 9, 5), row(1940, 8, 1), row(1940, 10, 1), row(1941, 2, 1), row(1961, 2, 9), row(1980, 12, 6), row(1981, 3, 6), row(1981, 7, 6), row(2000, 5, 1), row(2020, 12, 10), row(2040, 10, 6), row(2060, 4, 2)];
	test('逆行连成的三次合只算一次:1980–81 天秤是风象的前奏,不是稳定变迁', ()=>{
		const e = computeConjunctionEras(real);
		expect(e.marks.map((m)=>[m.year, m.elementCn, m.kindCn])).toEqual([[1980, '风', '变迁前奏'], [2000, '土', '过渡振荡'], [2020, '风', '变迁']]);
		expect(e.segments.map((x)=>[x.elementCn, x.from, x.to])).toEqual([['土', 1901, 2020], ['风', 2020, 2060]]);
	});
	test('跳出一次又回来的不另起一段:1663 回火不是第二次大变迁', ()=>{
		const e = computeConjunctionEras([row(1583, 5, 11), row(1603, 12, 8), row(1623, 7, 4), row(1643, 2, 11), row(1663, 10, 8), row(1682, 10, 4), row(1683, 2, 4), row(1702, 5, 0)]);
		expect(e.marks.map((m)=>[m.year, m.kind])).toEqual([[1603, 'greatest'], [1643, 'oscillation'], [1663, 'oscillation']]);
		expect(e.segments.map((x)=>x.elementCn)).toEqual(['水', '火']);
	});
	test('快照写中文,四种都有名', ()=>{
		const secs = buildMundaneCardSections(buildMockResult(), { mundaneType: 'cycles' }, { gcResults: real, gcMode: 'ages', gcPair: 'jupiter-saturn', gcAspect: 0, gcStart: 1900, gcEnd: 2100 }, null).join('\n');
		expect(secs).toContain('变迁点：1980 风象 变迁前奏；2000 土象 过渡振荡；2020 风象 变迁');
		expect(secs).not.toMatch(/stable_shift|oscillation|precursor|greatest/);
		expect(Object.keys(ERA_KIND_CN).sort()).toEqual(['greatest', 'oscillation', 'precursor', 'stable_shift']);
	});
});

describe('恒星命中:盘自己的年份,恒星黄道盘换到同一黄道', ()=>{
	const star = MUNDANE_FIXED_STARS.find((s)=>s.key === 'sirius') || MUNDANE_FIXED_STARS[0];
	test('建置盘用建置那年的岁差,不用今年', ()=>{
		const fr = mundaneStarFrame({ params: { birth: '1776-07-04 17:10:00', zodiacal: 'Tropical' } }, 2026);
		expect(fr).toEqual({ year: 1776, shift: 0 });
		const at1776 = mundaneStarLon(star, 1776);
		expect(mundaneFixedStarHits([{ key: 'x', cn: 'x', lon: at1776 }], fr.year, 1.5, fr.shift).map((h)=>h.star)).toContain(star.key);
		expect(mundaneFixedStarHits([{ key: 'x', cn: 'x', lon: at1776 }], 2026, 1.5).map((h)=>h.star)).not.toContain(star.key);
	});
	test('恒星黄道盘减去岁差差值(2026 年 Lahiri 约 24.2°);没有算式的口径不比', ()=>{
		const fr = mundaneStarFrame({ params: { birth: '2026-04-14 12:00:00', zodiacal: 'Sidereal', siderealAyanamsa: 'lahiri' } }, 2026);
		expect(fr.shift).toBeCloseTo(24.226, 1);
		expect(mundaneFixedStarHits([{ key: 'x', cn: 'x', lon: mundaneStarLon(star, 2026) - fr.shift }], 2026, 1.5, fr.shift).map((h)=>[h.star, h.orb])).toContainEqual([star.key, 0]);
		expect(mundaneStarFrame({ params: { birth: '2026-04-14 12:00:00', zodiacal: 'Sidereal', siderealAyanamsa: 'raman' } }, 2026)).toBe(null);
	});
	test('盘上没带时刻的用传进来的年份', ()=>{ expect(mundaneStarFrame({ params: {} }, 2025)).toEqual({ year: 2025, shift: 0 }); });
});

describe('世运问判', ()=>{
	const facts = buildFacts(buildMockResult());
	test('己方的得力明细把月亮折半列出,各项加起来就是得力', ()=>{
		const w = describeWarQuestion(facts);
		expect(w.us.items.map((x)=>x.cn)).toContain('月亮折半');
		expect(w.us.items.reduce((s, x)=>s + x.v, 0)).toBe(w.us.total);
		expect(w.them.items.reduce((s, x)=>s + x.v, 0)).toBe(w.them.total);
	});
	test('天气:月所在宿取盘上的月宿;没有就不写,不出「月宿 -」', ()=>{
		const m = facts.planets.moon;
		expect(describeWeatherQuestion({ ...facts, planets: { ...facts.planets, moon: { ...m, mansion: { cn: '初星' } } } }).moonMansion).toBe('初星');
		const t = snap(chartAt(HERE), { mundaneType: 'mundanehorary', mhKind: 'weather' });
		expect(t).not.toContain('月宿 -');
	});
});

test('时刻校正:事件年不管怎么填,都按年份先后列', async ()=>{
	const host = { state: { rectEvents: '1945, 1776，1861 1945' } };
	host.setState = (p)=>Object.assign(host.state, p);
	await MundaneMain.prototype.computeEventRectification.call(host, chartAt(HERE));
	expect(host.state.rectRows.map((r)=>r.year)).toEqual([1776, 1861, 1945]);
});

test('月食的受灾方位看月亮(食点),日食看太阳', ()=>{
	const at = (type)=>(buildMundaneCardSections(buildMockResult(), { mundaneType: type, selectedMoment: HERE }, {}, null).find((s)=>s.startsWith('[天象占参考]')) || '').split('\n');
	expect(at('solecl')[1]).toContain('食落象限 → 北方');   // 日 354.9°,在天顶 285° 与上升 15° 之间
	expect(at('lunecl')[1]).toContain('食落象限 → 东方');   // 月 97°,在上升 15° 与天底 105° 之间
	expect(at('lunecl')).toHaveLength(2);
});

test('地区盘推运:法达的盘龄按当前这一轮写;小限座名与逐月小限同一套', ()=>{
	const f = mundaneFirdaria('day', 250);
	expect([f.cycleStart + f.major.start, f.cycleStart + f.major.end, f.major.planet]).toEqual([243, 256, 'mercury']);
	expect(mundaneFirdaria('day', 20).cycleStart).toBe(0);
	expect(mundaneProfection('virgo', 0).profectedSignCn).toBe(SIGNS.virgo.cn);
	expect(mundaneProfection('aquarius', 0).profectedSignCn).toBe(SIGNS.aquarius.cn);
	const t = snap(chartAt('1776-07-04 17:10:00'), { mundaneType: 'region', regionCn: '某地', regionFoundingYear: 1776 }, { progTargetYear: 2026 });
	expect(t).toMatch(/盘龄 250 年（建置 1776 → 目标 2026）/);
	expect(t).toMatch(/大期 \S+（盘龄 (?:22[5-9]|2[3-9]\d|300)–/);
});
