// 命 · 其他 · 诸方:玛雅历 / 十三月亮历(前端算)+ 人类图 / 灵名字母(后端 /astroextra/zhufang)。
// 左栏时间与这一法用得到的选项,中栏顶上换法、下面一幅主画面,右栏讲你的是什么、怎么读,最右是技法切换。
import { Component } from 'react';
import SpaceTimePanel, { buildDateTimeFromFields, formatSpaceTime } from '../comp/SpaceTimePanel';
import { XQSegmented, XQSideSection } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { saveModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { fetchZhufangRemote } from '../../utils/zhufangRemote';
import { geoChangeFieldsPatch } from '../../utils/eastAsiaSnapshot';
import { ZHUFANG_PAGE_SETTINGS, MAYAN_CORRELATIONS, zhufangParamsFromFields, localZhufangModel, zhufangSnapshotLines, gregorianToJdn } from '../../utils/zhufangArts';
import ZhufangBoard from './ZhufangBoard';
import { MayanReading, DreamReading, HumanDesignReading, SpiritReading } from './ZhufangReading';
import QuickDockBar from '../common/QuickDockBar';
import './zhufang.less';

const LOAD_RETRY_MS = 8000;

export default class ZhufangMain extends Component{
	constructor(props){
		super(props);
		// dayJdn 只在 dayOf(盘上的日期)没变时算数:换了盘自动回到盘上那天。pick 是图上点中的那一项
		this.state = { ...ZHUFANG_PAGE_SETTINGS.load(), remote: null, remoteKey: '', loading: false, loadError: '', dayJdn: 0, dayOf: '', hdPick: null, letterPick: 0 };
		this.goDay = this.goDay.bind(this);
		this.reload = this.reload.bind(this);
		this.onTimeChanged = this.onTimeChanged.bind(this);
		this.changeGeo = this.changeGeo.bind(this);
	}

	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	componentDidMount(){
		this._mounted = true;
		this.markRuntime();
		this.load();
	}

	componentWillUnmount(){ this._mounted = false; clearTimeout(this._retryTimer); }

	componentDidUpdate(prevProps, prevState){
		if(this.requestKey() !== this.state.remoteKey && !this.state.loading && this.requestKey() !== this._failedKey){
			this.load();
		}else if(prevState.mayanCorrelation !== this.state.mayanCorrelation || prevProps.fields !== this.props.fields){
			// 只用与当前入参对得上的后端结果(失败后再改设置时 remote 还是上一组入参的)
			this.saveSnapshot(this.state.remoteKey === this.requestKey() ? this.state.remote : null);
		}
	}

	markRuntime(){
		try{
			if(typeof window === 'undefined'){ return; }
			if(!window.__horosaKinAstroCurrent || typeof window.__horosaKinAstroCurrent !== 'object'){ window.__horosaKinAstroCurrent = {}; }
			window.__horosaKinAstroCurrent.mingother = 'zhufang';
			window.__horosaKinAstroCurrent.technique = 'zhufang';
		}catch(e){ /* 只影响导出上下文 */ }
	}

	params(){ return zhufangParamsFromFields(this.props.fields); }

	requestBody(){
		const p = this.params();
		return { ...p, hdTrueNode: this.state.hdTrueNode ? 1 : 0, spiritQuadrant: this.state.spiritQuadrant };
	}

	requestKey(){
		const p = this.params();
		if(!p.date){ return ''; }
		return JSON.stringify(this.requestBody());
	}

	async load(){
		const key = this.requestKey();
		if(!key){ return; }
		this._seq = (this._seq || 0) + 1;
		const seq = this._seq;
		this.setState({ loading: true });
		try{
			const res = await fetchZhufangRemote(this.params(), this.settings());
			if(!this._mounted || seq !== this._seq){ return; }
			if(!res){ throw new Error('诸方计算失败'); }
			this._failedKey = '';
			this.setState({ remote: res, remoteKey: key, loading: false, loadError: '' });
			this.saveSnapshot(res);
		}catch(e){
			if(!this._mounted || seq !== this._seq){ return; }
			// 失败键记下:同一组入参不立刻重试,停一会儿再放开
			this._failedKey = key;
			this.setState({ loading: false, remote: null, remoteKey: '', loadError: (e && e.message) || '诸方计算失败' });
			this.saveSnapshot(null);   // 与无头挂载同口径:玛雅历 / 十三月亮历照出,人类图 / 灵名写「未算出」
			clearTimeout(this._retryTimer);
			this._retryTimer = setTimeout(()=>{ if(this._mounted){ this._failedKey = ''; this.forceUpdate(); } }, LOAD_RETRY_MS);
		}
	}

	settings(){
		return { mayanCorrelation: this.state.mayanCorrelation, hdTrueNode: this.state.hdTrueNode, spiritQuadrant: this.state.spiritQuadrant };
	}

	saveSnapshot(remote){
		try{
			const p = this.params();
			const text = zhufangSnapshotLines(localZhufangModel(p, this.settings()), remote, this.settings()).join('\n');
			if(text){ saveModuleAISnapshot('zhufang', text, { date: p.date, time: p.time, zone: p.zone, lon: p.lon, lat: p.lat }); }
		}catch(e){ /* 快照失败不阻塞页面 */ }
	}

	setOpt(patch){
		ZHUFANG_PAGE_SETTINGS.save(patch);
		this.setState(patch);
	}

	onFieldsChange(field){
		if(this.props.dispatch){
			this.props.dispatch({ type: 'astro/fetchByFields', payload: { ...(this.props.fields || {}), ...field } });
		}
	}

	onTimeChanged(value){
		const dt = value && value.time;
		if(!dt){ return; }
		this.onFieldsChange({ date: { value: dt.clone() }, time: { value: dt.clone() }, ad: { value: dt.ad }, zone: { value: dt.zone } });
	}

	// 选地点 → 坐标 + 时区校正 → fetchByFields 重排(灵名字母读上升与宫头,随地点变)
	changeGeo(rec){
		const patch = geoChangeFieldsPatch(this.props.fields, rec);
		if(patch){ this.onFieldsChange(patch); }
	}

	renderInputPanel(){
		const fields = this.props.fields || {};
		return (
			<div className="horosa-huangji-input-stack horosa-kinastro-input-stack">
				<div>
					<div className="horosa-side-panel-title">诸方设置</div>
					<div className="horosa-side-panel-subtitle">玛雅历 · 十三月亮历 · 人类图 · 灵名字母</div>
				</div>
				<XQSideSection iconName={sideSectionIcon('time')} title="时间与地点" collapsible={false}>
					<SpaceTimePanel fields={fields} value={buildDateTimeFromFields(fields)} timeText={formatSpaceTime(fields, '---- -- -- --:--:--')}
						onTimeChange={this.onTimeChanged} onGeoChange={this.changeGeo} />
				</XQSideSection>
				{this.renderOptions()}
			</div>
		);
	}

	// 左栏只放眼下这一法用得到的那一项
	renderOptions(){
		const { tab } = this.state;
		return (
			<XQSideSection iconName={sideSectionIcon('switches')} title="选项" storageKey="zhufang.options" className="horosa-side-input-section">
				<div className="horosa-side-fields-inner">
					{tab === 'mayan' ? (
						<div className="horosa-side-field">
							<div className="horosa-side-field-label">玛雅历关联常数</div>
							<XQSegmented aria-label="玛雅历关联常数" value={this.state.mayanCorrelation} onChange={(e)=>this.setOpt({ mayanCorrelation: Number(e.target.value) })} options={MAYAN_CORRELATIONS.map((c)=>({ value: c, label: `${c}` }))} />
						</div>
					) : null}
					{tab === 'dreamspell' ? (
						<div className="horosa-side-field">
							<div className="horosa-side-field-label">盘式</div>
							<XQSegmented aria-label="盘式" value={this.state.dreamView} onChange={(e)=>this.setOpt({ dreamView: e.target.value })} options={[{ value: 'grid', label: '方阵' }, { value: 'wheel', label: '圆盘' }]} />
						</div>
					) : null}
					{tab === 'hd' ? (
						<div className="horosa-side-field">
							<div className="horosa-side-field-label">人类图交点</div>
							<XQSegmented aria-label="人类图交点" value={this.state.hdTrueNode ? 'true' : 'mean'} onChange={(e)=>this.setOpt({ hdTrueNode: e.target.value === 'true' })} options={[{ value: 'true', label: '真交点' }, { value: 'mean', label: '平交点' }]} />
						</div>
					) : null}
					{tab === 'spirit' ? (
						<div className="horosa-side-field">
							<div className="horosa-side-field-label">取哪四宫的宫头主星</div>
							<XQSegmented aria-label="取哪四宫的宫头主星" value={this.state.spiritQuadrant} onChange={(e)=>this.setOpt({ spiritQuadrant: Number(e.target.value) })} options={[{ value: 1, label: '1·4·7·10' }, { value: 2, label: '2·5·8·11' }, { value: 3, label: '3·6·9·12' }]} />
						</div>
					) : null}
				</div>
			</XQSideSection>
		);
	}

	// 盘上那天与眼下看着的那天(儒略日数);公元前不排,两个都是 0
	days(local){
		if(!local || !local.mayan){ return { birth: 0, jdn: 0 }; }
		const birth = gregorianToJdn(local.y, local.mo, local.d);
		return { birth, jdn: this.state.dayJdn && this.state.dayOf === this.params().date ? this.state.dayJdn : birth };
	}

	goDay(jdn){ this.setState({ dayJdn: jdn, dayOf: this.params().date }); }

	renderReading(local, remote, days){
		const { tab } = this.state;
		if(tab === 'mayan' || tab === 'dreamspell'){
			if(!local || !local.mayan){ return null; }
			return tab === 'mayan'
				? <MayanReading jdn={days.jdn} correlation={this.state.mayanCorrelation} onGo={this.goDay} onCorrelation={(c)=>this.setOpt({ mayanCorrelation: c })} />
				: <DreamReading jdn={days.jdn} onGo={this.goDay} />;
		}
		const hd = remote && remote.humanDesign;
		const sn = remote && remote.spiritNames;
		if(tab === 'hd'){ return hd ? <HumanDesignReading hd={hd} pick={this.state.hdPick} onPick={(hdPick)=>this.setState({ hdPick })} /> : null; }
		return sn ? <SpiritReading sn={sn} pick={this.state.letterPick} onPick={(letterPick)=>this.setState({ letterPick })} /> : null;
	}

	// 手动重算:人类图 / 灵名字母走后端,失败后有一段不重试的静默期,这里立刻放开再取一次
	reload(){
		clearTimeout(this._retryTimer);
		this._failedKey = '';
		this.load();
	}

	// 底部快捷栏:与「其他」页其余技法同一位置
	renderBottomQuickDock(local){
		return (
			<QuickDockBar
				page="zhufang"
				className="horosa-huangji-quick-dock horosa-kinastro-quick-dock"
				hasResult={!!local}
				extras={[{ key: 'reload', label: '重算', icon: 'refresh', needsResult: false, disabled: !this.requestKey() || this.state.loading, onClick: ()=>this.reload() }]}
				note={()=>{ if(this.props.dispatch){ this.props.dispatch({ type: 'astro/openDrawer', payload: { key: 'memo' } }); } }} dispatch={this.props.dispatch}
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
		const local = localZhufangModel(this.params(), this.settings());
		// 重算途中先留着上一张,新结果到了再换,不闪空
		const remote = this.state.loading || this.state.remoteKey === this.requestKey() ? this.state.remote : null;
		const days = this.days(local);
		const hasRail = Array.isArray(this.props.techniqueTabs) && this.props.techniqueTabs.length > 1;
		return (
			<div className="horosa-huangji-page horosa-astro-redesign horosa-huangji-redesign horosa-kinastro-redesign horosa-kinastro-module-mingother horosa-zhufang-redesign" data-horosa-i18n="zhufang mingother" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
				<div className="horosa-astro-layout horosa-astro-redesign-layout horosa-huangji-redesign-layout">
					<div className={`horosa-astro-redesign-grid horosa-huangji-redesign-grid horosa-kinastro-grid${hasRail ? ' has-technique-rail' : ''}`} style={{ position: 'relative' }}>
						<div className="horosa-astro-context-panel horosa-astro-input-panel horosa-huangji-input-panel">{this.renderInputPanel()}</div>
						<div className="horosa-chart-stage horosa-chart-stage-redesign horosa-huangji-chart-panel xq-chart-renderer" style={{ position: 'relative' }}>
							<div className="horosa-huangji-board-host horosa-kinastro-board-host" style={{ width: '100%', height: '100%' }}>
								<ZhufangBoard
									tab={this.state.tab} onTab={(tab)=>this.setOpt({ tab })} local={local} remote={remote}
									loading={this.state.loading} error={this.state.loadError} onReload={this.reload}
									correlation={this.state.mayanCorrelation} jdn={days.jdn} birth={days.birth} onGo={this.goDay}
									hdPick={this.state.hdPick} onHdPick={(hdPick)=>this.setState({ hdPick })}
									letterPick={this.state.letterPick} onLetterPick={(letterPick)=>this.setState({ letterPick })} dreamView={this.state.dreamView}
								/>
							</div>
						</div>
						<div className="horosa-inspector-panel horosa-astro-content-panel horosa-huangji-info-panel">
							<div className="zfx-read" key={this.state.tab} data-horosa-i18n={this.state.tab === 'mayan' ? 'mayanday zhufang mingother' : undefined}>{this.renderReading(local, remote, days)}</div>
						</div>
						{this.renderTechniqueRail()}
					</div>
					{this.renderBottomQuickDock(local)}
				</div>
			</div>
		);
	}
}
