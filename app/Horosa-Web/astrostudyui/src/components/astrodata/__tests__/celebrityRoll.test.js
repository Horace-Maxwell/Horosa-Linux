// 名人录整页:真的渲染出来,像人一样点 —— 卡片与列表、搜索、筛选、点标签、开合详情、换技法、翻人、存、打开、找相近的人、键盘、出错时。
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { __setCelebrityStoreForTests, openCelebrityStore } from '../../../utils/astrodata/celebrityStore';
import { COUNT, sampleAssets } from '../../../utils/astrodata/__tests__/celebritySampleDb.fixture';
import CelebrityRoll, { VIEW_STORE_KEY } from '../CelebrityRoll';
import { readCelebrityCalibre } from '../../../utils/astrodata/celebrityPillars';
import { announceDayBoundaryChange, DAY_BOUNDARY_AFTER23, DAY_BOUNDARY_AFTER24 } from '../../../utils/dayBoundary';
import { mergeGlobalSetupWrite } from '../../../utils/globalSetupStore';

// 排盘服务由测试控制:每次请求留着,想什么时候回就什么时候回
const mockAsked = [];
jest.mock('../../../services/astro', ()=>({ fetchChart: jest.fn((params)=>new Promise((resolve, reject)=>{ mockAsked.push({ params, resolve, reject }); })) }));
jest.mock('../qizhengFacts', ()=>({
	qizhengSettingsOf: ()=>({ su28: 0, life: 'asc', body: 'taiyin' }),
	qizhengFactsOf: jest.fn(async ()=>({ masters: { lifeMasterStar: '月', lifeMaster: '月', degMaster: '土', bodyMaster: '木', bodyMasterStar: '木', mingStem: '辛', mingPalaceZi: '未', shenPalaceZi: '寅' }, masterItems: [], lifeZi: '未', bodyZi: '寅', lifeSu: '井 12度03分', planets: [] })),
}));

