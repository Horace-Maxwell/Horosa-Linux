// 推运快照把「推到哪一刻、哪一刻起的盘」写明白:返照时刻、行星弧的弧源与目标时刻、多重回归每次经过的时刻、四轴没有日速。
jest.mock('../request', ()=>({ __esModule: true, default: jest.fn() }));
jest.mock('../moduleAiSnapshot', ()=>({ __esModule: true, saveModuleAISnapshot: jest.fn(), saveModuleAISnapshotLazy: jest.fn() }));

import request from '../request';
import { buildPredictiveSnapshotText } from '../predictiveAiSnapshot';
import { buildPlanetaryArcSnapshotText, formatArcSnapshot } from '../../components/astro/AstroPlanetaryArc';
import { buildExtraReturnsSnapshotText } from '../../components/astro/AstroExtraReturns';
import { buildTropicalProgSnapshotText } from '../../components/astro/astroProgSnapshot';
import { progSpeedText } from '../../components/astro/AstroProgChart';
import { buildReportDoc, renderMarkdown, localizeDoc } from '../aiExport/report';

const fs = require('fs');
const path = require('path');
const raw = (f)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${f}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const md = (key, text)=>renderMarkdown(localizeDoc(buildReportDoc(key, text, { level: 'full', now: NOW, title: key }), { lang: 'hans', tr: (s)=>s })).replace(/\*\*/g, '');
const natal = { params: { birth: '1990-05-18 10:00:00', zone: '+08:00', lat: '31n38', lon: '118e27', hsys: 1, zodiacal: 0 }, chart: { objects: [], houses: [], zodiacal: 'Tropical' } };
const setup = (text)=>text.split('[起盘信息]')[1].split('\n[')[0].trim().split('\n');
beforeEach(()=>request.mockReset());

describe('返照盘写明返照时刻', ()=>{
	const params = { datetime: '2026-05-18 10:00:00', dirZone: '+08:00', asporb: 1 };
	test('太阳、月亮返照各写引擎求出的时刻;同月第二次月返也写;流年、太阳弧不写', ()=>{
		expect(setup(buildPredictiveSnapshotText(natal, params, { date: '2026-05-18 03:01:34' }, 'solarreturn'))).toContain('返照时刻：2026-05-18 03:01:34');
		const moon = setup(buildPredictiveSnapshotText(natal, params, { date: '2026-08-01 02:00:00', secLuneReturn: { date: '2026-08-28 09:30:10' } }, 'lunarreturn'));
		expect(moon).toEqual(expect.arrayContaining(['返照时刻：2026-08-01 02:00:00', '同月第二次返照：2026-08-28 09:30:10']));
		['givenyear', 'solararc', 'profection'].forEach((k)=>expect(buildPredictiveSnapshotText(natal, params, { date: '2026-05-18 10:00:00' }, k)).not.toContain('返照时刻'));
		expect(buildPredictiveSnapshotText(natal, params, null, 'lunarreturn')).not.toContain('返照时刻');
	});
	test('希腊式取的不是精确回归那一刻:只写实际起盘时刻', ()=>{
		const l = setup(buildPredictiveSnapshotText(natal, { ...params, solarReturnVariant: 'hellenistic' }, { date: '2026-05-18 05:12:00' }, 'solarreturn')).join('\n');
		expect(l).toContain('实际起盘时刻 2026-05-18 05:12:00');
		expect(l).not.toContain('返照时刻：');
	});
	test('报告照旧排得出,写的返照时刻与快照同一分钟', ()=>{
		const old = raw('solarreturn');
		const now = old.replace(/^(月交点逆行：.*)$/m, '$1\n返照时刻：2026-05-18 03:01:34');
		expect(now).not.toBe(old);
		expect(md('solarreturn', now)).toBe(md('solarreturn', old));
		expect(md('solarreturn', now)).toMatch(/返照时刻：2026-05-18 03:0[12]/);
	});
});

