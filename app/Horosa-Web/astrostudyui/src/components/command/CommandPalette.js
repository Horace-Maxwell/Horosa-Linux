// 搜索框(Ctrl+K):一个框找全软件 —— 技法与子页、当前页的动作、设置与帮助、命盘、事盘、典籍;直接写一个时刻 = 按它排新盘。
// 键盘:↑↓ 选、回车打开、Tab 换范围、Esc 关(WAI-ARIA APG《Combobox》列表自动补全:焦点留在输入框,用 aria-activedescendant 指当前项)。
// 找法与排法在 utils/commands/paletteSearch(纯函数);用过的记在 utils/commands/paletteRecent。
import React from 'react';
import { pressable } from '../../utils/pressable';
import { message } from 'antd';
import { getDvaApp } from 'umi';
import { XQModal } from '../xq-ui';
import XQIcon from '../xq-icons';
import { listCommands, runCommand } from '../../utils/commands/registry';
import { formatKeys } from '../../utils/commands/shortcuts';
import { PALETTE_SCOPES, groupResults, scopeOfItem, titleHit } from '../../utils/commands/paletteSearch';
import { listPaletteRecent, notePaletteUse } from '../../utils/commands/paletteRecent';
import { parseQuickMoment, fieldsForMoment } from '../../utils/commands/quickMoment';
import { currentScriptMode, SCRIPT_HANS, SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { userNameClass } from '../../utils/uiEnglish';
import { getLocalChart, listLocalCharts } from '../../utils/localcharts';
import { getLocalCase, getCaseTypeMeta, listLocalCases } from '../../utils/localcases';
import { requestDianjiSearch, requestOpenDianjiAt } from '../../utils/dianjiCiteLinks';
import { fetchDianjiCatalog } from '../../services/dianji';
import { parseLocalDateTimeMs } from '../../utils/dateTimeParse';
import { fieldsSchemaBaseline } from '../../utils/recordFieldsRestore';
import './command.less';

const RECENT_COMMANDS = 5;
const RECENT_RECORDS = 4;

function dvaStore(){
	try{ const app = getDvaApp(); return app && app._store ? app._store : null; }catch(e){ return null; }
}
function dispatch(action){
	const store = dvaStore();
	if(store){ store.dispatch(action); return true; }
	return false;
}
const navigate = (key)=>{ try{ window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key } })); }catch(e){ dispatch({ type: 'astro/save', payload: { currentTab: key } }); } };

const minutes = (t)=>`${t || ''}`.replace(/^(-?\d+-\d+-\d+ \d+:\d+):\d+$/, '$1');

function openChart(cid){
	const rec = getLocalChart(cid);
	if(!rec){ message.info('这张命盘已经不在了'); return; }
	dispatch({ type: 'user/setCurrentChart', payload: rec, opened: true });
}
function openCase(cid){
	const rec = getLocalCase(cid);
	if(!rec){ message.info('这条事盘已经不在了'); return; }
	dispatch({ type: 'user/applyCase', payload: rec });
}
const chartItem = (r)=>({ id: `chart:${r.cid}`, group: '命盘', title: r.name || '未命名', userText: !!r.name, hint: minutes(r.birth), keywords: `${r.pos || ''} ${Array.isArray(r.group) ? r.group.join(' ') : (r.group || '')}`, icon: 'user', run: ()=>openChart(r.cid) });
const caseItem = (r)=>({ id: `case:${r.cid}`, group: '事盘', title: r.event || '未命名', userText: !!r.event, tag: getCaseTypeMeta(r.caseType).label, hint: minutes(r.divTime), icon: 'note', run: ()=>openCase(r.cid) });
const bookItem = (b)=>({ id: `book:${b.id}`, group: '典籍', title: b.title, book: true, hint: [b.dynasty, b.author].filter(Boolean).join('·'), keywords: b.category, icon: 'classics', run: ()=>requestOpenDianjiAt({ book: b.id, chapter: 0 }, navigate) });

const openedAt = (r)=>parseLocalDateTimeMs(r.lastOpenedAt || r.updateTime) || 0;
const latest = (list, n)=>list.filter((r)=>r && r.cid).sort((a, b)=>openedAt(b) - openedAt(a)).slice(0, n);

