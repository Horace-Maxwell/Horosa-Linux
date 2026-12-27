import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import XQSnapshotText from '../XQSnapshotText';

describe('XQSnapshotText', ()=>{
	const TEXT = '[起盘信息]\n时区：+08:00\n\n| 宫位 | 星曜 |\n| --- | --- |';
	const html = renderToStaticMarkup(<XQSnapshotText className="x" text={TEXT} />);

	it('不用 <pre>(显示层不给 <pre> 换语言),照样保留换行', ()=>{
		expect(html).not.toContain('<pre');
		expect(html).toContain('white-space:pre-wrap');
	});

	it('一行一块,表格行一格一段', ()=>{
		expect(html).toContain('<div>时区：+08:00</div>');
		expect(html).toContain('<div><br/></div>');
		expect(html).toContain('<span> 宫位 </span>');
	});

	it('没有文字时不报错', ()=>expect(renderToStaticMarkup(<XQSnapshotText />)).toContain('<div'));
});
