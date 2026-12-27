// 演法面板:英文界面下八个子页、内层页签、不同日时与流派,屏幕上不许剩中文(圆盘上的单字是盘面字,不在此列)。
// 单字(宿名 / 锁泊字位 / 八门 / 十二字位)与逐盘变化的短语只点一张盘看不全,故逐日轮着起盘来查。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { UI_EN, applyScriptMode, __resetScriptModeForTest, __setConverterForTest, __setEnConverterForTest } from '../../../utils/scriptMode';
import { toEn, setHelpTable } from '../../../utils/scriptConvert/enConverter';
import helpTable from '../../../utils/scriptConvert/en/help.json';
import YanQinBranchPanel from '../YanQinBranchPanel';
import { YANQIN_PRESETS } from '../yanqinSchools';
import { setYanqinSchool } from '../yanqinStore';

window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
const pad = (n)=>`${n}`.padStart(2, '0');
const fieldsOf = (d, t)=>({ date: { value: { format: ()=>d } }, time: { value: { format: ()=>`${t}:10:00` } }, gender: { value: 1 } });
const flush = ()=>new Promise((r)=>setTimeout(r, 0));
const ONCE = ['dingju', 'chaizi', 'xiuyao'];

afterAll(()=>{ __resetScriptModeForTest(); __setEnConverterForTest(null); setYanqinSchool('chibenli'); });

it('八个子页 × 十四张盘 × 各流派:英文界面不剩中文', async ()=>{
	__resetScriptModeForTest();
	__setConverterForTest((s)=>s, (s)=>s);
	__setEnConverterForTest(toEn);
	setHelpTable(helpTable);
	await applyScriptMode(UI_EN);
	const schools = Object.keys(YANQIN_PRESETS);
	const left = {};
	for(let i = 0; i < 14; i += 1){
		setYanqinSchool(schools[i % schools.length]);
		const f = fieldsOf(`199${i % 10}-${pad(1 + (i % 12))}-${pad(1 + i * 2)}`, pad((i * 2) % 24));
		for(const sub of ['pan', 'qiqin', 'zeri', 'zhanbu', 'toutai'].concat(i ? [] : ONCE)){
			const el = document.createElement('div');
			el.setAttribute('data-horosa-i18n', 'mingother');
			document.body.appendChild(el);
			act(()=>{ ReactDOM.render(<YanQinBranchPanel fields={f} initialSub={sub} gender={i % 2} />, el); });
			el.querySelectorAll('.ant-tabs-tab').forEach((t, k)=>{ if(k >= 8){ act(()=>{ t.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); } });
			await flush();
			await flush();
			const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
			while(walk.nextNode()){
				const n = walk.currentNode;
				if(/[一-鿿]/.test(n.nodeValue) && !n.parentElement.closest('svg, .script-keep, .en-keep')){ left[n.nodeValue.trim()] = sub; }
			}
			ReactDOM.unmountComponentAtNode(el);
			el.remove();
		}
	}
	expect(left).toEqual({});
}, 120000);
