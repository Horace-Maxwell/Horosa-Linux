// 六爻页界面:左栏一颗切换,中栏在六爻盘与梅花盘之间换,同一卦不重起;右栏两种盘下都有「体用」「类象」;
// 设置弹窗五页里每一项改了都落到状态;左栏一次只露一种起法要填的;填过的东西换起法、换盘式都不丢。
import React from 'react';
global.React = React;   // 本页 JSX 走构建期注入的 React
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { setGlobalStore } from '../../../utils/storageutil';
import { factoryLiuyaoSettings } from '../../gua/liuyaoSchools';
import { listCommands } from '../../../utils/commands/registry';

// 时间地点面板要整个应用的数据仓,这里不测它;盘用 d3 画,这里只认它在不在
jest.mock('../GuaZhanInput', ()=>()=>null);
jest.mock('../GuaZhanChart', ()=>()=>{ const R = require('react'); return R.createElement('div', { 'data-liuyao-board': '1' }); });
jest.mock('../../common/QuickDockBar', ()=>()=>null);
jest.mock('../../dianji/DianJiPeek', ()=>({ at, open })=>{ const R = require('react'); return open ? R.createElement('div', { 'data-peek': `${at.book}/${at.chapter}/${at.paragraph}` }) : null; });
const NONGLI = { year: '丙午', yearJieqi: '丙午', yearGanZi: '丙午', yearGZByLunar: '丙午', month: '冬月', day: '十四', monthGanZi: '庚子', dayGanZi: '庚午', time: '甲申', monthInt: 11, dayInt: 14, leap: false,
	bazi: { year: { ganzi: '丙午' }, month: { ganzi: '庚子' }, day: { ganzi: '庚午' }, time: { ganzi: '甲申' } } };
jest.mock('../../../utils/preciseCalcBridge', ()=>({ fetchPreciseNongli: jest.fn(()=>Promise.resolve(null)) }));
const GuaZhanMain = require('../GuaZhanMain').default;
const DateTime = require('../../comp/DateTime').default;

const tick = ()=>act(()=>new Promise((r)=>setTimeout(r, 0)));
let host; let inst;
function mount(){
	require('../../../utils/preciseCalcBridge').fetchPreciseNongli.mockImplementation(()=>Promise.resolve({ ...NONGLI }));
	const dt = new DateTime();
	const v = (value)=>({ value });
	const fields = { date: v(dt), time: v(dt), ad: v(1), zone: v('+08:00'), lon: v('119e19'), lat: v('26n04'), gpsLat: v(26), gpsLon: v(119), gender: v(1), timeAlg: v(0) };
	host = document.createElement('div'); document.body.appendChild(host);
	act(()=>{ ReactDOM.render(<GuaZhanMain ref={(r)=>{ if(r){ inst = r; } }} fields={fields} dispatch={()=>{}} height={900} />, host); });
	inst.requestGuaDesc = ()=>{};
}
const all = (sel, root = document)=>Array.from(root.querySelectorAll(sel));
const btn = (text, root)=>all('button', root).find((b)=>b.textContent.replace(/\s/g, '') === text);
const tabOf = (text, root = host)=>all('.ant-tabs-tab-btn', root).find((b)=>b.textContent === text);
const click = async (el)=>{ expect(el).toBeTruthy(); act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await tick(); };
const pick = async (value)=>{ const input = all('.gzp-board input').find((i)=>i.value === value); act(()=>{ Simulate.change(input, { target: { checked: true, value } }); }); await tick(); };
const yaoKey = ()=>inst.state.yao.map((y)=>`${y.value}${y.change ? '*' : ''}`).join('');
const setFa = async (fa)=>{ act(()=>{ inst.setCastFa(fa); }); await tick(); };

beforeEach(()=>{ window.localStorage.clear(); setGlobalStore({}); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; window.localStorage.clear(); });

