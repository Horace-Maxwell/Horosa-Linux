// AI 助手·行动能力设置(挂在 AI 分析「进阶」页末尾):总开关(默认关)一行,下面是
// 审批三档 / 信任的档案 / 按类别收紧 / 按工具名放行禁用 / 目标·定时·编排三子开关 / 重新探测模型工具能力,
// 再往下五个子分类(本机 MCP 服务 · 外部服务器 · 联网检索 · 自动规则 · 动作账本)各自成一节。
// 总开关关着时这些行都还在、整体变灰不能点;由开→关时同步关掉外部智能体服务(壳侧命令不可用时静默)。
import React from 'react';
import { Button, Select, message } from 'antd';
import { XQRadio, XQSwitch } from '../xq-ui';
import {
	isAgentEnabled, setAgentEnabled, getAgentApprovalMode, setAgentApprovalMode, subscribeAgentPrefs,
	getAgentApprovalCategories, setAgentApprovalCategory, getTrustedRecords, setTrustedRecords, AGENT_APPROVAL_CATEGORIES, getToolPolicy, setToolPolicy,
	isGoalEnabled, setGoalEnabled, isSchedulerEnabled, setSchedulerEnabled, isOrchestrateEnabled, setOrchestrateEnabled } from '../../utils/aiAgent/prefs';
import { resetToolCapabilities } from '../../utils/aiAgent/caps';
import { registerBuiltinTools, listTools, listToolNameOptions } from '../../utils/aiTools';
import { agentAbilityCopy } from '../../utils/aiTools/abilityCopy';
import { UNDO_EXEMPT } from '../../utils/aiTools/catalog';
import { toolLabel } from '../../utils/aiTools/labels';
import { desktopSetAgentEnabled, desktopSetSchedulerEnabled } from '../../utils/aiAnalysisDesktop';
import ExternalAgentPanel from './ExternalAgentPanel';
import ExternalServersPanel from './ExternalServersPanel';
import WebSearchPanel from './WebSearchPanel';
import AutomationRulesPanel from './AutomationRulesPanel';
import ActionLedgerPanel from './ActionLedgerPanel';
import { AdvCard, AdvGate, AdvGroup, AdvRow, AdvStatus, AdvSwitchRow, ADV_SECTION_IDS, advStyles as styles } from './chat/AdvCard';
import { openTaskCenter } from './TaskCenterBell';
import { scriptFilterBy } from '../../utils/scriptMode';

// 总开关文案从目录派生(abilityCopy 单源;手册同句由合同测试锁定):此前手写停在批五前四项,新工具进目录后文案继续撒谎
export function agentAbilityCopyText(){
	try{ registerBuiltinTools(); }catch(e){ /* 幂等 */ }
	return `开启后，${agentAbilityCopy(listTools())}。默认关闭。`;
}
// 四个纯读类别(查询/外部/反问/界面)只认显式设置:每次确认=每次调用先问;只读=外部不出网·反问不弹·界面不动(查询照常)
const CATEGORY_LABELS = { records: '建档(命盘/事盘)', settings: '改设置', workspace: '载入工作区', tasks: '任务', query: '查询(只读)', external: '外部工具(出网)', interactive: '反问 / 进度', ui: '界面操作' };
// 类别只能比总档更严(approvalPolicy 取秩更高者):「全自动」秩 0 在任何总档下都等于「跟随总档」→ 撤下无效档
const CATEGORY_MODE_OPTIONS = [
	{ value: 'inherit', label: '跟随总档' }, { value: 'on-request', label: '每次确认' }, { value: 'read-only', label: '只读' },
];
// 右栏:总开关打开后 AI 能做的写入,按类别分行列出(与 agentAbilityCopyText 同一份目录,不另写一份清单)
function abilityOptions(){
	const defs = listTools().filter((d)=>d && d.origin !== 'external');
	const names = (list)=>list.map((d)=>toolLabel(d.name)).join('、');
	const writes = defs.filter((d)=>d.level === 'additive');
	const cats = ['records', 'settings', 'workspace', 'tasks'];
	const rows = cats.map((c)=>({ label: CATEGORY_LABELS[c], help: names(writes.filter((d)=>(d.category || 'query') === c)) }));
	rows.push({ label: '其他', help: names(writes.filter((d)=>cats.indexOf(d.category || 'query') < 0)) });
	rows.push({ label: CATEGORY_LABELS.ui, help: names(defs.filter((d)=>d.level === 'read' && d.category === 'ui')) });
	rows.push({ label: '不能一键撤销', help: names(writes.filter((d)=>Object.prototype.hasOwnProperty.call(UNDO_EXEMPT, d.name))) });
	return rows.filter((r)=>r.help);
}
const CATEGORY_RULE = '写入类只能比总档更严；查询/外部/反问/界面四类只认显式设置：每次确认=每次调用先问，只读=外部不出网·反问不弹·界面不动，查询照常';

