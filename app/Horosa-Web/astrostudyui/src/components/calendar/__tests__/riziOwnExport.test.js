// 日子馆导出自己这一页:刚点进来、榜还没排完就导出,也当场排完再写;不拿农历页的整月历顶替。
import React from 'react';
import ReactDOM from 'react-dom';
import { extractCalendarContent } from '../../../utils/aiExport/extractors';
import { saveModuleAISnapshot } from '../../../utils/moduleAiSnapshot';

const RiziMain = require('../RiziMain').default;

describe('日子馆的导出', ()=>{
	const had = window.matchMedia;
	beforeAll(()=>{ window.matchMedia = ()=>({ matches: false, addListener(){}, removeListener(){} }); });
	afterAll(()=>{ window.matchMedia = had; });
	test('榜还没排出来就来要正文:当场排完,写的是日子馆', ()=>{
		const box = document.createElement('div');
		ReactDOM.render(<RiziMain />, box);
		const detail = { module: 'calendar-rizi' };
		window.dispatchEvent(new CustomEvent('horosa:refresh-module-snapshot', { detail }));
		expect(detail.snapshotText).toContain('[日子馆·个性化择日]');
		expect(detail.snapshotText).toContain('[当事人八字]');
		ReactDOM.unmountComponentAtNode(box);
	});

	test('停在日子馆:只取自己这一页;农历页仍把看过的几页合成一份', async ()=>{
		saveModuleAISnapshot('calendar', '[当月月历]\n农历正文');
		saveModuleAISnapshot('calendar-rizi', '[日子馆·个性化择日]\n日子馆正文');
		const own = await extractCalendarContent({ key: 'calendar', page: 'rizi' });
		expect(own).toContain('日子馆正文');
		expect(own).not.toContain('农历正文');
		const all = await extractCalendarContent({ key: 'calendar' });
		expect(all).toContain('农历正文');
		expect(all).toContain('日子馆正文');
	});
});
