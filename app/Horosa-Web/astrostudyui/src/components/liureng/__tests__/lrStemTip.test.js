// 六壬盘上的天干悬停说明:与奇门盘同一份内容、同一译文分区;空位不出;方盘 / 圆盘 / 四课 / 三传 / 三式合一都接上。
import React from 'react';
import * as d3 from 'd3';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildQimenXiangTipObj, formatQimenDocLineToHtml, qimenDocI18nScope } from '../../dunjia/QimenXiangDoc';
import { renderMeaningContent } from '../../astro/AstroMeaningPopover';
import { buildStemMeaningTip } from '../../sanshi/main/meaningTips';
import { genHtml, positionFloatingTooltip } from '../../../utils/helper';
import { chartTipHtml, hasChartTip } from '../../../utils/chartTipRegistry';
import { buildLiuRengStemTipObj, pillarStemSpans } from '../LRStemDoc';
import { GanList, ZiList } from '../LRConst';
import KeChart from '../KeChart';
import ChuangChart from '../ChuangChart';
import RengChart from '../../lrzhan/RengChart';

global.React = React;   // 被测组件按构建期自动注入 React 写 JSX

// 奇门那一份里每行正文(带重点色与加粗)
const qimenLines = (gan)=>buildQimenXiangTipObj('stem', gan).blocks.filter((b)=>b.type === 'text').map((b)=>formatQimenDocLineToHtml(b.text));

describe('天干说明与奇门同一份', ()=>{
	it('十个天干都取得到,标题与每一行(连同重点色 / 加粗)都是奇门那份', ()=>{
		GanList.forEach((gan)=>{
			const tip = buildLiuRengStemTipObj(gan);
			expect([gan, tip && tip.title]).toEqual([gan, gan]);
			const lines = qimenLines(gan);
			expect(lines.length).toBeGreaterThan(3);
			const html = genHtml(tip, true, true);
			let from = 0;
			lines.forEach((line)=>{
				const at = html.indexOf(`>${line}</div>`, from);
				expect([gan, line, at >= from]).toEqual([gan, line, true]);
				from = at;
			});
			expect(html).toContain(`data-horosa-i18n="${qimenDocI18nScope('dunjia')}"`);
			expect(html).not.toContain('&lt;');
			expect(html).not.toContain('**');
		});
	});

	it('空位、地支、空串不出', ()=>{
		['◎', '空', '', null, undefined, '—', '甲子', ...ZiList].forEach((v)=>expect([v, buildLiuRengStemTipObj(v)]).toEqual([v, null]));
		['◎', '', '—', '未'].forEach((v)=>expect([v, buildStemMeaningTip(v)]).toEqual([v, null]));
	});

	it('三式合一的气泡:同样的行,重点色不丢', ()=>{
		GanList.forEach((gan)=>{
			const html = renderToStaticMarkup(renderMeaningContent(buildStemMeaningTip(gan)));
			qimenLines(gan).forEach((line)=>expect(html).toContain(`>${line}</div>`));
		});
	});
});

