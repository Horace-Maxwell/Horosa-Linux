// 「进阶」页:AI 助手高级能力的设置页。
// 只做编排与总览:把 AIAnalysisMain 传进来的设置面板(chatAssist.settingsPanels,按 key 识别)与行动能力面板(无 key 的那一个)
// 按固定顺序排成一页;左侧分类栏每类带实时状态(策略预设 / 模型路由 / 个人口径 / 记忆条数 / 行动能力),点一下 = 跳到该类。
// 版式:宽 = [分类栏 | 设置行 | 右栏(当前项说明 / 编辑面板)];中 = [分类栏 | 设置行],编辑面板落到行下面;窄 = 分类栏横排在顶上。
//        宽度档由 ResizeObserver 量根节点写到 data-adv-w(narrow/medium/wide,8px 滞回;没量到=空串交 @media 兜底)。
// 纪律:打开本页不写任何键——所有读数只订阅,不改动;搜索词与选中项也不持久化。
import React from 'react';
import { Button } from 'antd';
import styles from './advanced.less';
import { readContextPolicy, subscribeContextPolicy, contextPolicyPresetName, hasStoredContextPolicy } from '../../../utils/aiChatHistory';
import { readModelRoutes, subscribeModelRoutes, hasAnyRoute, readRouteOptions, subscribeRouteOptions, hasAnyRouteOption, readRouteProfiles, subscribeRouteProfiles } from '../../../utils/aiModelRouting';
import { readPersona, subscribePersona } from '../../../utils/aiChat/persona';
import { listMemories, subscribeMemory } from '../../../utils/aiChat/memory';
import { isAgentEnabled, subscribeAgentPrefs } from '../../../utils/aiAgent/prefs';
import { isSystemOneEnabled, subscribeSystemOnePrefs } from '../../../utils/systemOne/prefs';
import { ADV_SECTION_IDS } from './AdvCard';
import AdvSectionNav, { findScrollParent } from './AdvSectionNav';
import { AdvPageContext } from './advContext';
import useElementWidth from './useElementWidth';
import { skillsOf, BUILTIN_SKILLS } from '../../../utils/aiChat/skills';

const PRESET_LABEL = { legacy: '不裁', window: '窗口', economy: '经济', custom: '自定义' };
// 顺序即页面顺序。未列入的 key 追加到末尾,无 key 的元素落到行动能力槽(最后)。
const SLOTS = ['context-policy', 'best-of', 'model-routes', 'persona-memory', 'skill-packs', 'systemone'];
// 宽度档阈值(根节点 CSS px;缩放档下自然折算):<narrow 分类栏横排;≥wide 出右栏。8px 滞回防抖。
export const ADV_WIDTH_BANDS = { narrow: 760, wide: 1120, hysteresis: 8 };
export const ADV_SECTIONS = [
	{ id: ADV_SECTION_IDS.context, label: '上下文策略', icon: 'history' },
	{ id: ADV_SECTION_IDS.bestof, label: '多模型对比', icon: 'composite' },
	{ id: ADV_SECTION_IDS.routes, label: '按任务用模型', icon: 'ai' },
	{ id: ADV_SECTION_IDS.persona, label: '口径与记忆', icon: 'user' },
	{ id: ADV_SECTION_IDS.skills, label: '技能包', icon: 'tools' },
	{ id: ADV_SECTION_IDS.systemone, label: '决策层(实验)', icon: 'target' },
	{ id: ADV_SECTION_IDS.agent, label: '行动能力', icon: 'quickAi' },
];
const AGENT_SUBSECTIONS = [
	{ id: ADV_SECTION_IDS.agentMcp, label: '本机 MCP 服务' },
	{ id: ADV_SECTION_IDS.agentServers, label: '外部服务器' },
	{ id: ADV_SECTION_IDS.agentWeb, label: '联网检索' },
	{ id: ADV_SECTION_IDS.agentRules, label: '自动规则' },
	{ id: ADV_SECTION_IDS.agentLedger, label: '动作账本' },
];

export function widthBand(width, prev){
	if(width === null || width === undefined){ return ''; }
	const { narrow, wide, hysteresis } = ADV_WIDTH_BANDS;
	if(prev === 'narrow' && width < narrow + hysteresis){ return 'narrow'; }
	if(prev === 'medium' && width >= narrow - hysteresis && width < wide + hysteresis){ return 'medium'; }
	if(prev === 'wide' && width >= wide - hysteresis){ return 'wide'; }
	return width < narrow ? 'narrow' : (width < wide ? 'medium' : 'wide');
}

