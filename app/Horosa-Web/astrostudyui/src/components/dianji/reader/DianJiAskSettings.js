import React from 'react';
import { message } from 'antd';
import { XQButton, XQInput, XQInputNumber, XQPopconfirm, XQSegmented, XQSelect, XQSlider } from '../../xq-ui';
import XQIcon from '../../xq-icons';
import { AI_ANALYSIS_STORES, listStoreRecords } from '../../../utils/aiAnalysisStore';
import { encodeModelSelection, getProviderDisplayName, THINKING_LEVELS } from '../../../utils/aiAnalysisProviders';
import { computeParamPopover } from '../../aianalysis/main/derivedState';
import { fetchModelsAndEmbeddings } from '../../aianalysis/main/workspaceActions';
import { testProfileChat } from '../../aianalysis/main/templateProviderActions';
import { providerHealthLabel } from '../../aianalysis/main/providerForm';
import { engineMeta, getActiveSearchProfile } from '../../../integrations/webSearch';
import { isWebSearchEnabled, subscribeAgentPrefs } from '../../../utils/aiAgent/prefs';
import { DIANJI_ASK_QUESTIONS } from '../../../utils/dianjiAsk';
import {
	ASK_AROUNDS, ASK_COUNTS, ASK_LANGS, ASK_LENGTHS, ASK_SCOPES, ASK_SENDS, ASK_SIZES, DIANJI_ASK_MATERIAL_MAX, DIANJI_CUSTOM_MAX,
	DIANJI_PROMPT_LABEL_MAX, DIANJI_PROMPT_MAX, DIANJI_PROMPT_TEXT_MAX, normalizeAskPrefs, saveAskPrefs,
} from '../../../utils/dianjiAskPrefs';
import { Field, SwitchRow } from './DianJiTypePanel';

// 右栏「AI」页的设置(占满这一栏,不另开窗):模型与接口、生成参数、回答的样子、带给 AI 的内容、翻书库、联网、常用问法、怎么发出。
// 接口就是 AI 分析用的那一批,这里直接加、改、测试、拉取模型;其余几项只管典籍这一栏。

const noop = ()=>{};
let promptSeq = 0;
const newPromptId = ()=>{ promptSeq += 1; return `q${Date.now().toString(36)}${promptSeq}`; };
const nameOf = (list, v)=>(list.find((x)=>x.value === v) || {}).label || '';

// 打字的框:停下来(失焦 / 回车)才存,不一个字存一次;存储里的值变了(恢复默认、别处改)就换成新的
function TextSetting({ value, onSave, area, ...rest }){
	const [t, setT] = React.useState(value);
	React.useEffect(()=>setT(value), [value]);
	const save = ()=>{ if(t !== value){ onSave(t); } };
	// 按 Esc 离开这一页时框没有失焦这一步:还没存的在收走前存
	const last = React.useRef(save);
	last.current = save;
	React.useEffect(()=>()=>last.current(), []);
	const Tag = area ? XQInput.TextArea : XQInput;
	return <Tag {...rest} value={t} onChange={(e)=>setT(e.target.value)} onBlur={save} onPressEnter={area ? undefined : save} />;
}
function SliderSetting({ label, value, min, max, step, fallback, disabled, onChange }){
	return (
		<Field label={label} extra={value === null ? <span className="dianji-type-hint">默认</span> : <span className="dianji-set-reset"><b className="dianji-type-value">{value}</b><XQButton size="small" type="link" onClick={()=>onChange(null)}>恢复默认</XQButton></span>}>
			<XQSlider className="dianji-type-slider" min={min} max={max} step={step} disabled={disabled} value={value === null ? fallback : Math.min(value, max)} onChange={onChange} ariaLabelForHandle={label} />
		</Field>
	);
}

