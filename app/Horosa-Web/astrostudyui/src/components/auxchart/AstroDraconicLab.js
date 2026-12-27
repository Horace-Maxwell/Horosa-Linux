// components/auxchart/AstroDraconicLab.js
// 龙盘（Draconic）：以月亮北交点归零为白羊 0°，各点黄经减北交点黄经。后端 /astroextra/draconic 出整盘，复用 AstroChart 绘制。
// 真 / 平交点随全局 westNodeType('true'=真交点;缺省 mean=平交点),页面与快照都注明。
import { Component } from 'react';
import { saveDerivedAstroSnapshot } from '../../utils/derivedAstroSnapshot';
import { XQSelect, XQSideNote, XQSideSection, XQState } from '../xq-ui';
import * as Constants from '../../utils/constants';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { unwrapResult, chartParams, chartRequestKey, parkLoadFailure, clearLoadFailure, loadParked, requestDerived } from '../astro/AstroExtraCommon';
import { Card, Empty, Field, Pane } from '../germany/GermanyKit';
import HoldFrame, { chartPerson } from '../comp/HoldFrame';
import AuxLabShell, { LabWheel } from './AuxLabShell';
import { registerLab } from './labStepPrefetch';
import { LabTable, conjunctionRows, lonCell, orbCell, pointCell, rowLon } from './auxTableCells';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import { definePageSettings } from '../../utils/pageSettingsStore';

// 宫位口径两家 / 标签 / [龙盘] 专属段:页面与 AI 无头复算同一份(utils/derivedAstroLabs)
import { DRACONIC_HOUSE_MODES, DRACONIC_HOUSE_LABELS, draconicNodeTypeLabel as nodeTypeLabel, draconicSnapshotLines } from '../../utils/derivedAstroLabs';
import { keepRequestScope } from '../../utils/requestPriority';
export { DRACONIC_HOUSE_MODES };
export const DRACONIC_PAGE_SETTINGS = definePageSettings('horosa.draconic.settings.v1', {
	houseMode: { label: '宫位口径', def: 'whole', oneOf: DRACONIC_HOUSE_MODES },
});

class AstroDraconicLab extends Component {
	constructor(props){
		super(props);
		this.state = { loading: false, result: null, requestKey: '', houseMode: DRACONIC_PAGE_SETTINGS.load().houseMode };
		this.load = this.load.bind(this);
		this.changeHouseMode = this.changeHouseMode.bind(this);
	}

	componentDidMount(){ this._mounted = true; this._offLab = registerLab('draconic', { path: '/astroextra/draconic', bodyOf: (chart)=>this.requestBody(chart) }); this.load(); }

	componentWillUnmount(){ this._mounted = false; this._offLab(); }

	// 请求键带宫位口径:改口径即重取(宫位由后端按口径排)
	requestKey(){
		const base = chartRequestKey(this.props.value, 'draconic');
		return base ? `${base}|houses=${this.state.houseMode}` : base;
	}

	changeHouseMode(houseMode){
		DRACONIC_PAGE_SETTINGS.save({ houseMode });
		this.setState({ houseMode }, ()=>this.load());
	}

