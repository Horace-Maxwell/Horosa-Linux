// 英文档下星盘释义浮窗:渲染前整行换成英文(整行有对照才换),中文档原样
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// 被测文件按构建期自动注入 React 写 JSX;测试里补全局
global.React = React;

const mockState = { mode: 'en' };
jest.mock('../../../utils/scriptMode', ()=>({
	UI_EN: 'en',
	UI_JA: 'ja',
	currentScriptMode: ()=>mockState.mode,
	toDisplayScript: (line, scope)=>(mockState.mode === 'ja' ? require('../../../utils/scriptConvert/jaConverter').toJa(line, scope) : require('../../../utils/scriptConvert/enConverter').toEn(line, scope)),
}));

// eslint-disable-next-line import/first
import { renderMeaningContent } from '../AstroMeaningPopover';

const TIP = { title: '太阳——"只有我，没有对立"：', tips: ['#### 性质', '**阴阳**：阳性；**昼夜**：昼星；**性质**：暖燥', '=='] };

describe('星盘释义浮窗英文档', ()=>{
	it('英文档整行换:标题、小标题、粗体行都出英文', ()=>{
		mockState.mode = 'en';
		const html = renderMeaningContent(TIP) && renderToStaticMarkup(renderMeaningContent(TIP));
		expect(html).toContain('Nature');
		expect(html).toContain('<strong>Gender</strong>');
		expect(html).toContain('Sun');
		expect(html).not.toMatch(/[一-鿿]/);
	});

	it('中文档原样', ()=>{
		mockState.mode = 'hans';
		const html = renderToStaticMarkup(renderMeaningContent(TIP));
		expect(html).toContain('<strong>阴阳</strong>');
		expect(html).toContain('性质');
	});

	it('行首粗体小题的整句照词表换:天将的「其吉 / 其戾」、十二神的「类象」不留中文,小题仍是粗体', ()=>{
		mockState.mode = 'en';
		const html = renderToStaticMarkup(renderMeaningContent({ title: '', tips: ['**其戾：**主孝服、哭泣、疾病、怪异、凶恶、杀伐、灾害不明、血光之忧。',
			'**类象：**父母，大豆，宅舍，彩妇，奸邪，阴贼，盗贼，死亡，鬼神，祈祷，浴盆，王侯，土工。'] }));
		expect(html).toContain('<strong>Adverse:</strong>');
		expect(html).toContain('<strong>Correspondences:</strong>');
		expect(html).toContain('Parents, soybeans');
		expect(html).not.toMatch(/[一-鿿]/);
	});

	it('日文:「支——象」一行后半句用词表的整句', ()=>{
		mockState.mode = 'ja';
		const html = renderToStaticMarkup(renderMeaningContent({ title: '', tips: ['辰——露牙，沿山、夜行、害财、奸私。', '**其戾：**主孝服、哭泣、疾病、怪异、凶恶、杀伐、灾害不明、血光之忧。'] }));
		expect(html).toContain('辰——露牙。山沿い、夜行、財を害し、姦私がある。<');
		expect(html).toMatch(/<strong>凶の場合：<\/strong>(<span>)?喪服/);
		expect(html).not.toContain('支配星');
	});
});
