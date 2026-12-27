// 设置分类「按任务用模型」(C4):七槽 × (模型 / 思考档 / 推理档 / 温度 / 输出上限),留空=跟随当前模型 / 全局档。
// 纪律:打开进阶页不写键;只在用户改动时经 writeModelRoutes / writeRouteOptions 写;「全部清空」即删键(与从未设置同形)。
// 主从:左边一槽一行(选模型 + 已改动的细项摘要 + 恢复跟随),点开哪一槽,右栏就是那一槽的四项细调;
//        七槽的细调都一直挂着、只露选中的那一份(换槽不丢正在输入的字,自动化也按锚直接拿得到)。
import React from 'react';
import { Select, Button, Input, message } from 'antd';
import { XQInputNumber } from '../../xq-ui';
import XQIcon from '../../xq-icons';
import { ROUTE_SLOTS, ROUTE_SLOT_META, readModelRoutes, writeModelRoutes, clearModelRoutes, subscribeModelRoutes, hasAnyRoute, readRouteOptions, writeRouteOptions, clearRouteOptions, subscribeRouteOptions, hasAnyRouteOption, ROUTE_EFFORTS, ROUTE_TEMPERATURE_MAX, ROUTE_MAX_TOKENS_MAX, readRouteProfiles, subscribeRouteProfiles, saveRouteProfile, applyRouteProfile, removeRouteProfile, clearActiveRouteProfile, isRouteProfileDirty, ROUTE_PROFILE_NAME_MAX } from '../../../utils/aiModelRouting';
import { encodeModelSelection, THINKING_LEVELS } from '../../../utils/aiAnalysisProviders';
import { AdvCard, AdvEditor, AdvField, AdvGroup, AdvItem, AdvRow, AdvStatus, ADV_SECTION_IDS, advStyles as styles } from './AdvCard';
import { scriptFilterBy } from '../../../utils/scriptMode';

const ROUTE_HEADERS = ['任务槽', '模型'];
const has = (v)=>v !== undefined && v !== null && v !== '';

function chatModelsOf(profile){
	const out = [];
	const push = (m)=>{ const t = `${m == null ? '' : m}`.trim(); if(t && out.indexOf(t) < 0){ out.push(t); } };
	(profile.chatModelIds || []).forEach(push);
	(profile.manualModels || []).forEach(push);
	(profile.models || []).forEach(push);
	return out;
}

export function buildRouteOptions(providerProfiles){
	const result = [];
	(providerProfiles || []).forEach((profile)=>{
		if(!profile || profile.enabled === false){ return; }
		chatModelsOf(profile).forEach((model)=>{ result.push({ value: encodeModelSelection(profile.id, model), label: `${profile.name || '未命名配置'} / ${model}` }); });
	});
	return result;
}

