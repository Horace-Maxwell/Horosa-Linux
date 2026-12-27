// 按钮 / 开关 / 标签点一下的水波:样子不变,颜色写在被点的那个元素自己身上。
// antd 原做法是往页面插一段样式带颜色、2 秒后动画结束再清空那段样式 —— 两次都让整页重算样式,
// 全软件每点一次按钮,约 2 秒后必卡一下(实测 51~89 毫秒),正好落在播放 / 拖动途中就是一顿。
import Wave from 'antd/es/_util/wave';
import { quietPageStylesEnabled } from './perfFlags';

const COLOR_VAR = '--antd-wave-shadow-color';
const EVENTS = ['transitionstart', 'animationstart', 'transitionend', 'animationend'];

const isHidden = (el)=>(process.env.NODE_ENV === 'test' ? false : (!el || el.offsetParent === null || el.hidden));

// 与 antd 同一套判断:白、灰、透明不上色,落回主题里的缺省水波色
export function waveColorOf(color){
	if(!color || color === '#fff' || color === '#ffffff' || color === 'transparent'){ return ''; }
	if(color === 'rgb(255, 255, 255)' || color === 'rgba(255, 255, 255, 1)' || /rgba\((?:\d*, ){3}0\)/.test(color)){ return ''; }
	const m = color.match(/rgba?\((\d*), (\d*), (\d*)(, [\d.]*)?\)/);
	if(m && m[1] && m[2] && m[3] && m[1] === m[2] && m[2] === m[3]){ return ''; }
	return color;
}

function listen(wave, node, on){
	const method = on ? 'addEventListener' : 'removeEventListener';
	EVENTS.forEach((name)=>{ node[method](name, name.endsWith('start') ? wave.onTransitionStart : wave.onTransitionEnd); });
}

export function quietClick(node, waveColor){
	const { insertExtraNode, disabled } = this.props;
	if(disabled || !node || isHidden(node) || node.className.includes('-leave')){ return; }
	const color = waveColorOf(waveColor);
	const extra = document.createElement('div');
	extra.className = `${this.context.getPrefixCls('')}-click-animating-node`;
	this.extraNode = extra;
	if(color){
		node.style.setProperty(COLOR_VAR, color);
		extra.style.borderColor = color;
	}else{
		node.style.removeProperty(COLOR_VAR);
	}
	node.setAttribute(this.getAttributeName(), 'true');
	if(insertExtraNode){ node.appendChild(extra); }
	listen(this, node, true);
}

export function quietReset(node){
	if(!node || node === this.extraNode || !(node instanceof Element)){ return; }
	node.setAttribute(this.getAttributeName(), 'false');
	node.style.removeProperty(COLOR_VAR);
	if(this.props.insertExtraNode && this.extraNode && node.contains(this.extraNode)){ node.removeChild(this.extraNode); }
	listen(this, node, false);
}

let installed = false;
export function installQuietWave(){
	if(installed || !Wave || !Wave.prototype || !Wave.prototype.componentDidMount || !quietPageStylesEnabled()){ return false; }
	installed = true;
	const { componentDidMount } = Wave.prototype;
	Wave.prototype.componentDidMount = function(...args){
		this.onClick = quietClick;   // antd 在点击时才取 this.onClick,换在挂载前就生效
		return componentDidMount.apply(this, args);
	};
	Wave.prototype.resetEffect = quietReset;
	return true;
}