describe('行星弧写明弧源与推到哪一刻', ()=>{
	const result = { date: '2026-12-25 12:00:00', arcSource: 'Venus', chart: { objects: [], houses: [], aspects: [{ directId: 'Sun', objects: [{ natalId: 'Moon', aspect: 60, delta: 0.1234 }] }] } };
	const head = ['弧源：金星', '推运时间：2026-12-25 12:00:00', '推运时区：+08:00', '相位容许度：2', '月交点逆行：是'];
	test('页面与挂载同一份写法', async ()=>{
		const page = formatArcSnapshot(result, { arcSource: 'Venus', dirZone: '+08:00', asporb: 2, nodeRetrograde: true }, natal);
		expect(page.split('\n').slice(2, 7)).toEqual(head);
		request.mockImplementation(()=>Promise.resolve({ Result: result }));
		const mount = await buildPlanetaryArcSnapshotText(natal, { arcSource: 'Venus', datetime: '2026-12-25 12:00:00', asporb: 2, nodeRetrograde: true });
		expect(mount.split('\n').slice(0, 7)).toEqual(page.split('\n').slice(0, 7));
		expect(page).not.toMatch(/默认月亮弧/);
		// 页面另选了时区:请求与写出来的都是那一个
		await buildPlanetaryArcSnapshotText(natal, { arcSource: 'Venus', datetime: '2026-12-25 12:00:00', dirZone: '-05:00' });
		expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({ dirZone: '-05:00', zone: '+08:00' });
	});
	test('报告按写明的时刻排,不再由弧长反推;没有这几行的旧存档照旧反推', ()=>{
		const old = raw('planetaryarc');
		const guess = md('planetaryarc', old);
		expect(guess).toContain('推运时刻：由弧长反推');
		const day = guess.match(/时刻：(-?\d+-\d\d-\d\d)/)[1];
		const now = old.replace(/^(\[行星弧（Planetary Arc）\]\n.*)$/m, `$1\n弧源：月亮\n推运时间：${day} 12:00:00\n推运时区：+08:00\n相位容许度：1\n月交点逆行：否`);
		const t = md('planetaryarc', now);
		expect(t).not.toContain('由弧长反推');
		expect(t).toContain(`${day} 12:00`);
		expect(t).toMatch(/弧源：月亮/);
	});
});

describe('多重回归:一回经过几次就写几个时刻', ()=>{
	const P = [['2005-09-19', '22:34:41', false], ['2006-01-28', '03:10:05', true], ['2006-06-09', '17:20:30', false]].map(([date, time, retrograde], i)=>({ pass: i + 1, date, time, retrograde }));
	const returns = [{ which: 1, found: true, date: P[0].date, time: P[0].time, passes: P }, { which: 2, found: true, date: '2035-07-24', time: '02:54:27', passes: [{ pass: 1, date: '2035-07-24', time: '02:54:27', retrograde: false }] }, { which: 3, found: false }];
	test('快照与报告都带齐', async ()=>{
		request.mockImplementation(()=>Promise.resolve({ Result: { natalLon: 127.8, returns } }));
		const text = await buildExtraReturnsSnapshotText(natal, { bodies: ['Saturn'], count: 3 });
		expect(text).toContain('第1回 2005-09-19/2006-01-28(逆)/2006-06-09，第2回 2035-07-24，第3回 范围内未找到；时刻：第1回 22:34:41/03:10:05/17:20:30，第2回 02:54:27，第3回 -；');
		const t = md('extrareturns', text);
		['| 2005-09-19 | 22:34 |', '| 2006-01-28 | 03:10 |', '| 2006-06-09 | 17:20 |', '| 2035-07-24 | 02:54 |'].forEach((x)=>expect(t).toContain(x));
	});
});

test('推运速度写单位;上升、中天没有日速,不写成 0.0000', async ()=>{
	const p = (id, lonspeed)=>({ id, lon: 12.5, sign: 'Aries', signlon: 12.5, lonspeed });
	const R = { methods: [{ method: 'secondary', positions: [p('Sun', 0.98)], aspectsToNatal: [] }, { method: 'tertiary', progressedDate: { datetime: '1991-09-19 18:36:03' }, positions: [p('Sun', 0.9763), p('Saturn', -0.0255), p('Asc', 0), p('MC', 0)], aspectsToNatal: [] }] };
	request.mockImplementation(()=>Promise.resolve({ Result: R }));
	const text = await buildTropicalProgSnapshotText(natal, { targetDate: '2026-12-25' });
	expect(text).toContain('| 点 | 推运位置 | 速度（°/日） |');
	expect(text).toMatch(/\| 土 \| .+ \| -0\.0255 \|/);
	expect(text).toMatch(/\| 上升 \| .+ \| — \|/);
	expect(text).not.toContain('0.0000');
	expect([progSpeedText(p('MC', 0), 3), progSpeedText(p('Moon', 13.1), 3)]).toEqual(['—', '13.100']);
	// 报告读新旧两种写法一样
	const old = raw('prog');
	const now = old.replace(/\| 速度 \|/g, '| 速度（°/日） |').replace(/\| 0\.0000 \|/g, '| — |');
	expect(now).not.toBe(old);
	expect(md('prog', now)).toBe(md('prog', old));
});
