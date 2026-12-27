// 名人录整页:题头(名字与三个数)、左边一整块检索筛选、右边几列卡片(可换成列表)。点了哪一位,详情从右边滑出来盖在页上;没点就没有。
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { XQButton, XQSegmented, XQSpin } from '../xq-ui';
import XQIcon from '../xq-icons';
import useBoxWidth from '../../utils/useBoxWidth';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { safeJsonParseFromStorage, safeJsonStringifyToStorage } from '../../utils/safeStorage';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { NEW_CHART_SEEDS_EVENT } from '../../utils/newChartSeeds';
import { DAY_BOUNDARY_CHANGED_EVENT, LATE_ZI_HOUR_MODE_CHANGED_EVENT } from '../../utils/dayBoundary';
import { openCelebrityStore } from '../../utils/astrodata/celebrityStore';
import { createCelebrityIndex, mentionQuery, queryVariants, searchPeople } from '../../utils/astrodata/celebrityDirectory';
import { calibreSignature, createPillarIndex, readCelebrityCalibre } from '../../utils/astrodata/celebrityPillars';
import RollIndex, { filterLabel, filterScope, filterText } from './RollIndex';
import { Pick } from './RollSearch';
import { ListHead, ListPager, PAGE_SIZES, PersonRow } from './RollList';
import { CardBones, PersonCard, useBriefs } from './RollCards';
import PersonSheet from './PersonSheet';
import { buildQizhengPalaces, qizhengFrame, settlePalace } from '../../utils/astrodata/celebrityQizheng';
import { celebrityChartOf, exactZiwei, qizhengChartOf, qizhengSettingsNow, recordOf } from './personCharts';
import { uiLang } from './rollText';
import { rollDoc } from './rollExport';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';
import './astrodata.less';

