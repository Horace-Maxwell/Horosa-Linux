// 卜卦写给 AI 与导出的文字:空相的缘由随口径写、要换座才成的相位写明、不露代号与只对界面有意义的指路。
import { analyzePerfection } from '../../engine/perfection';
import { moonReport } from '../../engine/moon';
import { runHorary, __resetHoraryMemoForTest } from '../horaryEngine';
import { buildHorarySnapshot } from '../horarySnapshot';
import { horaryJudgeOpts } from '../horarySchools';

function slot(){ return { Applicative: [], Separative: [], Exact: [], None: [], Obvious: [] }; }
const SIGNS12 = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const RULERS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const signAt = (lon)=>SIGNS12[Math.floor((((lon % 360) + 360) % 360) / 30)];
function mkResult(over){
	const asc = 15;
	const P = (id, lon, house, speed, extra)=>({ id, type: 'Planet', lon, sign: signAt(lon), signlon: lon % 30, house, lonspeed: speed, movedir: 'Direct', selfDignity: [], ...(extra || {}) });
	const r = {
		chart: {
			objects: [
				{ id: 'Asc', type: 'Angle', lon: asc, sign: signAt(asc), signlon: asc % 30 },
				{ id: 'MC', type: 'Angle', lon: 285, sign: signAt(285), signlon: 15 },
				P('Sun', 100, 'House4', 0.98), P('Moon', 118, 'House4', 15.1), P('Mercury', 95, 'House4', 1.4), P('Venus', 45, 'House2', 1.1),
				P('Mars', 20, 'House1', 0.6), P('Jupiter', 130, 'House5', 0.08), P('Saturn', 8.1, 'House12', 0.03),
			],
			houses: SIGNS12.map((_s, i)=>{ const lon = (asc + i * 30) % 360; return { id: `House${i + 1}`, lon, sign: signAt(lon), signlon: lon % 30, ruler: RULERS[Math.floor(lon / 30)], planets: [] }; }),
			isDiurnal: true,
		},
		aspects: { normalAsp: { Sun: slot(), Moon: slot(), Mercury: slot(), Venus: slot(), Mars: slot(), Jupiter: slot(), Saturn: slot() } },
		receptions: {}, mutuals: {}, surround: null, lots: [], params: { birth: '2026-01-01' },
	};
	if(over){ over(r); }
	return r;
}
const snap = (r, category, school, opts)=>{ __resetHoraryMemoForTest(); return buildHorarySnapshot(runHorary(r, category, horaryJudgeOpts(school || 'classical', opts || null, null)), null, {}); };
const block = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`[${title}]`); const out = []; for(let k = i + 1; i >= 0 && k < l.length && !/^\[.+\]$/.test(l[k]); k++){ out.push(l[k]); } return out; };

describe('月亮:将会的相位要换座才成', ()=>{
	const moonToSaturn = (r)=>r.aspects.normalAsp.Moon.Applicative.push({ id: 'Saturn', asp: 120, orb: 10.1 });
	test('月在巨蟹 28°,土星在白羊 8.1°:三合在狮子 8.1° 才成,写明换座,并写出按哪一档不作空亡', ()=>{
		const story = block(snap(mkResult(moonToSaturn), 'general'), '月亮的故事');
		expect(story).toContain('- 月接下来会 土星（三合，还差 10.1°，月亮换座后才成）→ 事情走向/将发生');
		expect(story[story.length - 1]).toBe('- 空亡判定（按「无入相即空（1647 · 现行）」口径）：月亮不空亡。');
	});
	test('本座内就成的不加这一句,也不出空亡判定', ()=>{
		const r = mkResult((x)=>{ x.aspects.normalAsp.Moon.Applicative.push({ id: 'Saturn', asp: 120, orb: 1.5 }); });
		const story = block(snap(r, 'general'), '月亮的故事');
		expect(story).toEqual(['- 月接下来会 土星（三合，还差 1.5°）→ 事情走向/将发生']);
	});
	test('对方逆行、走近月亮:弧短于相距,能赶在换座前成', ()=>{
		const r = mkResult((x)=>{ x.chart.objects.find((o)=>o.id === 'Venus').lonspeed = -15; x.aspects.normalAsp.Moon.Applicative.push({ id: 'Venus', asp: 60, orb: 3 }); });
		expect(block(snap(r, 'general'), '月亮的故事')[0]).toBe('- 月接下来会 金星（六合，还差 3.0°）→ 事情走向/将发生');
	});
});

