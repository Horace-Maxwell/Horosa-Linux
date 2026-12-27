// 巴比伦盘中间那圈的十二宫名:日文界面按日文的叫法(牡羊 / 牡牛 / 蟹 / 山羊 / 魚),与右栏同一套。
// 盘面上的字在日文档默认只换字形,要按词改写的得标成说明字 —— 十二宫名个个都要标。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BabylonHoroscope from '../BabylonHoroscope';
import BabylonMelothesia from '../BabylonMelothesia';
import { BABYLON_SIGNS } from '../../../divination/data/babylonianData';
import { BOARD_PROSE_ATTR } from '../../../utils/scriptModeScope';

global.React = React;   // 测试环境的 JSX 走 React.createElement

const read = (el)=>{ const d = document.createElement('div'); d.innerHTML = renderToStaticMarkup(el); return Array.from(d.querySelectorAll('svg text')); };

test.each([
	['个人星盘', ()=>new BabylonHoroscope({ bab: null }).renderWheel()],
	['人体分野', ()=>new BabylonMelothesia({}).renderColumn()],
])('%s:十二宫名标成可译的字', (_, board)=>{
	const texts = read(board());
	BABYLON_SIGNS.forEach((s)=>{
		const hit = texts.filter((t)=>t.textContent === s.cn);
		expect([s.cn, hit.length > 0, hit.every((t)=>t.hasAttribute(BOARD_PROSE_ATTR))]).toEqual([s.cn, true, true]);
	});
});
