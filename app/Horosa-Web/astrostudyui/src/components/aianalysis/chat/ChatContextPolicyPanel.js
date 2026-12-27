// 设置分类「对话上下文策略」(A1a):三预设 + 逐项调整 + 当前模型历史 / 挂载预算估算。
// 纪律:打开进阶页不写键(只读 readContextPolicy 渲染);任何写入只发生在用户改动时,且一律经 writeContextPolicy/clearContextPolicy。
import React from 'react';
import { Select, Button } from 'antd';
import { XQInputNumber, XQRadio, XQSwitch } from '../../xq-ui';
import { readCompactAutoTokens, writeCompactAutoTokens, COMPACT_AUTO_TOKENS_MIN, COMPACT_AUTO_TOKENS_MAX } from '../../../utils/aiChat/compactPrefs';
import { readContextPolicy, writeContextPolicy, clearContextPolicy, subscribeContextPolicy, contextPolicyPresetName, hasStoredContextPolicy, DEFAULT_CONTEXT_POLICY } from '../../../utils/aiChatHistory';
import { PRESET_OPTIONS, FIELD_SPECS, fieldValue, patchForField, presetPatch, budgetText, mountBudgetText, budgetShort, mountBudgetShort, mountBudgetIsFallback } from '../../../utils/aiChat/policyPanel';
import { AdvCard, AdvGroup, AdvRow, AdvStatus, ADV_SECTION_IDS, advStyles as styles } from './AdvCard';

const PRESET_LABEL = { legacy: '不裁', window: '窗口', economy: '经济' };

// 「工具轮…」起的几档另成一组,前面的归历史与挂载
const TOOL_FIELDS_FROM = FIELD_SPECS.findIndex((s)=>s.key === 'traceTurnsFull');
const FIELD_GROUPS = [FIELD_SPECS.slice(0, TOOL_FIELDS_FROM), FIELD_SPECS.slice(TOOL_FIELDS_FROM)];

const isEmpty = (v)=>v === null || v === undefined;
// 默认值写成屏幕上的字
function defaultText(spec){
	const d = fieldValue(DEFAULT_CONTEXT_POLICY, spec.key);
	if(spec.kind === 'select'){ return ((spec.options || []).find((o)=>o.value === d) || {}).label || ''; }
	if(spec.kind === 'bool'){ return d ? '开' : '关'; }
	if(spec.kind === 'intOrNull' && isEmpty(d)){ return '自动'; }
	if(spec.kind === 'intOrInfinity' && (d === Infinity || isEmpty(d))){ return '不限'; }
	return `${d}`;
}

function FieldRow({ spec, policy }){
	const v = fieldValue(policy, spec.key);
	const def = fieldValue(DEFAULT_CONTEXT_POLICY, spec.key);
	const write = (val)=>writeContextPolicy(patchForField(policy, spec.key, val));
	let control = null;
	if(spec.kind === 'select'){
		control = <Select size="small" value={v} options={spec.options} className={styles.wSel} onChange={write} data-policy-field={spec.key} />;
	}else if(spec.kind === 'bool'){
		control = <XQSwitch checked={!!v} onChange={write} checkedChildren="开" unCheckedChildren="关" data-policy-field={spec.key} />;
	}else if(spec.kind === 'intOrInfinity'){
		const unlimited = v === Infinity || isEmpty(v);
		control = (
			<span className={styles.ctl}>
				<XQSwitch checked={unlimited} checkedChildren="不限" unCheckedChildren="限" aria-label={spec.label} onChange={(on)=>write(on ? Infinity : Math.min(spec.max, 4))} data-policy-field={`${spec.key}.unlimited`} />
				{unlimited ? null : <XQInputNumber size="small" min={spec.min} max={spec.max} value={v} aria-label={spec.label} onChange={(n)=>{ if(Number.isFinite(n)){ write(n); } }} className={styles.wNum} data-policy-field={spec.key} />}
			</span>
		);
	}else if(spec.kind === 'intOrNull'){
		control = <XQInputNumber size="small" min={spec.min} max={spec.max} value={isEmpty(v) ? undefined : v} placeholder="自动" onChange={(n)=>write(Number.isFinite(n) ? n : null)} className={styles.wNum} data-policy-field={spec.key} />;
	}else{
		control = <XQInputNumber size="small" min={spec.min} max={spec.max} value={v} onChange={(n)=>{ if(Number.isFinite(n)){ write(n); } }} className={styles.wNum} data-policy-field={spec.key} />;
	}
	const changed = isEmpty(v) ? !isEmpty(def) : v !== def;
	return <AdvRow k={`context.${spec.key}`} label={spec.label} help={spec.help} def={defaultText(spec)} changed={changed} onReset={()=>write(def)}>{control}</AdvRow>;
}

