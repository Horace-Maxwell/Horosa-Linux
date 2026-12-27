import React from 'react';
import { message, Modal } from 'antd';
import { XQButton, XQInput, XQDrawer, XQModal, XQCheckbox, SIDE_COLLAPSE_STORE_KEY, XQDropdown } from '../xq-ui';
import XQIcon from '../xq-icons';
import * as K from '../../../headless/verifyKernel';
import { listClaims, saveClaim, lockClaim, saveClaimRun, removeClaim, replaceClaim, subscribeClaims, claimFingerprint, earlierDifferentVerdict, settingsDiff, newClaimId, validClaimId, VERIFY_CLAIMS_MAX,
	listTrash, restoreFromTrash, purgeTrash, emptyTrash, duplicateClaim, getDraft, putDraft, dropDraft, listDrafts, verifyStorageBytes, VERIFY_STORE_WARN_BYTES,
	trashIfUntouched, madeIsUntouched, swapCurrentWithVersion, versionKey, trashEvictionFor, pruneDrafts, migrateSettingsSeen, exportableEntry, exportableRun, runsWithoutDetailsByReason, whenRunDetailsReady, TRASH_MAX } from '../../utils/verify/verifyStore';
import { mergeClaimEntries, mergeGain } from '../../utils/verify/claimMerge';
import { runClaimInApp } from '../../utils/verify/appRunner';
import { draftFromQuote, claimStatements, emptyPredicates, misfitPredicates, withExcludedMany, excludedWhoText, excludeLine, excludedKeys, verdictLabel, castBlocked, claimShapeError, rateCondition, claimVerdictText, runConclusive, DEFAULT_CLAIM_TITLE } from '../../utils/verify/claimDraft';
import { predKind } from '../../utils/verify/claimText';
import { exampleClaim, sameQuestion } from '../../utils/verify/claimExamples';
import { headlineOf } from '../../utils/verify/verdictWords';
import { casesFromMyCharts, pickMyCharts, casesToJsonl } from '../../utils/verify/myCharts';
import { certificateMatchesClaim, certificateIntegrity, runFromCertificate } from '../../utils/verify/certMatch';
import { takePendingVerifyOpen, VERIFY_OPEN_EVENT } from '../../utils/verify/verifyNav';
import { emptyUndo, undoPush, undoTake, redoTake, undoTakeEntry } from '../../utils/verify/draftHistory';
import { listAnalysisTechniqueOptions } from '../../utils/aiAnalysisContext';
import { requestOpenDianjiAt } from '../../utils/dianjiCiteLinks';
import { getWorkspaceUi } from '../../utils/aiTools/workspaceBridge';
import { downloadTextFile, describeSaveResult } from '../../utils/fileSave';
import { sentenceSpans } from '../../utils/recordStoreNotice';
import { copyTextSmart } from '../../utils/clipboardText';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { safeJsonParseFromStorage, safeJsonStringifyToStorage } from '../../utils/safeStorage';
import VerifyResults, { withRateCond, Fold } from './VerifyResults';
import VerifyList from './VerifyList';
import { Examples, BlankResult } from './VerifyHome';
import VerifyComposer, { firstStatement, altOfStatement, alphaOf, alphaLabel, ALPHA_OPTIONS, sampleTextOf, claimWithKind } from './VerifyComposer';
import { titleOf, titleParts, wordsOf, changesOf, readGroup, groupTitle, clueStatus } from './verifyGroup';
import { RunDots } from './VerifyFigure';
import { TitleEdit } from './VerifyForms';
import { DotLine } from './VerifySentence';
import { readTextFile } from '../../utils/decodeText';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';

// 「验证」页:把一句断语写成一句能机械判定的话,放到一批真人身上数一数,结果可复核。三栏:
//   左 = 断语库(VerifyList);中 = 提问台(两张选项表 + 样本与问法 + 整句与运行,VerifyComposer)与结果(结论、图、判据写准没有、分组,VerifyResults);
//   右 = 依据:前提、检验细节、怎么算的、锁定与留档、别人怎么复核。页窄时右栏接在结果下面。
//   还没存下的那一句(新写一句)与断语页是同一张提问台。命题文件(JSON)、凭据、旧版留档、复制、导入导出、删除 → 右上角「⋯」。
// 保存:还没锁定的断语改一步存一步(macOS 文档应用的自动存储);已锁定的,改动先存成写盘的「待定新版」(重开软件还在),
//   点「保存」才生成新版 —— 看过完整结论之后再改,要写一句为什么改(记在留档的那一版上)。Ctrl+S 保存、Ctrl+Enter 运行。
// 撤销:本页一个撤销栈,改命题、放弃、排除、删除、改名、新建都记一步,Ctrl+Z / Ctrl+Shift+Z(桌面应用撤销 / 重做的通行规范);提示里的「撤销」撤的是那一件。
// 锁定 = 运行留档:第一次完整运行(或导出给命令行)前记下命题指纹与时刻;之后再改命题,旧版连同结果留档、新版重新锁定 ——
//   「看了结果再改断语」在记录里看得出来。试跑不锁定(只看判据写得对不对、看不到结论,调判据不算「看了结果再改」:盲分析的做法)。
// 它不是开放科学意义上的预注册(那要求看结果之前在第三方登记、带不可改的时间戳),界面不这么叫。