describe('盘式切换', ()=>{
	test('🔴 同一卦来回切:爻、动爻、干支、起卦记录、右栏内容都不变,也不再取一次农历', async ()=>{
		mount();
		await click(host.querySelector('.gzp-cast .gzp-act'));
		const nongli = require('../../../utils/preciseCalcBridge').fetchPreciseNongli;
		const asked = nongli.mock.calls.length;
		const before = { yao: yaoKey(), nongli: inst.state.nongli, cast: inst.state.cast, gua: inst.state.currentGua };
		expect(host.querySelector('[data-liuyao-board]')).toBeTruthy();
		const overview = host.querySelector('.gzp-right .ant-tabs-tabpane-active').textContent;
		await pick('meihua');
		expect(host.querySelector('[data-liuyao-board]')).toBeNull();
		const board = host.querySelector('[data-horosa-export-root="meihua"]');
		expect(board.querySelector('.mh-title').textContent).toBe('地天泰');
		expect(board.querySelector('.mh-verdict-title').textContent).toBe(inst.getMeihuaAnalysis().verdict.title);
		// 题头:四根柱子各按自己的五行上色,旬空、起法、动爻都写
		expect(all('.mh-pillars > div', board).map((d)=>d.textContent)).toEqual(['年丙午', '月庚子', '日庚午', '时甲申']);
		expect(all('.mh-pillars b', board).map((b)=>b.className)).toEqual(['mh-el-fire', 'mh-el-fire', 'mh-el-metal', 'mh-el-water', 'mh-el-metal', 'mh-el-fire', 'mh-el-wood', 'mh-el-metal']);
		expect(all('.mh-sub > span', board).map((x)=>x.textContent)).toEqual(['日空戌亥', '月空辰巳', '起法年月日时', '六五动']);
		// 每半个卦:体用身份、卦名五行、先天数、与体的生克、当令,与分析同一份
		const an = inst.getMeihuaAnalysis();
		const ti = all('.mh-half.is-ti', board);
		expect(ti).toHaveLength(2);   // 本卦、变卦里不动的那一半
		expect(ti[0].textContent).toBe(`体${an.ti.gua}${an.ti.elem}${an.ti.num}${an.ti.qi}`);
		const yong = all('.mh-fig.is-ben .mh-half', board).find((x)=>!x.classList.contains('is-ti'));
		expect(yong.textContent).toBe(`用${an.rows[0].gua}${an.rows[0].elem}${an.rows[0].num}${an.rows[0].relShort}${an.rows[0].qi}`);
		// 「眼前……中间……末后……」逐条的说法只在右栏写一遍
		expect(board.textContent).not.toContain(an.verdict.lines[0]);
		expect(host.querySelector('.mh-side').textContent).toContain(an.verdict.lines[0]);
		expect(tabOf('体用').getAttribute('aria-selected')).toBe('true');
		await pick('liuyao');
		expect({ yao: yaoKey(), nongli: inst.state.nongli, cast: inst.state.cast, gua: inst.state.currentGua }).toEqual(before);
		expect(host.querySelector('.gzp-right .ant-tabs-tabpane-active').textContent).toBe(overview);
		expect(nongli.mock.calls.length).toBe(asked);
	});
	test('两种盘下八个页签都在;梅花盘时体用、类象在最前;停在别的页签时切盘不换页', async ()=>{
		mount();
		const names = ()=>all('.gzp-right .ant-tabs-tab-btn', host).map((b)=>b.textContent);
		expect(names()).toEqual(['概览', '装卦', '断诀', '占类', '参考', '卦辞', '体用', '类象']);
		await click(tabOf('装卦'));
		await pick('meihua');
		expect(names()).toEqual(['体用', '类象', '概览', '装卦', '断诀', '占类', '参考', '卦辞']);
		expect(tabOf('装卦').getAttribute('aria-selected')).toBe('true');
	});
	test('点卦画的一半:右栏翻到类象、停在那一卦;翻原文落到那一卦那一段', async ()=>{
		mount();
		await pick('meihua');
		await click(btn('按此刻起一卦', host));
		const half = all('button.mh-half', host).find((b)=>b.textContent.indexOf('坎水') >= 0);
		await click(half);
		await tick();
		expect(host.querySelector('.mh-gua-tab[aria-pressed="true"] b').textContent).toBe('坎');
		expect(host.querySelector('.mh-leixiang')).toBeTruthy();
		await click(btn('翻原文', host.querySelector('.mh-leixiang').closest('section')));
		await tick();
		expect(document.querySelector('[data-peek]').getAttribute('data-peek')).toBe('meihua-yishu/0/262');
	});
	test('类象:别书所载逐条带书名,能按书看、按门类看、按字搜;合象与变象先列这一卦里有的', async ()=>{
		mount();
		await pick('meihua');
		await click(btn('按此刻起一卦', host));
		await click(tabOf('类象'));
		await tick(); await tick();
		const side = ()=>all('.mh-side', host).find((x)=>x.querySelector('.mh-gua-tabs'));
		const sec = (title)=>all('.mh-sec', side()).find((x)=>x.querySelector('h4') && x.querySelector('h4').textContent === title);
		const bu = require('../../gua/meihua/data/leixiangBu');
		expect(all('.mh-book', sec('别书所载')).map((x)=>x.textContent).every((x)=>bu.BU_BOOKS.some((b)=>b.short === x))).toBe(true);
		await click(all('[role=radio]', sec('别书所载')).find((b)=>b.textContent === '按书'));
		expect(all('.mh-key', sec('别书所载')).map((x)=>x.textContent).every((x)=>bu.BU_BOOKS.some((b)=>b.name === x))).toBe(true);
		const an = inst.getMeihuaAnalysis();
		const he = ()=>all('dt', sec('合象与变象')).map((x)=>x.textContent);
		expect(he().some((x)=>x.indexOf('动变') > 0)).toBe(true);   // 默认停在用卦,动的那一爻的变象在
		const few = he().length;
		await click(btn('全部', sec('合象与变象')));
		expect(he().length).toBeGreaterThan(few);
		expect(he().filter((x)=>x.indexOf('见') === 1)).toHaveLength(8);
		const input = side().querySelector('.mh-find input');
		act(()=>{ Simulate.change(input, { target: { value: '马' } }); });
		expect(sec('别书所载')).toBeFalsy();
		expect(all('.mh-gua-btn', side()).map((x)=>x.textContent)).toContain('乾金');
		expect(all('.mh-src', side()).map((x)=>x.textContent)).toEqual(expect.arrayContaining(['原书', '《周易·说卦》']));
		await click(all('.mh-gua-btn', side()).find((x)=>x.textContent === '乾金'));
		expect(host.querySelector('.mh-gua-tab[aria-pressed="true"] b').textContent).toBe('乾');
		expect(sec('别书所载')).toBeTruthy();
		expect(an).toBeTruthy();
	});
	test('体用:这一占五种关系全列、眼下这种标出;生体克体八卦全表各八行;各诀先列用得着的,全部能按类看', async ()=>{
		mount();
		await pick('meihua');
		await click(btn('按此刻起一卦', host));
		act(()=>{ inst.changeLiuyaoOption('askType', 'wealth'); });
		await tick();
		const side = ()=>all('.mh-side', host).find((x)=>!x.querySelector('.mh-gua-tabs'));
		const an = inst.getMeihuaAnalysis();
		await click(btn('这一占的全文', side()));
		expect(all('.mh-rels dt', side()).map((x)=>x.textContent)).toEqual(['用生体', '体克用', '比和', '体生用', '用克体']);
		expect(all('.mh-rels .is-now dt', side()).map((x)=>x.textContent)).toEqual([an.rows[0].rel]);
		await click(btn('收起这一占', side()));
		await click(btn('八卦全表', side()));
		expect(all('.mh-leixiang', side()).map((x)=>x.querySelectorAll('dt').length)).toEqual([8, 8]);
		await click(btn('只看这一卦有的', side()));
		const { TIYONG_LUN } = require('../../gua/meihua/data/tiyongLun');
		expect(all('.mh-lun', side()).length).toBeGreaterThan(2);
		expect(all('.mh-lun', side()).length).toBeLessThan(6);
		await click(btn(`全部${TIYONG_LUN.length}条`, side()));
		expect(all('.mh-lun', side())).toHaveLength(TIYONG_LUN.length);
		act(()=>{ inst.changeLiuyaoOption('askType', 'weather_rain'); });
		await tick();
		await click(btn('这一占的全文', side()));
		expect(side().textContent).toContain('问天时不分体用，书里没有五种关系的断语。');
		const text = require('../meihua/meihuaSnapshot').meihuaLines(inst.state);
		expect(text.filter((x)=>/别书：/.test(x))).toEqual([]);
		act(()=>{ inst.changeLiuyaoOption('askType', 'wealth'); });
		const lines = require('../meihua/meihuaSnapshot').meihuaLines(inst.state);
		expect(lines.filter((x)=>/别书：.*（《皇极经世心易发微》）$/.test(x))).toHaveLength(1);
		expect(lines.filter((x)=>/^变象：/.test(x))).toHaveLength(1);
	});
	test('不止一爻动:盘上写明取哪一爻、为什么;换一爻立刻换断语,不动卦', async ()=>{
		mount();
		await pick('meihua');
		act(()=>{ inst.onManualCast({ lines: [1, 1, 1, 0, 0, 0], moving: [1, 5], cast: { fa: 'toss' } }); });
		await tick();
		expect(host.querySelector('.mh-sub').textContent).toContain('分在上下两半，按卦数取');
		const key = yaoKey();
		await click(btn('换一爻', host));
		await click(document.querySelector('.mh-pick-btn[aria-label="看二爻"]'));
		expect(inst.state.meihua.pick).toBe(2);
		expect(host.querySelector('.mh-sub').textContent).toContain('手选第二爻');
		expect(yaoKey()).toBe(key);
	});
	test('没有农历数据:题头写左栏的起卦时间,四柱、旬空不写,其余照常;报数起的卦也有时刻', async ()=>{
		mount();
		await pick('meihua');
		act(()=>{ inst.castMeihua('baoshu', { nums: [8, 3] }); });
		await tick(); await tick();
		const board = ()=>host.querySelector('[data-horosa-export-root="meihua"]');
		expect(board().querySelectorAll('.mh-pillars > .is-none')).toHaveLength(0);
		act(()=>{ inst.setState({ nongli: null }); });
		await tick();
		expect(board().querySelector('.mh-when').textContent).toMatch(/^起卦时间：\d{4}-\d\d-\d\d \d\d:\d\d .时$/);
		expect(board().querySelectorAll('.mh-pillars > .is-none')).toHaveLength(4);
		expect(board().querySelector('.mh-sub').textContent).not.toContain('空');
		expect(board().querySelector('.mh-verdict-title').textContent).toBeTruthy();
	});
	test('一爻一爻摇、还没齐:不写时刻与四柱,写还差几爻', async ()=>{
		mount();
		await pick('meihua');
		act(()=>{ const yao = inst.emptyYao(); yao[0].value = 1; yao[1].value = 0; yao[1].change = true; inst.setState({ yao, currentGua: null, cast: null }); });
		await tick();
		expect(host.querySelector('.mh-title').textContent).toBe('还差4爻');
		expect(host.querySelector('.mh-when').textContent).toBe('');
		expect(host.querySelectorAll('.is-ben .mh-mark')).toHaveLength(1);
		expect(host.querySelector('.mh-verdict').textContent).toBe('');
	});
	test('当时看见听见的:记一条就算与体的生克,至多三条,能去掉', async ()=>{
		mount();
		await pick('meihua');
		await click(btn('按此刻起一卦', host));
		await click(tabOf('类象'));
		await tick();
		[1, 2, 3].forEach((n)=>act(()=>{ inst.setMeihuaYing(inst.getMeihuaAnalysis().ying.concat([{ kind: '人事', gua: '坎', note: `第${n}件` }])); }));
		expect(host.querySelector('.mh-ying')).toBeNull();
		expect(host.textContent).toContain('记满三条了');
		await click(host.querySelector('.mh-drop'));
		expect(inst.state.meihua.ying.map((y)=>y.note)).toEqual(['第2件', '第3件']);
		act(()=>{ inst.changeLiuyaoOption('askType', 'weather_rain'); });
		expect(host.textContent.split('问天时不分体用，只记下来')).toHaveLength(2);   // 几条都只说一遍
	});
	test('问天时不分体用:不列「生体克体，主什么」和按体用推的日子,快照也照样说明', async ()=>{
		mount();
		await pick('meihua');
		await click(btn('按此刻起一卦', host));
		const heads = ()=>all('.mh-side h4, .mh-side h3, .mh-foot dt', host).map((h)=>h.textContent);
		expect(heads()).toEqual(expect.arrayContaining(['日子', '生体克体，主什么']));
		act(()=>{ inst.changeLiuyaoOption('askType', 'weather_rain'); });
		await tick();
		expect(inst.getMeihuaAnalysis().verdict.tianshi).toBeTruthy();
		expect(heads()).not.toContain('日子');
		expect(heads()).not.toContain('生体克体，主什么');
		expect(heads()).toContain('体用生克');
		const text = require('../meihua/meihuaSnapshot').meihuaLines(inst.state).join('\n');
		expect(text).toContain('问天时不分体用，不按体用推日子。');
		expect(text).not.toMatch(/^(转好|有阻|生体的|克体的)/m);
	});
});

