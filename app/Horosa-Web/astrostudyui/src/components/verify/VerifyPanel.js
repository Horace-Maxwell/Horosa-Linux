import React from 'react';
import { XQInput, XQSegmented } from '../xq-ui';
import XQIcon from '../xq-icons';
import { userNameClass } from '../../utils/uiEnglish';
import { TECH_LABEL, I18N_SCOPE, optionOfSpec, specKey, housesOf, toggleHouse, searchOptions, itemsOfTree } from './verifyOptions';
import { readGroup, writeGroup, partText, partEmpty, withClue, emptySpec } from './verifyGroup';
import { sortRows } from './verifyExplore';
import { libraryOf } from './verifyShares';
import { PredicateForm } from './VerifyForms';
import { claimStatements } from '../../utils/verify/claimDraft';

// 条件 / 结果各一张选项表,直接铺在页上(不弹层):上面是已选的几条(改 / 加 / 不是 / 删),中间一行搜索,
//   下面左边分类、右边选项 —— 每一项后面写着库里有多少人、占多少、这批人里约几人;另一边选好以后,最上面多出「差别最大」。
const SEEN_TOP = 10;   // 「差别最大」一屏看得见的行数
const FEW = 20;   // 这批人里不到这么多人的,差多少都多半看不出(与结果页「人数太少」同一条线)
const nf = (x)=>`${x}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const share = (x)=>{ const v = x * 100; return v >= 9.95 ? `${v.toFixed(0)}%` : (v >= 0.095 ? `${v.toFixed(1)}%` : (v > 0 ? '<0.1%' : '0%')); };
const pct1 = (x)=>`${(x * 100).toFixed(1)}%`;
const signed = (x)=>`${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(1)}`;
const pq = (x)=>(x >= 0.9995 ? '1' : (x >= 0.001 ? x.toFixed(3) : (x >= 0.00001 ? x.toFixed(5) : x.toExponential(0))));

// 已选的几条:一条一行;金底的那一行是正在选的(点表里的一项就换掉它)
function Picked({ role, group, cur, techOptions, setCur, onNeg, onDrop, onOpenJson, misfits }){
	const rows = group.parts.length ? group.parts : [null];
	const word = role === 'cond' ? '选一个条件' : '选一个结果';
	const row = (p, i)=>{
		const empty = partEmpty(p, techOptions); const bad = !empty && misfits.indexOf(p.name || group.name) >= 0;
		const text = empty ? word : (bad ? '这个样本里没有，重选一个' : partText(p, techOptions));
		return (
			<li key={i} className={`verify-picked-row${i === cur ? ' is-on' : ''}${empty || bad ? ' is-empty' : ''}`}>
				<button type="button" className="verify-picked-t" aria-pressed={i === cur} onClick={()=>(p && p.deep ? onOpenJson && onOpenJson() : setCur(i))}>{p && p.neg ? <i>不是</i> : null}<span>{text}</span></button>
				{empty ? null : <button type="button" className="verify-mini" aria-pressed={!!p.neg} onClick={()=>onNeg(i)}>不是</button>}
				{!empty || rows.length > 1 ? <button type="button" className="verify-mini is-icon" aria-label={`去掉第 ${i + 1} 条`} title="去掉这一条" onClick={()=>onDrop(i)}><XQIcon name="close" /></button> : null}
			</li>
		);
	};
	return <ul className="verify-picked">{rows.map(row)}{cur >= rows.length ? row(null, rows.length) : null}</ul>;
}

function OptionRow({ o, on, onPick, lib, here, total, same, tag, mine }){
	const n = here ? here.k : null;
	const est = here && here.n === total ? n : (here && here.n ? Math.round((here.k / here.n) * total) : (lib ? Math.round(lib.share * total) : null));
	const approx = !here || here.n !== total || !same;   // 数的不是这一批(或没数全)= 折算的
	const few = est !== null && est < FEW;
	return (
		<button type="button" data-horosa-i18n={I18N_SCOPE[o.tech]} className={`verify-pick-opt${few ? ' is-few' : ''}`} aria-pressed={!!on} onClick={()=>onPick(o)}>
			<span className={`verify-opt-l${o.userText ? ` ${userNameClass(o.label) || ''}` : ''}`}>{tag ? <em>{tag}</em> : null}{o.parts && !tag ? o.parts.map((x, i)=><React.Fragment key={x}>{i ? ' · ' : ''}<span>{x}</span></React.Fragment>) : <span>{tag ? o.text : o.label}</span>}</span>
			{mine ? null : <span className="verify-opt-n is-lib">{lib ? `${lib.approx ? '≈ ' : ''}${nf(lib.approx ? Math.round(lib.n / 100) * 100 : lib.n)}` : '—'}</span>}
			<span className="verify-opt-n">{lib && !mine ? share(lib.share) : (here && here.n ? share(here.k / here.n) : '—')}</span>
			<span className="verify-opt-n is-here">{est === null ? '—' : `${approx ? '≈ ' : ''}${nf(est)}`}</span>
		</button>
	);
}

// 「差别最大」:逐项比过的,按差别或校正后的 p 排
function RankView({ role, rank, explore, onPick, otherReady, on, onStart, isOn, onSeen }){
	const [by, setBy] = React.useState('diff');
	const hold = React.useRef(null);   // 鼠标停在表上时不换次序(边算边排,行会从手底下跑掉)
	const [hover, setHover] = React.useState(false);
	const sorted = React.useMemo(()=>(rank ? sortRows(rank.rows, by).slice(0, 80) : []), [rank, by]);
	if(!hover || !hold.current || hold.current.by !== by || (!hold.current.rows.length && sorted.length)){ hold.current = { by, rows: sorted }; }
	const rows = hold.current.rows;
	React.useEffect(()=>{ onSeen(rows); }, [rows, onSeen]);
	const { state } = explore;
	if(!otherReady){ return <p className="verify-opts-empty">{role === 'cond' ? '先选好结果，这里列出差别最大的条件。' : '先选好条件，这里列出差别最大的结果。'}</p>; }
	const where = explore.mine ? `我的命盘 ${explore.n} 张` : (explore.span && explore.n ? `名人库第 ${explore.span.from}–${explore.span.to} 人` : '');
	const busy = state.busy ? (TECH_LABEL[state.busy] ? <span>{TECH_LABEL[state.busy]}<span>{` 起盘 ${state.done} / ${state.total}`}</span></span> : <span>{state.busy === 'people' ? '正在取人' : '正在数'}</span>) : null;
	return (
		<React.Fragment>
			<div className="verify-rank-h">
				<span className="verify-rank-tag">线索</span>
				{where ? <span>{where}</span> : null}
				{rank ? <span title={rank.few ? `另有 ${rank.few} 项不到 5 人，没比` : undefined}>{`比了 ${rank.tested} 项`}</span> : null}
				{busy ? <span className="verify-rank-busy" role="status">{busy}</span> : null}
				{!on ? <button type="button" className="verify-link" onClick={onStart}>在这批人里比一遍</button> : null}
				{on && !busy && explore.more && rank ? <button type="button" className="verify-link is-end" onClick={explore.more}>再加 300 人</button> : null}
			</div>
			{state.err ? <p className="verify-opts-empty is-warn" role="note">{state.err === 'dead' ? '盘没起出来：本机计算服务没开或还在启动，稍等半分钟再试。' : (state.err === 'none' ? '这个样本里没有人。' : `没比成：${state.err}`)}</p> : null}
			<div className="verify-opt-head is-rank" data-horosa-i18n="rankhead verify"><span>{role === 'cond' ? '条件' : '结果'}</span><span>有条件</span><span className="is-off">没条件</span>
				<button type="button" aria-pressed={by === 'diff'} onClick={()=>setBy('diff')} title="按差别排">相差</button><button type="button" aria-pressed={by === 'q'} onClick={()=>setBy('q')} title="按校正后的 p 排（控制错误发现率）">校正后 p</button></div>
			<div className="verify-opt-list" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}>
				{rows.map((r)=>(
					<button key={r.opt.id} type="button" data-horosa-i18n={I18N_SCOPE[r.opt.tech]} className={`verify-pick-opt is-rank${r.q > 0.05 ? ' is-few' : ''}`} aria-pressed={!!isOn(r.opt)} onClick={()=>onPick(r.opt, r)}>
						<span className={`verify-opt-l${r.opt.userText ? ` ${userNameClass(r.opt.label) || ''}` : ''}`}><span>{r.opt.text}</span></span>
						<span className="verify-opt-n">{pct1(r.r1)}</span><span className="verify-opt-n is-off">{pct1(r.r0)}</span><span className="verify-opt-n is-here">{signed(r.diff)}</span><span className="verify-opt-n">{pq(r.q)}</span>
					</button>
				))}
				{!rows.length && rank && (rank.short || !busy) ? <p className="verify-opts-empty">{rank.short ? `这批人里符合的只有 ${rank.yes} 人，比不了。` : '人太少，没有一项能比。'}</p> : null}
				{rows.length && rank && rank.few ? <p className="verify-opts-empty">{`另有 ${rank.few} 项不到 5 人，没比。`}</p> : null}
			</div>
		</React.Fragment>
	);
}

export default function VerifyPanel({ role, claim, onEdit, techOptions, mine, mineCount = 0, my, tree, explore, lookOn, onLook, otherReady, wantRank, misfits, open, canShut, onOpen, onOpenJson, focusTick, focusAt, onTech }){
	const group = React.useMemo(()=>readGroup(claim, role), [claim, role]);
	const [cur, setCur] = React.useState(0);
	const slot = Math.min(cur, group.parts.length);
	const part = group.parts[slot] || null;
	const spec = part && !partEmpty(part, techOptions) ? part.spec : null;
	const all = React.useMemo(()=>itemsOfTree(tree), [tree]);
	const cats = React.useMemo(()=>tree.reduce((a, g)=>a.concat(g.cats), []), [tree]);
	const place = React.useCallback((sp)=>{
		if(!sp){ return null; }
		const h = role === 'cond' ? housesOf(sp) : null;
		if(h){ return { cat: 'astro.house', group: h.body }; }
		const o = optionOfSpec(sp, role, my);
		return o && cats.some((c)=>c.key === o.cat) ? { cat: o.cat, group: o.group } : { cat: 'own', group: '' };
	}, [role, my, cats]);
	const first = cats[0] ? cats[0].key : 'own';
	const [at, setAt] = React.useState(()=>place(spec) || { cat: first, group: '' });
	const [query, setQuery] = React.useState('');
	const listRef = React.useRef(null); const searchRef = React.useRef(null);
	// 样本换成 / 换回「我的命盘」:分类表不一样了,原来那一格不在了就回到第一格
	const cat = at.cat === 'top' || at.cat === 'own' ? null : (cats.find((c)=>c.key === at.cat) || cats[0]);
	const view = at.cat === 'top' || at.cat === 'own' ? at.cat : (cat ? 'cat' : 'own');
	const grp = cat ? (cat.groups.find((g)=>g.key === at.group) || cat.groups[0]) : null;
	// 另一边刚选好、这一边还空着:直接给出「差别最大的」
	const canRank = otherReady && lookOn; const wasReady = React.useRef(canRank);
	React.useEffect(()=>{ if(canRank && !wasReady.current && !spec){ setAt({ cat: 'top', group: '' }); setQuery(''); } wasReady.current = canRank; }, [canRank, spec]);
	// 句子里点了这一边的第几条:展开、指到那一条、光标放进搜索框
	const seen = React.useRef(focusTick);
	React.useEffect(()=>{ if(focusTick === seen.current){ return; } seen.current = focusTick; setCur(focusAt || 0); const p = group.parts[focusAt || 0]; const to = p && !partEmpty(p, techOptions) ? place(p.spec) : null; if(to){ setAt(to); } setTimeout(()=>{ const el = searchRef.current; if(el && el.focus){ el.focus(); } }, 0); }, [focusTick, focusAt, group, place, techOptions]);
	React.useEffect(()=>{ if(onTech){ onTech(cat && grp && grp.items[0] ? grp.items[0].tech : ''); } }, [cat, grp, onTech]);
	React.useEffect(()=>{ if(wantRank){ wantRank(role, open && (at.cat === 'top' || !spec)); } }, [wantRank, role, open, at.cat, spec]);
	React.useEffect(()=>{ if(listRef.current){ listRef.current.scrollTop = 0; } }, [at.cat, at.group, query]);
	const hits = React.useMemo(()=>(query.trim() ? searchOptions(all, query) : []), [all, query]);

	const st0 = claimStatements(claim)[0] || {};
	const limit = claim.cases && Number.isInteger(claim.cases.limit) ? claim.cases.limit : 2000;
	const total = mine ? mineCount : limit;
	const same = mine || !!(explore.span && explore.span.from === (Number.isInteger(claim.cases && claim.cases.offset) ? claim.cases.offset : 0) + 1);   // 数过的那批就是命题取的那批
	const wide = !!(claim.cases && claim.cases.celebrities && (claim.cases.celebrities.rodden || []).indexOf('A') >= 0);
	const libCache = React.useMemo(()=>new Map(), []);
	const lib = (o)=>{ if(mine){ return null; } const k = `${wide ? 1 : 0}${o.id}`; if(!libCache.has(k)){ libCache.set(k, libraryOf(o.id, wide)); } return libCache.get(k); };

	const seenTop = React.useRef(new Map());
	const onSeen = React.useCallback((rows)=>{ rows.slice(0, SEEN_TOP).forEach((r)=>seenTop.current.set(r.opt.id, r)); }, []);
	// 另一边换了、看的那批人换了:见过的榜不作数了
	const otherKey = React.useMemo(()=>JSON.stringify(readGroup(claim, role === 'cond' ? 'result' : 'cond').parts.map((p)=>[p.neg, p.spec])), [claim, role]);
	const spanFrom = explore.span ? explore.span.from : 0;
	React.useEffect(()=>{ seenTop.current = new Map(); }, [otherKey, spanFrom]);
	const save = (parts)=>onEdit(writeGroup(claim, role, { ...group, parts }), `def:${role}`);
	const put = (sp, then)=>{
		const parts = group.parts.slice();
		if(!sp){ parts.splice(slot, 1); }else{ parts[slot] = { name: '', spec: JSON.parse(JSON.stringify(sp)), neg: !!(part && part.neg), deep: false }; }
		let next = withClue(writeGroup(claim, role, { ...group, parts }), role, null);
		if(then){ next = then(next); }
		onEdit(next, `def:${role}`);
		if(onLook){ onLook(); }
	};
	const pick = (o, rowIn)=>{
		if(o.house && !rowIn){ put(toggleHouse(spec, o)); return; }
		// 在榜首那几行里见过、再到分类里点它,也是看着数据挑的
		const rankRow = rowIn || seenTop.current.get(o.id);
		if(!rankRow){ put(o.spec); return; }
		// 从「差别最大」里点来的:记下是在哪批人里、比了几项挑出来的;验就换成后面没看过的一批
		put(o.spec, (c)=>{
			const sp = explore.span; const rank = explore.ranks[role];
			let n = withClue(c, role, { mine: explore.mine, n: explore.n, level: sp ? sp.level : '', from: sp ? sp.from : 0, to: sp ? sp.to : 0, compared: rank ? rank.tested : 0, q: pq(rankRow.q) });
			if(!explore.mine && sp && Number.isInteger(n.cases.limit)){ n = { ...n, cases: { ...n.cases, offset: sp.to } }; }
			if(st0.kind === 'association'){ const s = claimStatements(n); n = { ...n, statements: [{ ...s[0], alternative: rankRow.diff >= 0 ? 'greater' : 'less' }].concat(s.slice(1)) }; }
			return n;
		});
	};
	const isOn = (o)=>{ if(!spec){ return false; } if(o.house){ const h = housesOf(spec); return !!h && h.body === o.body && h.houses.length && h.houses.indexOf(o.house) >= 0; } return specKey(spec) === specKey(o.spec); };
	const word = role === 'cond' ? '条件' : '结果';
	const addRow = ()=>{ setCur(group.parts.length); onOpen(true); };
	const filled = group.parts.length > 0 && !group.parts.every((p)=>partEmpty(p, techOptions));
	const catBtn = (key, label, scope)=><button key={key} type="button" data-horosa-i18n={scope} className="verify-cat" aria-pressed={!query.trim() && at.cat === key} onClick={()=>{ setQuery(''); setAt({ cat: key, group: '' }); }}>{label}</button>;
	const rowsOf = (items, tagged)=>items.map((o)=><OptionRow key={o.id} o={o} on={isOn(o)} onPick={pick} lib={lib(o)} here={explore.countOf(o)} total={total} same={same} mine={mine} tag={tagged ? o.catLabel : ''} />);
	const head = <div className={`verify-opt-head${mine ? ' is-mine' : ''}`}><span />{mine ? null : <span className="is-lib">库里</span>}<span>占比</span><span>{mine ? `${total} 张里` : `${nf(limit)} 人里`}</span></div>;
	return (
		<section className={`verify-panel${open ? '' : ' is-shut'}`} data-role={role} aria-label={word} data-horosa-i18n="verify bazi">
			<header className="verify-panel-h">
				<h3>{word}</h3>
				{group.parts.length > 1 ? <XQSegmented name={`verify-join-${role}`} aria-label="几条之间" value={group.join} options={[{ value: 'all', label: '全都满足' }, { value: 'any', label: '满足一条' }]} onChange={(e)=>onEdit(writeGroup(claim, role, { ...group, join: e.target.value }), `join:${role}`)} /> : null}
				<span className="verify-panel-acts">
					{filled ? <button type="button" className="verify-link" onClick={addRow}><XQIcon name="plus" />再加一条</button> : null}
					{open ? (canShut ? <button type="button" className="verify-link" onClick={()=>onOpen(false)}>收起</button> : null) : <button type="button" className="verify-link" onClick={()=>onOpen(true)}>改选</button>}
				</span>
			</header>
			<Picked role={role} group={group} cur={open ? slot : -1} techOptions={techOptions} misfits={misfits} onOpenJson={onOpenJson}
				setCur={(i)=>{ setCur(i); const p = group.parts[i]; const to = p && !partEmpty(p, techOptions) ? place(p.spec) : null; if(to){ setAt(to); setQuery(''); } onOpen(true); }}
				onNeg={(i)=>{ const parts = group.parts.slice(); parts[i] = { ...parts[i], neg: !parts[i].neg }; save(parts); }}
				onDrop={(i)=>{ if(i >= group.parts.length){ setCur(Math.max(0, group.parts.length - 1)); return; } const parts = group.parts.slice(); parts.splice(i, 1); setCur(Math.max(0, Math.min(slot, parts.length - 1))); onEdit(withClue(writeGroup(claim, role, { ...group, parts }), role, null), `def:${role}`); }} />
			{open ? (
				<div className="verify-pickbox">
					<div className="verify-find"><XQInput ref={searchRef} allowClear value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="搜（中文、拼音首字母、英文）" aria-label={role === 'cond' ? '搜条件' : '搜结果'} prefix={<XQIcon name="search" />} /></div>
					<nav className="verify-cats" aria-label={role === 'cond' ? '条件分类' : '结果分类'}>
						{catBtn('top', '差别最大')}
						{tree.map((g)=><div key={g.head} className="verify-cat-g"><b>{g.head}</b>{g.cats.map((c)=>catBtn(c.key, c.label, /^qz\./.test(c.key) ? I18N_SCOPE.guolao : undefined))}</div>)}
						<div className="verify-cat-g">{catBtn('own', '自己写')}</div>
					</nav>
					<div className="verify-optcol">
						{query.trim() ? (
							<React.Fragment>{head}<div className="verify-opt-list" ref={listRef}>{rowsOf(hits, true)}{hits.length ? null : <p className="verify-opts-empty">没有这一项。</p>}</div></React.Fragment>
						) : (view === 'top' ? (
							<RankView role={role} rank={explore.ranks[role]} explore={explore} onPick={pick} otherReady={otherReady} on={lookOn} onStart={onLook} isOn={isOn} onSeen={onSeen} />
						) : (view === 'own' ? (
							<div className="verify-opt-list is-own"><PredicateForm key={`${role}:${slot}`} spec={part && part.spec && !part.deep ? part.spec : emptySpec(role)} techOptions={techOptions} mine={mine} onChange={(s)=>put(s)} /></div>
						) : (
							<React.Fragment>
								{cat.groups.length > 1 ? <div className="verify-grps" role="group" aria-label={cat.label} data-horosa-i18n={I18N_SCOPE[grp.items[0].tech]}>{cat.groups.map((g)=><button key={g.key} type="button" className="verify-grp" aria-pressed={g === grp} onClick={()=>setAt({ cat: cat.key, group: g.key })}>{g.label}</button>)}</div> : <div className="verify-grps is-one"><span>{`${grp.items.length} 项`}</span></div>}
								{head}
								<div className="verify-opt-list" ref={listRef}>{rowsOf(grp.items, false)}</div>
							</React.Fragment>
						)))}
					</div>
				</div>
			) : null}
		</section>
	);
}
