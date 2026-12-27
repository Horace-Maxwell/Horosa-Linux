// 指针读数的小仓:指针指在哪、碰到哪些星。拖指针时每帧都变,只有写着读数的那几处(<Readout>)跟着重画,页面其余部分不动。
import { Component } from 'react';
import { unstable_batchedUpdates } from 'react-dom';

export function createReadout(){
	const listeners = new Set();
	const store = {
		value: { hits: [], cursorLon: 0 },
		set(hits, cursorLon, quiet){
			store.value = { hits, cursorLon };
			if (!quiet) unstable_batchedUpdates(() => listeners.forEach((fn) => fn()));
		},
		subscribe(fn){ listeners.add(fn); return () => { listeners.delete(fn); }; },
	};
	return store;
}

// 用法:<Readout from={仓} pick={(值) => 只要的那一点}>{(那一点) => 画什么}</Readout>;那一点没变就不重画
export class Readout extends Component {
	constructor(props){
		super(props);
		this.told = () => { if (this.pickNow() !== this.shown) this.forceUpdate(); };
	}
	componentDidMount(){ this.off = this.props.from.subscribe(this.told); this.told(); }
	componentWillUnmount(){ this.off(); }
	pickNow(){ const { from, pick } = this.props; return pick ? pick(from.value) : from.value; }
	render(){ this.shown = this.pickNow(); return this.props.children(this.shown); }
}
