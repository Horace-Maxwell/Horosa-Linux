// 卜 · 风水。右侧竖排选看法(二十种,分六组);左栏第一节恒是「房屋」(坐向、入宅年与元运、命主、流年),各法共用一份;
// 十八种理气看法走 LiqiWorkspace(左选项 / 中结论与盘 / 右解读),户型图两法(纳气、八卦阳宅)走本文件的画布,版面同样三栏。
// 「这套房子」由本组件保管(desk/houseModel:房屋 + 各法选项 + 看盘方式),随改随记在本机;底栏可存成事盘(连户型图与标记)、载入、另起一套。
import React, { Component, createRef } from 'react';
import { Modal, message } from 'antd';
import { getDvaApp } from 'umi';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import FengShuiEngine, { MARKER_TYPES, DISK_SKINS } from './fengshuiEngine';
import { saveModuleAISnapshot, loadModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import LiqiWorkspace, { SCHOOL_CN } from './LiqiWorkspace';
import { definePageSettings } from '../../utils/pageSettingsStore';
import { watchChartScript } from '../../utils/chartDrawGuard';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { dialogOpen } from '../../utils/openDialogs';
import { getStore } from '../../utils/storageutil';
import { getLocalCase, upsertLocalCase, listLocalCases, getCaseTypeMeta } from '../../utils/localcases';
import { openKentangCaseDrawer, caseRestoreKey, parseKentangCasePayload } from '../../utils/kentangCaseSave';
import { rememberSubTab, recallSubTab } from '../../constants/SubTabRegistry';
import QuickDockBar from '../common/QuickDockBar';
import { markCaseDetached } from '../common/quickDockTargets';
import HouseSection from './desk/HouseSection';
import Headline from './desk/Headline';
import MethodRail from './desk/MethodRail';
import { METHOD_KEYS } from './desk/methods';
import PlanCanvas from './desk/PlanCanvas';
import PlanSide from './desk/PlanSide';
import PlanReading from './desk/PlanReading';
import WholeDisc from './desk/WholeDisc';
import { XQSegmented } from '../xq-ui';
import ExportMenu from './desk/ExportMenu';
import { planHead, naqiReady } from './desk/planKit';
import { blankPlanSrc, BLANK_FRAME } from './desk/blankPlan';
import { houseView, normalizeDesk, patchHouse, readDesk, writeDesk } from './desk/houseModel';
import { CASE_TYPE, caseSupported, caseText, houseCasePayload, parseHouseCase, putPlan, clearPlan, houseSignature, planSignature, deskIsBlank, houseCaseTitle, readPlanDraft, writePlanDraft } from './desk/houseCase';
import { isWholeReport, saveWholeReport } from '../../utils/wholeReport';

// 理气/水法/大卦/形势/择日 —— 纯前端流派（不依赖户型图，走 LiqiWorkspace）。
// 🔴 新增任何纯前端派必须同时进本表（LIQI_SET 是 onVm 守的判据）——漏登记 = 画布快照覆盖本派快照。
export const LIQI_SCHOOLS = ['bazhai', 'xuankong', 'sanhe', 'jinsuo', 'qiankun', 'zibai', 'fuxing', 'jingyin', 'dagua', 'xingshi', 'zeri',
	'liufa', 'mingli', 'luopan', 'daxuankong', 'shuilong', 'huasha', 'zhaiduan'];
const LIQI_SET = new Set(LIQI_SCHOOLS);

// 排盘设置跨会话保留(用户实报同类:设置改了之后每次重开软件都要重设):本页的「流派」—— 纳气 / 八卦阳宅 / 十八个理气派。
// 这一宅自己的输入(坐向、入宅年、命主、各法选项)另记一份(desk/houseModel.readDesk);户型图与标记也另记一份(desk/houseCase.readPlanDraft)。
export const FENGSHUI_PAGE_SETTINGS = definePageSettings('horosa.fengshui.settings.v1', {
	school: { def: 'naqi', oneOf: ['naqi', 'bagua'].concat(LIQI_SCHOOLS) },
	diskSkin: { label: '盘面样式(罗盘)', def: 'draw', oneOf: DISK_SKINS.map((s)=>s.key) },   // 罗盘的盘面样式(显示偏好;控件只在放了罗盘之后才出现,值住在画布引擎里)
});
const DESK_SAVE_MS = 400;
const PLAN_SAVE_MS = 900;
const PLAN_UNREAD = '（没读过）';   // 与任何一份户型图的签名都不同
const LOAD_SAY = {
	heic: 'HEIC 照片这里打不开，先在「照片」里导出成 JPG 再放进来',
	type: '这不是图片，换一个试试',
	broken: '这张图打不开，可能是坏的，换一张试试',
};
const hasFiles = (ev) => Array.from((ev.dataTransfer && ev.dataTransfer.types) || []).indexOf('Files') >= 0;

function dvaStore() { try { const app = getDvaApp(); return app && app._store ? app._store : null; } catch (e) { return null; } }
function userStateNow() {
	const st = dvaStore();
	try { const s = st ? st.getState() : null; if (s && s.user) { return s.user; } } catch (e) { /* 退回全局快照 */ }
	const g = getStore();
	return g && g.user ? g.user : null;
}
const currentCaseCid = (us) => { const c = us && us.currentCase; return c && c.cid && c.cid.value ? `${c.cid.value}` : ''; };
const isHouseCase = (rec) => !!rec && getCaseTypeMeta(rec.caseType || rec.sourceModule).value === CASE_TYPE;
// 已还原过的那次载入:重挂时不把同一次载入再还原一遍
let LAST_RESTORED = '';

const PLAN_VIEWS = [{ value: 'plan', label: '户型图' }, { value: 'disc', label: '整张盘' }];

class FengShuiMain extends Component {
	// 渲染守卫:宿主无关 dispatch 不再全树重渲(nextState 引用变照常放行;
	// 开关 horosa.perf.chartSCU,语义详 chartUpdateGuard.wrapperPropsEqual)。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}

	constructor(props) {
		super(props);
		// 上次亲手选的流派(没存过 = 纳气盘法)。上次停在理气派时,同时记为「最近一次理气派」,理气工作区据此挂载。
		// 从搜索 / 别处点名进来的(currentSubTab)、本次打开里停过的那一种优先。
		const savedSchool = recallSubTab('fengshui', METHOD_KEYS, props.currentSubTab, FENGSHUI_PAGE_SETTINGS.load().school);
		this.state = { vm: null, whole: false, palette: false, dragging: false, loading: false, school: savedSchool, desk: readDesk(), linkedCid: '', savedSig: '', frameFrom: '', ...(LIQI_SET.has(savedSchool) ? { lastLiqiSchool: savedSchool } : {}) };
		this.rootRef = createRef();
		this.canvasRef = createRef();
		this.fileInputRef = createRef();
		this.engine = null;
		this.resizeObserver = null;
		this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);
		this.handleKeyDown = this.handleKeyDown.bind(this);
		this.onVm = this.onVm.bind(this);
		this.onDesk = this.onDesk.bind(this);
		this.onSchoolChange = this.onSchoolChange.bind(this);
		this.pickImage = this.pickImage.bind(this);
		this.frameHouse = this.frameHouse.bind(this);
		this.onStoreChange = this.onStoreChange.bind(this);
		this.flushDesk = this.flushDesk.bind(this);
		this.deskTimer = null;
		this.planTimer = null;
		this.unsaved = {};   // 哪样东西正记不进本机
		this.planSig = null;       // 上次记到本机的那一份户型图;null = 还没读完上次留下的,先别写
		this.dragDepth = 0;
		this.onPaste = this.onPaste.bind(this);
		this.flushPlan = this.flushPlan.bind(this);
		this.exportPlan = this.exportPlan.bind(this);
		this.renderChip = this.renderChip.bind(this);
		this.pendingSave = null;   // 点了「存为事盘」、表单还没交:交了以后把新存的那一条连上
		this.lastCaseKey = '';
		this.restoreSeq = 0;
	}

	componentDidMount() {
		const canvas = this.canvasRef.current;
		if (!canvas) return;
		this.engine = new FengShuiEngine(canvas, { onChange: this.onVm });
		// 流派是从保存值恢复的:恢复成「八卦阳宅法」时,引擎要跟上(引擎出厂是纳气;不同步 = 下拉显示八卦、画布却按纳气算)。
		// 同步完把撤销栈重置到这一刻:setTechMode 会压一步历史,不重置的话一打开「撤销」就亮着,点一下引擎退回纳气、
		// 下拉却还显示八卦阳宅法 —— 正是上面那句要防的错位。恢复出来的流派就是本次会话的起点,不该是一步可撤销的操作。
		const savedSkin = FENGSHUI_PAGE_SETTINGS.load().diskSkin;   // 上次亲手选的盘面样式(没存过 = 绘制盘)
		const restoreBagua = this.state.school === 'bagua';
		if (restoreBagua) { this.engine.setTechMode('bagua'); }
		if (savedSkin !== 'draw') { this.engine.setDiskSkin(savedSkin); }
		if (restoreBagua || savedSkin !== 'draw') { this.engine.initHistory(); this.engine.emit(); }
		const host = canvas.parentElement;
		if (host && 'ResizeObserver' in window) {
			this.resizeObserver = createDeferredResizeObserver(() => this.engine && this.engine.resize());
			this.resizeObserver.observe(host);
		}
		setTimeout(() => this.engine && this.engine.resize(), 0);
		window.addEventListener('keydown', this.handleKeyDown);
		window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		window.addEventListener('pagehide', this.flushDesk);
		window.addEventListener('pagehide', this.flushPlan);
		window.addEventListener('paste', this.onPaste);
		// 载入风水事盘不改左栏(不触发 fields 变化):看全局状态里的「载入代次」变没变
		const store = dvaStore();
		if (store && typeof store.subscribe === 'function') { this._unsubscribe = store.subscribe(this.onStoreChange); }
		if (!store || !this.restoreFromCase()) { this.restoreDraft(); }
		// 界面简繁切换:罗盘是 canvas 画的字,重画一遍
		this._detachScript = watchChartScript(() => this.engine && this.engine.drawAll());
	}

	componentDidUpdate(prevProps) {
		const want = this.props.currentSubTab;
		if (want !== prevProps.currentSubTab && want !== this.state.school && METHOD_KEYS.indexOf(want) >= 0) { this.onSchoolChange(want); }
	}

	componentWillUnmount() {
		if (this._detachScript) { this._detachScript(); this._detachScript = null; }
		if (this.resizeObserver) this.resizeObserver.disconnect();
		window.removeEventListener('keydown', this.handleKeyDown);
		window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		window.removeEventListener('pagehide', this.flushDesk);
		window.removeEventListener('pagehide', this.flushPlan);
		window.removeEventListener('paste', this.onPaste);
		if (this._unsubscribe) { this._unsubscribe(); this._unsubscribe = null; }
		this.restoreSeq += 1;
		this.flushDesk();
		this.flushPlan();
		if (this.engine) this.engine.destroy();
	}

	// ── 这套房子(房屋 + 各法选项 + 看盘方式):改了先进状态,过一会儿记到本机;离开页面立刻记 ──
	onDesk(change) {
		this.setState((st) => ({ desk: change(st.desk) }), () => {
			clearTimeout(this.deskTimer);
			this.deskTimer = setTimeout(this.flushDesk, DESK_SAVE_MS);
		});
	}
	flushDesk() {
		if (this.deskTimer === null) { return; }
		clearTimeout(this.deskTimer);
		this.deskTimer = null;
		this.kept('desk', writeDesk(this.state.desk));
	}
	// 记不进本机(多半是空间满了):这一阵只提醒一次,记成功了再重新算
	kept(what, ok) {
		if (ok === false && !this.unsaved[what]) { message.warning('这套房子没能记到本机，可能是存储空间不够。关掉软件前请先「存为事盘」或腾出空间。', 8); }
		this.unsaved[what] = ok === false;
		return ok !== false;
	}
	// 户型图与图上的东西同样随改随记。上次留下的读回来之前不写,免得空画布把它盖掉
	restoreDraft() {
		const plan = readPlanDraft();
		if (!plan) { this.planSig = ''; return; }
		const seq = this.restoreSeq;
		const stale = () => seq !== this.restoreSeq || !this.engine;
		putPlan(this.engine, plan, stale, () => { if (!stale()) { this.planSig = planSignature(this.engine); } });
	}
	notePlan() {
		if (this.planSig === null) { return; }
		clearTimeout(this.planTimer);
		this.planTimer = setTimeout(this.flushPlan, PLAN_SAVE_MS);
	}
	flushPlan() {
		if (this.planTimer === null) { return; }
		clearTimeout(this.planTimer);
		this.planTimer = null;
		const sig = planSignature(this.engine);
		if (sig !== this.planSig && this.kept('plan', writePlanDraft(this.engine))) { this.planSig = sig; }
	}

	pickImage() { if (this.fileInputRef.current) { this.fileInputRef.current.click(); } }
	// 选的、拖进来的、粘贴的都走这里
	takeFile(file) {
		if (!file || !this.engine) { return; }
		this.restoreSeq += 1;   // 正在载入的事盘作废:以刚选的这张图为准
		if (this.planSig === null) { this.planSig = ''; }
		const liqi = LIQI_SET.has(this.state.school);
		const seq = this.restoreSeq;
		const stale = () => seq !== this.restoreSeq || !this.engine;
		this.setState({ loading: true });
		this.engine.loadImageFile(file).then((why) => {
			if (stale() || why === 'stale') { return; }
			this.setState({ loading: false });
			if (why) { message.warning(LOAD_SAY[why] || LOAD_SAY.broken); return; }
			if (liqi) { this.onDesk((d) => ({ ...d, view: { ...d.view, board: 'plan' } })); }
		});
	}
	takeBlank() {
		if (!this.engine) { return; }
		this.restoreSeq += 1;
		if (this.planSig === null) { this.planSig = ''; }
		const seq = this.restoreSeq, src = blankPlanSrc();
		this.engine.loadSeq += 1;   // 还在解的那张照片作废:以这张空白方格为准
		this.setState({ loading: false });
		if (src) { this.engine.useImage(src, { frame: BLANK_FRAME, stale: () => seq !== this.restoreSeq || !this.engine }); }
	}
	dropPlan() {
		this.restoreSeq += 1;   // 正在打开的那张也不要了
		this.setState({ loading: false });
		clearPlan(this.engine);
	}
	isPageShown() { const el = this.rootRef.current; return !!el && el.offsetParent !== null; }
	onPaste(ev) {
		if (!this.isPageShown() || dialogOpen()) { return; }
		const t = ev.target;
		if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) { return; }
		const file = Array.from((ev.clipboardData && ev.clipboardData.files) || [])[0];
		if (file) { ev.preventDefault(); this.takeFile(file); }
	}
	// 拖文件进来:进出按层数记,拖过里面的元素时提示不闪
	dropZone() {
		return {
			onDragEnter: (ev) => { if (!hasFiles(ev)) { return; } ev.preventDefault(); this.dragDepth += 1; if (!this.state.dragging) { this.setState({ dragging: true }); } },
			onDragOver: (ev) => { if (hasFiles(ev)) { ev.preventDefault(); } },
			onDragLeave: (ev) => { if (!hasFiles(ev)) { return; } this.dragDepth = Math.max(0, this.dragDepth - 1); if (!this.dragDepth) { this.setState({ dragging: false }); } },
			onDrop: (ev) => {
				if (!hasFiles(ev)) { return; }
				ev.preventDefault();
				this.dragDepth = 0;
				this.setState({ dragging: false });
				this.takeFile(Array.from(ev.dataTransfer.files || [])[0]);
			},
		};
	}
	// 叠图时「框出房屋」:去户型图那一页拖一个框,框好了再点回来
	frameHouse() {
		const from = this.state.school;
		this.onSchoolChange(this.engine && this.engine.techMode === 'bagua' ? 'bagua' : 'naqi');
		if (this.engine) { this.engine.startDrawRect(); }
		this.setState({ frameFrom: LIQI_SET.has(from) ? from : '' });
	}
	// 给理气那几张盘叠图用:图、房屋框、图上正北朝哪(画布上还没定门向 / 正北时为 null)
	planProp() {
		const e = this.engine;
		if (!e || !e.imgLoaded || !e.img || !e.img.src) { return null; }
		const known = e.techMode === 'bagua' ? e.baguaOrient !== null && e.baguaOrient !== undefined : e.unitAzimuth !== null && e.unitAzimuth !== undefined && e.doorImageAngle !== null && e.doorImageAngle !== undefined;
		const marks = e.markers.map((m) => ({ id: m.id, type: m.type, label: m.label, short: m.short, color: m.color, x: m.x, y: m.y, mode: m.mode || 'naqi' }));
		const rect = e.rect && e.rect.active ? e.rect : e.rectBefore;
		return { src: e.img.src, w: e.img.width, h: e.img.height, rect: rect ? { ...rect } : null, north: known ? e.getDiskRotation() : null, markers: marks.filter((m) => m.mode === e.techMode), marks };
	}

	// ── 事盘 ──
	onStoreChange() {
		const us = userStateNow();
		const cur = currentCaseCid(us);
		if (this.state.linkedCid && this.state.linkedCid !== cur) {
			this.setState((st) => (st.linkedCid && st.linkedCid !== cur ? { linkedCid: '', savedSig: '' } : null));
		}
		const key = caseRestoreKey(CASE_TYPE, us) || '';
		if (key !== this.lastCaseKey) { this.lastCaseKey = key; if (key) { this.restoreFromCase(us); } }
		if (this.pendingSave && cur && cur !== this.pendingSave.prevCid) {
			const fresh = !this.pendingSave.known.has(cur) && isHouseCase(getLocalCase(cur));
			const sig = this.pendingSave.sig;
			this.pendingSave = null;   // 存下的是别的(或别处换了当前事盘):不再等
			if (fresh) { this.setState({ linkedCid: cur, savedSig: sig }); }
		}
	}
	restoreFromCase(us) {
		const user = us || userStateNow();
		const key = caseRestoreKey(CASE_TYPE, user);
		this.lastCaseKey = key || '';
		if (!key || key === LAST_RESTORED) { return false; }
		const cid = currentCaseCid(user);
		const rec = cid ? getLocalCase(cid) : null;
		const got = isHouseCase(rec) ? parseHouseCase(parseKentangCasePayload(rec.payload)) : null;
		if (!got) { return false; }
		LAST_RESTORED = key;
		this.pendingSave = null;
		this.restoreSeq += 1;
		const seq = this.restoreSeq;
		const stale = () => seq !== this.restoreSeq || !this.engine;
		this.onSchoolChange(got.school);
		this.onDesk(() => got.desk);
		putPlan(this.engine, got.plan, stale, (err) => {
			if (stale()) { return; }
			if (err) { message.info('这一条里的户型图读不出来，其余的都已载入'); }
			if (this.planSig === null) { this.planSig = PLAN_UNREAD; }   // 本机还留着别的房子的户型图:这一套没有图也要写一次,把它清掉
			this.notePlan();
			this.setState((st) => ({ loading: false, linkedCid: cid, savedSig: houseSignature(st.desk, this.engine) }));
		});
		return true;
	}
	caseBody() {
		const { school, desk } = this.state;
		return houseCasePayload({ school, desk, engine: this.engine, snapshot: caseText(school, this.engine, loadModuleAISnapshot('fengshui')) });
	}
	saveCase() {
		this.pendingSave = {
			prevCid: currentCaseCid(userStateNow()), sig: houseSignature(this.state.desk, this.engine),
			known: new Set(listLocalCases({ includeArchived: true }).map((r) => `${r && r.cid}`)),
		};
		const zhu = this.state.desk.house;
		openKentangCaseDrawer({
			dispatch: this.props.dispatch, fields: this.props.fields, module: CASE_TYPE, label: '风水', payload: this.caseBody(),
			// 一套房子没有起课时刻:时间记存下的这一刻,不带左栏地点;性别记命主的
			recordPatch: { event: houseCaseTitle(this.state.desk, this.state.school), gender: zhu.zhuYear === '' ? '' : (zhu.zhuMale ? 1 : 0), divTime: undefined, lat: undefined, lon: undefined, gpsLat: undefined, gpsLon: undefined, pos: '' },
		});
	}
	// 把改动存回载入的那一条(用户自己点,不自动写)
	updateCase() {
		const rec = getLocalCase(this.state.linkedCid);
		if (!isHouseCase(rec)) { this.setState({ linkedCid: '', savedSig: '' }); message.info('那条事盘已经不在了，可以重新存一条'); return; }
		const old = parseKentangCasePayload(rec.payload) || {};
		try {
			upsertLocalCase({ cid: rec.cid, payload: { ...old, ...this.caseBody(), savedAt: new Date().toISOString() } });
			this.setState({ savedSig: houseSignature(this.state.desk, this.engine) });
			message.success('已存回这一条');
		} catch (e) { message.error('没存进去，可能是存储空间不够'); }
	}
	// 另起一套:房屋、各法选项、户型图与标记都清掉;有没存过的东西先问一句,都存好了就直接清
	newHouse() {
		const clear = () => {
			this.restoreSeq += 1;
			const cid = this.state.linkedCid;
			const us = userStateNow();
			if (cid && currentCaseCid(us) === cid) { markCaseDetached(CASE_TYPE, cid, caseRestoreKey('dock', us)); }
			this.pendingSave = null;
			clearPlan(this.engine);
			this.setState({ linkedCid: '', savedSig: '', loading: false });
			this.onDesk((d) => normalizeDesk({ view: { ...d.view, board: 'grid', planFacing: '' } }));
		};
		if (deskIsBlank(this.state.desk, this.engine) || (this.state.linkedCid && !this.isDirty())) { clear(); return; }
		Modal.confirm({
			title: '清空这一页，另起一套？', okText: '另起一套', cancelText: '取消', autoFocusButton: 'cancel', onOk: clear,
			content: '坐向、命主、八方实况、户型图和标记都会清掉，没存过的找不回来。',
		});
	}
	isDirty() { return this.state.savedSig !== houseSignature(this.state.desk, this.engine); }

	onVm(vm) {
		// 门向(或正北)刚定好、图上还空着:接着就该放标记,把标记栏打开
		const was = this.state.vm;
		const ready = (v) => !!v && v.imgLoaded && v.rectActive && (v.techMode === 'bagua' ? v.baguaOrient !== null : naqiReady(v));
		const next = ready(vm) && !ready(was) && !!was && was.imgLoaded && was.techMode === vm.techMode && !this.engine.currentModeMarkers().length;
		this.setState(next ? { vm, palette: true } : { vm });
		this.notePlan();
		// 「撤销」可能退回到切换看法之前:引擎算的是哪一法,右侧就选中哪一法
		if (vm && this.engine && !LIQI_SET.has(this.state.school) && vm.techMode && vm.techMode !== this.state.school) { this.syncSchool(vm.techMode); }
		// 🔴 理气/新派激活时，画布引擎(display:none 仍挂载)因 ResizeObserver 等仍会 emit vm；
		// 不可让其画布快照覆盖 LiqiWorkspace 维护的当前流派快照(否则 AI 导出取到纳气盘而非当前理气派)。
		if (vm && vm.snapshotText && !LIQI_SET.has(this.state.school)) {
			saveModuleAISnapshot('fengshui', vm.snapshotText, { source: 'react', savedAt: Date.now() });
		}
	}

	// 快捷键(Ctrl+Z/Ctrl+Y/Ctrl+Shift+Z/Esc)只在「风水为激活技法页 + 当前为画布派」时响应:技法页签常驻挂载,
	// 此前离开风水页在任何非输入焦点按 Ctrl+Z 都会撤销隐藏的画布;理气派(画布隐藏)下同样撤销。判据=画布真在可见页签里。
	isCanvasActive() {
		if (LIQI_SET.has(this.state.school)) return false;
		const canvas = this.canvasRef.current;
		if (!canvas || typeof canvas.closest !== 'function') return true;   // 非浏览器环境(jest)不拦
		const pane = canvas.closest('.ant-tabs-tabpane');
		if (pane && !pane.classList.contains('ant-tabs-tabpane-active')) return false;
		return canvas.offsetParent !== null;   // display:none 祖先 → 不可见
	}
	handleKeyDown(e) { if (this.engine && this.isCanvasActive()) this.engine.handleKey(e); }

	handleSnapshotRefreshRequest(evt) {
		if (!evt || !evt.detail || evt.detail.module !== 'fengshui') return;
		// 理气派：快照由 LiqiWorkspace 实时维护，勿用画布引擎覆盖；回填现有快照供同步刷新路径取用。
		if (LIQI_SET.has(this.state.school)) {
			const existing = loadModuleAISnapshot('fengshui');
			if (existing && existing.content && typeof evt.detail === 'object') evt.detail.snapshotText = existing.content;
			return;
		}
		if (!this.engine) return;
		const text = this.engine.buildAiSnapshotText();
		if (text) {
			saveModuleAISnapshot('fengshui', text, { source: 'react', savedAt: Date.now() });
			if (typeof evt.detail === 'object') evt.detail.snapshotText = text;
		}
	}

	onFile(e) {
		const file = e.target.files && e.target.files[0];
		e.target.value = '';
		this.takeFile(file);
	}

	syncSchool(v) {
		FENGSHUI_PAGE_SETTINGS.save({ school: v });
		rememberSubTab('fengshui', v, METHOD_KEYS);
		// 记住最近一次理气派:切到纳气/八卦时理气工作区改为隐藏保活(display:none)。
		this.setState(LIQI_SET.has(v) ? { school: v, lastLiqiSchool: v, frameFrom: '' } : { school: v, frameFrom: '' });
	}
	// 流派切换：理气派走纯前端 LiqiWorkspace；户型图两法同步引擎 techMode 并重算画布尺寸。
	onSchoolChange(v) {
		if (METHOD_KEYS.indexOf(v) < 0) { return; }
		this.syncSchool(v);
		if (this.props.currentSubTab !== undefined && this.props.currentSubTab !== v && this.props.dispatch) { this.props.dispatch({ type: 'astro/save', payload: { currentSubTab: v } }); }
		if (v === 'naqi' || v === 'bagua') {
			if (this.engine) {
				this.engine.setTechMode(v);
				setTimeout(() => this.engine && this.engine.resize(), 0);
			}
		}
	}

	// 结论里的话点一下就拿起那件工具
	canvasTodo(focus) {
		const e = this.engine;
		if (!e) { return; }
		if (this.state.whole) { this.setState({ whole: false }); }
		if (focus === 'marker') { this.setState({ palette: true }); return; }
		({ rect: () => e.startDrawRect(), door: () => e.startDrawDoor(), north: () => e.startBaguaNorth() }[focus] || (() => {}))();
	}
	exportPlan(kind) {
		const e = this.engine;
		if (!e) { return; }
		if (isWholeReport(kind)) { saveWholeReport(kind).catch(() => message.error('没导出来，再试一次')); return; }
		({ board: () => e.exportPng(), report: () => e.exportReportPng(), print: () => e.printReport() }[kind] || (() => {}))();
	}
	pickSkin(v) { FENGSHUI_PAGE_SETTINGS.save({ diskSkin: v }); this.engine.setDiskSkin(v); }
	// 标记栏里的一颗:色点是它在图上的颜色,拿着的那颗整颗染上
	renderChip(t, { active, ...rest }) {
		return (
			<button key={t.id} type="button" className={`horosa-fengshui-chip${active ? ' active' : ''}`} style={{ '--chip': t.color }} aria-pressed={active} {...rest}><i aria-hidden="true" />{t.label}</button>
		);
	}

	render() {
		const vm = this.state.vm || {
			status: '', mode: 'none', imgLoaded: false, rectActive: false, rectRotation: 0,
			unitAzimuth: null, doorImageAngle: null, unitAngleText: '--', doorAngleText: '--', diskRotationText: '--',
			globalAlpha: 0.3, diskScale: 1, diskCenterMode: 'house', periodMode: 'current',
			snapEnabled: true, panMode: false, zoomPct: 100, markerType: MARKER_TYPES[0].id,
			currentFilter: 'all', selectedMarkerId: null, markers: [], summary: '', canUndo: false, canRedo: false,
			techMode: 'naqi', diskSkin: 'draw', baguaOrient: null, naqi: null, bagua: null,
		};
		const isLiqi = LIQI_SET.has(this.state.school);
		let height = this.props.height ? this.props.height : '100%';
		if (typeof height === 'number') height = `${height}px`;
		const desk = this.state.desk;
		const view = houseView(desk.house);
		const canSave = caseSupported();
		const dirty = this.state.linkedCid ? this.isDirty() : false;
		return (
			<div className="horosa-fengshui-app fsd-app" style={{ height }} ref={this.rootRef}>
				<input ref={this.fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(ev) => this.onFile(ev)} />
				<div className="fsd-body">
					<div className={`fsd-main${this.state.dragging ? ' is-dropping' : ''}`} role="region" aria-label={SCHOOL_CN[this.state.school]} {...this.dropZone()}>
						{this.state.dragging ? <div className="fsd-drop-veil" aria-hidden="true"><b>松手就放进来</b></div> : null}
						{/* geo：画布户型图之几何输入，现取现用（含 gongAt，方位仍以画布为唯一真值源）。
						    画布未画房屋框时为 null —— 宅断派几何检测整块落「未判」，不臆造。 */}
						{/* 理气工作区常驻挂载 + display:none 保活(与画布同形)。
						    显示态必须是 display:contents(不生成盒子):理气网格是外层纵向 flex 的子项,靠 flex:1 + min-height:0 收束到可视高、三栏各自滚动;
						    包一层普通块盒会断掉这条高度链 —— 网格随内容撑高、被外层 overflow:hidden 裁掉,参数栏与解读末段滚不到。 */}
						{(isLiqi || this.state.lastLiqiSchool) ? (
							<div className="horosa-fengshui-liqi-keepalive" style={isLiqi ? { display: 'contents' } : { display: 'none' }}>
								<LiqiWorkspace school={isLiqi ? this.state.school : this.state.lastLiqiSchool} active={isLiqi} desk={desk} onDesk={this.onDesk}
									plan={this.planProp()} onPickImage={this.pickImage} onFrame={this.frameHouse}
									geo={this.engine ? this.engine.buildNeijuGeoInput() : null} />
							</div>
						) : null}
						<div className="horosa-fengshui-canvas-body" style={isLiqi ? { display: 'none' } : { display: 'contents' }}>
							<div className="fsd-grid">
								<div className="fsd-panel fsd-left">
									<HouseSection house={desk.house} view={view} onHouse={(patch) => this.onDesk((d) => ({ ...d, house: patchHouse(d.house, patch) }))} />
									{this.engine ? <PlanSide vm={vm} engine={this.engine} view={view} onSkin={(v) => this.pickSkin(v)} onPickImage={this.pickImage} onDrop={() => this.dropPlan()}
										centerHint="选「自定义点」后按住 Shift，在图上点一下，盘心就落在那里。" /> : null}
								</div>
								<div className="fsd-panel fsd-center">
									<Headline head={planHead(vm, view, this.state.palette)} onTodo={(f) => this.canvasTodo(f)} actions={vm.imgLoaded ? <><XQSegmented aria-label="中间看什么" value={this.state.whole ? 'disc' : 'plan'} options={PLAN_VIEWS} onChange={(ev) => this.setState({ whole: ev.target.value === 'disc' })} />{this.state.whole ? null : <ExportMenu onExport={this.exportPlan} />}</> : null} />
									<PlanCanvas vm={vm} engine={this.engine} canvasRef={this.canvasRef} chip={this.renderChip} palette={this.state.palette} onPalette={(v) => this.setState({ palette: v })}
										onPickImage={this.pickImage} onBlank={() => this.takeBlank()} busy={this.state.loading}
										disc={!vm.imgLoaded || this.state.whole ? <WholeDisc vm={vm} view={view} orient={desk.view.orient} onOrient={(orient) => this.onDesk((d) => ({ ...d, view: { ...d.view, orient } }))} /> : null}
										back={this.state.frameFrom && vm.rectActive && vm.mode !== 'drawRect' ? { label: SCHOOL_CN[this.state.frameFrom], onClick: () => this.onSchoolChange(this.state.frameFrom) } : null} />
								</div>
								<div className="fsd-panel fsd-right">{this.engine ? <PlanReading vm={vm} engine={this.engine} /> : null}</div>
							</div>
						</div>
					</div>
					<MethodRail value={this.state.school} onChange={this.onSchoolChange} />
				</div>
				<QuickDockBar
					page="fengshui" kind="bu" className="fsd-dock" dispatch={this.props.dispatch} chip={canSave} hasResult
					cast={{ key: 'fresh', label: '另起一套', onClick: () => this.newHouse(), title: '清空坐向、命主、各法填过的和户型图，从头看另一套房子' }}
					extras={[
						this.state.linkedCid ? { key: 'update', agent: 'user', label: dirty ? '存回这一条' : '已存好', icon: 'save', disabled: !dirty, needsResult: false, onClick: () => this.updateCase(), title: dirty ? '把刚才的改动存回载入的那一条' : '载入之后还没改过' } : null,
						{ key: 'plan', agent: 'user', label: '户型图', icon: 'fengshui', needsResult: false, onClick: this.pickImage, title: vm.imgLoaded ? '换一张户型图' : '选一张户型图' },
					]}
					save={canSave ? () => this.saveCase() : undefined}
				/>
			</div>
		);
	}
}

export default FengShuiMain;
