// 数算九门在宿主(KinAstroMain)里的那一半:考刻记录、条文库点选、收进笔记、中栏与右栏的组装。
// 与 kinastro/main/ 的拆片同一写法:this 是 KinAstroMain 实例,由门面 mixinMethods 挂回原型。
import React from 'react';
import { message } from 'antd';
import { XQState, XQTabs as Tabs } from '../xq-ui';
import { getLocalChart, upsertLocalChart } from '../../utils/localcharts';
import { appendRecordJournal } from '../../utils/recordRelations';
import { toastRecordWrite } from '../../utils/recordStoreNotice';
import { copyTextSmart } from '../../utils/clipboardText';
import { userNameClass } from '../../utils/uiEnglish';
import { normBinaryGender, parseFieldsDateTime } from '../../utils/kinAstroFieldsSync';
import { formatHumanValue } from '../../utils/humanReadableFields';
import { ShuSuanActs, Stage, Sec, Facts } from './StageParts';
import { SCHOOL_VIEW, viewsOf } from './SchoolViews';
import { branchOfPan, keSectionLines } from './kaokeSnapshot';
import VerseLibraryPanel from './VerseLibraryPanel';
import { librariesFor, loadSource, sourceOf } from './verseLibrary';
import { EMPTY_KE_RECORD, KE_LABELS, chosenKe, keAnchor, normalizeShusuanRecord, recordForAnchor } from './kaoke';

const { TabPane } = Tabs;
const NAMES = { shaozi: '邵子神数', tieban: '铁板神数', beiji: '北极神数', chunzi: '蠢子数' };
// 右栏细目里,值是条文原文的那些行:英文档照样显示原文
const VERSE_ROW = (title, label)=>/^(基础条文|完整条文|条文|主条文|足本条文|判断|格名|格文|主条文分类)$/.test(`${label}`)
	|| /断语$/.test(`${label}`) || /^(六段断语|十二宫条文|大运|条文检索|候选条文|代码查询|批量代码查询|关键词检索|多标签检索|宿名检索|时辰检索)$/.test(title)
	|| (title === '宫部条文' && / · /.test(`${label}`));

// 「兑宫 · 姓邓」拆成两段:宫名译得出,姓照姓译
const detailValue = (v)=>{
	const m = /^([乾坎艮震巽离坤兑]宫) · (姓.{1,2})$/.exec(`${v}`);
	return m ? <><span>{m[1]}</span> <span>{`· ${m[2]}`}</span></> : v;
};

