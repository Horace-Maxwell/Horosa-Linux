// 「进阶」设置页左侧分类栏:顶上搜索框,下面每类一行(图标 + 名字 + 状态小字),高亮跟着滚动走。
// 按钮式(不用 antd Anchor —— 桌面构建走 hash 路由,<a href="#id"> 会改 location.hash 跳走;也不用 Affix,
// 页面在 TabPane 内滚动,Affix 按视口量会脱钩)。滚动监听挂在最近的可滚祖先(Main 的 .paneScroll),rAF 节流做 scroll-spy;
// 点击 = 目标分类 scrollIntoView + 广播 horosa:adv-open。搜索时只留有命中的分类并改显命中数。不持久化任何状态。
import React from 'react';
import { Input } from 'antd';
import XQIcon from '../../xq-icons';
import styles from './advanced.less';

export function findScrollParent(el){
	let n = el ? el.parentElement : null;
	while(n && n !== document.body){
		let oy = '';
		try{ oy = window.getComputedStyle(n).overflowY; }catch(e){ oy = ''; }
		if(oy === 'auto' || oy === 'scroll'){ return n; }
		n = n.parentElement;
	}
	return null;
}

export const ADV_OPEN_EVENT = 'horosa:adv-open';

export function jumpToSection(rootEl, id){
	const scope = rootEl || document;
	const target = scope.querySelector(`[id="${id}"]`) || document.getElementById(id);
	if(!target){ return false; }
	try{ window.dispatchEvent(new CustomEvent(ADV_OPEN_EVENT, { detail: { id } })); }catch(e){ /* 旧环境无 CustomEvent 构造器:不广播也能跳 */ }
	if(typeof target.scrollIntoView === 'function'){
		try{ target.scrollIntoView({ block: 'start', behavior: 'smooth' }); }catch(e){ target.scrollIntoView(); }
	}
	return true;
}

function flatten(sections){
	const out = [];
	(sections || []).forEach((s)=>{ out.push(s); (s.children || []).forEach((c)=>out.push(c)); });
	return out;
}

// 搜索框:字先留在本框里,停手一小会儿再过滤整页(行多,逐键过滤会拖住输入);拼音 / 假名还没选字时不过滤
function AdvSearchBox({ query, onQuery, onEnter }){
	const [text, setText] = React.useState(query || '');
	const timer = React.useRef(0);
	const composing = React.useRef(false);
	React.useEffect(()=>{ setText(query || ''); }, [query]);
	React.useEffect(()=>()=>{ clearTimeout(timer.current); }, []);
	const push = (v, now)=>{
		clearTimeout(timer.current);
		if(typeof onQuery !== 'function'){ return; }
		if(now || !v){ onQuery(v); return; }
		timer.current = setTimeout(()=>onQuery(v), 90);
	};
	return (
		<Input size="small" allowClear className={styles.navSearch} prefix={<XQIcon name="search" />} placeholder="搜索设置" aria-label="搜索设置" value={text} data-adv-search="1"
			onChange={(e)=>{ setText(e.target.value); if(!composing.current){ push(e.target.value); } }}
			onCompositionStart={()=>{ composing.current = true; }}
			onCompositionEnd={(e)=>{ composing.current = false; push(e.target.value); }}
			onKeyDown={(e)=>{ if(e.key === 'Escape' && text){ e.stopPropagation(); setText(''); push('', true); } }}
			onPressEnter={()=>{ if(!composing.current && typeof onEnter === 'function'){ onEnter(); } }} />
	);
}

