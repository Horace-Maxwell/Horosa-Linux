// 版面细处:横轴小刻度不相撞、日文片假名词不从中间折行、很宽的图只放通栏
import { tickText, textWidth } from '../aiExport/report/renderText';
import { buildReportHtml } from '../aiExport/report/renderHtml';
import { PAGINATOR } from '../aiExport/report/layoutEngine';

const cell = (t)=>({ t });
const doc = (lang, rows)=>({ lang, title: 'T', head: [], sections: [{ id: 'a', part: 'now', title: 'S', blocks: [{ type: 'table', headers: [cell('a'), cell('b')], rows: rows.map((r)=>r.map(cell)) }] }] });

describe('横轴小刻度', ()=>{
	const within = (n)=>(t)=>textWidth(t) <= n;
	test('放得下写整段,放不下写起点,起点也放不下就空着', ()=>{
		expect(tickText('75~78', within(5))).toBe('75~78');
		expect(tickText('75~78', within(3))).toBe('75');
		expect(tickText('75~78', within(1))).toBe('');
		expect(tickText('1983', within(3))).toBe('');
	});
	test('公元前的年份带负号,不把负号当成区间', ()=>{
		expect(tickText('-120–-80', within(5))).toBe('-120');
		expect(tickText('', within(5))).toBe('');
	});
});

describe('日文片假名词', ()=>{
	test('九个字以内整个不断开,更长的照常折;不带任何颜色样式', ()=>{
		const h = buildReportHtml(doc('ja', [['セパレーティング', 'ウルトラロングカタカナワード'], ['水星', '順行']]), { paged: true });
		expect(h).toContain('<x-w>セパレーティング</x-w>');
		expect(h).not.toContain('<x-w>ウルトラ');
		expect(h).toMatch(/x-w\{white-space:nowrap\}/);
	});
	test('别的语言不加', ()=>{
		expect(buildReportHtml(doc('hans', [['セパレーティング', 'b']]), { paged: true })).not.toContain('<x-w>');
	});
});

test('宽过高一倍九的图(世界地图、长曲线)不缩进半栏', ()=>{
	expect(PAGINATOR).toMatch(/across && s !== 12/);
});

test('标签长、说明也长的一行:说明可以另起一行排满栏宽;短说明照旧排在标签右边', ()=>{
	const long = 'The two hour positions are symmetrical about the meridian or the horizon.';
	const d = { lang: 'en', title: 'T', head: [], sections: [{ id: 'a', part: 'now', title: 'S', blocks: [{ type: 'kvs', items: [{ k: 'Meridian and horizon antiscia', v: cell(long) }, { k: 'Age', v: cell('36') }] }] }] };
	const h = buildReportHtml(d, { paged: true });
	expect(h).toContain(`<div class="kvw"><i>Meridian and horizon antiscia</i><span>${long}`);
	expect(h).toContain('<div><i>Age</i><span>36');
	expect(h).toMatch(/\.kvs>\.kvw\{flex-wrap:wrap\}/);
	expect(h).not.toMatch(/table\.kvw|\n\.kvw/);   // 不与表格的样式名相撞(撞了说明会变成居中)
});
