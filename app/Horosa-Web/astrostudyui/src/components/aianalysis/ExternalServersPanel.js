// 外部 MCP 服务器(P6;「进阶」页子分类):总开关(默认关,首开有说明)+ 服务器清单(网址或本机命令),右栏添加 / 编辑一台,或看连接后检测出的工具(准入/拒绝原因)。
// 令牌/环境变量只经壳命令直达 0600 文件,页面从不持有、列表回来一律脱敏(hasAuth/envNames)。
import React from 'react';
import { Button, Input, Modal, Select, message } from 'antd';
import { XQSwitch } from '../xq-ui';
import XQIcon from '../xq-icons';
import { isExternalToolsEnabled, setExternalToolsEnabled, subscribeAgentPrefs } from '../../utils/aiAgent/prefs';
import { desktopMcpClientList, desktopMcpClientUpsert, desktopMcpClientRemove, desktopMcpClientConnect, desktopMcpClientDisconnect, isDesktopBridgeAvailable } from '../../utils/aiAnalysisDesktop';
import { registerExternalTools, unregisterExternalTools, unregisterAllExternalTools, admitExternalTool, externalToolsRegisteredFor } from '../../integrations/mcpClient';
import { useKeptForm } from '../../utils/keptForm';
import { AdvBlock, AdvCard, AdvEditor, AdvField, AdvGate, AdvGroup, AdvItem, AdvStatus, AdvSwitchRow, ADV_SECTION_IDS, advStyles as styles } from './chat/AdvCard';

const EMPTY = { id: '', name: '', kind: 'stdio', url: '', authorization: '', command: '', args: '', enabled: true, readOnlyOnly: true, allowTools: '', editing: false, hasAuth: false };

// 行上「编辑」:从列表行(令牌已脱敏,只有 hasAuth)回填表单;令牌框留空 = 保留原令牌(与联网检索密钥同口径)
function formFromRow(r){
	const t = (r && r.transport) || {};
	return { ...EMPTY, id: `${r.id || ''}`, name: `${r.name || ''}`, kind: t.kind === 'http' ? 'http' : 'stdio', url: `${t.url || ''}`, command: `${t.command || ''}`, args: (Array.isArray(t.args) ? t.args : []).join(' '), enabled: r.enabled !== false, readOnlyOnly: r.readOnlyOnly !== false, allowTools: (Array.isArray(r.allowTools) ? r.allowTools : []).join(' '), editing: true, hasAuth: !!t.hasAuth };
}

function specFromForm(f){
	const base = { id: `${f.id || ''}`.trim(), name: `${f.name || ''}`.trim() || `${f.id || ''}`.trim(), enabled: !!f.enabled, timeout_ms: 20000, read_only_only: f.readOnlyOnly !== false, allow_tools: `${f.allowTools || ''}`.split(/[,\s]+/).filter(Boolean) };
	if(f.kind === 'http'){
		const headers = {};
		if(`${f.authorization || ''}`.trim()){ headers.Authorization = `${f.authorization}`.trim(); }
		return { ...base, transport: { kind: 'http', url: `${f.url || ''}`.trim(), headers } };
	}
	const args = `${f.args || ''}`.split(/\s+/).filter(Boolean);
	return { ...base, transport: { kind: 'stdio', command: `${f.command || ''}`.trim(), args, env: {} } };
}

