// 进阶设置里左边清单、右边编辑器的几处:写到一半去看别的一条,回来字还在;取消才丢
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import SkillPackPanel from '../../components/aianalysis/chat/SkillPackPanel';
import AutomationRulesPanel from '../../components/aianalysis/AutomationRulesPanel';
import { listRules, removeRule, saveRule } from '../aiAgent/automation/ruleStore';

if(!window.matchMedia){
	window.matchMedia = (q)=>({ matches: false, media: q, onchange: null, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false });
}
let host;
beforeEach(()=>{ window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });
const flush = ()=>act(async ()=>{ await new Promise((r)=>setTimeout(r, 0)); });
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
const fieldOf = (sel)=>{ const el = host.querySelector(sel); return /^(INPUT|TEXTAREA)$/.test(el.tagName) ? el : el.querySelector('input, textarea'); };
const write = (sel, v)=>{ const el = fieldOf(sel); const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement; act(()=>{ Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const openRow = (sel)=>{ const row = host.querySelector(sel); click(row.querySelector('button[aria-pressed], button[aria-current], [role="button"], button') || row); };

test('🔴 技能包:新建写到一半点开内置技能看一眼,回来提示词与名字都在;取消后才清空', async ()=>{
	act(()=>{ ReactDOM.render(<SkillPackPanel bundles={[]} materials={[]} reloadBundles={()=>{}} />, host); }); await flush();
	click(host.querySelector('[data-skill-new="1"]')); await flush();
	write('[data-skill-name="1"]', '事业'); write('[data-skill-template="1"]', '分析{{source}}的事业'); await flush();
	openRow('[data-skill-builtin]'); await flush();
	expect(host.querySelector('[data-skill-editor="1"]')).toBe(null);
	click(host.querySelector('[data-skill-new="1"]')); await flush();
	expect(fieldOf('[data-skill-name="1"]').value).toBe('事业');
	expect(fieldOf('[data-skill-template="1"]').value).toBe('分析{{source}}的事业');
	click(Array.from(host.querySelectorAll('[data-skill-editor="1"] button')).find((b)=>/取\s*消/.test(b.textContent))); await flush();
	click(host.querySelector('[data-skill-new="1"]')); await flush();
	expect(fieldOf('[data-skill-name="1"]').value).toBe('');
});

test('🔴 技能包:开着没动过的那个被导入的新版覆盖,编辑框换成新版;写到一半的不丢', async ()=>{
	const pack = (version, promptTemplate)=>({ id: 's1', name: '事业', skill: { version, triggers: ['事业'], requires: 'chart', techniqueKeys: [], promptTemplate, argsSpec: [], outputFormat: '', schoolNote: '', description: '' } });
	const draw = async (b)=>{ act(()=>{ ReactDOM.render(<SkillPackPanel bundles={[b]} materials={[]} reloadBundles={()=>{}} />, host); }); await flush(); };
	const text = ()=>fieldOf('[data-skill-template="1"]').value;
	await draw(pack(1, '旧的话')); click(host.querySelector('[data-skill-edit="s1"]')); await flush();
	expect(text()).toBe('旧的话');
	await draw(pack(2, '新的话')); expect(text()).toBe('新的话');
	openRow('[data-skill-builtin]'); await flush(); click(host.querySelector('[data-skill-edit="s1"]')); await flush();
	expect(text()).toBe('新的话');
	write('[data-skill-template="1"]', '写到一半'); await flush();
	await draw(pack(3, '更新的话')); expect(text()).toBe('写到一半');
});

test('自动规则:改到一半去看另一条,回来改动还在;清单上启停过的以新的为准', async ()=>{
	for(const r of await listRules()){ await removeRule(r.id); }
	await saveRule({ name: '甲', event: 'record.saved', enabled: true, cooldownMs: 0, match: {}, actions: [{ type: 'select-source' }] });
	await saveRule({ name: '乙', event: 'record.saved', enabled: true, cooldownMs: 0, match: {}, actions: [{ type: 'select-source' }] });
	await act(async ()=>{ ReactDOM.render(<AutomationRulesPanel />, host); }); await flush(); await flush();
	const ids = (await listRules()).reduce((o, r)=>({ ...o, [r.name]: r.id }), {});
	const edit = (n)=>click(host.querySelector(`[data-rule-edit="${ids[n]}"]`));
	edit('甲'); await flush();
	write('[data-rule-name="1"]', '甲改到一半'); await flush();
	edit('乙'); await flush();
	expect(fieldOf('[data-rule-name="1"]').value).toBe('乙');
	click(host.querySelector(`[data-rule-toggle="${ids['甲']}"]`)); await flush(); await flush();
	edit('甲'); await flush();
	expect(fieldOf('[data-rule-name="1"]').value).toBe('甲改到一半');
	expect(host.querySelector('[data-rule-enabled="1"]').getAttribute('aria-checked')).toBe('false');
	click(Array.from(host.querySelectorAll('[data-rule-modal="1"] button')).find((b)=>/取\s*消/.test(b.textContent))); await flush();
	edit('甲'); await flush();
	expect(fieldOf('[data-rule-name="1"]').value).toBe('甲');
});
