// 右栏五个页签:英文界面不许剩中文,日文界面不许整句留汉文。十二局 × 日干支轮着起,连同两种河魁口径、男女、流月、各类所问。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { UI_EN, UI_JA, SCRIPT_HANS, applyScriptMode, __resetScriptModeForTest, __setConverterForTest, __setEnConverterForTest, __setJaConverterForTest } from '../../../utils/scriptMode';
import { toEn, setHelpTable } from '../../../utils/scriptConvert/enConverter';
import { toJa } from '../../../utils/scriptConvert/jaConverter';
import helpTable from '../../../utils/scriptConvert/en/help.json';
import FeiGongMain from '../FeiGongMain';
import { buildJu } from '../core/feigongJu';
import { GAN, ZHI } from '../core/feigongConst';

window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
const ASKS = ['求财', '官司', '失物', '婚姻', '功名', ''];
const flush = ()=>new Promise((r)=>setTimeout(r, 0));

async function walk(bad, n = 12){
	const left = {};
	for(let i = 0; i < n; i += 1){
		const props = { slot: 'aux', fields: { date: '2000-06-26', time: '12:00', zone: 8 }, value: null };
		const inst = new FeiGongMain(props);
		inst.props = props;
		inst.state = { ...inst.state,
			ju: buildJu({ zhi: ZHI[i % 12], dayGan: GAN[(i * 3) % 10], dayZhi: ZHI[(i * 5 + 1) % 12] }),
			settings: { ...inst.state.settings, heKuiKoujing: i % 2 ? 'yi' : 'zheng' },
			inputs: { ...inst.state.inputs, mingAge: [35, 24, 45, 8, 55, 72, 33, 61, 30, 25, 41, 65][i], mingGender: i % 2 ? 'female' : 'male', liuYueMonth: i + 1, askEvent: ASKS[i % ASKS.length] } };
		const el = document.createElement('div');
		el.setAttribute('data-horosa-i18n', 'cnyibu');
		document.body.appendChild(el);
		act(()=>{ ReactDOM.render(inst.render(), el); });
		el.querySelectorAll('.ant-tabs-tab').forEach((t)=>{ act(()=>{ t.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); });
		await flush();
		await flush();
		const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		while(w.nextNode()){
			const v = w.currentNode.nodeValue.trim();
			if(v && bad(v)){ left[v] = i; }
		}
		ReactDOM.unmountComponentAtNode(el);
		el.remove();
	}
	return left;
}

beforeEach(()=>{
	__resetScriptModeForTest();
	__setConverterForTest((s)=>s, (s)=>s);
	__setEnConverterForTest(toEn);
	__setJaConverterForTest(toJa);
	setHelpTable(helpTable);
});
afterAll(()=>{ __resetScriptModeForTest(); __setEnConverterForTest(null); __setJaConverterForTest(null); });

it('英文界面不剩中文', async ()=>{
	await applyScriptMode(UI_EN);
	expect(await walk((v)=>/[一-鿿]/.test(v))).toEqual({});
}, 60000);

it('日文界面:断语都有日文(推断十二条是书里的原文,除外)', async ()=>{
	await applyScriptMode(UI_JA);
	const left = await walk((v)=>/[一-鿿]{4,}/.test(v) && !/[ぁ-ん]/.test(v) && /[。，]/.test(v));
	expect(Object.keys(left).filter((v)=>v.length < 60)).toEqual([]);
}, 60000);

it('简体界面一字不改', async ()=>{
	await applyScriptMode(SCRIPT_HANS);
	const props = { slot: 'aux', fields: { date: '2000-06-26', time: '12:00', zone: 8 }, value: null };
	const inst = new FeiGongMain(props);
	inst.props = props;
	inst.state = { ...inst.state, ju: buildJu({ zhi: '子', dayGan: '丙', dayZhi: '申' }), inputs: { ...inst.state.inputs, mingAge: 35, liuYueMonth: 1 } };
	const el = document.createElement('div');
	document.body.appendChild(el);
	act(()=>{ ReactDOM.render(inst.render(), el); });
	el.querySelectorAll('.ant-tabs-tab').forEach((t)=>{ act(()=>{ t.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); });
	await flush();
	const text = el.textContent;
	expect(text).toMatch(/丙 落 \S+ 宫\(\S\)/);
	expect(text).toMatch(/门\S 干\S \| \S·\S{2}·\S/);
	expect(text).toMatch(/正月·建寅\d宫 · \S{2}·\S·\S门 · 月对命宫：/);
	expect(text).toMatch(/日支申\S{2}\([^)]+\)?\)：/);
	expect(text).toMatch(/中宫戊癸 → 定时\(定时·合\)；中宫戊癸合，为定时/);
	ReactDOM.unmountComponentAtNode(el);
	el.remove();
}, 60000);
