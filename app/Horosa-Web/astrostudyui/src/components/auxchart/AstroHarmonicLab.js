import { Component } from 'react';
import { saveDerivedAstroSnapshot } from '../../utils/derivedAstroSnapshot';
import { XQInputNumber, XQSideSection, XQState } from '../xq-ui';
import * as Constants from '../../utils/constants';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { unwrapResult, chartParams, chartRequestKey, parkLoadFailure, clearLoadFailure, loadParked, requestDerived } from '../astro/AstroExtraCommon';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import { Card, Empty, Field, Pane, Tiles } from '../germany/GermanyKit';
import AuxLabShell, { LabWheel } from './AuxLabShell';
import { registerLab } from './labStepPrefetch';
import { LabTable, conjunctionRows, lonCell, orbCell, pointCell, rowLon } from './auxTableCells';

import { clampHarmonic, harmonicSnapshotLines } from '../../utils/derivedAstroLabs';   // 夹取与 [调波盘] 专属段:页面与 AI 无头复算同一份
import { keepRequestScope } from '../../utils/requestPriority';
export { clampHarmonic };

const QUICK = [4, 5, 7, 8, 9, 11, 12, 13].map((n)=>({ value: n, label: `${n}` }));

class AstroHarmonicLab extends Component{
	constructor(props){
		super(props);
		this.state = {
			harmonic: 9,
			loading: false,
			result: null,
			requestKey: '',
		};
		this.load = this.load.bind(this);
	}

	componentDidMount(){
		this._mounted = true;
		this._offLab = registerLab('harmonic', { path: '/astroextra/harmonic', bodyOf: (chart)=>this.requestBody(chart) });
		this.load();
	}

	componentWillUnmount(){
		this._mounted = false;
		this._offLab();
	}

	componentDidUpdate(prevProps){
		const key = chartRequestKey(this.props.value, `harmonic|${clampHarmonic(this.state.harmonic)}`);
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){
			this.load();
		}
	}

	ensureLoaded(){
		const key = chartRequestKey(this.props.value, `harmonic|${clampHarmonic(this.state.harmonic)}`);
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){
			setTimeout(keepRequestScope(this.load), 0);
		}
	}

	// chart = 主盘回包:真发请求与步进预取用同一个函数出请求体
	requestBody(chart){
		return { ...chartParams(chart), harmonic: clampHarmonic(this.state.harmonic), orb: 2 };
	}

	async load(){
		const seq = ++this._loadSeq || (this._loadSeq = 1);   // 只认最后一次:换盘 / 改参连发时先发的晚回不覆盖
		const resultSig = natalSourceKey(this.props.value);   // 本次结果出自哪位命主(读时与当前盘比)
		if(!this.props.value){
			return;
		}
		const harmonic = clampHarmonic(this.state.harmonic);   // 夹取整数 1-360
		const key = chartRequestKey(this.props.value, `harmonic|${harmonic}`);
		const { fields } = this.props;   // 与请求同一刻的盘:取数途中换了盘,这份正文仍记在旧盘名下
		this.setState({loading: true});
		try{
			const data = await requestDerived(`${Constants.ServerRoot}/astroextra/harmonic`, {
				body: JSON.stringify(this.requestBody(this.props.value)),
				timeoutMs: 30000,
			});
			if(!this._mounted || seq !== this._loadSeq) return;
			clearLoadFailure(this);
			const res = unwrapResult(data) || {};
			this.setState({result: res, resultSig, loading: false, requestKey: key, loadError: ''});
			// 出盘即存:整张调波盘 + [调波盘] 专属段(H数/位置表/同频)。文字要用时才写。
			saveDerivedAstroSnapshot('harmonic', res.chart, fields, ()=>harmonicSnapshotLines(res, harmonic), { derivedParams: { harmonic } });
		}catch(e){
			// 失败不把 key 记成已完成(否则同 key 不再自动重试);泊车该 key,窗口期后自动重试,「重试」钮可立即再取。
			parkLoadFailure(this, key);
			if(!this._mounted || seq !== this._loadSeq) return;
			this.setState({loading: false, loadError: (e && e.message) || '调波盘计算失败'});
		}
	}

	// 出自当前命主的结果才用:换盘后新结果在途 / 取失败时 state 里是上一位命主的 → 当没有(同一命主只改设置仍旧表留存)
	shownResult(){
		return pickKeyedDerived(this.state.result, this.state.resultSig, natalSourceKey(this.props.value));
	}

	setHarmonic(harmonic){
		clearLoadFailure(this);
		this.setState({ harmonic });
	}

	renderSettings(){
		const { harmonic } = this.state;
		return (
			<XQSideSection iconName={sideSectionIcon('chartStyle')} title="调波" className="horosa-side-input-section">
				<Field label="调波数（1–360）">
					<XQInputNumber size="small" min={1} max={360} step={1} precision={0} aria-label="调波数" style={{ width: '100%' }} value={harmonic}
						onChange={(v)=>this.setHarmonic(v === null ? '' : v)} onBlur={(e)=>this.setState({ harmonic: clampHarmonic(e.target.value) })} />
				</Field>
				<Tiles label="直接选调波数" columns={4} value={Number(harmonic)} options={QUICK} onChange={(v)=>this.setHarmonic(v)} />
			</XQSideSection>
		);
	}

	renderTables(result){
		const conjunctions = conjunctionRows(result.conjunctions);
		return (
			<Pane>
				<Card title="调波位置">
					<LabTable rows={result.positions} columns={[
						{ key: 'id', title: '点', render: (v)=>pointCell(v) },
						{ key: 'natalLon', title: '本命', align: 'right', width: 96, ja: 68, render: (v)=>lonCell(v) },
						{ key: 'lon', title: '调波后', align: 'right', width: 96, render: (_v, row)=>lonCell(rowLon(row), true) },
					]} />
				</Card>
				<Card title="调波合相" extra={conjunctions.length}>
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
		// 这个调波数没算成:不能把上一个数的盘留在新的数下面
		const failed = !!this.state.loadError && this.state.requestKey !== this.requestKey();
		const result = failed ? null : this.shownResult();
		const chartObj = result ? result.chart : null;
		const retry = ()=>{ clearLoadFailure(this); this.load(); };
		return (
			<AuxLabShell title="调波盘设置" lab={this.props} ready={!!chartObj} pending={!failed && !result} settings={this.renderSettings()} right={result ? this.renderTables(result) : null}>
				{chartObj ? <LabWheel chart={chartObj} wheelArt={this.props.wheelArt} lab={this.props} /> : (
					<XQState subject="调波盘" status={this.state.loading ? 'loading' : (failed || this.state.loadError ? 'error' : 'empty')} error={this.state.loadError} onRetry={retry} />
				)}
			</AuxLabShell>
		);
	}
}

export default AstroHarmonicLab;
