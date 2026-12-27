// 黄道制:同一张盘的星体落在各版本不等分黄道、13 / 14 星座、88 星座与银河黄道的哪一段。后端 /astroextra/zodiacsystems。
import { Component } from 'react';

import { XQSelect, XQSideNote, XQSideSection, XQState, XQTabs } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import * as Constants from '../../utils/constants';
import { unwrapResult, chartParams, chartRequestKey, parkLoadFailure, clearLoadFailure, loadParked, LOAD_RETRY_PARK_MS, requestDerived } from '../astro/AstroExtraCommon';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import { datePartOf, minuteKeyOf } from '../../utils/dateStrSafe';
import { saveDerivedAstroSnapshot } from '../../utils/derivedAstroSnapshot';
import { clearModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { ZODIAC_PAGE_SETTINGS, ZODIAC_VERSIONS, zodiacSnapshotLines, zodiacVersionLabel } from '../../utils/transformCharts';
import ZodiacRing from './ZodiacRing';
import { Card, Empty, Field, Pane } from '../germany/GermanyKit';
import HoldFrame, { chartPerson } from '../comp/HoldFrame';
import AuxLabShell, { SquareStage } from './AuxLabShell';
import { registerLab } from './labStepPrefetch';
import { prefetchPost } from '../../utils/ownAxisStepPrefetch';
import { warmOption } from '../../utils/optionIntent';
import { LabTable, degMin, groupRowClass, lonCell, planetName, pointCell, segCell, stackCell } from './auxTableCells';

const VIEWS = [{ value: 'rows', label: '落段' }, { value: 'houses13', label: '十三宫' }, { value: 'around', label: '上次下次' }, { value: 'year', label: '往后一年' }];
const NOTES = [
	'黄经本身不变，只换分段。',
	'十二段不等分的座头固定；十三、十四星座的座头随岁差移动。',
	'星座按星的真实赤经赤纬查官方边界，有黄纬的星可能落在黄道外的星座。',
	'银河黄道以银心为 0°。',
	'十三宫从上升起，依次取十三星座各座的长度作宫宽。',
];

// 「2026-12-23 04:34:16」→「04:34」
const clockOf = (text)=>`${minuteKeyOf(text)}`.split(' ')[1] || '';

const PATH = '/astroextra/zodiacsystems';

class AstroZodiacLab extends Component {
	constructor(props){
		super(props);
		this.state = { ...ZODIAC_PAGE_SETTINGS.load(), loading: false, loadError: '', result: null, resultSig: '', requestKey: '' };
		this.load = this.load.bind(this);
	}

	componentDidMount(){ this._mounted = true; this._offLab = registerLab('zodiacsystems', { path: PATH, bodyOf: (chart)=>this.requestBody(chart) }); this.load(); }

	componentWillUnmount(){ this._mounted = false; this._offLab(); clearTimeout(this._retryTimer); }

	componentDidUpdate(){
		const key = this.requestKey();
		if(key && key !== this.state.requestKey && !this.state.loading && !loadParked(this, key)){ this.load(); }
	}

	requestKey(){
		const base = chartRequestKey(this.props.value, 'zodiacsystems');
		return base ? `${base}|${this.state.version}` : base;
	}

	// chart = 主盘回包:真发请求与步进预取用同一个函数出请求体
	requestBody(chart, version = this.state.version){
		return { ...chartParams(chart), zodiacVersion: version };
	}

	async load(){
		if(!this.props.value){ return; }
		this._loadSeq = (this._loadSeq || 0) + 1;
		const seq = this._loadSeq;
		const key = this.requestKey();
		const resultSig = natalSourceKey(this.props.value);
		const { fields } = this.props;   // 快照 meta 要和这次请求的盘对应,不能等回包时再读
		this.setState({ loading: true });
		try{
			const data = await requestDerived(`${Constants.ServerRoot}${PATH}`, {
				body: JSON.stringify(this.requestBody(this.props.value)),
				timeoutMs: 30000,
				silent: true,
			});
			if(!this._mounted || seq !== this._loadSeq){ return; }
			clearLoadFailure(this);
			const res = unwrapResult(data) || {};
			// 请求键只在成功时写:失败后还要靠「键不同」到点重试
			this.setState({ result: res, resultSig, requestKey: key, loading: false, loadError: '' });
			saveDerivedAstroSnapshot('zodiacsystems', null, fields, ()=>zodiacSnapshotLines(res, planetName, fields));
		}catch(e){
			if(!this._mounted || seq !== this._loadSeq){ return; }
			parkLoadFailure(this, key);
			// 请求键也清掉:快照已清,切回上一个版本要重取才有内容给 AI
			this.setState({ loading: false, requestKey: '', loadError: (e && e.message) || '黄道制计算失败' });
			clearModuleAISnapshot('zodiacsystems');
			clearTimeout(this._retryTimer);
			this._retryTimer = setTimeout(()=>{ if(this._mounted){ this.forceUpdate(); } }, LOAD_RETRY_PARK_MS + 500);
		}
	}

	shownResult(){
		return pickKeyedDerived(this.state.result, this.state.resultSig, natalSourceKey(this.props.value));
	}

	renderSettings(result, pending){
		return (
			<XQSideSection iconName={sideSectionIcon('chartStyle')} title="黄道" className="horosa-side-input-section">
				{NOTES.map((t)=><XQSideNote key={t}>{t}</XQSideNote>)}
				<Field label="怎么分段">
					<XQSelect size="small" style={{ width: '100%' }} aria-label="怎么分段" value={this.state.version} dropdownMatchSelectWidth={false} options={ZODIAC_VERSIONS}
						onIntent={(v)=>warmOption(()=>prefetchPost(PATH, this.requestBody(this.props.value, v)))}
						onChange={(next)=>{ ZODIAC_PAGE_SETTINGS.save({ version: next }); this.setState({ version: next }); }} />
				</Field>
				<HoldFrame ready={!!(result)} pending={pending} who={chartPerson(this.props.value)}>{result ? <div className="xq-ger-fact"><span>银心</span><b>{lonCell(result.galacticCenter)}</b></div> : null}</HoldFrame>
			</XQSideSection>
		);
	}

	renderTable(view, result){
		if(view === 'around'){
			const day = (v, text)=>(v ? <span title={v.date}>{stackCell(<span className="xq-aux-num">{datePartOf(v.date)}</span>, <><span className="xq-aux-num">{clockOf(v.date)}</span> {text}</>)}</span> : '—');
			return (
				<Card title="上次与下次换星座" hint="按星的真实位置与星座官方边界。">
					<LabTable rows={result.around} columns={[
						{ key: 'id', title: '现在', render: (v, row)=>pointCell(v, <>{row.conName}{row.retro ? <span className="xq-aux-arrow" title="逆行">℞</span> : null}</>) },
						{ key: 'last', title: '上次', width: 98, ja: 74, render: (v)=>day(v, v ? <>{v.fromName}<span className="xq-aux-arrow">→</span></> : '') },
						{ key: 'next', title: '下次', width: 98, ja: 74, render: (v)=>day(v, v ? <><span className="xq-aux-arrow">→</span>{v.toName}</> : '') },
					]} />
				</Card>
			);
		}
		if(view === 'year'){
			return (
				<Card title="往后一年换星座" hint="月亮换得太勤，不列。">
					<LabTable rows={(result.year || []).map((row, i)=>({ ...row, key: i }))} rowKey="key" columns={[
						{ key: 'date', title: '时刻', width: 132, render: (v)=><span className="xq-aux-num" title={v}>{minuteKeyOf(v)}</span> },
						{ key: 'id', title: '星', ja: 72, render: (v)=>pointCell(v) },
						{ key: 'toName', title: '换到', render: (v, row)=>stackCell(v, <>{row.fromName}<span className="xq-aux-arrow">→</span></>) },
					]} />
				</Card>
			);
		}
		if(view === 'houses13'){
			const cusps = result.houses13Cusps || [];
			const rows = (result.rows || []).filter((row)=>row.houses13);
			if(!cusps.length){ return <Empty>这张盘取不到上升，排不出十三宫。</Empty>; }
			return (
				<>
					<Card title="十三宫落宫" hint="十三宫固定按十三星座甲本的座长排，不跟着左边的分段变。">
						<LabTable rows={rows} rowClassName={groupRowClass(rows)} columns={[
							{ key: 'house', title: '宫', width: 42, render: (_v, row)=><span className="xq-ger-house">{row.houses13.house}</span> },
							{ key: 'id', title: '点', render: (v)=>pointCell(v) },
							{ key: 'deg', title: '离宫头', align: 'right', width: 72, ja: 64, render: (_v, row)=>degMin(row.houses13.deg) },
							{ key: 'pos', title: '折成 30°', align: 'right', width: 78, render: (_v, row)=>degMin(row.houses13.fraction * 30) },
						]} />
					</Card>
					<Card title="十三个宫头">
						<LabTable rows={cusps.map((lon, i)=>({ house: i + 1, lon, size: (cusps[(i + 1) % cusps.length] - lon + 360) % 360 }))} rowKey="house" columns={[
							{ key: 'house', title: '宫', width: 42, render: (v)=><span className="xq-ger-house">{v}</span> },
							{ key: 'lon', title: '黄经', render: (v)=>lonCell(v) },
							{ key: 'size', title: '宽', align: 'right', width: 78, render: (v)=>degMin(v) },
						]} />
					</Card>
				</>
			);
		}
		const seg = (row)=>row.versions && row.versions[result.version];
		const rows = result.rows || [];
		return (
			<>
				<Card title="各点落段" note={zodiacVersionLabel(result.version)}>
					<LabTable rows={rows} rowClassName={groupRowClass(rows)} columns={[
						{ key: 'id', title: '点', render: (v)=>pointCell(v) },
						{ key: 'lon', title: '黄经', align: 'right', width: 88, ja: 66, en: 86, render: (v)=>lonCell(v) },
						{ key: 'seg', title: '落在', align: 'right', ja: 98, en: 122, render: (_v, row)=>(seg(row) ? stackCell(segCell(seg(row).sign, seg(row).deg), <span title="把这一段拉成 30° 宽来看走到哪里">{`30° → ${degMin(seg(row).equalDeg)}`}</span>, true) : '—') },
					]} />
				</Card>
				<Card title="真实星座与银河黄道" hint="带 * 的星座不在黄道上。银河黄道以银心为 0°。">
					<LabTable rows={rows} rowClassName={groupRowClass(rows)} columns={[
						{ key: 'id', title: '点', render: (v)=>pointCell(v) },
						{ key: 'conName', title: <span title="按真实赤经赤纬查官方边界；名字用天文学的译名，例如人马，不是黄道十二宫的射手">88 星座</span>, ja: 80, render: (v, row)=>(row.onZodiac ? v : `${v} *`) },
						{ key: 'galactic', title: '银河黄道', width: 104, ja: 62, render: (v)=>(v ? stackCell(v.sign, degMin(v.deg)) : '—') },
					]} />
				</Card>
			</>
		);
	}

	renderTables(result){
		const { view } = this.state;
		return (
			<XQTabs className="horosa-inspector-tabs horosa-content-tabs xq-ger-tabs" size="small" activeKey={view} onChange={(v)=>{ ZODIAC_PAGE_SETTINGS.save({ view: v }); this.setState({ view: v }); }}>
				{VIEWS.map((o)=><XQTabs.TabPane tab={o.label} key={o.value}><Pane>{o.value === view ? this.renderTable(view, result) : null}</Pane></XQTabs.TabPane>)}
			</XQTabs>
		);
	}

	renderRing(result, size){
		const asc = (result.rows || []).find((row)=>row.id === 'Asc');
		return <ZodiacRing wheel={result.wheel} rows={result.rows} asc={asc ? asc.lon : 0} size={size} versionLabel={zodiacVersionLabel(result.version)} galacticCenter={result.galacticCenter} />;
	}

	render(){
		const shown = this.shownResult();
		const failed = !!this.state.loadError && this.state.requestKey !== this.requestKey();
		const ready = !failed && shown && shown.wheel;
		const retry = ()=>{ clearLoadFailure(this); this.load(); };
		return (
			<AuxLabShell title="黄道制设置" lab={this.props} ready={!!ready} pending={!failed && !shown} settings={this.renderSettings(ready ? shown : null, !failed && !shown)} right={ready ? this.renderTables(shown) : null}>
				{ready ? <SquareStage render={(size)=>this.renderRing(shown, size)} /> : (
					<XQState subject="黄道制" status={failed ? 'error' : (this.state.loading ? 'loading' : 'empty')} error={this.state.loadError} onRetry={retry} />
				)}
			</AuxLabShell>
		);
	}
}

export default AstroZodiacLab;
