// 换时间 / 换盘时新结果还在路上:画面先留着上一帧,结果一到就地换上 —— 不再先换成载入占位、再换回来地闪一下(主盘一直是这样)。
//   ready    children 就是这一刻的结果(只有这种画面才留得住;报错、空白不留)
//   pending  这一刻的结果还没到、也没失败
//   children 该显示的内容(pending 时 = 载入占位)
//   who      这张盘是谁的(见 chartPerson):换了人就不留,免得旁边已是新人、盘还是上一位的
// 只留画面:正文、存档、AI 快照各自照结果的来源键走,与这里无关。
// 留满 HOLD_MS 还没到 → 照实显示载入;第一次没有上一帧、或结果失败 → 立即显示 children。
import { Component } from 'react';
import { holdFrameEnabled } from '../../utils/perfFlags';

export const HOLD_MS = 1200;

/** 盘上写着的那个人;没有名字的盘 = ''。 */
export function chartPerson(chart){
	return `${(chart && chart.params && chart.params.name) || ''}`;
}

export default class HoldFrame extends Component {
	constructor(props){
		super(props);
		this.last = null;      // 最近一次的结果画面
		this.lastWho = '';     // 那张画面是谁的
		this.timer = null;
		this.state = { expired: false };
	}

	componentDidMount(){ this.watch(); }

	componentDidUpdate(){ this.watch(); }

	componentWillUnmount(){ clearTimeout(this.timer); }

	watch(){
		const { ready, pending, children, who } = this.props;
		if(pending && !ready){
			if(!this.timer && !this.state.expired && this.last){
				this.timer = setTimeout(()=>{ this.timer = null; this.setState({ expired: true }); }, HOLD_MS);
			}
			return;
		}
		clearTimeout(this.timer);
		this.timer = null;
		this.last = ready ? children : null;
		this.lastWho = who || '';
		if(this.state.expired){ this.setState({ expired: false }); }
	}

	render(){
		const { ready, pending, children, who } = this.props;
		return (pending && !ready && this.last && this.lastWho === (who || '') && !this.state.expired && holdFrameEnabled() ? this.last : children) || null;
	}
}
