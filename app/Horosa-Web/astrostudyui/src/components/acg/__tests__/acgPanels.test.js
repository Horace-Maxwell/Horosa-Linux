// 占星地图的三个面板:颜色与图上同一份、小字够清楚;含义速查一个字不少;落点里的数据与图符都在。
import React from 'react';
import ReactDOM from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react-dom/test-utils';
import chart from '../../../utils/__tests__/fixtures/acgLondon1990.json';
import { ANGLE_WIDTH, bodyName, buildAcgLines } from '../../../utils/acgLineModel';
import { TREASURE_PLANET_WEIGHT } from '../../../utils/acgTreasureScore';
import { AcgNotes, acgColors, acgTheme } from '../AcgD3Map';
import { PANEL_TONES, acgInk, contrastOf, lineLook } from '../acgInk';
import { EXTRA_DASH, SignDegree, glyphOf } from '../acgMarks';
import AcgPointPanel from '../AcgPointPanel';
import AcgReferencePanel from '../AcgReferencePanel';
import AstroLinesSelector from '../AstroLinesSelector';
import { getAllLines } from '../AcgHelper';
import * as Interp from '../interpretations.zh';

global.React = React;
window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
let host;
const draw = (el)=>act(()=>{ ReactDOM.render(el, host); });
const body = ()=>document.body;
const rgb = (hex)=>`rgb(${[1, 3, 5].map((i)=>parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); document.documentElement.setAttribute('data-horosa-appearance', 'dark'); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.documentElement.removeAttribute('data-horosa-appearance'); });

describe('颜色', ()=>{
	it('图符与线样就是图上的线色;小字同一色相,各套底色上对比都 ≥ 4.5', ()=>{
		[true, false].forEach((dark)=>{
			const ink = acgInk(dark);
			expect(ink.line).toBe(acgColors(dark));
			expect(Object.keys(ink.text)).toHaveLength(20);
			Object.keys(ink.text).forEach((b)=>PANEL_TONES[dark ? 'dark' : 'light'].forEach((g)=>{
				expect([b, contrastOf(ink.text[b], g) >= 4.5]).toEqual([b, true]);
				expect([b, contrastOf(ink.line[b], g) >= 3]).toEqual([b, true]);
			}));
		});
	});
	it('线样与图上的线同粗细、同虚实', ()=>{
		const items = buildAcgLines({ value: chart, lines: null, showPoints: true, showCuspLines: true }, acgTheme('dark', 'classic'), true);
		['mc', 'ic', 'asc', 'desc'].forEach((a)=>{
			const line = items.find((x)=>x.id === `Sun:${a}`);
			expect(lineLook(a, false)).toEqual({ width: line.width, dash: line.dash });
			expect([ANGLE_WIDTH[a], !!lineLook(a, true).dash]).toEqual([line.width, a === 'ic' || a === 'desc']);
		});
		const dashes = { vertex: 'vertex:', antivertex: 'antivertex:', eastpoint: 'ep:', cusp: 'cusp:', antiscia: 'antiscion:' };
		Object.keys(dashes).forEach((k)=>{ const hit = items.find((x)=>x.id.indexOf(dashes[k]) === 0); if(hit){ expect([k, EXTRA_DASH[k]]).toEqual([k, hit.dash]); } });
	});
});

describe('含义速查', ()=>{
	const open = (o = {})=>draw(<AcgReferencePanel open activeLines={getAllLines()} planets={chart.planets} onClose={()=>{}} {...o} />);
	it('每一条释义、每一处星下点都在,一个字不少', ()=>{
		open();
		const text = body().textContent;
		const walk = (t)=>(typeof t === 'string' ? [t] : Object.values(t).reduce((all, x)=>all.concat(walk(x)), []));
		['PLANET_ANGLE', 'LS_DIRECTION', 'PARAN_STAGE', 'STAR_MEANING', 'ANGLE_EXTRA', 'SENSITIVE_MEANING', 'SPECIAL_MEANING', 'ZONE_MEANING'].forEach((k)=>walk(Interp[k]).forEach((t)=>expect(text).toContain(t)));
		Object.keys(chart.planets).forEach((b)=>{ expect(text).toContain(bodyName(b)); expect(text).toContain(`头顶 ${Math.abs(chart.planets[b].zenith.lat).toFixed(1)}°`); });
		Object.keys(Interp.STAR_MEANING).forEach((s)=>expect(text).toContain(s));
	});
	it('释义里不再有半角标点', ()=>{
		open();
		expect(Array.from(body().querySelectorAll('.acg-ref p')).map((p)=>p.textContent).filter((t)=>/[\u4e00-\u9fff][,;:]/.test(t))).toEqual([]);
	});
	it('按星分组:大图符用线色、名字用同色;每条角线有角的图符与线样;顶上一排图符对得上', ()=>{
		open();
		const colors = acgColors(true), groups = Array.from(body().querySelectorAll('.acg-ref-body'));
		expect(groups.map((g)=>g.getAttribute('data-body'))).toEqual(Object.keys(Interp.PLANET_ANGLE));
		groups.forEach((g)=>{
			const b = g.getAttribute('data-body');
			expect(g.querySelector('h4 .acg-glyph').textContent).toBe(glyphOf(b));
			expect(g.querySelector('h4 .acg-glyph').style.color).toBe(rgb(colors[b].toLowerCase()));
			expect(g.querySelectorAll('.acg-ref-line .acg-glyph')).toHaveLength(4);
			expect(Array.from(g.querySelectorAll('.acg-ref-line line')).map((l)=>l.getAttribute('stroke'))).toEqual(Array(4).fill(colors[b]));
		});
		expect(Array.from(body().querySelectorAll('.acg-ref-index button')).map((x)=>x.getAttribute('aria-label'))).toEqual(groups.map((g)=>bodyName(g.getAttribute('data-body'))));
	});
	it('当前盘已激活线:只勾了一部分时能只看它们,没勾的标出来;全勾着只报个数', ()=>{
		open({ activeLines: ['Sun:MC', 'Moon:Asc', 'Moon:IC'] });
		const chip = body().querySelector('button.acg-ref-only');
		expect(chip.textContent).toBe('当前盘已激活线 3 / 80');
		expect(body().querySelectorAll('.acg-ref-line')).toHaveLength(80);
		expect(body().querySelectorAll('.acg-ref-line i')).toHaveLength(77);
		act(()=>{ chip.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(body().querySelectorAll('.acg-ref-line')).toHaveLength(3);
		expect(body().querySelectorAll('.acg-ref-index button')).toHaveLength(2);
		open({ activeLines: Object.keys(Interp.PLANET_ANGLE).reduce((all, b)=>all.concat(['MC', 'IC', 'Asc', 'Desc'].map((a)=>`${b}:${a}`)), []) });
		expect(body().querySelector('button.acg-ref-only')).toBeNull();
		expect(body().querySelector('.acg-ref-only').textContent).toBe('当前盘已激活线 80 / 80');
	});
	it('本地空间的指针指着这颗星的方位', ()=>{
		open();
		const at = chart.planets.Sun.lines.lsAz.az, row = body().querySelectorAll('.acg-ref-section')[2].querySelector('.acg-ref-row');
		expect(row.querySelector('svg > g').getAttribute('transform')).toBe(`rotate(${at})`);
	});
});

describe('落点分析', ()=>{
	const report = { orb: 2, hsys: 'W', hits: [{ planet: 'Dark Moon', angle: 'IC', orb: 0.42 }, { planet: 'Sun', angle: 'MC', orb: 1.1 }], relocAngles: { Asc: 12.3, MC: 280.1, Desc: 192.3, IC: 100.1 }, sidAngles: { Asc: 348.2 }, ayanVal: 24.1, sensitive: { vertex: 33.3, polarasc: 200, antiscia_mc: 5 }, cusps: Array.from({ length: 12 }, (_, i)=>i * 30 + 1), sidCusps: Array.from({ length: 12 }, (_, i)=>i * 30) };
	const show = (o = {})=>draw(<AcgPointPanel open report={report} place={{ lat: 35, lon: 135, name: '京都' }} near={[{ body: 'Sun', angle: 'mc', km: 120 }]} lines={null} picked={null} onPick={()=>{}} onClose={()=>{}} {...o} />);
	it('原有的每一项都在:容许度、偏差、释义、迁移四轴与恒星读数、岁差、敏感点、十二宫尖', ()=>{
		show();
		const t = body().textContent;
		['京都', '35.00°N 135.00°E', '离这里最近的线', '容许度 2°', '莉莉丝 天底线', '偏差 0.42°', Interp.PLANET_ANGLE['Dark Moon'].IC, '太阳 中天线', '迁移四轴（此地起盘）', '恒星岁差 24.1°', '宿命点 Vertex', Interp.SENSITIVE_MEANING.vertex, Interp.SENSITIVE_MEANING.polarasc, 'MC 映点', '重置盘十二宫尖（整宫）', '12宫'].forEach((x)=>expect(t).toContain(x));
		expect(body().querySelectorAll('.acg-cusps > div')).toHaveLength(12);
		expect(body().querySelectorAll('.acg-sid')).toHaveLength(13);
		expect(body().querySelector('.acg-cusps').className).toContain('is-sid');      // 带恒星读数:一宫一行,不挤在半栏里
		show({ report: { ...report, sidCusps: [], sidAngles: {} } });
		expect(body().querySelector('.acg-cusps').className).not.toContain('is-sid');
	});
	it('一条线三样记号各占一格:星的图符、线样、角的图符,都是这颗星的线色', ()=>{
		show();
		const tag = body().querySelector('.acg-hit .acg-line-tag'), c = acgColors(true)['Dark Moon'];
		expect(Array.from(tag.querySelectorAll('.acg-glyph')).map((g)=>g.textContent)).toEqual([glyphOf('Dark Moon'), glyphOf('IC')]);
		expect(tag.querySelector('line').getAttribute('stroke')).toBe(c);
		expect(tag.querySelector('line').getAttribute('stroke-dasharray')).toBeNull();
		show({ onGlobe: true });
		expect(body().querySelector('.acg-hit .acg-line-tag line').getAttribute('stroke-dasharray')).toBe('6,5');
	});
	it('星座带图符与元素色;点最近的线 = 选中那颗星', ()=>{
		const pick = jest.fn();
		show({ onPick: pick, picked: 'Sun' });
		const sign = body().querySelector('.acg-axis .acg-sign');
		expect(sign.textContent).toBe(`${glyphOf('Aries')}白羊 12.3°`);
		expect(renderToStaticMarkup(<SignDegree lon={12.3} />).split('var(--horosa-element-fire)')).toHaveLength(3);      // 图符与名字各一处
		const row = body().querySelector('.acg-near button[aria-pressed]');
		expect(row.getAttribute('aria-pressed')).toBe('true');
		act(()=>{ row.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(pick).toHaveBeenCalledWith('Sun');
	});
	it('没勾的线不列,话说清楚;没取到、还没点也各有一句', ()=>{
		show({ lines: new Set() }); expect(body().textContent).toContain('容许度以内没有勾选的行星线经过这里。');
		show({ report: { ...report, hits: [] } }); expect(body().textContent).toContain('容许度以内没有行星线经过这里。');
		show({ report: null, failed: true }); expect(body().textContent).toContain('没有取到这里的落点，请再点一次');
	});
});

it('选线表:每一格都有「合相 + 角」的图符,颜色是这颗星的线色', ()=>{
	draw(<AstroLinesSelector value={['Sun:MC']} onChange={()=>{}} />);
	const cells = Array.from(host.querySelectorAll('.xq-check-item'));
	expect(cells).toHaveLength(80);
	expect(Array.from(cells[0].querySelectorAll('.acg-glyph')).map((g)=>g.textContent)).toEqual([glyphOf('Asp0'), glyphOf('Asc')]);
	expect(cells[0].querySelector('.acg-glyph').style.color).toBe(rgb(acgColors(true).Sun.toLowerCase()));
	expect(cells.filter((c)=>c.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
});

it('寻宝图图例:十颗星与四条角线的权重都写着,与评分用的是同一张表', ()=>{
	draw(<AcgNotes value={chart} showTreasure themeName="dark" />);
	const box = host.querySelector('.acg-weights'), text = box.textContent;
	Object.keys(TREASURE_PLANET_WEIGHT).forEach((b)=>expect(text).toContain(glyphOf(b)));
	['+2', '+1', '+0.5', '−0.5', '−1', '−1.5', '−2', '×1', '×0.75'].forEach((w)=>expect(text).toContain(w));
});