// React.Children.toArray 会给元素重编 key:带 key 的成 ".0:$context-policy" 这类,没 key 的成 ".1"/".0:0"(纯下标)。
// 取最后一个 "$" 之后的原始 key;没有 "$" 就是没 key(→ 行动能力槽)。
function keyOf(el){
	const k = el && el.key != null ? `${el.key}` : '';
	const i = k.lastIndexOf('$');
	return i >= 0 ? k.slice(i + 1) : '';
}

// 分类栏里的状态小字(在分类按钮里面,点它 = 点那一类)
function Pill({ on, target, pillKey, children }){
	return <span className={[styles.navStatus, on ? styles.navStatusOn : ''].filter(Boolean).join(' ')} data-adv-jump={target} data-adv-pill={pillKey}>{children}</span>;
}

// personaInjecting:由 useChatAssist 按当前挂载源合成四层后给出(全局空、分层有字也算注入中);未传时回落只看全局文本
export default function AdvancedPane({ children, personaInjecting }){
	const [preset, setPreset] = React.useState(()=>contextPolicyPresetName(readContextPolicy()));
	// 药丸亮不亮 = 用户有没有存过策略(与卡内「已自定」同口径);缺省策略本身不叫 legacy,只看预设名会让它出厂就亮
	const [ctxStored, setCtxStored] = React.useState(()=>hasStoredContextPolicy());
	// 与卡内芯片同口径:模型路由 / 槽参数 / 具名方案 三者任一设置即「已设置」(此前只看模型键,设了槽参数仍显示「跟随当前」)
	const routedNow = ()=>hasAnyRoute(readModelRoutes()) || hasAnyRouteOption(readRouteOptions()) || !!(readRouteProfiles() || {}).active;
	const [routed, setRouted] = React.useState(routedNow);
	const [persona, setPersona] = React.useState(()=>readPersona());
	const personaOn = typeof personaInjecting === 'boolean' ? personaInjecting : !!(persona.enabled && persona.text);
	const [memoryCount, setMemoryCount] = React.useState(0);
	const [agentOn, setAgentOn] = React.useState(()=>isAgentEnabled());
	const [systemOneOn, setSystemOneOn] = React.useState(()=>isSystemOneEnabled());
	React.useEffect(()=>subscribeContextPolicy((p)=>{ setPreset(contextPolicyPresetName(p)); setCtxStored(hasStoredContextPolicy()); }), []);
	React.useEffect(()=>subscribeModelRoutes(()=>setRouted(routedNow())), []);
	React.useEffect(()=>subscribeRouteOptions(()=>setRouted(routedNow())), []);
	React.useEffect(()=>subscribeRouteProfiles(()=>setRouted(routedNow())), []);
	React.useEffect(()=>subscribePersona((p)=>setPersona(p)), []);
	React.useEffect(()=>{
		let alive = true;
		const reload = ()=>{ listMemories().then((list)=>{ if(alive){ setMemoryCount((list || []).filter((m)=>m.status === 'confirmed').length); } }).catch(()=>{}); };
		reload();
		const off = subscribeMemory(reload);
		return ()=>{ alive = false; if(typeof off === 'function'){ off(); } };
	}, []);
	React.useEffect(()=>subscribeAgentPrefs((d)=>setAgentOn(!!(d && d.enabled))), []);
	React.useEffect(()=>subscribeSystemOnePrefs(()=>setSystemOneOn(isSystemOneEnabled())), []);

	const rootRef = React.useRef(null);
	const width = useElementWidth(rootRef);
	const bandRef = React.useRef('');
	const band = widthBand(width, bandRef.current);
	bandRef.current = band;
	const [query, setQuery] = React.useState('');
	const [hits, setHits] = React.useState({});       // 搜索中:分类 id → 命中行数
	const [subStatus, setSubStatus] = React.useState({});   // 各分类自己上报的状态 { text, on, tone }
	const onHits = React.useCallback((id, n)=>setHits((prev)=>{ const v = n === null ? undefined : n; return prev[id] === v ? prev : { ...prev, [id]: v }; }), []);
	const onStatus = React.useCallback((id, s)=>setSubStatus((prev)=>{ const c = prev[id]; return c && c.text === s.text && c.on === s.on && c.tone === s.tone ? prev : { ...prev, [id]: s }; }), []);
	const page = React.useMemo(()=>({ query, band, onHits, onStatus }), [query, band, onHits, onStatus]);
	// 换搜索词 = 看另一份清单:回到顶上
	const onQuery = React.useCallback((q)=>{
		setQuery(q);
		const sp = rootRef.current ? findScrollParent(rootRef.current) : null;
		if(sp){ sp.scrollTop = 0; }
	}, []);

	// 面板清单只随传进来的 children 变:搜索 / 状态上报引起的本页重画不连带重画各面板
	const { ordered, agent, skillCount } = React.useMemo(()=>{
		const byKey = {};
		const extras = [];
		const rest = [];   // 无 key 的元素全部渲染(按传入顺序落到行动能力槽),一个都不吞
		React.Children.toArray(children).forEach((el)=>{
			if(!React.isValidElement(el)){ return; }
			const k = keyOf(el);
			if(SLOTS.indexOf(k) >= 0){ byKey[k] = el; }
			else if(k){ extras.push(el); }
			else{ rest.push(el); }
		});
		// 技能包状态:真值取技能包面板自己收到的 bundles(与面板内计数同源)
		let skills = 0;
		try{ const el = byKey['skill-packs']; skills = el && el.props ? skillsOf(el.props.bundles).length : 0; }catch(e){ skills = 0; }
		return { ordered: SLOTS.map((k)=>byKey[k]).filter(Boolean).concat(extras), agent: rest, skillCount: skills };
	}, [children]);
	const S = ADV_SECTION_IDS;
	const reported = (id)=>(subStatus[id] ? <span className={[styles.navStatus, subStatus[id].on ? styles.navStatusOn : '', subStatus[id].tone === 'warn' ? styles.navStatusWarn : ''].filter(Boolean).join(' ')}>{subStatus[id].text}</span> : null);
	const status = {
		[S.context]: <Pill on={ctxStored} target={S.context} pillKey="context">{PRESET_LABEL[preset] || preset}</Pill>,
		[S.bestof]: reported(S.bestof),
		[S.routes]: <Pill on={routed} target={S.routes} pillKey="routes">{routed ? '已设置' : '跟随当前'}</Pill>,
		[S.persona]: (
			<>
				<Pill on={personaOn} target={S.persona} pillKey="persona">{personaOn ? '注入中' : '未注入'}</Pill>
				<Pill on={memoryCount > 0} target={S.persona} pillKey="memory">{`记忆 ${memoryCount} 条`}</Pill>
			</>
		),
		[S.skills]: <Pill on={skillCount > 0} target={S.skills} pillKey="skills">{skillCount > 0 ? `${skillCount} 个` : `内置 ${BUILTIN_SKILLS.length}`}</Pill>,
		[S.systemone]: <Pill on={systemOneOn} target={S.systemone} pillKey="systemone">{systemOneOn ? '开' : '关'}</Pill>,
		[S.agent]: <Pill on={agentOn} target={S.agent} pillKey="agent">{agentOn ? '开' : '关'}</Pill>,
	};
	const sections = ADV_SECTIONS.map((s)=>({ ...s, status: status[s.id], children: s.id === S.agent ? AGENT_SUBSECTIONS.map((c)=>({ ...c, status: reported(c.id) })) : [] }));
	const searching = query.trim().length > 0;
	const noHit = searching && !Object.keys(hits).some((id)=>hits[id] > 0);

	return (
		<AdvPageContext.Provider value={page}>
			<div className={styles.pane} data-advanced-pane="1" data-adv-w={band} ref={rootRef}>
				<div className={styles.layout}>
					<div className={styles.navCol} data-advanced-pills="1">
						<AdvSectionNav sections={sections} rootRef={rootRef} query={query} onQuery={onQuery} hits={hits} />
					</div>
					<div className={styles.content}>
						{noHit ? <div className={styles.noHit}><span>没有这个设置</span><Button size="small" onClick={()=>onQuery('')}>清除搜索</Button></div> : null}
						<div className={styles.grid} data-advanced-grid="1">
							{ordered}
							{agent}
						</div>
					</div>
				</div>
			</div>
		</AdvPageContext.Provider>
	);
}
