import * as d3 from 'd3';
import { buildChartDrawSig, reuseSameValue, sameChartDrawSig, chartDrawnAtNonZeroSize, watchChartSvgResize, watchChartAppearance } from '../../utils/chartDrawGuard';
import { subscribeUiScript } from '../../utils/uiEnglish';
import { chartDrawGuardEnabled, doubleChartStableEnabled } from '../../utils/perfFlags';
import { Component } from 'react';
import {randomStr} from '../../utils/helper';
import * as AstroConst from '../../constants/AstroConst';
import { readGlobalSetupField } from '../../utils/globalSetupStore';
import AstroChartCircle from './AstroChartCircle';

class AstroDoubleChart extends Component{

	constructor(props) {
		super(props);
		let svgid = this.props.id ? 'svg' + this.props.id : 'svg' + randomStr(8);

		this.state = {
			chartid: svgid,
			rStep: 30,
			ox: 0,
			oy: 0,
			radius: 0,
			tooltipId: 'div' + randomStr(8),
			tips: null,
		};

		this.chartCircle = null;

		this.drawChart = this.drawChart.bind(this);
		this.handleResize = this.handleResize.bind(this);
		this.onTipClick = this.onTipClick.bind(this);
		this.getShowAstroMeaning = this.getShowAstroMeaning.bind(this);

	}

	onTipClick(tipobj){
		this.setState({
			tips: tipobj,
		});
	}

	handleResize(){
		let svgdom = document.getElementById(this.state.chartid);
		if(svgdom === undefined || svgdom === null){
			return;
		}

		let w = svgdom.clientWidth;
		let h = svgdom.clientHeight;
		// 早退只挡 0/极小值:560 级阈值在缩放档(布局宽=物理/z)下会把 resize 重绘路径整个挡死。
		if(w < 200 || h < 200){
			return;
		}

		let orgx = w / 2;
		let orgy = h / 2;
		let delta = 30;
		let chartR = Math.min(w, h) / 2 - delta;
		this.setState({
			ox: orgx,
			oy: orgy,
			radius: chartR,
		});
	}

	getShowAstroMeaning(){
		if(this.props.showAstroMeaning !== undefined && this.props.showAstroMeaning !== null){
			return this.props.showAstroMeaning === 1 || this.props.showAstroMeaning === true;
		}
		try{
			const v = readGlobalSetupField('showAstroMeaning');   // 全局设置单源的内存镜像
			return v === 1 || v === true;
		}catch(e){
			return false;
		}
	}

	// 画盘时读、却不在 props 引用里的输入:相位显示档(存在本机设置里)、星体释义档的全局回落值、
	// 盘角信息字读的本命参数与外圈时刻地点(合盘页会就地改本命名字)。按内容进签名,它们一变就重画。
	hiddenDrawInputs(chartobj){
		let aspKey = '';
		try{ aspKey = window.localStorage.getItem(AstroConst.AspKey) || ''; }catch(e){ /* 读不到按缺省档 */ }
		const dir = chartobj.dirChart;
		try{
			return JSON.stringify([aspKey, this.getShowAstroMeaning(), chartobj.natualChart.params, dir.params, dir.date, dir.pos]);
		}catch(e){
			return {};   // 写不成字 = 每次都算不同,照旧重画
		}
	}

