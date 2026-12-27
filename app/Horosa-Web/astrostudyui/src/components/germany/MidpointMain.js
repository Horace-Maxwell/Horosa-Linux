// 量化盘 · 中点盘:左栏管时间地点 / 盘制 / 中点坐标,中间是本命盘,右栏列中点与落在中点上的相位;点一条盘上就亮。
import { Component } from 'react';
import AstroChart from '../astro/AstroChart';
import Midpoint from './Midpoint';
import AspectToMidpoint from './AspectToMidpoint';
import CoordMidpoint from './CoordMidpoint';
import MidpointOverlay from './MidpointOverlay';
import { midpoint } from '../../utils/uranianDial';
import { XQTabs as Tabs, XQIconButton, XQSegmented, XQSideSection, XQState } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import * as AstroConst from '../../constants/AstroConst';
import { sameDisplayList, shallowPropsEqual } from '../../utils/chartUpdateGuard';
import { chartSCUEnabled } from '../../utils/perfFlags';
import { getStoredUranianDisplay, saveUranianDisplay } from './UranianDialStyle';
import { GermanyShell, TimePlaceSection, SystemSection, Field, Pane } from './GermanyKit';

// 中点坐标:黄经(缺省)/ 赤经 / 赤纬(后端 coordMidpoints)。
export const MP_COORD_OPTIONS = [
	{ value: 'lon', label: '黄经' },
	{ value: 'ra', label: '赤经' },
	{ value: 'decl', label: '赤纬' },
];

const TabPane = Tabs.TabPane;

// 渲染守卫:逐项核 render 用到的 props。
//   value → {midpoints, chartObj}:父 AstroMidpoint 每次都重建外层对象,按两个内部引用比
//   chartDisplay / planetDisplay / lotsDisplay → 盘面与右栏的显示项(数组,内容比)
//   nav → 视图切换条(内容没变是同一个引用);其余标量与引用用 Object.is
function sameMidpointValue(a, b){
	if(a === b){
		return true;
	}
	if(!a || !b){
		return false;
	}
	return a.midpoints === b.midpoints && a.chartObj === b.chartObj;
}
const MIDPOINTMAIN_SCU_KEYS = [
	'value', 'chartDisplay', 'planetDisplay', 'lotsDisplay', 'showAstroMeaning',
	'onChange', 'fields', 'nav', 'loadError',
	// 盘面美术 / 盘式:漏登 = 改档被本层拦截,盘面不跟着换
	'wheelArt', 'chartStyle',
];
const MIDPOINTMAIN_SCU_COMPARATORS = {
	value: sameMidpointValue,
	chartDisplay: sameDisplayList,
	planetDisplay: sameDisplayList,
	lotsDisplay: sameDisplayList,
};

class MidpointMain extends Component{

	constructor(props) {
		super(props);
		this.state = {
			mpCoord: getStoredUranianDisplay().mpCoord,
			tab: 'midpoints',
			active: null,      // 右栏点中的那一条
			mark: null,        // { ids:[星…], lon:中点黄经 }
		};
		this.changeCoord = this.changeCoord.bind(this);
		this.pick = this.pick.bind(this);
		this.lonOf = this.lonOf.bind(this);
	}

	shouldComponentUpdate(nextProps, nextState){
		if(!chartSCUEnabled()){
			return true; // kill-switch
		}
		const own = !nextState || shallowPropsEqual(this.state, nextState, Object.keys(this.state));
		return !own || !shallowPropsEqual(this.props, nextProps, MIDPOINTMAIN_SCU_KEYS, MIDPOINTMAIN_SCU_COMPARATORS);
	}

	componentDidUpdate(prev){
		const before = prev.value && prev.value.chartObj, now = this.props.value && this.props.value.chartObj;
		if(before !== now && this.state.active){ this.setState({ active: null, mark: null }); }   // 换了盘,点亮的那条不再对得上
	}

	// 存进 90° 盘同一份显示偏好:父层 AstroMidpoint 监听该事件,请求参数变了就重取(带 mpCoord)
	changeCoord(val){
		this.setState({ mpCoord: val, active: null, mark: null });
		saveUranianDisplay({ mpCoord: val });
	}

