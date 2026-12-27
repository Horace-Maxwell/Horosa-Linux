// 自动化规则(P4;默认关、默认零规则;「进阶」页子分类):「当 X 发生,自动做 Y」。左边规则清单,右栏新建 / 编辑一条。
// 四道防失控在引擎里(总开关 / 深度守卫 / 每事件三条 / 每条冷却);面板只负责编辑与开关;总开关关着也能先把规则写好。
import React from 'react';
import { Button, Input, Select, message } from 'antd';
import { XQInputNumber, XQSwitch } from '../xq-ui';
import XQIcon from '../xq-icons';
import { isAutomationEnabled, setAutomationEnabled, subscribeAgentPrefs } from '../../utils/aiAgent/prefs';
import { AUTOMATION_EVENTS } from '../../utils/aiAgent/automation/events';
import { actionTypesForEvent } from '../../utils/aiAgent/automation/actions';
import { listToolNameOptions } from '../../utils/aiTools';
import { toolLabel } from '../../utils/aiTools/labels';
import { listRules, saveRule, removeRule, RULE_COOLDOWN_DEFAULT_MS, RULES_MAX } from '../../utils/aiAgent/automation/ruleStore';
import { MAX_CHAIN_DEPTH, MAX_RULES_PER_EVENT } from '../../utils/aiAgent/automation/engine';   // 文案数字与引擎常量同源
import { useKeptForm } from '../../utils/keptForm';
import { AdvBlock, AdvCard, AdvEditor, AdvField, AdvGroup, AdvItem, AdvStatus, AdvSwitchRow, ADV_SECTION_IDS, advStyles as styles } from './chat/AdvCard';
import { scriptFilterBy } from '../../utils/scriptMode';

const EVENT_LABELS = {
	'app.start': '软件启动',
	'record.saved': '存了命盘或事盘',
	'turn.end': '一轮对话结束(对话页)',
	'tool.before': 'AI 要执行某工具之前(可拒绝)',
	'tool.after': 'AI 做了写入',
	'task.done': '任务完成',
};
const ACTION_LABELS = {
	'select-source': '把这个档设为当前分析源',
	'start-brief': '自动生成一份简报',
	'archive-idle-conversations': '归档很久没动的对话',
	'deny': '拒绝执行(只对「执行某工具之前」生效)',
	'notify-script': '运行我的通知脚本(桌面版；先在「本机 MCP 服务」里打开「通知脚本钩」)',
};
// 编辑时的动作初值:存档动作在当前事件上不可选(此版本没有 / 配不上)→ 落到该事件第一个可选动作,不把裸键塞进下拉
function editableActionType(r){
	const t = `${((r && r.actions && r.actions[0]) || {}).type || ''}`;
	const ok = actionTypesForEvent(r && r.event);
	return ok.indexOf(t) >= 0 ? t : (ok[0] || 'select-source');
}
const EMPTY = { name: '', event: 'record.saved', actionType: 'select-source', enabled: true, cooldownMs: RULE_COOLDOWN_DEFAULT_MS, matchKind: '', days: 30, matchToolName: '' };

