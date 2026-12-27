// 主盘右栏里元素多的页签(行星 / 古典):首张盘画完、手上也没有动作的时候先在后台建好,头一次点开就不用当场建几千个元素。
// - 没点开过的页签只建这一次:之后换时间、换设置都不跟着重画,点开那一刻按当时的盘补成最新(没变过就直接露出);
// - 点开过以后与别的页签一样,跟着页面走。
import { Component } from 'react';
import { afterFirstChart } from '../../utils/afterFirstChart';
import { whenIdle } from '../acg/globe/idle';
import { railPremountEnabled } from '../../utils/perfFlags';

const QUIET_MS = 700;   // 手离开鼠标 / 键盘多久才算闲
const INPUTS = ['pointerdown', 'pointermove', 'wheel', 'keydown'];

// keys:按先后要先建好的页签。返回 { on, isOpen, open, sub, start, stop }
export function createRailPremount(keys){
	const opened = new Set(), panes = {};
	let left = keys.slice(), started = false, over = false, timer = 0, last = 0;
	const touched = ()=>{ last = Date.now(); };
	const off = ()=>{ INPUTS.forEach((n)=>window.removeEventListener(n, touched, true)); };
	const finish = ()=>{ over = true; clearTimeout(timer); off(); };
	const step = ()=>{
		if(over){ return; }
		left = left.filter((k)=>!opened.has(k));
		if(!left.length){ finish(); return; }
		const wait = QUIET_MS - (Date.now() - last);
		if(wait > 0 || document.visibilityState === 'hidden'){ timer = setTimeout(step, Math.max(wait, 200)); return; }
		const pane = panes[left[0]];
		if(pane && pane.warm()){ left.shift(); }
		timer = setTimeout(()=>whenIdle(step), 120);   // 一次只建一页,隔开再建下一页
	};
	return {
		on: railPremountEnabled(),
		isOpen: (k)=>opened.has(k),
		open(k){ if(!opened.has(k)){ opened.add(k); if(panes[k]){ panes[k].open(); } } },
		sub(k, pane){ panes[k] = pane; return ()=>{ if(panes[k] === pane){ delete panes[k]; } }; },
		start(){
			if(started || over || typeof window === 'undefined'){ return; }
			started = true;
			INPUTS.forEach((n)=>window.addEventListener(n, touched, { capture: true, passive: true }));
			afterFirstChart().then(()=>whenIdle(step));
		},
		stop: finish,
	};
}

// 一页的内容:children 是函数;ready = 有盘可画。没建好也没点开过 → 不画。
export class RailPane extends Component {
	constructor(props){
		super(props);
		this.state = { warmed: false, open: props.gate.isOpen(props.id) };
		this.off = props.gate.sub(props.id, this);
	}

	componentWillUnmount(){ this.off(); }

	// 先建好的那份:页面后来没再画过(盘、设置都没动)→ 点开时原样露出,不重画一遍
	shouldComponentUpdate(next, state){
		if(next !== this.props){ this.stale = true; }
		if(state.open){ return this.state.open || !this.state.warmed || !!this.stale; }
		return state.warmed !== this.state.warmed;
	}

	warm(){ if(!this.props.ready){ return false; } this.stale = false; this.setState({ warmed: true }); return true; }

	open(){ this.setState({ open: true }); }

	render(){ return this.state.open || this.state.warmed ? this.props.children() : null; }
}