function Providers({ models, onSetup }){
	const [conn, setConn] = React.useState({ key: '', status: 'idle' });
	const list = models.profiles || [];
	return (
		<React.Fragment>
			{list.length ? (
				<ul className="dianji-set-providers">
					{list.map((p)=>{
						const mine = conn.key && conn.key.indexOf(`${p.id}::`) === 0 ? conn : null;
						const state = mine && mine.status === 'testing' ? '测试中…' : (mine && mine.status === 'healthy' ? `通 · ${mine.latencyMs} 毫秒` : (mine && mine.status === 'error' ? '不通' : (p.enabled === false ? '已停用' : providerHealthLabel(p.healthStatus))));
						const tone = mine ? mine.status : (p.enabled === false ? '' : p.healthStatus);
						return (
							<li key={p.id}>
								<div className="dianji-set-provider"><b className="horosa-script-keep">{p.name || getProviderDisplayName(p.providerType)}</b><span className={`dianji-set-state${tone === 'healthy' ? ' is-ok' : (tone === 'error' ? ' is-bad' : '')}`} role="status">{state}</span></div>
								{mine && mine.status === 'error' && mine.error ? <p className="dianji-warn">{mine.error.hint || mine.error.message}</p> : null}
								<div className="dianji-ask-acts">
									<XQButton size="small" type="text" disabled={p.enabled === false} onClick={()=>testProfileChat({ setConnState: setConn, setProviderProfiles: noop }, p)}>测试</XQButton>
									<XQButton size="small" type="text" onClick={()=>fetchModelsAndEmbeddings({ setProviderProfiles: noop }, p)}>拉取模型</XQButton>
									<XQButton size="small" type="text" onClick={()=>onSetup({ kind: 'provider', profile: p })}>编辑</XQButton>
								</div>
							</li>
						);
					})}
				</ul>
			) : null}
			<XQButton size="small" onClick={()=>onSetup({ kind: 'provider', profile: null })}>新增接口</XQButton>
		</React.Fragment>
	);
}

let promptDraft = null;   // 写了一半的常用问法:按 Esc 离开设置再回来,字还在
function Prompts({ prefs, set }){
	const [edit, setEditState] = React.useState(()=>(promptDraft && (!promptDraft.id || prefs.prompts.some((x)=>x.id === promptDraft.id)) ? promptDraft : null));   // { id('' = 新的), label, text }
	const setEdit = (v)=>{ promptDraft = v; setEditState(v); };
	const ok = !!edit && !!edit.label.trim() && !!edit.text.trim();
	const save = ()=>{
		if(!ok){ return; }
		const one = { id: edit.id || newPromptId(), label: edit.label.trim(), text: edit.text.trim() };
		set({ prompts: edit.id ? prefs.prompts.map((x)=>(x.id === edit.id ? one : x)) : prefs.prompts.concat([one]) });
		setEdit(null);
	};
	const move = (i, d)=>{ const l = prefs.prompts.slice(); const [x] = l.splice(i, 1); l.splice(i + d, 0, x); set({ prompts: l }); };
	const form = edit ? (
		<div className="dianji-set-prompt-edit">
			<XQInput size="small" autoFocus value={edit.label} maxLength={DIANJI_PROMPT_LABEL_MAX} placeholder="名字" aria-label="问法的名字" onChange={(e)=>setEdit({ ...edit, label: e.target.value })} />
			<XQInput.TextArea value={edit.text} maxLength={DIANJI_PROMPT_TEXT_MAX} autoSize={{ minRows: 2, maxRows: 8 }} placeholder="要问的话" aria-label="要问的话" onChange={(e)=>setEdit({ ...edit, text: e.target.value })} />
			<div className="dianji-set-row"><XQButton size="small" type="primary" disabled={!ok} onClick={save}>保存</XQButton><XQButton size="small" onClick={()=>setEdit(null)}>取消</XQButton></div>
		</div>
	) : null;
	return (
		<React.Fragment>
			<div className="dianji-type-switches">
				{DIANJI_ASK_QUESTIONS.map((item)=><SwitchRow key={item.key} label={item.label} checked={prefs.hidden.indexOf(item.key) < 0} onChange={(v)=>set({ hidden: v ? prefs.hidden.filter((k)=>k !== item.key) : prefs.hidden.concat([item.key]) })} />)}
				{prefs.prompts.map((x, i)=>(edit && edit.id === x.id ? <div key={x.id} className="dianji-set-prompt">{form}</div> : (
					<div key={x.id} className="dianji-set-prompt">
						<b className="horosa-script-keep">{x.label}</b>
						<p className="horosa-script-keep">{x.text}</p>
						<div className="dianji-ask-acts">
							<XQButton size="small" type="text" onClick={()=>setEdit({ ...x })}>编辑</XQButton>
							<XQButton size="small" type="text" disabled={i === 0} onClick={()=>move(i, -1)}>上移</XQButton>
							<XQButton size="small" type="text" disabled={i === prefs.prompts.length - 1} onClick={()=>move(i, 1)}>下移</XQButton>
							<XQPopconfirm title={`删掉「${x.label}」？`} okText="删除" cancelText="取消" onConfirm={()=>set({ prompts: prefs.prompts.filter((y)=>y.id !== x.id) })} placement="topRight"><XQButton size="small" type="text">删除</XQButton></XQPopconfirm>
						</div>
					</div>
				)))}
			</div>
			{edit && !edit.id ? form : <XQButton size="small" disabled={prefs.prompts.length >= DIANJI_PROMPT_MAX} onClick={()=>setEdit({ id: '', label: '', text: '' })}>加一条</XQButton>}
		</React.Fragment>
	);
}

