// 变换盘:把本命盘按某种规则换算出一张新盘,照常用盘面绘制。后端 /astroextra/transformchart。
import { Component } from 'react';

import { XQSegmented, XQSelect, XQSideNote, XQSideSection, XQState, XQTabs } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import * as Constants from '../../utils/constants';
import { unwrapResult, fmtNum, chartParams, chartRequestKey, parkLoadFailure, clearLoadFailure, loadParked, LOAD_RETRY_PARK_MS, requestDerived } from '../astro/AstroExtraCommon';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import { saveDerivedAstroSnapshot } from '../../utils/derivedAstroSnapshot';
import { clearModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { Card, Field, Pane, SwitchRow } from '../germany/GermanyKit';
import HoldFrame, { chartPerson } from '../comp/HoldFrame';
import AuxLabShell, { LabWheel } from './AuxLabShell';
import { registerLab } from './labStepPrefetch';
import { LabTable, groupRowClass, lonCell, planetName, pointCell, pointList, shiftCell, stackCell } from './auxTableCells';
import { TRANSFORM_GROUPS, TRANSFORM_HOUSES, TRANSFORM_PAGE_SETTINGS, TRANSFORM_PLANETS, transformKindDef, transformSnapshotChart, transformSnapshotLines } from '../../utils/transformCharts';

class AstroTransformLab extends Component {
	constructor(props){
		super(props);
		this.state = { ...TRANSFORM_PAGE_SETTINGS.load(), loading: false, loadError: '', result: null, resultSig: '', requestKey: '' };
		this.load = this.load.bind(this);
	}

	componentDidMount(){ this._mounted = true; this._offLab = registerLab('transformchart', { path: '/astroextra/transformchart', bodyOf: (chart)=>this.requestBody(chart) }); this.load(); }

	componentWillUnmount(){ this._mounted = false; this._offLab(); clearTimeout(this._retryTimer); }

	componentDidUpdate(){
		const key = this.requestKey();
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){ this.load(); }
	}

	requestKey(){
		const base = chartRequestKey(this.props.value, 'transform');
		return base ? `${base}|${JSON.stringify(this.requestOptions())}` : base;
	}

	// 只发这个变换真正用到的选项:切到无关选项不该重算,黄金分割的起点也不该被看不见的基准星带跑。
	requestOptions(){
		const { kind, planet, shift, house, variant } = this.state;
		const options = transformKindDef(kind).options || [];
		const out = { transformKind: kind };
		if(options.indexOf('planet') >= 0){ out.transformPlanet = planet; }
		if(options.indexOf('shift') >= 0){ out.transformShift = shift ? 1 : 0; }
		if(options.indexOf('house') >= 0){ out.transformHouse = house; }
		if(options.indexOf('variant') >= 0){ out.transformVariant = variant; }
		return out;
	}

	change(patch){
		TRANSFORM_PAGE_SETTINGS.save({ ...patch });
		this.setState(patch);
	}

	// chart = 主盘回包:真发请求与步进预取用同一个函数出请求体
	requestBody(chart){
		return { ...chartParams(chart), ...this.requestOptions() };
	}

	async load(){
		if(!this.props.value){ return; }
		this._loadSeq = (this._loadSeq || 0) + 1;
		const seq = this._loadSeq;
		const key = this.requestKey();
		const resultSig = natalSourceKey(this.props.value);
		const { fields } = this.props;   // 快照 meta 要和这次请求的盘对应,不能等回包时再读
		const settings = { kind: this.state.kind, planet: this.state.planet, shift: this.state.shift, house: this.state.house, variant: this.state.variant };
		this.setState({ loading: true });
		try{
			const data = await requestDerived(`${Constants.ServerRoot}/astroextra/transformchart`, {
				body: JSON.stringify(this.requestBody(this.props.value)),
				timeoutMs: 60000,   // 高纬的受孕盘、人格盘要起两张盘,极圈内一张就要十几秒
				silent: true,
			});
			if(!this._mounted || seq !== this._loadSeq){ return; }
			clearLoadFailure(this);
			const res = unwrapResult(data) || {};
			// 请求键只在成功时写:失败后还要靠「键不同」到点重试
			this.setState({ result: res, resultSig, requestKey: key, loading: false, loadError: '' });
			if(res.chart){
				saveDerivedAstroSnapshot('transformchart', transformSnapshotChart(res), fields, ()=>transformSnapshotLines(res, settings, planetName));
			}else{
				clearModuleAISnapshot('transformchart');   // 这张盘算不出时刻:不留上一种变换的内容
			}
		}catch(e){
			if(!this._mounted || seq !== this._loadSeq){ return; }
			parkLoadFailure(this, key);
			// 请求键也清掉:快照已清,切回上一个选项要重取才有内容给 AI
			this.setState({ loading: false, requestKey: '', loadError: (e && e.message) || '变换盘计算失败' });
			clearModuleAISnapshot('transformchart');
			clearTimeout(this._retryTimer);
			this._retryTimer = setTimeout(()=>{ if(this._mounted){ this.forceUpdate(); } }, LOAD_RETRY_PARK_MS + 500);
		}
	}

	shownResult(){
		return pickKeyedDerived(this.state.result, this.state.resultSig, natalSourceKey(this.props.value));
	}

	renderSettings(result, pending){
		const { kind, planet, shift, house, variant } = this.state;
		const def = transformKindDef(kind);
		const has = (name)=>(def.options || []).indexOf(name) >= 0;
		return (
			<XQSideSection iconName={sideSectionIcon('chartStyle')} title="变换" className="horosa-side-input-section">
				<XQSideNote>{def.desc}</XQSideNote>
				<Field label="怎么变">
					<XQSelect size="small" style={{ width: '100%' }} aria-label="怎么变" value={kind} onChange={(v)=>this.change({ kind: v })} dropdownMatchSelectWidth={false}
						options={TRANSFORM_GROUPS.map((group)=>({ label: group.label, options: group.kinds.map((item)=>({ value: item.value, label: item.label })) }))} />
				</Field>
				{has('planet') ? (
					<Field label="基准星">
						<XQSelect size="small" style={{ width: '100%' }} aria-label="基准星" value={planet} onChange={(v)=>this.change({ planet: v })}
							options={TRANSFORM_PLANETS.map((id)=>({ value: id, label: planetName(id) }))} />
					</Field>
				) : null}
				{has('house') ? (
					<Field label="对应本命宫头">
						<XQSelect size="small" style={{ width: '100%' }} aria-label="对应本命宫头" value={house} onChange={(v)=>this.change({ house: v })}
							options={TRANSFORM_HOUSES.map((n)=>({ value: n, label: `第 ${n} 宫` }))} />
					</Field>
				) : null}
				{has('variant') ? (
					<Field label="口径">
						<XQSegmented aria-label="口径" value={variant} onChange={(e)=>this.change({ variant: e.target.value })}
							options={[{ value: 'improved', label: '改进' }, { value: 'classic', label: '经典' }]} />
					</Field>
				) : null}
				{has('shift') ? <SwitchRow label="宫位跟着转" checked={!!shift} onChange={(v)=>this.change({ shift: v })} /> : null}
				<HoldFrame ready={!!(result && result.moment)} pending={pending} who={chartPerson(this.props.value)}>{result && result.moment ? <div className="xq-ger-fact"><span>起盘时刻</span><b>{result.moment}</b></div> : null}</HoldFrame>
			</XQSideSection>
		);
	}

	// 只有垂直黄道盘有「两解」表;切走后保存的当前表回到位置表,不留空卡
	tableView(result){
		return this.state.view === 'vertical' && !(result.vertical || []).length ? 'positions' : this.state.view;
	}

	viewOptions(result){
		const options = [{ value: 'positions', label: '前后位置' }, { value: 'rulers', label: '现代宫主' }, { value: 'golden', label: '黄金分割' }];
		if((result.vertical || []).length){ options.push({ value: 'vertical', label: '赤纬两解' }); }
		return options;
	}

	renderTable(view, result){
		if(view === 'vertical'){
			return (
				<Card title="赤纬相同的两解" hint="出了黄道带的星没有解。">
					<LabTable rows={result.vertical} columns={[
						{ key: 'id', title: '星', render: (v)=>pointCell(v) },
						{ key: 'declination', title: '赤纬', align: 'right', width: 72, render: (v)=>`${Number(v) < 0 ? '−' : '+'}${fmtNum(Math.abs(Number(v)))}°` },
						{ key: 'first', title: '解一', align: 'right', width: 84, render: (v, row)=>(row.outside ? <span className="xq-aux-muted">无解</span> : lonCell(v, true)) },
						{ key: 'second', title: '解二', align: 'right', width: 84, render: (v, row)=>(row.outside ? <span className="xq-aux-muted">—</span> : lonCell(v, true)) },
					]} />
				</Card>
			);
		}
		if(view === 'rulers'){
			const ruler = (id, retro)=>pointList([id, retro].filter(Boolean), !!retro);
			const houseNo = (v)=><span className={`xq-ger-house${v % 3 === 1 ? ' is-corner' : ''}`}>{v}</span>;
			return (
				<>
					<Card title="现代宫主" hint="按本命盘算。主星看宫头所在座，共主看宫序对应的座，次共主看跨入的下一座。">
						<LabTable rows={result.rulers} rowKey="house" columns={[
							{ key: 'house', title: '宫', width: 42, render: houseNo },
							{ key: 'ruler', title: '主星', render: (v, row)=>ruler(v, row.rulerRetro) },
							{ key: 'coRuler', title: '共主', render: (v, row)=>ruler(v, row.coRulerRetro) },
							{ key: 'nextRuler', title: '次共主', render: (v, row)=>ruler(v, row.nextRulerRetro) },
						]} />
					</Card>
					<Card title="宫内星">
						<LabTable rows={result.rulers} rowKey="house" columns={[
							{ key: 'house', title: '宫', width: 42, render: houseNo },
							{ key: 'inside', title: '落在宫里', render: (v)=>pointList(v) },
							{ key: 'nearCusp', title: '宫头前 3°', render: (v)=>pointList(v) },
						]} />
					</Card>
				</>
			);
		}
		if(view === 'golden'){
			const start = (transformKindDef(this.state.kind).options || []).indexOf('planet') >= 0 ? planetName(this.state.planet) : '白羊 0°';
			return (
				<Card title="黄金分割点" extra={start} hint="按本命盘算；落点 1° 以内的星才列出来。">
					<LabTable rows={(result.golden || []).map((row, i)=>({ ...row, key: i }))} rowKey="key" columns={[
						{ key: 'lon', title: '黄经', width: 80, render: (v)=>lonCell(v, true) },
						{ key: 'ratio', title: '比例', align: 'right', width: 54, render: (v)=>fmtNum(v, 3) },
						{ key: 'extra', title: '四分投影', align: 'right', width: 70, render: (v)=>`+${Number(v)}°` },
						{ key: 'near', title: '落点的星', render: (v)=>pointList(v) },
					]} />
				</Card>
			);
		}
		const rows = result.positions || [];
		return (
			<Card title="变换前后位置">
				<LabTable rows={rows} rowClassName={groupRowClass(rows)} columns={[
					{ key: 'id', title: '点', render: (v)=>pointCell(v) },
					{ key: 'natalLon', title: '本命', align: 'right', width: 90, ja: 68, en: 84, render: (v)=>lonCell(v) },
					{ key: 'lon', title: '变换后', align: 'right', width: 96, ja: 112, en: 106, render: (v, row)=>stackCell(lonCell(v, true), shiftCell(row.natalLon, row.lon), true) },
				]} />
			</Card>
		);
	}

	renderTables(result){
		const view = this.tableView(result);
		return (
			<XQTabs className="horosa-inspector-tabs horosa-content-tabs xq-ger-tabs" size="small" activeKey={view} onChange={(v)=>this.change({ view: v })}>
				{this.viewOptions(result).map((o)=><XQTabs.TabPane tab={o.label} key={o.value}><Pane>{o.value === view ? this.renderTable(view, result) : null}</Pane></XQTabs.TabPane>)}
			</XQTabs>
		);
	}

	render(){
		const shown = this.shownResult();
		// 这次选项的请求失败了:不能把上一种变换的盘留在新标题下
		const failed = !!this.state.loadError && this.state.requestKey !== this.requestKey();
		const ready = !failed && shown && shown.chart;
		const none = !failed && shown && shown.momentFailed;   // 高纬的受孕盘常找不到合用的时刻
		const retry = ()=>{ clearLoadFailure(this); this.load(); };
		return (
			<AuxLabShell title="变换盘设置" lab={this.props} ready={!!ready} pending={!failed && !shown} settings={this.renderSettings(failed ? null : shown, !failed && !shown)} right={ready ? this.renderTables(shown) : null}>
				{ready ? <LabWheel chart={shown.chart} wheelArt={this.props.wheelArt} lab={this.props} /> : (
					<XQState subject="变换盘" status={failed ? 'error' : (this.state.loading ? 'loading' : 'empty')} error={this.state.loadError} onRetry={retry}
						title={none && !this.state.loading ? '这张盘找不到合用的时刻，纬度高的受孕盘常会这样' : undefined} />
				)}
			</AuxLabShell>
		);
	}
}

export default AstroTransformLab;
