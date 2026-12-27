// 盘面标注开启后点宫位的信息面板(驻神/正间/门州气/格局/主事)必须能渲染:
// 此前 shenMeaning 未 import,点宫即 ReferenceError 整盘崩(静态扫描网 check_undefined_identifiers 实抓)。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TaiyiBoardSvg, { palaceItemRows } from '../TaiyiBoardSvg';
import { computeTaiyiScanPan } from '../../../divination/zeri/taiyiZeriScanEngine';

const GEO = { zone: '+08:00', lon: '120e00', lat: '30n00', gpsLon: 120, gpsLat: 30, ad: 1, gender: 1 };

describe('太乙盘面标注：点宫位信息面板', () => {
	it('showBoardMark + selectedPalace 渲染不崩,且带「主事：」(shenMeaning 已接线)', () => {
		const pan = computeTaiyiScanPan(GEO, { tn: 0 }, '2026-05-14', '08:01:00');
		expect(pan && pan.kook ? 'has' : 'null').toBe('has');
		let html = '';
		expect(() => { html = renderToStaticMarkup(<TaiyiBoardSvg pan={pan} showBoardMark selectedPalace={0} onSelectPalace={() => {}} />); }).not.toThrow();
		const txt = html.replace(/<[^>]+>/g, '¦');
		expect(txt.indexOf('主事：') >= 0 ? 'ok' : '缺主事').toBe('ok');
		// 判别向量:同一渲染在未接线时抛 ReferenceError(用 shenMeaning 未定义的复制件即红)——此处以「不抛且含主事」为绿证
	});
	it('不开标注 / 未选宫位:面板不渲染,也不崩', () => {
		const pan = computeTaiyiScanPan(GEO, { tn: 0 }, '2026-05-14', '08:01:00');
		const txt = renderToStaticMarkup(<TaiyiBoardSvg pan={pan} showBoardMark={false} selectedPalace={null} onSelectPalace={() => {}} />).replace(/<[^>]+>/g, '¦');
		expect(txt.indexOf('主事：')).toBe(-1);
	});
});

describe('盘面外环与中宫:诸神全部画出', ()=>{
	const names = '太乙 文昌 太岁 合神 计神 始击 定目 君基 臣基 民基 四神 天乙 地乙 直符'.split(' ');
	test('一格里有几位就排几位,字块不出外环一格(宽 103、高 82)', ()=>{
		[false, true].forEach((en)=>{
			for(let n = 1; n <= names.length; n += 1){
				const { rows, fontSize, lineHeight, colGap } = palaceItemRows(names.slice(0, n), en);
				expect(rows.reduce((a, r)=>a.concat(r), [])).toEqual(names.slice(0, n));
				const cols = Math.max(...rows.map((r)=>r.length));
				expect(`${en}:${n}:${(rows.length - 1) * lineHeight + fontSize <= 82}`).toBe(`${en}:${n}:true`);
				expect(`${en}:${n}:${en ? cols * colGap <= 103 : (cols - 1) * colGap + fontSize * 2 <= 103}`).toBe(`${en}:${n}:true`);
				if(!en){ expect(colGap).toBeGreaterThan(fontSize * 2); }	// 两列之间不粘连
			}
		});
	});
	test('盘上画出的神 = 布神表里的神，一位不漏(含落中宫的)', ()=>{
		const palace16 = [...'子丑艮寅卯辰巽巳午未坤申酉戌乾亥中'].map((palace)=>({ palace, items: [] }));
		names.forEach((n, i)=>palace16[(i * i) % 3 === 0 ? 0 : i % 5 === 0 ? 16 : i % 16].items.push(n));
		const html = renderToStaticMarkup(<TaiyiBoardSvg pan={{ palace16, palaces: palace16.slice(0, 16), kook: { text: '陽遁一局' } }} />);
		expect(palace16[0].items.length).toBeGreaterThan(3);
		expect(palace16[16].items.length).toBeGreaterThan(0);
		names.forEach((n)=>expect(`${n}:${html.includes(`>${n}<`)}`).toBe(`${n}:true`));
	});
});