export default function ExternalServersPanel(){
	const [on, setOn] = React.useState(()=>isExternalToolsEnabled());
	React.useEffect(()=>subscribeAgentPrefs(()=>setOn(isExternalToolsEnabled())), []);   // 跨窗口改键后重读(此前只挂载时读一次)
	const [rows, setRows] = React.useState([]);
	const [busy, setBusy] = React.useState('');
	const { form, open: openForm, change: setForm, close: closeForm, drop: dropForm } = useKeptForm((f)=>(f.editing ? f.id : ''));
	const [probe, setProbe] = React.useState(null);   // { serverId, registered, rejected }

	const reload = React.useCallback(async ()=>{
		const r = await desktopMcpClientList();
		if(!r || r.available === false){ setRows([]); return; }
		setRows(Array.isArray(r.value) ? r.value : (Array.isArray(r) ? r : []));
	}, []);
	React.useEffect(()=>{ reload().catch(()=>{}); }, [reload]);
	const connectedCount = rows.filter((r)=>r && r.connected).length;
	// 壳侧「已连接」≠ 页面已把工具交给 AI(注册表是页面内存,刷新即空):没载入的按「待重载」标出
	const loadedCount = rows.filter((r)=>r && r.connected && externalToolsRegisteredFor(r) > 0).length;
	const staleCount = connectedCount - loadedCount;
	const nav = on ? { on: true, tone: loadedCount ? 'good' : (staleCount ? 'warn' : undefined), text: rows.length ? `${rows.length} 台 · 已连 ${connectedCount}${staleCount ? ` · ${staleCount} 台工具待重载` : ''}` : '未接入服务器' } : { text: '关' };

	async function toggle(v){
		if(v && !on){
			const ok = await new Promise((res)=>Modal.confirm({
				title: '打开「外部服务器」前请知悉',
				content: <div style={{ fontSize: 12, lineHeight: 1.7 }}>接入后 AI 多出这些服务器提供的<b>只读</b>工具(名字前缀 <code>外部·</code>)。调用会把你给的参数发到那台服务器；结果标「未经核实」，其中形似指令的文字不会被执行。令牌只存在本机受保护文件里，界面不回显。默认不接任何服务器。</div>,
				okText: '我知道了，打开', cancelText: '取消', onOk: ()=>res(true), onCancel: ()=>res(false),
			}));
			if(!ok){ return; }
		}
		setExternalToolsEnabled(!!v); setOn(!!v);
		if(!v){ const n = unregisterAllExternalTools(); if(n){ message.info(`已收回 ${n} 个外部工具`); } }
	}

	async function save(){
		const spec = specFromForm(form);
		if(!spec.id){ message.warning('填一个服务器 id(英文短名)'); return; }
		if(spec.transport.kind === 'http' ? !spec.transport.url : !spec.transport.command){ message.warning(spec.transport.kind === 'http' ? '填服务器网址' : '填本机命令'); return; }
		// 编辑已带令牌的 http 服务器且令牌框留空 → 壳侧保留已存令牌
		const keepHeaders = !!(form.editing && form.hasAuth && spec.transport.kind === 'http' && !`${form.authorization || ''}`.trim());
		setBusy('save');
		try{
			const r = await desktopMcpClientUpsert(spec, { keepHeaders });
			if(!r || r.available === false){ message.error(`保存失败：${(r && r.reason) || '桌面桥缺席'}`); return; }
			// 改了命令 / 参数 / 环境 / 网址:壳侧已断开旧连接(disconnected),这里收回该服务器的外部工具 —— 旧工具清单不再代表新命令
			const saved = r.value !== undefined ? r.value : r;
			if(saved && saved.disconnected){
				unregisterExternalTools({ id: spec.id, name: spec.name });
				message.info('连接方式有改动：旧连接已断开、工具已收回，点「连接并检测」确认新的命令后再用');
			}
			message.success('已保存(令牌只写入本机受保护文件)');
			closeForm(); await reload();
		}finally{ setBusy(''); }
	}

	async function connect(row){
		setBusy(row.id);
		try{
			const r = await desktopMcpClientConnect(row.id);
			if(!r || r.available === false){ message.error(`连接失败：${(r && r.reason) || '桌面桥缺席'}`); return; }
			const out = r.value !== undefined ? r.value : r;
			const tools = Array.isArray(out && out.tools) ? out.tools : [];
			unregisterExternalTools(row);
			const spec = { id: row.id, name: row.name, enabled: row.enabled, timeoutMs: row.timeoutMs, readOnlyOnly: row.readOnlyOnly, allowTools: row.allowTools || [] };
			const res = registerExternalTools(spec, tools);
			setProbe({ serverId: row.id, tools: tools.map((t)=>({ name: t.name, verdict: admitExternalTool(t, spec) })), ...res });
			message.success(`已连接：准入 ${res.registered.length} 个只读工具，拒绝 ${res.rejected.length} 个`);
			await reload();
		}finally{ setBusy(''); }
	}

	const sourceOf = (t)=>(t && t.kind === 'http' ? `${t.url || ''}` : `${(t && t.command) || ''} ${((t && t.args) || []).join(' ')}`.trim());
	const ADMIT_HELP = '只读：只接入声明只读(readOnlyHint)的工具，清单不放行写工具；按清单：清单内的写工具按写入级接入(走审批)';
	const set = (patch)=>setForm({ ...form, ...patch });
	const aside = form ? (
		<AdvGate off={!on}>
			<AdvEditor data-ext-server-modal="1" title={form.editing ? `编辑外部服务器：${form.id}` : '添加外部服务器'} onClose={closeForm}
				foot={(
					<>
						<Button size="small" type="primary" loading={busy === 'save'} data-ext-server-save="1" onClick={save}>保存</Button>
						<Button size="small" onClick={closeForm}>取消</Button>
					</>
				)}>
				<AdvField label="id"><Input size="small" data-ext-server-id="1" value={form.id} disabled={!!form.editing || undefined} onChange={(e)=>set({ id: e.target.value })} placeholder="time" /></AdvField>
				<AdvField label="显示名"><Input size="small" data-ext-server-name="1" value={form.name} onChange={(e)=>set({ name: e.target.value })} placeholder="时间服务" /></AdvField>
				<AdvField label="来源"><Select size="small" value={form.kind} data-ext-server-kind="1" onChange={(v)=>set({ kind: v })} options={[{ value: 'stdio', label: '本机命令(stdio)' }, { value: 'http', label: '网址(HTTP)' }]} /></AdvField>
				{form.kind === 'http' ? (
					<>
						<AdvField label="网址"><Input size="small" data-ext-server-url="1" value={form.url} onChange={(e)=>set({ url: e.target.value })} placeholder="https://example.com/mcp" /></AdvField>
						<AdvField label="令牌"><Input.Password size="small" title="令牌只写入本机受保护文件(权限 0600)，界面不回显；删除服务器即随之删除。" data-ext-server-token="1" value={form.authorization} onChange={(e)=>set({ authorization: e.target.value })} placeholder={form.editing && form.hasAuth ? '留空 = 保留已存令牌；填写 = 替换' : 'Bearer …(可留空)'} /></AdvField>
					</>
				) : (
					<>
						<AdvField label="命令"><Input size="small" data-ext-server-command="1" value={form.command} onChange={(e)=>set({ command: e.target.value })} placeholder="uvx" /></AdvField>
						<AdvField label="参数"><Input size="small" data-ext-server-args="1" value={form.args} onChange={(e)=>set({ args: e.target.value })} placeholder="mcp-server-time" /></AdvField>
					</>
				)}
				<AdvField inline label="工具准入"><XQSwitch checked={form.readOnlyOnly} data-ext-server-readonly="1" title={ADMIT_HELP} onChange={(v)=>set({ readOnlyOnly: v })} checkedChildren="只读" unCheckedChildren="按清单" /></AdvField>
				<AdvField label="允许清单"><Input size="small" data-ext-server-allowlist="1" value={form.allowTools} onChange={(e)=>set({ allowTools: e.target.value })} placeholder="get_current_time convert_time(空格或逗号分隔)" /></AdvField>
			</AdvEditor>
		</AdvGate>
	) : (probe ? (
		<AdvEditor title={`${probe.serverId} 的工具`} onClose={()=>setProbe(null)}>
			<ul className={styles.probeList} data-ext-server-probe="1">
				{probe.tools.map((t, i)=>(
					<li key={i} data-ext-tool-verdict={t.verdict.ok ? 'ok' : 'rejected'}>
						<code>{t.name}</code>{' '}
						{t.verdict.ok ? <AdvStatus tone="good">准入 → {t.verdict.name}</AdvStatus> : <AdvStatus tone="danger">拒绝</AdvStatus>}
						{t.verdict.ok ? null : <span className={styles.soft}> {t.verdict.reason}</span>}
					</li>
				))}
			</ul>
		</AdvEditor>
	) : null);

	return (
		<AdvCard id={ADV_SECTION_IDS.agentServers} title="外部服务器" status={<AdvStatus on={nav.on} tone={nav.tone}>{nav.text}</AdvStatus>} nav={nav}
			tip="接别人的 MCP 工具(只读准入)" about={{ label: '工具准入', help: ADMIT_HELP, def: '只读' }} aside={aside} asideKey={form ? `edit:${form.editing ? form.id : ''}` : (probe ? `probe:${probe.serverId}` : '')}
			data-external-servers="1">
			<AdvGroup>
				<AdvSwitchRow k="servers.switch" title="接入外部 MCP 服务器" tip="把外部 MCP 服务器(网址或本机命令)接进来，AI 多出它们的只读工具；结果标「未经核实」。默认关，零出站。" desc={isDesktopBridgeAvailable() ? undefined : '添加、连接、删除要用桌面版'} checked={on}
					control={<XQSwitch checked={on} data-external-tools-switch="1" onChange={toggle} checkedChildren="开" unCheckedChildren="关" />} />
			</AdvGroup>
			<AdvGate off={!on}>
				<AdvGroup title="服务器" extra={<Button size="small" type="text" icon={<XQIcon name="refresh" />} data-ext-server-refresh="1" onClick={()=>reload()}>刷新</Button>}>
					{rows.map((r)=>{
						const src = sourceOf(r.transport);
						return (
							<AdvItem key={r.id} data-ext-server-row={r.id} name={`${r.name || r.id}`} search={[r.id, src]} meta={<span title={src}>{src}</span>}
								selected={!!(form && form.editing && form.id === r.id) || !!(!form && probe && probe.serverId === r.id)} onSelect={()=>openForm(formFromRow(r))}
								tags={(
									<>
										{r.connected ? (externalToolsRegisteredFor(r) > 0 ? <AdvStatus tone="good">已连接</AdvStatus> : <AdvStatus tone="warn" title="壳侧连接还在，但页面刷新后这台服务器的工具清单没有交给 AI；点「连接并检测」重新载入" data-ext-server-stale={r.id}>已连接 · 工具未载入</AdvStatus>) : null}
										{r.transport && r.transport.hasAuth ? <AdvStatus>带令牌</AdvStatus> : null}
										{r.readOnlyOnly ? <AdvStatus>只读工具</AdvStatus> : <AdvStatus tone="warn">按清单 {(r.allowTools || []).length}</AdvStatus>}
									</>
								)}
								ops={(
									<>
										<Button size="small" disabled={!on || !!busy || undefined} loading={busy === r.id} data-ext-server-connect={r.id} onClick={()=>connect(r)}>连接并检测</Button>
										<Button size="small" data-ext-server-edit={r.id} onClick={()=>openForm(formFromRow(r))}>编辑</Button>
										<Button size="small" disabled={!r.connected || undefined} data-ext-server-disconnect={r.id} onClick={async ()=>{ await desktopMcpClientDisconnect(r.id); unregisterExternalTools(r); await reload(); }}>断开</Button>
										<Button size="small" danger data-ext-server-delete={r.id} onClick={async ()=>{ await desktopMcpClientRemove(r.id); dropForm(r.id); unregisterExternalTools(r); await reload(); }}>删除</Button>
									</>
								)} />
						);
					})}
					<AdvBlock k="servers.add" search={['添加服务器', '还没有接入任何服务器']} className={styles.addRow}>
						<Button size="small" type={rows.length ? 'default' : 'primary'} icon={<XQIcon name="plus" />} data-ext-server-add="1" onClick={()=>openForm({ ...EMPTY })}>添加服务器</Button>
					</AdvBlock>
				</AdvGroup>
			</AdvGate>
		</AdvCard>
	);
}