describe('空相的缘由照本档口径写', ()=>{
	const facts = (mode)=>({ meta: {}, planets: { moon: { key: 'moon', lon: 5, sign: 'aries', signlon: 5, speed: 13, vocModes: { classic: [true, true], [mode]: [true, true] } } } });
	test.each([
		['classic', '容许度内没有入相的主相位'], ['by_orb', '12°30′ 内没有入相的主相位'], ['by_sign_perfect', '离开本座前不再成准确相位'],
		['by_sign_orb', '离开本座前不再进入任何主相位的容许度'], ['kenodromia', '前方 30° 内没有主相位可完成'], ['exempt4', '容许度内没有入相的主相位'],
	])('%s', (mode, why)=>{
		const f = moonReport(facts(mode), { vocMode: mode }).findings.find((x)=>x.key === 'voc');
		expect(f.text_zh).toBe(`月亮空相（VOC）：${why}，事多无果 / 问题可能不真`);
	});
});

describe('挫败:目标星先与之成相的须是有光的星', ()=>{
	const facts = (other, asp)=>({
		meta: {}, houses: {},
		planets: { mars: { lon: 10, speed: 0.6, signlon: 10 }, venus: { lon: 100, speed: 1.1, signlon: 10 }, jupiter: { lon: 160, speed: 0.1, signlon: 10 } },
		result: { aspects: { normalAsp: { Mars: { Applicative: [{ id: 'Venus', asp: 90, orb: 5 }] }, Venus: { Applicative: [{ id: other, asp: asp === undefined ? 60 : asp, orb: 1 }] } } }, receptions: {}, mutuals: {}, chart: {} },
	});
	test('先会木星:挫败', ()=>{
		const p = analyzePerfection(facts('Jupiter'), 'mars', 'venus', {});
		expect([p.destruction, p.interferer]).toEqual(['frustration', 'jupiter']);
	});
	test.each(['Pars Friends', 'Pars Faith', 'Juno', 'Intp_Apog', 'MC', 'North Node', 'Purple Clouds'])('先到 %s:不算另有所属', (id)=>{
		const p = analyzePerfection(facts(id), 'mars', 'venus', {});
		expect(p.destruction).not.toBe('frustration');
		expect(p.detail.join('')).not.toContain(id.toLowerCase());
	});
	test('只取七政的流派不拿三王星作挫败者', ()=>{
		const f = facts('Uranus'); f.planets.uranus = { lon: 160, speed: 0.01, signlon: 10 };
		expect(analyzePerfection(f, 'mars', 'venus', {}).destruction).toBe('frustration');
		expect(analyzePerfection(f, 'mars', 'venus', { perfectionCandidates: 'classical7' }).destruction).not.toBe('frustration');
	});
});

test('失物、盗窃与完成度:没有代号,没有指到右栏的话', ()=>{
	const lost = snap(mkResult(), 'lost');
	expect(lost).toMatch(/场所类型（象征星元素=[火土风水]象）：/);
	const theft = snap(mkResult(), 'theft');
	expect(block(theft, '盗窃研判').pop()).toBe('- ⑪ 时间：见「应期方位」一段。');
	[lost, theft].forEach((t)=>{ expect(t).not.toMatch(/右栏|元素=[a-z]|→ (?:all|none)/); expect(t).toMatch(/完成度三分：安全征象 \d\/\d → (?:全部|无|\d\/3)/); });
});
