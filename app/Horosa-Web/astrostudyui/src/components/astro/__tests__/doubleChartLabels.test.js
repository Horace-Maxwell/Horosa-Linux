// 双盘两圈的名牌:一列字收在自己这一圈里;挨着的两颗(2° 与 24°)按字宽隔开,里外两圈同一套规则。
import * as d3 from 'd3';
import * as AstroConst from '../../../constants/AstroConst';
import { drawingMethods } from '../chartCircle/drawing';
import { fitLabelRows, labelSpread, placementMethods } from '../chartCircle/placement';

const rows = [{ down: 40, half: 12 }, { down: 70, half: 10 }, { down: 94, half: 9 }, { down: 116, half: 6 }, { down: 132, half: 6 }];
const spans = (downs)=>downs.map((d, i)=>[d - rows[i].half, d + rows[i].half]);

test('放得下:一处不动;放不下:沿半径收进圈里,行与行不相碰', ()=>{
	expect(fitLabelRows(rows, 160)).toEqual(rows.map((r)=>r.down));
	expect(fitLabelRows(rows, 0)).toEqual(rows.map((r)=>r.down));
	const s = spans(fitLabelRows(rows, 100));
	expect(s[0][0]).toBeGreaterThanOrEqual(0);
	expect(s[s.length - 1][1]).toBeLessThanOrEqual(100);
	s.slice(1).forEach((x, i)=>expect(x[0]).toBeGreaterThanOrEqual(s[i][1]));
});

test('要隔的度数取最挤的那一行;半径越小隔得越开', ()=>{
	const a = [16, 26, 14, 10], b = [16, 14, 14, 10];
	const wide = labelSpread(a, b, [200, 170, 150, 130]);
	expect(wide).toBeCloseTo(2 * Math.asin(22 / 2 / 170) * 180 / Math.PI, 5);
	expect(labelSpread(a, b, [120, 95, 75, 55])).toBeGreaterThan(wide);
});

const place = (lons, spread, off = 7.5)=>{
	const objs = lons.map((lon, i)=>({ id: [AstroConst.SATURN, AstroConst.MC, AstroConst.MOONSUN][i], lon }));
	placementMethods.declusterPlanetPositions(objs, new Set(objs.map((o)=>o.id)), off, null, spread);
	return objs.map((o)=>o.poslon);
};
test('相邻两颗按各自字宽隔开,不够宽时才用通例的角度', ()=>{
	const [a, b] = place([270, 272], ()=>12);
	expect(b - a).toBeCloseTo(12, 6);
	const [c, d] = place([270, 272], ()=>3);
	expect(d - c).toBeCloseTo(7.5, 6);
	expect(place([270, 300], ()=>12)).toEqual([270, 300]);
});

test('一圈放不下时按比例收,不推过一整圈', ()=>{
	const lons = Array.from({ length: 40 }, (_, i)=>i);
	const objs = lons.map((lon)=>({ id: `P${lon}`, lon }));
	placementMethods.declusterPlanetPositions(objs, new Set(objs.map((o)=>o.id)), 7.5, null, ()=>14);
	const span = Math.max(...objs.map((o)=>o.poslon)) - Math.min(...objs.map((o)=>o.poslon));
	expect(span).toBeLessThan(360);
});

test('双盘角上的「内圈：某人」:圈名与人名各是一段,人名不随界面语言改写;单盘的名字照旧一整行', ()=>{
	const lines = (name)=>{
		const svg = d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
		drawingMethods.drawBirthInfo(svg, 0, { params: { name, lon: '120e00', lat: '30n00', birth: '1990-05-18 10:00:00', zone: '+08:00' }, chart: { isDiurnal: true } }, 'x');
		return svg.node().querySelector('text');
	};
	const t = lines('内圈：林知远');
	expect([...t.querySelectorAll('tspan')].map((n)=>n.textContent)).toEqual(['内圈：', '林知远']);
	expect(t.textContent).toBe('内圈：林知远');
	expect(t.querySelectorAll('tspan')[1].getAttribute('class')).toBeTruthy();
	expect(lines('林知远').querySelectorAll('tspan')).toHaveLength(0);
});
