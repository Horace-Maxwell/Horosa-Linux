// 七政右栏:十二宫位表的星宫、宫主与落星,格局说明原文照出。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PalaceTable, PatternList } from '../GuoLaoMoiraPanel';
import { DIZHI, PALACE_LORD } from '../guolaoData';
import { ageLabelSize } from '../moiraWheel/limits';

global.React = React;

describe('十二宫位表', ()=>{
	const houses = [{ index: 1, name: '命宫', zi: '辰', area: '寿星', signName: '天秤', moiraStarHouse: '奴仆' }, { index: 2, name: '财帛', zi: '卯', area: '大火', signName: '天蝎' }];
	const cells = (html)=>html.split('horosa-guolao-moira-table-row').slice(1).map((row)=>(row.match(/<(?:span|strong)>([^<]*)</g) || []).map((x)=>x.replace(/<[^>]*>|</g, '')));
	it('宫主取自地支宫主表,落星按星座归宫', ()=>{
		const rows = cells(renderToStaticMarkup(<PalaceTable houses={houses} natalRows={[{ name: '孛', signName: '天蝎' }, { name: '冥', signName: '天蝎' }]} transitRows={[{ name: '金', signName: '天秤' }]} />));
		expect(rows[0]).toEqual(['宫', '所在', '星宫', '宫主', '本命', '流年']);
		expect(rows[1]).toEqual(['命宫', '辰 · 寿星 · 天秤', '奴仆', '金', '—', '金']);
		expect(rows[2]).toEqual(['财帛', '卯 · 大火 · 天蝎', '—', '火', '孛 冥', '—']);
	});
	it('没有流年盘就不留空列', ()=>{
		const rows = cells(renderToStaticMarkup(<PalaceTable houses={houses} natalRows={[]} transitRows={[]} />));
		expect(rows[0]).toEqual(['宫', '所在', '星宫', '宫主', '本命']);
	});
	it('十二支都有宫主', ()=>{ expect(DIZHI.map((zi)=>PALACE_LORD[zi][1]).join('')).toBe('土土木火金水日月水金火木'); });
});

describe('格局说明', ()=>{
	it('每一格都写出说明原文', ()=>{
		const html = renderToStaticMarkup(<PatternList rows={[
			{ name: '妻嗣殿垣', level: 'good', detail: '政余喜格：妻嗣殿垣。' },
			{ name: '水日会合', level: 'bad', detail: '政余忌格：日水会。' },
		]} />);
		expect(html).toContain('政余喜格：妻嗣殿垣。');
		expect(html).toContain('政余忌格：日水会。');
	});
});

describe('岁数环的字号', ()=>{
	it('放得下用 14;窄格按格宽收小,不压分割线;不小于 9', ()=>{
		expect(ageLabelSize(38, 3.6, 372)).toBe(14);
		const span = 2.03; const size = ageLabelSize(44, span, 372);
		expect(size).toBeLessThan(14);
		expect(size * 0.66 * 2).toBeLessThan(span * Math.PI / 180 * 372);
		expect(ageLabelSize(101, 0.5, 372)).toBe(9);
	});
});