export default function AutomationRulesPanel(){
	const [on, setOn] = React.useState(()=>isAutomationEnabled());
	React.useEffect(()=>subscribeAgentPrefs(()=>setOn(isAutomationEnabled())), []);   // 跨窗口改键后重读(此前只挂载时读一次)
	const [rows, setRows] = React.useState([]);
	const { form, open: openForm, change: setForm, close: closeForm, drop: dropForm, patch: patchForm } = useKeptForm((f)=>f.id || '');
	const [busy, setBusy] = React.useState(false);

	const reload = React.useCallback(async ()=>{ setRows(await listRules()); }, []);
	React.useEffect(()=>{ reload().catch(()=>{}); }, [reload]);
	// 此版本不会触发的规则(listRules 已标 wontFire 并排在最后)不算启用;它们仍计入 RULES_MAX(存储上限)
	const enabledCount = rows.filter((r)=>r && r.enabled && !r.wontFire).length;
	const idleCount = rows.filter((r)=>r && r.wontFire).length;
	const nav = on ? { on: true, tone: enabledCount ? 'good' : undefined, text: rows.length ? `${enabledCount}/${rows.length} 条启用` : '没有规则' } : { text: rows.length ? `关 · ${rows.length} 条待用` : '关' };

	async function save(){
		if(!form){ return; }
		setBusy(true);
		try{
			const action = { type: form.actionType };
			if(form.actionType === 'archive-idle-conversations'){ action.days = form.days; }
			await saveRule({ id: form.id, name: form.name || `${EVENT_LABELS[form.event] || form.event} → ${ACTION_LABELS[form.actionType] || form.actionType}`,
				event: form.event, enabled: form.enabled !== false, cooldownMs: form.cooldownMs,
				// kind 与 toolName 同样按事件守卫:此前先挑「只有命盘」再改事件,隐藏的 matchKind 仍写进 match →
				//   其余事件载荷无 kind(task.done 的 kind 是任务类别)→ 规则永不匹配(含「拒绝执行」安全规则)
				match: { ...(form.event === 'record.saved' && form.matchKind ? { kind: form.matchKind } : {}), ...(form.event === 'tool.before' && form.matchToolName ? { toolName: form.matchToolName } : {}) }, actions: [action] });
			message.success('已保存');
			closeForm(); await reload();
		}catch(e){ message.error(`保存失败：${(e && e.message) || e}`); }
		finally{ setBusy(false); }
	}

	// 此版本没有的事件 / 动作:界面只写一句中文说明,原始名放悬停提示(清单里不露内部事件名)
	const whenOf = (r)=>(r.orphanEvent ? <span data-rule-orphan-event="1" title={`${r.orphanEvent}`}>(此版本没有的事件，不会触发，可删)</span>
		: r.event === 'tool.before' && r.match && r.match.toolName ? `AI 要执行「${toolLabel(r.match.toolName)}」之前(可拒绝)` : `${EVENT_LABELS[r.event] || r.event}${r.match && r.match.kind ? `(仅${r.match.kind === 'chart' ? '命盘' : '事盘'})` : ''}`);
	const doOf = (r)=>{
		const list = Array.isArray(r.actions) ? r.actions : [];
		if(!list.length){ return '—'; }
		const labelOf = (x)=>(x && Object.prototype.hasOwnProperty.call(ACTION_LABELS, x.type) ? ACTION_LABELS[x.type] : '');
		const unknown = list.filter((x)=>!labelOf(x)).map((x)=>`${(x && x.type) || ''}`);
		const text = list.map((x)=>labelOf(x) || '(此版本没有的动作)').join('、');
		return unknown.length ? <span data-rule-orphan-action="1" title={unknown.join('、')}>{text}</span> : text;
	};
	// 名字留空时自动取「当 → 就」:这一句已经写在名字里,下面只剩冷却
	const metaOf = (r)=>{
		const w = whenOf(r); const d = doOf(r); const cool = r.cooldownMs ? `冷却 ${Math.round(r.cooldownMs / 1000)} 秒` : '不冷却';
		return typeof w === 'string' && typeof d === 'string' && r.name === `${w} → ${d}` ? cool : <>{w} → {d} · {cool}</>;
	};
	const edit = (r)=>openForm({ id: r.id, name: r.name, event: r.event, actionType: editableActionType(r), enabled: r.enabled, cooldownMs: r.cooldownMs, matchKind: (r.match || {}).kind || '', matchToolName: (r.match || {}).toolName || '', days: (r.actions[0] || {}).days || 30 });
	async function toggleRule(r){
		try{ await saveRule({ ...r, enabled: !r.enabled }); patchForm(r.id, { enabled: !r.enabled }); }catch(e){ message.error(`${r.enabled ? '停用' : '启用'}失败：${(e && e.message) || e}`); }
		await reload();
	}
	async function dropRule(r){
		dropForm(r.id);   // 正开着编辑的就是它:先收起,免得删完还能再存回来
		await removeRule(r.id);
		await reload();
	}
	// 切换事件清掉不适用的匹配项;动作只列这个事件上可达的
	const setEvent = (v)=>{ const okTypes = actionTypesForEvent(v); setForm({ ...form, event: v, ...(okTypes.indexOf(form.actionType) < 0 ? { actionType: okTypes[0] || '' } : {}), ...(v !== 'record.saved' ? { matchKind: '' } : {}), ...(v !== 'tool.before' ? { matchToolName: '' } : {}) }); };
	const help = `「当 X 发生，自动做 Y」。规则全部你自己设，默认一条都没有；规则触发的动作最多再连带一层规则(链深 ${MAX_CHAIN_DEPTH}，不会无限连锁)，每个事件最多触发 ${MAX_RULES_PER_EVENT} 条，每条有冷却。`;
	const aside = form ? (
		<AdvEditor data-rule-modal="1" title={form.id ? '编辑规则' : '新建规则'} onClose={closeForm}
			foot={(
				<>
					<Button size="small" type="primary" loading={busy} data-rule-save="1" onClick={save}>保存</Button>
					<Button size="small" onClick={closeForm}>取消</Button>
				</>
			)}>
			<AdvField label="名称"><Input size="small" data-rule-name="1" value={form.name} onChange={(e)=>setForm({ ...form, name: e.target.value })} placeholder="留空自动生成" /></AdvField>
			<AdvField label="当"><Select size="small" value={form.event} data-rule-event="1" onChange={setEvent} options={AUTOMATION_EVENTS.map((e)=>({ value: e, label: EVENT_LABELS[e] || e }))} /></AdvField>
			{form.event === 'tool.before' ? (
				<AdvField label="只对工具"><Select filterOption={scriptFilterBy('label')} size="small" value={form.matchToolName} onChange={(v)=>setForm({ ...form, matchToolName: v })} showSearch optionFilterProp="label" data-rule-tool-name="1"
					options={[{ value: '', label: '任何工具' }].concat(listToolNameOptions())} /></AdvField>
			) : null}
			{form.event === 'record.saved' ? (
				<AdvField label="只在"><Select size="small" value={form.matchKind} data-rule-kind="1" onChange={(v)=>setForm({ ...form, matchKind: v })} options={[{ value: '', label: '命盘或事盘都算' }, { value: 'chart', label: '只有命盘' }, { value: 'case', label: '只有事盘' }]} /></AdvField>
			) : null}
			<AdvField label="就"><Select size="small" value={form.actionType} data-rule-action="1" onChange={(v)=>setForm({ ...form, actionType: v })} options={actionTypesForEvent(form.event).map((t)=>({ value: t, label: ACTION_LABELS[t] || t }))} /></AdvField>
			{form.actionType === 'archive-idle-conversations' ? (
				<AdvField inline label="多久没动算「久」"><XQInputNumber size="small" min={1} max={365} className={styles.wTiny} value={form.days} data-rule-days="1" onChange={(v)=>setForm({ ...form, days: v })} addonAfter="天" /></AdvField>
			) : null}
			<AdvField inline label="冷却" hint="0 = 不冷却"><XQInputNumber size="small" min={0} max={86400} className={styles.wTiny} value={Math.round((form.cooldownMs || 0) / 1000)} data-rule-cooldown="1" onChange={(v)=>setForm({ ...form, cooldownMs: Math.max(0, Number(v) || 0) * 1000 })} addonAfter="秒" /></AdvField>
			<AdvField inline label="启用"><XQSwitch checked={form.enabled !== false} data-rule-enabled="1" onChange={(v)=>setForm({ ...form, enabled: v })} checkedChildren="开" unCheckedChildren="关" /></AdvField>
		</AdvEditor>
	) : null;

	return (
		<AdvCard id={ADV_SECTION_IDS.agentRules} title="自动规则" status={<AdvStatus on={nav.on} tone={nav.tone}>{nav.text}</AdvStatus>} nav={nav}
			tip="当 X 发生，自动做 Y" about={{ label: '自动规则', help }} aside={aside} asideKey={form ? `edit:${form.id || ''}` : ''}
			data-automation-rules="1">
			<AdvGroup>
				<AdvSwitchRow k="rules.switch" title="启用自动规则" tip={help} checked={on}
					control={<XQSwitch checked={on} data-automation-switch="1" onChange={(v)=>{ setAutomationEnabled(!!v); setOn(!!v); }} checkedChildren="开" unCheckedChildren="关" />} />
			</AdvGroup>
			<AdvGroup title="规则" extra={<Button size="small" type="text" icon={<XQIcon name="refresh" />} data-rule-refresh="1" onClick={()=>reload()}>刷新</Button>}>
				{rows.map((r)=>(
					<AdvItem key={r.id} data-rule-row={r.id} name={r.name} selected={!!(form && form.id === r.id)} onSelect={r.orphanEvent ? undefined : ()=>edit(r)}
						tags={r.wontFire ? (
							<>
								<AdvStatus tone="warn" data-rule-wontfire={r.wontFire.code} title={r.wontFire.reason}>此版本不会触发</AdvStatus>
								<span className={styles.soft} data-rule-wontfire-reason="1">{r.wontFire.reason}</span>
							</>
						) : null}
						meta={metaOf(r)}
						ops={(
							<>
								{/* 事件此版本没有 → 只能删;其余「不会触发」(动作没有 / 配不上)可编辑改好,启停无意义 */}
								<Button size="small" data-rule-edit={r.id} disabled={!!r.orphanEvent || undefined} title={r.orphanEvent ? '此版本没有这个事件，只能删除' : undefined} onClick={()=>edit(r)}>编辑</Button>
								<Button size="small" danger data-rule-delete={r.id} onClick={()=>dropRule(r)}>删除</Button>
								<XQSwitch checked={!!r.enabled} aria-label={r.name} data-rule-toggle={r.id} disabled={!!r.wontFire || undefined} title={r.orphanEvent ? '此版本没有这个事件，只能删除' : (r.wontFire ? `${r.wontFire.reason}；改好动作或删除` : undefined)} onChange={()=>toggleRule(r)} checkedChildren="开" unCheckedChildren="关" />
							</>
						)} />
				))}
				<AdvBlock k="rules.add" search={['新建规则', '还没有规则']} className={styles.addRow}>
					<Button size="small" type={rows.length ? 'default' : 'primary'} icon={<XQIcon name="plus" />} data-rule-new="1" onClick={()=>openForm({ ...EMPTY })}>新建规则</Button>
					{idleCount ? <span className={styles.soft} data-rule-wontfire-hint="1">有 {idleCount} 条此版本不会触发的规则(排在最后，原因见各行)；它们仍占 {RULES_MAX} 条上限里的名额，可删</span> : null}
				</AdvBlock>
			</AdvGroup>
		</AdvCard>
	);
}
