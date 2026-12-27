// 引擎直出 / 古法沿用的繁体字:只在简体界面折成简体;繁体 / 英文 / 日文界面拿到的是原字。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { hansShown } from '../hansDisplay';
import { toDashDate, toSlashDate } from '../dateStrSafe';
import HansText from '../../components/common/HansText';
import { currentScriptMode } from '../scriptMode';

global.React = React;
jest.mock('../scriptMode', ()=>({ ...jest.requireActual('../scriptMode'), currentScriptMode: jest.fn(()=>'hans') }));

describe('hansShown', ()=>{
	afterEach(()=>{ currentScriptMode.mockReturnValue('hans'); });
	it('简体界面折成简体,不认得的字原样', ()=>{
		expect(hansShown('陽遁十一局')).toBe('阳遁十一局');
		expect(hansShown('會')).toBe('会');
		expect(hansShown('乾為天 2026')).toBe('乾为天 2026');   // 「乾」不折成「干」
	});
	it('其余三种界面交出原字', ()=>{
		['hant', 'en', 'ja'].forEach((m)=>{ currentScriptMode.mockReturnValue(m); expect(hansShown('衝')).toBe('衝'); });
	});
	it('不是文字的原样交回(元素 / 空值 / 数)', ()=>{
		const el = <b>會</b>;
		expect(hansShown(el)).toBe(el);
		expect(hansShown(null)).toBe(null);
		expect(hansShown(0)).toBe(0);
	});
	it('页面件照同一口径', ()=>{
		expect(renderToStaticMarkup(<i><HansText>大過</HansText></i>)).toBe('<i>大过</i>');
		expect(renderToStaticMarkup(<i><HansText><b>會</b></HansText></i>)).toBe('<i><b>會</b></i>');
	});
});

describe('toDashDate', ()=>{
	it('只换数字之间的斜杠,公元前负号与时刻段不动', ()=>{
		expect(toDashDate('2026/12/22')).toBe('2026-12-22');
		expect(toDashDate('-0300/03/10 08:00:00')).toBe('-0300-03-10 08:00:00');
		expect(toDashDate(toSlashDate('2026-12-22'))).toBe('2026-12-22');
		expect(toDashDate(undefined)).toBe('');
	});
});
