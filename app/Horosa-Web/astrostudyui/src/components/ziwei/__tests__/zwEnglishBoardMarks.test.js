// 紫微盘的英文写法:命宫有名、短名与旁边各宫一般大、来因 / 身宫是横写的短词、庙旺不压到旁边一列;中文档一字不变。
import * as d3 from 'd3';
import { UI_EN, SCRIPT_HANS, applyScriptMode, __resetScriptModeForTest, __setEnConverterForTest } from '../../../utils/scriptMode';
import { palaceCellName, palaceNameSize, drawPalaceMark, starLightShort, drawStarLightShort, drawLifeStage, enBadgeInset, enFitBadgeText } from '../zwEnFit';

const WORDS = { 命宫: 'Life', 财帛: 'Wealth', 来因: 'Origin', 身宫: 'Body Palace', 权: 'Quan', 禄: 'Lu', 旺: 'Prosperous', 庙: 'Temple', 衰: 'Shuai (Decline)' };
const svg = ()=>d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
beforeEach(()=>{ __resetScriptModeForTest(); __setEnConverterForTest((s)=>WORDS[s] || s); });
afterEach(()=>{ applyScriptMode(SCRIPT_HANS); __resetScriptModeForTest(); });
const mark = (word)=>{
	const s = svg(); const draw = jest.fn();
	const used = drawPalaceMark(s, word, { x: 100, y: 50, w: 16, h: 34, color: 'red' }, draw);
	return { used, draw, rect: s.select('rect').node(), text: s.select('text').node() };
};

describe('英文档', ()=>{
	beforeEach(()=>applyScriptMode(UI_EN));
	test('命宫写 Life;其余各宫仍去掉「宫」字交给显示层译', ()=>{
		expect(palaceCellName('命宫')).toBe('Life');
		expect(palaceCellName('财帛')).toBe('财帛');
		expect(palaceNameSize('Life', 46, 24)).toBeCloseTo(palaceNameSize('财帛', 46, 24), 6);
	});
	test('来因 / 身宫:一个横写的短词,框装得下字,右缘与底边不动', ()=>{
		[['来因', 'Origin'], ['身宫', 'Body']].forEach(([word, shown])=>{
			const { used, draw, rect, text } = mark(word);
			expect(draw).not.toHaveBeenCalled();
			expect(text.textContent).toBe(shown);
			const w = Number(rect.getAttribute('width'));
			expect(w).toBeGreaterThan(shown.length * parseFloat(text.getAttribute('font-size')) * 0.55);
			expect(Number(rect.getAttribute('x')) + w).toBe(116);
			expect(Number(rect.getAttribute('y')) + Number(rect.getAttribute('height'))).toBeCloseTo(84, 6);
			expect(used).toBe(w);
		});
	});
	test('四化徽:框占满一列,四个字母的收字重与字距;两个字母的不动', ()=>{
		expect(enBadgeInset(3)).toBeLessThan(1);
		const badge = (word)=>{ const s = svg(); s.append('text').attr('font-size', '24px').text(word); enFitBadgeText(s, word, 28, 24); return s.select('text'); };
		expect(parseFloat(badge('权').attr('font-size'))).toBeLessThanOrEqual(28 * 0.9 / 4 / 0.55);
		expect(badge('权').attr('letter-spacing')).toBe('-0.03em');
		expect(badge('禄').attr('letter-spacing')).toBeNull();
	});
	test('庙旺写短的,一列放得下,整词在悬停里;长生不带括号里的释义', ()=>{
		expect(starLightShort('旺')).toBe('Wang');
		const s = svg(); drawStarLightShort(s, '旺', { x: 0, y: 0, w: 30, h: 14, color: 'red' });
		expect(s.select('text').node().firstChild.nodeValue).toBe('Wang');
		expect(s.select('title').text()).toBe('Wang (Prosperous)');
		expect(4 * 0.6 * parseFloat(s.select('text').attr('font-size'))).toBeLessThanOrEqual(30);
		const t = svg(); expect(drawLifeStage(t, '衰', { right: 100, bottom: 50, color: 'red' })).toBeGreaterThan(0);
		expect(t.select('text').node().firstChild.nodeValue).toBe('Shuai');
		expect(t.select('title').text()).toBe('Shuai (Decline)');
	});
});

describe('中文档', ()=>{
	test('名字、字号、徽框、竖排的两字与原来一样', ()=>{
		applyScriptMode(SCRIPT_HANS);
		expect(palaceCellName('命宫')).toBe('命');
		expect(palaceNameSize('命', 46, 24)).toBe(24);
		expect(enBadgeInset(3)).toBe(3);
		expect(starLightShort('旺')).toBeNull();
		expect(drawLifeStage(svg(), '衰', { right: 1, bottom: 1, color: 'red' })).toBe(0);
		const { used, draw, rect } = mark('来因');
		expect(draw).toHaveBeenCalledWith(['来', '因']);
		expect(rect).toBeNull();
		expect(used).toBe(16);
	});
});
