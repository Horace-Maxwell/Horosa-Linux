// 铁板:五行局出自命宫干支的纳音,四柱「年柱」下写的是年柱自己的纳音,两样分开。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TieBanView } from '../SchoolViews';

global.React = React;
const pan = { dateStr: '1990-05-18', pillars: [['year', '年柱', '庚午'], ['month', '月柱', '辛巳'], ['day', '日柱', '癸未'], ['hour', '时柱', '丁巳']].map(([key, label, ganzhi])=>({ key, label, ganzhi })),
	tieban: { method: 'kunji', methodLabel: '扣入法', kunji: { ming_palace: '子', shen_palace: '戌', wuxing_ju: '火六局（霹靂火）', year_nayin: '路旁土' } } };

test('年柱下是路旁土,命身刻分写火六局', ()=>{
	const text = renderToStaticMarkup(<TieBanView host={{ pan, view: 'pan', frame: null }} />).replace(/<[^>]*>/g, '|');
	expect(text).toMatch(/庚[|]+午[|]+路旁土/);
	expect(text).toContain('子 / 戌 / 火六局（霹雳火）');
	expect(text.match(/火六局/g)).toHaveLength(1);
});
