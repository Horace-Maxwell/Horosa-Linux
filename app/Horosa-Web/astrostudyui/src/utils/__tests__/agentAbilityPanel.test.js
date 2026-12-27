// 「行动能力」一类的合同:总开关关=下面的行都还在、但全部不能点(动作账本除外,撤销随时可用);开=全部可用,五个子分类各自成一节;
// 每个开关/下拉「点前读键→点后键变→点回复原」(死开关审计式),不留残键。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { ConfigProvider } from 'antd';
import AgentAbilityPanel from '../../components/aianalysis/AgentAbilityPanel';
import { setAgentEnabled, getAgentApprovalMode, getAgentApprovalCategories, getToolPolicy, isGoalEnabled, isSchedulerEnabled, isOrchestrateEnabled, AGENT_APPROVAL_CATEGORIES } from '../aiAgent/prefs';
import { ADV_SECTION_IDS } from '../../components/aianalysis/chat/AdvCard';

if(!window.matchMedia){
	window.matchMedia = (q)=>({ matches: false, media: q, onchange: null, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false });
}
const flush = async ()=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, 0)); }); };
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
const SUBS = [['[data-external-agent-panel="1"]', ADV_SECTION_IDS.agentMcp], ['[data-external-servers="1"]', ADV_SECTION_IDS.agentServers], ['[data-web-search="1"]', ADV_SECTION_IDS.agentWeb], ['[data-automation-rules="1"]', ADV_SECTION_IDS.agentRules], ['[data-action-ledger-panel="1"]', ADV_SECTION_IDS.agentLedger]];
const controls = (root)=>Array.from(root.querySelectorAll('button, input, textarea'));
async function openSelect(sel){ await act(async ()=>{ sel.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }); await flush(); }
const options = ()=>Array.from(document.querySelectorAll('.ant-select-item-option'));