describe('左栏', ()=>{
	const show = ()=>host.querySelector('.gzp-cast').textContent;
	test('一次只露一种起法;每种起法都有且只有一个主按钮', async ()=>{
		mount();
		const { FA_KEYS } = require('../main/castPanel');
		expect(FA_KEYS).toHaveLength(19);
		for(const fa of FA_KEYS){
			await setFa(fa);
			expect([fa, all('.gzp-cast .gzp-act', host).length]).toEqual([fa, 1]);
		}
	});
	test('🔴 填过的换起法、换盘式不丢;填得不够当场说一句、不动眼前的卦', async ()=>{
		mount();
		await setFa('zizhan');
		const input = host.querySelector('input[aria-label="用来起卦的字"]');
		act(()=>{ Simulate.change(input, { target: { value: '天下' } }); });
		await setFa('time'); await pick('meihua'); await setFa('zizhan');
		expect(host.querySelector('input[aria-label="用来起卦的字"]').value).toBe('天下');
		await tick(); await tick();
		expect(show()).toContain('康熙字典笔画');
		await setFa('baoshu');
		act(()=>{ Simulate.submit(host.querySelector('.gzp-form')); });
		await tick();
		expect(inst.state.currentGua).toBeNull();
		expect(document.body.textContent).toContain('先填要报的数');
	});
	test('自己摇的钱、逐爻老少阴阳、米卦、掷骰、画数、声音、方位:按主按钮起得出,记下起法与演算', async ()=>{
		mount();
		const submit = async ()=>{ act(()=>{ Simulate.submit(host.querySelector('.gzp-form')); }); await tick(); };
		const need = { mi: 3, dice: 3, cezi: 2, sound: 2 };   // 要自己数、自己掷的数:清空了没补上不起卦
		for(const fa of ['toss', 'four', 'mi', 'dice', 'cezi', 'sound', 'fangwei']){
			await setFa(fa);
			if(need[fa]){
				const before = inst.state.cast;
				const inputs = all('.gzp-form input', host);
				expect([fa, inputs.map((i)=>i.value)]).toEqual([fa, { mi: ['8', '8', '6'], dice: ['1', '1', '6'], cezi: ['', ''], sound: ['1', '1'] }[fa]]);
				inputs.forEach((i)=>act(()=>{ Simulate.change(i, { target: { value: '' } }); }));
				await submit();
				expect(inst.state.cast).toBe(before);
				inputs.forEach((i, n)=>act(()=>{ Simulate.change(i, { target: { value: `${n + 2}` } }); }));
			}
			await submit();
			expect(inst.state.cast.fa).toBe(fa);
			expect(inst.isGuaComplete()).toBe(true);
		}
	});
	test('动爻六个字:点一下动、再点不动;怎么算的展开后一步一行', async ()=>{
		mount();
		await click(host.querySelector('.gzp-cast .gzp-act'));
		await click(btn('怎么算的', host));
		expect(all('.gzp-cast .mh-step', host).length).toBe(3);
		const five = host.querySelector('button[aria-label="五爻动"]');
		expect(five.getAttribute('aria-pressed')).toBe('true');
		await click(five);
		expect(yaoKey()).not.toContain('*');
		await click(host.querySelector('button[aria-label="初爻动"]'));
		expect(inst.getDongYaos()).toEqual([0]);
		expect(inst.state.cast.steps).toEqual([]);   // 改过动爻,原来的演算不再作数
		expect(btn('怎么算的', host)).toBeUndefined();
	});
	test('坐站走只在有成卦之数时出:见物起卦有,时间起卦没有', async ()=>{
		mount();
		await pick('meihua');
		await click(host.querySelector('.gzp-cast .gzp-act'));
		expect(host.querySelector('[aria-label="问的时候坐着、站着还是走着"]')).toBeNull();
		act(()=>{ inst.castMeihua('duanfa', { wu: '乾', fang: 'SE' }); });
		await tick();
		await click(all('.gzp-stack [role="radio"]', host).find((b)=>b.textContent === '走'));
		expect(inst.state.meihua.posture).toBe('xing');
	});
});

