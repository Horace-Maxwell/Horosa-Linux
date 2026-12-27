import { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { XQTabs as Tabs } from '../xq-ui';
import { randomStr } from '../../utils/helper';
import { CALENDAR_SUBTABS, recallSubTab, rememberSubTab } from '../../constants/SubTabRegistry';
import { switchSubTab } from '../../utils/subTabSwitch';
import NongLiMain from './NongLiMain';
import HuangLiMain from './HuangLiMain';
import TongshuMain from './TongshuMain';
import RiziMain from './RiziMain';

const TabPane = Tabs.TabPane;

class CalendarMain extends Component{
	// 渲染守卫:宿主无关 dispatch 不再全树重渲(nextState 引用变照常放行;
	// 开关 horosa.perf.chartSCU,语义详 chartUpdateGuard.wrapperPropsEqual)。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}


	constructor(props) {
		super(props);

		this.state = {
			divId: 'div_' + randomStr(8),
			currentTab: recallSubTab('calendar', CALENDAR_SUBTABS, props.currentSubTab),
			hook:{
				nongli:{
					fun: null
				},
				huangli:{
					fun: null
				},
				tongshu:{
					fun: null
				},
				rizi:{
					fun: null
				},
				xingli:{
					fun: null
				},

			},
		};

		this.changeTab = this.changeTab.bind(this);

		if(this.props.hook){
			this.props.hook.fun = (fields)=>{
				let hook = this.state.hook;
				if(hook[this.state.currentTab].fun){
					hook[this.state.currentTab].fun(fields);
				}
			};
		}

	}

	// 外面改了 currentSubTab(搜索 / AI 助手直达某一页):切过去。不是本页的键(切主导航时换成别页的)不理
	componentDidUpdate(prevProps){
		const sub = this.props.currentSubTab;
		if(sub !== prevProps.currentSubTab && CALENDAR_SUBTABS.indexOf(sub) >= 0 && sub !== this.state.currentTab){ this.changeTab(sub); }
	}

	changeTab(key){
		let hook = this.state.hook;
		// 记住停在哪一页:切走再回来、搜索直达、AI 导出按当前子页分流都读它
		rememberSubTab('calendar', key, CALENDAR_SUBTABS);
		switchSubTab(this, key, ()=>{
			if(hook[key].fun){
				hook[key].fun(this.props.fields);
			}
		});
	}


	render(){
		// 填满整页高度（原按 props.height-20 固定像素，比实际页面矮 ~66px 留大片空白）；
		// 子 main 皆已支持 '100%'（内部转 calc）。配合 CSS 让 tab 内容链 height:100% 逐层撑满。
		const height = '100%';

		return (
			<div id={this.state.divId} className='horosa-calendar-page'>
				<Tabs
					activeKey={this.state.currentTab} tabPosition='right'
					onChange={this.changeTab}
					className="xq-tabs-rail horosa-calendar-tabs"
					style={{ height: '100%' }}
				>
					<TabPane tab="农历" key="nongli">
						<NongLiMain
							height={height}
							fields={this.props.fields}
							days={this.state.days}
							predDays={this.state.predDays}
							dispatch={this.props.dispatch}
							hook={this.state.hook.nongli}
						/>
					</TabPane>

					<TabPane tab="老黄历" key="huangli">
						<HuangLiMain
							height={height}
							fields={this.props.fields}
							dispatch={this.props.dispatch}
							hook={this.state.hook.huangli}
						/>
					</TabPane>

					<TabPane tab="通书择日" key="tongshu">
						<TongshuMain
							height={height}
							fields={this.props.fields}
							dispatch={this.props.dispatch}
							hook={this.state.hook.tongshu}
						/>
					</TabPane>

					<TabPane tab="日子馆" key="rizi">
						<RiziMain
							height={height}
							fields={this.props.fields}
							dispatch={this.props.dispatch}
							hook={this.state.hook.rizi}
						/>
					</TabPane>

				</Tabs>
			</div>
		);
	}
}

export default CalendarMain;
