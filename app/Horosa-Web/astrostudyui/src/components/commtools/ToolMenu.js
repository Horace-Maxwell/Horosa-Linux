// 小工具左边常驻的菜单:一格搜索 + 三组十件,点哪件右边就换哪件,菜单一直在。直接写一个干支或纳音名,回车就到那一格。
import { useEffect, useRef, useState } from 'react';
import { matchesUserQuery, scriptTextEquals } from '../../utils/scriptMode';
import { NaYin } from '../../constants/ZWConst';
import { TOOL_GROUPS } from './toolList';

// 搜的就是一个干支 / 一种纳音 → 直接到纳音表那一格
export function nayinSeedOf(q){
	const s = `${q || ''}`.trim();
	return s ? Object.keys(NaYin).find((gz)=>scriptTextEquals(gz, s) || scriptTextEquals(NaYin[gz], s)) || '' : '';
}

export default function ToolMenu({ current, onOpen }){
	const [q, setQ] = useState('');
	const box = useRef(null);
	const root = useRef(null);
	useEffect(()=>{ if(box.current){ box.current.focus({ preventScroll: true }); } }, []);
	const query = q.trim();
	const seed = nayinSeedOf(query);
	const groups = TOOL_GROUPS.map((g)=>({ ...g, tools: query ? g.tools.filter((t)=>(seed && t.key === 'naying') || matchesUserQuery(`${t.name} ${t.line} ${t.words}`, query)) : g.tools })).filter((g)=>g.tools.length);
	const first = seed ? 'naying' : (groups[0] && groups[0].tools[0].key);
	const go = (key)=>onOpen(key, key === 'naying' ? seed : '');
	const step = (e)=>{
		const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
		if(!d){ return; }
		const rows = Array.from(root.current.querySelectorAll('.ctl-item'));
		const i = rows.indexOf(document.activeElement) + d;
		if(i < 0){ box.current.focus(); }else if(rows[i]){ rows[i].focus(); }
		e.preventDefault();
	};
	return (
		<nav className="ctl-menu" ref={root} onKeyDown={step} aria-label="小工具">
			<input ref={box} type="text" className="ctl-menu-q" value={q} placeholder="找工具、干支、纳音" aria-label="找一件工具，或直接写干支、纳音名"
				onChange={(e)=>setQ(e.target.value)} onKeyDown={(e)=>{ if(e.key === 'Enter' && query && first){ go(first); } }} />
			{groups.map((g)=>(
				<section key={g.name} className="ctl-group" aria-label={g.name}>
					<h3>{g.name}</h3>
					{g.tools.map((t)=>(
						<button key={t.key} type="button" className="ctl-item" data-tool={t.key} title={t.line} aria-current={t.key === current ? 'page' : undefined} onClick={()=>go(t.key)}>{t.name}</button>
					))}
				</section>
			))}
			{groups.length ? null : <p className="ctl-menu-none">没有这样一件工具。<button type="button" className="ctl-link" onClick={()=>{ setQ(''); box.current.focus(); }}>看全部</button></p>}
		</nav>
	);
}
