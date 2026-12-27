// 大运概略:「现在」那一列按立春换年 —— 元旦到立春之间仍是上一年的流年
global.React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
jest.mock('../useGong12', () => ({ useGong12: () => ({ data: null }) }));
const LuckTable = require('../LuckTable').default;

const dirs = [2017, 2027].map((startYear)=>({ age: 1, startYear, mainDirect: { ganzi: '甲子' }, subDirect: Array.from({ length: 10 }, (_, i)=>({ ganzi: '甲子', year: startYear + i })) }));
const nowColumn = (iso)=>{
	jest.useFakeTimers('modern'); jest.setSystemTime(new Date(iso));
	try{
		const html = renderToStaticMarkup(<LuckTable bazi={{ direction: dirs, fourColumns: {} }} />);
		return html.split('ctl-luck-col').slice(1).findIndex((c)=>c.startsWith(' is-now'));
	}finally{ jest.useRealTimers(); }
};
test('2027-01-10 仍在 2026 那一步;立春之后才到 2027 那一步', ()=>{
	expect(nowColumn('2027-01-10T04:00:00Z')).toBe(0);
	expect(nowColumn('2027-02-10T04:00:00Z')).toBe(1);
});
