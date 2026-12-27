// 择日结果表的英文列宽:「Details / Collapse」带箭头、「Chart」两颗按钮各有放得下的一列,任何一种列法都不压到一起;总宽不超过窄栏。
import path from 'path';
const { parseLess } = require('../../../utils/__tests__/helpers/lessRules');
const { readSource } = require('../../../utils/__tests__/helpers/sourceSet');

const rules = parseLess(readSource(path.resolve(__dirname, '..', 'zeriFind.less'))).filter((r)=>r.decls['--zr-cols']);
const mins = (cols)=>cols.match(/minmax\([^)]*\)|\S+/g).map((c)=>parseFloat(c.replace(/^minmax\(/, '')));
const english = rules.filter((r)=>/^html\[lang='en'\]/.test(r.sel[0]));
const variant = (r)=>r.sel[0].replace(/^html\[lang='en'\]\s*/, '');

test('中文有几种列法,英文就各配一种', ()=>{
	const chinese = rules.filter((r)=>english.indexOf(r) < 0).map(variant).sort();
	expect(chinese.length).toBeGreaterThanOrEqual(6);
	expect(english.map(variant).sort()).toEqual(chinese);
});
test('末两列放得下 Collapse 加箭头(约 100)与 Chart(约 56);列数与中文一样', ()=>{
	english.forEach((r)=>{
		const cols = mins(r.decls['--zr-cols'].v);
		const same = rules.find((x)=>english.indexOf(x) < 0 && variant(x) === variant(r));
		expect([variant(r), cols.length]).toEqual([variant(r), mins(same.decls['--zr-cols'].v).length]);
		expect(cols[cols.length - 2]).toBeGreaterThanOrEqual(100);
		expect(cols[cols.length - 1]).toBeGreaterThanOrEqual(56);
	});
});
test('窄栏那两种:连列距、内边距一起不超过 600', ()=>{
	const tight = english.filter((r)=>/is-tight/.test(r.sel[0]));
	expect(tight).toHaveLength(2);
	tight.forEach((r)=>{ const c = mins(r.decls['--zr-cols'].v); expect(c.reduce((a, b)=>a + b, 0) + (c.length - 1) * 8 + 24).toBeLessThanOrEqual(600); });
});
