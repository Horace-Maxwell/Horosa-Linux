import React, { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { useEscapeClose, dispatchPassThroughEscape } from '../../utils/useEscapeClose';
import { hasLayoutBox } from '../../utils/focusReturn';
import TechniqueErrorBoundary from '../common/TechniqueErrorBoundary';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeStorage';
import Azimuth from './Azimuth';
import CoordTrans from './CoordTrans';
import Calculator from './Calculator';
import DateCalc from './DateCalc';
import NaYing from './NaYing';
import InverseBazi from './InverseBazi';
import BaziPattern from './BaziPattern';
import GuaXiang from './GuaXiang';
import CuanGong12 from './CuanGong12';
import BaziPithy from './BaziPithy';
import ToolMenu from './ToolMenu';
import { ALL_TOOLS, parseRecent, pushRecent, toolOf } from './toolList';
import { KeptStore, ToolSlot } from './parts';
import './commtools.less';

const RECENT_KEY = 'commtoolstab';
// 译文先查本页这一份,再借:看天的两件借占星页的(太阳 = Sun),其余借诸方页的(天干地支五行卦名)
const SCOPES = { azimuth: 'commtools astrochart', cotrans: 'commtools astrochart', guasym: 'guasym commtools cntradition' };   // 八卦类象:单字卦名(否 / 复 / 临……)先按卦名译
const scopeOf = (key)=>SCOPES[key] || 'commtools cntradition';
const PANELS = { naying: NaYing, calculator: Calculator, datecalc: DateCalc, azimuth: Azimuth, cotrans: CoordTrans, inversebazi: InverseBazi, bazipattern: BaziPattern, guasym: GuaXiang, cuangong12: CuanGong12, pithy: BaziPithy };

// Esc:先收里面正开着的下拉 / 弹窗,都没有就交给抽屉自己(关抽屉)
function EscapeInner({ rootRef }){
	useEscapeClose(()=>{
		const root = rootRef.current;
		const sel = root ? root.querySelector('.ant-select-open input') : null;
		if(sel){ dispatchPassThroughEscape(sel); return; }
		const modal = Array.from(document.querySelectorAll('.ant-modal-wrap')).find((m)=>hasLayoutBox(m));
		if(modal){ dispatchPassThroughEscape(modal.contains(document.activeElement) ? document.activeElement : modal); return; }
		if(root){ dispatchPassThroughEscape(root); }
	}, true, rootRef);
	return null;
}

class CommToolsMain extends Component{
	constructor(props){
		super(props);
		const recent = parseRecent(safeLocalStorageGet(RECENT_KEY));
		this.state = { tool: recent[0] || ALL_TOOLS[0].key, seed: '', recent, slot: null };   // 打开就是上次用的那一件
		this.kept = {};
		this.rootRef = React.createRef();
		this.titleRef = React.createRef();
		this.open = this.open.bind(this);
		this.setSlot = (el)=>{ if(el !== this.state.slot){ this.setState({ slot: el }); } };
	}

	// 渲染守卫:宿主无关 dispatch 不再全树重渲(nextState 引用变照常放行;
	// 开关 horosa.perf.chartSCU,语义详 chartUpdateGuard.wrapperPropsEqual)。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}

	// 键盘在左边菜单里走时焦点留在菜单;写干支直达那一格时才把焦点交给标题
	open(tool, seed){
		const recent = pushRecent(this.state.recent, tool);
		safeLocalStorageSet(RECENT_KEY, recent.join(','));
		this.setState({ tool, seed: seed || '', recent }, ()=>{ if(seed && this.titleRef.current){ this.titleRef.current.focus({ preventScroll: true }); } });
	}

	render(){
		const { tool, seed, slot } = this.state;
		const { fields, dispatch } = this.props;
		const info = toolOf(tool);
		const Panel = PANELS[info.key];
		return (
			<div className="ctl" ref={this.rootRef} data-horosa-i18n="commtools cntradition">
				<EscapeInner rootRef={this.rootRef} />
				<ToolMenu current={info.key} onOpen={this.open} />
				<div className="ctl-stage" data-horosa-i18n={scopeOf(tool)}>
					<KeptStore.Provider value={this.kept}><ToolSlot.Provider value={slot}>
						<header className="ctl-head">
							<div className="ctl-head-text"><h2 ref={this.titleRef} tabIndex={-1} title={info.line}>{info.name}</h2></div>
							<div className="ctl-actions" ref={this.setSlot} />
						</header>
						<div className={`ctl-body is-${info.key}`} key={info.key}>
							{/* 每件各自的错误边界:哪一件出错只显示它自己的回退卡 */}
							<TechniqueErrorBoundary label={info.name}><Panel fields={fields} dispatch={dispatch} seed={seed} /></TechniqueErrorBoundary>
						</div>
					</ToolSlot.Provider></KeptStore.Provider>
				</div>
			</div>
		);
	}
}

export default CommToolsMain;