export default function AgentAbilityPanel(){
	const [enabled, setEnabled] = React.useState(()=>isAgentEnabled());
	const [approval, setApproval] = React.useState(()=>getAgentApprovalMode());
	const [categories, setCategories] = React.useState(()=>getAgentApprovalCategories());
	const [trusted, setTrusted] = React.useState(()=>getTrustedRecords());
	const [toolPolicy, setToolPolicyState] = React.useState(()=>getToolPolicy());
	const [toolOpts, setToolOpts] = React.useState(null);
	const [charts, setCharts] = React.useState(null);
	const [goalOn, setGoalOn] = React.useState(()=>isGoalEnabled());
	const [schedOn, setSchedOn] = React.useState(()=>isSchedulerEnabled());
	const [orchOn, setOrchOn] = React.useState(()=>isOrchestrateEnabled());
	React.useEffect(()=>subscribeAgentPrefs((d)=>{
		setEnabled(!!(d && d.enabled));
		setApproval(d && d.approval ? d.approval : 'never');
		if(d && d.categories){ setCategories(d.categories); }
		if(d && Array.isArray(d.trustedRecords)){ setTrusted(d.trustedRecords); }
		if(d && d.toolPolicy){ setToolPolicyState(d.toolPolicy); }
		// 三个子开关此前只在挂载时读一次:另一窗口改了键(storage 事件 → 本窗口重发偏好事件)显示仍陈旧
		setGoalOn(isGoalEnabled()); setSchedOn(isSchedulerEnabled()); setOrchOn(isOrchestrateEnabled());
	}), []);
	async function toggle(on){
		setAgentEnabled(on);
		setEnabled(!!on);
		try{ await desktopSetAgentEnabled(!!on); }catch(e){ /* 非桌面壳/旧壳:静默 */ }
		// 关总开关只停服(壳按 agent_enabled && mcp_server_enabled 判停)不再把「本机 MCP 服务」子偏好永久置关 —— 重开总开关时子偏好原样恢复
	}

	// 信任档案候选:惰性载入命盘列表(设置面首帧不碰数据层)
	const chartsSeq = React.useRef(0);   // 0 = 还没取过;离开本页时加一,迟到的结果不再写
	React.useEffect(()=>()=>{ chartsSeq.current += 1; }, []);
	const loadCharts = React.useCallback(async ()=>{
		if(chartsSeq.current > 0){ return; }
		const seq = chartsSeq.current + 1;
		chartsSeq.current = seq;
		try{
			const mod = await import('../../utils/localcharts');
			const list = (mod.listLocalCharts({ includeArchived: false }) || []).slice(0, 200).map((r)=>({ value: r.cid, label: `${r.name || '未命名'}${r.birth ? ` · ${r.birth}` : ''}` }));
			if(seq !== chartsSeq.current){ return; }
			setCharts(list);
		}catch(e){ if(seq === chartsSeq.current){ setCharts([]); } }
	}, []);
	const loadTools = React.useCallback(()=>{ if(toolOpts === null){ setToolOpts(listToolNameOptions()); } }, [toolOpts]);
	// 两份名单平时点开下拉才取;已经设过的要显名字,一进来就取
	const hasToolPolicy = toolPolicy.deny.length + toolPolicy.allow.length > 0;
	const hasTrusted = trusted.length > 0;
	React.useEffect(()=>{ if(enabled && hasToolPolicy){ loadTools(); } }, [enabled, hasToolPolicy, loadTools]);
	React.useEffect(()=>{ if(enabled && hasTrusted){ loadCharts(); } }, [enabled, hasTrusted, loadCharts]);

	const ability = React.useMemo(()=>{ agentAbilityCopyText(); return { label: '启用行动能力', help: '在你明确要求时才动手，做过的都记在动作账本里', options: abilityOptions(), def: '关' }; }, []);
	const saveApproval = (v)=>{ setAgentApprovalMode(v); setApproval(v); };
	const saveCategory = (c, v)=>{ setAgentApprovalCategory(c, v); setCategories((prev)=>({ ...prev, [c]: v })); };
	const approvalHelp = '全自动=直接执行但每个动作可撤销；每次确认=写入前弹审批；只读=禁止一切写入。只约束应用内(对话 / 任务 / 自动化)的调用；外部客户端(本机 MCP 服务)另有独立审批档，见下方「本机 MCP 服务」。';
	return (
		<div className={styles.sections} data-agent-ability-panel="1">
			<AdvCard id={ADV_SECTION_IDS.agent} title="AI 助手行动能力" status={enabled ? <AdvStatus on>已开启</AdvStatus> : <AdvStatus>默认关闭</AdvStatus>}
				tip={agentAbilityCopyText()} about={ability}>
				<AdvGroup>
					<AdvRow k="agent.master" label="启用行动能力" hint="AI 可以替你建档、改设置、建任务，写入只增不删" help={ability.help} options={ability.options} def="关">
						<XQSwitch checked={enabled} data-agent-master-switch="1" onChange={(v)=>{ toggle(v); }} checkedChildren="开" unCheckedChildren="关" />
					</AdvRow>
				</AdvGroup>
				<AdvGate off={!enabled}>
					<AdvGroup title="审批">
						<AdvRow k="agent.approval" label="写入动作审批" hint="外部程序的审批在「本机 MCP 服务」里另设" help={approvalHelp} def="全自动(可撤销)" changed={approval !== 'never'} onReset={()=>saveApproval('never')}>
							<XQRadio.Group className={styles.segment} size="small" value={approval} data-approval-mode="1" onChange={(e)=>saveApproval(e.target.value)}>
								<XQRadio.Button value="never">全自动(可撤销)</XQRadio.Button>
								<XQRadio.Button value="on-request">每次确认</XQRadio.Button>
								<XQRadio.Button value="read-only">只读(禁写)</XQRadio.Button>
							</XQRadio.Group>
						</AdvRow>
						<AdvRow k="agent.trust" label="信任的档案" help="载入/查询免逐次确认；建档与改设置永不因信任放行" changed={hasTrusted} onReset={()=>setTrusted(setTrustedRecords([]))}>
							<Select filterOption={scriptFilterBy('label')} mode="multiple" size="small" className={styles.wText} placeholder="选择命盘" value={trusted}
								options={charts || []} loading={charts === null && hasTrusted} notFoundContent={charts === null ? '载入中…' : undefined} showSearch optionFilterProp="label" maxTagCount={6} data-trust-records="1"
								onDropdownVisibleChange={(v)=>{ if(v){ loadCharts(); } }}
								onChange={(v)=>{ setTrusted(setTrustedRecords(v)); }} />
						</AdvRow>
					</AdvGroup>
					<AdvGroup title="按类别收紧审批" titleProps={{ title: CATEGORY_RULE }}>
						{AGENT_APPROVAL_CATEGORIES.map((c)=>(
							<AdvRow key={c} k="agent.category" label={CATEGORY_LABELS[c] || c} help={CATEGORY_RULE} def="跟随总档" changed={(categories[c] || 'inherit') !== 'inherit'} onReset={()=>saveCategory(c, 'inherit')}>
								<Select size="small" value={categories[c] || 'inherit'} options={CATEGORY_MODE_OPTIONS} className={styles.wSel} data-approval-category={c} onChange={(v)=>saveCategory(c, v)} />
							</AdvRow>
						))}
					</AdvGroup>
					<AdvGroup title="按工具名放行 / 禁用">
						<AdvRow k="agent.deny" label="禁用" help="任何档位都不执行、不进工具目录" changed={toolPolicy.deny.length > 0} onReset={()=>setToolPolicyState(setToolPolicy({ deny: [] }))}>
							<Select filterOption={scriptFilterBy('label')} mode="multiple" size="small" className={styles.wText} placeholder="选工具(禁用优先于放行)" value={toolPolicy.deny} options={toolOpts || []} showSearch optionFilterProp="label" maxTagCount={6} data-tool-policy="deny"
								onDropdownVisibleChange={(v)=>{ if(v){ loadTools(); } }}
								onChange={(v)=>{ setToolPolicyState(setToolPolicy({ deny: v })); }} />
						</AdvRow>
						<AdvRow k="agent.allow" label="放行" help="写入类免逐次确认，只读档仍拒" changed={toolPolicy.allow.length > 0} onReset={()=>setToolPolicyState(setToolPolicy({ allow: [] }))}>
							<Select filterOption={scriptFilterBy('label')} mode="multiple" size="small" className={styles.wText} placeholder="选写入类工具" value={toolPolicy.allow} options={toolOpts || []} showSearch optionFilterProp="label" maxTagCount={6} data-tool-policy="allow"
								onDropdownVisibleChange={(v)=>{ if(v){ loadTools(); } }}
								onChange={(v)=>{ setToolPolicyState(setToolPolicy({ allow: v })); }} />
						</AdvRow>
					</AdvGroup>
					<AdvGroup title="任务">
						{/* 任务中心直达按钮:这一行与定时任务行各一个(输入框 /任务 同效) */}
						<AdvRow k="agent.goal" label="目标任务" help="开启后 AI 可把多步长活建成目标任务在任务中心自动逐轮推进(每轮自检；预算四维封顶；写入按审批档；可暂停/纠偏/取消)。">
							<span className={styles.ctl}>
								<Button size="small" data-open-task-center="goal" title="新建目标 / 看进度" onClick={()=>{ openTaskCenter(); }}>打开任务中心</Button>
								<XQSwitch checked={goalOn} data-goal-switch="1" aria-label="目标任务" onChange={(v)=>{ setGoalEnabled(!!v); setGoalOn(!!v); }} checkedChildren="开" unCheckedChildren="关" />
							</span>
						</AdvRow>
						<AdvRow k="agent.scheduler" label="定时任务" help="开启后可在任务中心「新建定时」(每日简报/每月月运/自定义提示词/择日到期提醒)，AI 也可替你排期(可撤销)；壳 60 秒心跳，错过按策略补跑。">
							<span className={styles.ctl}>
								<Button size="small" data-open-task-center="scheduler" title="新建定时 / 看下次运行" onClick={()=>{ openTaskCenter(); }}>打开任务中心</Button>
								<XQSwitch checked={schedOn} data-scheduler-switch="1" aria-label="定时任务" onChange={(v)=>{ setSchedulerEnabled(!!v); setSchedOn(!!v); desktopSetSchedulerEnabled(!!v).catch(()=>{}); }} checkedChildren="开" unCheckedChildren="关" />
							</span>
						</AdvRow>
						<AdvSwitchRow k="agent.orchestrate" title="多技法并行分析" desc="在输入框打 /编排 加问题来用" tip="开启后输入 /编排 问题：先拆成最多 4 个「技法 × 子问题」，每个子任务只挂该技法的排盘数据、只读不写，末轮汇总并标出分歧。"
							checked={orchOn} control={<XQSwitch checked={orchOn} data-orchestrate-switch="1" onChange={(v)=>{ setOrchestrateEnabled(!!v); setOrchOn(!!v); }} checkedChildren="开" unCheckedChildren="关" />} />
					</AdvGroup>
					<AdvGroup title="重置">
						<AdvRow k="agent.caps" label="工具能力记忆" help="应用会记住每个模型支不支持原生工具调用；换了模型版本或接口后，可清空让下次对话重新探测。">
							<Button size="small" data-caps-reset="1" onClick={()=>{ resetToolCapabilities(); message.success('已清空模型工具能力记忆，下次对话重新探测'); }}>重新探测模型工具能力</Button>
						</AdvRow>
					</AdvGroup>
				</AdvGate>
			</AdvCard>
			<AdvGate off={!enabled}>
				<ExternalAgentPanel />
				<ExternalServersPanel />
				<WebSearchPanel />
				<AutomationRulesPanel />
			</AdvGate>
			{/* 账本不受总闸管:关掉行动能力之后,做过的动作仍要撤得回来 */}
			<ActionLedgerPanel />
		</div>
	);
}