	// 盘上某点的黄经:行星 / 四轴在本命盘里,虚星随中点回包带回
	lonOf(id){
		const value = this.props.value || {};
		const chart = value.chartObj && value.chartObj.chart ? value.chartObj.chart : {};
		const tnp = value.midpoints && Array.isArray(value.midpoints.tnp) ? value.midpoints.tnp : [];
		const hit = [].concat(chart.objects || [], chart.angles || [], chart.lots || [], tnp).find((o)=>o && o.id === id);
		return hit && Number.isFinite(Number(hit.lon)) ? Number(hit.lon) : NaN;
	}

	pick(id, at){
		if(this.state.active === id){ this.setState({ active: null, mark: null }); return; }
		const pair = at.pair || null;
		const lon = pair ? midpoint(this.lonOf(pair[0]), this.lonOf(pair[1])) : NaN;
		this.setState({ active: id, mark: { ids: at.ids, lon } });
	}

	openDrawer(key){
		if(this.props.dispatch){ this.props.dispatch({ type: 'astro/openDrawer', payload: { key } }); }
	}

	renderLeft(chartObj){
		return (
			<>
				<TimePlaceSection chart={chartObj} fields={this.props.fields} onChange={this.props.onChange} />
				<SystemSection fields={this.props.fields} onChange={this.props.onChange} onWarm={this.props.onWarmFields} />
				<XQSideSection iconName={sideSectionIcon('display')} title="中点" storageKey="germany.midpoint" className="horosa-side-input-section">
					<Field label="中点坐标">
						<XQSegmented aria-label="中点坐标" onIntent={(v)=>{ if(this.props.onWarmDisplay){ this.props.onWarmDisplay({ mpCoord: v }); } }} value={this.state.mpCoord || 'lon'} options={MP_COORD_OPTIONS} onChange={(e)=>this.changeCoord(e.target.value)} />
					</Field>
				</XQSideSection>
			</>
		);
	}

	renderRight(){
		const got = this.props.value && this.props.value.midpoints ? this.props.value.midpoints : null;
		const coord = this.state.mpCoord || 'lon';
		// 坐标选了赤经 / 赤纬且后端已按该坐标回数时才换表;在途 / 旧数据时仍显黄经表,不显示错坐标的数
		const table = coord !== 'lon' && got && got.coordMidpoints && got.coordMidpoints.coord === coord ? got.coordMidpoints : null;
		const common = { active: this.state.active, onPick: this.pick, planetDisplay: this.props.planetDisplay, showAstroMeaning: this.props.showAstroMeaning };
		const body = (view)=>{
			if(this.state.tab !== view){ return null; }
			if(!got){ return <XQState status={this.props.loadError ? 'error' : 'loading'} subject="中点" error={this.props.loadError} onRetry={this.props.onRetry} />; }
			if(table){ return <CoordMidpoint {...common} value={table} view={view} />; }
			return view === 'contacts' ? <AspectToMidpoint {...common} value={got.aspects} /> : <Midpoint {...common} value={got.midpoints} />;
		};
		return (
			<Tabs className="horosa-inspector-tabs horosa-content-tabs xq-ger-tabs" size="small" activeKey={this.state.tab} onChange={(tab)=>this.setState({ tab })}>
				<TabPane tab="中点" key="midpoints"><Pane>{body('midpoints')}</Pane></TabPane>
				<TabPane tab="相位" key="contacts"><Pane>{body('contacts')}</Pane></TabPane>
			</Tabs>
		);
	}

	render(){
		const chartObj = this.props.value ? this.props.value.chartObj : null;
		return (
			<GermanyShell {...this.props.nav} left={this.renderLeft(chartObj)} right={this.renderRight()} className="is-wheel">
				{chartObj ? (
					<AstroChart value={chartObj}
						wheelArt={this.props.wheelArt}
						chartStyle={this.props.chartStyle}
						chartDisplay={this.props.chartDisplay}
						planetDisplay={this.props.planetDisplay}
						lotsDisplay={this.props.lotsDisplay}
						showAstroMeaning={this.props.showAstroMeaning}
						height="100%"
					/>
				) : <XQState status="empty" title="还没有本命盘" />}
				<MidpointOverlay mark={this.state.mark} lonOf={this.lonOf} asc={this.lonOf(AstroConst.ASC)} />
				<div className="horosa-chart-floating-tools">
					<XQIconButton size="small" iconName="chartPanel" tooltip="星盘设置" onClick={()=>this.openDrawer('selectchartdisplay')} />
					<XQIconButton size="small" iconName="aspectGeo" tooltip="相位设置" onClick={()=>this.openDrawer('selectasp')} />
				</div>
			</GermanyShell>
		);
	}

}

export default MidpointMain;