function castAt(moment){
	const store = dvaStore();
	const astro = store ? store.getState().astro : null;
	if(!astro || !astro.fields){ message.info('盘还没准备好，稍等一下再试'); return; }
	let base = null;
	try{ base = fieldsSchemaBaseline(); }catch(e){ base = null; }
	const chartPage = document.querySelector('.horosa-bottom-quick-dock[data-quickdock-kind="ming"]');
	if(!chartPage || !chartPage.getClientRects().length){ navigate('astrochart'); }   // 不在命类页上:去占星页看新盘
	dispatch({ type: 'astro/nowChart', payload: { fields: fieldsForMoment(moment, astro.fields, base), asNewChart: true } });
}

/** 现在能找到的一组一组(没输入 = 用过的 + 最近打开的 + 当前页动作 + 全部技法) */
export function buildPaletteGroups(query, { scope = 'all', books = null, recent = listPaletteRecent() } = {}){
	const q = `${query || ''}`.trim();
	const cmds = listCommands().filter((c)=>!c.hidden);
	if(!q){
		if(scope === 'chart' || scope === 'case'){
			const rows = scope === 'chart' ? latest(listLocalCharts({}), 60).map(chartItem) : latest(listLocalCases({}), 60).map(caseItem);
			return rows.length ? [{ name: scope === 'chart' ? '最近打开的命盘' : '最近打开的事盘', items: rows, more: 0 }] : [];
		}
		if(scope === 'book'){ return groupResults((books || []).map(bookItem), { scope, recent }); }
		const shown = cmds.filter((c)=>!/^nav\.[^.]+\.[^.]+$/.test(c.id));   // 子页太多,搜到才列
		if(scope !== 'all'){ return groupResults(shown, { scope, recent }).map((g)=>({ ...g })); }
		const used = recent.map((r)=>cmds.find((c)=>c.id === r.id)).filter(Boolean).slice(0, RECENT_COMMANDS);
		const usedIds = new Set(used.map((c)=>c.id));
		const charts = latest(listLocalCharts({}), RECENT_RECORDS).map(chartItem);
		const page = shown.filter((c)=>c.group === '当前页' && !usedIds.has(c.id));
		const nav = shown.filter((c)=>c.group === '前往' && !usedIds.has(c.id));
		return [
			{ name: '最近用过', items: used, more: 0 },
			{ name: '最近打开的命盘', items: charts, more: 0 },
			{ name: '当前页', items: page, more: 0 },
			{ name: '前往', items: nav, more: 0 },
		].filter((g)=>g.items.length);
	}
	const records = [];
	if(scope === 'all' || scope === 'chart'){ listLocalCharts({}).forEach((r)=>{ if(r && r.cid){ records.push(chartItem(r)); } }); }
	if(scope === 'all' || scope === 'case'){ listLocalCases({}).forEach((r)=>{ if(r && r.cid){ records.push(caseItem(r)); } }); }
	const out = groupResults(cmds.concat(records, (books || []).map(bookItem)), { query: q, scope, recent });
	const moment = scope === 'all' || scope === 'chart' ? parseQuickMoment(q) : null;
	if(moment){
		out.unshift({ name: '排一张新盘', more: 0, items: [{ id: 'quick-moment', group: '命盘', title: `按 ${moment.text} 排盘`, icon: 'clock', hint: moment.timeGiven ? '地点用页面上现在的' : '没写时辰，先按正午；地点用页面上现在的', run: ()=>castAt(moment) }] });
	}
	if(!moment && (scope === 'all' || scope === 'book')){
		out.push({ name: '还可以', more: 0, items: [{ id: 'book-search', group: '典籍', title: `在典籍全文里找「${q}」`, icon: 'search', hint: '', run: ()=>requestDianjiSearch(q, navigate) }] });
	}
	return out;
}