describe('设置弹窗', ()=>{
	const open = async (tab)=>{ await click(btn('设置…', host)); await click(tabOf(tab, document.querySelector('.gzp-modal'))); return document.querySelector('.gzp-modal .gzp-page'); };
	const seg = (page, label, value)=>{
		const row = all('.xq-setting-row', page).find((r)=>r.querySelector('.xq-setting-row-label').textContent === label);
		expect([label, !!row]).toEqual([label, true]);
		const input = all('input[type="radio"]', row).find((i)=>i.value === value);
		expect([label, value, !!input]).toEqual([label, value, true]);
		act(()=>{ Simulate.change(input, { target: { checked: true, value } }); });
	};
	test('断卦、起卦、盘面、神煞四页:每个选项点了都改到断卦设置', async ()=>{
		mount();
		const s = ()=>inst.state.liuyaoSettings;
		let page = await open('断卦');
		[['土长生', 'fire', 'tuChangsheng'], ['长生用法', 'four', 'changshengUse'], ['生旺墓阴阳', 'classic', 'changshengYinYang'], ['变爻范围', 'blind', 'bianyaoScope'], ['飞伏', 'all', 'fushen'],
			['月破', 'always', 'yuepoMode'], ['世身', 'standard', 'shishen'], ['天时占法', 'ancient', 'tianshiSchool']].forEach(([l, v, k])=>{ seg(page, l, v); expect([k, s()[k]]).toEqual([k, v]); });
		seg(page, '土长生', 'off');
		expect(all('.xq-setting-row-disabled .xq-setting-row-label', page).map((x)=>x.textContent)).toEqual(['长生用法', '生旺墓阴阳', '进退神土路']);
		page = await open('起卦');
		[['字背口径', 'alt', 'coinFace'], ['随机概率源', 'yarrow', 'randomAlgo'], ['录入默认爻', 'shaoyin', 'defaultYaoState']].forEach(([l, v, k])=>{ seg(page, l, v); expect([k, s()[k]]).toEqual([k, v]); });
		page = await open('盘面');
		[['变卦装法', 'movingOnly', 'biangua'], ['书写方向', 'topDown', 'writeDir'], ['盘顶信息对齐', 'right', 'titleAlign']].forEach(([l, v, k])=>{ seg(page, l, v); expect([k, s()[k]]).toEqual([k, v]); });
		page = await open('神煞');
		[['定年界线', 'lunar', 'yearBoundary'], ['贵人歌诀', 'geng_ma_hu', 'guirenFa']].forEach(([l, v, k])=>{ seg(page, l, v); expect([k, s()[k]]).toEqual([k, v]); });
		await click(btn('清空', page));
		expect(s().shensha.set).toEqual([]);
	});
	test('五页里每个开关、每个勾选、每个下拉都接着线:动一下,设置就变一处', async ()=>{
		mount();
		act(()=>{ inst.onManualCast({ lines: [1, 1, 1, 0, 0, 0], moving: [1], cast: { fa: 'toss' } }); });   // 有动爻:「之卦简显」「之卦」才不置灰
		await tick();
		const now = ()=>JSON.stringify([inst.state.liuyaoSettings, inst.state.meihua.settings]);
		const dead = []; let n = 0;
		for(const tab of ['断卦', '梅花', '起卦', '盘面', '神煞']){
			const page = await open(tab);
			if(tab === '神煞'){ act(()=>{ inst.changeLiuyaoOption('shenshaEx', { on: true }); }); await tick(); }
			const count = all('button[role="switch"], input[type="checkbox"]', page).length;
			for(let i = 0; i < count; i++){
				const el = all('button[role="switch"], input[type="checkbox"]', page)[i];
				if(el.disabled){ dead.push(`${tab} 第 ${i} 个置灰`); continue; }
				const before = now();
				// 开关再点回去,免得关掉总开关后下面的勾选全置灰
				for(let k = 0; k < (el.type === 'checkbox' ? 1 : 2); k++){ await click(el); if(k === 0 && now() === before){ dead.push(`${tab} 第 ${i} 个`); } }
				n += 1;
			}
			for(const box of all('.ant-select', page)){
				const before = now();
				act(()=>{ box.querySelector('.ant-select-selector').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }); await tick();
				const opts = all('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option');
				await click(opts[opts.length - 1]);
				if(now() === before){ dead.push(`${tab} 下拉`); }
				n += 1;
			}
		}
		expect(dead).toEqual([]);
		expect(n).toBeGreaterThan(50);
	});
	test('梅花取法与时间起卦三项落到各自的地方;恢复默认把五页全部清回', async ()=>{
		mount();
		let page = await open('梅花');
		['shu', 'pick', 'auto', 'top'].forEach((v)=>{ seg(page, '不止一爻动时', v); expect(inst.state.meihua.settings.multiDong).toBe(v); });
		seg(page, '体用怎么分', 'dong');
		page = await open('起卦');
		seg(page, '从哪天换年', 'lunar'); seg(page, '闰月', 'half'); seg(page, '晚上十一点以后', 'follow');
		expect(inst.state).toMatchObject({ timeYear: 'lunar', timeLeap: 'half', timeDayRoll: 'follow' });
		expect(inst.state.meihua.settings).toMatchObject({ multiDong: 'top', tiRule: 'dong' });
		act(()=>{ inst.changeLiuyaoOption('askType', 'lost'); inst.resetAllSettings(); });
		expect(inst.state).toMatchObject({ timeYear: 'lichun', timeLeap: 'same', timeDayRoll: 'none' });
		expect(inst.state.meihua.settings).toMatchObject({ multiDong: 'auto', tiRule: 'jing' });
		expect(inst.state.liuyaoSettings).toEqual(factoryLiuyaoSettings());
	});
});

