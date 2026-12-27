// 灵签 · 三栏主组件(左栏 签谱 / 求签 / 显示 · 中栏 问事与签筒 → 签纸与解说 · 右栏 整本签谱 / 存过的签 / 出处)。
// 翻看签谱里别的签只换中栏显示(browseNo),求得的那支(no)与它的快照、存档都不动。
// 🔴 宿主范式 = CnYiBuMain 每个子页只渲染一次 → 自出三栏(照同页邻居 LingQiMain)。
// 🔴 签是【冻结值】:摇出 / 查出即冻结(签谱 + 签号 + 求签经过),改时地 / 显示只刷渲染,绝不重求;存档原样回放。
// 🔴 签文照原书字形保真;「文字」档只换屏上字形(典籍页同一套转换,字数不变),存档与发给 AI 的仍是原文;
//    签文容器挂 horosa-script-keep,界面简繁 / 英文切换不改签文。
import { answerNothing } from '../../utils/moduleSnapshotRefresh';
import React, { Component, createRef } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { XQSideSection, XQSegmented, XQInput as Input, XQInputNumber as InputNumber, XQButton as Button, XQCheckbox } from '../xq-ui';
import { renderWholeTabBar } from '../xq-ui/wholeTabs';
import { Tabs } from 'antd';
import { LotTube, JiaoPair } from './LotArt';
import '../common/castStart.less';
import { LotIndex, SavedLots } from './LotBook';
import { userNameClass } from '../../utils/uiEnglish';
import { rareSafeText } from '../../utils/rareChars';
import { loadDianjiScriptView, DIANJI_SCRIPT_VIEWS } from '../../utils/dianjiScriptView';
import { drawLingqian, resolveLingqianSeed, JIAO_MODES, JIAO_FACES } from './core/lingqianCast';
import {
	buildLingqianSnapshotText, findLingqianSet, findLingqianSign, lingqianOrdinal, lingqianSetLabel,
	lingqianCategory, lingqianHighlightRanges, lingqianNoteText, lingqianEditionText,
	LINGQIAN_SET_META, LINGQIAN_SET_KEYS, DEFAULT_LINGQIAN_SET, LINGQIAN_JIE_META, DEFAULT_LINGQIAN_VISIBLE,
	LINGQIAN_CATEGORY_OPTIONS, LINGQIAN_FENLEI_LABEL, LINGQIAN_VISIBLE_LABELS,
} from './lingqianSnapshot';
import { saveModuleAISnapshot, clearModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { SCRIPT_KEEP_CLASS, SCRIPT_APPLIED_EVENT, currentScriptMode } from '../../utils/scriptMode';
import { openKentangCaseDrawer, getKentangSavedCasePayload } from '../../utils/kentangCaseSave';
import { definePageSettings } from '../../utils/pageSettingsStore';
import SpaceTimePanel, { buildDateTimeFromFields } from '../comp/SpaceTimePanel';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import {
	subscribeRemoteNongli, timePatchFromDateTime, geoPatchFromRec, snapshotMetaFromFields, buildQiKeTimeLines,
} from '../../utils/divinationTimeDraft';

const TabPane = Tabs.TabPane;
// 摇签动画时长(与样式里 horosa-lot-shake 的 1.1s 同值;到点才翻出签纸)
const SHAKE_MS = 1100;

// 排盘设置跨会话保留(全站单源件)。签谱 / 确认方式 / 种子来源 / 文字 / 问类 / 显示项是口径;
// 签号、手动种子、所问是每一签的输入,不进。「手动」种子来源不进候选(与灵棋、塔罗同口径)。
// 签文字形没选过时跟界面走:繁体界面看繁体,日文界面看原书字,其余看简体
function displayOfInterface(){
	const m = currentScriptMode();
	return m === 'hant' ? 'hant' : (m === 'ja' ? 'orig' : 'hans');
}
export const LINGQIAN_PAGE_SETTINGS = definePageSettings('horosa.lingqian.settings.v1', {
	set: { label: '签谱', def: DEFAULT_LINGQIAN_SET, oneOf: LINGQIAN_SET_KEYS.slice() },
	jiao: { label: '掷筊确认', def: 'one', oneOf: JIAO_MODES.map((m)=>m.value) },
	seedMode: { label: '种子来源', def: 'random', oneOf: ['random', 'time_seed'] },
	display: { label: '文字', def: 'hans', oneOf: DIANJI_SCRIPT_VIEWS.map((v)=>v.value) },
	category: { label: '问类', def: 'general', oneOf: LINGQIAN_CATEGORY_OPTIONS.map((o)=>o.value) },
	visible: { label: '显示项', type: 'map', keys: Object.keys(DEFAULT_LINGQIAN_VISIBLE).reduce((acc, k)=>{ acc[k] = { def: DEFAULT_LINGQIAN_VISIBLE[k] }; return acc; }, {}) },
}, { effectiveDefaults: ()=>({ display: displayOfInterface() }) });

class LingQianMain extends Component {
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	constructor(p){
		super(p);
		const stored = LINGQIAN_PAGE_SETTINGS.load();
		this.state = {
			set: DEFAULT_LINGQIAN_SET, jiao: 'one', seedMode: 'random', display: 'hans', category: 'general',
			...stored,
			display: LINGQIAN_PAGE_SETTINGS.loadSaved().display || displayOfInterface(),
			visible: { ...DEFAULT_LINGQIAN_VISIBLE, ...(stored.visible || {}) },
			no: null, rounds: [], origin: null,   // origin: 'cast' 摇出 / 'manual' 手动查签 / 'case' 载自事盘
			castJiao: null,   // 这一签求得时的掷筊确认方式(随签冻结;之后改左栏档位只管下一次求签)
			shaking: false, manualPick: false, pickNo: 1, browseNo: null,
			manualSeed: null, lastSeed: '',
			question: '', conv: null,
			localFields: null,   // [自由起盘] 时间地点草稿(null = 跟主命盘;只作占时记录,恒不参与求签)
		};
		this.rootRef = createRef();
		this.shakeTimer = null;
		this.convSeq = 0;
		this.onTimeChanged = this.onTimeChanged.bind(this);
		this.changeGeo = this.changeGeo.bind(this);
		this.doCast = this.doCast.bind(this);
	}
	componentDidMount(){
		// 占时农历远程回包后重存快照(与灵棋同一条桥契约)
		this._unsubNongli = subscribeRemoteNongli(()=>{
			this.forceUpdate();
			if(this.state.no){ this.saveSnap(); }
		});
		if(typeof window !== 'undefined'){
			this._onSnapRefresh = (evt)=>{
				if(!evt || !evt.detail || evt.detail.module !== 'lingqian'){ return; }
				if(!this.state.no){ answerNothing(evt); return; }
				const t = this.buildSnapshot();
				if(t){ saveModuleAISnapshot('lingqian', t); evt.detail.snapshotText = t; }
			};
			window.addEventListener('horosa:refresh-module-snapshot', this._onSnapRefresh);
			this._onScriptApplied = ()=>{
				const display = LINGQIAN_PAGE_SETTINGS.loadSaved().display || displayOfInterface();
				if(display !== this.state.display){ this.setState({ display }); this.loadConv(display); }
			};
			window.addEventListener(SCRIPT_APPLIED_EVENT, this._onScriptApplied);
		}
		this.loadConv(this.state.display);
		this.restoreFromCurrentCase(true);
	}
	componentWillUnmount(){
		this.convSeq += 1;
		if(this._unsubNongli){ this._unsubNongli(); }
		if(typeof window !== 'undefined' && this._onSnapRefresh){
			window.removeEventListener('horosa:refresh-module-snapshot', this._onSnapRefresh);
			window.removeEventListener(SCRIPT_APPLIED_EVENT, this._onScriptApplied);
		}
		if(this.shakeTimer !== null){ clearTimeout(this.shakeTimer); this.shakeTimer = null; }
	}
	componentDidUpdate(prev, prevState){
		if(prev.value !== this.props.value && this.state.no){ this.saveSnap(); }
		if(prev.fields !== this.props.fields && this.props.fields){ this.restoreFromCurrentCase(); }
		if(prevState && (prevState.no !== this.state.no || prevState.set !== this.state.set) && typeof this.props.onResultChange === 'function'){
			this.props.onResultChange();
		}
	}

	// 显示字形:按档异步取换字函数(只认最新一次)
	loadConv(view){
		this.convSeq += 1;
		const mySeq = this.convSeq;
		loadDianjiScriptView(view).then((fn)=>{
			if(mySeq !== this.convSeq){ return; }
			this.setState({ conv: fn || null });
		});
	}

	setPersisted(key, val, thenSnap){
		this.setState({ [key]: val }, ()=>{ if(thenSnap && this.state.no){ this.saveSnap(); } });
		LINGQIAN_PAGE_SETTINGS.save({ [key]: val });
		if(key === 'display'){ this.loadConv(val); }
	}
	setVisible(k, on){
		this.setState({ visible: { ...this.state.visible, [k]: on } }, ()=>{ if(this.state.no){ this.saveSnap(); } });
		LINGQIAN_PAGE_SETTINGS.saveMapEntry('visible', k, on);
	}
	// 换签谱:已求得的签属于原签谱,换谱即清空(签号在另一套里是另一支签),AI 快照槽一并清掉;
	// 按签号查出来的那支,照同一个签号在新签谱里重查
	changeSet(key){
		LINGQIAN_PAGE_SETTINGS.save({ set: key });
		const set = findLingqianSet(key);
		const pickNo = Math.min(this.state.pickNo || 1, set ? set.count : 1);
		clearModuleAISnapshot('lingqian');
		const again = this.state.manualPick && this.state.origin === 'manual';
		this.setState({ set: key, no: null, rounds: [], origin: null, castJiao: null, lastSeed: '', pickNo, browseNo: null }, ()=>{
			if(again){ this.pick(pickNo); }
		});
	}

	// ── 时地(只作占时记录;恒不重求) ──
	activeFields(){ return this.state.localFields || this.props.fields || {}; }
	onTimeChanged(value){
		const dt = value && value.time;
		if(!dt){ return; }
		const base = this.state.localFields || this.props.fields || {};
		this.setState({ localFields: { ...base, ...timePatchFromDateTime(dt) } }, ()=>{ if(this.state.no){ this.saveSnap(); } });
	}
	changeGeo(rec){
		const base = this.state.localFields || this.props.fields || {};
		this.setState({ localFields: { ...base, ...geoPatchFromRec(rec, base) } }, ()=>{ if(this.state.no){ this.saveSnap(); } });
	}

	// ── 求签(两入口:摇签 doCast / 手动查签 pick;皆冻结) ──
	currentSet(){ return findLingqianSet(this.state.set); }
	doCast(){
		if(this.state.shaking){ return; }
		const set = this.currentSet();
		if(!set){ return; }
		const seed = resolveLingqianSeed(this.state.seedMode, this.state.manualSeed, this.activeFields());
		const r = drawLingqian(seed, { count: set.count, jiao: this.state.jiao });
		const reduce = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		if(this.shakeTimer !== null){ clearTimeout(this.shakeTimer); }
		this.setState({ no: r.no, rounds: r.rounds, origin: 'cast', castJiao: this.state.jiao, lastSeed: `${seed}`, shaking: !reduce, manualPick: false, browseNo: null }, ()=>{
			this.saveSnap();
			if(reduce){ return; }
			this.shakeTimer = setTimeout(()=>{ this.shakeTimer = null; this.setState({ shaking: false }); }, SHAKE_MS);
		});
	}
	pick(n){
		const set = this.currentSet();
		// 签号框清空时回传 null:不当作第一签,等用户输入
		if(n === null || n === undefined || `${n}`.trim() === ''){ return; }
		let v = Math.floor(Number(n));
		if(!set || !Number.isFinite(v)){ return; }
		v = Math.max(1, Math.min(set.count, v));
		this.setState({ pickNo: v, no: v, rounds: [], origin: 'manual', castJiao: null, lastSeed: '', browseNo: null }, ()=>this.saveSnap());
	}
	// 「在庙里求过了」:只是把签号框亮出来,写了号才查;已有一支签就把签号框对到它、不顶掉
	toggleManualPick(on){
		this.setState(on && this.state.no ? { manualPick: true, pickNo: this.state.no } : { manualPick: !!on });
	}
	// 再问一件事:回到问事那一屏(上一支没存就没了;存过的在右栏找得回来)
	askAgain(){
		if(this.shakeTimer !== null){ clearTimeout(this.shakeTimer); this.shakeTimer = null; }
		clearModuleAISnapshot('lingqian');
		this.setState({ no: null, rounds: [], origin: null, castJiao: null, lastSeed: '', shaking: false, manualPick: false, browseNo: null, question: '' });
	}
	openSaved(rec){ if(this.props.dispatch && rec){ this.props.dispatch({ type: 'user/applyCase', payload: rec }); } }
	clickReproduce(){
		if(!this.state.lastSeed){ return; }
		this.setState({ seedMode: 'manual', manualSeed: this.state.lastSeed });
	}

	// ── 快照 / 事盘 ──
	currentSign(){ return this.state.no ? findLingqianSign(this.state.set, this.state.no) : null; }
	buildSnapshot(){
		return buildLingqianSnapshotText({
			set: this.state.set, no: this.state.no, rounds: this.state.rounds, jiao: this.frozenJiao(),
			manualPick: this.state.origin === 'manual',
			question: this.state.question, category: this.state.category, visible: this.state.visible,
			timeLines: buildQiKeTimeLines(this.activeFields()),
		});
	}
	// 这一签的确认方式:求得时冻结的那一档(载自事盘的照存档);手动查签没有掷筊,沿用当前档只作说明
	frozenJiao(){ return this.state.castJiao || this.state.jiao; }
	saveSnap(){
		const t = this.buildSnapshot();
		if(t){ saveModuleAISnapshot('lingqian', t, snapshotMetaFromFields(this.activeFields(), { source: 'react', savedAt: Date.now() })); }
	}
	restoreFromCurrentCase(force){
		const saved = getKentangSavedCasePayload('lingqian');
		const p = saved && saved.payload;
		if(!p || !p.set || !findLingqianSign(p.set, p.no)){ return false; }
		if(!force && this.lastRestoredCaseId === saved.caseVersion){ return !!this.state.no; }
		const o = p.options && typeof p.options === 'object' ? p.options : {};
		this.lastRestoredCaseId = saved.caseVersion;
		this.setState({
			set: p.set, no: p.no, rounds: Array.isArray(p.rounds) ? p.rounds : [],
			origin: o.manualPick ? 'manual' : 'case', shaking: false, manualPick: false, pickNo: p.no, browseNo: null,
			lastSeed: o.seed !== undefined && o.seed !== null ? `${o.seed}` : '',
			jiao: o.jiao || this.state.jiao,
			castJiao: o.jiao || null,
			// 种子来源随档(灵棋同口径):存档是手动种子才切到手动并带回那段种子;空种子的手动档不切
			seedMode: (o.seedMode === 'manual' && !(o.seed !== undefined && o.seed !== null && `${o.seed}` !== '')) ? this.state.seedMode : (o.seedMode || this.state.seedMode),
			manualSeed: (o.seedMode === 'manual' && o.seed !== undefined && o.seed !== null && `${o.seed}` !== '') ? `${o.seed}` : this.state.manualSeed,
			display: o.display || this.state.display,
			question: o.question || '',
			category: o.category || this.state.category,
			visible: { ...DEFAULT_LINGQIAN_VISIBLE, ...(o.visible || {}) },
			localFields: null,
		}, ()=>this.saveSnap());
		if(o.display && o.display !== this.state.display){ this.loadConv(o.display); }
		return true;
	}
	clickSaveCase(){
		if(!this.state.no){ return; }
		openKentangCaseDrawer({
			dispatch: this.props.dispatch,
			fields: this.activeFields(),
			module: 'lingqian',
			label: '灵签',
			payload: {
				options: {
					jiao: this.frozenJiao(),
					seedMode: this.state.seedMode,
					seed: this.state.lastSeed,
					manualPick: this.state.origin === 'manual',
					question: this.state.question,
					category: this.state.category,
					display: this.state.display,
					visible: { ...this.state.visible },
					timeLines: buildQiKeTimeLines(this.activeFields()),
				},
				set: this.state.set,
				no: this.state.no,                       // 🔴 冻结签号(重算只回放,绝不重求)
				rounds: this.state.rounds.slice(),
				snapshot: this.buildSnapshot(),
			},
		});
	}
	getQuickDockConfig(){
		return {
			hasResult: !!this.state.no,
			primary: { key: 'cast', label: this.state.no ? '再求一签' : '摇签', onClick: ()=>this.doCast() },
			save: ()=>this.clickSaveCase(),
		};
	}

	// ── 文字:显示字形 + 罕见字回退 + 问类高亮(区间按原文算,换字形字数不变) ──
	shown(str){
		const s = `${str || ''}`;
		return this.state.conv ? this.state.conv(s) : s;
	}
	rich(text, keyPrefix){
		const src = `${text || ''}`;
		if(!src){ return null; }
		const shown = this.shown(src);
		const ranges = lingqianHighlightRanges(src, this.state.category);
		if(!ranges.length){ return rareSafeText(shown); }
		const out = [];
		let at = 0;
		ranges.forEach(([a, b], i)=>{
			if(a > at){ out.push(<span key={`${keyPrefix}-t${i}`}>{rareSafeText(shown.slice(at, a))}</span>); }
			out.push(<mark key={`${keyPrefix}-m${i}`} className="horosa-lingqian-mark">{rareSafeText(shown.slice(a, b))}</mark>);
			at = b;
		});
		if(at < shown.length){ out.push(<span key={`${keyPrefix}-tail`}>{rareSafeText(shown.slice(at))}</span>); }
		return out;
	}
	paragraphs(text, keyPrefix){
		return `${text || ''}`.split('\n').filter(Boolean).map((line, i)=><p key={`${keyPrefix}-${i}`}>{this.rich(line, `${keyPrefix}-${i}`)}</p>);
	}

	/** 左栏 */
	field(label, node, hint, row){
		return (
			<label className={`horosa-huangji-select-field${row ? ' horosa-heluo-switch-field' : ' is-wide'}`} key={label}>
				<span>{label}</span>
				{node}
				{hint ? <em className="horosa-guice-hint">{hint}</em> : null}
			</label>
		);
	}
	renderControls(){
		const s = this.state;
		const fields = this.activeFields();
		return (
			<>
			<XQSideSection iconName={sideSectionIcon('list')} title="签谱" storageKey="lingqian.book" className="horosa-side-input-section">
				<ul className="xq-pick" role="radiogroup" aria-label="签谱">
					{LINGQIAN_SET_KEYS.map((k)=>{
						const one = findLingqianSet(k);
						return (
							<li key={k} role="none"><button type="button" role="radio" aria-checked={s.set === k} title={LINGQIAN_SET_META[k] ? LINGQIAN_SET_META[k].note : ''} onClick={()=>{ if(s.set !== k){ this.changeSet(k); } }}>
								<span>{lingqianSetLabel(k)}</span><span>{one ? `共 ${one.count} 签` : ''}</span>
							</button></li>
						);
					})}
				</ul>
			</XQSideSection>
			<XQSideSection iconName={sideSectionIcon('target')} title="求签" storageKey="lingqian.cast" className="horosa-side-input-section">
				<div className="horosa-xlr-controls horosa-cnx-controls">
					{this.field('掷筊确认', (
						<XQSegmented value={s.jiao}
							onChange={(e)=>this.setPersisted('jiao', e.target.value)}
							options={JIAO_MODES.map((m)=>({ value: m.value, label: m.label }))} />
					))}
					{this.field('种子来源', (
						<XQSegmented value={s.seedMode}
							onChange={(e)=>this.setPersisted('seedMode', e.target.value)}
							options={[{ value: 'random', label: '随机' }, { value: 'time_seed', label: '时间' }, { value: 'manual', label: '手动' }]} />
					), s.seedMode === 'time_seed' ? '同一分钟同种子，可复现' : null)}
					{s.seedMode === 'manual' ? this.field('手动种子',
						<Input size="small" style={{ width: '100%' }} value={s.manualSeed === undefined || s.manualSeed === null ? '' : `${s.manualSeed}`}
							onChange={(e)=>this.setState({ manualSeed: e.target.value })} placeholder="任意数字或文字" />) : null}
					{s.lastSeed ? (
						<div className="horosa-lingqian-seed-hint">
							<i>种子</i><code title={s.lastSeed}>{s.lastSeed}</code>
							{s.seedMode === 'manual' ? null : <button type="button" className="xq-hall-link" onClick={()=>this.clickReproduce()}>锁定复现</button>}
						</div>
					) : null}
				</div>
			</XQSideSection>
			<XQSideSection iconName={sideSectionIcon('display')} title="显示" storageKey="lingqian.display" className="horosa-side-input-section">
				<div className="horosa-xlr-controls horosa-cnx-controls">
					{this.field('文字', (
						<XQSegmented value={s.display}
							onChange={(e)=>this.setPersisted('display', e.target.value)}
							options={DIANJI_SCRIPT_VIEWS.map((v)=>({ value: v.value, label: v.label }))} />
					))}
					<div className="xq-check-grid">
						{Object.keys(LINGQIAN_VISIBLE_LABELS).map((k)=>(
							<XQCheckbox key={k} checked={s.visible[k] !== false} onChange={(e)=>this.setVisible(k, e.target.checked)}>{LINGQIAN_VISIBLE_LABELS[k]}</XQCheckbox>
						))}
					</div>
				</div>
			</XQSideSection>
			<XQSideSection iconName={sideSectionIcon('time')} title="时间与地点" storageKey="lingqian.time">
				<SpaceTimePanel
					fields={fields}
					value={buildDateTimeFromFields(fields)}
					onTimeChange={this.onTimeChanged}
					onGeoChange={this.changeGeo}
				/>
			</XQSideSection>
			</>
		);
	}

	/** 中栏之一:还没有签 —— 写下所问、选问类、摇签(或按庙里求得的签号查) */
	renderAsk(){
		const s = this.state;
		const set = this.currentSet();
		return (
			<div className="xq-hall-inner horosa-lot-ask">
				<LotTube shaking={s.shaking} />
				<h2 className="horosa-cast-title is-center">{set ? lingqianSetLabel(set.key) : '灵签'}</h2>
				<input type="text" className="xq-hall-ask" value={s.question} maxLength={120} disabled={s.shaking} aria-label="所问之事"
					placeholder="写下想问的事，不写也可以"
					onChange={(e)=>this.setState({ question: e.target.value })}
					onKeyDown={(e)=>{ if(e.key !== 'Enter' || (e.nativeEvent && e.nativeEvent.isComposing)){ return; } if(s.manualPick){ this.pick(s.pickNo); }else{ this.doCast(); } }} />
				<div className="xq-hall-choices" role="radiogroup" aria-label="问类">
					{LINGQIAN_CATEGORY_OPTIONS.map((o)=>(
						<button key={o.value} type="button" role="radio" className="xq-hall-choice" aria-checked={s.category === o.value} onClick={()=>this.setPersisted('category', o.value, true)}>{o.label}</button>
					))}
				</div>
				{s.manualPick ? (
					<>
						<div className="horosa-lot-number">
							<InputNumber min={1} max={set ? set.count : 1} value={s.pickNo} aria-label="签号" onChange={(v)=>this.setState({ pickNo: v })} onPressEnter={()=>this.pick(this.state.pickNo)} />
							<span>{set ? `共 ${set.count} 签` : ''}</span>
						</div>
						<Button type="primary" className="xq-hall-act" disabled={!s.pickNo} onClick={()=>this.pick(s.pickNo)}>看签文</Button>
						<div className="xq-hall-links"><button type="button" className="xq-hall-link" onClick={()=>this.toggleManualPick(false)}>还是自己摇一支</button></div>
					</>
				) : (
					<>
						<Button type="primary" className="xq-hall-act" disabled={s.shaking} title={s.jiao === 'none' ? undefined : '落出一支后掷筊请示，没得圣筊就放回去重摇'} onClick={this.doCast}>{s.shaking ? '正在摇签' : '摇签'}</Button>
						<div className="xq-hall-links"><button type="button" className="xq-hall-link" disabled={s.shaking} onClick={()=>this.toggleManualPick(true)}>在庙里已经求到签了，按签号看</button></div>
					</>
				)}
			</div>
		);
	}

	// 掷筊经过:每一掷一对筊杯;不止一轮的说明放回重摇了几次
	renderRite(){
		const s = this.state;
		if(s.browseNo || s.origin === 'manual' || !s.rounds.length){ return null; }
		const last = s.rounds[s.rounds.length - 1];
		return (
			<div className="horosa-lot-rite">
				{last.throws.length ? (
					<div className="horosa-lot-jiao-row">
						{last.throws.map((f, i)=>(
							<span key={i} title={JIAO_FACES[f] ? JIAO_FACES[f].tip : ''}><JiaoPair face={f} /><em>{JIAO_FACES[f] ? JIAO_FACES[f].label : f}</em></span>
						))}
					</div>
				) : null}
				{s.rounds.length > 1 ? <p>{`第 ${s.rounds.length} 轮才算数：前 ${s.rounds.length - 1} 轮未得圣筊，签放回重求`}</p> : null}
			</div>
		);
	}

	/** 中栏之二:签纸与解说 */
	renderLot(sign){
		const s = this.state;
		const set = this.currentSet();
		const browsing = !!s.browseNo;
		const cat = lingqianCategory(s.category);
		const jie = LINGQIAN_JIE_META.filter((m)=>sign[m.key] && s.visible[m.key] !== false);
		const fenleiKeys = sign.fenlei && s.visible.fenlei !== false ? Object.keys(sign.fenlei) : [];
		const asked = fenleiKeys.filter((k)=>cat.fenlei.indexOf(k) >= 0);
		const gushi = s.visible.gushi === false ? '' : sign.gushi;
		const nothing = !jie.length && !fenleiKeys.length && !gushi;
		return (
			<div className="xq-hall-inner horosa-lot">
				{s.question && !browsing ? <p className="xq-hall-lead"><span>所问：</span><span className={userNameClass(s.question) || undefined}>{s.question}</span></p> : null}
				<h2 className="xq-hall-title horosa-lot-title"><span>{lingqianOrdinal(sign.no)}</span>{sign.grade ? <span className="horosa-lot-grade" data-horosa-i18n="lqgrade cnyibu">{this.shown(sign.grade)}</span> : null}</h2>
				<div key={`${set.key}-${sign.no}`} data-horosa-export-root="lingqian" className={`horosa-lot-slip ${SCRIPT_KEEP_CLASS}`}>
					<span className="horosa-lot-slip-book">{rareSafeText(this.shown(set.book))}</span>
					<div className="horosa-lot-verse">
						{sign.verse.length ? sign.verse.map((v, i)=><p key={i}>{this.rich(v, `v${i}`)}</p>) : <p className="is-missing">{this.shown('本签原书无签诗')}</p>}
					</div>
					{sign.story ? <span className="horosa-lot-slip-story">{rareSafeText(this.shown(sign.story))}</span> : null}
					{sign.stems ? <span className="horosa-lot-slip-stems">{this.shown(sign.stems)}</span> : null}
				</div>
				{this.renderRite()}
				{browsing ? (
					<div className="xq-hall-links">
						{s.no ? <button type="button" className="xq-hall-link" onClick={()=>this.setState({ browseNo: null })}>回到求得的那一支</button> : null}
						<button type="button" className="xq-hall-link" onClick={()=>this.pick(s.browseNo)}>这就是我求到的签</button>
						{s.no ? null : <button type="button" className="xq-hall-link" onClick={()=>this.setState({ browseNo: null })}>合上签谱</button>}
					</div>
				) : (
					<>
					<Button type="primary" className="xq-hall-act" onClick={this.doCast}>再求一签</Button>
					<div className="xq-hall-links">
						<button type="button" className="xq-hall-link" onClick={()=>this.clickSaveCase()}>存下这支签</button>
						<button type="button" className="xq-hall-link" onClick={()=>this.askAgain()}>再问一件事</button>
					</div>
					</>
				)}
				<div className="xq-reading">
					{fenleiKeys.length ? (
						<section>
							<h3>分类断</h3>
							<dl className="horosa-lot-fenlei">
								{asked.concat(fenleiKeys.filter((k)=>asked.indexOf(k) < 0)).map((k)=>(
									<div key={k} className={asked.indexOf(k) >= 0 ? 'is-asked' : undefined}>
										<dt>{LINGQIAN_FENLEI_LABEL[k] || k}</dt>
										<dd className={SCRIPT_KEEP_CLASS}>{rareSafeText(this.shown(sign.fenlei[k]))}</dd>
									</div>
								))}
							</dl>
						</section>
					) : null}
					{jie.map((m)=>(
						<section key={m.key}><h3>{m.label}</h3><div className={SCRIPT_KEEP_CLASS}>{this.paragraphs(sign[m.key], m.key)}</div></section>
					))}
					{gushi ? <section><h3>典故</h3><div className={SCRIPT_KEEP_CLASS}>{this.paragraphs(gushi, 'gushi')}</div></section> : null}
					{nothing ? <section><p className="xq-reading-quiet">{set.fields.length ? '没有可列的解说' : '原书只有签诗'}</p></section> : null}
				</div>
			</div>
		);
	}
	renderCenter(){
		const s = this.state;
		const sign = s.browseNo ? findLingqianSign(s.set, s.browseNo) : this.currentSign();
		return <div className="xq-hall horosa-lot-hall">{sign && !s.shaking ? this.renderLot(sign) : this.renderAsk()}</div>;
	}

	/** 右栏 */
	renderAux(){
		const s = this.state;
		const set = this.currentSet();
		const sign = s.browseNo ? findLingqianSign(s.set, s.browseNo) : this.currentSign();
		if(!set){ return null; }
		return (
			<Tabs renderTabBar={renderWholeTabBar} size="small" className="horosa-xlr-aux horosa-cnx-aux horosa-lingqian-aux">
				<TabPane tab="整本签谱" key="book">
					<LotIndex key={set.key} set={set} current={sign && !s.shaking ? sign.no : null} shown={(t)=>this.shown(t)} onPick={(n)=>this.setState({ browseNo: n === s.no ? null : n })} />
				</TabPane>
				<TabPane tab="存过的签" key="saved"><SavedLots onOpen={(r)=>this.openSaved(r)} /></TabPane>
				<TabPane tab="出处" key="source">
					<div className="horosa-lingqian-source">
						<h3 className={SCRIPT_KEEP_CLASS}>{set.book}</h3>
						<p>{LINGQIAN_SET_META[set.key] ? LINGQIAN_SET_META[set.key].note : ''}</p>
						<p className={SCRIPT_KEEP_CLASS}>{lingqianEditionText(set)}</p>
						<p>许可：{set.source.license}</p>
						{set.source.sourceUrl ? <p className="horosa-lingqian-url">{set.source.sourceUrl}</p> : null}
						{sign && Array.isArray(sign.notes) && sign.notes.length ? (
							<>
								<h3>校记</h3>
								{sign.notes.map((n, i)=><p key={i} className={SCRIPT_KEEP_CLASS}>{rareSafeText(this.shown(lingqianNoteText(n.v)))}</p>)}
							</>
						) : null}
					</div>
				</TabPane>
			</Tabs>
		);
	}

	render(){
		const slot = this.props.slot;
		if(slot === 'controls'){ return this.renderControls(); }
		if(slot === 'center'){ return <div className="horosa-huangji-page horosa-lingqian-page horosa-huangji-redesign" data-horosa-i18n='lingqian cnyibu'>{this.renderCenter()}</div>; }
		if(slot === 'aux'){ return <div className="horosa-huangji-page horosa-lingqian-page horosa-huangji-redesign" data-horosa-i18n='lingqian cnyibu'>{this.renderAux()}</div>; }
		return (
			<div className="horosa-huangji-page horosa-xlr-page horosa-lingqian-page horosa-astro-redesign horosa-huangji-redesign" data-horosa-i18n='lingqian cnyibu' ref={this.rootRef}
				style={{ height: this.props.height || '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
				<div className="horosa-astro-layout horosa-astro-redesign-layout horosa-huangji-redesign-layout">
					<div className="horosa-astro-redesign-grid horosa-huangji-redesign-grid">
						<div className="horosa-astro-context-panel horosa-astro-input-panel horosa-huangji-input-panel">
							<div className="horosa-side-panel-heading">
								<div>
									<div className="horosa-side-panel-title">灵签设置</div>
									<div className="horosa-side-panel-subtitle">签谱 · 掷筊 · 显示</div>
								</div>
							</div>
							{this.renderControls()}
						</div>
						<div className="horosa-chart-stage horosa-chart-stage-redesign horosa-huangji-chart-panel xq-chart-renderer">
							<div className="horosa-huangji-board-host">{this.renderCenter()}</div>
						</div>
						<div className="horosa-inspector-panel horosa-astro-content-panel horosa-huangji-info-panel">
							<div className="horosa-side-panel-heading horosa-huangji-info-heading-main">
								<div>
									<div className="horosa-side-panel-title">签谱</div>
									<div className="horosa-side-panel-subtitle">翻看 · 存过的 · 出处</div>
								</div>
							</div>
							{this.renderAux()}
						</div>
					</div>
				</div>
			</div>
		);
	}
}
export default LingQianMain;
