// 统一页签件的「收起的页签先不跟着重渲」。
//
// antd 页签是保活的:开过的页签一直挂着,父层每渲一次(改时间 / 拨选项 / 换页签),看不见的那几页也跟着重渲、
// 跟着发请求,和眼前这页抢主线程与连接。这里给每个页签内容包一层 FrozenTabPane:
//   · 眼前这页照常渲染;收起的页签内容没变就什么都不做,变了就先登记欠账(utils/stalePanes),
//     等眼前这页出完、空闲时逐个补齐;切过去时当场渲染最新内容。
//   · 有人要读快照(AI 挂载 / 导出 / 存案)时先当场补齐再读。
//   · 不卸载、不加 DOM 层:补齐之后与「每次都跟着重渲」的结果一致。
// 认不准当前是哪一页(受控值不在页签里、非受控的那页被撤掉)时整组照旧渲染,绝不让眼前的页签停在旧内容。
import React from 'react';
import { flushSync } from 'react-dom';
import { freezeTabPanesEnabled } from '../../utils/perfFlags';
import { forgetStalePane, markPaneStale, setPaneSyncRunner } from '../../utils/stalePanes';
import { onOwnedIdle } from '../../utils/requestPriority';
import { setLoading } from '../../utils/request';

setPaneSyncRunner(flushSync);

const MAX_DEPTH = 5;

// 页签元素摊平(数组 / 片段里的也算),键保持原样
function flattenPanes(children, out){
	React.Children.forEach(children, (child)=>{
		if(!React.isValidElement(child)){ return; }
		if(child.type === React.Fragment){ flattenPanes(child.props.children, out); return; }
		out.push(child);
	});
	return out;
}

function samePlain(a, b){
	if(a === b){ return true; }
	if(!a || !b || typeof a !== 'object' || typeof b !== 'object'){ return false; }
	if(Object.getPrototypeOf(a) !== Object.prototype || Object.getPrototypeOf(b) !== Object.prototype){ return false; }
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((k)=>Object.prototype.hasOwnProperty.call(b, k) && Object.is(a[k], b[k]));
}

/** 两次给的页签内容渲出来必然一样(元素类型、键、各属性逐个同一):只要有一处说不准就当不一样。 */
export function sameTabContent(a, b, depth = 0){
	if(Object.is(a, b)){ return true; }
	if(depth > MAX_DEPTH){ return false; }
	if(Array.isArray(a) && Array.isArray(b)){
		return a.length === b.length && a.every((x, i)=>sameTabContent(x, b[i], depth + 1));
	}
	if(!React.isValidElement(a) || !React.isValidElement(b)){ return false; }
	if(a.type !== b.type || a.key !== b.key || a.ref !== b.ref){ return false; }
	const ka = Object.keys(a.props);
	if(ka.length !== Object.keys(b.props).length){ return false; }
	return ka.every((k)=>{
		if(!Object.prototype.hasOwnProperty.call(b.props, k)){ return false; }
		if(k === 'children'){ return sameTabContent(a.props.children, b.props.children, depth + 1); }
		if(k === 'style'){ return samePlain(a.props.style, b.props.style); }
		return Object.is(a.props[k], b.props[k]) || (React.isValidElement(a.props[k]) && sameTabContent(a.props[k], b.props[k], depth + 1));
	});
}

export class FrozenTabPane extends React.Component{
	shouldComponentUpdate(next){
		// active 不明(认不准当前页)或就是眼前这页:照常渲
		if(next.active !== false){ return true; }
		if(sameTabContent(this._shown, next.children)){ forgetStalePane(this); return false; }
		markPaneStale(this);
		return false;
	}

	componentDidUpdate(prev){
		forgetStalePane(this);
		// 切到这一页时,替它在后台补的那次还没回来:从此刻起是用户在等,照样显示「更新中…」
		if(prev.active === false && this.props.active !== false && onOwnedIdle(this, ()=>setLoading(false))){
			setLoading(true);
		}
	}

	componentWillUnmount(){
		this._gone = true;
		forgetStalePane(this);
	}

	/** 补上欠的那一次:按父层最后给的内容重渲。 */
	settle(){
		if(!this._gone){ this.forceUpdate(); }
	}

	render(){
		this._shown = this.props.children;
		return this.props.children === undefined ? null : this.props.children;
	}
}

// 当前页签:受控看 activeKey;非受控自己跟着点击记。认不准返回 undefined。
function useActiveKey(tabs, props){
	const controlled = props.activeKey !== undefined;
	const [inner, setInner] = React.useState(()=>(props.defaultActiveKey !== undefined ? String(props.defaultActiveKey) : (tabs.length ? tabs[0] : undefined)));
	const lost = React.useRef(false);
	const { onChange } = props;
	const handle = React.useCallback((key)=>{
		lost.current = false;
		setInner(String(key));
		if(onChange){ onChange(key); }
	}, [onChange]);
	const key = controlled ? String(props.activeKey) : inner;
	const known = key !== undefined && tabs.indexOf(key) >= 0;
	// 非受控的那页一旦被撤掉,底层会自己挪到别的页签又不通知:直到用户下一次点选,都当认不准
	if(!controlled && !known && tabs.length){ lost.current = true; }
	return { active: known && !(lost.current && !controlled) ? key : undefined, onChange: controlled ? onChange : handle };
}

/** 给 XQTabs 的属性:页签内容逐个包上 FrozenTabPane(开关关 / 单处声明 freezePanes={false} = 原样)。 */
export function useFrozenTabs({ freezePanes, ...rest }){
	const on = React.useRef(null);
	if(on.current === null){ on.current = freezeTabPanesEnabled(); }   // 开关在挂载时定下(中途换 = 组件层级变,会整页重挂)
	const useItems = Array.isArray(rest.items);
	const nodes = useItems ? rest.items.filter(Boolean) : flattenPanes(rest.children, []);
	const { active, onChange } = useActiveKey(nodes.map((n)=>String(n.key)), rest);
	if(!on.current || freezePanes === false || rest.destroyInactiveTabPane){ return rest; }
	const wrap = (key, content)=>(
		<FrozenTabPane active={active === undefined ? undefined : active === String(key)}>{content}</FrozenTabPane>
	);
	const out = { ...rest };
	if(onChange){ out.onChange = onChange; }
	if(useItems){
		out.items = nodes.map((it)=>(it.children === undefined || it.children === null ? it : { ...it, children: wrap(it.key, it.children) }));
		return out;
	}
	out.children = nodes.map((n)=>(n.props.children === undefined || n.props.children === null ? n : React.cloneElement(n, undefined, wrap(n.key, n.props.children))));
	return out;
}