export default function ChatContextPolicyPanel({ model, numCtx }){
	const [policy, setPolicy] = React.useState(()=>readContextPolicy());
	const [autoTokens, setAutoTokens] = React.useState(()=>readCompactAutoTokens());   // 压缩提醒阈值(uiPrefs;缺省空=不提醒)
	React.useEffect(()=>subscribeContextPolicy((p)=>setPolicy(p)), []);
	const preset = contextPolicyPresetName(policy);
	// 缺省=窗口(键不存在):状态标「缺省」、「恢复现状」无可恢复 → 禁用;键存在(含用户明确选的窗口档)才可恢复
	const stored = hasStoredContextPolicy();
	const status = !stored
		? <AdvStatus>缺省·{PRESET_LABEL[preset] || preset}</AdvStatus>
		: <AdvStatus on>{preset === 'custom' ? '自定义' : PRESET_LABEL[preset] || preset}</AdvStatus>;
	const writeAuto = (n)=>setAutoTokens(writeCompactAutoTokens(n));
	return (
		<AdvCard id={ADV_SECTION_IDS.context} title="对话上下文策略" status={status}
			tip="每轮把多少历史与工具动作发给模型。缺省=窗口(按模型窗口裁历史，治历史双发)；「不裁」为旧版行为；「经济」再省 token、更吃上游缓存；随时可恢复。"
			about={{ label: '预设', options: PRESET_OPTIONS, def: PRESET_LABEL.window }}
			actions={<Button size="small" data-policy-restore="1" onClick={()=>clearContextPolicy()} disabled={!stored}>恢复现状</Button>}
			data-chat-context-policy-panel="1" data-preset={preset}>
			<AdvGroup>
				<AdvRow k="context.preset" label="预设" options={PRESET_OPTIONS} def={PRESET_LABEL.window}>
					<XQRadio.Group className={styles.segment} size="small" value={preset === 'custom' ? undefined : preset} data-policy-preset="1" onChange={(e)=>{ const patch = presetPatch(e.target.value); if(patch){ writeContextPolicy(patch); } }}>
						{PRESET_OPTIONS.map((o)=>(<XQRadio.Button key={o.value} value={o.value} title={o.help}>{o.label}</XQRadio.Button>))}
					</XQRadio.Group>
				</AdvRow>
				{/* [Windows #80] 挂载预算与历史预算是两套(前者按字数管命盘/技法快照,后者按 token 管真消息),各自显示实算值 */}
				<AdvRow k="context.historyBudget" label="历史预算" help={budgetText(policy, model, numCtx)} hint={policy.historyMode !== 'window' ? '每轮都发全部历史，最费 token' : undefined}>
					<span className={styles.rowValue} data-policy-budget="1">{budgetShort(policy, model, numCtx)}</span>
				</AdvRow>
				<AdvRow k="context.mountBudget" label="挂载预算" help={mountBudgetText(policy, model, numCtx)} hint={mountBudgetIsFallback(policy, model, numCtx) ? '没收录这个模型的窗口大小；内容被裁时，把「挂载字数预算」填大' : undefined}>
					<span className={styles.rowValue} data-policy-mount-budget="1">{mountBudgetShort(policy, model, numCtx)}</span>
				</AdvRow>
				<AdvRow k="context.compactAutoTokens" label="压缩提醒阈值" help="保留历史 ≥ 这么多 token 时，状态栏提示你 /compact(每会话一次)；空=不提醒；绝不自动压缩" def="不提醒" changed={autoTokens !== null} onReset={()=>writeAuto(null)} data-compact-suggest-row="1">
					<XQInputNumber size="small" min={COMPACT_AUTO_TOKENS_MIN} max={COMPACT_AUTO_TOKENS_MAX} step={1000} value={autoTokens === null ? undefined : autoTokens} placeholder="不提醒" onChange={writeAuto} className={styles.wNum} data-policy-field="compactAutoTokens" />
				</AdvRow>
			</AdvGroup>
			<AdvGroup title="逐项调整" titleProps={{ 'data-policy-fields-header': '1' }}>
				{FIELD_GROUPS[0].map((spec)=>(<FieldRow key={spec.key} spec={spec} policy={policy} />))}
			</AdvGroup>
			<AdvGroup title="工具回放">
				{FIELD_GROUPS[1].map((spec)=>(<FieldRow key={spec.key} spec={spec} policy={policy} />))}
			</AdvGroup>
		</AdvCard>
	);
}
