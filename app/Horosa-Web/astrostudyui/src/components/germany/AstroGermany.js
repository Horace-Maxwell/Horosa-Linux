// 量化盘:中点盘 / 90° 盘 / 图形星历 / 六宫框四个视图,同一副三栏骨架(见 GermanyKit),切换条在盘的上面。
import { Component } from 'react';
import AstroMidpoint from './AstroMidpoint';
import UranianDialMain from './UranianDialMain';
import UranianGraphicEphemeris from './UranianGraphicEphemeris';
import UranianHouseFrames from './UranianHouseFrames';
import { getStoredUranianDisplay, URANIAN_DISPLAY_EVENT } from './UranianDialStyle';   // 六宫框开关要即时反映到切换条上

const VIEWS = [
	{ key: 'Midpoint', label: '中点盘' },
	{ key: 'Dial', label: '90 度盘' },
	{ key: 'GraphicEphem', label: '图形星历' },
	{ key: 'HouseFrames', label: '六宫框' },
];

// 看过的视图留着(切回来不重排、不丢手上的状态);藏起来的那几个不跟着重画、也不重取,亮出来时才接上最新的盘
class KeepView extends Component {
	shouldComponentUpdate(next){ return next.active || next.always || next.active !== this.props.active; }
	render(){ return <div className="xq-ger-view" hidden={!this.props.active}>{this.props.children}</div>; }
}

class AstroGermany extends Component{

	constructor(props) {
		super(props);
		this.state = { currentTab: 'Midpoint', visited: { Midpoint: true } };
		this.hooks = { Midpoint: { fun: null }, Dial: { fun: null }, GraphicEphem: { fun: null }, HouseFrames: { fun: null } };
		this.changeTab = this.changeTab.bind(this);
		this.onFieldsChange = this.onFieldsChange.bind(this);
		this.callHooks = this.callHooks.bind(this);
		if(this.props.hook){ this.props.hook.fun = this.callHooks; }
	}

	// 中点盘那一页同时负责给 AI 存这张盘的内容,停在哪个视图都要跟着换盘
	callHooks(){
		['Midpoint', this.state.currentTab].filter((k, i, a)=>a.indexOf(k) === i).forEach((k)=>{
			if(this.hooks[k].fun){ this.hooks[k].fun(); }
		});
	}

	changeTab(key, byKey){
		if(key === this.state.currentTab){ return; }
		this.setState((s)=>({ currentTab: key, visited: { ...s.visited, [key]: true } }), ()=>{
			const hook = this.hooks[key];
			if(hook && hook.fun){ hook.fun(); }
			// 每个视图各画一份切换条:用方向键换过去后,焦点落到新的那份上接着走
			const tab = byKey && this._root && this._root.querySelector('.xq-ger-view:not([hidden]) .xq-ger-nav [aria-selected="true"]');
			if(tab){ tab.focus(); }
		});
	}

	onFieldsChange(values){
		if(this.props.onChange){ this.props.onChange(values); }
	}

	componentDidMount(){
		this.callHooks();
		// 「六宫框」开关住在子组件的显示偏好里,切换条上出不出现这一项由本组件读它决定:订阅写入事件当场重画
		this._onUranianDisplay = ()=>{ if(this._mounted !== false){ this.forceUpdate(); } };
		if(typeof window !== 'undefined'){ window.addEventListener(URANIAN_DISPLAY_EVENT, this._onUranianDisplay); }
	}

	componentWillUnmount(){
		this._mounted = false;
		if(typeof window !== 'undefined' && this._onUranianDisplay){ window.removeEventListener(URANIAN_DISPLAY_EVENT, this._onUranianDisplay); }
	}

	// 切换条的入参:内容没变就给同一个对象,视图的渲染守卫才拦得住无关重画
	navFor(view, showFrames){
		if(!this._nav || this._nav.view !== view || this._nav.showFrames !== showFrames){
			this._nav = { view, showFrames, views: VIEWS.filter((v)=>showFrames || v.key !== 'HouseFrames'), onView: this.changeTab };
		}
		return this._nav;
	}

	render(){
		const showFrames = getStoredUranianDisplay().showHouseFrames !== false;
		// 正看着六宫框时把它关了:回到中点盘,不留白屏
		const view = (!showFrames && this.state.currentTab === 'HouseFrames') ? 'Midpoint' : this.state.currentTab;
		const nav = this.navFor(view, showFrames);
		const { fields, fieldsAry, chart, wheelArt, chartStyle, chartDisplay, planetDisplay, lotsDisplay, showAstroMeaning, dispatch } = this.props;
		const common = { nav, fields, chart, onChange: this.onFieldsChange };
		const wheel = { chartStyle, chartDisplay, planetDisplay, lotsDisplay, showAstroMeaning, dispatch };
		const pages = {
			Midpoint: ()=><AstroMidpoint {...common} {...wheel} wheelArt={wheelArt} hook={this.hooks.Midpoint} />,
			Dial: ()=><UranianDialMain {...common} fieldsAry={fieldsAry} planetDisplay={planetDisplay} hook={this.hooks.Dial} />,
			GraphicEphem: ()=><UranianGraphicEphemeris {...common} hook={this.hooks.GraphicEphem} />,
			HouseFrames: ()=><UranianHouseFrames {...common} {...wheel} wheelArt={wheelArt} hook={this.hooks.HouseFrames} />,
		};
		return (
			<div className="xq-ger-root xq-chart-renderer xq-chart-renderer-germany" data-horosa-i18n="uranian auxchart" ref={(el)=>{ this._root = el; }}>
				{VIEWS.filter((v)=>this.state.visited[v.key] && (showFrames || v.key !== 'HouseFrames')).map((v)=>(
					<KeepView key={v.key} active={view === v.key} always={v.key === 'Midpoint'}>{pages[v.key]()}</KeepView>
				))}
			</div>
		);
	}
}

export default AstroGermany;