// 名字:对上的几个字标金色。译成英 / 日的名字整句换字,拆开就译不对,只在简体与你自己起的名字上标
function Title({ item, query }){
	const cls = `horosa-palette-title${item.userText ? ` ${userNameClass(item.title)}` : ''}${item.scriptKeep || item.book ? ` ${SCRIPT_KEEP_CLASS}` : ''}`;
	const canMark = item.userText || item.book || currentScriptMode() === SCRIPT_HANS;
	const hit = canMark && item.id !== 'quick-moment' && item.id !== 'book-search' ? titleHit(item.title, query) : null;
	return (
		<span className={cls} lang={item.lang}>
			{hit ? <>{item.title.slice(0, hit[0])}<mark>{item.title.slice(hit[0], hit[1])}</mark>{item.title.slice(hit[1])}</> : item.title}
		</span>
	);
}

export default function CommandPalette({ open, onClose }){
	const [query, setQuery] = React.useState('');
	const [scope, setScope] = React.useState('all');
	const [active, setActive] = React.useState(0);
	const [books, setBooks] = React.useState(null);
	const inputRef = React.useRef(null);
	const listRef = React.useRef(null);
	// 不做开合动画:按下 Ctrl+K 当拍就能打字(等动画放完才给焦点,手快的人头几个字会打丢)
	React.useEffect(()=>{ if(open){ setQuery(''); setScope('all'); setActive(0); if(inputRef.current){ inputRef.current.focus(); } } }, [open]);
	// 书目:打开后取一次(取不到就不列典籍,不打扰)
	React.useEffect(()=>{
		if(!open || books){ return undefined; }
		let cancelled = false;
		fetchDianjiCatalog().then((c)=>{ if(!cancelled && c && Array.isArray(c.books)){ setBooks(c.books); } }).catch(()=>{});
		return ()=>{ cancelled = true; };
	}, [open, books]);
	// 打开时与每次改字时现列(命令能不能用随页面变)
	const groups = React.useMemo(()=>(open ? buildPaletteGroups(query, { scope, books }) : []), [open, query, scope, books]);
	const flat = React.useMemo(()=>groups.reduce((a, g)=>a.concat(g.items, g.more ? [{ id: `more:${g.name}`, more: g.more, group: g.name, moreScope: scopeOfItem(g.items[0]) }] : []), []), [groups]);
	const cur = Math.min(active, Math.max(0, flat.length - 1));

	React.useEffect(()=>{
		const box = listRef.current;
		const el = box && box.querySelector('[aria-selected="true"]');
		if(!el){ return; }
		// 布局坐标(不读矩形:界面缩放下矩形与滚动值不是一套单位)
		const top = el.offsetTop; const bottom = top + el.offsetHeight;
		if(cur === 0){ box.scrollTop = 0; }
		else if(top < box.scrollTop + 32){ box.scrollTop = Math.max(0, top - 32); }
		else if(bottom > box.scrollTop + box.clientHeight){ box.scrollTop = bottom - box.clientHeight + 6; }
	}, [cur, groups]);

	const changeScope = (key)=>{ setScope(key); setActive(0); if(inputRef.current){ inputRef.current.focus(); } };
	const pick = (item)=>{
		if(!item){ return; }
		if(item.more){ changeScope(item.moreScope); return; }
		if(item.disabled){ message.info(item.disabledReason || '现在还不能用这一项'); return; }
		onClose();
		// 等搜索框收起、焦点交回之后再执行:命令自己要开弹窗 / 菜单时,焦点归它
		setTimeout(()=>{
			if(!item.agent){ item.run(); return; }   // 命盘 / 事盘 / 典籍 / 时刻
			notePaletteUse(item.id);
			const r = runCommand(item.id);
			if(!r.ok){ message.error(r.message || '没能执行，请再试一次'); }
		}, 0);
	};
	const onKeyDown = (e)=>{
		if(e.nativeEvent && e.nativeEvent.isComposing){ return; }   // 输入法选字时的回车 / 方向键归输入法
		const n = flat.length;
		const go = (i)=>{ e.preventDefault(); if(n){ setActive((i + n) % n); } };
		if(e.key === 'ArrowDown'){ go(cur + 1); }
		else if(e.key === 'ArrowUp'){ go(cur - 1); }
		else if(e.key === 'PageDown'){ go(Math.min(n - 1, cur + 8)); }
		else if(e.key === 'PageUp'){ go(Math.max(0, cur - 8)); }
		else if(e.key === 'Enter'){ e.preventDefault(); pick(flat[cur]); }
		else if(e.key === 'Tab'){
			e.preventDefault();
			const at = PALETTE_SCOPES.findIndex((s)=>s.key === scope);
			changeScope(PALETTE_SCOPES[(at + (e.shiftKey ? -1 : 1) + PALETTE_SCOPES.length) % PALETTE_SCOPES.length].key);
		}
	};
	let i = -1;
	const row = (item, body, cls)=>{
		i += 1;
		const at = i;
		return (
			<div key={item.id} id={`horosa-palette-${at}`} {...pressable(()=>pick(item), { role: 'option', tabIndex: -1 })} aria-selected={at === cur} aria-disabled={item.disabled || undefined}
				className={`horosa-palette-item${at === cur ? ' is-active' : ''}${item.disabled ? ' is-disabled' : ''}${cls || ''}`}
				onMouseMove={()=>{ if(at !== cur){ setActive(at); } }} onMouseDown={(e)=>e.preventDefault()}>
				{body}
			</div>
		);
	};
	const q = query.trim();
	return (
		<XQModal open={open} onCancel={onClose} footer={null} closable={false} width={680} className="horosa-palette" aria-label="搜索" destroyOnClose
			transitionName="" maskTransitionName="" style={{ top: 'calc(11 * var(--horosa-lvh, 1vh))' }}>
			<label className="horosa-palette-input">
				<XQIcon name="search" />
				<input ref={inputRef} autoFocus value={query} onChange={(e)=>{ setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown}
					placeholder="找技法、命盘、动作、典籍，或写一个出生时间" aria-label="搜索" role="combobox" aria-expanded="true" aria-autocomplete="list"
					aria-controls="horosa-palette-list" aria-activedescendant={flat.length ? `horosa-palette-${cur}` : undefined} spellCheck={false} autoComplete="off" />
				{query ? <button type="button" className="horosa-palette-clear" aria-label="清空" tabIndex={-1} onMouseDown={(e)=>e.preventDefault()} onClick={()=>{ setQuery(''); setActive(0); }}><XQIcon name="close" /></button> : null}
			</label>
			<div className="horosa-palette-scopes" role="group" aria-label="查找范围">
				{PALETTE_SCOPES.map((s)=>(
					<button type="button" key={s.key} tabIndex={-1} aria-pressed={s.key === scope} className={s.key === scope ? 'is-on' : ''} onMouseDown={(e)=>e.preventDefault()} onClick={()=>changeScope(s.key)}>{s.label}</button>
				))}
			</div>
			<div className="horosa-palette-list" id="horosa-palette-list" role="listbox" aria-label="搜索结果" ref={listRef}>
				{groups.map((g)=>(
					<div role="group" aria-label={g.name} key={g.name}>
						<div className="horosa-palette-group" aria-hidden="true">{g.name}</div>
						{g.items.map((item)=>row(item, (
							<>
								<span className="horosa-palette-icon"><XQIcon name={item.icon || 'sideSwitch'} /></span>
								<Title item={item} query={q} />
								{item.tag ? <span className="horosa-palette-tag">{item.tag}</span> : null}
								<span className={`horosa-palette-hint${item.book ? ` ${SCRIPT_KEEP_CLASS}` : ''}`}>{item.disabled && item.disabledReason ? item.disabledReason : item.hint}</span>
								{item.keys ? <kbd>{formatKeys(item.keys)}</kbd> : null}
							</>
						)))}
						{g.more ? row({ id: `more:${g.name}`, more: g.more, moreScope: scopeOfItem(g.items[0]) }, <span className="horosa-palette-title">{`还有 ${g.more} 条，只看这一类`}</span>, ' is-more') : null}
					</div>
				))}
				{flat.length ? null : (
					<div className="horosa-palette-empty">
						{q ? <><b>没有找到</b><span>拼音和首字母也可以</span></> : <><b>这里还是空的</b><span>{scope === 'chart' ? '还没有存过命盘' : (scope === 'case' ? '还没有存过事盘' : '')}</span></>}
					</div>
				)}
			</div>
			<div className="horosa-palette-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>↵</kbd>打开</span><span><kbd>Tab</kbd>换范围</span><span><kbd>Esc</kbd>关闭</span></div>
		</XQModal>
	);
}
