import React from 'react';
import { XQInput, XQSelect } from '../xq-ui';
import XQIcon from '../xq-icons';
import { claimFilterKey, rateNeedsReview, runConclusive } from '../../utils/verify/claimDraft';
import { claimStatus } from '../../utils/verify/verdictWords';
import { ClaimTitle } from './VerifySentence';
import { sentenceSpans } from '../../utils/recordStoreNotice';
import { matchesUserQuery } from '../../utils/scriptMode';

// 「验证」页左栏:断语库(一条都没有时也在,空表照样看得出这里放什么)。
//   · 每条两行:断语、状态(未验 / 支持 / 没差别 / 相反……)与出处;状态前的小圆点只是辅助,字本身写清楚(WCAG 1.4.1);
//   · 次序稳定:缺省按新建的先后(改名、运行都不让条目跳位 —— 正在看的那条不会从手底下溜走);另可按最近运行 / 按名字排;
//   · 搜:按名字、原句、出处书名找;四组结论各一枚小签(带条数),点了只看那一组;下面一行选次序。按结论分四组 —— 支持 · 没碰到反例 · 没支持(有反例 / 没差别 / 相反)·
//     还没结论(人数不够 / 只试了一部分 / 没跑过);到六条、有两组以上才分组写组头。「支持」与「没碰到反例」不并组:
//     前者是比较两组 / 占几成的统计检验过了门槛,后者是「是否全都」没找到反例 —— 两种问法的支持不是一回事;
//   · 可收起成一条窄边(只留展开与新写一句),给句子与结果让出地方;
//   · 底部写库级的多重比较提醒(跑过几次完整检验 —— 旧版里跑出过结论的也算 —— 几次支持、全都无效时也预计有几次碰巧支持);
//   · 键盘:整张列表只占一个 Tab 停顿,↑ ↓ / Home / End 在条目间走(macOS 邮件、备忘录的侧栏同款)。
const GROUP_FROM = 6;   // 断语到这么多条才分组
const SORTS = [{ value: 'created', label: '新建的在前' }, { value: 'run', label: '最近运行的在前' }, { value: 'title', label: '按名字' }];
// 按结论分的四组(组的次序 = 显示次序);每条断语落在哪一组只看最近一次运行的结论键
export const CLAIM_GROUPS = Object.freeze([
	{ key: 'holds', label: '支持', has: ['holds'] },
	{ key: 'unrefuted', label: '没碰到反例', has: ['unrefuted'] },
	{ key: 'fail', label: '没支持', has: ['refuted', 'not_supported'] },
	{ key: 'open', label: '还没结论', has: ['insufficient', 'partial', 'none'] },
]);
export function claimGroup(c){ const k = claimFilterKey(c); return (CLAIM_GROUPS.find((g)=>g.has.indexOf(k) >= 0) || CLAIM_GROUPS[CLAIM_GROUPS.length - 1]).key; }

