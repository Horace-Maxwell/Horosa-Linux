// 条件摘要的日文档口径:与英文档同样按字段逐项列 —— 紧凑摘要是中文语序拼的,逐段换日文会留下「在」「的」
jest.mock('../../../utils/scriptMode', ()=>{
	const actual = jest.requireActual('../../../utils/scriptMode');
	return { ...actual, currentScriptMode: ()=>actual.UI_JA };
});

const { conditionFieldSummary } = require('../../../divination/zeri/conditionGlyph');
const { displayConditionSegs, displayLeafSummary } = require('../conditionSummaryDisplay');
const { toJa } = require('../../../utils/scriptConvert/jaConverter');

describe('条件摘要 · 日文档按字段列', ()=>{
	it('天星与各技法工作台都用字段列,换成日文后不留中文虚词', ()=>{
		const leaf = { type: 'aspect', params: { planetA: 'Sun', planetB: 'Mars', angle: 90, orb: 3 } };
		const segs = displayConditionSegs(leaf);
		expect(segs).toEqual(conditionFieldSummary(leaf));
		const shown = segs.map((s)=>(s.glyph ? '' : toJa(s.text, 'zeri'))).join('');
		expect(shown).not.toMatch(/[在的]/);
		const school = { types: {}, leafSummary: ()=>'原摘要' };
		expect(displayLeafSummary(school, { type: 'x', params: {} })).not.toBe('原摘要');
	});
});
