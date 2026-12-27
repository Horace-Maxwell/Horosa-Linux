// 英文界面的盘面小表:按词折行、一张表一个字号;同组的字收成同一个字号
import { estTextWidth, layoutKeyValueRows, wrapBoardWords } from '../enBoardText';
import { fitSvgTextWidth, flushSvgTextFits } from '../../../utils/svgDesignBox';

describe('按词折行', ()=>{
	test('放得下一行就一行,放不下按词断,词本身放不下返回 null', ()=>{
		const w = estTextWidth('Traveling', 11) + 1;
		expect(wrapBoardWords('Traveling Horse', 11, w * 3, 2)).toEqual(['Traveling Horse']);
		expect(wrapBoardWords('Traveling Horse', 11, w, 2)).toEqual(['Traveling', 'Horse']);
		expect(wrapBoardWords('Traveling Horse', 11, 10, 2)).toBeNull();
		expect(wrapBoardWords('A B C', 11, estTextWidth('A', 11) + 1, 2)).toBeNull();   // 折出三行:超过两行
	});
	test('汉字算一个字宽', ()=>{ expect(estTextWidth('甲子', 10)).toBe(20); });
});

describe('名 / 值两列', ()=>{
	const rows = [{ k: 'Traveling Horse', v: 'Si' }, { k: 'Day Virtue', v: 'Si' }, { k: 'Lu Xun', v: 'Zi' }];
	test('一张表一个字号,各行互不相压,都在给定高度里', ()=>{
		const p = layoutKeyValueRows(rows, { width: 78, height: 140, max: 11 });
		expect(p.size).toBeGreaterThanOrEqual(8);
		expect(p.rows.map((r)=>r.lines.join(' '))).toEqual(rows.map((r)=>r.k));
		p.rows.forEach((r, i)=>{
			const next = p.rows[i + 1];
			if(next){ expect(next.y).toBeGreaterThan(r.y + r.lines.length * p.lineH); }
			r.lines.forEach((line)=>expect(estTextWidth(line, p.size) + estTextWidth(r.v, p.size)).toBeLessThanOrEqual(78));
		});
		const last = p.rows[p.rows.length - 1];
		expect(last.y + last.lines.length * p.lineH).toBeLessThanOrEqual(140);
	});
	test('条目多得放不下:返回 null,由调用处一行一条画', ()=>{
		expect(layoutKeyValueRows(new Array(30).fill(rows[0]), { width: 78, height: 140 })).toBeNull();
	});
});

test('同组的字收成同一个字号(取最小者);没写组的各收各的', ()=>{
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	document.body.appendChild(svg);
	const add = (text, group)=>{
		const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
		t.setAttribute('font-size', '10'); t.textContent = text;
		t.getComputedTextLength = ()=>text.length * Number(t.getAttribute('font-size')) * 0.6;
		svg.appendChild(t);
		fitSvgTextWidth(t, 48, 4, group);
		return t;
	};
	const [short, long, alone] = [add('Life', 'g'), add('Property12', 'g'), add('Life', '')];
	flushSvgTextFits();
	expect(Number(long.getAttribute('font-size'))).toBeCloseTo(8, 1);
	expect(short.getAttribute('font-size')).toBe(long.getAttribute('font-size'));
	expect(alone.getAttribute('font-size')).toBe('10');
	// 只有一条的字变了、重新登记:同组仍一起比
	short.textContent = 'Career';
	fitSvgTextWidth(short, 48, 4, 'g');
	flushSvgTextFits();
	expect(short.getAttribute('font-size')).toBe(long.getAttribute('font-size'));
	svg.remove();
});
