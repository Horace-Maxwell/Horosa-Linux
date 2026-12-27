// 六爻右栏(概览 / 装卦 / 断诀 / 占类 / 参考 / 天时):英文界面不许剩中文,日文界面不许整句留汉文。
// 六十四卦轮着起,动爻、占类、流派、日月年随之换 —— 只点一卦看不全随盘变的字。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { UI_EN, UI_JA, applyScriptMode, __resetScriptModeForTest, __setConverterForTest, __setEnConverterForTest, __setJaConverterForTest } from '../../../utils/scriptMode';
import { EN_KEEP_CLASS } from '../../../utils/scriptMode';
import { toEn, setHelpTable } from '../../../utils/scriptConvert/enConverter';
import { toJa } from '../../../utils/scriptConvert/jaConverter';
import helpTable from '../../../utils/scriptConvert/en/help.json';
import { analyzeLiuyao } from '../../gua/liuyaoFacade';
import { applyPreset, setOption } from '../../gua/liuyaoSchools';
import { Gua64, getGua64 } from '../../gua/GuaConst';
import LiuYaoDuanJueView from '../LiuYaoDuanJueView';
import LiuYaoZhanLeiView from '../LiuYaoZhanLeiView';
import { LiuYaoYongShenView, LiuYaoManualCards, LiuYaoDongBianView, LiuYaoShenShaView, LiuYaoZhuangTable, LiuYaoRelatedCards, LiuYaoReference, LiuYaoTianshiView, LiuYaoXunKong } from '../LiuYaoBoard';

const G = '甲乙丙丁戊己庚辛壬癸';
const Z = '子丑寅卯辰巳午未申酉戌亥';
const gz = (n)=>[G[n % 10], Z[n % 12]];
const SCHOOLS = ['default', 'zengshan', 'bushi', 'yiyin', 'xinpai', 'mangpai'];
const ASKS = ['lost', 'travel', 'lawsuit', 'home', 'guishen', 'study', 'guochao', 'self', 'opponent', 'wealth', 'career', 'marriage_m', 'marriage_f', 'illness', 'parents', 'children', 'doctor', 'sibling', 'thief', 'weather_rain', 'weather_sun'];
const TERMS = ['立春', '雨水', '谷雨', '夏至', '处暑', '霜降', '冬至', '大寒'];
const flush = ()=>new Promise((r)=>setTimeout(r, 0));

async function walk(bad){
	getGua64(0);
	const left = {};
	for(let i = 0; i < 64; i += 1){
		const [dayGan, dayZhi] = gz(i * 7 + 1);
		const [monthGan, monthZhi] = gz(i * 5 + 2);
		const [yearGan, yearZhi] = gz(i * 11 + 3);
		const moving = [1, 2, 3, 4, 5, 6].filter((n)=>(i * 13 + 5) & (1 << (n - 1)));
		const ctx = { dayGan, dayZhi, monthGan, monthZhi, yearGan, yearZhi, hourZhi: Z[(i * 5) % 12], jieqiName: TERMS[i % 8], monthNum: ('寅卯辰巳午未申酉戌亥子丑'.indexOf(monthZhi) + 1) };
		const analysis = analyzeLiuyao(Gua64[i], moving, ctx, setOption(applyPreset(SCHOOLS[i % 6]), 'askType', ASKS[i % ASKS.length]));
		const el = document.createElement('div');
		el.setAttribute('data-horosa-i18n', 'guazhan');
		document.body.appendChild(el);
		act(()=>{ ReactDOM.render(
			<div>
				<LiuYaoXunKong analysis={analysis} />
				<LiuYaoYongShenView analysis={analysis} />
				<LiuYaoManualCards analysis={analysis} />
				<LiuYaoDongBianView analysis={analysis} />
				<LiuYaoShenShaView analysis={analysis} />
				<LiuYaoZhuangTable analysis={analysis} movingSet={new Set(moving)} />
				<LiuYaoRelatedCards analysis={analysis} />
				<LiuYaoDuanJueView analysis={analysis} ctx={{ dayGan, dayZhi }} />
				<LiuYaoZhanLeiView analysis={analysis} currentGuaName={Gua64[i].name} castLines={[1, 0, 1, 0, 1, 0]} />
				<LiuYaoTianshiView analysis={analysis} />
				{i % 16 ? null : <LiuYaoReference analysis={analysis} />}
			</div>, el); });
		await flush();
		await flush();
		const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		while(w.nextNode()){
			const n = w.currentNode;
			const v = n.nodeValue.trim();
			if(v && !n.parentElement.closest(`svg, .script-keep, .${EN_KEEP_CLASS}`) && bad(v)){ left[v] = i; }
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
	const left = Object.keys(await walk((v)=>/[一-鿿]/.test(v)));
	expect(left).toEqual([]);
}, 600000);

it('日文界面不留汉文整句', async ()=>{
	await applyScriptMode(UI_JA);
	const left = Object.keys(await walk((v)=>/[一-鿿]{5,}/.test(v) && !/[ぁ-んァ-ン]/.test(v) && /[。，]/.test(v)));
	expect(left).toEqual([]);
}, 600000);