describe('盘上各处都挂到了天干上', ()=>{
	let owner = null;
	let tipDiv = null;
	beforeEach(()=>{
		document.body.innerHTML = '<div id="lr-tip"></div><svg id="lr-svg"></svg>';
		owner = d3.select('#lr-svg');
		tipDiv = d3.select('#lr-tip');
	});
	const titles = ()=>[...document.querySelectorAll('#lr-svg *')].filter(hasChartTip)
		.map((n)=>(chartTipHtml(n).match(/font-weight:700;color:[^>]*>([^<]*)</) || [])[1]);
	const box = { x: 0, y: 0, width: 200, height: 200 };

	it('圆盘旁的四课:只有一课下位的日干出天干说明;三传:遁干出、旬空的「空」不出', ()=>{
		const ke = Object.assign(Object.create(KeChart.prototype), { ...box, svg: owner, divTooltip: tipDiv, color: '#000', bgColor: '#fff',
			ke: [['天后', '戌', '辛'], ['天后', '未', '戌'], ['太常', '丑', '未'], ['太常', '子', '丑']] });
		ke.drawKes();
		expect(titles().filter((t)=>GanList.indexOf(t) >= 0)).toEqual(['辛']);
		owner.html('');
		const chuang = Object.assign(Object.create(ChuangChart.prototype), { ...box, svg: owner, divTooltip: tipDiv, color: '#000', bgColor: '#fff', upZi: ZiList, downZi: ZiList });
		chuang.drawCuang({ x: 0, y: 0, w: 60, h: 200 }, '初传', ['天后', '父母', '乙丑']);
		chuang.drawCuang({ x: 60, y: 0, w: 60, h: 200 }, '末传', ['太常', '父母', '空戌']);
		expect(titles().filter((t)=>GanList.indexOf(t) >= 0)).toEqual(['乙']);
	});

	it('方盘:遁干圈、一课日干、三传遁干各挂各的;◎ 不挂', ()=>{
		const seen = [];
		const chart = new RengChart({ id: 'lr-svg', tooltipId: 'lr-tip', nongli: { dayGanZi: '辛未' } });
		chart.ke = [['天后', '戌', '辛'], ['天后', '未', '戌'], ['太常', '丑', '未'], ['太常', '子', '丑']];
		const plate = { downZi: ZiList, upZi: ZiList, houseTianJiang: ZiList.map(()=>'天后') };
		chart.rengs[0] = { ...plate, bindHouseTooltip: ()=>{}, bindShenTooltip: ()=>{}, bindStemTooltip: (t, gan)=>{ if(buildLiuRengStemTipObj(gan)){ seen.push(gan); } } };
		chart.drawSimpleTextPan(owner, { x: 0, y: 0, w: 400, h: 400 }, plate, null);
		expect(seen.slice().sort()).toEqual(GanList.slice().sort());
		seen.length = 0;
		chart.drawSimpleKeChuan(owner, { x: 0, y: 0, w: 400, h: 400 }, { cuangs: { cuang: ['辛未', '乙丑', '空戌'], liuQin: [], tianJiang: [] } }, null);
		expect(seen).toEqual(['辛', '辛', '乙']);
	});
});

describe('盘头八字里认出四个天干的位置', ()=>{
	const words = (s)=>pillarStemSpans(s).map(([at, len])=>s.substr(at, len));
	it('汉字界面与英文界面都是四处', ()=>{
		expect(words('真太阳时：2026-12-23 01:29:37；八字：丙午年 庚子月 辛未日 己丑时')).toEqual(['丙', '庚', '辛', '己']);
		expect(words('True Solar Time: 2026-12-23 01:36:23; BaZi: Bing Wu Year Wu Wu Month Xin Wei Day Ji Chou Hour')).toEqual(['Bing', 'Wu', 'Xin', 'Ji']);
		expect(words('公历：2026-12-23；八字：—年 —月 —日 —时')).toEqual([]);
	});
});

describe('说明卡不压在悬停的字上', ()=>{
	const place = (winH, anchor, card)=>{
		const at = {};
		const node = { getBoundingClientRect: ()=>card };
		const sel = { node: ()=>node, style(k, v){ at[k] = parseFloat(v); return sel; } };
		const old = window.innerHeight;
		window.innerHeight = winH;
		try{ positionFloatingTooltip(sel, null, { anchorRect: anchor, offsetX: 12, offsetY: 10, viewportPadding: 14 }); }finally{ window.innerHeight = old; }
		return at;
	};
	const rect = (left, top, width, height)=>({ left, top, width, height, right: left + width, bottom: top + height });
	it('下面放得下放下面,放不下放上面;上下都放不下就放到旁边,整张都在屏幕里', ()=>{
		const card = { width: 220, height: 225 };
		const anchor = rect(500, 200, 30, 40);
		expect(place(700, anchor, card)).toEqual({ left: 405, top: 250 });
		expect(place(620, rect(500, 400, 30, 40), card)).toEqual({ left: 405, top: 165 });
		const side = place(420, anchor, card);
		expect(side.left).toBe(542);
		expect(side.top).toBeGreaterThanOrEqual(14);
		expect(side.top + card.height).toBeLessThanOrEqual(420 - 14);
		expect(place(420, rect(900, 200, 30, 40), card).left).toBe(900 - 12 - 220);   // 右边不够宽放左边
	});
});