export const shusuanHostMethods = {
	isShuSuan(){ return this.config.moduleKey === 'shusuan'; },

	// ── 考刻:定下的刻与对照随命盘记录走 ──
	ssCid(fields){
		const f = fields || this.props.fields || {};
		return f.cid && f.cid.value ? `${f.cid.value}` : '';
	},

	// 这张盘的记录(没存档的盘只在本次会话里有)
	ssRecord(fields){
		const cid = this.ssCid(fields);
		if(!this._ssRec || this._ssRec.cid !== cid){
			let rec = EMPTY_KE_RECORD;
			if(cid){ try{ rec = normalizeShusuanRecord((getLocalChart(cid) || {}).shusuan); }catch(e){ rec = EMPTY_KE_RECORD; } }
			this._ssRec = { cid, rec };
		}
		return recordForAnchor(this._ssRec.rec, keAnchor(parseFieldsDateTime(fields || this.props.fields)));
	},

	ssChosenKe(fields){
		const school = this.config.serviceKey;
		return this.isShuSuan() && KE_LABELS[school] ? chosenKe(this.ssRecord(fields), school) : -1;
	},

	ssSaved(){
		const cid = this.ssCid();
		if(!cid){ return false; }
		try{ return !!getLocalChart(cid); }catch(e){ return false; }
	},

	ssWriteRecord(patch){
		const anchor = keAnchor(parseFieldsDateTime(this.props.fields));
		if(!anchor.branch){ return; }
		const cur = this.ssRecord();
		const rec = normalizeShusuanRecord({ day: anchor.day, branch: anchor.branch, ke: patch.ke || cur.ke, marks: patch.marks || cur.marks });
		this._ssRec = { cid: this.ssCid(), rec };
		if(!this.ssSaved()){ return; }
		const payload = { cid: this.ssCid(), shusuan: rec };
		if(this.props.dispatch){ this.props.dispatch({ type: 'user/refreshLocalChartQuiet', payload }); }
		else{ try{ upsertLocalChart(payload); }catch(e){ /* 存不进只影响下次打开 */ } }
	},

	ssChooseKe(idx){
		const school = this.config.serviceKey;
		const ke = { ...this.ssRecord().ke };
		if(idx >= 0){ ke[school] = idx; }else{ delete ke[school]; }
		this.ssWriteRecord({ ke });
		this.setState({ ssKeRev: (this.state.ssKeRev || 0) + 1 }, ()=>this.fetchPan(this.props.fields));
	},

	ssMark(key, value){
		const marks = { ...this.ssRecord().marks };
		if(value){ marks[key] = value; }else{ delete marks[key]; }
		this.ssWriteRecord({ marks });
		this.setState({ ssKeRev: (this.state.ssKeRev || 0) + 1 }, ()=>this.ssRefreshSnapshot());
	},

	// AI 快照里的「考刻」一段(定下的刻、那一刻的条文、勾过的对与不对)。条文库按需载入,到了再补写一次
	ssKeSection(){ return this._ssKe && this._ssKe.pan === this.state.pan ? this._ssKe.text : ''; },
	ssRefreshSnapshot(){
		const pan = this.state.pan;
		const school = this.config.serviceKey;
		if(!this.isShuSuan() || !pan || !KE_LABELS[school]){ return; }
		const rec = this.ssRecord();
		const chosen = chosenKe(rec, school);
		const before = this.ssKeSection();
		const seq = (this._ssKeSeq || 0) + 1;
		this._ssKeSeq = seq;
		keSectionLines({ school, pan, rec, chosen, branch: this.ssBranch(), gender: normBinaryGender(this.state.gender) }).then((lines)=>{
			const stale = this.unmounted || seq !== this._ssKeSeq || this.state.pan !== pan;
			if(stale){ return; }
			this._ssKe = { pan, text: lines.length ? `[考刻]\n${lines.join('\n')}` : '' };
			if(this._ssKe.text !== before){ this.savePanSnapshot(pan); }
		}).catch(()=>{ /* 条文库载不到:快照少这一段,盘照常 */ });
	},

	ssBranch(){ return branchOfPan(this.state.pan, keAnchor(parseFieldsDateTime(this.props.fields))); },

	// ── 条文库点来的一条 ──
	ssPick(entry, source){ this.setState({ ssPicked: entry ? { ...entry, source } : null }); },
	ssLocate(source, no, id){ this.setState({ rightPanelTab: 'lib', ssJump: { source, no: `${no}`, id, at: Date.now() } }); },
	ssLocateKe(source, ke){ this.setState({ rightPanelTab: 'lib', ssJump: { source, ke, at: Date.now() } }); },
	ssStep(dir){
		const cur = this.state.ssPicked;
		if(!cur){ return; }
		const isStale = ()=>this.unmounted || this.state.ssPicked !== cur;
		loadSource(cur.source).then((list)=>{
			if(isStale()){ return; }
			const i = list.findIndex((e)=>e.id === cur.id);
			const next = i >= 0 ? list[i + dir] : null;
			if(next){ this.setState({ ssPicked: { ...next, source: cur.source }, ssJump: { source: cur.source, no: next.no, id: next.id, at: Date.now() } }); }
		}).catch(()=>{ /* 载不到就停在这一条 */ });
	},

	ssVerseText(item){
		const src = item.source ? sourceOf(item.source) : null;
		const head = [this.config.techniqueLabel, src && src.label !== this.config.techniqueLabel ? src.label : '', item.no].filter(Boolean).join(' · ');
		return `${head}\n${item.text}${item.note ? `\n${item.note}` : ''}`;
	},

	// 收进笔记 = 命盘的「断事日志」(列表与 AI 助手都读得到);没存档的盘没处可收
	ssNote(item){
		if(!this.ssSaved()){ message.info('这张盘还没存。先存下命盘，条文才有地方收。'); return; }
		try{
			if(appendRecordJournal('chart', this.ssCid(), this.ssVerseText(item))){
				if(this.props.dispatch){ this.props.dispatch({ type: 'user/fetchCharts', payload: {} }); }
				toastRecordWrite(message, 'chart', '已收进这张命盘的断事日志');
				return;
			}
		}catch(e){ /* 落到下面报没收成 */ }
		message.error('没有收进去，本机存储可能满了。');
	},

	ssCopy(item){
		Promise.resolve(copyTextSmart(this.ssVerseText(item))).then((ok)=>{ if(ok === false){ message.error('没有复制成。'); }else{ message.success('已复制'); } })
			.catch(()=>message.error('没有复制成。'));
	},

	ssSetView(key){
		this.setState({ ssViews: { ...(this.state.ssViews || {}), [this.config.serviceKey]: key }, ssPicked: null });
	},

	ssActs(){
		return {
			who: this.ssWho(),
			onNote: (item)=>this.ssNote(item), onCopy: (item)=>this.ssCopy(item), onLocate: (source, no, id)=>this.ssLocate(source, no, id),
			picked: this.state.ssPicked || null, onBack: ()=>this.ssPick(null), onStep: (dir)=>this.ssStep(dir),
		};
	},

	ssWho(){
		const f = this.props.fields || {};
		const name = f.name && f.name.value ? `${f.name.value}` : '';
		const d = f.date && f.date.value; const t = f.time && f.time.value;
		return (
			<>
				{name ? <span className={userNameClass(name)}>{name}</span> : null}
				<span>{normBinaryGender(this.state.gender) === '0' ? '女命' : '男命'}</span>
				{d && t ? <span className="shus-num">{`${d.format('YYYY-MM-DD')} ${t.format('HH:mm')}`}</span> : null}
			</>
		);
	},

	// 六门后端技法的中栏;三门本地技法自己画,外面同样包着「条文库点来的一条」与收进笔记
	renderShuSuanSchool(){
		const pan = this.state.pan;
		const service = this.config.serviceKey;
		const View = SCHOOL_VIEW[service];
		if(!pan || !pan[service]){
			return (
				<Stage title={this.config.techniqueLabel}>
					{this.state.panFailed && !this.state.loading ? <XQState status="error" subject={this.config.techniqueLabel} error="计算服务没有回应。" onRetry={()=>this.fetchPan(this.props.fields)} /> : null}
				</Stage>
			);
		}
		const views = viewsOf(service, pan);
		const want = (this.state.ssViews || {})[service];
		const view = views.some((v)=>v.key === want) ? want : views[0].key;
		const rec = this.ssRecord();
		const own = keAnchor(parseFieldsDateTime(this.props.fields));
		const branch = this.ssBranch();
		const chosen = this.ssChosenKe();
		const base = this.buildPayload(this.props.fields);
		const host = {
			service, pan, view, branch, rec, chosen, gender: normBinaryGender(this.state.gender), asked: this.state,
			ownIdx: own.branch === branch ? own.idx : -1,
			saved: this.ssSaved(),
			frame: service === 'tieban' ? this.tiebanFrameworkOf(pan) : null,
			elsewhere: chosen >= 0 ? [] : Object.keys(rec.ke).filter((k)=>k !== service).slice(0, 1).map((k)=>({ school: k, name: NAMES[k], idx: rec.ke[k] })),
			keSig: `${service}|${JSON.stringify(this.stripKe(base))}`,
			panOfKe: (idx)=>this.panOfKe(idx),
			onChooseKe: (idx)=>this.ssChooseKe(idx), onMark: (key, v)=>this.ssMark(key, v), onLocateKe: (source, ke)=>this.ssLocateKe(source, ke),
			onView: (key)=>this.ssSetView(key),
		};
		return (
			<Stage title={this.config.techniqueLabel} views={views} view={view} onView={(k)=>this.ssSetView(k)}>
				<View host={host} />
			</Stage>
		);
	},

	renderShuSuanCenter(native){
		return <ShuSuanActs.Provider value={this.ssActs()}>{native || this.renderShuSuanSchool()}</ShuSuanActs.Provider>;
	},

	// 右栏:这一门原有的几个页签(概览 / 四柱 / 起数 …),末尾加「条文库」
	renderShuSuanRight(native){
		const service = this.config.serviceKey;
		const hasLib = librariesFor(service, this.state.zhengchuanSchool).length > 0;   // 大定 / 六亲 / 心易只推号码,没有条文库
		const tabs = native
			? [{ key: 'overview', label: '命盘', node: <ShuSuanActs.Provider value={this.ssActs()}>{native}</ShuSuanActs.Provider> }]
			: (this.state.pan ? this.config.tabs || [] : []).map((t)=>({ ...t, list: this.getTabSections(t.key) })).filter((t)=>t.list.length).map((t)=>({ key: t.key, label: t.label, node: this.renderShuSuanSections(t.list) }));
		if(hasLib){
			tabs.push({ key: 'lib', label: '条文库', lib: true, node: <VerseLibraryPanel service={service} school={this.state.zhengchuanSchool} picked={this.state.ssPicked} jump={this.state.ssJump} onPick={(e, source)=>this.ssPick(e, source)} active={this.state.rightPanelTab === 'lib'} /> });
		}
		if(!tabs.length){ return null; }
		const active = tabs.some((t)=>t.key === this.state.rightPanelTab) ? this.state.rightPanelTab : tabs[0].key;
		return (
			<Tabs activeKey={active} tabPosition="top" className="horosa-huangji-tabs horosa-kinastro-tabs shus-right-tabs" onChange={this.setRightPanelTab}>
				{tabs.map((t)=><TabPane tab={t.label} key={t.key}><div className={t.lib ? 'shus-right-pane' : 'shus-right-pane is-scroll'}>{t.node}</div></TabPane>)}
			</Tabs>
		);
	},

	renderShuSuanSections(list){
		return (
			<div className="shus-detail">
				{list.map((s)=>(
					<Sec key={s.title} title={s.title}>
						<Facts rows={(s.rows || []).map((r)=>[r.label, detailValue(formatHumanValue(r.value)), { orig: VERSE_ROW(s.title, r.label) ? 'verse' : false }])} />
					</Sec>
				))}
			</div>
		);
	},
};