const nf = (n)=>`${n}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const p2 = (n)=>`${n}`.padStart(2, '0');
const todayMonthDay = ()=>{ const d = new Date(); return `${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const NO_FILTERS = Object.freeze({});
const NOBODY = Object.freeze([]);
const SORT_OPTIONS = [{ value: 'rich', label: '资料最多' }, { value: 'name', label: '姓名' }, { value: 'older', label: '生年早' }, { value: 'younger', label: '生年晚' }];
const VIEWS = [{ value: 'cards', label: '卡片' }, { value: 'list', label: '列表' }];
const NAMES = [{ value: 'zh', label: '中文' }, { value: 'raw', label: '原名' }];
const CARD_MIN = { zh: 320, ja: 320, en: 340 };   // 一张卡片至少这么宽,放得下几张就几列
const GAP = 14;
const PATIENCE = 600;   // 简介还没取到先等这么久,一次画齐;等不到就先画有的

// 看法、每页几位、中文还是原名:记在本机
export const VIEW_STORE_KEY = 'horosa.astrodata.view.v1';
function readView(){
	const v = safeJsonParseFromStorage(VIEW_STORE_KEY) || {};
	return { view: v.view === 'list' ? 'list' : 'cards', size: PAGE_SIZES.indexOf(`${v.size}`) >= 0 ? +v.size : +PAGE_SIZES[0], raw: v.raw === true };
}
// 左栏的人数要把全库数一遍:等中栏先换好,再跟上;第一次等到画完第一屏
function useLater(value){
	const [later, setLater] = useState(null);
	useEffect(()=>{
		let cancelled = false;
		const timer = setTimeout(()=>{ if(!cancelled){ setLater(value); } }, 40);
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [value]);
	return later;
}

// 缺着东西就先别画,免得画完又一张张撑开;超过 PATIENCE 就先画有的
function usePatience(missing, page){
	const [gaveUp, setGaveUp] = useState(null);
	useEffect(()=>{
		if(!missing){ return undefined; }
		const timer = setTimeout(()=>setGaveUp(page), PATIENCE);
		return ()=>clearTimeout(timer);
	}, [missing, page]);
	return !missing || gaveUp === page;
}

function useStore(){
	const [state, setState] = useState({ store: null, error: '', progress: 0 });
	const [attempt, setAttempt] = useState(0);
	useEffect(()=>{
		let cancelled = false;
		setState({ store: null, error: '', progress: 0 });
		openCelebrityStore((progress)=>{ if(!cancelled){ setState((s)=>(s.store ? s : { ...s, progress })); } }).then(
			(store)=>{ if(!cancelled){ setState({ store, error: '', progress: 1 }); } },
			(e)=>{ if(!cancelled){ setState({ store: null, error: (e && e.message) || '读不出来', progress: 0 }); } },
		);
		return ()=>{ cancelled = true; };
	}, [attempt]);
	return { ...state, retry: ()=>setAttempt((n)=>n + 1) };
}

// 会动四柱的设置从哪儿变都要听见:新盘口径、换日、晚子时;在别的页上改的,回到这一页(shown)或回到窗口时再读一次
const CALIBRE_EVENTS = [NEW_CHART_SEEDS_EVENT, DAY_BOUNDARY_CHANGED_EVENT, LATE_ZI_HOUR_MODE_CHANGED_EVENT, 'focus'];
// 四柱 / 命宫索引:切到八字或紫微才开始推,一小段一小段推,不卡界面;排盘设置变了整份重来。
// 要过一次就一直要:左栏换回占星后筛选可能还挂着四柱的条件,设置一变照样得重推完
function usePillars(store, index, wantedNow, shown){
	const asked = useRef(false);
	if(wantedNow){ asked.current = true; }
	const wanted = asked.current;
	const [calibre, setCalibre] = useState(()=>readCelebrityCalibre());
	const [left, setLeft] = useState(-1);
	useEffect(()=>{
		const refresh = ()=>setCalibre((now)=>{ const next = readCelebrityCalibre(); return calibreSignature(next) === calibreSignature(now) ? now : next; });
		if(shown){ refresh(); }
		CALIBRE_EVENTS.forEach((n)=>window.addEventListener(n, refresh));
		return ()=>CALIBRE_EVENTS.forEach((n)=>window.removeEventListener(n, refresh));
	}, [shown]);
	const pillars = useMemo(()=>(store ? createPillarIndex(store.count, store.personAt, calibre, { exactZiwei }) : null), [store, calibre]);
	useEffect(()=>{
		if(!pillars || !index || !wanted){ return undefined; }
		let cancelled = false;
		let timer = null;
		index.setPillars(null);
		setLeft(store.count);
		const order = index.orderOf('older');   // 按生年走,同一年的历表只取一次
		const run = ()=>{
			if(cancelled){ return; }
			const rest = pillars.step(order, 14);
			if(rest){ setLeft((n)=>(n - rest > store.count / 25 ? rest : n)); timer = setTimeout(run, 6); return; }
			index.setPillars(pillars);
			setLeft(0);
		};
		timer = setTimeout(run, 30);
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [store, index, pillars, wanted]);
	return { pillars, calibre, left };
}

// 七政的命宫、身宫:全库一次推好(几十毫秒);宿度制 / 命度法 / 身宫法变了重推
function usePalaces(store, index, wanted){
	const [key, setKey] = useState('');
	const [beat, setBeat] = useState(0);
	useEffect(()=>{
		const again = ()=>setBeat((n)=>n + 1);
		window.addEventListener('focus', again);
		return ()=>window.removeEventListener('focus', again);
	}, []);
	useEffect(()=>{
		if(!wanted){ return undefined; }
		let cancelled = false;
		qizhengSettingsNow(store).then((settings)=>{
			if(cancelled){ return; }
			const frame = qizhengFrame(settings);
			if(!index.palaces || index.palaces.frame.key !== frame.key){ index.setPalaces(buildQizhengPalaces(store, frame)); }
			setKey(frame.key);
		}, ()=>{});
		return ()=>{ cancelled = true; };
	}, [store, index, wanted, beat]);
	return key;
}
// 度主要起整张盘:只起眼前这一屏,停手片刻才开始,一次两张;起过的留着
function useQizhengRows(store, index, rows, wanted, settingsKey){
	const [got, setGot] = useState({ key: '', map: {} });
	const have = useRef({ key: '', map: {} });
	useEffect(()=>{
		if(!wanted || !settingsKey){ return undefined; }
		let cancelled = false;
		if(have.current.key !== settingsKey){ have.current = { key: settingsKey, map: {} }; setGot(have.current); }
		const known = have.current.map;
		const queue = rows.filter((i)=>!known[i] && store.columns.time[i] === 1);
		const next = ()=>{
			if(cancelled || !queue.length){ return; }
			const i = queue.shift();
			qizhengChartOf(recordOf(celebrityChartOf(store, i, { cid: null }))).then((f)=>{
				known[i] = { lifeZi: f.lifeZi, bodyZi: f.bodyZi, degMaster: f.masters.degMaster || '' };
				if(index.palaces && index.palaces.frame.key === settingsKey){ settlePalace(index.palaces, i, f); }
				if(cancelled){ return; }
				setGot({ key: settingsKey, map: known });
				next();
			}, ()=>{ if(!cancelled){ next(); } });
		};
		const timer = setTimeout(()=>{ next(); next(); }, 500);
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [store, index, rows, wanted, settingsKey]);
	return got.map;
}
// 离宫界太近、快推定不准的那几十位:有人按宫筛时在后台一个一个起盘,以盘为准;有改动就让名单与人数重算
function useClosePalaces(store, index, wanted, settingsKey){
	const [fixed, setFixed] = useState(0);
	useEffect(()=>{
		const p = index.palaces;
		if(!wanted || !p || p.frame.key !== settingsKey){ return undefined; }
		let cancelled = false;
		const next = ()=>{
			if(cancelled || !p.close.length){ return; }
			const i = p.close[0];
			qizhengChartOf(recordOf(celebrityChartOf(store, i, { cid: null }))).then((f)=>{
				const changed = settlePalace(p, i, f);
				if(cancelled){ return; }
				if(changed){ setFixed((n)=>n + 1); }
				next();
			}, ()=>{});   // 排盘服务没回应就先停,下次筛时接着来
		};
		const timer = setTimeout(next, 1200);
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [store, index, wanted, settingsKey]);
	return fixed;
}

// 检索:名字 / 地点 / 职业在内存里立刻有,简介要去库里翻一遍,晚一拍补在后面
function useSearch(store, index, { query, mode, scope, directoryReady }){
	const [found, setFound] = useState({ hits: null, busy: false });
	useEffect(()=>{
		let cancelled = false;
		const q = query.trim();
		if(!store || !q){ setFound({ hits: null, busy: false }); return undefined; }
		// 原词先找一遍,立刻有结果;简繁转换器到了再把另一种写法补上
		const wantsBio = scope === 'any' || scope === 'bio';
		const first = searchPeople(store, index, { variants: [q], mode, scope });
		setFound({ hits: first, busy: wantsBio });
		queryVariants(q).then((variants)=>{
			if(cancelled){ return; }
			const hits = variants.length > 1 ? searchPeople(store, index, { variants, mode, scope }) : first;
			if(hits !== first){ setFound({ hits, busy: wantsBio }); }
			if(!wantsBio){ return; }
			store.mention(mentionQuery(variants, mode), ['summary_zh', 'wiki_summary']).then((ids)=>{
				if(cancelled){ return; }
				const merged = new Map(hits);
				const rowAt = store.rowOfId();
				ids.forEach((id)=>{ const i = rowAt.get(id); if(!merged.has(i)){ merged.set(i, 9); } });   // 只在简介里提到的排最后
				setFound({ hits: merged, busy: false });
			}, ()=>{ if(!cancelled){ setFound({ hits, busy: false }); } });
		});
		return ()=>{ cancelled = true; };
	}, [store, index, query, mode, scope, directoryReady]);
	return found;
}

const inField = (el)=>!!(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable));

// 左边那一块比一屏高时,跟着滚到它的末尾再停;不比一屏高就停在顶上
function useStickyRail(scroller){
	useEffect(()=>{
		const box = scroller.current;
		const rail = box && box.querySelector('.adb-rail');
		if(!rail){ return undefined; }
		const fit = ()=>{ rail.style.top = `${Math.min(16, box.clientHeight - rail.offsetHeight - 16)}px`; };
		fit();
		const ro = createDeferredResizeObserver(fit);
		if(!ro){ return undefined; }
		ro.observe(box);
		ro.observe(rail);
		return ()=>ro.disconnect();
	}, [scroller]);
}
function Frame({ lang, head, left, children, drawer, open = false, onClose, scroller }){
	const own = useRef(null);
	const scroll = scroller || own;
	useStickyRail(scroll);
	return (
		<div className={`adb-roll is-${lang}`}>
			<div className="adb-page-scroll" ref={scroll}>
				<div className="adb-page">{head}{left}{children}</div>
				<p className="adb-source"><span>出生资料来自 Astro-Databank（Astrodienst AG），只供非商业的占星研究。</span> <span>简介来自维基百科（CC BY-SA 4.0）。</span></p>
			</div>
			<div className={open ? 'adb-mask is-on' : 'adb-mask'} onClick={onClose} aria-hidden="true" />
			<aside className={open ? 'adb-drawer is-on' : 'adb-drawer'} role="dialog" aria-modal="true" aria-label="这个人" aria-hidden={open ? undefined : 'true'}>{drawer}</aside>
		</div>
	);
}
// 题头:名字、三个数、两个开关
function Masthead({ stats, view, onView, raw, onRaw, lang, disabled }){
	return (
		<header className="adb-head">
			<div className="adb-brand"><small className={EN_KEEP_CLASS}>Astro-Databank · Rodden A / AA</small><h1 className={EN_KEEP_CLASS}>Astrodata<i aria-hidden="true">.</i></h1><p>高可信名人出生数据与星盘目录</p></div>
			<dl className="adb-stats">{stats.map(({ label, n })=>(<div key={label}><dd className="adb-num">{n === null ? '—' : nf(n)}</dd><dt>{label}</dt></div>))}</dl>
			<div className="adb-head-tools">
				{lang === 'zh' ? <XQSegmented name="adb-names" aria-label="中文还是原名" value={raw ? 'raw' : 'zh'} options={NAMES} disabled={disabled} onChange={(e)=>onRaw(e.target.value === 'raw')} /> : null}
				<XQSegmented name="adb-view" aria-label="卡片还是列表" value={view} options={VIEWS} disabled={disabled} onChange={(e)=>onView(e.target.value)} />
			</div>
		</header>
	);
}
const statsOf = (people, bios, tags)=>[{ label: '人物 (A/AA)', n: people }, { label: '含 Wikipedia 传记', n: bios }, { label: '分类维度', n: tags }];
function Roll({ store, onSave, onOpenIn }){
	const script = useUiScriptMode();
	const lang = uiLang(script);
	const [plate, plateWidth] = useBoxWidth();
	const searchRef = useRef(null);
	const listRef = useRef(null);
	const [prefs, setPrefs] = useState(readView);
	const prefsNow = useRef(prefs);
	const keep = useCallback((patch)=>{ prefsNow.current = { ...prefsNow.current, ...patch }; setPrefs(prefsNow.current); safeJsonStringifyToStorage(VIEW_STORE_KEY, prefsNow.current); }, []);
	const { view: look, size, raw } = prefs;
	const [tech, setTech] = useState('astro');             // 左栏「盘面」:按什么筛、列表里每个人写什么
	const [sheetTech, setSheetTech] = useState('astro');   // 详情:这个人用哪一种盘看。两边各管各的,点一边另一边不动
	const [query, setQuery] = useState('');
	const [scope, setScope] = useState('any');
	const [mode, setMode] = useState('contains');
	const [filters, setFilters] = useState(NO_FILTERS);
	const [sort, setSort] = useState('rich');
	const [page, setPage] = useState(1);
	const [picked, setPicked] = useState(null);
	const [sheetOpen, setSheetOpen] = useState(false);   // 收起来时人还留着,滑出去的那一下不会先变空
	const [directoryReady, setDirectoryReady] = useState(false);
	const [tagRows, setTagRows] = useState(0);
	const index = useMemo(()=>createCelebrityIndex(store), [store]);
	const withBio = useMemo(()=>store.columns.bio.reduce((n, v)=>n + v, 0), [store]);
	const today = todayMonthDay();
	const original = lang === 'zh' ? raw : 'only';

	useEffect(()=>{
		let cancelled = false;
		store.directory.then((d)=>{ if(!cancelled){ index.setDirectory(d); setDirectoryReady(true); } }, ()=>{});
		store.query("SELECT value FROM meta WHERE key='categories'").then((rows)=>{ if(!cancelled && rows[0]){ setTagRows(+rows[0].value || 0); } }, ()=>{});
		return ()=>{ cancelled = true; };
	}, [store, index]);
	const uses = (k)=>tech === k || sheetTech === k;
	const [calm, setCalm] = useState(false);   // 第一屏画出来以后才去推四柱、命宫
	const needsPillars = uses('bazi') || uses('ziwei');
	const { pillars, calibre, left } = usePillars(store, index, needsPillars, plateWidth > 0);
	const palaceKey = usePalaces(store, index, uses('qizheng') || !!index.palaces || calm);
	const { hits, busy } = useSearch(store, index, { query, mode, scope, directoryReady });

	const searching = !!hits;
	const filterKeys = Object.keys(filters);
	const settled = useClosePalaces(store, index, filterKeys.some((k)=>/^qz/.test(k)), palaceKey);
	const sortNow = searching ? sort : (sort === 'match' ? 'rich' : sort);
	// 目录与列表看的是同一份「条件」;索引补齐后(left / directoryReady 变)要重算
	const view = useMemo(()=>({ filters, hits, ready: `${directoryReady}|${left === 0}|${palaceKey}|${settled}` }), [filters, hits, directoryReady, left, palaceKey, settled]);
	const railView = useLater(view);
	useEffect(()=>{ if(railView && !calm){ setCalm(true); } }, [railView, calm]);
	const people = useMemo(()=>index.select({ filters: view.filters, hits: view.hits, sort: sortNow }), [index, view, sortNow]);
	const pages = Math.max(1, Math.ceil(people.length / size));
	const pageNow = Math.min(page, pages);
	const rows = useMemo(()=>people.slice((pageNow - 1) * size, pageNow * size), [people, pageNow, size]);
	const next = useMemo(()=>people.slice(pageNow * size, (pageNow + 1) * size), [people, pageNow, size]);
	const plain = !searching && !filterKeys.length;
	const birthdays = useMemo(()=>index.select({ filters: { birthday: today }, sort: 'rich' }).length, [index, today]);
	const cards = look === 'cards';
	const columns = Math.max(1, Math.min(6, Math.floor((plateWidth + GAP) / (CARD_MIN[lang] + GAP))));
	const visible = rows;
	const briefs = useBriefs(store, cards ? visible : NOBODY, cards ? next : NOBODY);
	const drawn = usePatience(cards && visible.some((i)=>!briefs.has(i)), visible);
	const charted = useQizhengRows(store, index, visible, tech === 'qizheng', palaceKey);
	index.qizhengOf = (i)=>charted[i] || null;   // 行里的命度主、身主以起好的盘为准
	const current = sheetOpen ? picked : null;

	// 「AI 导出」:右边开着一个人由那一页自己答(PersonSheet),没开就导出眼前这一页名录
	useOwnExport('astrodata', (c)=>{
		if(!isOnScreen(main.current)){ return null; }
		return rollDoc(c, { store, index, rows, briefs, original, lang, total: people.length, from: (pageNow - 1) * size, asked: searching ? query.trim() : '', tags: filterKeys.map((k)=>c.join([filterLabel(k, filters[k]), filterText(k, filters[k], { index, lang })], ' ')) });
	});

	// 条件一变回到第一页;往下翻过的,回到名录开头
	const main = useRef(null);
	const toTop = ()=>{ if(listRef.current && main.current){ listRef.current.scrollTop = Math.min(listRef.current.scrollTop, main.current.offsetTop - 14); } };
	const change = useCallback((fn)=>{ setPage(1); fn(); toTop(); }, []);
	const setFilter = useCallback((key, v)=>change(()=>setFilters((f)=>{ const to = { ...f }; if(v === null || v === undefined){ delete to[key]; }else{ to[key] = v; } return Object.keys(to).length ? to : NO_FILTERS; })), [change]);
	const onTag = useCallback((key, v)=>setFilter(key, key === 'place' && v && v.at !== undefined ? index.placeKeyOf(v.at) : v), [setFilter, index]);
	const clearAll = ()=>change(()=>{ setFilters(NO_FILTERS); setQuery(''); setScope('any'); setMode('contains'); });
	const search = useCallback((q)=>change(()=>{ setQuery(q); setSort(q.trim() ? 'match' : 'rich'); }), [change]);
	const goPage = useCallback((n, s)=>{ setPage(n); if(s && s !== size){ keep({ size: s }); } toTop(); }, [keep, size]);
	const open = useCallback((i)=>{ setPicked(i); setSheetOpen(true); }, []);
	const cardOf = (i)=>listRef.current && listRef.current.querySelector(cards ? `[data-row="${i}"] .adb-card-open` : `[data-row="${i}"] > button`);
	const close = ()=>{ const el = cardOf(picked); setSheetOpen(false); if(el){ el.focus({ preventScroll: true }); } };
	// 找相近的人:从全库里另起一份名单(原来的搜索与条件不叠加)
	const findNear = (key, v)=>{ setSheetOpen(false); change(()=>{ setFilters({ [key]: v }); setQuery(''); setSort('rich'); }); };

	const keys = useRef(null);
	keys.current = (e)=>{
		const page = listRef.current;
		if(!page || !page.offsetParent || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey){ return; }
		const elsewhere = inField(e.target) || (e.target.closest && e.target.closest('.ant-popover, .ant-modal, .ant-drawer, .ant-select-dropdown, [role="radiogroup"], .xq-segmented'));
		if(sheetOpen){
			if(e.key === 'Escape' && !(e.target.closest && e.target.closest('.ant-popover, .ant-modal, .ant-select-dropdown'))){ e.preventDefault(); close(); return; }
			const step = elsewhere ? 0 : (e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0));
			const to = step ? visible[visible.indexOf(picked) + step] : undefined;
			if(to !== undefined && visible.indexOf(picked) >= 0){ e.preventDefault(); setPicked(to); }
			return;
		}
		if(e.key === '/' && !inField(e.target)){ e.preventDefault(); if(searchRef.current){ searchRef.current.focus(); searchRef.current.select(); } return; }
		if(elsewhere){ return; }
		if(e.key === 'ArrowRight' && pageNow < pages){ e.preventDefault(); goPage(pageNow + 1); return; }
		if(e.key === 'ArrowLeft' && pageNow > 1){ e.preventDefault(); goPage(pageNow - 1); return; }
		const row = e.target.closest ? e.target.closest('[data-row]') : null;
		if((e.key === 'ArrowDown' || e.key === 'ArrowUp') && row && page.contains(row)){
			const to = visible[visible.indexOf(+row.getAttribute('data-row')) + (e.key === 'ArrowDown' ? 1 : -1) * (cards ? columns : 1)];
			const el = to === undefined ? null : cardOf(to);
			if(el){ e.preventDefault(); el.focus(); }
		}
	};
	useEffect(()=>{
		const on = (e)=>keys.current(e);
		window.addEventListener('keydown', on);
		return ()=>window.removeEventListener('keydown', on);
	}, []);

	const rowProps = { store, index, pillars, tech, original, lang, onOpen: open };
	const stampOf = (i)=>`${directoryReady ? 1 : 0}${palaceKey}${charted[i] ? '1' : ''}${calibreSignature(calibre)}`;
	const line = (i)=><PersonRow key={i} {...rowProps} i={i} active={i === current} stamp={stampOf(i)} />;
	const card = (i)=><PersonCard key={i} {...rowProps} i={i} active={i === current} stamp={stampOf(i)} brief={briefs.get(i)} filters={filters} onTag={onTag} calm={calm} />;
	const gridStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
	const block = (list)=>(cards ? <div className="adb-cards" style={gridStyle}>{list.map(card)}</div> : <ul>{list.map(line)}</ul>);
	const pending = (tech === 'bazi' || tech === 'ziwei') && left !== 0;
	const waiting = filterKeys.some((k)=>!index.ready(k));
	const sorts = searching ? [{ value: 'match', label: '最相关' }].concat(SORT_OPTIONS) : SORT_OPTIONS;
	const asked = searching ? query.trim() : '';
	const from = people.length ? (pageNow - 1) * size + 1 : 0;
	const form = { value: query, onChange: search, scope, onScope: (v)=>change(()=>setScope(v)), mode, onMode: (v)=>change(()=>setMode(v)), sort: sortNow, sorts, onSort: (v)=>{ setSort(v); goPage(1); }, busy, inputRef: searchRef };
	const sheet = picked === null ? null : (
		<PersonSheet store={store} index={index} pillars={pillars} calibre={calibre} i={picked} tech={sheetTech} onTech={setSheetTech} original={original} lang={lang}
			open={sheetOpen} onSave={onSave} onOpenIn={onOpenIn} onNear={findNear} onOpen={open} onClose={close} />
	);
	const head = <Masthead view={look} onView={(v)=>{ keep({ view: v }); toTop(); }} raw={raw} onRaw={(v)=>keep({ raw: v })} lang={lang} stats={statsOf(store.count, withBio, tagRows || null)} />;
	return (
		<Frame lang={lang} head={head} scroller={listRef} drawer={sheet} open={sheetOpen} onClose={close}
			left={<RollIndex store={store} tech={tech} onTech={setTech} index={index} view={railView} filters={filters} onFilter={setFilter} onClear={clearAll} dirty={!plain || scope !== 'any' || mode !== 'contains'} lang={lang} today={today} form={form} />}>
			<main className="adb-list" aria-label="名录" ref={main}>
				<div className="adb-now">
					<p aria-live="polite">
						{lang === 'en' && people.length === 1 ? '1 person' : (lang === 'zh' ? <span>共 <b>{nf(people.length)}</b> 位</span> : <span>{`${nf(people.length)} 位`}</span>)}
						{people.length ? <span>{`显示 ${nf(from)}–${nf(Math.min(people.length, pageNow * size))}`}</span> : null}
						{plain ? <button type="button" className="adb-link" onClick={()=>setFilter('birthday', today)}>{`今天生日 ${birthdays} 位`}</button> : null}
						{busy ? <span>还在翻简介…</span> : null}
						{pending ? <span>{`正在给全部的人推${tech === 'bazi' ? '四柱' : '命宫'}…`}</span> : null}
					</p>
					<label className="adb-size"><span>每页</span><Pick label="每页几位" options={PAGE_SIZES.map((n)=>({ value: +n, label: n }))} value={size} onPick={(n)=>goPage(1, n)} /></label>
					<span className="adb-flip">
						<button type="button" aria-label="上一页" disabled={pageNow <= 1} onClick={()=>goPage(pageNow - 1)}><XQIcon name="markLeft" /></button>
						<span className="adb-num">{lang === 'zh' ? `第 ${nf(pageNow)} / ${nf(pages)} 页` : `${nf(pageNow)} / ${nf(pages)}`}</span>
						<button type="button" aria-label="下一页" disabled={pageNow >= pages} onClick={()=>goPage(pageNow + 1)}><XQIcon name="markRight" /></button>
					</span>
				</div>
				{asked || filterKeys.length ? (
					<div className="adb-terms">
						{asked ? <button type="button" className="adb-term" onClick={()=>search('')} aria-label="去掉搜索词"><small>关键词</small><span className={EN_KEEP_CLASS}>{asked}</span><XQIcon name="close" /></button> : null}
						{filterKeys.map((k)=>(<button key={k} type="button" className="adb-term" onClick={()=>setFilter(k, null)} aria-label={`去掉这一条：${filterLabel(k, filters[k])}`}><small data-horosa-i18n={filterScope(k)}>{filterLabel(k, filters[k])}</small><span data-horosa-i18n={filterScope(k)}>{filterText(k, filters[k], { index, lang })}</span><XQIcon name="close" /></button>))}
					</div>
				) : null}
				<div ref={plate} className={cards ? 'adb-plate' : 'adb-plate is-list'}>
					{cards || !rows.length ? null : <ListHead tech={tech} lang={lang} />}
					{waiting ? <div className="adb-loading"><XQSpin /><p>正在按新的排盘设置重推，稍等…</p></div> : busy && !rows.length ? <div className="adb-loading"><XQSpin /></div> : rows.length ? (drawn ? block(rows) : <div className="adb-cards" style={gridStyle}><CardBones count={columns * 2} /></div>) : (
						<div className="adb-none-found">
							<p>没有合得上的人。</p>
							<XQButton onClick={clearAll}>清空全部筛选</XQButton>
						</div>
					)}
				</div>
				<ListPager total={people.length} page={pageNow} size={size} onChange={goPage} />
			</main>
		</Frame>
	);
}

// 库还在打开(或没打开):三栏照样摆着,中栏放占位卡片与进度
function Opening({ error, progress, retry }){
	const lang = uiLang(useUiScriptMode());
	const { view } = readView();
	const none = ()=>{};
	return (
		<Frame lang={lang}
			head={<Masthead view={view} onView={none} onRaw={none} lang={lang} stats={statsOf(null, null, null)} disabled />}
			left={<RollIndex tech="astro" onTech={none} filters={NO_FILTERS} onFilter={none} onClear={none} lang={lang} form={{ scope: 'any', mode: 'contains', sort: 'rich', sorts: SORT_OPTIONS, onChange: none, onScope: none, onMode: none, onSort: none }} />}>
			<main className="adb-list" aria-label="名录">
				{error ? (
					<div className="adb-none-found"><p>{`名人库没有打开：${error}`}</p><XQButton onClick={retry}>再试一次</XQButton></div>
				) : (<>
					<div className="adb-now"><p>正在打开近六万人的出生资料</p><span className="adb-progress" role="progressbar" aria-label="打开名人库" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress * 100)}><i style={{ transform: `scaleX(${Math.max(0.03, progress)})` }} /></span></div>
					<div className="adb-plate"><div className="adb-cards is-opening"><CardBones count={6} /></div></div>
				</>)}
			</main>
		</Frame>
	);
}

export default function CelebrityRoll({ onSave, onOpenIn }){
	const { store, error, progress, retry } = useStore();
	return store ? <Roll store={store} onSave={onSave} onOpenIn={onOpenIn} /> : <Opening error={error} progress={progress} retry={retry} />;
}
