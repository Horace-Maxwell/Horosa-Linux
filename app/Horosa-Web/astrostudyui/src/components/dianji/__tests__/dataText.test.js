// 书库资料里的说明文字:中文界面按全角标点排(只动挨着汉字的半角标点,网址、数字、西文照旧);译成外文的界面照原串交给译文表
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import DataText, { tidyEdition } from '../DataText';
import { AuthorName } from '../BookByline';
import DianJiScan from '../reader/DianJiScan';

test('组件:中文界面画全角', ()=>{
	expect(renderToStaticMarkup(<p><DataText text="照原样保留,只重排了分段" /></p>)).toBe('<p>照原样保留，只重排了分段</p>');
});

test('作者栏:人名照原书写法;「佚名、不著撰者、题署不一」是界面文字,跟着界面语言走', ()=>{
	const html = (name)=>renderToStaticMarkup(<AuthorName name={name} />);
	expect(html('徐大升編')).toBe('<span class="horosa-script-keep">徐大升編</span>');
	expect(html('佚名')).toBe('<span>佚名</span>');
	['不著撰者', '各版本题署不一', '版本与编者题署不一'].forEach((x)=>expect(html(x)).toBe(`<span>${x}</span>`));
	['原書題署待考；《古今圖書集成》輯', '诸家舊題汇编', '编者待考', '五种书责任各异', '作者不詳；序題破納雲谷山人'].forEach((x)=>expect(html(x)).toBe(`<span>${x}</span>`));
	// 「舊題」是说明,跟着界面语言走;人名照原书
	expect(html('舊題張洞玄秘傳')).toBe('<span class="dianji-by-repute" data-horosa-i18n="djby">舊題</span><span class="horosa-script-keep">張洞玄秘傳</span>');
	expect(html('耶律純（舊題）')).toBe('<span class="horosa-script-keep">耶律純</span><span class="dianji-by-repute is-after" data-horosa-i18n="djby">（舊題）</span>');
	expect(renderToStaticMarkup(<AuthorName name="舊題劉基"><mark>舊題劉基</mark></AuthorName>)).toBe('<span class="horosa-script-keep"><mark>舊題劉基</mark></span>');
});

test('影印本选册:册名照原书写法,页数跟着界面语言走;没有册名的写第几册', ()=>{
	const html = renderToStaticMarkup(<DianJiScan scans={[{ label: '第一冊', pages: 81, file: 'a' }, { label: '', pages: 7, file: 'b' }]} vol={0} page={1} onVol={()=>{}} onPage={()=>{}} />);
	expect(html).toContain('<span class="horosa-script-keep">第一冊</span>（81 页）');
	const second = renderToStaticMarkup(<DianJiScan scans={[{ label: '第一冊', pages: 81, file: 'a' }, { label: '', pages: 7, file: 'b' }]} vol={1} page={1} onVol={()=>{}} onPage={()=>{}} />);
	expect(second).toContain('第 2 册（7 页）');
});

describe('底本一栏', ()=>{
	test('去掉来源的内部代号、来源库名与重复的一段', ()=>{
		expect(tidyEdition('WYG · 【四庫全書・文淵閣】 · 汉籍 Repository · 【四庫全書・文淵閣】')).toBe('四庫全書 · 文淵閣');
		expect(tidyEdition('HFL · 正統道藏 · 涵芬樓影印本')).toBe('正統道藏 · 涵芬樓影印本');
	});
	test('馆藏、册页、维基文库的书名照留;只剩代号时原样写', ()=>{
		expect(tidyEdition('中国国家图书馆 · 1 冊 · 287 頁')).toBe('中国国家图书馆 · 1 冊 · 287 頁');
		expect(tidyEdition('维基文库 · 冰鑑(修订号 2604930)')).toBe('维基文库 · 冰鑑(修订号 2604930)');
		expect(tidyEdition('WYG')).toBe('WYG');
	});
});
