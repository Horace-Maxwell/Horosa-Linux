// 「不知道出生时辰」:生辰可信度 X = 没有出生时刻。盘照正午起,但盘面、列表、AI 都要说清楚时柱 / 上升 / 宫位不可靠;
// 导入与建档遇到只有日期的,如实记 X,不把占位的正午当成真的出生时间。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import DateTime from '../../components/comp/DateTime';
import { HOUR_CANDIDATES, birthTimeUnknownNote, fieldsShowUnknownTime, hourCandidateIndex, isBirthTimeUnknown } from '../birthTimeKnown';
import { parseCsvCharts, parseQckCharts } from '../interchangeFormats';
import { buildCelebrityChartValues } from '../astrodata/celebrityDedupe';
import { buildChartMetaContext } from '../aiAnalysisContext/sourceContext';
import { renderBirthCell } from '../../components/common/BirthTimeCell';

const at = (s)=>{ const d = new DateTime(); d.setZone('+08:00'); return d.parse(s, 'YYYY-MM-DD HH:mm:ss'); };

describe('时辰不详 · 判定', ()=>{
	test('记录与表单字段两种形状都认,别的评级与没评级的不算', ()=>{
		expect(isBirthTimeUnknown({ rodden: 'X' })).toBe(true);
		expect(isBirthTimeUnknown({ rodden: { value: 'x' } })).toBe(true);
		[null, undefined, {}, { rodden: null }, { rodden: 'AA' }, { rodden: 'XX' }, { rodden: { value: null } }].forEach((r)=>expect(isBirthTimeUnknown(r)).toBe(false));
	});
	test('页面上排的是这个人当天的盘才标;步进到别的日子不标', ()=>{
		const chart = { rodden: { value: 'X' }, birth: { value: at('1990-05-01 12:00:00') } };
		expect(fieldsShowUnknownTime({ date: { value: at('1990-05-01 23:30:00') } }, chart)).toBe(true);
		expect(fieldsShowUnknownTime({ date: { value: at('1990-05-02 12:00:00') } }, chart)).toBe(false);
		expect(fieldsShowUnknownTime({ date: { value: at('1990-05-01 12:00:00') } }, { ...chart, rodden: { value: 'A' } })).toBe(false);
		expect(fieldsShowUnknownTime(null, chart)).toBe(false);
	});
});

describe('时辰不详 · 十三个时刻', ()=>{
	test('一天二十四个钟点各落在一个时辰里,候选时刻落回自己', ()=>{
		expect(HOUR_CANDIDATES).toHaveLength(13);
		HOUR_CANDIDATES.forEach((h, i)=>{
			expect(hourCandidateIndex(h.hour)).toBe(i);
			const [from, to] = h.range.split('–').map((x)=>Number(x.slice(0, 2)));
			for(let k = from; k <= to; k += 1){ expect(hourCandidateIndex(k)).toBe(i); }
		});
		expect(new Set(Array.from({ length: 24 }, (_, k)=>hourCandidateIndex(k))).size).toBe(13);
		expect(hourCandidateIndex(24)).toBe(-1);
		expect(hourCandidateIndex('x')).toBe(-1);
	});
});

describe('时辰不详 · 导入与建档', ()=>{
	test('CSV 只写日期:按正午收下并记 X;写了时间的不记;自己写了评级的照他写的', ()=>{
		const r = parseCsvCharts('姓名,生辰,可信度\n甲,1990-05-01,\n乙,1990-05-01 08:30,\n丙,1990-05-01,C\n丁,1990-02-30,');
		expect(r.records.map((x)=>[x.name, x.birth, x.rodden])).toEqual([
			['甲', '1990-05-01 12:00:00', 'X'], ['乙', '1990-05-01 08:30:00', undefined], ['丙', '1990-05-01 12:00:00', 'C'],
		]);
		expect(r.errors).toHaveLength(1);
	});
	test('Quick*Chart 没写时间的记 X', ()=>{
		const r = parseQckCharts('A;1990-05-01;;+08:00;Beijing;39n54;116e23\nB;1990-05-01;08:30;+08:00;Beijing;39n54;116e23');
		expect(r.records.map((x)=>x.rodden)).toEqual(['X', undefined]);
	});
	test('名人库:没有出生时刻的记 X,有的不动', ()=>{
		expect(buildCelebrityChartValues({ name: 'A' }, { rodden: 'X', hasTime: false }).rodden).toBe('X');
		expect(buildCelebrityChartValues({ name: 'A' }, { rodden: 'AA', hasTime: true }).rodden).toBeUndefined();
	});
});

describe('时辰不详 · 说给人和 AI 听', ()=>{
	test('AI 挂载开头写明不可靠的部分,知道时辰的盘一个字不多', ()=>{
		const rec = { name: '甲', birth: '1990-05-01 12:00:00', zone: '+08:00', rodden: 'X' };
		const src = { id: '1', title: '甲', record: rec };
		expect(buildChartMetaContext(src).content).toContain(birthTimeUnknownNote(rec.birth));
		expect(buildChartMetaContext({ ...src, record: { ...rec, rodden: 'A' } }).content).not.toContain('时辰不详');
	});
	test('说明写的是盘实际起的时刻', ()=>{
		expect(birthTimeUnknownNote('1990-05-01 06:00:00')).toContain('盘按 06:00 起');
		expect(birthTimeUnknownNote('')).toContain('盘按 12:00 起');
	});
	test('列表只写日期并注明;知道时辰的原样', ()=>{
		const html = renderToStaticMarkup(<div>{renderBirthCell('-300-05-01 12:00:00', { rodden: 'X' })}</div>);
		expect(html).toContain('-300-05-01');
		expect(html).toContain('时辰不详');
		expect(html).not.toContain('12:00');
		expect(renderBirthCell('1990-05-01 08:30:00', { rodden: 'A' })).toBe('1990-05-01 08:30:00');
	});
});
