import { Component } from 'react';
import KinAstroMain from '../kinastro/KinAstroMain';
import { SHUSUAN_SUBTABS, recallSubTab, rememberSubTab } from '../../constants/SubTabRegistry';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import './shusuan.less';

export default class ShuSuanMain extends Component{
	constructor(props){
		super(props);
		// 搜索 / AI 助手跳到某一门:本页第一次挂上就是因为它的,直接落在那一门
		this.state = { technique: recallSubTab('shusuan', SHUSUAN_SUBTABS, props.currentSubTab) };
		this.setTechnique = this.setTechnique.bind(this);
	}

	// 重 wrapper sCU(照 BaZi/ZiWeiMain 既有范式):全 props 机械浅比(函数型视为恒等,
	// 开关 horosa.perf.chartSCU 关=恒重渲旧行为),state 引用变照常重渲(setState 恒换引用)。
	// 收益:激活态下宿主无关 dispatch 不再整树白跑本重组件。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	// 外面改了 currentSubTab:切到那一门。不是本页的键(切主导航时清成 null 等)不理
	componentDidUpdate(prevProps){
		const sub = this.props.currentSubTab;
		if(sub !== prevProps.currentSubTab && SHUSUAN_SUBTABS.indexOf(sub) >= 0 && sub !== this.state.technique){
			rememberSubTab('shusuan', sub, SHUSUAN_SUBTABS);
			this.setState({ technique: sub });
		}
	}

	setTechnique(technique){
		const next = SHUSUAN_SUBTABS.indexOf(technique) >= 0 ? technique : SHUSUAN_SUBTABS[0];
		this.setState({ technique: next });
		rememberSubTab('shusuan', next, SHUSUAN_SUBTABS);
		if(this.props.dispatch){ this.props.dispatch({ type: 'astro/save', payload: { currentSubTab: next } }); }
	}

	render(){
		return (
			<KinAstroMain
				{...this.props}
				technique={this.state.technique}
				onTechniqueChange={this.setTechnique}
			/>
		);
	}
}
