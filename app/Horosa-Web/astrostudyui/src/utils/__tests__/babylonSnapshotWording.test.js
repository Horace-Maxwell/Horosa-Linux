// 巴比伦快照的写法:中文里的标点一律全角;两颗主星不用加号连;国名里带了方位的不再重写一遍。报告新旧两种原文排出来一样。
import fs from 'fs';
import path from 'path';
import { buildBabylonSnapshotText } from '../babylonAiSnapshot';
import { babylonPunct } from '../../divination/babylon/punct';
import { buildHoroscope } from '../../divination/babylon/horoscope';
import { buildReportDoc } from '../aiExport/report';

const OLD = fs.readFileSync(path.join(__dirname, 'fixtures/report/babylon.txt'), 'utf8');
const LONS = { moon: 65, sun: 72.5, jupiter: 258, venus: 130, mercury: 75, saturn: 95, mars: 285 };
const SKY = {
	paths: [{ id: 'Sun', decl: 19.47, path: 'Enlil', margin: 2.46 }],
	ziqpu: { rows: [{ state: 'now', name: '牡鹿四星', star: 'α Cas', ago: { beru: 0, us: 14, minutes: 56 } }, { state: 'next', name: '暗星', star: 'NGC 869', in: { beru: 0, us: 11, minutes: 42 }, next: '1990-05-18 10:42:22' }] },
	goalYear: [{ id: 'Mercury', years: 46, date: '1944-05-18 05:48:20', dl: 0.98, de: 1.09 }],
	phenomena: [{ id: 'Venus', visible: true, since: '1990-01-23 06:26:00', twilight: 1, visibleByTwilight: true, events: [{ state: 'last', kind: 'morningStation', date: '1990-02-08 00:00:00', delayed: true }, { state: 'next', kind: 'morningLast', date: '1990-09-28 00:00:00' }] }],
};
const snap = (jdn)=>buildBabylonSnapshotText(buildHoroscope(LONS, jdn, {}), { lons: LONS, skyTables: SKY, ephemDigest: { fullBefore: { date: '1990-05-10', sign: 'Scorpio' }, newNear: { date: '1990-05-24' }, kur: 33.5, na: 12.1, eclipses: [{ date: '1990-07-22', kind: '日食', sub: '全食', digit: 12.2, before: false }] } });

test('中文旁边没有半角的冒号、分号、逗号、括号;六十进制数与时刻照旧', ()=>{
	const text = snap(2448060);
	const lines = text.split('\n').filter((l)=>!/^\|/.test(l));
	lines.forEach((l)=>expect(l).not.toMatch(/[\u4e00-\u9fff」）][:;,(]|[:;,][\u4e00-\u9fff「（]/));
	expect(text).toContain('微段 = 2;30°');
	expect(text).toContain('第 3,6,8,11,14,17,19 年');
	expect(text).toContain('约 1990-05-18 10:42:22');
	expect(text).toContain('Marduk (Bēl)');
	expect(babylonPunct(text)).toBe(text);
});

test('水星、土星同主一组:写「水星和土星」;西方之国不写两遍方位', ()=>{
	const all = Array.from({ length: 12 }, (_, i)=>snap(2448060 + i * 29.53)).join('\n');
	expect(all).toContain('① 近生分至月三分主：水星和土星（组 双子–天秤–水瓶）。');
	expect(all).toContain('出生月所主之国（月食地理）：Amurru（西方）。');
	expect(all).toContain('出生月所主之国（月食地理）：Elam（东方）。');
	expect(all).not.toMatch(/\+土星|（西方）（西方）/);
	expect(all.match(/逐日吉凶历：逐日/)).toBe(null);
});

const report = (text)=>JSON.stringify(buildReportDoc('babylon', text, { level: 'full', title: '巴比伦占星' }));
test('存下来的旧原文与换成全角之后排出的报告完全一样', ()=>{
	expect(report(babylonPunct(OLD))).toBe(report(OLD));
	expect(report(OLD).length).toBeGreaterThan(8000);
	expect(report(OLD)).toContain('巴比伦星盘');
});

test('两颗主星在报告里各写各的吉凶', ()=>{
	['水星+土星', '水星和土星'].forEach((lords)=>{
		const text = OLD.replace('木星(组 白羊–狮–射手)', `${lords}(组 双子–天秤–水瓶)`);
		expect(text).not.toBe(OLD);
		const doc = buildReportDoc('babylon', text, { level: 'full', title: '巴比伦占星' });
		const cell = JSON.stringify(doc.sections.find((s)=>s.id === 'wei'));
		expect(cell).not.toContain(lords);
		expect(cell).toMatch(/水星.*可变\/中性.*土星.*大凶/);
	});
});