export default function ChatModelRoutesPanel({ providerProfiles }){
	const [routes, setRoutes] = React.useState(()=>readModelRoutes());
	React.useEffect(()=>subscribeModelRoutes((r)=>setRoutes(r)), []);
	const [routeOptions, setRouteOptions] = React.useState(()=>readRouteOptions());   // 按槽思考档
	React.useEffect(()=>subscribeRouteOptions(setRouteOptions), []);
	const options = React.useMemo(()=>buildRouteOptions(providerProfiles), [providerProfiles]);
	const thinkingOptions = React.useMemo(()=>THINKING_LEVELS.map((t)=>({ value: t.value, label: `思考·${t.label}` })), []);
	// 具名方案:另存为 / 切换 / 删除;active 空=现状
	const [profiles, setProfiles] = React.useState(()=>readRouteProfiles());
	React.useEffect(()=>subscribeRouteProfiles(setProfiles), []);
	const [newName, setNewName] = React.useState('');
	const profileNames = Object.keys(profiles.profiles);
	const dirty = profiles.active ? isRouteProfileDirty(profiles.active) : false;
	const effortOptions = React.useMemo(()=>ROUTE_EFFORTS.map((e)=>({ value: e, label: `推理·${e}` })), []);
	const active = hasAnyRoute(routes) || hasAnyRouteOption(routeOptions) || !!profiles.active;
	const [picked, setPicked] = React.useState('');
	const slotSet = (slot)=>{ const ro = routeOptions[slot] || {}; return has(routes[slot]) || has(ro.thinking) || has(ro.reasoningEffort) || has(ro.temperature) || has(ro.maxTokens); };
	const current = picked || ROUTE_SLOTS.find(slotSet) || ROUTE_SLOTS[0];   // 没点过:先开第一个改过的,都没改过就开第一槽
	// 细项摘要:只写改过的那几项
	const summary = (slot)=>{
		const ro = routeOptions[slot] || {};
		return [
			has(ro.thinking) ? (thinkingOptions.find((o)=>o.value === ro.thinking) || {}).label || ro.thinking : '',
			has(ro.reasoningEffort) ? `推理·${ro.reasoningEffort}` : '',
			has(ro.temperature) ? `温度 ${ro.temperature}` : '',
			has(ro.maxTokens) ? `输出上限 ${ro.maxTokens}` : '',
		].filter(Boolean).join(' · ');
	};
	const cell = (on, col, control)=>(<div className={on ? styles.cellSet : styles.cellInherit} data-route-cell={on ? 'set' : 'inherit'} data-route-col={col}>{control}</div>);
	const aside = ROUTE_SLOTS.map((slot)=>{
		const ro = routeOptions[slot] || {};
		return (
			<AdvEditor key={slot} title={ROUTE_SLOT_META[slot].label} hidden={slot !== current || undefined} className={slot === current ? '' : styles.off}>
				<div className={styles.preText}>{ROUTE_SLOT_META[slot].help}</div>
				<AdvField label="思考档">
					{cell(has(ro.thinking), 'thinking', <Select size="small" allowClear placeholder="跟随全局" aria-label="思考档" className={styles.wFull} value={has(ro.thinking) ? ro.thinking : undefined} options={thinkingOptions} data-route-thinking={slot} title="这一槽的思考档；留空=跟随全局思考档"
						onChange={(v)=>writeRouteOptions({ [slot]: { thinking: v || '' } })} />)}
				</AdvField>
				<AdvField label="推理档">
					{cell(has(ro.reasoningEffort), 'effort', <Select size="small" allowClear placeholder="跟随" aria-label="推理档" className={styles.wFull} value={has(ro.reasoningEffort) ? ro.reasoningEffort : undefined} options={effortOptions} data-route-effort={slot} title="OpenAI 系推理模型的 reasoning_effort；其它家族忽略"
						onChange={(v)=>writeRouteOptions({ [slot]: { reasoningEffort: v || '' } })} />)}
				</AdvField>
				<AdvField label="温度">
					{cell(has(ro.temperature), 'temperature', <XQInputNumber size="small" min={0} max={ROUTE_TEMPERATURE_MAX} step={0.1} placeholder="跟随" aria-label="温度" className={styles.wFull} value={has(ro.temperature) ? ro.temperature : undefined} data-route-temperature={slot} title="这一槽的 temperature(推理模型不发)；留空=跟随"
						onChange={(v)=>writeRouteOptions({ [slot]: { temperature: Number.isFinite(v) ? v : '' } })} />)}
				</AdvField>
				<AdvField label="输出上限">
					{cell(has(ro.maxTokens), 'maxTokens', <XQInputNumber size="small" min={1} max={ROUTE_MAX_TOKENS_MAX} step={256} placeholder="跟随" aria-label="输出上限" className={styles.wFull} value={has(ro.maxTokens) ? ro.maxTokens : undefined} data-route-max-tokens={slot} title="这一槽的输出上限 max_tokens；留空=跟随"
						onChange={(v)=>writeRouteOptions({ [slot]: { maxTokens: Number.isFinite(v) ? v : '' } })} />)}
				</AdvField>
			</AdvEditor>
		);
	});
	return (
		<AdvCard id={ADV_SECTION_IDS.routes} title="按任务用模型" status={active ? <AdvStatus on>已设置</AdvStatus> : <AdvStatus>跟随当前模型</AdvStatus>}
			desc="只管对话页；后台任务用它自己钉住的模型"
			tip="工具调用轮用便宜模型、终稿用强模型(本轮无调用而终稿模型不同时自动多收口一轮)；每槽可单独定思考档 / 推理档 / 温度 / 输出上限，留空=跟随(带金线的格=已覆盖)；只作用于对话页——目标任务 / 定时 / 自动规则简报 / 无头出口按任务钉住的模型运行，不走这张表；整套可另存为具名方案,/profile 名字 一键切换；全部留空=与现状完全一致。"
			actions={active ? <Button size="small" data-model-routes-clear="1" onClick={()=>{ clearModelRoutes(); clearRouteOptions(); clearActiveRouteProfile(); }}>全部清空</Button> : null}
			aside={aside} asideKey={picked}
			data-model-routes-panel="1" data-active={active ? '1' : '0'} data-route-profile-active={profiles.active || ''}>
			<AdvGroup data-route-grid="1">
				<div className={styles.listHead} data-route-grid-head="1" aria-hidden="true">
					{ROUTE_HEADERS.map((h)=>(<span key={h}>{h}</span>))}
				</div>
				{ROUTE_SLOTS.map((slot)=>{
					const { label, help } = ROUTE_SLOT_META[slot];
					return (
						<AdvItem key={slot} k={`routes.${slot}`} data-route-row={slot} name={label} meta={summary(slot)} search={[help]} title={help} selected={slot === current} onSelect={()=>setPicked(slot)} selectProps={{ 'data-route-open': slot }}
							ops={(
								<>
									{cell(has(routes[slot]), 'model', <Select filterOption={scriptFilterBy('label')} size="small" allowClear showSearch optionFilterProp="label" placeholder="跟随当前模型" aria-label={label} className={styles.wModel} value={routes[slot] || undefined} options={options} data-model-route={slot}
										onChange={(v)=>writeModelRoutes({ [slot]: v || '' })} />)}
									<Button type="text" size="small" data-route-row-reset={slot} disabled={!slotSet(slot)} title="这一槽全部恢复跟随" aria-label="这一槽全部恢复跟随"
										onClick={()=>{ writeModelRoutes({ [slot]: '' }); writeRouteOptions({ [slot]: { thinking: '', reasoningEffort: '', temperature: '', maxTokens: '' } }); }}>
										<XQIcon name="refresh" />
									</Button>
								</>
							)} />
					);
				})}
			</AdvGroup>
			<AdvGroup title="方案" data-route-profiles="1">
				<AdvRow k="routes.profile" label="当前方案">
					<span className={styles.ctl}>
						{profiles.active && dirty ? <AdvStatus tone="warn" data-route-profile-dirty="1">已改动(另存或重选方案)</AdvStatus> : null}
						{profiles.active ? <Button size="small" danger data-route-profile-remove="1" onClick={()=>{ removeRouteProfile(profiles.active); message.success('已删除方案(当前设置不变)'); }}>删除方案</Button> : null}
						<Select size="small" allowClear placeholder="未选方案" aria-label="当前方案" value={profiles.active || undefined} options={profileNames.map((n)=>({ value: n, label: n }))} className={styles.wSel} data-route-profile-select="1"
							onChange={(v)=>{ if(v){ if(!applyRouteProfile(v)){ message.warning('方案不存在'); } }else{ clearActiveRouteProfile(); } }} />
					</span>
				</AdvRow>
				<AdvRow k="routes.saveProfile" label="另存为方案">
					<span className={styles.ctl}>
						<Input size="small" placeholder="方案名" aria-label="方案名" maxLength={ROUTE_PROFILE_NAME_MAX} value={newName} onChange={(e)=>setNewName(e.target.value)} className={styles.wSel} data-route-profile-name="1" />
						<Button size="small" data-route-profile-save="1" disabled={!newName.trim()} onClick={()=>{ const r = saveRouteProfile(newName); if(!r){ message.warning('方案名为空或已达上限'); return; } setNewName(''); message.success('已保存为方案'); }}>另存为</Button>
					</span>
				</AdvRow>
			</AdvGroup>
		</AdvCard>
	);
}