export default function DianJiAskSettings({ prefs, models, onSetup, onBack }){
	const set = saveAskPrefs;
	const headRef = React.useRef(null);
	React.useEffect(()=>{ const b = headRef.current; if(b && b.focus){ b.focus({ preventScroll: true }); } }, []);
	const [materials, setMaterials] = React.useState([]);
	const [web, setWeb] = React.useState({ on: isWebSearchEnabled(), engine: '' });
	React.useEffect(()=>{
		let dead = false;
		listStoreRecords(AI_ANALYSIS_STORES.materials).then((l)=>{ if(!dead){ setMaterials((l || []).filter((m)=>m && `${m.extractedText || ''}`.trim()).map((m)=>({ value: m.id, label: m.name || '未命名资料' }))); } }).catch(noop);
		const readWeb = ()=>getActiveSearchProfile().then((p)=>{ if(!dead){ setWeb({ on: isWebSearchEnabled(), engine: p ? (engineMeta(p.engine) || {}).label || p.engine : '' }); } }).catch(noop);
		readWeb();
		const off = subscribeAgentPrefs(readWeb);
		window.addEventListener('horosa:ai-store-changed', readWeb);
		return ()=>{ dead = true; off(); window.removeEventListener('horosa:ai-store-changed', readWeb); };
	}, []);
	const using = models.using;
	const profile = using ? using.profile : null;
	const param = React.useMemo(()=>computeParamPopover({ modelSelection: using ? encodeModelSelection(using.profile.id, using.model) : '', activeProviderProfile: profile }), [profile, using && using.model]);   // eslint-disable-line react-hooks/exhaustive-deps
	const webReady = web.on && !!web.engine;
	const seg = (key, options, label)=><XQSegmented className="dianji-type-seg" name={`dianji-ask-${key}`} aria-label={label} value={prefs[key]} options={options.map((o)=>({ value: o.value, label: o.label }))} onChange={(e)=>set({ [key]: e.target.value })} />;
	const reset = ()=>{ const d = normalizeAskPrefs(); set({ ...d, prompts: prefs.prompts }); message.success('已恢复默认'); };
	return (
		<div className="dianji-ask-view" data-horosa-i18n="djask">
			<div className="dianji-ask-bar">
				<XQButton ref={headRef} size="small" type="text" onClick={onBack} aria-label="回到问答"><XQIcon name="back" />设置</XQButton>
				<XQPopconfirm title="恢复默认？自己写的问法留着。" okText="恢复默认" cancelText="取消" onConfirm={reset} placement="bottomRight"><XQButton size="small" type="text">恢复默认</XQButton></XQPopconfirm>
			</div>
			<div className="dianji-set-body">
				<section>
					<h3>模型</h3>
					<XQSelect showSearch optionFilterProp="search" value={prefs.model && !using ? undefined : prefs.model} placeholder="选择模型" aria-label="用哪个模型" status={prefs.model && models.ready && !using ? 'error' : undefined} onChange={(v)=>set({ model: v || '' })}
						options={[{ value: '', label: models.follow ? `照 AI 分析（${models.follow.model}）` : '照 AI 分析', search: '照 AI 分析' }].concat(models.groups)} />
					{prefs.model && models.ready && !using ? <p className="dianji-warn">选的那个模型已经停用或删掉了，换一个</p> : null}
					<Providers models={models} onSetup={onSetup} />
				</section>
				<section>
					<h3>生成</h3>
					<Field label="思考档">
						<XQSelect aria-label="思考档" value={prefs.thinking} onChange={(v)=>set({ thinking: v })}
							options={param.thinkingLevels.map((t)=>({ value: t.value, disabled: !!t.sameAs && t.value !== prefs.thinking, label: <span data-horosa-i18n="thinklv">{t.label}{t.sameAs ? `（同「${nameOf(THINKING_LEVELS, t.sameAs)}」）` : ''}</span> }))} />
					</Field>
					{param.reasoning || param.anthropicAdaptive ? <p className="dianji-type-hint">这个型号不收温度与 top_p</p> : null}
					<SliderSetting label="温度" value={prefs.temperature} min={0} max={param.tempMax} step={0.1} fallback={Math.min(0.7, param.tempMax)} disabled={param.samplingDead} onChange={(v)=>set({ temperature: v })} />
					<SliderSetting label="top_p" value={prefs.topP} min={0} max={1} step={0.05} fallback={1} disabled={param.samplingDead} onChange={(v)=>set({ topP: v })} />
					{param.kimiNote ? <p className="dianji-type-hint">{param.kimiNote}</p> : null}
					<Field label="停止序列"><TextSetting value={prefs.stop} maxLength={200} placeholder="逗号隔开" aria-label="停止序列" onSave={(v)=>set({ stop: v })} /></Field>
					<div className="dianji-set-pair">
						<Field label="频率惩罚"><XQInputNumber min={-2} max={2} step={0.1} placeholder="默认" aria-label="频率惩罚" disabled={param.penaltyDead} value={prefs.freq} onChange={(v)=>set({ freq: v })} /></Field>
						<Field label="存在惩罚"><XQInputNumber min={-2} max={2} step={0.1} placeholder="默认" aria-label="存在惩罚" disabled={param.penaltyDead} value={prefs.pres} onChange={(v)=>set({ pres: v })} /></Field>
					</div>
				</section>
				<section>
					<h3>回答</h3>
					<Field label="语言"><XQSelect aria-label="回答用什么语言" value={prefs.lang} options={ASK_LANGS.map((o)=>({ value: o.value, label: o.value === 'auto' ? o.label : <span className="horosa-script-keep">{o.label}</span> }))} onChange={(v)=>set({ lang: v })} /></Field>
					<Field label="长短">{seg('length', ASK_LENGTHS, '回答的长短')}</Field>
					<Field label="字号">{seg('size', ASK_SIZES, '回答的字号')}</Field>
					<Field label="自己的要求"><TextSetting area value={prefs.custom} maxLength={DIANJI_CUSTOM_MAX} autoSize={{ minRows: 2, maxRows: 10 }} placeholder="例：先给结论；引到的书都写作者" aria-label="自己的要求" onSave={(v)=>set({ custom: v })} /></Field>
				</section>
				<section>
					<h3>带给 AI 的内容</h3>
					<Field label="前后文">{seg('around', ASK_AROUNDS, '前后文带多少')}</Field>
					<div className="dianji-type-switches"><SwitchRow label="这一卷里我写的批注" checked={prefs.notes} onChange={(v)=>set({ notes: v })} /></div>
					<Field label="资料"><XQSelect mode="multiple" allowClear showSearch optionFilterProp="label" aria-label="带上哪些资料" placeholder="不带" value={prefs.materials.filter((x)=>materials.some((m)=>m.value === x))} options={materials} onChange={(v)=>set({ materials: (v || []).slice(0, DIANJI_ASK_MATERIAL_MAX) })} /></Field>
				</section>
				<section>
					<h3>翻书库</h3>
					<div className="dianji-type-switches"><SwitchRow label="每一问都先到各书里找" checked={prefs.library} onChange={(v)=>set({ library: v })} /></div>
					<Field label="在哪些书里找">{seg('scope', ASK_SCOPES, '在哪些书里找')}</Field>
					<Field label="最多带几处">{seg('count', ASK_COUNTS.map((n)=>({ value: n, label: `${n}` })), '最多带几处')}</Field>
				</section>
				<section>
					<h3>联网</h3>
					<div className="dianji-type-switches">
						<SwitchRow label="每一问都先联网查" checked={prefs.web && webReady} onChange={(v)=>{ set({ web: v }); if(v && !webReady){ onSetup({ kind: 'web' }); } }} />
						<div className="dianji-type-switch is-action"><span>{webReady ? web.engine : (web.engine ? '检索没开' : '还没选搜索引擎')}</span><XQButton size="small" onClick={()=>onSetup({ kind: 'web' })}>配置</XQButton></div>
					</div>
				</section>
				<section>
					<h3>常用问法</h3>
					<Prompts prefs={prefs} set={set} />
				</section>
				<section>
					<h3>发出</h3>
					{seg('send', ASK_SENDS, '按什么键发出')}
				</section>
			</div>
		</div>
	);
}