describe('行动能力卡', ()=>{
	let host;
	beforeEach(()=>{ window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });

	test('🔴 总开关关:下面的设置都看得见、都不能点;动作账本照常可用(做过的动作仍撤得回来);只看不写键', async ()=>{
		await act(async ()=>{ ReactDOM.render(<AgentAbilityPanel />, host); await new Promise((r)=>setTimeout(r, 0)); });
		const root = host.querySelector('[data-agent-ability-panel="1"]');
		expect(root).toBeTruthy();
		expect(host.querySelectorAll('[data-approval-category]').length).toBe(AGENT_APPROVAL_CATEGORIES.length);
		const master = host.querySelector('[data-agent-master-switch="1"]');
		const ledger = host.querySelector('[data-action-ledger-panel="1"]');
		expect(master.disabled).toBe(false);
		const gated = controls(root).filter((c)=>c !== master && !ledger.contains(c));
		expect(gated.length).toBeGreaterThan(40);
		expect(gated.filter((c)=>!c.disabled).map((c)=>c.outerHTML.slice(0, 120))).toEqual([]);
		expect(controls(ledger).length).toBeGreaterThan(0);
		expect(controls(ledger).filter((c)=>c.disabled).length).toBe(0);
		expect(Object.keys(window.localStorage)).toEqual([]);
	});

	test('🔴 总开关开:五个子分类各自成一节(根锚与分类 id 在同一个节点上);三子开关各一;灰的都放开', async ()=>{
		setAgentEnabled(true);
		await act(async ()=>{ ReactDOM.render(<AgentAbilityPanel />, host); await new Promise((r)=>setTimeout(r, 0)); });
		SUBS.forEach(([sel, id])=>expect(host.querySelector(sel).getAttribute('id')).toBe(id));
		['[data-goal-switch="1"]', '[data-automation-switch="1"]', '[data-web-search-switch="1"]', '[data-external-tools-switch="1"]', '[data-headless-switch="1"]'].forEach((s)=>expect(host.querySelector(s).disabled).toBe(false));
		expect(host.querySelectorAll('[data-goal-switch="1"]').length).toBe(1);
		expect(host.querySelectorAll('[data-scheduler-switch="1"]').length).toBe(1);
		expect(host.querySelectorAll('[data-orchestrate-switch="1"]').length).toBe(1);
		setAgentEnabled(false);
	});

	test('🔴 总闸里外同一套全站配置:两字按钮不插空格(插了空格,英文 / 日文译文就对不上)', async ()=>{
		await act(async ()=>{ ReactDOM.render(<ConfigProvider autoInsertSpaceInButton={false}><AgentAbilityPanel /></ConfigProvider>, host); await new Promise((r)=>setTimeout(r, 0)); });
		expect(host.querySelector('[data-web-search-save="1"]').textContent).toBe('保存');
		expect(Array.from(host.querySelectorAll('button')).map((b)=>b.textContent).filter((t)=>/^[㐀-鿿] [㐀-鿿]$/.test(t))).toEqual([]);
	});

	test('🔴 每个控件点了有用:审批档/三子开关/类别下拉/按工具名禁用 → 键变 → 点回复原', async ()=>{
		setAgentEnabled(true);
		await act(async ()=>{ ReactDOM.render(<AgentAbilityPanel />, host); await new Promise((r)=>setTimeout(r, 0)); });
		// 审批三档(互斥组:恢复=点回原项)
		expect(getAgentApprovalMode()).toBe('never');
		click(host.querySelector('input[type="radio"][value="on-request"]'));
		expect(getAgentApprovalMode()).toBe('on-request');
		click(host.querySelector('input[type="radio"][value="never"]'));
		expect(getAgentApprovalMode()).toBe('never');
		// 三子开关
		for(const [sel, read] of [['[data-goal-switch="1"]', isGoalEnabled], ['[data-scheduler-switch="1"]', isSchedulerEnabled], ['[data-orchestrate-switch="1"]', isOrchestrateEnabled]]){
			expect(read()).toBe(false);
			click(host.querySelector(sel)); await flush();
			expect(read()).toBe(true);
			click(host.querySelector(sel)); await flush();
			expect(read()).toBe(false);
		}
		// 按类别收紧
		expect(host.querySelectorAll('[data-approval-category]').length).toBe(AGENT_APPROVAL_CATEGORIES.length);
		expect(getAgentApprovalCategories().records || 'inherit').toBe('inherit');
		await openSelect(host.querySelector('[data-approval-category="records"] .ant-select-selector'));
		const strict = options().find((o)=>o.textContent.indexOf('每次确认') >= 0);
		expect(strict).toBeTruthy();
		click(strict); await flush();
		expect(getAgentApprovalCategories().records).toBe('on-request');
		await openSelect(host.querySelector('[data-approval-category="records"] .ant-select-selector'));
		click(options().find((o)=>o.textContent.indexOf('跟随总档') >= 0)); await flush();
		expect(getAgentApprovalCategories().records || 'inherit').toBe('inherit');
		// 按工具名禁用(多选)
		expect(host.querySelector('[data-tool-policy="deny"]')).toBeTruthy();
		await openSelect(host.querySelector('[data-tool-policy="deny"] .ant-select-selector'));
		const opt = options().find((o)=>o.textContent.indexOf('create_chart_record') >= 0);
		expect(opt).toBeTruthy();
		click(opt); await flush();
		expect(getToolPolicy().deny).toEqual(['create_chart_record']);
		setAgentEnabled(false);
	});
});

describe('类别面板文案', ()=>{
	let host;
	beforeEach(()=>{ window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });
	test('🔴 四个纯读类别标签写明语义;组标题只写「按类别收紧审批」,读类规则在它的悬停提示里', async ()=>{
		setAgentEnabled(true);
		await act(async ()=>{ ReactDOM.render(<AgentAbilityPanel />, host); await new Promise((r)=>setTimeout(r, 0)); });
		const text = host.textContent || '';
		['查询(只读)', '外部工具(出网)', '反问 / 进度', '界面操作'].forEach((t)=>expect(text).toContain(t));
		const head = Array.from(host.querySelectorAll('[title]')).find((h)=>`${h.textContent || ''}`.trim() === '按类别收紧审批');
		expect(head).toBeTruthy();
		expect(head.getAttribute('title')).toContain('只读=外部不出网');
		expect(host.querySelectorAll('[data-approval-category]').length).toBe(AGENT_APPROVAL_CATEGORIES.length);
	});
});