let host;
const wait = (ms = 0)=>act(async ()=>{ await new Promise((r)=>setTimeout(r, ms)); });
const until = async (fn, ms = 8000)=>{ const t = Date.now(); while(Date.now() - t < ms){ if(fn()){ return; } await wait(20); } throw new Error(`等不到:${fn}`); };
const all = (sel)=>Array.from(host.querySelectorAll(sel));
const one = (sel)=>host.querySelector(sel);
const click = async (el)=>{ if(!el){ throw new Error('没有这个按钮'); } await act(async ()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const button = (text, within = '.adb-roll')=>all(`${within} button`).find((b)=>b.textContent.trim() === text);
const names = ()=>all('.adb-plate li .adb-who-name, .adb-card-open').map((e)=>e.textContent);
const look = (view)=>window.localStorage.setItem(VIEW_STORE_KEY, JSON.stringify({ view }));
// 左栏的下拉:拉开、点一项;chosen = 现在选中的那一项
const field = (label)=>all('.adb-rail .adb-field').find((e)=>e.querySelector('.adb-field-label').textContent === label);
const chosen = (label)=>field(label).querySelector('.ant-select-selection-item').textContent;
const pull = async (label)=>{ if(!field(label).querySelector('.ant-select-open')){ await act(async ()=>{ field(label).querySelector('.ant-select-selector').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }); } await wait(30); return Array.from(Array.from(document.querySelectorAll('.ant-select-dropdown')).filter((d)=>!/-hidden|slide-up-leave/.test(d.className)).pop().querySelectorAll('.ant-select-item-option')); };
const choose = async (label, text)=>{ const o = (await pull(label)).find((e)=>e.querySelector('.adb-option').firstChild.textContent === text); await act(async ()=>{ o.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await wait(30); };
const heading = ()=>one('.adb-drawer.is-on h2').textContent;
// 点名录里的一位,详情滑出来
const openOn = async (re)=>{ await click(all('.adb-plate li').find((li)=>re.test(li.textContent)).querySelector('button')); };
const section = (text)=>all('.adb-section-head').find((b)=>b.querySelector('.adb-section-name').textContent === text);
const facetTab = (text)=>all('.adb-facet-tabs button').find((b)=>b.textContent === text);
const type = async (text)=>{ await act(async ()=>{ Simulate.change(one('.adb-search input'), { target: { value: text } }); }); await act(async ()=>{ Simulate.keyDown(one('.adb-search input'), { key: 'Enter' }); }); };
const press = (key, target = document.body)=>act(async ()=>{ target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
const chartOf = (sunLon)=>({ Result: { chart: { objects: [{ id: 'Sun', lon: sunLon, lonspeed: 1, house: 'House1' }, { id: 'Moon', lon: 40, lonspeed: 13, house: 'House2' }, { id: 'Asc', lon: 100 }, { id: 'MC', lon: 10 }], houses: [] } } });

async function mount(props = {}){
	const calls = { save: [], open: [] };
	host = document.createElement('div');
	document.body.appendChild(host);
	const answer = { status: 'imported' };
	await act(async ()=>{ render(<CelebrityRoll onSave={(d)=>{ calls.save.push(d); return Promise.resolve({ ...answer, name: d.chart.name }); }} onOpenIn={(t, d)=>calls.open.push([t, d])} {...props} />, host); });
	return { calls, answer };
}
const ready = async ()=>{ await until(()=>host.querySelector('.adb-plate li, .adb-card-open')); await until(()=>host.querySelector('.adb-who-job, .adb-card-job')); await until(()=>host.querySelector('.adb-cells')); };

beforeAll(()=>{ __setCelebrityStoreForTests(sampleAssets); });
beforeEach(()=>{ mockAsked.length = 0; window.localStorage.clear(); look('list'); });
afterEach(()=>{ act(()=>{ unmountComponentAtNode(host); }); host.remove(); });
afterAll(()=>__setCelebrityStoreForTests(null));

test('🔴 没点人就没有右边那一块;点了才滑出详情,Esc、叉、旁边的暗处都能收回', async ()=>{
	await mount();
	await ready();
	expect(one('.adb-now').textContent).toContain(`共 ${COUNT} 位`);
	expect(names()[0]).toBe('阿尔伯特·爱因斯坦');
	const shut = ()=>{ expect(one('.adb-drawer.is-on')).toBe(null); expect(one('.adb-mask.is-on')).toBe(null); expect(one('.adb-drawer').getAttribute('aria-hidden')).toBe('true'); expect(all('li.is-active').length).toBe(0); };
	shut();
	expect(one('.adb-sheet')).toBe(null);
	Object.defineProperty(one('.adb-page-scroll'), 'offsetParent', { value: document.body, configurable: true });
	await openOn(/爱因斯坦/);
	expect(heading()).toBe('阿尔伯特·爱因斯坦');
	expect(document.activeElement).toBe(one('.adb-sheet h2'));
	expect(one('.adb-sheet-sub').textContent).toContain('物理学家');
	expect(one('.adb-sheet-sub').textContent).toContain('1955年逝世');
	expect(all('.adb-plate li.is-active').length).toBe(1);
	await press('Escape');
	shut();
	expect(document.activeElement).toBe(all('.adb-plate li button')[0]);   // 收回去,键盘还在原来那一位上
	await openOn(/居里/);
	expect(heading()).toBe('玛丽·居里');
	await click(one('.adb-sheet-close'));
	shut();
	await openOn(/居里/);
	await click(one('.adb-mask'));
	shut();
});

test('搜索:结果与人数跟着变,逐条去掉;找不到时说清楚,「清空全部筛选」回到全部', async ()=>{
	await mount();
	await ready();
	await type('爱因斯坦');
	await until(()=>names().length === 1);
	expect(one('.adb-now').textContent).toContain('1 位');
	await click(all('.adb-term')[0]);
	expect(names().length).toBeGreaterThanOrEqual(COUNT);
	await type('没有这样的人');
	await until(()=>/没有合得上的人/.test(one('.adb-plate').textContent));
	await click(button('清空全部筛选', '.adb-none-found'));
	expect(one('.adb-search input').value).toBe('');
	expect(names().length).toBeGreaterThanOrEqual(COUNT);
});

test('只在简介里提到的,晚一拍补进结果', async ()=>{
	await mount();
	await ready();
	await type('相对论');
	await until(()=>names().length === 1);
	expect(names()).toEqual(['阿尔伯特·爱因斯坦']);
});

test('按盘面筛:点一下选中、列表与人数对得上,再点一下取消', async ()=>{
	await mount();
	await ready();
	const cell = ()=>all('.adb-part .adb-cells button').find((b)=>/双鱼/.test(b.title));
	const n = +cell().title.split(' ')[1];
	await click(cell());
	expect(cell().getAttribute('aria-pressed')).toBe('true');
	expect(names().length).toBe(n);
	expect(all('.adb-degrees-grid button').length).toBe(30);
	await click(all('.adb-degrees-grid button')[23]);
	expect(names().sort()).toEqual(['比利·金', '阿尔伯特·爱因斯坦'].sort());
	await click(cell());
	expect(one('.adb-now').textContent).toContain(`共 ${COUNT} 位`);
}, 20000);

test('左栏的盘面管名单,详情的页签管这个人:点一边,另一边不动', async ()=>{
	await mount();
	await ready();
	await openOn(/阿尔伯特/);
	const pick = (where)=>async (v)=>{ await act(async ()=>{ one(`${where} input[value="${v}"]`).click(); }); };
	const pickList = pick('.adb-rail');
	const pickSheet = pick('.adb-sheet');
	const on = (where)=>all(`${where} .adb-sheet-tabs input, ${where} input[name="adb-tech-left"]`).filter((e)=>e.checked).map((e)=>e.value);
	await pickList('bazi');
	await until(()=>all('.adb-part .adb-cells button').length === 10);
	expect(one('.adb-list-head').textContent).toContain('日柱');
	const einstein = ()=>all('.adb-plate li').find((li)=>/阿尔伯特/.test(li.textContent));
	expect(einstein().querySelector('.adb-facts').textContent).toBe('己卯丁卯丙申甲午');
	expect(one('.adb-pillars')).toBe(null);          // 详情没动
	expect(on('.adb-sheet')).toEqual(['astro']);
	await pickSheet('bazi');
	expect(one('.adb-pillars').textContent).toContain('日主');
	await pickList('ziwei');
	await until(()=>all('.adb-part .adb-cells button').length === 15);
	expect(one('.adb-ziwei')).toBe(null);
	await pickSheet('ziwei');
	expect(all('.adb-ziwei > div').length).toBe(13);
	await pickSheet('qizheng');
	await until(()=>one('.adb-masters'));
	expect(one('.adb-masters').textContent).toContain('太阴');
	expect(on('.adb-rail')).toEqual(['ziwei']);      // 左栏没动
	await pickList('qizheng');
	expect(facetTab('命主')).toBeTruthy();
	const lawson = all('.adb-plate li').find((li)=>/劳森/.test(li.textContent));
	expect(lawson.querySelector('.adb-facts').textContent).toBe('无时');   // 没有时刻只说一次
}, 30000);

test('🔴 换日规则在页头改了,四柱跟着重推;左栏换回占星、筛选还挂着四柱条件时,名单也会自己回来', async ()=>{
	await mount();
	await ready();
	const pickList = async (v)=>{ await act(async ()=>{ one(`.adb-rail input[value="${v}"]`).click(); }); };
	const cells = ()=>all('.adb-part .adb-cells button');
	await pickList('bazi');
	const some = ()=>cells().find((b)=>!b.disabled && /[1-9]/.test(`${b.title}${b.textContent}`));
	await until(()=>cells().length === 10 && some());
	await click(some());
	const n = names().length;
	expect(n > 0 && n < COUNT).toBe(true);
	await pickList('astro');
	expect(names().length).toBe(n);
	const before = readCelebrityCalibre().after23NewDay;
	const to = before ? DAY_BOUNDARY_AFTER24 : DAY_BOUNDARY_AFTER23;
	// 「正在重推」是一闪而过的:机器忙时它可能在下一行之前就收起了,所以从改之前一直看着,不只看某一瞬
	let recast = 0;
	const eye = new MutationObserver(()=>{ if(one('.adb-loading')){ recast += 1; } });
	eye.observe(host, { childList: true, subtree: true });
	await act(async ()=>{ mergeGlobalSetupWrite({ dayBoundary: to }); announceDayBoundaryChange(to); });
	expect(readCelebrityCalibre().after23NewDay).not.toBe(before);
	await until(()=>recast || one('.adb-loading'));   // 真的在重推
	eye.disconnect();
	await until(()=>!one('.adb-loading') && names().length);
}, 30000);

test('存进我的命盘:回执照宿主说的写;用某技法打开带着这个人的资料', async ()=>{
	const { calls, answer } = await mount();
	await ready();
	await openOn(/阿尔伯特/);
	await until(()=>!button('存进我的命盘').disabled);
	await click(button('存进我的命盘'));
	await until(()=>one('.adb-saved'));
	expect(one('.adb-saved').textContent).toBe('已经存进你的命盘。');
	expect(calls.save[0].chart).toMatchObject({ name: 'Albert Einstein', birth: '1879-03-14 11:30:00', group: ['Astrodatabank', 'AA'] });
	answer.status = 'archived';
	await click(button('存进我的命盘'));
	await until(()=>/归档/.test(one('.adb-saved').textContent));
	await click(button('用占星打开'));
	await act(async ()=>{ one('.adb-sheet-tabs input[value="ziwei"]').click(); });
	await click(button('用紫微打开'));
	expect(calls.open.map((x)=>[x[0], x[1].chart.name])).toEqual([['astro', 'Albert Einstein'], ['ziwei', 'Albert Einstein']]);
	await click(all('.adb-plate li button')[1]);
	expect(one('.adb-saved')).toBe(null);   // 换了人,上一位的回执不留
});

test('点往来的人就翻到他;库里没有的只列名字,不能点', async ()=>{
	await mount();
	await ready();
	await openOn(/阿尔伯特/);
	await until(()=>one('.adb-kin'));
	expect(one('.adb-kin').textContent).toContain('子女');
	const outside = all('.adb-kin-one').find((d)=>/Unlisted Nobody/.test(d.textContent));
	expect(outside.querySelector('button')).toBe(null);
	expect(outside.querySelector('.adb-kin-born').textContent).toMatch(/^1880年/);   // 生日照库里写到日,不只年份
	await click(one('.adb-kin button'));
	expect(heading()).toBe('Hans Albert Einstein');
});

test('找相近的人:从全库另起一份名单,不叠在原来的搜索上;详情收起,露出名单', async ()=>{
	await mount();
	await ready();
	await type('爱因斯坦');
	await until(()=>names().length === 1);
	await openOn(/阿尔伯特/);
	await click(button('3月14日生日', '.adb-sheet'));
	expect(names().sort()).toEqual(['比利·金', '阿尔伯特·爱因斯坦'].sort());
	expect(one('.adb-search input').value).toBe('');
	expect(one('.adb-drawer.is-on')).toBe(null);
});

test('排盘服务晚回:已经换了人,上一位的盘不会落到这一位身上', async ()=>{
	await mount();
	await ready();
	await openOn(/阿尔伯特/);
	await until(()=>mockAsked.length === 1);
	await click(all('.adb-plate li').find((li)=>/居里/.test(li.textContent)).querySelector('button'));
	await until(()=>mockAsked.length === 2);
	await act(async ()=>{ mockAsked[1].resolve(chartOf(224.8)); });
	await until(()=>/天蝎/.test(one('.adb-placements').textContent));
	const before = one('.adb-placements').textContent;
	await act(async ()=>{ mockAsked[0].resolve(chartOf(5)); });
	await wait(30);
	expect(one('.adb-placements').textContent).toBe(before);
});

test('排盘服务没有回应:说明一声,仍给出库里记的日月升', async ()=>{
	await mount();
	await ready();
	await openOn(/阿尔伯特/);
	await until(()=>mockAsked.length === 1);
	await act(async ()=>{ mockAsked[0].reject(new Error('offline')); });
	await until(()=>/排盘服务没有回应/.test(one('.adb-figure').textContent));
	expect(one('.adb-placements').textContent).toContain('双鱼');
});

test('简介中英切换;机器翻译的标明', async ()=>{
	await mount();
	await ready();
	await openOn(/阿尔伯特/);
	await until(()=>one('.adb-bio'));
	expect(one('.adb-bio').textContent).toContain('相对论');
	expect(one('.adb-credit').textContent).toContain('中文维基百科');
	await click(button('改看英文'));
	expect(one('.adb-bio').textContent).toMatch(/^Albert Einstein \(14 March 1879/);
	await click(all('.adb-plate li').find((li)=>/左拉/.test(li.textContent)).querySelector('button'));
	await until(()=>/左拉/.test((one('.adb-bio') || {}).textContent || ''));
	expect(one('.adb-credit').textContent).toContain('由英文维基百科机器翻译');
});

test('键盘:/ 到搜索框;上下键在名单里走,回车打开;详情开着时左右键换人', async ()=>{
	await mount();
	await ready();
	Object.defineProperty(one('.adb-page-scroll'), 'offsetParent', { value: document.body, configurable: true });
	await press('/');
	expect(document.activeElement).toBe(one('.adb-search input'));
	const at = (k)=>all('.adb-plate li button')[k];
	at(0).focus();
	await press('ArrowDown', at(0));
	expect(document.activeElement).toBe(at(1));
	expect(one('.adb-drawer.is-on')).toBe(null);   // 走过去不会打开
	await press('ArrowUp', document.activeElement);
	expect(document.activeElement).toBe(at(0));
	await click(at(0));
	await press('ArrowRight', document.activeElement);
	expect(heading()).toBe(names()[1]);
	await press('ArrowLeft', document.activeElement);
	expect(heading()).toBe(names()[0]);
});

test('库打不开:说明原因,「再试一次」能好', async ()=>{
	__setCelebrityStoreForTests(async ()=>{ throw new Error('文件缺了一半'); });
	await mount();
	await until(()=>/名人库没有打开/.test(host.textContent));
	expect(host.textContent).toContain('文件缺了一半');
	__setCelebrityStoreForTests(sampleAssets);
	await act(async ()=>{ Array.from(host.querySelectorAll('button')).find((b)=>/再试一次/.test(b.textContent)).click(); });
	await ready();
	expect((await openCelebrityStore()).count).toBe(COUNT);
});

describe('卡片', ()=>{
	const card = (re)=>all('.adb-card').find((c)=>re.test(c.textContent));
	const tag = (re)=>Array.from(card(re).querySelectorAll('.adb-tags button'));

	test('没设过就是卡片:名字、原名、等级、日月升、生辰、地点、亲属与事件数、简介、标签都在', async ()=>{
		window.localStorage.clear();
		await mount();
		await ready();
		expect(all('.adb-plate li').length).toBe(0);
		await until(()=>/相对论/.test(card(/阿尔伯特·爱因斯坦/).textContent));
		const c = card(/阿尔伯特·爱因斯坦/);
		expect(c.querySelector('.adb-card-sub').textContent).toContain('Albert Einstein');
		expect(c.querySelector('.adb-badge').textContent).toBe('✦AA');
		expect(all('.adb-card')[0].querySelectorAll('.adb-pt').length).toBe(3);
		expect(Array.from(c.querySelectorAll('.adb-pt')).map((e)=>e.title)).toEqual(['太阳 · 双鱼', '月亮 · 射手', '上升 · 巨蟹']);
		expect(c.textContent).toContain('1879年3月14日');
		expect(c.textContent).toContain('11:30');
		expect(c.querySelector('.adb-card-count').textContent).toMatch(/亲属 [1-9]\d*事件 [1-9]\d*/);
		expect(tag(/阿尔伯特·爱因斯坦/).map((b)=>b.textContent)).toEqual(expect.arrayContaining(['1879年出生']));
	});

	test('🔴 卡片是预览:简介三行、标签五枚、那一行标头写「斗数」;点开的详情一字不少、标签全在', async ()=>{
		look('cards');
		await mount();
		await ready();
		const c = ()=>card(/阿尔伯特·爱因斯坦/);
		await until(()=>c() && c().querySelector('.adb-card-bio'));
		expect(tag(/阿尔伯特·爱因斯坦/).length).toBe(5);
		await until(()=>c().querySelectorAll('.adb-card-lines dd')[2].textContent);
		expect(Array.from(c().querySelectorAll('.adb-card-lines dt')).map((e)=>e.textContent)).toEqual(['出生', '地点', '八字', '斗数', '七政']);
		expect(c().querySelectorAll('.adb-card-lines dd')[2].textContent).toBe('己卯丁卯丙申甲午');
		await click(c().querySelector('.adb-card-open'));
		await until(()=>one('.adb-bio'));
		expect(one('.adb-bio').textContent).toBe(c().querySelector('.adb-card-bio').textContent);
		expect(all('.adb-sheet .adb-tags button').length).toBeGreaterThanOrEqual(7);
		expect(all('.adb-sheet-tabs label').map((e)=>e.textContent)).toEqual(['占星', '八字', '紫微', '七政']);
		expect(all('.adb-kin-one p').length).toBeGreaterThan(0);
		const css = require('fs').readFileSync(require('path').resolve(__dirname, '../astrodata.less'), 'utf8');
		expect(css.split('\n').filter((l)=>/text-overflow|line-clamp/.test(l)).map((l)=>l.split(' {')[0])).toEqual(['.adb-card .adb-card-bio']);
	});

	test('点标签就筛:名单、已选小标与左栏同一个条件;再点一下取消', async ()=>{
		look('cards');
		await mount();
		await ready();
		const before = names().length;
		await click(tag(/阿尔伯特·爱因斯坦/).find((b)=>b.textContent === '1879年出生'));
		expect(names().length).toBeLessThan(before);
		expect(names()).toContain('阿尔伯特·爱因斯坦');
		expect(all('.adb-terms .adb-term').map((e)=>e.textContent)).toEqual([expect.stringContaining('1879年')]);
		expect(field('出生年').querySelector('input').value).toBe('1879');
		await click(tag(/阿尔伯特·爱因斯坦/).find((b)=>b.textContent === '1879年出生'));
		expect(names().length).toBe(before);
		expect(one('.adb-terms')).toBe(null);
	});

	test('卡片与列表一键切换;中文与原名一起换名字、地名、简介', async ()=>{
		look('cards');
		await mount();
		await ready();
		const pick = (name, v)=>act(async ()=>{ one(`input[name="${name}"][value="${v}"]`).click(); });
		await pick('adb-view', 'list');
		expect(all('.adb-card').length).toBe(0);
		expect(names()[0]).toBe('阿尔伯特·爱因斯坦');
		await pick('adb-names', 'raw');
		expect(names()[0]).toBe('Albert Einstein');
		expect(one('.adb-who-line').textContent).toContain('Germany');
		await openOn(/Albert Einstein/);
		expect(heading()).toBe('Albert Einstein');
		await pick('adb-view', 'cards');
		await until(()=>/^Albert Einstein/.test(one('.adb-card-bio').textContent));
	});

	test('卡片还是列表:换了就记在本机', async ()=>{
		look('cards');
		await mount();
		await ready();
		await act(async ()=>{ one('input[name="adb-view"][value="list"]').click(); });
		expect(JSON.parse(window.localStorage.getItem(VIEW_STORE_KEY)).view).toBe('list');
	});

	test('左栏「分类」:按人数排,写几个字就找得到,点一条就筛', async ()=>{
		look('cards');
		await mount();
		await ready();
		await until(()=>one('.adb-tags-list li'));
		const counts = all('.adb-tags-list button > span:last-child').map((e)=>+e.textContent);
		expect(counts.slice().sort((a, b)=>b - a)).toEqual(counts);
		await act(async ()=>{ Simulate.change(one('input[aria-label="找分类"]'), { target: { value: '1879' } }); });
		const hit = all('.adb-tags-list button').find((b)=>/出生年/.test(b.textContent));
		await click(hit);
		expect(names()).toContain('阿尔伯特·爱因斯坦');
		await act(async ()=>{ Simulate.change(one('input[aria-label="找分类"]'), { target: { value: '没有这种' } }); });
		expect(one('.adb-tags-list')).toBe(null);
		expect(host.textContent).toContain('没有这个分类。');
	});

	test('左栏的表:性别、Rodden 拉开带人数,选了就筛;排序也在这里;「清空全部筛选」连范围与模式一起还原', async ()=>{
		look('cards');
		await mount();
		await ready();
		const aa = +(await pull('Rodden')).find((e)=>e.querySelector('.adb-option').firstChild.textContent === 'AA').querySelector('small').textContent;
		await choose('Rodden', 'AA');
		expect(one('.adb-now').textContent).toContain(`共 ${aa} 位`);
		await choose('范围', '出生地');
		await choose('模式', '前缀');
		expect([chosen('Rodden'), chosen('范围'), chosen('模式')]).toEqual(['AA', '出生地', '前缀']);
		await click(one('.adb-reset'));
		expect([chosen('Rodden'), chosen('范围'), chosen('模式')]).toEqual(['A + AA', '全部', '包含']);
		expect(one('.adb-now').textContent).toContain(`共 ${COUNT} 位`);
		const first = names()[0];
		await choose('排序', '生年早');
		expect(names()[0]).not.toBe(first);
	});

	test('照原来那套版面:题头三个数在上;左边一整块里表、盘面、分类、清空的先后不变;卡片一行几张', async ()=>{
		look('cards');
		await mount();
		await ready();
		expect(all('.adb-stats dt').map((e)=>e.textContent)).toEqual(['人物 (A/AA)', '含 Wikipedia 传记', '分类维度']);
		expect(one('.adb-stats dd').textContent).toBe(`${COUNT}`);
		expect(all('.adb-rail .adb-form .adb-field-label').map((e)=>e.textContent)).toEqual(['关键词', '模式', '范围', '性别', '出生年', 'Rodden', '排序']);
		expect(all('.adb-rail > .adb-part > .adb-field-label').map((e)=>e.textContent)).toEqual(['盘面', '分类']);
		expect(one('.adb-rail').lastElementChild.className).toBe('adb-reset');
		expect(all('.adb-section-name').map((e)=>e.textContent)).toEqual(['职业', '生平事件', '出生地', '出生年代', '逝世年代', '生日']);
		const css = require('fs').readFileSync(require('path').resolve(__dirname, '../astrodata.less'), 'utf8');
		expect(css).toMatch(/\.adb-page \{[^}]*grid-template-columns: 296px minmax\(0, 1fr\)/);
	});
});

test('🔴 出生地的树:每个国家都点得开(排在最前的那一个也一样)', async ()=>{
	await mount();
	await ready();
	await click(facetTab('出生地') || section('出生地'));
	await until(()=>one('[aria-label="找出生地"]'));
	const tops = ()=>all('button[aria-expanded]').filter((b)=>b.closest('.adb-lines'));
	await until(()=>tops().length);
	const n = tops().filter((b)=>!b.closest('.adb-lines .adb-lines')).length;
	for(let i = 0; i < n; i += 1){
		const at = ()=>tops().filter((b)=>!b.closest('.adb-lines .adb-lines'))[i];
		const name = at().textContent;
		if(at().getAttribute('aria-expanded') !== 'true'){ await click(at()); }
		expect([name, at().getAttribute('aria-expanded')]).toEqual([name, 'true']);
	}
});
