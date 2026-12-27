// 繁体界面:用户自己起的名字(.horosa-en-keep)只换字形,界面文字换成繁体读者的说法;悬停说明同此。
import * as hc from '../hantConverter';
import { SCRIPT_HANT, SCRIPT_HANS, applyScriptMode, __setConverterForTest, __setConverterLoaderForTest, __setJaConverterLoaderForTest, __resetScriptModeForTest } from '../../scriptMode';

afterEach(()=>{ __resetScriptModeForTest(); });
test('名字只换字形,界面换用语', async ()=>{
	__setConverterForTest(hc.toHantUi, hc.toMatchKey, hc);
	document.body.innerHTML = '<b class="horosa-en-keep" id="k" title="默认软件">默认软件</b><i id="u" title="默认软件">默认软件</i><p class="horosa-script-classic" id="c">默认软件</p>';
	await applyScriptMode(SCRIPT_HANT);
	const at = (id)=>[document.getElementById(id).textContent, document.getElementById(id).getAttribute('title')];
	expect(at('k')).toEqual(['默認軟件', '默認軟件']);
	expect(at('u')).toEqual(['預設軟體', '預設軟體']);
	expect(at('c')[0]).toBe('默認軟件');
	await applyScriptMode(SCRIPT_HANS);
	expect(at('u')).toEqual(['默认软件', '默认软件']);
});
test('🔴 用户写的、AI 答的正文(data-horosa-own)只换字形', async ()=>{
	__setConverterForTest(hc.toHantUi, hc.toMatchKey, hc);
	document.body.innerHTML = '<div data-horosa-own=""><p id="a">文件三日内会到</p></div><p id="b">导出文件</p>';
	await applyScriptMode(SCRIPT_HANT);
	expect([document.getElementById('a').textContent, document.getElementById('b').textContent]).toEqual(['文件三日內會到', '匯出檔案']);
});
test('🔴 日文界面的汉字从只换字形的繁体来,不带繁体读者的软件用语(保存 不成 儲存)', async ()=>{
	const setKanjiBase = jest.fn();
	__setConverterLoaderForTest(()=>Promise.resolve(hc));
	__setJaConverterLoaderForTest(()=>Promise.resolve({ toJa: (t)=>t, toJaKanji: (t)=>t, setKanjiBase, setHelpTable: ()=>{} }), ()=>Promise.resolve({}));
	document.body.innerHTML = '<b>保存</b>';
	await applyScriptMode('ja');
	expect(setKanjiBase.mock.calls[0][0]('保存')).toBe('保存');
	__setJaConverterLoaderForTest(null);
});