const TRIAL_N = 60;
const NARROW_W = 880;   // 本页比这窄时断语库自动收起(量本页容器,不用视口宽 ÷ 缩放)
const ASIDE_W = 1360;   // 本页够这么宽才单开右栏,不够就接在结果下面
const MID_W = 1540;     // 有右栏但不到这么宽:左右两栏各收窄一点,让出地方给两张选项表
// 导出文件名:断语名去掉文件名里不能用的字符(「别人怎么复核」里写的命令与真导出的文件同名)
const fileBase = (title, fallback)=>`${`${title || fallback}`.replace(/[\\/:*?"<>|「」]/g, '').slice(0, 40) || fallback}`;
// 终端里的文件名整个加引号:自动起的断语名带空格与箭头,不加就被拆成几段、找不到文件
export const shellName = (base)=>`'${`${base}.claim.json`.replace(/'/g, "'\\''")}'`;
// 指纹每 8 位空一格(照着念、照着比都不串行)
const fpGroups = (fp)=>`${fp || ''}`.replace(/(.{8})/g, '$1 ').trim();
const fmtFull = (t)=>new Date(Number(t)).toLocaleString('zh-CN', { hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const COLLAPSE_KEY = 'verify-list';
const SESSION_START = Date.now();

const fmtTime = (t)=>new Date(Number(t)).toLocaleString('zh-CN', { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
// 「⋯」菜单里导入那一项的名字(提示里指路照它写,与菜单同一份)
const IMPORT_MENU_LABEL = '导入凭据 / 命题文件 / 整条断语…';
const STORE_FAIL = '本机存储写不进（多半是存储快满了：到命盘列表「数据管理 ▾」›「存储健康」看哪里占得多）';
// 放进回收站会把最早删的那条挤掉(= 永久删除)时的说法:删除确认框与撤销 / 重做的确认框同一句
const evictionText = (evict)=>`回收站已满 ${TRASH_MAX} 条：这次会把最早删的「${quoteInner((evict.entry.title || '').slice(0, 20))}」永久清掉（找不回来，全量备份里有的除外）。`;
// 嵌在直角引号里的名字自己带着直角引号(「新建「新的断语」」)时,里面那层改成『』
function quoteInner(t){ return `${t || ''}`.replace(/「/g, '『').replace(/」/g, '』'); }
// 随整条断语从文件导入的:断语记导入时刻,本机没有的那几次运行标「导入」(在别的电脑上跑的)。
// 本机库里同一条已有的那次(按运行时刻认:当前版、旧版留档的结果与运行记录)是这台电脑跑的 —— 从这里导出、带回来的,不标;
// 本机那次本来就标着「导入」的照标。local = 本机库里同一个编号的那一条(没有就全标)
function markImported(entry, at, local){
	const mine = new Set(); const mineImported = new Set();
	const note = (r, flag)=>{ if(r && typeof r === 'object' && Number.isFinite(r.at)){ mine.add(r.at); if(flag && r.imported === true){ mineImported.add(r.at); } } };
	if(local && typeof local === 'object'){
		[local].concat(Array.isArray(local.versions) ? local.versions : []).forEach((x)=>{
			if(!x || typeof x !== 'object'){ return; }
			note(x.lastRun, true);
			(Array.isArray(x.runLog) ? x.runLog : []).forEach((l)=>note(l, false));
		});
	}
	const tag = (r)=>(r && typeof r === 'object' && (!mine.has(r.at) || mineImported.has(r.at)) ? { ...r, imported: true } : r);
	return { ...entry, importedAt: at, lastRun: tag(entry.lastRun), versions: (Array.isArray(entry.versions) ? entry.versions : []).map((v)=>(v && typeof v === 'object' ? { ...v, lastRun: tag(v.lastRun) } : v)) };
}

// 本机这条里没带上逐例明细的运行(暂时读不出来 / 不在这台电脑上 / 还没读出来)中,文件里也带着同一次(同一时刻)的那几次,按原因分开数
// (从文件并入前查:这几次分不清该留哪一份 —— 文件里那份可能去掉了人名)
function bareRunsAlsoInFile(local, incoming){
	const runsOf = (e)=>[e && e.lastRun].concat(((e && e.versions) || []).map((v)=>v && v.lastRun)).filter((r)=>r && typeof r === 'object' && Number.isFinite(r.at));
	const inAts = new Set(runsOf(incoming).map((r)=>r.at));
	const pick = (r)=>(r && inAts.has(r.at) ? r : null);
	return runsWithoutDetailsByReason({ lastRun: pick(local && local.lastRun), versions: ((local && local.versions) || []).map((v)=>({ lastRun: pick(v && v.lastRun) })) });
}

// 剩余时间:按已算的例的平均耗时估(前 5 例、头两秒不估:那时把装载技法的时间也算在每一例头上,会虚报成几分钟)
function eta(p, startedAt){
	if(!p || !p.total || p.done < 5 || !startedAt || Date.now() - startedAt < 2000){ return ''; }
	const ms = ((Date.now() - startedAt) / p.done) * (p.total - p.done);
	return ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} 秒` : `${Math.round(ms / 60000)} 分钟`;
}
// 过了一会儿还没起出第一张盘:说一声在等什么(计算服务刚启动时要等;没开时要等满一分钟左右才报)
function SlowStart(){
	const [show, setShow] = React.useState(false);
	React.useEffect(()=>{ const t = setTimeout(()=>setShow(true), 6000); return ()=>clearTimeout(t); }, []);
	return show ? <p className="verify-hint is-center" role="status">{sentenceSpans(['还没起出第一张盘：本机计算服务可能正在启动，再等等。', '等上一两分钟还是这样，会停下来说明原因。'])}</p> : null;
}
// 焦点在打字的地方时,Ctrl+Z 归那个输入框自己的撤销(复选框、单选、按钮不算打字)
const TEXT_INPUT = /^(text|search|number|email|url|tel|password)$/;
const isTyping = (el)=>!!(el && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && TEXT_INPUT.test(el.type || 'text'))));

// 收起断语库这一选择照全站左栏的惯例记住(SIDE_COLLAPSE_STORE_KEY,一键多页)
const readCollapsed = ()=>{ const m = safeJsonParseFromStorage(SIDE_COLLAPSE_STORE_KEY); return !!(m && typeof m === 'object' && m[COLLAPSE_KEY] === true); };
const writeCollapsed = (v)=>{ const m = safeJsonParseFromStorage(SIDE_COLLAPSE_STORE_KEY); const map = m && typeof m === 'object' && !Array.isArray(m) ? { ...m } : {}; map[COLLAPSE_KEY] = !!v; safeJsonStringifyToStorage(SIDE_COLLAPSE_STORE_KEY, map); };
// 本页在不在前台:所在页签切走后整页藏起(只冻结不卸载)—— 藏起的祖先、或真浏览器里根节点没有盒子(测试环境没有排版,不按这一条判)
function pageInFront(root){
	if(root.closest && root.closest('.ant-tabs-tabpane-hidden, [aria-hidden="true"], [hidden]')){ return false; }
	const laidOut = document.documentElement.getClientRects().length > 0;
	return !(laidOut && root.getClientRects().length === 0);
}
// 选一个文件读成文字(临时建文件框;菜单项用键盘回车也走得到)
function pickJsonFile(onText){
	const input = document.createElement('input');
	input.type = 'file';
	input.accept = 'application/json,.json';
	input.onchange = (e)=>{ const f = e.target.files && e.target.files[0]; if(!f){ return; } readTextFile(f, (text)=>onText(text, f.name, Number(f.lastModified) || 0)); };
	input.click();
}

export default function VerifyMain(){
	const rootRef = React.useRef(null);
	const [claims, setClaims] = React.useState(()=>listClaims());
	const [trash, setTrash] = React.useState(()=>listTrash());
	const [draftIds, setDraftIds] = React.useState(()=>new Set(listDrafts().map((d)=>d.id)));
	const refreshStores = React.useCallback(()=>{ setClaims(listClaims()); setTrash(listTrash()); setDraftIds(new Set(listDrafts().map((d)=>d.id))); }, []);
	React.useEffect(()=>subscribeClaims(refreshStores), [refreshStores]);
	// 打开本页时:早先存在断语里的排盘设置搬到统一的那一把(去掉地点);没锁定的断语带着的草稿清掉(没锁定的改一步存一步)
	React.useEffect(()=>{ try{ migrateSettingsSeen(); pruneDrafts(); }catch(e){ /* 搬不了下次再搬 */ } refreshStores(); }, [refreshStores]);
	const [curId, setCurIdRaw] = React.useState(()=>(listClaims()[0] || {}).id || '');
	// 首页那句还没存的话:库里一条都没有时整页是它;有断语时点左栏「+」回到它。打开任何一条断语就离开首页
	const [homeOpen, setHomeOpen] = React.useState(false);
	const [homeClaim, setHomeClaim] = React.useState(()=>draftFromQuote({}));
	const setCurId = React.useCallback((id)=>{ setHomeOpen(false); setCurIdRaw(id); }, []);
	const [draft, setDraftState] = React.useState(()=>{ const d = getDraft(curId); return d ? d.claim : null; });   // 已锁定断语没存的改动(写盘)
	const [draftMeta, setDraftMeta] = React.useState(()=>getDraft(curId));
	const undoRef = React.useRef(emptyUndo());
	const [, setUndoTick] = React.useState(0);
	const [jsonOpen, setJsonOpen] = React.useState(false);
	const [jsonText, setJsonText] = React.useState('');
	const [jsonErr, setJsonErr] = React.useState('');
	const [jsonBase, setJsonBase] = React.useState('');
	const [versionsOpen, setVersionsOpen] = React.useState(false);
	const [viewVersion, setViewVersion] = React.useState(-1);
	const [trashOpen, setTrashOpen] = React.useState(false);
	const [collapsedPref, setCollapsedPref] = React.useState(readCollapsed);
	const [expandedNarrow, setExpandedNarrow] = React.useState(false);
	const [width, setWidth] = React.useState(0);
	const [progress, setProgress] = React.useState(null);
	const [runningId, setRunningId] = React.useState('');
	const runningIdRef = React.useRef('');
	runningIdRef.current = runningId;
	const [stopping, setStopping] = React.useState(false);
	const [failedRuns, setFailedRuns] = React.useState({});   // 这次盘没起出来的运行(不存;只在本页显示到下一次运行)
	const [unsavedRuns, setUnsavedRuns] = React.useState({}); // 跑完了却存不下的(存储满了 / 命题跑的时候改了):照样显示、可导出,到下一次运行为止
	const [exDlg, setExDlg] = React.useState(null);          // 排除哪几例(问理由)
	const [exReason, setExReason] = React.useState('');
	const [reasonDlg, setReasonDlg] = React.useState(null);  // 改已锁定、看过结论的命题:问为什么改 { then, reason }
	const [exportDlg, setExportDlg] = React.useState(null);  // 整条导出:带不带人名 { strip }
	const [importDup, setImportDup] = React.useState(null);  // 导入的整条断语库里已有同一条:并入 / 另建副本 { incoming, title }
	const [announce, setAnnounceText] = React.useState('');
	const [moreOpen, setMoreOpen] = React.useState(false);
	const [importNoteOpen, setImportNoteOpen] = React.useState(false);   // 「导入」徽标点开的说明(键盘 / 读屏也够得着,不只靠悬停提示)
	const [clearToken, setClearToken] = React.useState(0);
	const abortRef = React.useRef(null);
	const runSeq = React.useRef(0);
	const mergeSeq = React.useRef(0);   // 整条导入「并入」:等明细时又点了一次,只认最近那一次
	const runStart = React.useRef(0);
	const lastDecile = React.useRef(-1);
	const headingRef = React.useRef(null);
	const [benchOpen, setBenchOpen] = React.useState(null);   // 两张选项表开着没有(手动开合过的才记;没动过按「有没有结果」定)
	const [defsTick, setDefsTick] = React.useState(0);
	const moreBtnRef = React.useRef(null);
	const versionsOpenerRef = React.useRef(null);   // 旧版留档抽屉是从哪个按钮打开的(关掉后焦点还给它)
	const curIdRef = React.useRef(curId);
	curIdRef.current = curId;
	const deletedRef = React.useRef(new Set());
	// 播报:先清空再写(同一句连说两次时第二次也念)
	const aliveRef = React.useRef(true);
	React.useEffect(()=>()=>{ aliveRef.current = false; }, []);
	const setAnnounce = React.useCallback((text)=>{ setAnnounceText(''); setTimeout(()=>{ if(aliveRef.current){ setAnnounceText(text); } }, 40); }, []);
	// 提示条同时写进本页的播报区(antd 的提示条读屏不念)
	const notify = React.useCallback((type, text, opts)=>{ (message[type] || message.info)(opts && opts.content ? { content: opts.content, key: opts.key, duration: opts.duration || 8 } : text); setAnnounce(text); }, [setAnnounce]);
	// 离开本页(卸载)时停下在跑的运行
	React.useEffect(()=>()=>{ runSeq.current += 1; if(abortRef.current){ abortRef.current.abort(); } }, []);
	// 本页多宽:窄了断语库自动收起(1.8 倍缩放 / 小窗口下主列放得下)
	React.useEffect(()=>{
		const el = rootRef.current;
		if(!el){ return undefined; }
		setWidth(el.clientWidth);
		const ro = createDeferredResizeObserver(()=>{ if(rootRef.current){ setWidth(rootRef.current.clientWidth); } });
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	const narrow = width > 0 && width < NARROW_W;
	const collapsed = narrow ? !expandedNarrow : collapsedPref;
	const wide = width === 0 || width >= ASIDE_W;
	const mid = wide && width > 0 && width < MID_W;
	// 左右两栏一样宽、中间占整页的 61.8%(两侧各 19.1%,与 verifyTheme.less 的 clamp 同一组数);
	// 一张选项表分得多宽:不到 430 少写一列,不到 400 两张上下叠
	const side = Math.max(272, Math.min(400, width * 0.191));
	const panelW = width ? (width - (collapsed ? 44 : (wide ? side : 244)) - (wide ? side : 0) - 44) / 2 : 999;
	const layoutClass = `${wide ? ' is-wide' : ''}${mid ? ' is-mid' : ''}${panelW < 400 ? ' is-stack' : (panelW < 430 ? ' is-tight' : '')}`;
	const toggleCollapsed = ()=>{ if(narrow){ setExpandedNarrow((v)=>!v); return; } const v = !collapsedPref; setCollapsedPref(v); writeCollapsed(v); };
	const techOptions = React.useMemo(()=>listAnalysisTechniqueOptions(), []);
	const techName = React.useCallback((k)=>(techOptions.find((o)=>o.value === k) || {}).label || k, [techOptions]);
	const cur = claims.find((c)=>c.id === curId) || null;
	const atHome = homeOpen || !cur;
	// 没锁定的断语改了、还没写盘的那一份:停手 300 毫秒才写(打一个字就整库重写一遍太重);换一条、运行、导出、撤销、离开本页前先写
	const [pending, setPending] = React.useState(null);
	const pendingRef = React.useRef(null);
	const pendingTimer = React.useRef(0);
	// 待定新版只对已锁定的断语有意义(恢复备份带回来、断语之后又解了锁的那种草稿不认)
	const lockedDraft = cur && cur.locked ? draft : null;
	const claim = lockedDraft || (pending && cur && pending.id === cur.id ? pending.body : (cur ? cur.claim : null));
	const bodyNow = atHome ? homeClaim : claim;   // 提问台上现在这一份(还没存下的那句,或打开着的这一条)
	// 换一条 = 取那一条写盘的草稿
	React.useEffect(()=>{ setBenchOpen(null); const d = getDraft(curId); setDraftState(d ? d.claim : null); setDraftMeta(d); setJsonErr(''); setJsonOpen(false); setViewVersion(-1); }, [curId]);
	// 从典籍「验证这句」来的:打开那一条
	React.useEffect(()=>{
		const take = ()=>{ const id = takePendingVerifyOpen(); if(id){ setCurId(id); setClearToken((x)=>x + 1); } };
		take();
		window.addEventListener(VERIFY_OPEN_EVENT, take);
		return ()=>window.removeEventListener(VERIFY_OPEN_EVENT, take);
	}, [setCurId]);
	// 当前那条被删了(别处删的 / 撤销后又删):落到库里第一条
	React.useEffect(()=>{ if(curId && !claims.some((c)=>c.id === curId)){ setCurIdRaw((claims[0] || {}).id || ''); } }, [claims, curId]);
	const compileErr = React.useMemo(()=>{ if(!bodyNow){ return ''; } const se = claimShapeError(bodyNow); if(se){ return se; } try{ K.compileClaim(bodyNow); return ''; }catch(e){ return e && e.message ? e.message : `${e}`; } }, [bodyNow]);
	const blanks = React.useMemo(()=>(bodyNow ? emptyPredicates(bodyNow) : []), [bodyNow]);
	const misfits = React.useMemo(()=>(bodyNow ? misfitPredicates(bodyNow) : []), [bodyNow]);
	// 有没存的改动 = 已锁定、草稿与锁定那一版的指纹不同(改了又改回去不算)
	const dirty = !!(lockedDraft && cur && claimFingerprint(lockedDraft) !== claimFingerprint(cur.claim));
	// 草稿基于的那一版之后又变了(别处存过、恢复了备份):冲突,写明
	const draftConflict = !!(dirty && draftMeta && draftMeta.baseFp && cur && cur.locked && draftMeta.baseFp !== cur.locked.fp);
	const draftFromBefore = !!(dirty && draftMeta && draftMeta.at && draftMeta.at < SESSION_START);

	// ── 撤销栈 ──
	const bumpUndo = ()=>setUndoTick((x)=>x + 1);
	const pushUndo = (entry)=>{ const e = { ...entry }; undoRef.current = undoPush(undoRef.current, e, Date.now()); bumpUndo(); return undoRef.current.past[undoRef.current.past.length - 1]; };
	const findEntry = (id)=>listClaims().find((x)=>x.id === id) || null;
	// 存着的那一条(没锁定的改动先写盘再读:改名、复制、运行、导出、删除都按写下去的那份)
	const latest = (id)=>{ flushPending(); return findEntry(id); };
	const tryStep = (fn)=>{ let r = null; let ok = true; try{ r = fn(); ok = !(r === false || (r && r.ok === false)); }catch(e){ ok = false; } return { r, ok }; };
	const finishStep = (entry, r, ok, verb)=>{
		const said = !!(r && (r.said || r.touched));
		const act = verb === '重做了' ? '重做' : '撤销';
		if(entry.id && entry.id !== curIdRef.current && findEntry(entry.id)){ setCurId(entry.id); }
		// 这一步自己说过了(放进回收站 / 不自动撤销的原因)就不再盖一句
		if(!said){ setAnnounce(ok ? `${verb}：${entry.label}` : `没能${act}：${entry.label}`); }
		if(!ok && !said){ message.error(`没能${act}：${entry.label}`); }
		return ok;
	};
	// 这一步要把断语放进回收站、回收站又满了(会把最早删的那条永久清掉):先问,与删除确认框同一说法;
	//   取消 = 什么都不动,这一步回到原来的撤销 / 重做栈里(满了再删,先告诉用户会挤掉哪一条)
	const askStepEviction = (entry, ask, verb, stacks)=>{
		const act = verb === '重做了' ? '重做' : '撤销';
		Modal.confirm({ className: 'verify-modal', title: <span><span>{act === '重做' ? '重做这一步？' : '撤销这一步？'}</span> <span>{entry.label || ''}</span></span>, content: sentenceSpans([ask.what, evictionText(ask.evict)]), okText: '仍然放进回收站', okButtonProps: { danger: true }, cancelText: '取消', autoFocusButton: 'cancel',
			onOk: ()=>{ flushPending(); const t = tryStep(ask.run); finishStep(entry, t.r, t.ok, verb); },
			onCancel: ()=>{ if(stacks && undoRef.current === stacks.after){ undoRef.current = stacks.before; bumpUndo(); } setAnnounce(`没有${act}：${entry.label}`); } });
	};
	const runStep = (entry, fn, verb, stacks)=>{
		flushPending();
		const t = tryStep(fn);
		if(t.r && t.r.askEvict){ askStepEviction(entry, t.r.askEvict, verb, stacks); return true; }
		return finishStep(entry, t.r, t.ok, verb);
	};
	const doUndo = ()=>{ const before = undoRef.current; const r = undoTake(before); if(!r){ return false; } undoRef.current = r.stack; bumpUndo(); runStep(r.entry, r.entry.undo, '撤销了', { before, after: r.stack }); return true; };
	const doRedo = ()=>{ const before = undoRef.current; const r = redoTake(before); if(!r){ return false; } undoRef.current = r.stack; bumpUndo(); runStep(r.entry, r.entry.redo, '重做了', { before, after: r.stack }); return true; };
	// 提示条里点「撤销」:撤的是那一件(用登记那一刻的断语 id,不看现在开着哪一条)
	const undoNow = (entry)=>{ const before = undoRef.current; const r = undoTakeEntry(before, entry); if(!r){ message.info('这一步已经撤过了'); return; } undoRef.current = r.stack; bumpUndo(); runStep(entry, entry.undo, '撤销了', { before, after: r.stack }); };

	// 没锁定的那份停手后写盘;force = 现在就写(换一条、运行、导出、撤销、离开本页前)
	const flushPending = React.useCallback(()=>{
		const p = pendingRef.current;
		if(pendingTimer.current){ clearTimeout(pendingTimer.current); pendingTimer.current = 0; }
		if(!p){ return true; }
		pendingRef.current = null;
		const e = listClaims().find((x)=>x.id === p.id);
		let ok = !e;
		if(e){ const r = saveClaim({ ...e, claim: p.body, title: p.title }); ok = r.ok; if(!r.ok){ message.error(`没能保存：${STORE_FAIL}`); } }
		if(aliveRef.current){ setPending((x)=>(x && x.id === p.id ? null : x)); }
		return ok;
	}, []);
	React.useEffect(()=>{ const on = ()=>flushPending(); window.addEventListener('pagehide', on); window.addEventListener('beforeunload', on); return ()=>{ window.removeEventListener('pagehide', on); window.removeEventListener('beforeunload', on); flushPending(); }; }, [flushPending]);
	React.useEffect(()=>{ flushPending(); }, [curId, flushPending]);
	// 把一份命题写到某条断语上:没锁定 = 存(自动起名;停手后写盘);已锁定 = 存成写盘的待定新版(与锁定那一版相同 = 去掉草稿)。
	// opts.title = 指定断语名(撤销时把自动起的名字一起撤回)
	const applyBody = (id, body, opts)=>{
		const e = findEntry(id);
		if(!e){ return false; }
		if(e.locked){
			if(!body || claimFingerprint(body) === e.locked.fp){ dropDraft(id); if(id === curIdRef.current){ setDraftState(null); setDraftMeta(null); } setDraftIds(new Set(listDrafts().map((d)=>d.id))); return true; }
			const r = putDraft(id, body, e.locked.fp);
			if(!r.ok){ message.error(`没能记下改动：${STORE_FAIL}`); return false; }
			if(id === curIdRef.current){ setDraftState(body); setDraftMeta(getDraft(id)); }
			setDraftIds(new Set(listDrafts().map((d)=>d.id)));
			return true;
		}
		if(!body){ return true; }
		if(pendingRef.current && pendingRef.current.id !== id){ flushPending(); }
		// 还叫「新的断语」、或名字就是照上一份命题自动起的(没有原句、没改过名):跟着现在的句子起名;自己起的名字不动
		const title0 = pendingRef.current && pendingRef.current.id === id ? pendingRef.current.baseTitle : e.title;
		const auto = (title0 === DEFAULT_CLAIM_TITLE || title0 === titleOf(e.claim, techOptions)) && !e.quote ? titleOf(body, techOptions) : '';
		const title = opts && typeof opts.title === 'string' ? opts.title : (auto || title0);
		pendingRef.current = { id, body, title, baseTitle: title0 };
		setPending({ id, body, title });
		if(pendingTimer.current){ clearTimeout(pendingTimer.current); }
		pendingTimer.current = setTimeout(flushPending, 300);
		return true;
	};
	// 改一步:写下去 + 记一步撤销(同一处连着改合成一步);撤销连自动起的名字一起撤回
	const edit = (next, field)=>{
		const id = curIdRef.current;
		const before = claim;
		const e = findEntry(id);
		const titleBefore = pendingRef.current && pendingRef.current.id === id ? pendingRef.current.baseTitle : (e ? e.title : '');
		if(!applyBody(id, next)){ return; }
		const pend = pendingRef.current;   // 待写盘的那一份(数据对象,不是页面元素)
		const titleAfter = pend && pend.id === id ? pend.title : undefined;
		pushUndo({ id, label: '改动', key: field ? `${id}:${field}` : '', undo: ()=>applyBody(id, before, e && !e.locked ? { title: titleBefore } : undefined), redo: ()=>applyBody(id, next, titleAfter !== undefined ? { title: titleAfter } : undefined) });
	};
	// 改已锁定、看过完整结论的命题:要写一句为什么改(偏离事先登记的地方逐条写明理由)
	const needsReason = (e)=>!!(e && e.locked && e.lastRun && runConclusive(e.lastRun));
	const commitSave = (reason, then)=>{
		const e = cur ? findEntry(cur.id) : null;
		const body = lockedDraft;
		if(!e || !body){ if(then){ then(e); } return null; }
		const base = draftMeta ? draftMeta.baseFp : (e.locked ? e.locked.fp : '');
		const prevKey = e.locked ? versionKey({ fp: e.locked.fp, lockedAt: e.locked.at }) : '';
		// 名字是照旧句子自动起的:跟着新句子换(自己起的、有原句的不动)
		const oldTitle = e.title;
		const title = !e.quote && (oldTitle === DEFAULT_CLAIM_TITLE || oldTitle === titleOf(e.claim, techOptions)) ? (titleOf(body, techOptions) || oldTitle) : oldTitle;
		const r = saveClaim({ ...e, claim: body, title }, { reason });
		if(!r.ok){ message.error(`没能保存：${STORE_FAIL}`); return null; }
		dropDraft(e.id); setDraftState(null); setDraftMeta(null); setDraftIds(new Set(listDrafts().map((d)=>d.id)));
		const id = e.id;
		const bodyFp = claimFingerprint(body);
		let withdrawnKey = '';
		// 撤销「保存新版」只增不删:新版连同它之后的锁定、结果、运行记录收进留档(标「已撤回」;跑到一半的那次照样挂得上),
		//   上一版回到当前,改动回到待定新版;新版还没锁、没跑过 = 没有可留的,上一版回来、改动回到待定新版。
		//   保存之后命题又改过(已不是存的这一版)= 不自动撤,说清楚
		pushUndo({ id, label: '保存新版', undo: ()=>{
			const x = findEntry(id);
			if(!x){ return false; }
			if(claimFingerprint(x.claim) !== bodyFp || !x.versions.some((v)=>versionKey(v) === prevKey)){ notify('info', '保存之后这条又改过：不自动撤销（撤了会把之后的记录一起拿走）；旧版都在「⋯ → 旧版留档」里，可「用这一版另建一条」'); return { ok: false, said: true }; }
			const audit = !!(x.locked || x.lastRun || x.runLog.length || runningIdRef.current === id);
			const prev = x.versions.find((v)=>versionKey(v) === prevKey);
			const u = swapCurrentWithVersion(id, prevKey, audit ? { withdrawn: true, reason: '撤销了「保存新版」，回到上一版', priorReason: prev.reason } : { archiveCurrent: false });
			if(!u.ok){ return u; }
			withdrawnKey = u.archivedKey;
			if(title !== oldTitle){ const back = findEntry(id); if(back && back.title === title){ saveClaim({ ...back, title: oldTitle }); } }
			putDraft(id, body, base);
			if(curIdRef.current === id){ setDraftState(body); setDraftMeta(getDraft(id)); }
			setDraftIds(new Set(listDrafts().map((d)=>d.id)));
			notify('info', audit ? '已撤销保存：新版连同它的结果收进留档（标「已撤回」），上一版回到当前；改动回到待定新版' : '已撤销保存：上一版回到当前，改动回到待定新版');
			return { ...u, said: true };
		}, redo: ()=>{
			const x = findEntry(id);
			if(!x){ return false; }
			let s1;
			if(withdrawnKey && x.versions.some((v)=>versionKey(v) === withdrawnKey)){ s1 = swapCurrentWithVersion(id, withdrawnKey, { reason }); }
			else{ s1 = saveClaim({ ...x, claim: body }, { reason }); }
			if(s1.ok && title !== oldTitle){ const on = findEntry(id); if(on && on.title === oldTitle){ saveClaim({ ...on, title }); } }
			if(s1.ok){ dropDraft(id); if(curIdRef.current === id){ setDraftState(null); setDraftMeta(null); } setDraftIds(new Set(listDrafts().map((d)=>d.id))); }
			return s1;
		} });
		if(e.locked && r.entry && !r.entry.locked){ notify('info', '已存成新版：锁定时的那一版连同结果已留档，这一版下次完整运行时重新锁定'); }
		if(then){ then(r.entry); }
		return r.entry;
	};
	const requestSave = (then)=>{
		if(!cur || !dirty){ if(then){ then(cur); } return; }
		if(needsReason(cur)){ setReasonDlg({ then: then || null, reason: '' }); return; }
		commitSave('', then);
	};
	const discard = ()=>{
		if(!cur || !lockedDraft){ return; }
		const id = cur.id; const before = lockedDraft; const base = draftMeta ? draftMeta.baseFp : '';
		dropDraft(id); setDraftState(null); setDraftMeta(null); setDraftIds(new Set(listDrafts().map((d)=>d.id)));
		const entry = pushUndo({ id, label: `放弃「${(cur.title || '').slice(0, 16)}」没存的改动`, undo: ()=>{ const r = putDraft(id, before, base); if(r.ok && curIdRef.current === id){ setDraftState(before); setDraftMeta(getDraft(id)); } setDraftIds(new Set(listDrafts().map((d)=>d.id))); return r; }, redo: ()=>{ dropDraft(id); if(curIdRef.current === id){ setDraftState(null); setDraftMeta(null); } setDraftIds(new Set(listDrafts().map((d)=>d.id))); return true; } });
		const mk = `verify-discard-${id}`;
		notify('info', '已放弃没存的改动（Ctrl+Z 可撤销）', { key: mk, content: <span>已放弃没存的改动 <XQButton size="small" type="link" onClick={()=>{ message.destroy(mk); undoNow(entry); }}>撤销（Ctrl+Z）</XQButton></span> });
	};
	// 撤销「新建 / 复制」(含导入命题文件、换下一批复验、用旧版另建、从例子开始):只增不删 —— 建好后没动过才撤,撤 = 放进回收站(可放回);
	//   之后锁定过、跑过、改过的不自动撤(撤了会把之后的记录一起拿走),说清楚为什么;重做 = 从回收站放回
	const undoMade = (made, label)=>({ id: '', label, undo: ()=>{
		flushPending();
		const go = ()=>{
			const r = trashIfUntouched(made);
			if(r.touched){ notify('info', `「${made.title.slice(0, 20)}」之后又锁定过、跑过或改过：不自动撤销（撤了会把之后的记录一起拿走）；不要这条就从「⋯」删除，进回收站`); return r; }
			if(r.ok){ notify('success', `已撤销：「${made.title.slice(0, 20)}」进了回收站，可以放回（Ctrl+Shift+Z 重做）`); return { ...r, said: true }; }
			return r;
		};
		// 会进回收站、回收站又满了:先问(动过的不进回收站,不必问)
		const evict = madeIsUntouched(made) ? trashEvictionFor(made.id) : null;
		return evict ? { ok: false, said: true, askEvict: { evict, run: go, what: `撤销会把「${made.title.slice(0, 20)}」放进回收站。` } } : go();
	}, redo: ()=>{ const x = restoreFromTrash(made.id); if(x.ok){ setCurId(made.id); } return x; } });
	const focusFirstToken = ()=>{ setTimeout(()=>{ const r = rootRef.current; const t = r && (r.querySelector('.verify-sent-main .verify-tok.is-empty') || r.querySelector('.verify-sent-main .verify-tok')); if(t){ t.focus(); } }, 60); };
	const create = (body)=>{
		flushPending();
		if(listClaims().length >= VERIFY_CLAIMS_MAX){ message.warning(`断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些`); return null; }
		const c = body || draftFromQuote({});
		const r = saveClaim({ claim: c, title: c.title || DEFAULT_CLAIM_TITLE });
		if(!r.ok){ message.error(r.full ? `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些` : `没能新建：${STORE_FAIL}`); return null; }
		const made = r.entry;
		setCurId(made.id); setClearToken((x)=>x + 1);
		pushUndo(undoMade(made, `新建「${made.title.slice(0, 16)}」`));
		setAnnounce(`新建了「${made.title}」`);
		if(emptyPredicates(made.claim).length){ focusFirstToken(); }
		return made;
	};
	// ── 首页那句 ──
	const editHome = (next)=>{
		const before = homeClaim;
		setHomeClaim(next);
		pushUndo({ id: '', label: '改动', undo: ()=>{ setHomeClaim(before); setHomeOpen(true); return true; }, redo: ()=>{ setHomeClaim(next); setHomeOpen(true); return true; } });
	};
	const openHome = ()=>{ flushPending(); setHomeOpen(true); setTimeout(()=>{ const t = rootRef.current && rootRef.current.querySelector('.verify-home .verify-tok'); if(t){ t.focus(); } }, 60); };
	// 存成一条断语(写全了的按句子起名);存好以后首页换回空白句
	const keepHome = ()=>{
		const made = create({ ...homeClaim, title: titleOf(homeClaim, techOptions) || DEFAULT_CLAIM_TITLE });
		if(made){ setHomeClaim(draftFromQuote({})); }
		return made;
	};
	const runHome = ()=>{
		if(runningId){ message.info('另一条断语正在运行：等它跑完，或先点「停下」'); return; }
		// 还有空着的:直接点开它
		const empty = rootRef.current && rootRef.current.querySelector('.verify-home .verify-sent-main .verify-tok.is-empty');
		if(empty){ empty.focus(); empty.click(); return; }
		if(compileErr){ message.error(`命题还有错，先改好：${compileErr}`); setAnnounce(`命题还有错：${compileErr}`); return; }
		const made = keepHome();
		if(made){ startRun(made); }
	};
	// 现成的例子:库里已有同一句就打开它(没跑过的接着跑),没有就建一条、跑起来
	const runExample = (ex)=>{
		if(runningId){ message.info('另一条断语正在运行：等它跑完，或先点「停下」'); return; }
		const body = exampleClaim(ex);
		const have = listClaims().find((x)=>sameQuestion(x.claim, body));
		if(have){ setCurId(have.id); setClearToken((x)=>x + 1); if(!have.lastRun){ startRun(have); } return; }
		const made = create({ ...body, title: titleOf(body, techOptions) || DEFAULT_CLAIM_TITLE });
		if(made){ startRun(made); }
	};
	const duplicate = ()=>{
		if(!cur){ return; }
		flushPending();
		if(listClaims().length >= VERIFY_CLAIMS_MAX){ message.warning(`断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些`); return; }
		const r = duplicateClaim(cur.id);
		if(!r.ok){ message.error(`没能复制：${STORE_FAIL}`); return; }
		const made = r.entry;
		setCurId(made.id); setClearToken((x)=>x + 1);
		pushUndo(undoMade(made, `复制出「${made.title.slice(0, 16)}」`));
		notify('success', `已复制一份「${made.title}」（没有锁定与结果，改它不影响原来那条）`);
	};
	const rename = (t)=>{
		const e0 = cur ? latest(cur.id) : null;
		if(!e0){ return; }
		const id = e0.id; const before = e0.title;
		const r = saveClaim({ ...e0, title: t });
		if(!r.ok){ message.error(`没能改名：${STORE_FAIL}`); return; }
		pushUndo({ id, label: '改名', undo: ()=>{ const e = findEntry(id); return e ? saveClaim({ ...e, title: before }) : false; }, redo: ()=>{ const e = findEntry(id); return e ? saveClaim({ ...e, title: t }) : false; } });
	};
	// 跑完把焦点给结论 —— 只在人没在做别的时(焦点在页面顶层、进度区或运行按钮那一带);正在改名、在别处打字时不抢
	const focusResult = (id)=>{ setTimeout(()=>{ if(curIdRef.current !== id || !headingRef.current){ return; } const a = document.activeElement; if(!a || a === document.body || (a.closest && a.closest('.verify-progress, .verify-acts, .verify-home'))){ headingRef.current.focus(); } }, 80); };
	const stopRun = ()=>{ if(abortRef.current){ setStopping(true); abortRef.current.abort(); } };
	const startRun = async (entry0, limit)=>{
		let entry = entry0;
		if(!entry){ return; }
		// 全量有几人:名人库按命题里的人数;「我的命盘」按样本里实际有几张(同人副本并成一例)
		const full = entry.claim.cases && entry.claim.cases.mine ? pickMyCharts(entry.claim.cases).picked.length : ((entry.claim.cases && entry.claim.cases.limit) || 0);
		const trial = !!(limit && (!full || limit < full));
		// 试跑不锁定:只看判据写得对不对、看不到结论,调判据不算「看了结果再改」;完整运行前才锁
		if(!trial){ const lk = lockClaim(entry.id); if(!lk.ok){ message.error(`没能锁定：${STORE_FAIL}`); return; } entry = lk.entry; }
		const id = entry.id;
		const title = entry.title || '';
		const ac = new AbortController();
		abortRef.current = ac;
		const mySeq = (runSeq.current += 1);
		runStart.current = Date.now();
		lastDecile.current = -1;
		const runClaim = trial ? { ...entry.claim, cases: { ...entry.claim.cases, limit } } : entry.claim;
		setRunningId(id); setStopping(false); setBenchOpen(null);
		setFailedRuns((m)=>{ const o = { ...m }; delete o[id]; return o; });
		setUnsavedRuns((m)=>{ if(!m[id]){ return m; } const o = { ...m }; delete o[id]; return o; });
		setProgress({ done: 0, total: (runClaim.cases && runClaim.cases.limit) || 0, current: '' });
		setAnnounce(trial ? `开始试跑「${title}」${limit} 人` : `开始运行「${title}」`);
		// 运行钮换成进度条:焦点交给「停下」(不掉到页面顶层)
		setTimeout(()=>{ const a = document.activeElement; if(!a || a === document.body || (a.closest && a.closest('.verify-acts'))){ const b = rootRef.current && rootRef.current.querySelector('.verify-progress button'); if(b){ b.focus(); } } }, 60);
		let shownAt = 0;
		try{
			const result = await runClaimInApp(runClaim, { signal: ac.signal, onProgress: (p)=>{
				if(mySeq !== runSeq.current){ return; }
				// 每一例都重画整页太费(两千例就是两千遍):隔 0.1 秒画一次,最后一例必画
				const now = Date.now();
				if(now - shownAt >= 100 || !p || p.done === p.total){ shownAt = now; setProgress(p); }
				// 每过一成播报一次(数字每跳一下都念会刷屏)
				const dec = p && p.total ? Math.floor((p.done / p.total) * 10) : -1;
				if(dec > lastDecile.current){ lastDecile.current = dec; if(dec > 0 && dec < 10){ setAnnounce(`「${title}」已判 ${p.done} / ${p.total} 人`); } }
			} });
			const runObj = { ...result, trial, claimFp: claimFingerprint(entry.claim) };
			// 盘没起出来:不存(不盖掉之前的结果),只在本页说清楚原因
			if(castBlocked(runObj)){ if(mySeq === runSeq.current){ setFailedRuns((m)=>({ ...m, [id]: runObj })); setAnnounce(`「${title}」这次没有结论：盘没起出来`); focusResult(id); } return; }
			// 结果照存(断语库是数据,与界面在不在无关);界面只在仍是这一次运行时更新
			flushPending();
			const sv = saveClaimRun(id, runObj);
			if(mySeq !== runSeq.current){ return; }
			if(sv.missing){ if(!deletedRef.current.has(id)){ message.info('这条断语在运行时被删掉了，结果没有存'); } return; }
			// 存不下的这次照样显示、可以导出(不让跑了几分钟的结果凭空没了)
			const unsavedWhy = sv.ok ? '' : (sv.mismatch ? (trial && !entry.locked ? '试跑的时候命题又改过（没锁定的断语改一步存一步）：这次试跑对的是改之前的命题，没有存；再试一次看现在的' : '结果对应的那一版命题已经不在了（留档里也没有），没有存') : `结果没能存下：${STORE_FAIL}`);
			if(unsavedWhy){ setUnsavedRuns((m)=>({ ...m, [id]: { run: runObj, why: unsavedWhy, claim: entry.claim } })); }
			else{ setUnsavedRuns((m)=>{ if(!m[id]){ return m; } const o = { ...m }; delete o[id]; return o; }); }
			if(sv.kept){ message.info(trial ? '试跑只看了一部分人，没有盖掉这一版已有的完整结果' : '只判了一部分人的这次，没有盖掉这一版已有的完整结果'); }
			else if(sv.toVersion && sv.ok){ message.info('跑的时候命题改过了：结果挂在跑的那一版（旧版留档里），不算到新版头上'); }
			else if(unsavedWhy){ (sv.mismatch ? message.info : message.error)(`${unsavedWhy}。结果先显示在下面，可以导出`); }
			const st = runObj.statements && runObj.statements[0];
			const said = trial || runObj.aborted || runObj.capped ? '跑完了一部分：不作结论，先看判据写得对不对' : `运行完了：${st ? headlineOf(st, runObj.hints ? runObj.hints[st.id] : null) : '没有结果'}`;
			setAnnounce(`「${title}」${said}`);
			// 在看别的那条时跑完:提示一下,给「去看」
			if(curIdRef.current !== id){ const mk = `verify-done-${id}`; message.open({ key: mk, type: 'success', duration: 8, content: <span>「{title.slice(0, 20)}」{said} <XQButton size="small" type="link" onClick={()=>{ message.destroy(mk); setCurId(id); }}>去看</XQButton></span> }); }
			else{ focusResult(id); }
		}catch(e){
			const code = e && e.message;
			if(mySeq === runSeq.current){ message.error(code === 'verify.app.cases_unsupported' ? '软件里运行只认名人库或「我的命盘」样本；用自己的命例文件请导出命题到命令行跑' : `没跑成：${code || '未知错误'}`); }
		}finally{
			if(mySeq === runSeq.current){ setProgress(null); abortRef.current = null; setRunningId(''); setStopping(false); }
		}
	};
	const run = (limit)=>{
		if(runningId){ message.info('另一条断语正在运行：等它跑完，或先点「停下」'); return; }
		// 先查后存:判据空着 / 命题有错时什么都不动(不留档、不清结果)
		if(blanks.length || misfits.length){
			// 还有空着的 / 换了样本要重选的:直接点开它;句子里点不到的(写在命题文件里的)才用提示说
			const empty = rootRef.current && rootRef.current.querySelector('.verify-sent-main .verify-tok.is-empty');
			if(empty){ empty.focus(); empty.click(); return; }
			message.warning(blanks.length ? `「${blanks.join('、')}」还空着：在命题文件里补上` : `「${misfits.join('、')}」不适用于现在的样本：在命题文件里改`);
			return;
		}
		if(compileErr){ message.error(`命题还有错，先改好：${compileErr}`); setAnnounce(`命题还有错：${compileErr}`); return; }
		if(!cur){ return; }
		// 已锁定、有没存的改动:先存成新版(看过结论的要写理由),再跑那一版
		if(dirty){ requestSave((e)=>startRun(e, limit)); return; }
		startRun(latest(cur.id), limit);
	};
	// 导出给命令行:有没存的改动先存;两个文件(「我的命盘」样本连命例文件)存好之后再锁定 —— 取消保存就不锁
	//   命题里的 title 写成断语名;命例文件名按断语编号定(改名不影响)
	const exportClaim = ()=>{
		if(!claim || !cur){ return; }
		if(compileErr){ message.error('命题还有错，先改好再导出'); return; }
		const go = async (entry)=>{
			if(!entry){ return; }
			const c = entry.claim;
			const mine = !!(c.cases && c.cases.mine);
			const out = { ...c, title: entry.title, ...(mine ? { cases: { file: `${entry.id}.cases.jsonl` } } : {}) };
			const base = fileBase(entry.title, '命题');
			const r1 = await downloadTextFile(`${base}.claim.json`, JSON.stringify(out, null, 2), 'application/json;charset=utf-8');
			const d1 = describeSaveResult(r1, '命题文件已导出（这一版已锁定）');
			if(d1.type !== 'success'){ (message[d1.type] || message.info)(d1.text); return; }
			if(mine){
				const cs = casesFromMyCharts(c.cases);
				const r2 = await downloadTextFile(`${entry.id}.cases.jsonl`, casesToJsonl(cs), 'application/x-ndjson;charset=utf-8');
				// 一组整句(英日按整句换;此前一整串,英文整条中文)
				const d2 = describeSaveResult(r2, [`已导出命题与命例文件（${cs.length} 张命盘）。`, `两个文件要放在同一个文件夹、命例文件名别改，在终端跑 ./horosa verify ${shellName(base)}。`, '命例文件里有姓名、备注与人生事件，给别人前留意。']);
				if(d2.type !== 'success'){ (message[d2.type] || message.info)(`命题文件已存好，命例文件没存成：${d2.text}（这一版没锁定）`); return; }
				const lk = lockClaim(entry.id); if(!lk.ok){ message.error(`文件已存好，但没能锁定：${STORE_FAIL}`); return; }
				notify('success', d2.text);
				return;
			}
			const lk = lockClaim(entry.id); if(!lk.ok){ message.error(`文件已存好，但没能锁定：${STORE_FAIL}`); return; }
			notify('success', d1.text);
		};
		if(dirty){ requestSave(go); return; }
		go(latest(cur.id));
	};
	// 整条导出(命题 + 出处 + 锁定 + 旧版留档 + 运行记录 + 凭据摘要):换机器、给别人复核时带走全部审计记录。
	//   先问一句带不带人名:反例与「看几例」里有人名与出生时间(样本是「我的命盘」时就是你存的那些人);不带地点
	const askExportEntry = ()=>{ if(!cur){ return; } const e = latest(cur.id); if(!e){ return; } setExportDlg({ strip: !!(e.claim && e.claim.cases && e.claim.cases.mine) }); };
	const exportEntry = async (strip)=>{
		if(!cur){ return; }
		await whenRunDetailsReady();   // 明细预载完再取:没预载完时读到的是瘦身后的空壳
		const e = findEntry(cur.id);
		if(!e){ return; }
		const base = `${`${e.title || '断语'}`.replace(/[\\/:*?"<>|「」]/g, '').slice(0, 40) || '断语'}`;
		const out = exportableEntry(e, strip);
		// 有运行没带上逐例明细(不在本机 / 读不出来):提示里照实写
		// 按每次运行身上的标记分开数(不在这台电脑上 / 暂时读不出来 / 还没读出来),不拿明细库的整体状态一概而论
		const bare = runsWithoutDetailsByReason(e);
		// 各成整句(英日按整句换;此前括注里拼清单、日文语序错乱)
		const bareNotes = bare.total ? [
			`其中 ${bare.total} 次运行没带上逐例明细，文件里只有那几次的裁决与计数。`,
			bare.missing ? `${bare.missing} 次不在这台电脑上。` : '', bare.unreadable ? `${bare.unreadable} 次暂时读不出来。` : '', bare.loading ? `${bare.loading} 次还没读出来。` : '',
		] : [];
		const r = await downloadTextFile(`${base}.verify.json`, JSON.stringify({ format: 'horosa-verify-claim', version: 1, exportedAt: new Date().toISOString(), entry: out }, null, 2), 'application/json;charset=utf-8');
		// 留档与运行记录各数各的(都在当前版与各旧版上);是 0 的不写
		const nRuns = [e].concat(e.versions || []).reduce((n, x)=>n + (x && Array.isArray(x.runLog) ? x.runLog.length : 0), 0);
		const d = describeSaveResult(r, [
			'已导出整条断语。',
			e.versions.length ? `含 ${e.versions.length} 份旧版留档。` : '', nRuns ? `含 ${nRuns} 次运行记录。` : '', strip ? '人名已去掉。' : '',
			...bareNotes,
			`可经「⋯ → ${IMPORT_MENU_LABEL}」放回。`,
		].filter(Boolean));
		(message[d.type] || message.info)(d.text);
	};
	// 存不下的那次结果导出成文件(换机器、腾出地方后看;文件里有命题与这次的结果摘要)
	const exportUnsavedRun = async (u)=>{
		if(!u || !cur){ return; }
		const base = `${`${cur.title || '断语'}`.replace(/[\\/:*?"<>|「」]/g, '').slice(0, 40) || '断语'}`;
		// 与整条导出同口径:去掉读出时加的标记,命中句里提到地点 / 经纬度的不带(人名照留:这是自己换机器后看的文件)
		const r = await downloadTextFile(`${base}.run.json`, JSON.stringify({ format: 'horosa-verify-run', version: 1, exportedAt: new Date().toISOString(), title: cur.title, claim: u.claim, run: exportableRun(u.run) }, null, 2), 'application/json;charset=utf-8');
		const d = describeSaveResult(r, '已导出这次结果');
		(message[d.type] || message.info)(d.text);
	};
	// 导入凭据到这一条:凭据先自证(命题 / 判定 / 判据计数三层指纹);挂在判的是同一份命题的那一版上;
	//   哪一版都对不上 → 问要不要用凭据里的命题另建一条
	const importCert = (cert, fileAt)=>{
		if(!cur){ return; }
		const id = cur.id;
		const bad = certificateIntegrity(cert);
		if(bad){ notify('error', `${bad}，没有导入`); return; }
		const entry = latest(id);
		if(!entry){ notify('error', '这条断语已经删了，凭据没有导入'); return; }
		const mineFile = `${entry.id}.cases.jsonl`;
		let fpHit = '';
		if(certificateMatchesClaim(cert, entry.claim, mineFile)){ fpHit = claimFingerprint(entry.claim); }
		else{ const v = (entry.versions || []).find((x)=>certificateMatchesClaim(cert, x.claim, mineFile)); if(v){ fpHit = v.fp; } }
		if(!fpHit){
			Modal.confirm({ className: 'verify-modal', title: '这份凭据判的不是这条断语', content: '哪一版的命题都对不上。用凭据里的命题另建一条断语，把这份凭据挂上去？', okText: '另建一条', cancelText: '取消', autoFocusButton: 'cancel',
				onOk: ()=>{
					if(listClaims().length >= VERIFY_CLAIMS_MAX){ notify('warning', `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些`); return; }
					const made = saveClaim({ claim: cert.claim, title: (cert.title && `${cert.title}`.slice(0, 120)) || '凭据导入的断语' });
					if(!made.ok){ notify('error', made.full ? `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些` : `没能新建：${STORE_FAIL}`); return; }
					const lk = lockClaim(made.entry.id, { viaCertificate: true }); if(!lk.ok){ notify('error', `没能锁定：${STORE_FAIL}`); return; }
					const sv = saveClaimRun(made.entry.id, runFromCertificate(cert, claimFingerprint(lk.entry.claim), fileAt));
					if(sv.castFailed){ notify('error', '这份凭据里有技法一例都没起出盘：它的结论不作数，只建了断语、没挂凭据'); }
					setCurId(made.entry.id); setClearToken((x)=>x + 1);
					notify('success', '已用凭据里的命题另建一条，凭据已挂上');
				} });
			return;
		}
		// 没锁定的这一版:导入时才锁(记明是「导入凭据时锁的」—— 凭据是之前在命令行跑的,不算「跑之前锁定」);运行时刻用凭据文件的修改时刻
		if(fpHit === claimFingerprint(entry.claim) && !entry.locked){ const lk = lockClaim(entry.id, { viaCertificate: true }); if(!lk.ok){ notify('error', `没能锁定：${STORE_FAIL}`); return; } }
		const sv = saveClaimRun(entry.id, runFromCertificate(cert, fpHit, fileAt));
		if(sv.castFailed){ notify('error', '这份凭据里有技法一例都没起出盘（命令行跑的时候计算服务多半没开）：它的结论不作数，没有导入'); return; }
		if(sv.mismatch){ notify('error', '这份凭据对应的不是这条断语（哪一版的指纹都对不上），没有导入'); return; }
		if(sv.duplicate){ notify('info', '这份凭据之前已经导入过了，没有重复记'); return; }
		if(!sv.ok){ notify('error', `凭据没能存下：${STORE_FAIL}`); return; }
		notify('success', sv.toVersion ? '凭据对应的是旧版，已挂到旧版留档里' : '凭据已导入（指纹与命题一致、各条裁决按计数重算一致）');
	};
	// 整条断语另建一条:编号不合格(太长、不是字母数字)或库里已有同号的,换一个新编号另建(名字加「(导入)」),不盖掉库里那条
	const importAsNew = (incoming, keepId0)=>{
		if(listClaims().length >= VERIFY_CLAIMS_MAX){ notify('warning', `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些`); return; }
		// 回收站里有同号的也换新编号:逐例明细按「断语编号 · 指纹 · 时刻」存,同号另建会把文件里那几次(可能去掉了人名)写到回收站那条的明细上
		const keepId = !!keepId0 && !findEntry(incoming.id) && !listTrash().some((x)=>x.id === incoming.id);
		const r = saveClaim({ ...incoming, id: keepId ? incoming.id : newClaimId(), title: keepId ? incoming.title : `${`${incoming.title || '断语'}`.slice(0, 110)}（导入）`, __keepVersions: true });
		if(!r.ok){ notify('error', r.invalid ? '文件里的这条断语缺命题或写法不对，没有导入' : (r.full ? `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些` : `没能导入：${STORE_FAIL}`)); return; }
		setCurId(r.entry.id); setClearToken((x)=>x + 1);
		pushUndo(undoMade(r.entry, `导入「${r.entry.title.slice(0, 16)}」`));
		notify('success', `已导入「${r.entry.title}」（含 ${r.entry.versions.length} 份旧版留档）`);
	};
	// 并入现有这一条(与恢复备份同一个合并:本机这一条为底,旧版留档与运行记录取两边并集;本机已有的那几次运行一律以本机为准,
	//   文件里只收本机没有的运行 —— 去掉人名导出的文件,那几次的人名表是空的,不能写到本机同一次运行的明细上);
	//   撤销只在之后没再跑、没再改时可撤
	const mergeImported = async (incoming)=>{
		flushPending();
		const mySeq = (mergeSeq.current += 1);
		// 先等本机的逐例明细读完(导出那边同样等):还没读完时手里只有瘦身后的壳,分不清本机这几次有没有明细
		await whenRunDetailsReady();
		if(!aliveRef.current){ return; }
		// 等的这一会儿又点了一次并入(又导入了一份文件):只并最近那一次,先前那次照实说没并
		if(mySeq !== mergeSeq.current){ notify('info', `先前那份「${(incoming.title || '').slice(0, 20)}」还在等明细时又并入了一份：只并最近那一份，先前那份要并请重新导入`); return; }
		flushPending();
		const before = findEntry(incoming.id);
		if(!before){ importAsNew(incoming, true); return; }
		// 本机这条有运行的明细读不出 / 不在本机 / 还没读出来,文件里又带着同一次:不并(分不清该留哪份),照实说、指另建副本
		const bare = bareRunsAlsoInFile(before, incoming);
		if(bare.total){
			const why = [bare.unreadable ? `${bare.unreadable} 次暂时读不出来` : '', bare.missing ? `${bare.missing} 次不在这台电脑上` : '', bare.loading ? `${bare.loading} 次还没读出来` : ''].filter(Boolean).join('、');
			const later = bare.unreadable || bare.loading ? '等明细读出来再并入，或' : '可以';
			setCurId(before.id);
			notify('warning', `没有并入：本机「${before.title}」有 ${bare.total} 次运行的逐例明细${why ? `（${why}）` : ''}，文件里也带着这几次 —— 分不清该留哪一份（文件若是去掉人名导出的，会顶掉本机的人名表）。${later}重新导入时选「另建一份副本」`);
			return;
		}
		const fromFile = { localRunsWin: true };
		const merged0 = mergeClaimEntries(before, incoming, fromFile);
		const gain = mergeGain(before, merged0, incoming);
		// 文件里的当前命题与本机不同、但在那边没锁定没跑过:并入不收它(只收运行与留档)—— 照实说,不说「相同」
		const leftOut = '文件里的当前命题与本机不同，但在那边没锁定、也没跑过：并入只收运行记录与旧版留档，这一版命题没有收';
		const asCopy = '要留下文件里的命题，重新导入时选「另建一份副本」';
		if(!gain.any){
			setCurId(before.id);
			notify('info', gain.skippedCurrent ? `${leftOut}，本机的「${before.title}」没有变化。${asCopy}` : `文件里这一条与本机的「${before.title}」相同：没有带来新的运行或旧版留档，没有变化`);
			return;
		}
		// 只有确实带来新的运行或旧版留档时才标「导入」(只带来了锁定记录的不标)
		const stamp = gain.versions > 0 || gain.runs > 0;
		const withStamp = (m)=>(stamp ? { ...m, importedAt: incoming.importedAt } : m);
		const r = replaceClaim(withStamp(merged0));
		if(!r.ok){ notify('error', r.invalid ? '文件里的这条断语缺命题或写法不对，没有导入' : `没能并入：${STORE_FAIL}`); return; }
		const id = before.id; const afterAt = r.entry.updatedAt;
		setCurId(id); setClearToken((x)=>x + 1);
		pushUndo({ id, label: `并入「${(before.title || '').slice(0, 16)}」`, undo: ()=>{ const e = findEntry(id); if(!e || e.updatedAt !== afterAt){ notify('info', '并入之后又跑过或改过：不自动撤销（撤了会把之后的记录一起抹掉）'); return { ok: false, said: true }; } return replaceClaim(before); }, redo: ()=>{ const e = findEntry(id); return e ? replaceClaim(withStamp(mergeClaimEntries(e, incoming, fromFile))) : false; } });
		const runsText = gain.runs ? `${gain.runs} 次运行${gain.runsWithDetails ? `（其中 ${gain.runsWithDetails} 次带着逐例明细）` : ''}` : '';
		const brought = [gain.versions ? `${gain.versions} 份旧版留档` : '', runsText, gain.details ? `${gain.details} 次运行的逐例明细` : '', gain.locked ? '锁定记录' : ''].filter(Boolean).join('、');
		notify('success', `已并入「${before.title}」：带来了 ${brought}（Ctrl+Z 可撤销）${gain.skippedCurrent ? `。${leftOut}；${asCopy}` : ''}`);
	};
	// 导入:认三种文件 —— 凭据(certificate.json,挂到这一条)/ 整条断语(.verify.json)/ 命题文件(claim.json,另建一条)。
	//   文件来路不明:每一项按类型收(坏的丢掉),整个过程出错只报一句、不让本页崩掉
	const importText = (text, fileAt)=>{
		let v = null;
		try{ v = JSON.parse(text); }catch(e){ notify('error', '这个文件不是 JSON，没有导入'); return; }
		if(v && typeof v === 'object' && v.fingerprints && v.claim && Array.isArray(v.statements)){ if(!cur){ notify('info', '先打开一条断语再导入凭据（凭据要挂在判的那一版上）'); return; } importCert(v, fileAt); return; }
		if(v && v.format === 'horosa-verify-claim' && v.entry && typeof v.entry === 'object'){
			const se = claimShapeError(v.entry.claim);
			if(se){ notify('error', `文件里这条断语的命题写法不对：${se}，没有导入`); return; }
			// 库里已有同一条(同一个编号 —— 多半是从这台电脑导出、在别处跑过再带回来):问并入现有这一条,还是另建一份副本
			const have = validClaimId(v.entry.id) ? findEntry(v.entry.id) : null;
			const incoming = markImported(v.entry, Date.now(), have);
			if(have){ setImportDup({ incoming, title: have.title }); return; }
			importAsNew(incoming, validClaimId(incoming.id));
			return;
		}
		if(v && typeof v === 'object' && Array.isArray(v.statements)){
			const se = claimShapeError(v);
			if(se){ notify('error', `命题文件写法不对：${se}`); return; }
			create({ ...v, title: v.title || DEFAULT_CLAIM_TITLE });
			return;
		}
		notify('error', '认不出这个文件：要命令行出的凭据（certificate.json）、导出的整条断语（.verify.json）或命题文件（claim.json）');
	};
	const importAny = ()=>pickJsonFile((text, name, at)=>{
		try{ importText(text, at); }catch(e){ notify('error', `导入出错，没有导入：${e && e.message ? e.message : e}`); }
	});
	// 排除资料有误的例:一次可勾几个,理由必填(写进命题的说明里,命令行与复核的人都看得到)
	const askExclude = (keys, names)=>{ if(!cur || !keys || !keys.length){ return; } setExDlg({ keys: keys.slice(), names: names || {} }); setExReason(''); };
	const doExclude = ()=>{
		if(!cur || !exDlg){ return; }
		const reason = exReason.trim();
		if(reason.length < 2){ return; }
		const whoOf = (k)=>((exDlg.names[k] || {}).name || '');
		const who = exDlg.keys.map((k)=>whoOf(k) || k).join('、');
		// 命题说明只写编号(说明在命题里、进命题指纹,随命题文件 / 整条导出带走);留档理由写「编号(名字)」给自己看,去人名导出时只留编号
		const next = withExcludedMany(claim, exDlg.keys, reason);
		const why = excludeLine(excludedWhoText(exDlg.keys, whoOf), reason);
		setExDlg(null);
		// 有没存的改动 / 还没锁定:当作一步普通改动(自动存或进待定新版)
		if(lockedDraft || !cur.locked){ edit(next); notify('success', lockedDraft ? `已在没存的改动里排除「${who}」；保存后生效` : `已排除「${who}」（写进了命题，重新运行看新的；Ctrl+Z 可撤销）`); return; }
		// 已锁定、没有草稿:存成新版(排除的理由就是改动理由);撤销只在之后没再跑、没再改时可撤 —— 不把这期间的运行记录一起抹掉
		const id = cur.id; const before = findEntry(id);
		const r = saveClaim({ ...cur, claim: next }, { reason: why });
		if(!r.ok){ message.error(`没能排除：${STORE_FAIL}`); return; }
		const afterAt = r.entry.updatedAt;
		const entry = pushUndo({ id, label: `排除「${who}」`, undo: ()=>{ const e = findEntry(id); if(!e || e.updatedAt !== afterAt){ notify('info', '排除之后又跑过或改过：不自动撤销（撤了会把之后的记录一起抹掉）；要放回，在命题文件里删掉「排除的例」里的编号'); return { ok: false, said: true }; } return replaceClaim(before); }, redo: ()=>{ const e = findEntry(id); return e ? saveClaim({ ...e, claim: next }, { reason: why }) : false; } });
		const mk = `verify-undo-${id}`;
		notify('success', `已排除「${who}」（写进了命题；命题变了，重新运行看新的）`, { key: mk, content: <span>已排除「{who}」（写进了命题；命题变了，重新运行看新的） <XQButton size="small" type="link" onClick={()=>{ message.destroy(mk); undoNow(entry); }}>撤销（Ctrl+Z）</XQButton></span> });
	};
	// 看反例的命盘:名人库的人在「数据库」页搜;「我的命盘」的人在顶栏「命盘列表」里搜(复制名字时照实说)
	const openCase = (key, n)=>{
		const who = n && n.name ? n.name : key;
		copyTextSmart(who);
		const mine = !!(cur && cur.claim && cur.claim.cases && cur.claim.cases.mine);
		if(mine){ message.info(`已复制「${who}」：点顶栏「命盘列表」，在搜索框粘贴就能找到这张命盘`); return; }
		const ui = getWorkspaceUi() || {};
		const mk = 'verify-open-case';
		message.open({ key: mk, type: 'info', duration: 8, content: <span>已复制「{who}」，到「数据库」页的搜索框粘贴即可看命盘与生平 {typeof ui.navigate === 'function' ? <XQButton size="small" type="link" onClick={()=>{ message.destroy(mk); ui.navigate('astrodata'); }}>去「数据库」页</XQButton> : null}</span> });
	};
	// 回到原文:段号之外带上原句 —— 书库重建后段号挪了,阅读器按原句找回那一段(与它找验证标记同一个办法)
	const openSource = ()=>{ if(!cur || !cur.source){ return; } const ui = getWorkspaceUi() || {}; const a = cur.source.anchor; requestOpenDianjiAt({ book: cur.source.book, mine: cur.source.mine, chapter: cur.source.chapter, paragraph: a ? a.para : null, text: a && a.exact ? a.exact : undefined }, typeof ui.navigate === 'function' ? (k)=>ui.navigate(k) : null); };
	const pick = (id)=>{ if(id !== curId){ setCurId(id); } };
	const askRemove = ()=>{
		if(!cur){ return; }
		const before = latest(cur.id) || cur;
		const running = runningId === before.id;
		// 回收站满了:删这一条会把最早删的那条挤掉 —— 先说清楚,不写「随时可以放回」
		const evict = trashEvictionFor(before.id);
		// 几种情况各写成整句、一句一个节点(此前拼成一句带可选半截,日文对不上整句、半截露中文)
		const keepText = before.versions.length ? `删掉的断语连同 ${before.versions.length} 份旧版留档与结果一起进回收站（左栏底部），可以放回。` : '删掉的断语连同结果一起进回收站（左栏底部），可以放回。';
		const evictText = evict ? evictionText(evict) : '';
		// 删掉的进回收站(左栏底部),可以放回;确认框缺省聚焦「取消」(按回车不会就删了)
		Modal.confirm({ className: 'verify-modal', title: `删除「${quoteInner((before.title || '').slice(0, 30))}」？`, content: sentenceSpans([running ? '这条正在运行，删除会先停下。' : '', keepText, getDraft(before.id) ? '没存的改动也一起放进回收站。' : '', evictText]), okText: '删除', okButtonProps: { danger: true }, cancelText: '取消', autoFocusButton: 'cancel',
			onOk: ()=>{
				if(running){ deletedRef.current.add(before.id); stopRun(); }
				// 删完落到左栏里屏幕上相邻的那一条(按左栏现在的分组与排序;不在筛出的结果里时退回按新建先后),焦点给它
				const onScreen = rootRef.current ? Array.from(rootRef.current.querySelectorAll('.verify-list [data-claim-id]')).map((b)=>b.getAttribute('data-claim-id')) : [];
				const live = listClaims();
				const order = onScreen.indexOf(before.id) >= 0 ? onScreen.map((id)=>live.find((x)=>x.id === id)).filter(Boolean) : live.slice().sort((a, b)=>b.createdAt - a.createdAt);
				const i = order.findIndex((x)=>x.id === before.id);
				const nb = order[i + 1] || order[i - 1] || null;
				const afterRemove = (r)=>{
					setCurId(nb ? nb.id : '');
					setTimeout(()=>{ const b = rootRef.current && (nb ? rootRef.current.querySelector(`[data-claim-id="${nb.id}"]`) : rootRef.current.querySelector('.verify-home .verify-tok')); if(b){ b.focus(); } }, 60);
					if(r.permanent){ notify('success', `已永久删除「${(before.title || '').slice(0, 20)}」`); return; }
					// 重做删除:回收站这时又满了 → 先问(与删除确认框同一说法)
					const redoRemove = ()=>{ const ev = findEntry(before.id) ? trashEvictionFor(before.id) : null; const go = ()=>removeClaim(before.id); return ev ? { ok: false, said: true, askEvict: { evict: ev, run: go, what: `重做删除会把「${(before.title || '').slice(0, 20)}」放进回收站。` } } : go(); };
					const entry = pushUndo({ id: before.id, label: `删除「${(before.title || '').slice(0, 16)}」`, undo: ()=>{
						// 已经从回收站放回来了(或恢复备份带回来了):这一步不用再撤,说一声就好
						if(findEntry(before.id) && !listTrash().some((x)=>x.id === before.id)){ deletedRef.current.delete(before.id); setCurId(before.id); notify('info', '这条断语已经放回来了'); return { ok: true, said: true }; }
						const u = restoreFromTrash(before.id); if(u.ok){ deletedRef.current.delete(before.id); setCurId(before.id); } return u;
					}, redo: redoRemove });
					const mk = `verify-del-${before.id}`;
					// 整句一个元素、撤销按钮另起(句子与按钮在同一元素里时显示层拼不成整句,英日半截留中文)
					notify('success', `已删除「${(before.title || '').slice(0, 20)}」，进了回收站。`, { key: mk, content: <span><span>{`已删除「${(before.title || '').slice(0, 20)}」，进了回收站。`}</span>{' '}<XQButton size="small" type="link" onClick={()=>{ message.destroy(mk); undoNow(entry); }}>撤销（Ctrl+Z）</XQButton></span> });
				};
				// 没存的改动不清:放回后接着改(永久删除时才清)
				const r = removeClaim(before.id);
				if(r.ok){ afterRemove(r); return; }
				if(r.trash !== false){
					// 库里那一下写不进、回收站又没能按原样写回(存储一直满):照实说回收站现在是什么样
					const binNote = r.trashRestored === false ? [r.trashFallback ? '' : '回收站里多了这条的一份（与库里这条是同一条，放回时会并起来）', r.evictedLost ? `回收站最早删的「${quoteInner((r.evictedLost.entry.title || '').slice(0, 20))}」已被挤出回收站、没能放回` : ''].filter(Boolean).join('；') : '';
					message.error(<span>{sentenceSpans([`没能删除：${STORE_FAIL}。`, binNote ? `${binNote}。` : ''])}</span>);
					return;
				}
				// 回收站写不进(存储快满了):问要不要直接永久删除
				Modal.confirm({ className: 'verify-modal', title: '回收站写不进（存储快满了）', content: `直接永久删除「${quoteInner((before.title || '').slice(0, 30))}」？删了找不回来（全量备份里有的除外）。也可以先取消，到回收站永久删除几条旧的腾出地方。`, okText: '永久删除', okButtonProps: { danger: true }, cancelText: '取消', autoFocusButton: 'cancel',
					onOk: ()=>{ const p2 = removeClaim(before.id, { permanent: true }); if(p2.ok){ afterRemove(p2); }else{ message.error(`没能删除：${STORE_FAIL}`); } } });
			} });
	};
	// 命题文件抽屉:改了没应用就关,先问一句
	const openJson = ()=>{ const t = JSON.stringify(claim, null, 2); setJsonText(t); setJsonBase(t); setJsonErr(''); setJsonOpen(true); };
	// 关掉命题文件编辑器后焦点交回「⋯」钮(与历史版本面板同一做法;此前落到页面上)
	const shutJson = ()=>{ setJsonOpen(false); setTimeout(()=>{ if(moreBtnRef.current){ moreBtnRef.current.focus(); } }, 60); };
	const closeJson = ()=>{
		if(jsonText === jsonBase){ shutJson(); return; }
		Modal.confirm({ className: 'verify-modal', title: '命题文件改了还没应用', content: '关掉就不要这些改动了？', okText: '不要了，关掉', cancelText: '接着改', autoFocusButton: 'cancel', onOk: shutJson });
	};
	const applyJson = ()=>{
		let v;
		try{ v = JSON.parse(jsonText); }catch(err){ const m = /position (\d+)/.exec(err.message || ''); const pos = m ? Number(m[1]) : -1; const line = pos >= 0 ? jsonText.slice(0, pos).split('\n').length : 0; setJsonErr(`JSON 写法不对${line ? `（第 ${line} 行附近）` : ''}：${err.message}`); return; }
		const se = claimShapeError(v);
		if(se){ setJsonErr(se); return; }
		try{ K.compileClaim(v); }catch(err){ setJsonErr(err && err.message ? err.message : `${err}`); return; }
		setJsonErr(''); edit(v); shutJson();
		notify('success', cur && cur.locked ? '已按命题文件更新（存成了待定新版，点「保存」生成新版）' : '已按命题文件更新（已保存；Ctrl+Z 可撤销）');
		setTimeout(()=>{ if(moreBtnRef.current){ moreBtnRef.current.focus(); } }, 60);
	};
	// 结果过了就去下一批人复验:另建一条,名人库从这一批之后取同样多的人(cases.offset)
	const retestNext = ()=>{
		const e0 = cur ? latest(cur.id) : null;
		if(!e0){ return; }
		const c = e0.claim;
		if(!c.cases || !c.cases.celebrities || !Number.isInteger(c.cases.limit)){ message.info('只有「名人库 · 前若干人」的样本能换下一批人复验'); return; }
		const off = (Number.isInteger(c.cases.offset) ? c.cases.offset : 0) + c.cases.limit;
		create({ ...JSON.parse(JSON.stringify(c)), title: `${e0.title}（复验：第 ${off + 1}–${off + c.cases.limit} 人）`.slice(0, 120), cases: { ...c.cases, offset: off } });
	};

	// 键盘:Ctrl+Z / Ctrl+Shift+Z(Ctrl+Y)撤销重做,Ctrl+S 保存,Ctrl+Enter 运行 —— 只在本页在前台时;在输入框里打字时 Ctrl+Z 归输入框,弹窗与抽屉里不接
	const keyRef = React.useRef(null);
	keyRef.current = (e)=>{
		const root = rootRef.current;
		if(!root || !pageInFront(root)){ return; }
		const mod = e.metaKey || e.ctrlKey;
		if(!mod || e.altKey){ return; }
		const t = e.target;
		if(t && t.closest && t.closest('.ant-modal, .ant-drawer')){ return; }
		const k = `${e.key || ''}`.toLowerCase();
		if(k === 's' && !e.shiftKey){ e.preventDefault(); if(atHome){ keepHome(); }else if(dirty){ requestSave(); }else{ setAnnounce(cur && !cur.locked ? '改动已自动保存' : '没有没存的改动'); } return; }
		if(k === 'enter' && !e.shiftKey){ if(atHome){ e.preventDefault(); runHome(); }else if(cur && !runningId){ e.preventDefault(); run(); } return; }
		if(isTyping(t)){ return; }
		if(k === 'z' && !e.shiftKey){ if(doUndo()){ e.preventDefault(); } }
		else if((k === 'z' && e.shiftKey) || k === 'y'){ if(doRedo()){ e.preventDefault(); } }
	};
	React.useEffect(()=>{ const on = (e)=>{ if(keyRef.current){ keyRef.current(e); } }; window.addEventListener('keydown', on); return ()=>window.removeEventListener('keydown', on); }, []);

	// 第一条命题(存储里的命题形状不对时当没有:不让坏数据把本页弄崩)
	const st0 = firstStatement(bodyNow);
	const sample = (bodyNow && bodyNow.cases) || {};
	const sampleText = sampleTextOf(bodyNow);
	const alpha = alphaOf(st0);
	// 显示哪一次结果:这次盘没起出来的 > 这一版的最近一次 > 命题改过后,上一版留档里的最近一次(灰着,说明是上一版的)
	const failedRun = cur ? failedRuns[cur.id] : null;
	const unsavedRun = cur ? unsavedRuns[cur.id] : null;
	const run0 = cur && cur.lastRun;
	const prevV = cur && !run0 && cur.versions[0] && cur.versions[0].lastRun ? cur.versions[0] : null;
	const shownRun = run0 || (prevV ? prevV.lastRun : null);
	const shownClaim = run0 ? (cur && cur.claim) : (prevV ? prevV.claim : null);
	const stale = !!(shownRun && claim && (prevV || (shownRun.claimFp && shownRun.claimFp !== claimFingerprint(claim))));
	// 运行钮的名字(有改动没存 = 保存并运行;这一版完整跑过 = 重新运行;否则 = 拿一批真人来验):过期提示里照它说,两处同名
	const runLabel = !atHome && dirty ? '保存并运行' : (!atHome && run0 && !run0.trial ? '重新运行' : (sample.mine ? '拿我的命盘来验' : '拿一批真人来验'));
	const staleText = prevV ? '命题改过了（上一版连同结果已留档），下面是上一版的结果。' : `命题改过了，下面是上一次的结果：点「${runLabel}」看新的。`;
	const phrases = React.useMemo(()=>wordsOf(shownClaim, techOptions), [shownClaim, techOptions]);
	const prevDiff = cur && run0 ? earlierDifferentVerdict(cur) : null;
	const prevDiffSettings = prevDiff && cur && run0 ? settingsDiff(cur, run0.settingsFp, prevDiff.settingsFp) : null;
	const running = !!runningId;
	const runningHere = runningId && cur && runningId === cur.id;
	const runningTitle = running ? ((claims.find((c)=>c.id === runningId) || {}).title || '') : '';
	const excludedNow = bodyNow ? excludedKeys(bodyNow) : [];
	// 已存那一版的问法(锁定浮层、「结论变了」提示按它取名,不按草稿)
	const savedSt0 = cur ? firstStatement(cur.claim) : null;
	// 结论行上的「这是第几版、之前看过几次结论再改、改了什么」(分叉路径写在结论旁)
	const versionLine = React.useMemo(()=>{
		if(!cur || !cur.versions.length || !run0){ return []; }
		const saw = cur.versions.filter((v)=>v.sawResult).length;
		const changes = changesOf(cur.versions[0].claim, cur.claim, techOptions);
		const why = cur.versions[0].reason ? `理由：${cur.versions[0].reason}` : '';
		return [`第 ${cur.versions.length + 1} 版`, saw ? `之前 ${saw} 版跑出过结论后再改` : '', changes.length ? `比上一版：${changes.join('；')}` : '', why].filter(Boolean);
	}, [cur, run0, techOptions]);
	const storageBytes = React.useMemo(()=>verifyStorageBytes(), [claims, trash, draftIds]);   // eslint-disable-line react-hooks/exhaustive-deps
	const moreMenu = {
		items: [
			{ key: 'json', label: '以命题文件编辑…' },
			{ key: 'dup', label: '复制一份（做变体）' },
			{ type: 'divider' },
			{ key: 'export', label: '导出命题文件（给命令行出凭据；存好后这一版锁定）' },
			{ key: 'exportAll', label: '导出整条（含旧版留档与运行记录）' },
			{ key: 'import', label: IMPORT_MENU_LABEL },
			...(cur && cur.versions.length ? [{ key: 'versions', label: `旧版留档 ${cur.versions.length} 份` }] : []),
			{ type: 'divider' },
			{ key: 'remove', danger: true, label: '删除这条断语（进回收站）' },
		],
		// 先收起菜单再做事(删掉这一条时菜单所在的那一行会卸载:菜单还开着就会在卸载后再改状态)
		onClick: ({ key })=>{ setMoreOpen(false); if(key === 'json'){ openJson(); }else if(key === 'dup'){ duplicate(); }else if(key === 'import'){ importAny(); }else if(key === 'export'){ exportClaim(); }else if(key === 'exportAll'){ askExportEntry(); }else if(key === 'versions'){ versionsOpenerRef.current = null; setViewVersion(-1); setVersionsOpen(true); }else if(key === 'remove'){ askRemove(); } },
	};
	// 锁定与留档:锁定时刻、完整指纹、第几版与改版理由、这一版跑过几次;锁定是怎么回事直接写出来(不藏在悬停提示里)。
	//   最上面一行的锁定小字点了展开这一节(焦点落到它的标题行上)
	const archiveRef = React.useRef(null);
	const focusArchive = ()=>{ const el = archiveRef.current; if(!el){ return; } el.open = true; const h = el.querySelector('summary'); if(typeof el.scrollIntoView === 'function'){ el.scrollIntoView({ block: 'nearest' }); } if(h){ h.focus(); } };
	const oldVersions = cur ? cur.versions : [];
	const sawCount = oldVersions.filter((v)=>v.sawResult).length;
	const versionInfo = cur ? [`第 ${oldVersions.length + 1} 版`, oldVersions.length ? (sawCount ? `之前 ${sawCount} 版跑出过结论后再改` : '之前的版本都没跑出结论就改了') : '还没改过版', oldVersions[0] && oldVersions[0].reason ? `改出这一版的理由：${oldVersions[0].reason}` : ''] : [];
	const lockText = cur && !atHome ? (cur.locked ? `第 ${oldVersions.length + 1} 版 · 已锁定 ${fmtTime(cur.locked.at)}` : (oldVersions.length ? `第 ${oldVersions.length + 1} 版 · 还没锁定` : '还没锁定')) : '';
	// 怎么定的:先写定再验 / 从「差别最大」里挑出来、换了一批人验 / 就在挑它的那批人里验(事后)
	const clue = clueStatus(bodyNow);
	const clueRow = (
		<React.Fragment><dt>怎么定的</dt><dd className={clue.state === 'same' ? 'is-warn' : undefined}>{clue.state === 'none' ? '先写定，再验' : (clue.state === 'fresh' ? '挑出来的，换一批人验' : '事后：在挑它的那批人里验')}
			{clue.clues.map((x)=><span key={x.role} className="verify-dl-note"><span>{x.role === 'cond' ? '条件' : '结果'}</span>{'：'}<span>{x.mine ? `我的命盘 ${x.n} 张里` : `名人库 ${x.level} 级第 ${x.from}–${x.to} 人里`}</span> <span>{`比了 ${x.compared} 项`}</span> · <span>{`校正后 p = ${x.q}`}</span></span>)}</dd></React.Fragment>
	);
	const archive = atHome || !cur ? (
		<Fold title="锁定与留档" sub="还没存下" className="verify-archive" open><dl className="verify-dl">{clueRow}<dt>锁定于</dt><dd>还没锁定：第一次完整运行（或导出命题文件）前锁定</dd><dt>版本</dt><dd>还没改过版</dd></dl></Fold>
	) : (
		<Fold title="锁定与留档" sub={lockText} innerRef={archiveRef} className="verify-archive" open>
			<dl className="verify-dl">
				{clueRow}
				<dt>锁定于</dt>
				<dd>{cur.locked ? fmtFull(cur.locked.at) : '还没锁定：第一次完整运行（或导出命题文件）前锁定'}{cur.locked && cur.locked.viaCertificate ? <span className="verify-dl-note">导入凭据时才锁的：凭据之前已在命令行跑过{cur.lastRun && cur.lastRun.mode === 'certificate' ? `（凭据文件存于 ${fmtTime(cur.lastRun.at)}）` : ''}，不算「跑之前锁定」</span> : null}</dd>
				{cur.locked ? <React.Fragment><dt>指纹</dt><dd><code className="verify-fp">{fpGroups(cur.locked.fp)}</code><span className="verify-dl-note">命题规范化后的 SHA-256，与命令行凭据同一算法。</span>{cur.locked.anonymized ? <span className="verify-dl-note">导出时去掉了人名：指纹按去掉人名后的命题算，锁定时刻不变。</span> : null}</dd></React.Fragment> : null}
				<dt>版本</dt><dd><DotLine parts={versionInfo} /></dd>
				{(cur.runLog || []).length ? <React.Fragment><dt>运行</dt><dd><span>这一版跑过 {cur.runLog.length} 次</span><ul className="verify-runlog">{cur.runLog.map((x)=><li key={x.at}>{fmtTime(x.at)} · {x.partial ? '未跑完' : (x.verdicts[0] && savedSt0 ? verdictLabel(savedSt0.kind, x.verdicts[0]) : '—')}</li>)}</ul></dd></React.Fragment> : null}
			</dl>
			<p className="verify-hint">锁定 = 第一次完整运行（或导出给命令行）前，记下命题的指纹与时刻。之后再改命题，这一版连同它的结果留档、新版重新锁定：「看了结果再改断语」在记录里看得出来。试跑与只改断语名都不算。</p>
			<div className="verify-acts is-start">
				{oldVersions.length ? <XQButton size="small" onClick={(e)=>{ versionsOpenerRef.current = e.currentTarget; setViewVersion(-1); setVersionsOpen(true); }}>旧版留档 {oldVersions.length} 份</XQButton> : null}
				<XQButton size="small" onClick={askExportEntry}>导出整条（含留档与运行记录）…</XQButton>
			</div>
		</Fold>
	);
	// 前提:判定时全部当真的东西(证据链每一步按这里的名目标出用到哪几条)
	// 带检验的命题不止一条时一起判,门槛按校正后的算(与内核 finalizeStatements 同一口径:「是否全都」不检验、不算条数)
	const nTested = claimStatements(bodyNow).filter((x)=>x && x.kind !== 'implication').length;
	const corrMethod = bodyNow && bodyNow.correction !== undefined ? `${bodyNow.correction}` : 'bonferroni';
	const corrNote = nTested > 1 && corrMethod !== 'none' ? (corrMethod === 'holm' ? `命题文件里 ${nTested} 条带检验的命题一起判：门槛按 Holm 逐步校正（按 p 从小到大逐条放宽）。` : `命题文件里 ${nTested} 条带检验的命题一起判：门槛按 Bonferroni 校正（每条 α ÷ ${nTested}）。`) : '';
	const alt0 = altOfStatement(st0);
	const sided = alt0 === 'two-sided' ? '双侧' : '单侧';
	const predNote = (spec)=>{
		if(!spec){ return []; }
		const k = predKind(spec);
		if(k === 'technique'){
			const n = Array.isArray(spec.contains) ? spec.contains.length : 1;
			const how = spec.number !== undefined ? '按数值比较。' : (spec.regex !== undefined ? '照盘面表格逐行认，认得出 = 是。' : (n > 1 ? '这几个词都出现 = 是。' : '出现这个词 = 是。'));
			return [spec.section ? `起盘后只看「${spec.section}」段。` : '起盘后看整盘文字。', how];
		}
		if(k === 'event'){ return [sample.mine ? '人生事件里记了这一类 = 是。' : '生平里记有这一类事件 = 是；没记的看下一条。']; }
		if(k === 'field'){ return [spec.field === 'summary' ? '看英文简介；没有简介的人不进计数。' : '按资料里这一项判。']; }
		return [];
	};
	// 一边有几条时:几条之间怎么算写在前面,各条的看法去重后列出
	const sideOf = (role)=>{
		const g = readGroup(bodyNow, role);
		const text = groupTitle(g, techOptions) || (g.parts.some((p)=>p.deep) ? '写在命题文件里的一组' : (g.parts.length ? '还空着' : (g.name ? '写在命题上的判据' : '没有')));
		const notes = g.parts.filter((p)=>!p.deep).reduce((all, p)=>all.concat(predNote(p.spec)), []).filter((x, i, all)=>all.indexOf(x) === i);
		return { value: text, note: (g.parts.length > 1 ? [g.join === 'any' ? '满足一条就算。' : '全都满足才算。'] : []).concat(notes) };
	};
	const cmpWord = alt0 === 'less' ? '低于' : (alt0 === 'two-sided' ? '不同于' : '高于');
	const methodText = !st0 ? '' : (st0.kind === 'association' ? `比两组人：有条件那组里结果为是的比例，是不是明显${cmpWord}没条件那组。用费希尔精确检验（${sided}）。`
		: (st0.kind === 'rate' ? `数结果为是的比例，看是不是明显${cmpWord}对照比例。用二项精确检验（${sided}）。`
			: '逐人看：满足条件的人是不是都满足结果。一个反例就判「有反例」；没有反例只说明「没碰到反例」。'));
	const passText = st0 && st0.kind !== 'implication' ? `p 不超过门槛${nTested > 1 ? '（校正后的）' : ''}${st0.kind === 'association' && st0.minLift !== undefined ? `、且倍数不低于 ${st0.minLift}，` : ''}才算支持。` : '';
	const premises = st0 ? [
		{ label: '怎么判', value: methodText, note: [passText, corrNote] },
		{ label: '样本', value: sampleText, note: [sample.mine ? '你存的命盘。' : (sample.celebrities ? '内置名人库，按编号取。' : '命题文件里写的命例。'), excludedNow.length ? `已排除 ${excludedNow.length} 例（理由在命题文件的说明里）。` : ''] },
		st0.kind === 'rate' && !rateCondition(st0) ? { label: '条件', value: '不设条件：看整批人', note: [] } : { label: '条件', ...sideOf('cond') },
		{ label: '结果', ...sideOf('result') },
		sample.mine ? { label: '没记的事', value: '命主实况答「不详」、人生事件一条没记的人不进计数', note: ['结论只代表你存的这批命盘。'] }
			: (sample.celebrities ? { label: '没记的事', value: '生平里没写的，按「没有」算', note: ['没记结婚不等于没结婚。'] } : { label: '没记的事', value: '照命题文件里命例写的算', note: [] }),
		shownRun && !stale && shownRun.mode === 'certificate'
			? { label: '排盘设置', value: '这次结果是命令行凭据：用出厂设置、按命题里的「此刻」钉住', note: ['在本机运行则用你现在的排盘设置。'] }
			: { label: '排盘设置', value: '用你现在的排盘设置', note: ['本机运行别人复现不了；要可复核的凭据，照下面「别人怎么复核」导出给命令行跑（用出厂设置、按命题里的「此刻」钉住）。'] },
		st0.kind === 'implication' ? { label: '严格程度', value: '一个反例就算有反例，不做统计检验', note: [] }
			: { label: '严格程度', value: `${alphaLabel(alpha)}（α = ${alpha}，${sided}）`, note: [(ALPHA_OPTIONS.find((o)=>o.value === alpha) || {}).full || ''] },
	] : [];
	// 「AI 导出」:这条断语、前提与结果(折起来的检验细节、怎么算的、锁定与留档也写全)
	useOwnExport('verify', (c)=>{
		const el = rootRef.current;
		if(atHome || !cur || !st0 || !isOnScreen(el)){ return null; }
		const part = (sel, id, firstTitle)=>c.domSections(el.querySelector(sel), { id, firstTitle, skip: '.verify-recheck, .verify-premises, .verify-acts, .verify-prev-head' });
		return {
			title: '验证',
			head: [{ k: '断语', v: titleParts(claim, techOptions).length ? c.join(titleParts(claim, techOptions), ' → ') : c.raw(cur.title), top: true }, { k: '出处', v: cur.source ? c.raw(`《${cur.source.title}》${cur.source.chapterTitle || ''}`) : '' }],
			sections: [
				...part('.verify-outcome', 'out', '结果'),
				c.section('premises', 'relation', '前提', [c.kvs(premises.map((x)=>({ k: x.label, v: c.join([x.value].concat(x.note || []).filter(Boolean), ' · ') })))], { pages: 'verify' }),
				...part('.verify-aside', 'side', '依据'),
			],
		};
	});
	const claimBase = cur && !atHome ? fileBase(cur.title, '命题') : '命题';
	const version = cur && viewVersion >= 0 ? cur.versions[viewVersion] : null;
	const closeVersions = ()=>{ setVersionsOpen(false); setViewVersion(-1); const back = versionsOpenerRef.current; setTimeout(()=>{ const el = back && back.isConnected ? back : moreBtnRef.current; if(el && el.focus){ el.focus(); } }, 0); };
	const versionsHeadRef = React.useRef(null);
	React.useEffect(()=>{ if(!versionsOpen){ return undefined; } const t = setTimeout(()=>{ if(versionsHeadRef.current){ versionsHeadRef.current.focus(); } }, 60); return ()=>clearTimeout(t); }, [viewVersion, versionsOpen]);
	const fromVersion = (v, i)=>create({ ...JSON.parse(JSON.stringify(v.claim)), title: `${(cur && cur.title) || '断语'}（第 ${cur.versions.length - i} 版另建）`.slice(0, 120) });
	const resultActions = cur && run0 && !stale ? {
		onAskRate: st0 && st0.kind === 'implication' ? ()=>{ const n = claimWithKind(claim, 'rate'); if(n){ edit(n); } notify('info', '已改问「占几成」：看有条件的人里结果占几成（Ctrl+Z 可撤销）'); } : null,
		onRetest: cur.claim.cases && cur.claim.cases.celebrities && Number.isInteger(cur.claim.cases.limit) ? retestNext : null,
		onOpenSample: ()=>{ const box = rootRef.current && rootRef.current.querySelector('[data-tok="样本"]'); /* 认控件用不随界面语言变的标记 */ const b = box && (box.querySelector('.ant-input-number-input') || box.querySelector('input:checked') || box.querySelector('input, button'));   // 「我的命盘」没有人数可填:落到「样本从哪取」
			if(b){ b.focus(); if(b.select && b.type !== 'radio'){ b.select(); } if(typeof box.scrollIntoView === 'function'){ box.scrollIntoView({ block: 'nearest' }); } } },
	} : null;
	const failActions = { onRetry: ()=>run(), onCopyDiag: (diag)=>{ copyTextSmart(`断语：${(cur && cur.title) || ''}\n${diag}`).then((ok)=>{ if(ok){ notify('success', '已复制诊断信息'); }else{ message.error('没能复制'); } }); } };

	// 右栏(页窄时接在结果下面)
	const showRun = !atHome && (shownRun || failedRun || unsavedRun);
	const hasOutcome = !!showRun || !!(!atHome && runningHere);
	const panelsOpen = benchOpen === null ? !hasOutcome : benchOpen;
	const openDefs = ()=>{ setDefsTick((x)=>x + 1); setTimeout(()=>{ const el = rootRef.current && rootRef.current.querySelector('.verify-defs summary'); if(el && el.focus){ el.focus(); if(typeof el.scrollIntoView === 'function'){ el.scrollIntoView({ block: 'nearest' }); } } }, 30); };
	const runProps = !atHome && shownRun ? { run: withRateCond(shownRun, shownClaim), stale, phrases, techName, refsFor: run0 && st0 ? (st0.id || 's1') : '' } : null;
	const aside = (
		<React.Fragment>
			{premises.length ? <Fold title="前提" className="verify-premises" open><dl className="verify-prem">{premises.map((x)=><React.Fragment key={x.label}><dt>{x.label}</dt><dd><b>{x.value}</b>{x.note && x.note.filter(Boolean).length ? <small>{sentenceSpans(x.note)}</small> : null}</dd></React.Fragment>)}</dl></Fold> : null}
			{wide && runProps ? <VerifyResults part="aside" key={`a:${cur.id}:${shownRun.at}`} {...runProps} /> : null}
			{archive}
			<Fold title="别人怎么复核" className="verify-recheck" open={wide && !runProps}>
				<ol className="verify-howto">
					<li><b>导出命题文件</b><p>{sentenceSpans(['条件、结果、样本、严格程度原样写进去；存好后这一版锁定。', sample.mine ? '你的命例会另存成一个文件，两个要放在一起。' : ''])}</p>{atHome ? null : <XQButton size="small" onClick={exportClaim}>导出命题文件…</XQButton>}</li>
					<li><b>在终端跑</b><p><code className="horosa-script-keep">./horosa verify {shellName(claimBase)}</code></p><p>得到凭据：计数、p、门槛、裁决。</p></li>
					<li><b>导入凭据</b><p>指纹对上哪一版就挂到哪一版；哪一版都对不上不导入。</p>{atHome ? null : <XQButton size="small" onClick={importAny}>导入凭据…</XQButton>}</li>
				</ol>
			</Fold>
		</React.Fragment>
	);
	const busyLine = running && !runningHere ? <p className="verify-busy">「{runningTitle.slice(0, 16)}」正在运行{progress && progress.total ? ` ${progress.done} / ${progress.total}` : ''} <XQButton size="small" type="link" onClick={()=>pick(runningId)}>去看</XQButton><XQButton size="small" type="link" onClick={stopRun}>停下</XQButton></p> : null;

	return (
		<div className={`verify-app${layoutClass}`} ref={rootRef}>
			<div className="verify-sr-only" role="status" aria-live="polite">{announce}</div>
			<VerifyList claims={claims} trash={trash} curId={atHome ? '' : curId} onPick={pick} onCreate={openHome} collapsed={collapsed} onToggle={toggleCollapsed} runningId={runningId} draftIds={draftIds}
				clearToken={clearToken} trashCount={trash.length} onOpenTrash={()=>setTrashOpen(true)} onImport={importAny} storageBytes={storageBytes} storageWarn={storageBytes > VERIFY_STORE_WARN_BYTES} />
			<main className={`verify-main${atHome ? ' verify-home' : ''}${panelsOpen ? ' is-asking' : ''}`}>
				{atHome ? (
					<header className="verify-top"><div className="verify-top-main"><h2 className="verify-title">新的一句</h2></div></header>
				) : (
					<React.Fragment>
						<header className="verify-top">
							<div className="verify-top-main">
								<TitleEdit key={curId} value={cur.title || ''} onCommit={rename} />
								{cur.importedAt ? <button type="button" className="verify-imported" aria-expanded={importNoteOpen} aria-controls="verify-imported-note" aria-describedby="verify-imported-note" onClick={()=>setImportNoteOpen((x)=>!x)}>导入</button> : null}
								{cur.source ? <button type="button" className="verify-link verify-source" onClick={openSource}><XQIcon name="book" className="verify-lock-ic" /><span>《{cur.source.title}》{cur.source.chapterTitle}</span><span>回到原文 ›</span></button> : null}
							</div>
							<button type="button" className="verify-lock" onClick={focusArchive} aria-label={`${lockText}（看锁定与留档）`}><XQIcon name="lock" className="verify-lock-ic" />{lockText}</button>
							<XQDropdown trigger={['click']} menu={moreMenu} placement="bottomRight" open={moreOpen} onOpenChange={setMoreOpen}><button ref={moreBtnRef} type="button" className="verify-icon-btn is-more" aria-haspopup="menu" aria-expanded={moreOpen} aria-label="更多：命题文件、复制、导入导出、旧版、删除" title="更多"><XQIcon name="more" /></button></XQDropdown>
						</header>
						{cur.importedAt ? <p id="verify-imported-note" className={importNoteOpen ? 'verify-hint' : 'verify-sr-only'}>从导出的整条断语文件导入于 {fmtTime(cur.importedAt)}。标「导入」的运行是在别的电脑上跑的；在本机跑的不标。</p> : null}
						{cur.quote && (cur.title || '').indexOf(cur.quote) < 0 ? <p className="verify-quote horosa-script-keep">「{cur.quote}」</p> : null}
					</React.Fragment>
				)}
				<section className="verify-sent" aria-label={atHome ? '写一句来验' : '这条断语'}>
					<VerifyComposer key={atHome ? 'home' : curId} resetKey={atHome ? 'home' : curId} claim={bodyNow} onEdit={atHome ? editHome : edit} techOptions={techOptions} onOpenJson={atHome ? null : openJson} open={panelsOpen} onOpen={setBenchOpen} canShut={hasOutcome} paused={running}>
						{!atHome && runningHere && progress ? null : (
							<div className="verify-acts is-run">
								{atHome ? <XQButton className="verify-go" onClick={keepHome}>只存下，先不验</XQButton> : <XQButton className="verify-go" onClick={()=>run(TRIAL_N)} disabled={running || (!!compileErr && !blanks.length)} title="只看判据写得对不对：不下结论、不锁定">先试 {TRIAL_N} 人</XQButton>}
								<XQButton type={!atHome && run0 && runConclusive(run0) && !stale && !dirty ? 'default' : 'primary'} className="verify-go" onClick={()=>(atHome ? runHome() : run())} disabled={running || (!atHome && !!compileErr && !blanks.length)} title="Ctrl+Enter">{runLabel}</XQButton>
							</div>
						)}
					</VerifyComposer>
					{/* 命题报错就近写在句子下面(不用 alert:打字时每个字都触发一次);运行 / 保存时再报一次 */}
					{compileErr && st0 && !blanks.length ? <p className="verify-err">{compileErr}</p> : null}
					{!atHome && dirty ? (
						<p className={`verify-dirty${draftConflict ? ' is-conflict' : ''}`}>
							<span>{draftConflict ? '没存的改动基于的那一版之后又变了（别处存过或恢复了备份）：保存会以现在这份为准。' : (draftFromBefore ? `上次（${fmtTime(draftMeta.at)}）有没存的改动。` : '已锁定：改动先存成待定新版。')}</span>
							<XQButton size="small" type="link" onClick={()=>requestSave()} title="Ctrl+S">保存</XQButton><XQButton size="small" type="link" onClick={discard}>放弃</XQButton>
						</p>
					) : null}
					{busyLine}
					{!atHome && runningHere && progress ? (
						<div className="verify-progress">
							<div className="verify-progress-dots" role="progressbar" aria-label="运行进度" aria-valuemin={0} aria-valuemax={progress.total || 0} aria-valuenow={progress.done} aria-valuetext={progress.total ? `已判 ${progress.done} / ${progress.total} 人` : '正在准备样本'}><RunDots done={progress.done} total={progress.total} /></div>
							<div className="verify-progress-t"><p>{stopping ? '正在停下…（算完手上这几例）' : (progress.total ? sentenceSpans([`逐个起盘，已看 ${progress.done} / ${progress.total} 人。`, eta(progress, runStart.current) ? `约还要 ${eta(progress, runStart.current)}。` : '']) : '正在准备样本…')}</p>{progress.done ? null : <SlowStart />}</div>
							<XQButton onClick={stopRun} disabled={stopping}>{stopping ? '正在停下…' : '停下'}</XQButton>
						</div>
					) : null}
				</section>
				{showRun ? (
					<section className={`verify-outcome${runningHere ? ' is-waiting' : ''}`} aria-label="结果">
						{prevDiff && savedSt0 ? <p className="verify-warn" role="note">{sentenceSpans([
							`这一版在 ${fmtTime(prevDiff.at)} 跑出过「${prevDiff.partial ? '未跑完' : verdictLabel(savedSt0.kind, prevDiff.verdicts[0])}」，和最近一次不同：同一版命题换了排盘设置或资料再跑，结论会变。`,
							prevDiffSettings && prevDiffSettings.length ? `两次的排盘设置差在：${prevDiffSettings.slice(0, 6).map((d)=>d.key).join('、')}${prevDiffSettings.length > 6 ? ` 等 ${prevDiffSettings.length} 项` : ''}。` : (prevDiffSettings ? '两次的排盘设置一样：多半是资料变了。' : ''),
							'每一次都记在「锁定与留档」里。'])}</p> : null}
						{unsavedRun ? (
							<div className="verify-unsaved">
								<p className="verify-warn" role="note">{sentenceSpans([`${unsavedRun.why}。`, '下面是这次的结果，没有存进断语库（到下一次运行为止都在这里）。'])} <XQButton size="small" onClick={()=>exportUnsavedRun(unsavedRun)}>导出这次结果</XQButton></p>
								<VerifyResults key={`u:${cur.id}:${unsavedRun.run.at}`} run={withRateCond(unsavedRun.run, unsavedRun.claim)} phrases={wordsOf(unsavedRun.claim, techOptions)} techName={techName} headingRef={headingRef} unsaved readonly onOpenCase={openCase} />
							</div>
						) : null}
						{failedRun ? <VerifyResults key={`f:${cur.id}:${failedRun.at}`} run={failedRun} techName={techName} headingRef={unsavedRun ? undefined : headingRef} unsaved actions={failActions} sampleText={sampleText} /> : null}
						{(failedRun || unsavedRun) && shownRun ? <p className="verify-hint verify-prev-head">之前的结果（没有被这次盖掉）：</p> : null}
						{runProps && clue.state === 'same' && !stale && runConclusive(shownRun) ? <p className="verify-warn" role="note">事后：这一条就是在这批人里挑出来的，这次的结论不能当验证。</p> : null}
						{runProps ? <VerifyResults part={wide ? 'main' : ''} key={`${cur.id}:${shownRun.at}`} {...runProps} staleText={staleText} excluded={excludedNow} headingRef={failedRun || unsavedRun ? undefined : headingRef}
							onExclude={shownRun.mode === 'app' ? askExclude : null} onOpenCase={openCase} versionLine={versionLine} actions={resultActions} defsTick={defsTick} onOpenDefs={wide ? openDefs : undefined} /> : null}
					</section>
				) : (atHome || runningHere ? null : <BlankResult kind={st0 ? st0.kind : ''} />)}
				{atHome ? <Examples techOptions={techOptions} onExample={runExample} busy={running} /> : null}
				{wide ? null : <div className="verify-aside is-below">{aside}</div>}
			</main>
			{wide ? <aside className="verify-aside" aria-label="依据">{aside}</aside> : null}
			<XQDrawer title="命题文件" width={560} open={jsonOpen} onClose={closeJson} className="verify-json-drawer" destroyOnClose
				footer={<div className="verify-acts"><XQButton onClick={closeJson}>取消</XQButton><XQButton type="primary" onClick={applyJson}>按这份更新</XQButton></div>}>
				<p className="verify-hint">与命令行 <code>./horosa verify</code> 同一格式；完整写法在终端跑 <code>./horosa verify --explain</code>。数值比较、只在某一人群里判、多条命题在这里写。</p>
				<XQInput.TextArea value={jsonText} onChange={(e)=>{ setJsonText(e.target.value); setJsonErr(''); }} autoSize={{ minRows: 18, maxRows: 40 }} aria-label="命题文件" className="verify-json-area" spellCheck={false} />
				{jsonErr ? <p className="verify-err" role="alert">{jsonErr}</p> : null}
				<p className="verify-hint">要可复核的凭据：「⋯ → 导出命题文件」（存好后这一版锁定），在终端跑 <code>./horosa verify 文件名.json</code>（按命题里的「此刻」钉住、用出厂设置），再「⋯ → {IMPORT_MENU_LABEL}」选凭据。别人跑 <code>./horosa verify --check certificate.json</code>，判定层必须逐字一致。</p>
			</XQDrawer>
			<XQDrawer title={version ? `旧版 · 锁定于 ${fmtTime(version.lockedAt)}` : '旧版留档'} width={version ? 720 : 520} open={versionsOpen} onClose={closeVersions} className="verify-json-drawer">
				{version ? (
					<React.Fragment>
						<XQButton size="small" type="link" onClick={()=>setViewVersion(-1)} ref={versionsHeadRef}>‹ 回到旧版列表</XQButton>
						<p className="verify-hint">只读：这一版的命题与它最后一次的结果。指纹 {version.fp.slice(0, 16)}…{version.tampered ? ' · 锁定后命题在别处被改过，留档的是改过的内容' : ''}{version.anonymized ? ' · 导出时去掉了人名：指纹按去掉人名后的命题算' : ''}{version.anonymizedClaimOnly ? ' · 导出时去掉了人名：留档的命题去了名，指纹没换 —— 仍是锁定时那份命题的（那份原命题不在手边，算不出去名后的指纹）' : ''}</p>
						{version.reason ? <p className="verify-line">改出下一版的理由：{version.reason}</p> : null}
						<p className="verify-line horosa-script-keep">{titleOf(version.claim, techOptions) || '（判据在命题文件里看）'}</p>
						<div className="verify-acts is-start"><XQButton size="small" onClick={()=>{ closeVersions(); fromVersion(version, viewVersion); }}>用这一版另建一条</XQButton></div>
						<details className="verify-fold"><summary><b>命题文件</b></summary><pre className="verify-json-area verify-pre">{JSON.stringify(version.claim, null, 2)}</pre></details>
						<VerifyResults key={`v:${version.fp}:${version.lockedAt}`} run={withRateCond(version.lastRun, version.claim)} phrases={wordsOf(version.claim, techOptions)} techName={techName} onOpenCase={openCase} readonly />
					</React.Fragment>
				) : (
					<React.Fragment>
						<p className="verify-hint" ref={versionsHeadRef} tabIndex={-1}>锁定之后改过命题，旧版连同它的结果都留在这里（只在删除整条断语时一起进回收站）。每一份写着比下一版改了什么、为什么改。</p>
						<ul className="verify-versions">{(cur ? cur.versions : []).map((v, i)=>{
							const newer = i === 0 ? (cur && cur.claim) : cur.versions[i - 1].claim;
							const changes = changesOf(v.claim, newer, techOptions);
							return (
								<li key={`${v.fp}-${v.retiredAt || 0}`}>
									<button type="button" className="verify-item" onClick={()=>setViewVersion(i)}>
										<b>第 {cur.versions.length - i} 版 · 锁定于 {fmtTime(v.lockedAt)}</b>
										<span>{v.lastRun ? claimVerdictText({ lastRun: v.lastRun }) : '没跑过'}{v.sawResult ? ' · 跑出过结论后改的' : ''}{v.tampered ? ' · 锁定后被改过' : ''}</span>
										{changes.length ? <span>到下一版：{changes.join('；')}</span> : null}
										{v.reason ? <span>理由：{v.reason}</span> : null}
									</button>
								</li>
							);
						})}</ul>
					</React.Fragment>
				)}
			</XQDrawer>
			<XQDrawer title={`回收站（${trash.length} 条）`} width={480} open={trashOpen} onClose={()=>setTrashOpen(false)} className="verify-json-drawer"
				footer={trash.length ? <div className="verify-acts"><XQButton danger onClick={()=>Modal.confirm({ className: 'verify-modal', title: `清空回收站（${trash.length} 条）？`, content: '清空后找不回来了（全量备份里还有的除外）。', okText: '清空回收站', okButtonProps: { danger: true }, cancelText: '取消', autoFocusButton: 'cancel', onOk: ()=>{ const r = emptyTrash(); if(!r.ok){ message.error(STORE_FAIL); } } })}>清空回收站</XQButton></div> : null}>
				{!trash.length ? <p className="verify-hint">回收站是空的。删掉的断语连同旧版留档与结果放在这里，最多 {TRASH_MAX} 条，可以放回。</p> : (
					<ul className="verify-versions">{trash.map((t)=>(
						<li key={`${t.id}-${t.deletedAt}`} className="verify-trash-item">
							<div><b className="horosa-script-keep">{t.entry.title}</b><span>删于 {fmtTime(t.deletedAt)} · {claimVerdictText(t.entry)}{t.entry.versions.length ? ` · ${t.entry.versions.length} 份旧版留档` : ''}</span></div>
							<div className="verify-acts">
								<XQButton size="small" type="primary" onClick={()=>{ const r = restoreFromTrash(t.id); if(r.ok){ setCurId(t.id); notify('success', r.merged ? `已放回「${t.entry.title}」：库里已有同一条（恢复备份时回来的），两份的旧版留档与运行记录已并在一起` : `已放回「${t.entry.title}」`); }else{ message.error(r.full ? `断语库已满 ${VERIFY_CLAIMS_MAX} 条：先删掉一些` : STORE_FAIL); } }}>放回</XQButton>
								<XQButton size="small" danger onClick={()=>Modal.confirm({ className: 'verify-modal', title: `永久删除「${quoteInner(t.entry.title.slice(0, 20))}」？`, content: '永久删除后找不回来了（全量备份里还有的除外）。', okText: '永久删除', okButtonProps: { danger: true }, cancelText: '取消', autoFocusButton: 'cancel', onOk: ()=>{ const r = purgeTrash(t.id); if(!r.ok){ message.error(STORE_FAIL); } } })}>永久删除</XQButton>
							</div>
						</li>
					))}</ul>
				)}
			</XQDrawer>
			<XQModal className="verify-modal" title={exDlg ? `排除 ${exDlg.keys.length} 人（资料有误）` : '排除'} open={!!exDlg} onCancel={()=>setExDlg(null)} onOk={doExclude} okText="排除" cancelText="取消" okButtonProps={{ disabled: exReason.trim().length < 2 }} destroyOnClose>
				{exDlg ? (
					<div className="verify-form">
						<p className="verify-line horosa-script-keep">{exDlg.keys.map((k)=>(exDlg.names[k] || {}).name || k).join('、')}</p>
						<label className="verify-f-label" htmlFor="verify-ex-reason">理由（必填，至少两个字：资料上哪里有误）</label>
						<XQInput.TextArea id="verify-ex-reason" autoFocus value={exReason} onChange={(e)=>setExReason(e.target.value)} onKeyDown={(e)=>{ if(e.key === 'Enter' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); doExclude(); } }} autoSize={{ minRows: 2, maxRows: 6 }} maxLength={200} placeholder="如：出生时刻有两说，资料等级应为 C" aria-describedby="verify-ex-help" />
						<p className="verify-hint" id="verify-ex-help">写够两个字「排除」才能点（Ctrl+Enter 也行）。理由与排除的人写进命题（命题改了，{cur && cur.locked ? '这一版连同结果留档，' : ''}要重新运行）。只从反例里排除会让结果偏向「没碰到反例」：排除要有资料上的理由，谁来复核都看得到。</p>
					</div>
				) : null}
			</XQModal>
			<XQModal className="verify-modal" title="导出整条断语" open={!!exportDlg} onCancel={()=>setExportDlg(null)} okText="导出" cancelText="取消" destroyOnClose onOk={()=>{ const d = exportDlg; setExportDlg(null); exportEntry(d.strip); }}>
				{exportDlg ? (
					<div className="verify-form">
						<p className="verify-hint">文件里有命题、出处、锁定记录、旧版留档与每次运行的摘要，可以在别的机器上「导入」放回。反例与「看几例」里有人名与出生时间{cur && cur.claim && cur.claim.cases && cur.claim.cases.mine ? '（样本是「我的命盘」：就是你存的那些人）' : '（名人库里的公开资料）'}；不含地点与经纬度。给别人之前想一想。</p>
						<XQCheckbox checked={exportDlg.strip} onChange={(e)=>setExportDlg({ strip: e.target.checked })}>去掉人名与出生时间（编号留着，复核时对得上）</XQCheckbox>
					</div>
				) : null}
			</XQModal>
			<XQModal className="verify-modal" title="库里已有这一条断语" open={!!importDup} onCancel={()=>setImportDup(null)} destroyOnClose
				footer={<div className="verify-acts"><XQButton onClick={()=>setImportDup(null)}>取消</XQButton><XQButton onClick={()=>{ const d = importDup; setImportDup(null); importAsNew(d.incoming, false); }}>另建一份副本</XQButton><XQButton type="primary" onClick={()=>{ const d = importDup; setImportDup(null); mergeImported(d.incoming).catch((e)=>notify('error', `没能并入：${e && e.message ? e.message : e}`)); }}>并入现有这一条</XQButton></div>}>
				{importDup ? (
					<div className="verify-form">
						<p className="verify-hint">文件里的这条与库里的「<span className="horosa-script-keep">{importDup.title}</span>」是同一条（编号相同，多半是从这台电脑导出、在别处跑过再带回来的）。</p>
						<p className="verify-hint">并入现有这一条：这一条照旧（名字、出处、当前命题不变），文件里带来的旧版留档与本机没有的运行（连同它们的逐例明细）并进来，本机已有的那几次照本机的；并完写明带来了什么。另建一份副本：库里多出一条「（导入）」，两条各管各的。</p>
					</div>
				) : null}
			</XQModal>
			<XQModal className="verify-modal" title="为什么改这一版？" open={!!reasonDlg} onCancel={()=>setReasonDlg(null)} okText="保存成新版" cancelText="先不存" okButtonProps={{ disabled: !reasonDlg || reasonDlg.reason.trim().length < 2 }} destroyOnClose
				onOk={()=>{ const d = reasonDlg; setReasonDlg(null); commitSave(d.reason.trim(), d.then); }}>
				{reasonDlg ? (
					<div className="verify-form">
						<p className="verify-hint">这一版已经跑出过完整结论。看过结论再改命题，改出的新版要写一句为什么改（记在留档的那一版上，结论旁写明「第几版、看过几次结论再改」，复核的人看得到 —— 开放科学登记里「偏离登记要说明理由」的做法）。</p>
						<label className="verify-f-label" htmlFor="verify-reason">理由（至少两个字）</label>
						<XQInput.TextArea id="verify-reason" autoFocus value={reasonDlg.reason} onChange={(e)=>setReasonDlg({ ...reasonDlg, reason: e.target.value })} autoSize={{ minRows: 2, maxRows: 6 }} maxLength={300} placeholder="如：条件的段名写偏了，改成「十神」那一段"
							onKeyDown={(e)=>{ if(e.key === 'Enter' && (e.metaKey || e.ctrlKey) && reasonDlg.reason.trim().length >= 2){ e.preventDefault(); const d = reasonDlg; setReasonDlg(null); commitSave(d.reason.trim(), d.then); } }} />
					</div>
				) : null}
			</XQModal>
		</div>
	);
}
