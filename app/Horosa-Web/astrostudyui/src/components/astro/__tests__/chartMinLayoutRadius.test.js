import * as d3 from 'd3';
import { drawingMethods, CHART_MIN_LAYOUT_R, CHART_MIN_LAYOUT_R_CJK } from '../chartCircle/drawing';
import * as scriptMode from '../../../utils/scriptMode';

const fit = (radius, side, always)=>{
	const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	Object.defineProperty(node, 'clientWidth', { value: side });
	Object.defineProperty(node, 'clientHeight', { value: side });
	const r = drawingMethods.fitChartRoot(d3.select(node), side / 2, side / 2, radius, always);
	return { radius: r.radius, g: node.querySelector('g.horosa-chart-fit'), mark: node.getAttribute('data-horosa-fit-radius') };
};

describe('单盘最小版面半径', ()=>{
	let spy;
	afterEach(()=>{ if(spy){ spy.mockRestore(); spy = null; } });

	['hans', 'hant', 'ja'].forEach((lang)=>{
		it(`${lang}:盘位小时按下限画、整体缩回;正常窗口一层不包`, ()=>{
			spy = jest.spyOn(scriptMode, 'currentScriptMode').mockReturnValue(lang);
			const small = fit(156, 403);
			expect(small.radius).toBe(CHART_MIN_LAYOUT_R_CJK);
			expect(small.g.getAttribute('transform')).toContain(`scale(${156 / CHART_MIN_LAYOUT_R_CJK})`);
			expect(small.mark).toBe(`${CHART_MIN_LAYOUT_R_CJK},46`);
			const normal = fit(295, 680);
			expect(normal.radius).toBe(295);
			expect(normal.g).toBe(null);
		});
	});

	it('里外两圈的盘不分语言用同一个下限', ()=>{
		spy = jest.spyOn(scriptMode, 'currentScriptMode').mockReturnValue('hans');
		expect(fit(300, 690, true).radius).toBe(CHART_MIN_LAYOUT_R);
	});
});