describe('改爻快捷键', ()=>{
	const press = (key)=>act(()=>{ document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
	test('🔴 页切走(藏着没卸载)、设置开着、典籍开着时,数字键不改这一卦', async ()=>{
		mount();
		await click(host.querySelector('.gzp-cast .gzp-act'));
		act(()=>{ inst.changeLiuyaoOption('yaoHotkeys', true); });
		const start = yaoKey();
		press('1');
		const on = yaoKey();
		expect(on).not.toBe(start);
		host.setAttribute('hidden', '');
		press('1');
		expect(yaoKey()).toBe(on);
		host.removeAttribute('hidden');
		act(()=>{ inst.openSettings(); });
		press('1');
		expect(yaoKey()).toBe(on);
		act(()=>{ inst.closeSettings(); inst.setState({ bookAt: { book: 'x', chapter: 1, paragraph: 1 } }); });
		press('1');
		expect(yaoKey()).toBe(on);
		act(()=>{ inst.setState({ bookAt: null }); });
		press('1');
		expect(yaoKey()).toBe(start);
	});
});

describe('命令面板', ()=>{
	test('页面在前台才列;切盘式只列另一种;离开页面注销', async ()=>{
		mount();
		const titles = ()=>listCommands().map((c)=>c.title);
		expect(titles()).toEqual(expect.arrayContaining(['切到梅花盘', '打开六爻与梅花设置', '蓍草起卦']));
		await act(async ()=>{ listCommands().find((c)=>c.id === 'guazhan.board.meihua').run(); });
		expect(titles()).toContain('切到六爻盘');
		expect(titles()).not.toContain('切到梅花盘');
		host.setAttribute('hidden', '');
		expect(titles()).not.toContain('打开六爻与梅花设置');
	});
});