	drawChart(){
		let chartobj = this.props.value;
		if(chartobj === undefined || chartobj === null || 
			chartobj.natualChart === undefined || chartobj.natualChart === null ||
			chartobj.dirChart === undefined || chartobj.dirChart === null ||
			chartobj.natualChart.err || chartobj.dirChart.err){
			return;
		}
		// 重绘签名守卫(与 ZiWeiChart 同款):cDU 无条件 drawChart,父层无关 setState 也会
		// 穿透到这里整树 d3 重建。签名=draw 实际消费的全部 props 引用+主题+尺寸;全等→跳过。
		if(chartDrawGuardEnabled()){
			const stable = doubleChartStableEnabled();
			if(stable){
				this._stableValue = reuseSameValue(this._stableValue, chartobj, ['dirChart']);
				this._stableTerm = reuseSameValue(this._stableTerm, this.props.termHighlight);
			}
			const sig = buildChartDrawSig(this.state.chartid, {
				value: stable ? this._stableValue : this.props.value,
				chartDisplay: this.props.chartDisplay,
				planetDisplay: this.props.planetDisplay,
				lotsDisplay: this.props.lotsDisplay,
				showAstroMeaning: this.props.showAstroMeaning,
				termHighlight: stable ? this._stableTerm : this.props.termHighlight,
				width: this.props.width,
				height: this.props.height,
				hidden: stable ? this.hiddenDrawInputs(chartobj) : '',
			});
			if(sameChartDrawSig(this._lastDrawSig, sig)){
				return;
			}
			this._pendingDrawSig = sig;
		}
		
		// 【漏传≠全空盘】planetDisplay/lotsDisplay 是显示白名单(desposeStars 按 has() 过滤)。
		// 调用方漏传(undefined/null)时回落默认集(与 models/app 初值同源),与下方 chartDisplay
		// 的 CHART_DEFAULTOPTS 回落同款语义;空数组([])是「有意全隐藏」,不回落。
		// 历史事故(2026-07-12 实案):推运 TabPane 漏传 planetDisplay → 双盘有框架无星体。
		let planetSrc = this.props.planetDisplay;
		if(planetSrc === undefined || planetSrc === null){
			planetSrc = AstroConst.DEFAULT_OBJECTS;
		}
		let lotsSrc = this.props.lotsDisplay;
		if(lotsSrc === undefined || lotsSrc === null){
			lotsSrc = AstroConst.DEFAULT_LOTS;
		}
		let planetDisp = new Set();
		for(let i=0; i<planetSrc.length; i++){
			planetDisp.add(planetSrc[i]);
		}
		for(let i=0; i<lotsSrc.length; i++){
			planetDisp.add(lotsSrc[i]);
		}
		let chartDisplay = this.props.chartDisplay;
		if(chartDisplay === undefined || chartDisplay === null){
			chartDisplay = AstroConst.CHART_DEFAULTOPTS;
		}
		if(this.chartCircle){
			this.chartCircle.setShowAstroMeaning(this.getShowAstroMeaning());
			this.chartCircle.drawDoubleChart(
				this.state.chartid,
				chartobj,
				this.state.rStep,
				chartDisplay,
				planetDisp,
				this.props.termHighlight
			);
			// 仅「非零尺寸成功绘制」后记录签名:隐藏期(0×0)不记 → 变可见时尺寸变 → 必重画。
			if(this._pendingDrawSig && chartDrawnAtNonZeroSize(this.state.chartid)){
				this._lastDrawSig = this._pendingDrawSig;
				this._pendingDrawSig = null;
			}
		}
	}

	componentDidMount(){
		window.addEventListener('resize', this.handleResize);
		d3.select('body').append('div').attr('id', this.state.tooltipId);
		let option = {
			divTooltip: d3.select('#' + this.state.tooltipId),
			onTipClick: this.onTipClick,
		};
		this.chartCircle = new AstroChartCircle(option);
		this.chartCircle.setShowAstroMeaning(this.getShowAstroMeaning());
		this.drawChart();
		// 隐藏容器(tab 未选中,svg 0×0)期间数据更新时 drawDoubleChart 尺寸早退留旧画面,
		// 切回 tab 又无 React 更新可触发重画 → 表新盘旧;尺寸变化(含 0→非0)时补一次 drawChart。
		this._detachSvgResize = watchChartSvgResize(this.state.chartid, this.drawChart);
		// 主题重画(单源订阅):componentDidUpdate 会 drawChart(签名含主题指纹,必真重画)
		// 切显示语言:先清重画签名(签名里没有语言档,不清就被守卫跳过),同宿占 / 七政 / 卦占盘
		this._detachScript = subscribeUiScript(()=>{ this._lastDrawSig = null; this.drawChart(); });
		this._detachAppearance = watchChartAppearance(()=>{ this._lastDrawSig = null; this.forceUpdate(); });   // 签名字段是 _lastDrawSig(此前清错了名字,只靠签名里的主题指纹兜着)
	}

	componentDidUpdate(){
		this.drawChart();
	}

	componentWillUnmount() {
		window.removeEventListener('resize', this.handleResize);
		if(this._detachSvgResize){ this._detachSvgResize(); this._detachSvgResize = null; }
		if(this._detachAppearance){ this._detachAppearance(); this._detachAppearance = null; }
		if(this._detachScript){ this._detachScript(); this._detachScript = null; }
		d3.select('#' + this.state.tooltipId).remove();
	}


	render(){
		let chartstyle = {
			width: this.props.width ? this.props.width : '100%',
			height: this.props.height ? this.props.height : '100%',
			backgroundColor: AstroConst.AstroColor.ChartBackgroud,
		};

		if(this.props.style){
			chartstyle = {
				...this.props.style,
				...chartstyle,
			};
		}

		return (
			<svg role="group" aria-label="双重星盘" id={this.state.chartid} style={chartstyle}>
			</svg>
		)
	}
}

export default AstroDoubleChart;
