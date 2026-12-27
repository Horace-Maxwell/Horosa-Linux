// optionIntent —— 鼠标停在一个选项上(或按下)就先把它要的结果取好,真点下去时直接命中缓存。
//
//   · 要什么由页面自己的改值函数说了算:在实例的替身上空跑一遍那个函数,只截下它最后要取的那一份,
//     不碰真实例的状态、不落设置、不发正式请求。请求体与真点逐字相同,缓存才对得上。
//   · 停够一小会儿才取(扫过去的不算),后一个顶掉前一个;一律标成后台、不重试、不点亮「更新中」。
//   · 键盘上下选也算停留(下拉里高亮的那一项)。
//   · 开关:horosa.perf.optionIntent(关=点了才取)。
import React from 'react';
import { optionIntentEnabled } from './perfFlags';
import { applyCondToFields } from './chartCondFields';

const DWELL_MS = 45;
let timer = null;

/** 停留够久才跑;disabled / 开关关着时零动作。 */
export function warmOption(run){
	if(timer){ clearTimeout(timer); timer = null; }
	if(!optionIntentEnabled() || typeof run !== 'function'){ return; }
	timer = setTimeout(()=>{
		timer = null;
		// 预取只是提前量:构不出来就等用户点了再取
		try{ const p = run(); if(p && typeof p.catch === 'function'){ p.catch(()=>{}); } }catch(e){ /* 同上 */ }
	}, DWELL_MS);
}

export function cancelWarm(){ if(timer){ clearTimeout(timer); timer = null; } }

/**
 * 在替身上空跑实例的一个方法。over:替身上要换掉的方法(落设置的换成空函数,取数的换成截获)。
 * 替身读得到实例的一切,写只写在自己身上;setState 只改替身那份状态并照常叫回调。
 */
export function dryRun(inst, method, args, over){
	const proto = Object.getPrototypeOf(inst);
	const ghost = Object.create(inst);
	ghost.state = { ...inst.state };
	// 往外发的回调一律空掉(派发、onXxx);要截哪一个由 over.props 给
	const { props: catchers, ...methods } = over || {};
	ghost.props = Object.keys(inst.props || {}).reduce((m, k)=>{ m[k] = (k === 'dispatch' || /^on[A-Z]/.test(k)) ? ()=>{} : inst.props[k]; return m; }, {});
	Object.assign(ghost.props, catchers);
	ghost.setState = (patch, done)=>{
		const next = typeof patch === 'function' ? patch(ghost.state, ghost.props) : patch;
		if(next){ ghost.state = { ...ghost.state, ...next }; }
		if(typeof done === 'function'){ done(); }
	};
	ghost.forceUpdate = (done)=>{ if(typeof done === 'function'){ done(); } };
	// 构造器里绑过 this 的方法是实例自己的属性,会绕回真实例:一律换回原型上的那份
	Object.getOwnPropertyNames(inst).forEach((k)=>{
		if(typeof inst[k] === 'function' && typeof proto[k] === 'function'){ ghost[k] = proto[k]; }
	});
	Object.assign(ghost, methods);
	return proto[method].apply(ghost, args);
}

let variantWarmer = null;
/** 模型层注入(utils 不反向 import models):(change, base) => change 收一份当前 fields 的浅拷贝、还回改过的,按它把当前页要的结果取好;
 * base 不是全局那份(择日 / 分至等宿主自己的覆盖层)就不取:取回来也用不上。 */
export function registerVariantWarmer(fn){ variantWarmer = fn; }

/**
 * 走全局 fields 的页通用:在输入件的替身上空跑它的改值函数,截下交给 onFieldsChange 的那几项,按它取好。
 * over 同 dryRun:函数里会落设置的换成空函数。
 */
export function warmFieldsOption(inst, method, args, over){
	warmOption(()=>{
		let patch = null;
		dryRun(inst, method, args, { ...over, props: { onFieldsChange: (p)=>{ patch = { ...(patch || {}), ...(p || {}) }; } } });
		if(patch && variantWarmer){ delete patch.__confirmed; variantWarmer((f)=>Object.assign(f, patch), inst.props.fields); }
	});
}

/** 对哪一份 fields 说话:合盘各栏的 fields 叠着各人的出生参数,改设置改的却是全局那份,不拿它比对。 */
export const warmBaseOf = (inst)=>(inst.props.relativeContext ? null : inst.props.fields);

/** 走主页 onChange(values) 的页(主盘左栏、3D 盘)用:空跑改值函数,截下 values,按主页那段代码写进 fields 再取。 */
export function warmCondOption(inst, method, args, over){
	warmOption(()=>{
		let values = null;
		dryRun(inst, method, args, { ...over, props: { onChange: (v)=>{ values = v; } } });
		if(values && variantWarmer){ variantWarmer((f)=>applyCondToFields(f, values), warmBaseOf(inst)); }
	});
}

/** 同上,改哪几项已经在手上(函数组件)。base = 本页所见的 fields;own(改好的 fields) = 本页自己还要取的那几份。 */
export function warmCond(values, base, own){
	warmOption(()=>{
		if(variantWarmer){ variantWarmer((f)=>applyCondToFields(f, values), base); }
		if(own && base){ const next = { ...base }; applyCondToFields(next, values); own(next); }
	});
}

const isOption = (el)=>!!(el && el.type && el.type.isSelectOption);
const isGroup = (el)=>!!(el && el.type && el.type.isSelectOptGroup);

function withIntent(el, onIntent){
	if(isGroup(el)){ return React.cloneElement(el, {}, React.Children.map(el.props.children, (c)=>withIntent(c, onIntent))); }
	if(!isOption(el) || el.props.disabled){ return el; }
	return React.cloneElement(el, { onMouseEnter: ()=>onIntent(el.props.value) });
}

/** 给下拉的每一项挂上「停留即叫」(写成 options 的、写成 Option 子节点的都管);灰掉的不挂,别的属性一概不动。 */
export function intentSelectProps(props, onIntent){
	const out = { ...props };
	if(Array.isArray(props.options)){
		const mark = (o)=>(Array.isArray(o && o.options) ? { ...o, options: o.options.map(mark) } : (!o || o.disabled ? o : { ...o, onMouseEnter: ()=>onIntent(o.value) }));
		out.options = props.options.map(mark);
	}
	if(props.children){ out.children = React.Children.map(props.children, (c)=>withIntent(c, onIntent)); }
	return out;
}
