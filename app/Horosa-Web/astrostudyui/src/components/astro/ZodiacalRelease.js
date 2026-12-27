import { Component, createRef } from 'react';
import { Tree, } from 'antd';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import styles from '../../css/styles.less';
import { zrIsLoosingNode } from '../../utils/zodiacalReleasingLb';
import { zrEndText, zrCurrentPath, zrPlaceFromFortune } from '../../utils/zodiacalReleasingPeriods';
import PeriodTreeRow from './PeriodTreeRow';

const { TreeNode } = Tree;

const LB_TIP = '解结(Loosing of the Bond)：子期走完十二座后跳到对冲座';

// 时长:年 / 月 / 天里取读得顺的那一档(一层长几十年,四层只有几天)
export function zrDurationText(days){
	const n = Number(days);
	if(!(n > 0)){ return ''; }
	if(n >= 360){ return `${(n / 365.2425).toFixed(1)} 年`; }
	if(n >= 45){ return `${(n / 30.436875).toFixed(1)} 个月`; }
	return `${Number(n.toFixed(1))} 天`;
}

class ZodiacalRelease extends Component{
	constructor(props) {
		super(props);
		this.state = { expandedKeys: [] };
		this.boxRef = createRef();
		this.genZRSubLevelDom = this.genZRSubLevelDom.bind(this);
		this.handleSelect = this.handleSelect.bind(this);
	}

	componentDidMount(){
		this.openCurrent();
	}

	componentWillUnmount(){
		if(this._revealTimer){ clearTimeout(this._revealTimer); }
	}

	componentDidUpdate(prev){
		if(prev.value !== this.props.value){ this.openCurrent(prev.value); }
	}

	// 打开页面就看得到「现在走到哪」:把当前所处的一、二层展开,露出第三层(第四层只有几天,全开会把上级挤出视野;没有当前期 = 盘的年份不含今天,就全收着)。
	// 先到的只有第一层、随后补来深层时,用户已经点开的那几段照旧开着;换了起算点 / 命主则从头来。
	openCurrent(prevList){
		const list = this.props.value || [];
		const same = !!(prevList && prevList[0] && list[0] && prevList[0].date === list[0].date && prevList[0].sign === list[0].sign && prevList.length === list.length);
		const path = zrCurrentPath(list, Date.now()).slice(0, 2);
		if(!same){ this._userScrolled = false; }
		const keys = same ? Array.from(new Set(this.state.expandedKeys.concat(path))) : path;
		this.setState({ expandedKeys: keys }, ()=>{ if(!same || path.length){ this.revealCurrent(); } });
	}

	// 当前那一段滚到看得见的地方。展开有动画,行是一层一层长出来的,所以隔一会儿看一次、一共几次;用户已经自己滚动过就不再动它
	revealCurrent(times = 4){
		if(this._revealTimer){ clearTimeout(this._revealTimer); }
		this._revealTimer = setTimeout(()=>{
			const box = this.boxRef.current;
			if(!box || this._userScrolled){ return; }
			const rows = box.querySelectorAll('.horosa-period-row.is-current');
			const row = rows.length ? rows[rows.length - 1] : null;
			let top = 0;
			for(let el = row; el && el !== box; el = el.offsetParent){ top += el.offsetTop; }
			if(row && top + row.offsetHeight > box.scrollTop + box.clientHeight){ box.scrollTop = Math.max(0, top - box.clientHeight / 3); }
			if(times > 1){ this.revealCurrent(times - 1); }
		}, 260);
	}

	genZRSubLevelDom(list, pathKey, parentEnd){
		return list.map((item, idx)=>{
			const nodeKey = `${pathKey}-${idx}`;
			this._keySign[nodeKey] = item.sign;
			const end = zrEndText(list, idx, parentEnd);
			const place = item.level <= 2 ? zrPlaceFromFortune(item.sign, this.props.fortuneSign) : 0;
			const tags = [
				item.level > 1 && zrIsLoosingNode(list, idx) ? { key: 'lb', text: '解结 LB', title: LB_TIP } : null,
				place ? { key: 'fortune', text: `福点第${place}座`, title: '从福点所在星座数起的第 1、4、7、10 座是四正，这类时段通常比其余时段更吃重' } : null,
			];
			const title = (
				<PeriodTreeRow
					level={item.level}
					glyph={<span style={{ fontFamily: AstroConst.AstroFont }}>{AstroText.AstroMsg[item.sign]}&nbsp;</span>}
					name={<span>{AstroText.AstroTxtMsg[item.sign] || item.sign}</span>}
					range={end ? `${item.date} – ${end}` : item.date}
					duration={zrDurationText(item.days)}
					current={this._current.indexOf(nodeKey) >= 0}
					tags={tags}
					title={item.truncated ? '点一下，盘上标出这一座与它的第 4、7、10 座；这一段超出上级期，已截到上级期的结束日' : '点一下，盘上标出这一座与它的第 4、7、10 座'}
				/>
			);
			return (
				<TreeNode key={nodeKey} title={title}>
					{item.sublevel && item.sublevel.length ? this.genZRSubLevelDom(item.sublevel, nodeKey, end) : null}
				</TreeNode>
			);
		});
	}

	handleSelect(keys){
		const sign = (this._keySign && keys && keys.length) ? this._keySign[keys[0]] : null;
		if(!this.props.onSignClick){ return; }
		this.props.onSignClick(sign || null);   // 再点同一段 = 取消高亮
	}

	render(){
		const list = this.props.value || [];
		this._keySign = {};
		this._current = zrCurrentPath(list, Date.now());
		// 与十年大运的树同一个滚动盒(右栏量完整内容高时按树本身算)
		return (
			<div ref={this.boxRef} onWheel={()=>{ this._userScrolled = true; }} className={`${styles.scrollbar} horosa-small-table-scroll horosa-direction-tree-scroll horosa-zodiacal-release-tree-scroll`}
				style={{ position: 'relative', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
				<Tree className="horosa-direction-tree horosa-zodiacal-release-tree" blockNode
					expandedKeys={this.state.expandedKeys}
					onExpand={(expandedKeys)=>this.setState({ expandedKeys })}
					onSelect={this.handleSelect}>
					{this.genZRSubLevelDom(list, 'zr', '')}
				</Tree>
			</div>
		);
	}
}

export default ZodiacalRelease