export function sortClaims(list, how){
	const out = list.slice();
	if(how === 'run'){ return out.sort((a, b)=>((b.lastRun && b.lastRun.at) || 0) - ((a.lastRun && a.lastRun.at) || 0) || b.createdAt - a.createdAt); }
	if(how === 'title'){ return out.sort((a, b)=>`${a.title}`.localeCompare(`${b.title}`, 'zh-Hans-CN') || b.createdAt - a.createdAt); }
	return out.sort((a, b)=>b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
}
// 检索词按界面简繁同一套比(繁体界面里照屏幕输入繁体也找得到简体存的名字)
export function matchClaim(c, query){
	const t = `${query || ''}`.trim();
	if(!t){ return true; }
	return [c.title, c.quote, c.source && c.source.title, c.source && c.source.chapterTitle].some((x)=>matchesUserQuery(`${x || ''}`, t));
}
// 库级多重比较:每次完整检验按自己的门槛判,全库里纯属偶然也预计有 Σ门槛 次显著(多重比较的错误发现问题讲的就是这件事)。
//   数的是带检验的每一条命题(一条断语里写了几条就算几次;门槛用这一条实际用的、多条时校正过的那个);只数能下结论的那次
//   (试跑 / 中途停下 / 没跑全 / 盘没起出来的都不算);旧版里跑出过结论的也算 —— 看了结果再改出新版,每一版都是一次检验
//   (「分叉路径」、研究者自由度);
//   回收站里的也算:删掉没过的检验不会让做过的检验变少(「抽屉问题」)
export function libraryStats(claims, trash){
	let tested = 0; let holds = 0; let expected = 0; let fromVersions = 0; let fromTrash = 0;
	const count = (run, isVersion, isTrash)=>{
		if(!run || !runConclusive(run)){ return; }
		(run.statements || []).forEach((st)=>{
			if(!st || st.kind === 'implication' || st.verdict === 'insufficient'){ return; }
			tested += 1; if(isVersion){ fromVersions += 1; } if(isTrash){ fromTrash += 1; }
			if(st.verdict === 'holds'){ holds += 1; }
			const th = Number(st.threshold); const a = Number(st.params && st.params.alpha);
			expected += Number.isFinite(th) && th > 0 ? th : (Number.isFinite(a) ? a : 0.01);
		});
	};
	const each = (c, isTrash)=>{ count(c.lastRun, false, isTrash); (c.versions || []).forEach((v)=>count(v.lastRun, true, isTrash)); };
	claims.forEach((c)=>each(c, false));
	(trash || []).forEach((t)=>each(t.entry || t, true));
	return { tested, holds, expected, fromVersions, fromTrash };
}
export const fmtBytes = (n)=>(n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export default function VerifyList({ claims, trash, curId, onPick, onCreate, collapsed, onToggle, runningId, draftIds, clearToken = 0, trashCount = 0, onOpenTrash, onImport, storageBytes = 0, storageWarn = false }){
	const [query, setQuery] = React.useState('');
	const [sort, setSort] = React.useState('created');
	const [filter, setFilter] = React.useState('');
	// 新建 / 打开某一条时清掉搜索与筛选(新建的那条不在筛出的结果里,就像没建成)
	React.useEffect(()=>{ if(clearToken){ setQuery(''); setFilter(''); } }, [clearToken]);
	const sorted = React.useMemo(()=>sortClaims(claims, sort), [claims, sort]);
	// 断语多了才按结论分组排(几条的时候照选的次序排就好,不写组头);键盘 ↑ ↓ 的次序与屏幕上一致
	const hits = sorted.filter((c)=>(!filter || claimGroup(c) === filter) && matchClaim(c, query));
	const grouped = claims.length >= GROUP_FROM;
	const shown = grouped ? CLAIM_GROUPS.reduce((acc, g)=>acc.concat(hits.filter((c)=>claimGroup(c) === g.key)), []) : hits;
	const shownCounts = {}; shown.forEach((c)=>{ const k = claimGroup(c); shownCounts[k] = (shownCounts[k] || 0) + 1; });
	const lib = React.useMemo(()=>libraryStats(claims, trash), [claims, trash]);
	const counts = React.useMemo(()=>{ const o = {}; claims.forEach((c)=>{ const k = claimGroup(c); o[k] = (o[k] || 0) + 1; }); return o; }, [claims]);
	const listRef = React.useRef(null);
	// 正在看的那条换了组(跑完结论变了)或从别处打开:滚到看得见(不抢焦点)
	const curGroup = (()=>{ const c = claims.find((x)=>x.id === curId); return c ? claimGroup(c) : ''; })();
	React.useEffect(()=>{ const b = listRef.current && listRef.current.querySelector(`[data-claim-id="${curId}"]`); if(b && typeof b.scrollIntoView === 'function'){ b.scrollIntoView({ block: 'nearest' }); } }, [curId, curGroup, collapsed]);
	// ↑ ↓ / Home / End:在条目间走并打开那一条(只有当前那条在 Tab 序列里)
	const onListKey = (e)=>{
		if(!shown.length || e.metaKey || e.ctrlKey || e.altKey){ return; }
		const i = Math.max(0, shown.findIndex((c)=>c.id === curId));
		let j = -1;
		if(e.key === 'ArrowDown'){ j = Math.min(shown.length - 1, i + 1); }
		else if(e.key === 'ArrowUp'){ j = Math.max(0, i - 1); }
		else if(e.key === 'Home'){ j = 0; }
		else if(e.key === 'End'){ j = shown.length - 1; }
		if(j < 0){ return; }
		e.preventDefault();
		onPick(shown[j].id);
		setTimeout(()=>{ const b = listRef.current && listRef.current.querySelector(`[data-claim-id="${shown[j].id}"]`); if(b){ b.focus(); b.scrollIntoView({ block: 'nearest' }); } }, 0);
	};
	const tabId = shown.some((c)=>c.id === curId) ? curId : (shown[0] || {}).id;
	const groupCount = CLAIM_GROUPS.filter((g)=>shownCounts[g.key]).length;
	if(collapsed){
		return (
			<aside className="verify-list is-collapsed" aria-label="断语库（已收起）">
				<button type="button" className="verify-icon-btn" onClick={onToggle} aria-expanded="false" aria-label={`展开断语库（${claims.length} 条）`} title="展开断语库"><XQIcon name="sidebar" /></button>
				<button type="button" className="verify-icon-btn" onClick={onCreate} aria-label="写新的一句" title="写新的一句"><XQIcon name="plus" /></button>
			</aside>
		);
	}
	const chip = (on, label, n, act)=><button key={label} type="button" className="verify-chip" aria-pressed={on} onClick={act}><span>{label}</span><small>{n}</small></button>;
	return (
		<aside className="verify-list" aria-label="断语库">
			<div className="verify-list-head">
				<h2 className="verify-list-h">断语库</h2><span>{claims.length}</span>
				<button type="button" className="verify-icon-btn" onClick={onToggle} aria-expanded="true" aria-label="收起断语库" title="收起断语库"><XQIcon name="sidebar" /></button>
			</div>
			<button type="button" className="verify-new" onClick={onCreate} aria-pressed={!curId}><XQIcon name="plus" />写新的一句</button>
			<XQInput allowClear value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="搜名字、原句、书名" aria-label="搜断语（名字、原句、书名）" prefix={<XQIcon name="search" />} />
			<div className="verify-chips" role="group" aria-label="只看哪些">{chip(!filter, '全部', claims.length, ()=>setFilter(''))}{CLAIM_GROUPS.map((g)=>chip(filter === g.key, g.label, counts[g.key] || 0, ()=>setFilter(filter === g.key ? '' : g.key)))}</div>
			<div className="verify-sort"><span>排序</span><XQSelect size="small" value={sort} onChange={setSort} options={SORTS} aria-label="怎么排" /></div>
			<ul ref={listRef} onKeyDown={onListKey} className={shown.length ? '' : 'is-empty'}>
				{shown.map((c, i)=>{
					const g = claimGroup(c);
					const head = grouped && groupCount > 1 && (i === 0 || claimGroup(shown[i - 1]) !== g) ? CLAIM_GROUPS.find((x)=>x.key === g) : null;
					const st = c.claim && c.claim.statements && c.claim.statements[0];
					const flags = [draftIds && draftIds.has(c.id) ? '有改动没存' : '', rateNeedsReview(st) ? '问法待复核' : '', c.importedAt ? '导入' : ''].filter(Boolean);
					const status = claimStatus(c);
					const run = c.id === runningId;
					return (
						<React.Fragment key={c.id}>
							{head ? <li className="verify-group-h" aria-hidden="true">{head.label} · {shownCounts[head.key] || 0}</li> : null}
							<li><button type="button" data-claim-id={c.id} tabIndex={c.id === tabId ? 0 : -1} className={`verify-item${c.id === curId ? ' is-on' : ''}`} aria-current={c.id === curId ? 'true' : undefined} onClick={()=>onPick(c.id)}>
								{/* 组头只是给眼睛看的(aria-hidden);读屏在每组第一条前面念一句组名与条数,听得出分组边界 */}
								{head ? <span className="verify-sr-only">{head.label}组，{shownCounts[head.key] || 0} 条：</span> : null}
								<span className="verify-item-title"><ClaimTitle title={c.title} /></span>
								<span className="verify-item-meta"><i className={`verify-mark is-${run ? 'run' : status.tone}${!run && status.key === 'none' ? ' is-open' : ''}`} aria-hidden="true" /><span>{run ? '正在运行…' : status.text}</span>{c.source ? <span className="horosa-script-keep">《{c.source.title}》</span> : null}</span>
								{flags.length ? <span className="verify-item-flags">{flags.map((f)=><span key={f}>{f}</span>)}</span> : null}
							</button></li>
						</React.Fragment>
					);
				})}
			</ul>
			{claims.length ? null : <p className="verify-empty-hint">还没有断语。</p>}
			{claims.length && !shown.length ? <p className="verify-empty-hint"><span>没有符合的断语。</span><button type="button" className="verify-link" onClick={()=>{ setQuery(''); setFilter(''); }}>看全部</button></p> : null}
			{lib.tested ? <p className="verify-library">{sentenceSpans([`跑过 ${lib.tested} 次完整检验（旧版与回收站里的也算），${lib.holds} 次支持。`, lib.expected < 1 ? '就算全都无效，也预计有不到 1 次碰巧支持。' : `就算全都无效，也预计约有 ${lib.expected.toFixed(1)} 次碰巧支持。`])}</p> : null}
			<div className="verify-list-foot">
				{onImport ? <button type="button" className="verify-foot-btn" onClick={onImport}><XQIcon name="import" /><span>导入…</span></button> : null}
				{onOpenTrash ? <button type="button" className="verify-foot-btn" onClick={onOpenTrash}><XQIcon name="delete" /><span>回收站{trashCount ? ` ${trashCount}` : ''}</span></button> : null}
				{storageBytes ? <span className={storageWarn ? 'is-warn' : ''} title="断语库、没存的改动、回收站一共占的本机存储">{storageWarn ? '本机存储快满了 · ' : ''}占用 {fmtBytes(storageBytes)}</span> : null}
			</div>
		</aside>
	);
}
