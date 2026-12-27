// 命 · 其他 · 姓名:熊崎式五格剖象(天 / 人 / 地 / 外 / 总)+ 八十一数理 + 三才;比名、起名。
// 版式按要做的事分:左栏只放输入(整名一个框、姓的字数、性别、用当前命盘的姓名、逐字笔画);中栏顶上 解读 / 比名 / 起名 / 依据,
// 下面分别是名字拆成的五格图、比名表、起名工作台、出处;右栏讲正在看的那个名(起名时上面先列候选名单);还没有名字时中栏是一个大输入框。
// 底栏是卜类那一套(当前这一课 ▾ · 存为事盘 · 断语与结果 · AI助手)。
// 两种来源:当前命盘(读档案的姓名与性别;逐字选的繁体 / 手填笔画 / 比名候选随该命盘记录存)与自己填。
// 自己填的姓名存成事盘(类型「姓名」,走全站事盘库:搜索、标签、置顶、回收站、版本历史、导入导出、AI 读取);
// 载入的或刚存的那一条连在页面上:之后改性别、姓的字数、逐字选择、候选,随改随存回那一条;改了姓名本身就断开(不改那一条的名字)。
// 纯前端计算(core/xingmingEngine),AI 挂载无头重算与本页同一份引擎与快照正文(xingmingSnapshot)。
import React, { Component } from 'react';
import { getDvaApp } from 'umi';
import { XQSelect as Select, XQSideSection, XQInput as Input, XQInputNumber as InputNumber, XQButton as Button, XQSegmented } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { StageTabs, ReadCard, ReadRow } from '../zhufang/stageParts';
import Hint from '../common/Hint';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { saveModuleAISnapshot, clearModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { getLocalChart, listLocalCharts, upsertLocalChart } from '../../utils/localcharts';
import { getLocalCase, upsertLocalCase, getCaseTypeMeta, listLocalCases } from '../../utils/localcases';
import { openKentangCaseDrawer, caseRestoreKey, parseKentangCasePayload } from '../../utils/kentangCaseSave';
import { getStore } from '../../utils/storageutil';
import { SCRIPT_KEEP_CLASS, SCRIPT_APPLIED_EVENT } from '../../utils/scriptMode';
import QuickDockBar from '../common/QuickDockBar';
import { markCaseDetached } from '../common/quickDockTargets';
import XingMingBoard, { Verdict } from './XingMingBoard';
import XingMingHall from './XingMingHall';
import QimingBench, { comboHasWx, rankCombos } from './QimingBench';
import BimingTable from './BimingTable';
import XingMingReading, { PreviewBar, FiveNumbers, Shelf } from './XingMingReading';
import XingMingYiju from './XingMingYiju';
import { GE_LABEL, analyzeName, searchStrokeCombos, hanOnly, foreignLetters, judgeNumber, isCompoundSurname } from './core/xingmingEngine';
import {
	XINGMING_TABS, XINGMING_PAGE_SETTINGS, CANDIDATE_MAX, XINGMING_NAME_MAX, normalizeXingmingRecord, normalizeXingmingCasePayload, xingmingCasePayload, sameXingmingCase,
	splitName, genderOf, nameFromText, buildXingmingSnapshotText, compareCandidates,
} from './xingmingSnapshot';
import './xingming.less';

const { Option } = Select;
const PICK_MAX_STROKE = 30;
const PICK_ROWS = 60;
const EMPTY_FREE = { name: '', split: undefined, gender: 'male', trad: {}, overrides: {}, candidates: [] };
const CASE_TYPE = 'xingming';
// 还没有名字时右栏的空表:五格各由哪几个字的笔画加成
const BLANK_GE = [['ren', '姓和名相接的两个字'], ['di', '名'], ['wai', '两头'], ['zong', '全部'], ['tian', '姓']];

const cellKey = (position, ch)=>`${position === 'surname' ? 's' : 'g'}:${ch}`;
// 同一个姓名:汉字与假名等非汉字的「字」都算;拉丁字母不算(拼音输入法组字中途)
const nameKeyOf = (name)=>`${nameFromText(name)}|${foreignLetters(name).join('')}`;
const genderCode = (g)=>(g === 'male' ? 1 : (g === 'female' ? 0 : ''));

// 切到同页别的法再切回来(本组件会卸载):自己填的姓名、连着的事盘都还在(只在本次打开里)
let SESSION = null;
// 已还原过的那次载入(读档去重键,含载入代次):重挂时不把同一次载入再还原一遍 —— 否则改了名、切走再切回来,又被盖回事盘里的名
let LAST_RESTORED = '';
// 没存过的命盘上做的逐字选择与候选:切走再切回来还在;这张盘一存下来就跟进新的那条记录。
// known = 做选择那时已有的命盘 —— 同名的旧命盘不会被当成刚存的那一张
let UNSAVED = null;
export function resetXingmingSession(){ SESSION = null; LAST_RESTORED = ''; UNSAVED = null; }

function dvaStore(){ try{ const app = getDvaApp(); return app && app._store ? app._store : null; }catch(e){ return null; } }
function userStateNow(){
	const st = dvaStore();
	try{ const s = st ? st.getState() : null; if(s && s.user){ return s.user; } }catch(e){ /* 退回全局快照 */ }
	const g = getStore();
	return g && g.user ? g.user : null;
}
const currentCaseCid = (us)=>{
	const c = us && us.currentCase;
	return c && c.cid && c.cid.value !== undefined && c.cid.value !== null && c.cid.value !== '' ? `${c.cid.value}` : '';
};
const isXingmingCase = (rec)=>!!rec && getCaseTypeMeta(rec.caseType || rec.sourceModule).value === CASE_TYPE;
const casePayloadOf = (rec)=>normalizeXingmingCasePayload(parseKentangCasePayload(rec && rec.payload));

export default class XingMingMain extends Component{
	constructor(props){
		super(props);
		const sess = SESSION;
		this.state = {
			...XINGMING_PAGE_SETTINGS.load(),
			// 载入事盘换上的复姓识别 / 释义详略只属于自己填的那一课(不写进你的缺省):切走再切回照旧。
			// 没载入过事盘的,回来照你的缺省(离开期间缺省改了 —— AI 改页面设置、设置里恢复默认 —— 下次打开就按新的)
			...(sess && sess.source === 'free' && sess.opts ? sess.opts : {}),
			optsFromCase: !!(sess && sess.source === 'free' && sess.opts),
			source: sess ? sess.source : 'chart',
			free: sess ? sess.free : { ...EMPTY_FREE },
			chartX: {},          // 当前命盘的 record.xingming(未存档的命盘只在本次会话,见 UNSAVED)
			chartKey: '',        // 读 chartX 时的命盘:存档的按记录号,未存档的按姓名(换到另一张未存档的盘要重来)
			candidateDraft: '',
			pickRow: -1, pickA: '', pickB: '', pickSig: '',
			pickEl: '',          // 起名时想要的五行(人格或地格的数);只为这一个名字,不当缺省记住
			preview: '',         // 中栏正在预览的名(不含姓;空 = 看当前的名)
			// 连在页面上的那条姓名事盘:改动随改随存回去。不在这页时当前事盘换成了别的 = 不再连着(与在这页时同一规则)
			linkedCid: sess && sess.linkedCid && currentCaseCid(userStateNow()) === sess.linkedCid ? sess.linkedCid : '',
			caseMsg: '',         // 存回事盘失败时的提示(write)
		};
		this.pendingSave = null;   // 点了「存为事盘」、表单还没交:交了以后把新存的那一条连上
		this.lastCaseKey = '';
		this.onSnapRefresh = this.onSnapRefresh.bind(this);
		this.onScriptApplied = this.onScriptApplied.bind(this);
		this.onStoreChange = this.onStoreChange.bind(this);
	}

	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	componentDidMount(){
		this._mounted = true;
		this.markRuntime();
		this.loadChartX();
		if(typeof window !== 'undefined'){
			window.addEventListener('horosa:refresh-module-snapshot', this.onSnapRefresh);
			window.addEventListener(SCRIPT_APPLIED_EVENT, this.onScriptApplied);
		}
		// 载入姓名事盘不改左栏(不触发 fields 变化):看全局状态里的「载入代次」变没变
		const store = dvaStore();
		if(store && typeof store.subscribe === 'function'){ this._unsubscribe = store.subscribe(this.onStoreChange); }
		this.restoreFromCase();
		this.saveSnapshot();
	}

	componentWillUnmount(){
		this._mounted = false;
		SESSION = {
			source: this.state.source, free: this.state.free, linkedCid: this.state.linkedCid,
			opts: this.state.source === 'free' && this.state.optsFromCase ? { surnameMode: this.state.surnameMode, detail: this.state.detail } : null,
		};
		if(this._unsubscribe){ this._unsubscribe(); this._unsubscribe = null; }
		if(typeof window !== 'undefined'){
			window.removeEventListener('horosa:refresh-module-snapshot', this.onSnapRefresh);
			window.removeEventListener(SCRIPT_APPLIED_EVENT, this.onScriptApplied);
		}
	}

	// 切简 / 繁 / 英:五格图的画布按显示出来的格名宽度收紧,换档后重画一次
	onScriptApplied(){
		if(this._mounted){ this.forceUpdate(); }
	}

	componentDidUpdate(prevProps){
		if(prevProps.fields !== this.props.fields){
			if(this.chartKey() !== this.state.chartKey){ this.loadChartX(); }
			this.saveSnapshot();
		}
	}

	markRuntime(){
		try{
			if(typeof window === 'undefined'){ return; }
			if(!window.__horosaKinAstroCurrent || typeof window.__horosaKinAstroCurrent !== 'object'){ window.__horosaKinAstroCurrent = {}; }
			window.__horosaKinAstroCurrent.mingother = 'xingming';
			window.__horosaKinAstroCurrent.technique = 'xingming';
		}catch(e){ /* 只影响导出上下文 */ }
	}

	chartCid(){
		const f = this.props.fields || {};
		return f.cid && f.cid.value ? `${f.cid.value}` : '';
	}

	chartKey(){
		const cid = this.chartCid();
		if(cid){ return cid; }
		const f = this.props.fields || {};
		return `~${nameFromText(f.name ? f.name.value : '')}`;
	}

	chartNameRaw(){
		const f = this.props.fields || {};
		return f.name ? `${f.name.value || ''}` : '';
	}

	loadChartX(){
		const cid = this.chartCid();
		let x = {};
		if(cid){
			try{ const rec = getLocalChart(cid); x = normalizeXingmingRecord(rec && rec.xingming); }catch(e){ x = {}; }
		}
		const kept = UNSAVED && UNSAVED.key === `~${nameFromText(this.chartNameRaw())}` ? UNSAVED : null;
		const justSaved = !!(cid && kept && !kept.known.has(cid) && !Object.keys(x).length);
		if(kept && (justSaved || !cid)){ x = kept.x; }
		this.setState({ chartX: x, chartKey: this.chartKey(), pickRow: -1, pickA: '', pickB: '', preview: this.state.source === 'chart' ? '' : this.state.preview }, ()=>this.saveSnapshot());
		if(justSaved){ UNSAVED = null; this.persistChartX(x); }
	}

	// 当前命盘的那一份写回记录(只写 xingming 一个键;命盘名与性别不动)。未存档的命盘只留在本次会话
	persistChartX(next){
		const x = normalizeXingmingRecord(next);
		this.setState({ chartX: x }, ()=>this.saveSnapshot());
		const cid = this.chartCid();
		if(!cid){
			UNSAVED = { key: this.chartKey(), x, known: new Set(listLocalCharts().map((r)=>`${r && r.cid}`)) };
			return;
		}
		let exists = false;
		try{ exists = !!getLocalChart(cid); }catch(e){ exists = false; }
		if(!exists){ return; }
		const payload = { cid, xingming: x };
		if(this.props.dispatch){ this.props.dispatch({ type: 'user/refreshLocalChartQuiet', payload }); }
		else{ try{ upsertLocalChart(payload); }catch(e){ /* 存不进只影响下次打开 */ } }
	}

	chartSaved(){
		const cid = this.chartCid();
		if(!cid){ return false; }
		try{ return !!getLocalChart(cid); }catch(e){ return false; }
	}

	settings(){ return { surnameMode: this.state.surnameMode, detail: this.state.detail }; }

	// 当前的引擎输入(两种来源同一形状)
	input(){
		if(this.state.source === 'free'){
			const f = this.state.free;
			const parts = splitName(f.name, { split: f.split, surnameMode: this.state.surnameMode });
			return { ...parts, gender: f.gender, fullName: nameFromText(f.name), trad: f.trad || {}, overrides: f.overrides || {}, candidates: f.candidates || [], split: f.split };
		}
		const fields = this.props.fields || {};
		const x = this.state.chartX || {};
		const name = this.chartNameRaw();
		const parts = splitName(name, { split: x.split, surnameMode: this.state.surnameMode });
		return {
			...parts, gender: genderOf(fields.gender ? fields.gender.value : ''), fullName: nameFromText(name),
			trad: x.trad || {}, overrides: x.overrides || {}, candidates: x.candidates || [], split: x.split,
		};
	}

	// 改「逐字选择 / 候选 / 姓的字数 / 性别」:按来源写到自己填(连着事盘就随手存回去)或命盘记录
	patchChoice(patch){
		if(this.state.source === 'free'){
			this.setState({ free: { ...this.state.free, ...patch } }, ()=>{ this.saveSnapshot(); this.saveLinkedCase(); });
			return;
		}
		this.persistChartX({ ...this.state.chartX, ...patch });
	}

	saveSnapshot(){
		try{
			const text = buildXingmingSnapshotText(this.input(), this.settings());
			// 姓名清空 / 换成没有中文姓名的盘:清掉上一份,不让导出读到别的名字
			if(text){ saveModuleAISnapshot('xingming', text); }else{ clearModuleAISnapshot('xingming'); }
			return text;
		}catch(e){ return ''; }
	}

	onSnapRefresh(evt){
		if(!evt || !evt.detail || evt.detail.module !== 'xingming'){ return; }
		const t = this.saveSnapshot();
		if(t){ evt.detail.snapshotText = t; }
	}

	setOpt(patch){
		XINGMING_PAGE_SETTINGS.save(patch);
		// 复姓识别 / 释义详略随事盘存(AI 读的快照按它写):连着一条时一并存回
		const caseOpt = patch.surnameMode !== undefined || patch.detail !== undefined;
		this.setState(patch, ()=>{ this.saveSnapshot(); if(caseOpt){ this.saveLinkedCase(); } });
	}

	// ── 事盘 ──
	onStoreChange(){
		if(!this._mounted){ return; }
		const us = userStateNow();
		// 当前事盘换成了别的(载入别的事盘、开了新的存档表单):不再连着原来那一条 —— 左栏「已存」与底栏「当前这一课」同一个依据
		// 按排队时的最新状态判:一次点击里连着派发好几次(载入 B 的那一次刚把 B 连上,之后几次读到的 this.state 仍是旧的 A)
		const cur = currentCaseCid(us);
		if(this.state.linkedCid && this.state.linkedCid !== cur){
			this.setState((st)=>(st.linkedCid && st.linkedCid !== cur ? { linkedCid: '', caseMsg: '' } : null));
		}
		const key = caseRestoreKey(CASE_TYPE, us) || '';
		if(key !== this.lastCaseKey){
			this.lastCaseKey = key;
			if(key){ this.restoreFromCase(us); }
		}
		if(this.pendingSave){
			const cid = currentCaseCid(us);
			if(cid && cid !== this.pendingSave.prevCid){
				const rec = getLocalCase(cid);
				const fresh = !this.pendingSave.known.has(`${cid}`);
				this.pendingSave = null;   // 存下的是别的(或别处换了当前事盘):不再等
				// 只连上这次表单新建出来的那一条;表单取消后在事盘列表里编辑别的同名事盘,不会被当成刚存的
				if(fresh && isXingmingCase(rec)){ this.adoptSavedCase(rec); }
			}
		}
	}

	// 从事盘列表 / 底栏「当前这一课 ▾」显式载入的姓名事盘:还原成「自己填」,并连上那一条
	restoreFromCase(us){
		const user = us || userStateNow();
		const key = caseRestoreKey(CASE_TYPE, user);
		this.lastCaseKey = key || '';
		if(!key || key === LAST_RESTORED){ return false; }
		const cid = currentCaseCid(user);
		const rec = cid ? getLocalCase(cid) : null;
		if(!isXingmingCase(rec)){ return false; }
		LAST_RESTORED = key;
		this.pendingSave = null;
		const p = casePayloadOf(rec);
		// 复姓识别 / 释义详略按这一条存下的口径(页面、存下的快照、AI 挂载三处一致)。
		// 只进这一课的状态,不写页面保存值:载入事盘回灌不改你的缺省(pageSettingsStore 口径)
		const opt = { surnameMode: p.options.surnameMode, detail: p.options.detail };
		this.setState({
			...opt, optsFromCase: true,
			source: 'free',
			free: { name: p.name, split: p.split, gender: p.gender, trad: p.trad, overrides: p.overrides, candidates: p.candidates },
			linkedCid: cid, caseMsg: '', preview: '', candidateDraft: '', pickRow: -1, pickA: '', pickB: '',
		}, ()=>this.saveSnapshot());
		return true;
	}

	// 刚存下的那一条就是页面上这一名:连上(当前命盘来源下存的,转成自己填 —— 之后的改动写回这一条,不再写命盘)
	adoptSavedCase(rec){
		const p = casePayloadOf(rec);
		if(nameKeyOf(p.name) !== nameKeyOf(this.state.source === 'free' ? this.state.free.name : this.input().fullName)){ return; }
		this.setState({
			source: 'free',
			free: { name: p.name, split: p.split, gender: p.gender, trad: p.trad, overrides: p.overrides, candidates: p.candidates },
			linkedCid: `${rec.cid}`, caseMsg: '',
		}, ()=>this.saveSnapshot());
	}

	linkedCase(){
		if(this.state.source !== 'free' || !this.state.linkedCid){ return null; }
		const rec = getLocalCase(this.state.linkedCid);
		return isXingmingCase(rec) ? rec : null;
	}

	// 连着的那一条随改随存:内容没变不写(不刷「最近改动」、不留空版本);那一条删了 / 不在了就断开
	saveLinkedCase(){
		const cid = this.state.linkedCid;
		if(!cid || this.state.source !== 'free'){ return; }
		const rec = getLocalCase(cid);
		if(!isXingmingCase(rec)){ this.setState({ linkedCid: '' }); return; }
		const old = parseKentangCasePayload(rec.payload) || {};
		// 还连着 = 姓名(汉字与假名)没变:名字照存下的原样写回 —— 拼音输入法组字途中框里夹着的字母不写进事盘
		const oldName = typeof old.name === 'string' ? old.name : '';
		if(nameKeyOf(oldName) !== nameKeyOf(this.state.free.name)){ this.setState(this.unlinkCase()); return; }
		const body = xingmingCasePayload({ ...this.state.free, name: oldName }, this.settings());
		if(sameXingmingCase(old, body)){ return; }
		try{
			upsertLocalCase({ cid, payload: { ...old, ...body, savedAt: new Date().toISOString() }, gender: genderCode(body.gender) });
			if(this.state.caseMsg){ this.setState({ caseMsg: '' }); }
		}catch(e){
			this.setState({ caseMsg: 'write' });
		}
	}

	// 页面上不再是那一条(改了姓名 / 回到当前命盘):断开,底栏「当前这一课」改回「还没存」
	unlinkCase(){
		const cid = this.state.linkedCid;
		if(!cid){ return {}; }
		const us = userStateNow();
		if(currentCaseCid(us) === cid){ markCaseDetached(CASE_TYPE, cid, caseRestoreKey('dock', us)); }
		return { linkedCid: '', caseMsg: '' };
	}

	// 底栏「存为事盘」:打开全站同一张事盘表单(标题、备注、标签在那里填)。两种来源都能存;存下后这一名连上那一条
	saveCase(){
		const inp = this.input();
		if(!analyzeName(inp).ok){ return; }
		const s = this.state;
		const src = s.source === 'free' ? s.free : { name: inp.fullName, split: inp.split, gender: inp.gender, trad: inp.trad, overrides: inp.overrides, candidates: inp.candidates };
		const payload = xingmingCasePayload(src, this.settings());
		this.pendingSave = { prevCid: currentCaseCid(userStateNow()), known: new Set(listLocalCases({ includeArchived: true }).map((r)=>`${r && r.cid}`)) };
		openKentangCaseDrawer({
			dispatch: this.props.dispatch,
			fields: this.props.fields,
			module: CASE_TYPE,
			label: '姓名',
			payload,
			// 这类事盘没有起课时刻:时间记存下的这一刻、不带左栏地点;性别是这个名字的(不是当前命盘的)
			recordPatch: { event: `姓名 · ${inp.surname}${inp.given}`, gender: genderCode(payload.gender), divTime: undefined, lat: undefined, lon: undefined, gpsLat: undefined, gpsLon: undefined, pos: '' },
		});
	}

	// ── 输入 ──
	// 整名一个框:当前命盘来源下一改就转成自己填(沿用这张盘的性别与逐字选择);清空 = 重新来(选择与候选一并清掉)
	// split:连姓的字数一起定(只写了复姓来起名);与姓名同一次更新写进去,分两次写后一次会读到更新前的名字
	typeName(text, split){
		const s = this.state;
		const raw = Array.from(`${text || ''}`).slice(0, XINGMING_NAME_MAX).join('');
		let prev = s.free;
		let prevName = s.free.name;
		if(s.source === 'chart'){
			const cur = this.input();
			prevName = this.chartNameRaw();
			prev = { name: prevName, split: cur.split, gender: cur.gender, trad: { ...cur.trad }, overrides: { ...cur.overrides }, candidates: [...cur.candidates] };
		}
		let free;
		if(!nameFromText(raw) && !foreignLetters(raw).length){
			free = { ...EMPTY_FREE, name: raw, gender: prev.gender };
		}else{
			// 手选的姓的字数只在姓没变时沿用(张小明不会被套上上一个名字的「复姓」)
			const head = (t, k)=>Array.from(nameFromText(t)).slice(0, k).join('');
			const kept = prev.split && head(raw, prev.split) === head(prevName, prev.split) ? prev.split : undefined;
			free = { ...prev, name: raw, split: split || kept };
		}
		// 改了姓名就与那条事盘断开(改回原名也不自动连上 —— 改走期间的选择不能悄悄写回去);要再连上:重新载入那一条
		const unlink = s.linkedCid && nameKeyOf(raw) !== nameKeyOf(prevName) ? this.unlinkCase() : {};
		this.setState({ source: 'free', free, ...unlink, preview: '', pickRow: -1, pickA: '', pickB: '' }, ()=>{ this.saveSnapshot(); this.saveLinkedCase(); });
	}

	setGender(gender){
		const s = this.state;
		if(s.source === 'chart'){
			const cur = this.input();
			const free = { name: cur.fullName, split: cur.split, gender, trad: { ...cur.trad }, overrides: { ...cur.overrides }, candidates: [...cur.candidates] };
			this.setState({ source: 'free', free, preview: '' }, ()=>this.saveSnapshot());
			return;
		}
		this.patchChoice({ gender });
	}

	setSplit(v){
		const split = v === '1' ? 1 : (v === '2' ? 2 : undefined);
		this.setState({ preview: '', pickRow: -1, pickA: '', pickB: '' });
		this.patchChoice({ split });
	}

	useChartName(){
		const unlink = this.unlinkCase();
		// 命盘来源按你的缺省口径(载入事盘时换上的那一条的口径只属于自己填的那一课)
		const d = XINGMING_PAGE_SETTINGS.load();
		this.setState({ source: 'chart', surnameMode: d.surnameMode, detail: d.detail, optsFromCase: false, ...unlink, preview: '', candidateDraft: '', pickRow: -1, pickA: '', pickB: '' }, ()=>this.saveSnapshot());
	}

	setTrad(position, ch, trad){
		const key = cellKey(position, ch);
		const cur = this.input();
		const next = { ...(cur.trad || {}) };
		next[key] = trad;
		const overrides = { ...(cur.overrides || {}) };
		delete overrides[key];   // 换了繁体,原先手填的笔画作废
		this.patchChoice({ trad: next, overrides });
	}

	setOverride(position, ch, value){
		const key = cellKey(position, ch);
		const cur = this.input();
		const overrides = { ...(cur.overrides || {}) };
		const v = Number(value);
		if(value === null || value === '' || !Number.isInteger(v) || v < 1 || v > 99){ delete overrides[key]; }
		else{ overrides[key] = v; }
		this.patchChoice({ overrides });
	}

	resetChar(position, ch){
		const key = cellKey(position, ch);
		const cur = this.input();
		const trad = { ...(cur.trad || {}) };
		const overrides = { ...(cur.overrides || {}) };
		delete trad[key];
		delete overrides[key];
		this.patchChoice({ trad, overrides });
	}

	addCandidate(raw){
		const given = hanOnly(raw);
		if(!given || Array.from(given).length > 4){ return; }
		const cur = this.input();
		// 与当前的名相同:第一列已经是它
		if(given === hanOnly(cur.given)){ this.setState({ candidateDraft: '' }); return; }
		const list = (cur.candidates || []).filter((c)=>c !== given);
		list.unshift(given);
		this.patchChoice({ candidates: list.slice(0, CANDIDATE_MAX) });
		this.setState({ candidateDraft: '' });
	}

	removeCandidate(given){
		const cur = this.input();
		if(this.state.preview === given){ this.setState({ preview: '' }); }
		this.patchChoice({ candidates: (cur.candidates || []).filter((c)=>c !== given) });
	}

	// 星号:不在候选里就加进去,已在候选里再点一下就拿掉(预览照旧开着,可以再点回来)
	toggleCandidate(given){
		const cur = this.input();
		if((cur.candidates || []).indexOf(given) >= 0){
			this.patchChoice({ candidates: (cur.candidates || []).filter((c)=>c !== given) });
			return;
		}
		this.addCandidate(given);
	}

	// 预览:中栏换成这个名(姓与姓的逐字选择照旧);点当前的名 / 「回到」就收起
	setPreview(given){
		const g = hanOnly(given);
		this.setState({ preview: g && g !== hanOnly(this.input().given) ? g : '' });
	}

	// ── 左栏 ──
	renderNameSection(inp, result){
		const s = this.state;
		const chartName = this.chartNameRaw();
		const chartUsable = Array.from(nameFromText(chartName)).length >= 2;
		const shownName = s.source === 'chart' ? chartName : s.free.name;
		const n = Array.from(inp.fullName || '').length;
		const splitValue = inp.split === 1 || inp.split === 2 ? String(inp.split) : 'auto';
		const linked = this.linkedCase();
		const gender = inp.gender || '';
		return (
			<XQSideSection iconName={sideSectionIcon('input')} title="姓名" collapsible={false}>
				<div className="horosa-side-fields-inner horosa-xingming-name">
					<div className="horosa-side-field">
						<Input value={shownName} maxLength={XINGMING_NAME_MAX} placeholder="如：欧阳修" aria-label="姓名" allowClear
							className="horosa-xingming-name-input" onChange={(e)=>this.typeName(e.target.value)} />
					</div>
					{n >= 2 ? (
						<div className="horosa-xingming-split">
							<span className="horosa-xingming-split-parts">
								<span className="horosa-xingming-muted">姓</span><b className={SCRIPT_KEEP_CLASS}>{inp.surname}</b>
								<span className="horosa-xingming-muted">名</span><b className={SCRIPT_KEEP_CLASS}>{inp.given}</b>
							</span>
							<XQSegmented value={splitValue} aria-label="姓的字数" onChange={(e)=>this.setSplit(e.target.value)}
								options={[{ label: '自动', value: 'auto' }, { label: '单姓', value: '1' }, { label: '复姓', value: '2', disabled: n < 3 && !isCompoundSurname(inp.fullName) }]} />
						</div>
					) : null}
					<div className="horosa-side-field">
						<div className="horosa-side-field-label">性别</div>
						<XQSegmented value={gender} aria-label="性别" onChange={(e)=>this.setGender(e.target.value)}
							options={[{ label: <span data-horosa-i18n="gender">男</span>, value: 'male' }, { label: <span data-horosa-i18n="gender">女</span>, value: 'female' }, { label: '未定', value: '' }]} />
					</div>
					{s.source === 'chart' ? (
						<div className="horosa-xingming-src" role="status">{!chartUsable ? '当前命盘没有中文姓名' : (this.chartSaved() ? '用的是当前命盘的姓名，逐字选择与候选随它一起存。' : '用的是当前命盘的姓名。这张盘还没存，逐字选择与候选只在这次打开时有。')}</div>
					) : (
						<Button className="horosa-xingming-usechart" disabled={!chartUsable} onClick={()=>this.useChartName()}>
							{chartUsable ? <>用当前命盘的姓名<span className={`horosa-xingming-usechart-name ${SCRIPT_KEEP_CLASS}`}>{nameFromText(chartName)}</span></> : '当前命盘没有中文姓名'}
						</Button>
					)}
					{linked ? (
						<div className="horosa-xingming-src is-case" role="status">
							<span>已存成事盘，改动自动存回<b className={`horosa-xingming-quoted ${SCRIPT_KEEP_CLASS}`}>{linked.event || inp.fullName}</b></span>
						</div>
					) : null}
					{s.caseMsg === 'write' ? <div className="horosa-xingming-msg is-bad" role="alert">没能存回事盘，本机存储写不进。</div> : null}
				</div>
			</XQSideSection>
		);
	}

	// 一字一行:字 · 用的繁体 · 笔画(可手填)· 怎么数的(改过的下面多一个「还原」)。i = 在整串里的序号:叠字(王丽丽)两行同字,React 的 key 要带序号
	renderCharRow(c, i, firstGiven){
		const key = cellKey(c.position, c.ch);
		const b = c.breakdown;
		let how = '';
		let howTitle; let asIs = false;   // 一行放不下时鼠标停上去看全(部首那一种只有字形与数字,整格不随语言换)
		if(c.source === 'manual'){ how = c.kangxi === null ? '手填' : `康熙数 ${c.kangxi}`; }
		else if(b && b.kind === 'numeral'){ how = '数字按数值'; }
		else if(b && b.rest === 0){ how = `部首本字 ${b.radicalStrokes}`; }
		// 部首照康熙本字写(是字形本身,不随简繁 / 英文转换)
		else if(b){
			const tail = ` ${b.radicalStrokes} ${b.rest < 0 ? '−' : '+'} ${Math.abs(b.rest)}`;
			how = <><span className={SCRIPT_KEEP_CLASS}>{b.radical}</span>{tail}</>;
			howTitle = `${b.radical}${tail}`; asIs = true;
		}
		else{ how = '请手填'; }
		if(howTitle === undefined){ howTitle = how; }
		const inp = this.input();
		const touched = c.source === 'manual' || Object.prototype.hasOwnProperty.call(inp.trad || {}, key);
		return (
			<div className={`horosa-xingming-char-row${firstGiven ? ' is-first-given' : ''}`} key={`${key}-${i}`}>
				<span className={`horosa-xingming-char ${SCRIPT_KEEP_CLASS}`}>{c.ch}</span>
				{c.candidates.length > 1 ? (
					<Select size="small" value={c.trad} aria-label={`${c.ch} 的繁体`} className={`horosa-xingming-trad ${SCRIPT_KEEP_CLASS}`}
						onChange={(v)=>this.setTrad(c.position, c.ch, v)}>
						{c.candidates.map((x)=><Option key={x.ch} value={x.ch}>{`${x.ch} ${x.strokes === null ? '—' : x.strokes}`}</Option>)}
					</Select>
				) : <span className={`horosa-xingming-trad-text ${SCRIPT_KEEP_CLASS}`}>{c.trad !== c.ch ? c.trad : ''}</span>}
				<InputNumber size="small" min={1} max={99} precision={0} className="horosa-xingming-strokes" aria-label={`${c.ch} 的笔画`}
					value={c.source === 'manual' ? c.strokes : null} placeholder={c.kangxi === null ? '?' : String(c.kangxi)}
					onChange={(v)=>this.setOverride(c.position, c.ch, v)} />
				<span className="horosa-xingming-how">
					<span className={asIs ? SCRIPT_KEEP_CLASS : undefined} title={howTitle}>{how}</span>
					{touched ? <XQTextAction className="horosa-xingming-reset" aria-label={`还原 ${c.ch}`} onClick={()=>this.resetChar(c.position, c.ch)}>还原</XQTextAction> : null}
				</span>
			</div>
		);
	}

	renderStrokeSection(result){
		const chars = [...(result.surnameChars || []), ...(result.givenChars || [])];
		const firstGiven = (result.surnameChars || []).length;
		return (
			<XQSideSection iconName={sideSectionIcon('list')} title="逐字笔画" storageKey="xingming.strokes" className="horosa-side-input-section">
				<div className="horosa-side-fields-inner horosa-xingming-chars">
					{chars.length ? chars.map((c, i)=>this.renderCharRow(c, i, i === firstGiven && firstGiven > 0)) : <div className="horosa-xingming-hint">还没填姓名</div>}
				</div>
			</XQSideSection>
		);
	}

	renderOptionSection(){
		const s = this.state;
		return (
			<XQSideSection iconName={sideSectionIcon('switches')} title="选项" storageKey="xingming.options" className="horosa-side-input-section">
				<div className="horosa-side-fields-inner">
					<div className="horosa-side-field">
						<div className="horosa-side-field-label">复姓识别</div>
						<Select value={s.surnameMode} onChange={(v)=>this.setOpt({ surnameMode: v })}>
							<Option value="auto">自动认《百家姓》复姓</Option>
							<Option value="single">一律按单姓</Option>
						</Select>
					</div>
				</div>
			</XQSideSection>
		);
	}

	renderInputPanel(inp, result){
		return (
			<div className="horosa-huangji-input-stack horosa-kinastro-input-stack">
				<div>
					<div className="horosa-side-panel-title">姓名设置</div>
					<div className="horosa-side-panel-subtitle">熊崎式五格剖象</div>
				</div>
				{this.renderNameSection(inp, result)}
				{this.renderStrokeSection(result)}
				{this.renderOptionSection()}
			</div>
		);
	}

	// ── 中栏 ──
	waitText(result){
		if(result.reason === 'foreign'){ return `姓名里有汉字以外的字（${(result.foreign || []).slice(0, 6).join('、')}）`; }
		if(result.reason === 'unknownChar'){ return `查不到笔画的字：${(result.unknown || []).join('、')}，请在左栏手填`; }
		return `只有姓「${result.surname}」`;
	}

	// 只写了姓就来起名:「欧阳」这类两个字的姓按复姓算
	startQiming(text){
		this.typeName(text, isCompoundSurname(hanOnly(text)) ? 2 : undefined);
		this.setOpt({ tab: 'qiming' });
	}

	// 起名一种组合都没有时说明为什么:单名时外格只由姓定(单姓 = 两头假数 2;复姓 = 姓首字 + 假数 1),不是吉数就不可能四格全吉;
	// 只因五行或三才筛掉的,提示放宽哪一项
	qimingEmptyText(surnameStrokes, result, anyWx){
		const s = this.state;
		if(anyWx){ return `四格全吉的组合有 ${anyWx} 种，但人格和地格都不带「${s.pickEl}」。换一个五行，或选「不限」。`; }
		if(s.pickLen === 1){
			const wai = surnameStrokes.length === 1 ? 2 : surnameStrokes[0] + 1;
			const j = judgeNumber(wai, result.gender);
			if(!j || j.grade !== 'ji'){
				return surnameStrokes.length === 1
					? '单姓单名的外格两头都是假数，恒为 2（凶数），四格不可能全吉。可改选双名。'
					: `复姓单名的外格是姓首字笔画加 1，恒为 ${wai}，不是吉数，四格不可能全吉。可改选双名。`;
			}
		}
		if(s.pickSancai === 'noXiong'){
			const any = searchStrokeCombos(surnameStrokes, { givenLen: s.pickLen, maxStroke: PICK_MAX_STROKE, sancai: 'any', gender: result.gender });
			if(any.length){ return '没有四格全吉、三才也不落凶的组合。可把三才改成「不限」再看。'; }
		}
		return '这个姓下没有四格全吉的组合。';
	}

	// 起名:挑笔画组合 → 按笔画列字 → 选齐了右栏就讲这个名 → 点星收进候选
	renderQiming(inp, result){
		const s = this.state;
		if(!result.surnameChars || !result.surnameChars.length || result.surnameChars.some((c)=>c.strokes === null)){
			return <div className="zfx-blank"><div className="zfx-blank-title">先有姓才能起名</div><p>{this.waitText(result)}</p></div>;
		}
		const surnameStrokes = result.surnameChars.map((c)=>c.strokes);
		const all = searchStrokeCombos(surnameStrokes, { givenLen: s.pickLen, maxStroke: PICK_MAX_STROKE, sancai: s.pickSancai, gender: result.gender });
		const list = rankCombos(all.filter((c)=>comboHasWx(c, s.pickEl)));
		const shown = list.slice(0, PICK_ROWS);
		// 点中的行连同当时的姓笔画 / 性别 / 选项记一个签;姓的繁体、手填或性别改了,表换了,旧的点选作废
		const sig = `${surnameStrokes.join('+')}|${result.gender}|${s.pickLen}|${s.pickSancai}|${s.pickEl}`;
		const on = s.pickSig === sig && s.pickRow >= 0 && s.pickRow < shown.length;
		const sel = on ? shown[s.pickRow] : null;
		const a = on ? s.pickA : '';
		const b = on ? s.pickB : '';
		const picked = s.pickLen === 1 ? a : (a && b ? `${a}${b}` : '');
		const reset = { pickRow: -1, pickA: '', pickB: '', preview: '' };
		return (
			<QimingBench surname={result.surname} surnameStrokes={surnameStrokes} list={shown} total={list.length} sel={sel} selIndex={sel ? s.pickRow : -1}
				pickLen={s.pickLen} pickSancai={s.pickSancai} wx={s.pickEl} a={a} b={b} inCands={!!picked && (inp.candidates || []).indexOf(picked) >= 0}
				emptyText={list.length ? '' : this.qimingEmptyText(surnameStrokes, result, all.length)}
				onLen={(pickLen)=>{ this.setOpt({ pickLen }); this.setState(reset); }}
				onSancai={(pickSancai)=>{ this.setOpt({ pickSancai }); this.setState(reset); }}
				onWx={(pickEl)=>this.setState({ ...reset, pickEl })}
				onRow={(i)=>this.setState({ pickRow: sel && i === s.pickRow ? -1 : i, pickA: '', pickB: '', pickSig: sig, preview: '' })}
				onChar={(slot, ch)=>{
					const na = slot === 'a' ? ch : a;
					const nb = slot === 'b' ? ch : b;
					this.setState({ pickA: na, pickB: nb });
					const g = s.pickLen === 1 ? na : (na && nb ? `${na}${nb}` : '');
					if(g){ this.setPreview(g); }
				}}
				onStar={(g)=>this.toggleCandidate(g)} />
		);
	}

	renderBiming(inp, result){
		const s = this.state;
		const cands = compareCandidates(inp, inp.candidates);
		const rows = [...(result.ok ? [{ given: result.given, r: result, current: true }] : []), ...cands.map((c)=>({ given: c.given, r: c.result, current: false }))];
		const linked = this.linkedCase();
		const note = s.source === 'chart'
			? (this.chartSaved() ? '' : '这张命盘还没存，候选只在这次打开时有。')
			: (linked ? '' : '还没存成事盘，候选只在这次打开时有。');
		return (
			<BimingTable surname={result.surname} rows={rows} draft={s.candidateDraft} preview={s.preview} note={note}
				onDraft={(candidateDraft)=>this.setState({ candidateDraft })} onAdd={(t)=>this.addCandidate(t)} onRemove={(g)=>this.removeCandidate(g)}
				onPreview={(g)=>this.setPreview(g)} onQiming={()=>this.setOpt({ tab: 'qiming' })} />
		);
	}

	// 正在看的名:预览中的,否则当前的
	shownResult(inp, result){
		const s = this.state;
		if(!s.preview || !result.surnameChars || !result.surnameChars.length){ return result; }
		return compareCandidates(inp, [s.preview])[0].result;
	}

	previewBar(inp, result){
		const s = this.state;
		if(!s.preview || !result.surnameChars || !result.surnameChars.length){ return null; }
		return <PreviewBar surname={result.surname} given={s.preview} back={result.given ? `${result.surname}${result.given}` : ''} inCands={(inp.candidates || []).indexOf(s.preview) >= 0}
			onStar={()=>this.toggleCandidate(s.preview)} onBack={()=>this.setPreview('')} />;
	}

	renderCenter(inp, result){
		const s = this.state;
		const { tab } = s;
		let scene;
		if(tab === 'yiju'){ scene = <XingMingYiju />; }
		else if(result.reason === 'noSurname'){
			scene = <XingMingHall way={tab === 'qiming' ? 'qiming' : 'jiedu'} maxLength={XINGMING_NAME_MAX} onWay={(way)=>this.setOpt({ tab: way })}
				onName={(t)=>{ this.typeName(t); if(tab !== 'jiedu'){ this.setOpt({ tab: 'jiedu' }); } }} onSurname={(t)=>this.startQiming(t)} />;
		}else if(result.reason === 'foreign'){ scene = <div className="zfx-blank"><div className="zfx-blank-title">这个名字算不了</div><p>{this.waitText(result)}</p></div>; }
		else if(tab === 'qiming'){ scene = this.renderQiming(inp, result); }
		else if(tab === 'biming'){ scene = this.renderBiming(inp, result); }
		else{
			const shown = this.shownResult(inp, result);
			scene = shown.ok ? <>{this.previewBar(inp, result)}<XingMingBoard result={shown} /></> : (
				<div className="zfx-blank"><div className="zfx-blank-title">{shown.reason === 'unknownChar' ? '有字查不到笔画' : '还差名字'}</div><p>{this.waitText(shown)}</p>
					{shown.reason === 'noGiven' ? <XQTextAction onClick={()=>this.startQiming(result.surname)}>去起名</XQTextAction> : null}
				</div>
			);
		}
		return (
			<div className="horosa-huangji-board-host horosa-kinastro-board-host horosa-xingming-center">
				<div className="zfx-stage">
					<StageTabs value={tab} items={XINGMING_TABS} onChange={(key)=>this.setOpt({ tab: key })} label="姓名" />
					<div className={`horosa-xingming-scene is-${tab}`}>{scene}</div>
				</div>
			</div>
		);
	}

	// ── 右栏 ──
	renderReading(inp, result){
		const s = this.state;
		const shown = this.shownResult(inp, result);
		const hasSurname = !!(result.surnameChars && result.surnameChars.length) && result.reason !== 'foreign';
		const list = compareCandidates(inp, inp.candidates);
		return (
			<div className="zfx-read" key={s.tab}>
				{hasSurname && (s.tab === 'qiming' || (s.tab === 'jiedu' && list.length)) ? (
					<Shelf surname={result.surname} list={list} preview={s.preview} onPreview={(g)=>this.setPreview(g)} onRemove={(g)=>this.removeCandidate(g)} onCompare={()=>this.setOpt({ tab: 'biming' })} />
				) : null}
				{shown.ok && s.tab !== 'jiedu' ? (
					<ReadCard title={<span className={SCRIPT_KEEP_CLASS}>{`${shown.surname}${shown.given}`}</span>} aside={s.preview ? null : '当前的名'}>
						{this.previewBar(inp, result)}
						<Verdict result={shown} />
						<FiveNumbers result={shown} />
					</ReadCard>
				) : null}
				{shown.ok ? <XingMingReading result={shown} detail={s.detail} onDetail={(detail)=>this.setOpt({ detail })} /> : null}
				{!shown.ok && (!hasSurname || s.tab === 'jiedu') ? (
					<>
						<ReadCard title={<>五格<Hint>每个数按八十一数各有一句吉凶。人格是主运，最要紧；外格是副运；天格从祖上来，不论吉凶。</Hint></>}>
							{BLANK_GE.map(([k, say])=><ReadRow key={k} mark={<b className="is-none">—</b>} name={GE_LABEL[k]} value="—">{say}</ReadRow>)}
						</ReadCard>
						<ReadCard title={<>三才<Hint>天、人、地三格的五行看相生相克。</Hint></>}>
							<ReadRow name="人格对天格" value="—" /><ReadRow name="人格对地格" value="—" />
						</ReadCard>
					</>
				) : null}
			</div>
		);
	}

	renderBottomQuickDock(result){
		return (
			<QuickDockBar
				page="xingming"
				kind="bu"
				className="horosa-huangji-quick-dock horosa-kinastro-quick-dock"
				hasResult={!!(result && result.ok)}
				save={()=>this.saveCase()}
				dispatch={this.props.dispatch}
			/>
		);
	}

	renderTechniqueRail(){
		const tabs = Array.isArray(this.props.techniqueTabs) ? this.props.techniqueTabs : [];
		if(tabs.length <= 1){ return null; }
		return (
			<div className="horosa-kinastro-technique-rail">
				{tabs.map((item)=>(
					<button type="button" key={item.key} className={this.props.activeTechnique === item.key ? 'is-active' : ''}
						onClick={()=>this.props.onTechniqueChange && this.props.onTechniqueChange(item.key)}>{item.label}</button>
				))}
			</div>
		);
	}

	render(){
		const inp = this.input();
		const result = analyzeName(inp);
		const hasRail = Array.isArray(this.props.techniqueTabs) && this.props.techniqueTabs.length > 1;
		return (
			<div className="horosa-huangji-page horosa-astro-redesign horosa-huangji-redesign horosa-kinastro-redesign horosa-kinastro-module-mingother horosa-xingming-page" data-horosa-i18n="xingming mingother" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
				<div className="horosa-astro-layout horosa-astro-redesign-layout horosa-huangji-redesign-layout">
					<div className={`horosa-astro-redesign-grid horosa-huangji-redesign-grid horosa-kinastro-grid${hasRail ? ' has-technique-rail' : ''}`} style={{ position: 'relative' }}>
						<div className="horosa-astro-context-panel horosa-astro-input-panel horosa-huangji-input-panel">{this.renderInputPanel(inp, result)}</div>
						<div className="horosa-chart-stage horosa-chart-stage-redesign horosa-huangji-chart-panel xq-chart-renderer" style={{ position: 'relative' }}>
							{this.renderCenter(inp, result)}
						</div>
						<div className="horosa-inspector-panel horosa-astro-content-panel horosa-huangji-info-panel">{this.renderReading(inp, result)}</div>
						{this.renderTechniqueRail()}
					</div>
					{this.renderBottomQuickDock(result)}
				</div>
			</div>
		);
	}
}
