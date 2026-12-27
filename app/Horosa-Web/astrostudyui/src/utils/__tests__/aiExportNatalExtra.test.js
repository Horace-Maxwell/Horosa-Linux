// 时主、推运几门报告里主星的「本命位置」取自同一张命盘;盘与人对不上时不写
import { natalExtraOf } from '../aiExport/report/natalExtra';
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';

const fs = require('fs');
const path = require('path');
const chartObj = { params: { birth: '1990-05-18 10:00:00' }, chart: { objects: [
	{ id: 'Sun', sign: 'Taurus', signlon: 26.8958, house: 'House10', ruleHouses: ['House2'], lonspeed: 0.96 },
	{ id: 'Mercury', sign: 'Taurus', signlon: 8.5, house: 'House10', ruleHouses: ['House12', 'House3'], lonspeed: -0.2 },
	{ id: 'Chiron', sign: 'Cancer', signlon: 1, house: 'House1' },
] } };

describe('报告用的本命七政', ()=>{
	test('座、度分、宫、主宰宫、逆行都带上;宫号按大小排;只收七政', ()=>{
		expect(natalExtraOf(chartObj, '1990-05-18')).toEqual({
			太阳: { sign: '金牛', deg: 26, min: 53, house: 10, rules: [2] },
			水星: { sign: '金牛', deg: 8, min: 30, house: 10, rules: [3, 12], retro: true },
		});
	});
	test('换了人而盘还是上一张、没有盘、没有日期:都不写', ()=>{
		expect(natalExtraOf(chartObj, '1990-05-19')).toBeUndefined();
		expect(natalExtraOf(null, '1990-05-18')).toBeUndefined();
		expect(natalExtraOf(chartObj, '')).toBeUndefined();
		expect(natalExtraOf({ ...chartObj, chart: {} }, '1990-05-18')).toBeUndefined();
	});
	test('带上之后,主星后面写得出座、宫与主宰宫', ()=>{
		const raw = fs.readFileSync(path.join(__dirname, 'fixtures', 'report', 'decennials.txt'), 'utf8');
		const md = (extra)=>renderMarkdown(localizeDoc(buildReportDoc('decennials', raw, { level: 'full', now: new Date(2026, 11, 24, 17, 0), title: '十年大运', extra }), { lang: 'hans', tr: (s)=>s }));
		const all = Object.keys({ 太阳: 1, 月亮: 1, 水星: 1, 金星: 1, 火星: 1, 木星: 1, 土星: 1 }).reduce((o, k)=>({ ...o, [k]: { sign: '巨蟹', deg: 10, min: 7, house: 11, rules: [6, 9] } }), {});
		expect(md({ natal: all })).toContain('巨蟹 10°07′');
		expect(md({})).not.toContain('巨蟹 10°07′');
	});
});
