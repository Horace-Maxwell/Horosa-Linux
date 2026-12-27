import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import RelativeTitle from '../RelativeTitle';
import AstroRelative from '../AstroRelative';

const ctxOf = (kind, a, b)=>AstroRelative.prototype.relativeContextFor.call({ state: { chartA: a && { record: { name: a } }, chartB: b && { record: { name: b } } }, clickDoChart: ()=>{} }, kind);

test('盘的叫法自成一段字(随界面语言换),人名单独一段、标明不换', ()=>{
	const html = renderToStaticMarkup(<RelativeTitle ctx={ctxOf('Composite', '王组合', '李四')} />);
	expect(html).toContain('<span>组合盘</span>');
	expect(html).toMatch(/<span class="[^"]+">王组合<\/span> × <span class="[^"]+">李四<\/span>/);
	expect(html.replace(/<[^>]+>/g, '')).toBe(ctxOf('Composite', '王组合', '李四').title);
});
test('没名字的一方写「星盘A / 星盘B」;两方都没有就只写盘名', ()=>{
	expect(renderToStaticMarkup(<RelativeTitle ctx={ctxOf('Marks', '', '李四')} />)).toContain('<span>星盘A</span>');
	expect(renderToStaticMarkup(<RelativeTitle ctx={ctxOf('TimeSpace', '', '')} />)).toBe('<span><span>时空中点盘</span></span>');
});