export default function AdvSectionNav({ sections, rootRef, query, onQuery, hits }){
	const list = sections || [];
	const [active, setActive] = React.useState(()=>(list[0] ? list[0].id : ''));
	// 点了分类之后,平滑滚动途中不许 scroll-spy 把高亮改回去(到不了线的末节会被改错);用户自己再滚 / 再点 / 按键才放开
	const lockRef = React.useRef(false);
	const searching = `${query || ''}`.trim().length > 0;
	const hitOf = (s)=>(hits && hits[s.id]) || 0;
	const shown = (s)=>!searching || hitOf(s) > 0 || (s.children || []).some((c)=>hitOf(c) > 0);
	const listRef = React.useRef(list); listRef.current = list;
	const shownRef = React.useRef(shown); shownRef.current = shown;   // 滚动监听只挂一次,清单与命中从这两处取最新的
	React.useEffect(()=>{
		const root = rootRef && rootRef.current;
		const sp = root ? findScrollParent(root) : null;
		if(!root || !sp){ return undefined; }
		let pending = false;
		const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn)=>setTimeout(fn, 16);
		const compute = ()=>{
			pending = false;
			const pr = sp.getBoundingClientRect();
			if(lockRef.current){ return; }
			// 顶边正停在页面顶上的那一类 = 当前分类(短分类不会被它下面那一类抢走);都不在顶上时,
			// 高亮「占据视口上三分之一线」的分类:最后一个顶边越过该线的即当前分类(只看顶边会让下一类占满屏时仍亮着上一类);
			// 滚到底时末节够不到那条线,直接认最后一节。搜索中被收起的分类跳过。
			const line = pr.top + Math.max(24, pr.height * 0.35);
			const atEnd = sp.scrollHeight > sp.clientHeight + 2 && sp.scrollTop + sp.clientHeight >= sp.scrollHeight - 2;
			let cur = '';
			let last = '';
			let atTop = '';
			let lastTop = -Infinity;
			flatten(listRef.current).forEach((s)=>{
				const el = root.querySelector(`[id="${s.id}"]`);
				if(!el || !shownRef.current(s)){ return; }
				last = s.id;
				const r = el.getBoundingClientRect();
				if(!atTop && r.height > 0 && Math.abs(r.top - pr.top) <= 40){ atTop = s.id; }
				if(r.top <= line && (!cur || r.top > lastTop + 4)){ cur = s.id; lastTop = r.top; }
			});
			if(atTop){ cur = atTop; }
			if(atEnd && last){ cur = last; }
			if(cur){ setActive(cur); }
		};
		const onScroll = ()=>{ if(!pending){ pending = true; raf(compute); } };
		const unlock = ()=>{ lockRef.current = false; };
		const UNLOCK_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
		sp.addEventListener('scroll', onScroll, { passive: true });
		UNLOCK_EVENTS.forEach((n)=>sp.addEventListener(n, unlock, { passive: true }));
		compute();
		return ()=>{
			sp.removeEventListener('scroll', onScroll);
			UNLOCK_EVENTS.forEach((n)=>sp.removeEventListener(n, unlock));
		};
	}, [rootRef]);
	// 锁在 click 里上(晚于 pointerdown 的解锁),所以点分类栏本身不会把自己刚上的锁解掉
	const go = (id)=>{ jumpToSection(rootRef && rootRef.current, id); lockRef.current = true; setActive(id); };
	const item = (s, child)=>(shown(s) ? (
		<button key={s.id} type="button" className={[styles.navItem, child ? styles.navSub : '', active === s.id ? styles.navActive : ''].filter(Boolean).join(' ')}
			data-adv-nav={s.id} aria-current={active === s.id ? 'true' : undefined} onClick={()=>go(s.id)}>
			{s.icon ? <XQIcon name={s.icon} /> : null}
			<span className={styles.navText}>
				<span className={styles.navName}>{s.label}</span>
				{searching ? (hitOf(s) > 0 ? <span className={styles.navStatus}>{`${hitOf(s)} 项`}</span> : null) : s.status}
			</span>
		</button>
	) : null);
	return (
		<nav className={styles.rail} data-advanced-nav="1" aria-label="进阶分区">
			<AdvSearchBox query={query} onQuery={onQuery} onEnter={()=>{ const first = flatten(list).find((s)=>hitOf(s) > 0); if(first){ go(first.id); } }} />
			<div className={styles.navList}>
				{list.map((s)=>(<React.Fragment key={s.id}>{item(s, false)}{(s.children || []).map((c)=>item(c, true))}</React.Fragment>))}
			</div>
			{searching && !list.some(shown) ? <div className={styles.navNone}>没有找到</div> : null}
		</nav>
	);
}
