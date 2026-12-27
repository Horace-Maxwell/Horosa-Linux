// 盘面登记:哪个字是哪颗星、哪个圈是黄道圈。动画按它找落点,登记错一颗就飞错一颗。
import path from 'path';
import { readSource } from './helpers/sourceSet';
import { markChartBody, markChartRing, readChartAnchors } from '../chartBodyMarks';

const box = (el, l, t, w, h)=>{ el.getBoundingClientRect = ()=>({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }); return el; };
const NS = 'http://www.w3.org/2000/svg';

describe('盘面登记', ()=>{
	afterEach(()=>{ document.body.innerHTML = ''; });

	it('同页几张盘:取认得星最多的那张;看不见的不算', ()=>{
		const make = (n, shown)=>{
			const svg = box(document.createElementNS(NS, 'svg'), 0, 0, shown ? 500 : 0, shown ? 500 : 0);
			for(let i = 0; i < n; i += 1){ const t = box(document.createElementNS(NS, 'text'), 10 * i, 20, 10, 10); svg.appendChild(t); markChartBody(t, `P${i}`); }
			document.body.appendChild(svg); return svg;
		};
		make(2, true); const big = make(4, true); make(9, false);
		const found = readChartAnchors(document);
		expect(found.svg).toBe(big); expect(found.count).toBe(4);
		expect(found.bodies.P3).toMatchObject({ x: 35, y: 25 });
	});

	it('印度盘是一格格排的字,也认得;没登记过的盘 → 没有', ()=>{
		const board = box(document.createElement('div'), 0, 0, 400, 400), s = box(document.createElement('span'), 40, 60, 20, 16);
		board.className = 'xq-india-board'; s.textContent = 'Su'; board.appendChild(s); document.body.appendChild(board);
		expect(readChartAnchors(document)).toBe(null);
		markChartBody(s, 'Sun');
		expect(readChartAnchors(document).bodies.Sun).toMatchObject({ x: 50, y: 68 });
		expect(readChartAnchors(document).ring).toBe(null);
	});

	it('空节点、空标识不登记(React 卸载时 ref 会给 null)', ()=>{
		expect(()=>{ markChartBody(null, 'Sun'); markChartRing(null); markChartBody(document.createElement('i'), ''); }).not.toThrow();
	});

	it('能化成的每一种盘都接了登记', ()=>{
		const read = (p)=>readSource(path.resolve(__dirname, '../../components', p));
		['astro/chartCircle/placement.js', 'guolao/GuoLaoMoiraWheel.js', 'astro/IndiaNorthChart.js', 'astro/IndiaSouthChart.js', 'astro/IndiaEastChart.js'].forEach((f)=>expect(read(f)).toMatch(/markChartBody\(/));
		['astro/chartCircle/bands.js', 'guolao/GuoLaoMoiraWheel.js'].forEach((f)=>expect(read(f)).toMatch(/markChartRing/));
	});
});
