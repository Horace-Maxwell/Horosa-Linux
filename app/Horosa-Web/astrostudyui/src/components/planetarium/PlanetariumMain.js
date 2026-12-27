import { Component } from 'react';
import './planetarium.less';
import { getDvaApp } from 'umi';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { loadedPage, loadPage, warmPlanetarium } from './sky/warm';

const currentFields = ()=>{ const app = getDvaApp && getDvaApp(), s = app && app._store ? app._store.getState() : null; return s && s.astro ? s.astro.fields : null; };
// 本文件在首张盘画完后才被预先载入;载入即开始备好星空
if(process.env.NODE_ENV !== 'test'){ warmPlanetarium(currentFields); }

class PlanetariumMain extends Component{
	constructor(props){
		super(props);
		this.state = {
			LoadedComponent: loadedPage() ? loadedPage().default : null,
			loadError: null,
		};
		this.mounted = false;
	}

	// 重 wrapper sCU(照 BaZi/ZiWeiMain 既有范式):全 props 机械浅比(函数型视为恒等,
	// 开关 horosa.perf.chartSCU 关=恒重渲旧行为),state 引用变照常重渲(setState 恒换引用)。
	// 收益:激活态下宿主无关 dispatch 不再整树白跑本重组件。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	componentDidMount(){
		this.mounted = true;
		if(this.props.active){
			this.ensureLoaded();
		}
	}

	componentDidUpdate(prevProps){
		if(!prevProps.active && this.props.active){
			this.ensureLoaded();
		}
	}

	ensureLoaded(){
		if(this.state.LoadedComponent){
			return;
		}
		loadPage()
			.then((mod)=>{
				if(!this.mounted || !this.props.active){
					return;
				}
				this.setState({
					LoadedComponent: mod.default,
					loadError: null,
				});
			})
			.catch((err)=>{
				if(!this.mounted){
					return;
				}
				console.log(err);
				this.setState({
					loadError: '天文馆没有载入，请离开本页再进来一次',
				});
			});
	}

	componentWillUnmount(){
		this.mounted = false;
	}

	render(){
		if(!this.props.active){
			return null;
		}
		const LoadedComponent = this.state.LoadedComponent;
		if(this.state.loadError){
			return (
				<div className="sky-page is-broken"><div className="sky-stop"><h1>{this.state.loadError}</h1></div></div>
			);
		}
		if(!LoadedComponent){
			return (
				<div className="sky-page" aria-busy="true"><footer className="sky-dock" /></div>
			);
		}
		return <LoadedComponent {...this.props} />;
	}
}

export default PlanetariumMain;