	componentDidUpdate(){
		const key = this.requestKey();
		// 取失败的键先停一会儿:不看停靠会一失败就立刻重取,停不下来
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){ this.load(); }
	}

	ensureLoaded(){
		const key = this.requestKey();
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){ setTimeout(keepRequestScope(this.load), 0); }
	}

	// chart = 主盘回包:真发请求与步进预取用同一个函数出请求体
	requestBody(chart){
		return { ...chartParams(chart), orb: 2, draconicHouses: this.state.houseMode };
	}

	async load(){
		const seq = ++this._loadSeq || (this._loadSeq = 1);   // 只认最后一次:换盘 / 改参连发时先发的晚回不覆盖
		const resultSig = natalSourceKey(this.props.value);   // 本次结果出自哪位命主(读时与当前盘比)
		if(!this.props.value){ return; }
		const key = this.requestKey();
		const houseMode = this.state.houseMode;
		const { fields, value } = this.props;   // 与请求同一刻的盘:取数途中换了盘,这份正文仍记在旧盘名下
		this.setState({ loading: true });
		try{
			const data = await requestDerived(`${Constants.ServerRoot}/astroextra/draconic`, {
				body: JSON.stringify(this.requestBody(this.props.value)),
				timeoutMs: 30000,
			});
			if(!this._mounted || seq !== this._loadSeq) return;
			clearLoadFailure(this);
			const res = unwrapResult(data) || {};
			this.setState({ result: res, resultSig, loading: false, requestKey: key, loadError: '' });
			// 出盘即存:整张龙盘 + [龙盘] 专属段(龙首归零基准/位置/同频)。
			saveDerivedAstroSnapshot('draconic', res.chart, fields, ()=>draconicSnapshotLines(res, houseMode, value), { derivedParams: { draconicHouses: houseMode } });
		}catch(e){
			// 失败不记成已完成;泊车 key 窗口期后自动重试,并给「重试」钮(此前龙盘无任何重试入口)。
			parkLoadFailure(this, key);
			if(!this._mounted || seq !== this._loadSeq) return;
			this.setState({ loading: false, loadError: (e && e.message) || '龙盘计算失败' });
		}
	}

	// 出自当前命主的结果才用:换盘后新结果在途 / 取失败时 state 里是上一位命主的 → 当没有(同一命主只改设置仍旧表留存)
	shownResult(){
		return pickKeyedDerived(this.state.result, this.state.resultSig, natalSourceKey(this.props.value));
	}

	// 这一刻的结果还没到、也没失败
	pending(result){ return !result && (this.state.loading || !this.state.loadError); }

	renderSettings(result){
		return (
			<XQSideSection iconName={sideSectionIcon('chartStyle')} title="龙盘" className="horosa-side-input-section">
				<XQSideNote>北交点挪到白羊 0°，各点跟着减去同样的度数。</XQSideNote>
				<Field label="宫位怎么排">
					<XQSelect size="small" style={{ width: '100%' }} aria-label="宫位怎么排" value={this.state.houseMode} onChange={this.changeHouseMode} dropdownMatchSelectWidth={false}
						options={DRACONIC_HOUSE_MODES.map((v)=>({ value: v, label: DRACONIC_HOUSE_LABELS[v] }))} />
				</Field>
				<HoldFrame ready={!!(result && result.nodeLon != null)} pending={this.pending(result)} who={chartPerson(this.props.value)}>{result && result.nodeLon != null ? <div className="xq-ger-fact"><span>本命北交点</span><small>{nodeTypeLabel(this.props.value)}</small><b>{lonCell(result.nodeLon)}</b></div> : null}</HoldFrame>
			</XQSideSection>
		);
	}

	renderTables(result){
		const conjunctions = conjunctionRows(result.conjunctions);
		return (
			<Pane>
				<Card title="龙盘位置">
					<LabTable rows={result.positions} columns={[
						{ key: 'id', title: '点', render: (v)=>pointCell(v) },
						{ key: 'natalLon', title: '本命', align: 'right', width: 96, ja: 66, render: (v)=>lonCell(v) },
						{ key: 'lon', title: '龙盘', align: 'right', width: 96, ja: 82, render: (_v, row)=>lonCell(rowLon(row), true) },
					]} />
				</Card>
				<Card title="龙盘合相" extra={conjunctions.length}>
					{conjunctions.length ? (
						<LabTable rows={conjunctions} rowKey="key" columns={[
							{ key: 'a', title: '点一', render: (v)=>pointCell(v) },
							{ key: 'b', title: '点二', render: (v)=>pointCell(v) },
							{ key: 'orb', title: '误差', align: 'right', width: 72, render: orbCell },
						]} />
					) : <Empty>没有两点走到一起</Empty>}
				</Card>
			</Pane>
		);
	}

	render(){
		this.ensureLoaded();
		const result = this.shownResult();
		const chartObj = result ? result.chart : null;
		return (
			<AuxLabShell title="龙盘设置" lab={this.props} ready={!!chartObj} pending={this.pending(result)} settings={this.renderSettings(result)} right={result ? this.renderTables(result) : null}>
				{chartObj ? <LabWheel chart={chartObj} wheelArt={this.props.wheelArt} lab={this.props} /> : (
					<XQState subject="龙盘" status={this.state.loading ? 'loading' : (this.state.loadError ? 'error' : 'empty')}
						error={this.state.loadError} onRetry={()=>{ clearLoadFailure(this); this.load(); }} />
				)}
			</AuxLabShell>
		);
	}
}

export default AstroDraconicLab;
