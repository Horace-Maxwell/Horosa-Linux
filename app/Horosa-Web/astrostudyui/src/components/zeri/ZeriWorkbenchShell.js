// 择日十家共用的壳:页顶「择日 / 看盘」两块。
//   看盘 = 各技法自己的三栏盘面(宿主交来的 board),左栏最顶上有「××择日…」按钮(ZeriEntry),点开是小窗口(ZeriFindWindow);
//   择日 = 同一套布局放大铺满的整页(ZeriFindPage)。两种大小共用这里的状态:条件、结果、判读缓存都一样,随便换。
//   从结果起了盘,盘面上方多一条「第几个 · 起止 · 上一个 / 下一个 · 回到结果 · 存进日历 · 存为事盘」(ZeriBoardStrip)。
// 两块一直挂着,切换只换谁看得见(visibility,不是 display:none):滚动位置、结果、口径钩子都留着;盘面照旧量得到自己的尺寸。
// 各家只交一份「派」描述(school)与宿主状态,同一套交互、同一套版式。
//
// school 字段:
//   key             分册名(常用条件 zeriStarters 等按它取)
//   name            技法名(「八字择日」;看盘左栏的按钮、导出文件名用它)        tech   小盘 ZeriMiniPanPopup 的技法键
//   title / disclaimer   窗口标题与旁边那行提醒(整页放在页顶)        entry   看盘左栏板块的名字(缺省 = name)
//   defaultDraftType     一进来「构造条件」先摆好的那一类(必须是本注册表的键)
//   types / newLeaf / newGroup / leafSummary                       条件注册表与构造器
//   categorySeed    类别显式优先序(注册表里出现的新类别自动追加,新增条件类绝不静默消失)
//   typeGroups      可选:自定分组 (types)=>[[组名, [键]]](天星按科目归类,不照注册表的 category)
//   store           方案库
//   continuous      true = 走星历的三家(天星 / 七政 / 印度):一段能连几天,公元前也排得出
//   sunriseTypes    按当地日出划分的条件(公元前算不出日出)
//   vocab           措辞覆盖(见 DEFAULT_VOCAB)
//   dayGrain        true = 日粒度(无时刻 / 无地点·参数,时长按天)
//   params          null | { fields: (props) => [字段描述] }
//                   字段描述:{ key, label, options | optionsFor(o) | groups(), dv?(缺省值), selectValue?(o), patch?(v), disabled?(o), when?(o), problem?(o), kind?: 'input' }
//   reloadFromBoard 真值 = 地点旁带「从主盘重载」(文字 = 悬停说明;宿主给 onReloadFromBoard;给不出来 = 按钮禁用)
//   pageCalibre     可选:「看盘」左栏里扫描也跟着用、设置里没列的几项(见 zeriCalibreSync.pageCalibreDiffs)
//   natalParams     可选:params 里属于用事人本命的键(印度的本命月宿 / 月座)
//   natal           null | { label, note?: (natal)=>节点 }   用事人本命(解锁「本命」组条件)
//   badge           null | { header, text: (row)=>字符串 }    结果行里的课 / 局 / 四柱
//   pan             (ctx)=>节点 | 缺省 ZeriMiniPan:结果旁边那一格的盘面本体;ctx = { row, props, w, h }     panHeight  盘高:(宽)=>高 | 'auto'
//   preview         (ctx)=>节点 | 缺省 ZeriMiniPanPopup:同一张盘放进可拖可缩的浮窗;ctx = { row, props, onClose }
//   schemeIo        可选 { toConfig(props), describe(config), apply(config, mode, props), snapshot(props) }:方案配置不是缺省形状的(天星:平铺一层)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { unstable_batchedUpdates } from 'react-dom';
import { message } from 'antd';
import './zeriFind.less';
import { XQSegmented } from '../xq-ui';
import { announceSave } from '../../utils/saveNotice';
import { ICS_MIME } from '../../utils/icsExport';
import { toDisplayScript } from '../../utils/scriptMode';
import { saveWholeReport } from '../../utils/wholeReport';
import { MODULE_SNAPSHOT_PREPARE_EVENT } from '../../utils/moduleSnapshotRefresh';
import { zeriRowsToIcs } from '../../utils/zeriCalendar';
import { zeriBadgeText, zeriBadgeHeader } from '../../utils/zeriBadgeText';
import ZeriMiniPanPopup from './ZeriMiniPanPopup';
import { formatGpsDms } from '../../divination/zeri/tianxingSnapshot';
import { auditTreeAgainstRegistry } from '../../divination/zeri/conditionTypes';
import { emptyNumberFieldError } from '../../divination/zeri/conditionFieldCheck';
import { getAt, mapAt, removeAt, dateStrOf, treeRunProblem, rangeProblem, eraProblem, downloadText, toCsv, localStampText, appendAt, moveBy, isGroupNode, collectUiLeaves } from './zeriTreeOps';
import { withFullDefaults } from './zeriOptionDefaults';
import { schemeOptionsOf } from '../../divination/zeri/zeriPageCalibre';
import { withLeafDefaults } from '../../divination/zeri/agentTree';
import { normalizeSavedNatal, restoredNatalInput } from './zeriNatal';
import { formatZoneLabel } from '../../utils/zoneText';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { civilJdnOfDateStr, civilDateStrOfJdn } from '../../utils/dateStrSafe';
import { zeriNow, zeriAutoZoneAt, zeriSavedGeo, rowMoment, boardReached } from './zeriHostUtils';
import { treeSummary } from './ZeriSchemeKit';
import { conditionText } from './conditionSummaryDisplay';
import { useZeriAnswer } from './ZeriAnswerPane';
import { ZeriFindPage, ZeriFindWindow, ZeriTitle } from './ZeriPages';
import { draftOf, draftProblem } from './ZeriConditionBuilder';
import { starterLeaves } from './zeriStarters';
import { ZeriWindowContext } from './ZeriEntry';
import { durationText } from './zeriResultModel';
import ZeriBoardStrip from './ZeriBoardStrip';
import { pageCalibreDiffs } from './zeriCalibreSync';

export { workbenchParamValue, workbenchParamLabel } from './ZeriCalibre';
export { scanProgressText, explainErrText } from './ZeriAnswerPane';

// 时辰粒度的缺省措辞(八家共用);奇门、天星、日粒度的黄历各自覆盖。整句写全,译文按整句查
export const DEFAULT_VOCAB = {
	action: '择时', runLabel: '择时', resultTitle: '择时结果', recent: '择时',
	rangeTitle: '时间范围·地点·设置', buildTitle: '构造条件', typeLabel: '条件类型', chosenTitle: '已选条件',
	emptyList: '尚无条件——左侧构造后点「添加到列表」。',
	clearAsk: (n)=>`清空全部 ${n} 条条件？清空后可点「撤销清空」恢复。`,
	presets: [['今日', 1], ['3天', 3], ['7天', 7], ['30天', 30]],
	countText: (n)=>`共 ${n} 个时段`, partText: (n)=>`以下 ${n} 个时段只是部分结果`, pickHint: '点击行即起盘看盘',
	startHeader: '开始(点击=起始时刻起盘)', endHeader: '结束(点击=结束时刻起盘)', startTitle: '以时段起始时刻起盘', endTitle: '以时段结束时刻起盘',
	emptyResult: '时间范围内无满足条件的时辰。',
	staleText: '⚠ 条件/时间范围已被修改：下方结果对应「上一次择时」——请重新点「择时」。',
	previewHeader: '盘', previewButton: '盘',
	board: '看盘',          // 页顶第二档、旁边那格盘的按钮
	allLoadLabel: '连时间地点载入',
};

// 类别序:显式优先序保持既有分组次序;注册表出现的新类别自动追加(曾为硬编码常量 = 下拉静默吞类)
export function categoryOrderOf(types, seed){
	const seen = (seed || []).slice();
	Object.keys(types).forEach((k)=>{
		const c = types[k].category;
		if(c && !seen.includes(c)){ seen.push(c); }
	});
	return seen;
}

// 撤销最多记几步
const UNDO_MAX = 40;

// 看盘那一层是各技法自己的盘页:译文按它自己那页的分区取(「空亡」在八字、奇门里是 Kong Wang,在天象条件里才是月亮空亡),不混进择日页的
const BOARD_PAGE = { tianxing: 'astrochart', qimen: 'dunjia', huangli: 'calendar', bazi: 'bazi', taiyi: 'taiyi', ziwei: 'ziwei', liureng: 'liureng', sanshi: 'sanshiunited', qizheng: 'guolao', india: 'indiachart' };

export default function ZeriWorkbenchShell(props){
	useUiScriptMode();   // 条件句按界面语言选拼法(中文整句 / 英日逐字段):任一档切换都重画
	const {
		school, board,
		open, onOpenFind, onOpenWindow, onClose, cfg, onCfgChange, geo, onGeoChange, options, onOptionsChange, optionDefaults, getSchemeOptions, onReloadFromBoard,
		natal, natalInput, onNatalInputChange, onResolveNatal, onClearNatal, onRestoreNatal,
		tree, frozenTree, frozenCfg, onTreeChange, onRun, onCancelScan, onPickInterval, onExplain, scanEpoch, resultsStale, staleCalibreNote,
		scanning, progress, results, truncated, scanErr, cancelled, onSave, pickText, boardMoved,
	} = props;
	const vocab = useMemo(()=>({ ...DEFAULT_VOCAB, ...(school.vocab || {}) }), [school]);
	const types = school.types;
	const day = !!school.dayGrain;
	const epoch = scanEpoch || 0;
	const opts = options || {};
	const store = school.store;
	const [selected, setSelected] = useState(null);   // 「已选条件」里点选的那一行(path);连接门四钮、替换、移动都对它
	const [windowOpen, setWindowOpen] = useState(false);   // 「看盘」上开着小窗口
	const lastSize = useRef('page');                  // 上一次用的是哪种大小:「回到结果」回那一种
	const [section, setSection] = useState(Array.isArray(results) ? 'results' : 'conditions');   // conditions 条件 | results 结果 | schemes 方案
	const [undo, setUndo] = useState([]);             // 撤销栈:{ after: 改之后的树, label, restore, merge }
	const [picked, setPicked] = useState(null);       // 正看 / 刚看的结果行:{ epoch, i, which }
	const [previewRow, setPreviewRow] = useState(null);
	const order = useMemo(()=>categoryOrderOf(types, school.categorySeed), [types, school]);
	const [draft, setDraft] = useState(()=>draftOf(school, school.defaultDraftType));   // 正在构造的那一条
	const answer = useZeriAnswer({ epoch, onExplain });
	// 本命换了(解析 / 清除 / 载入方案或存案)那一刻的输入;之后输入再改 = 本命待重新解析(渲染时就记,不等 effect,免得闪一下「待解析」)
	const natalStampRef = useRef(null);
	const prevNatalRef = useRef(natal);
	if(natalStampRef.current === null || prevNatalRef.current !== natal){
		prevNatalRef.current = natal;
		natalStampRef.current = JSON.stringify(natalInput || {});
	}
	const natalStale = !!natal && natalStampRef.current !== JSON.stringify(natalInput || {});
	const finding = !!open || windowOpen;

	// 时区按地点自动的(选点没手改时区 / 主盘播种):时间范围起始日变了就按那天重求(夏令时)。手改过的时区不动。
	// 依赖带上当前时区:坐标没变、时区却被换成别的时也要按起始日重求
	const autoZone = !day ? zeriAutoZoneAt(geo, cfg && cfg.startDate) : null;
	useEffect(()=>{
		if(autoZone && geo && autoZone !== geo.zone && typeof onGeoChange === 'function'){ onGeoChange({ ...geo, zone: autoZone }); }
	}, [autoZone, geo && geo.zone]);	// eslint-disable-line react-hooks/exhaustive-deps

	// 切去看盘时小盘浮窗一并收:内容只是看不见、浮层仍登记着 Esc 层,会吃掉全应用下一下 Esc
	useEffect(()=>{
		if(!finding){ setPreviewRow(null); }
	}, [finding]);
	// 开始找 / 结果随事盘回来:换到结果那一块
	const hasAnswer = !!scanning || results !== null || !!scanErr;
	useEffect(()=>{ if(scanning || Array.isArray(results)){ setSection('results'); } }, [!!scanning, epoch, Array.isArray(results)]);	// eslint-disable-line react-hooks/exhaustive-deps
	useEffect(()=>{ if(!hasAnswer){ setSection((x)=>(x === 'results' ? 'conditions' : x)); } }, [hasAnswer]);

	// 载入事盘:结果随事盘回来,点选时刻是哪一行就认哪一行(「第几个 / 共几个」、上一个 / 下一个照样成立)
	useEffect(()=>{
		if(open || !pickText || !Array.isArray(results) || !results.length || (picked && picked.epoch === epoch)){ return; }
		let hit = null;
		['start', 'end'].forEach((which)=>{
			if(hit){ return; }
			const i = results.findIndex((r)=>rowMoment(r, which) === pickText || (day && (which === 'end' ? r.end : r.start) === pickText));
			if(i >= 0){ hit = { epoch, i, which }; }
		});
		if(hit){ setPicked(hit); }
	}, [epoch, results, open, pickText]);	// eslint-disable-line react-hooks/exhaustive-deps
	const live = picked && picked.epoch === epoch && results && results[picked.i] ? picked : null;

	// 左右方向键 / 切换后焦点:单选组自己管;切到看盘不抢焦点
	const onView = (v)=>{
		if(v === 'find'){ lastSize.current = 'page'; setWindowOpen(false); if(typeof onOpenFind === 'function'){ onOpenFind(); } }
		else if(typeof onClose === 'function'){ onClose(); }
	};
	const openWindow = useCallback(()=>{
		lastSize.current = 'window';
		if(typeof onOpenWindow === 'function'){ onOpenWindow(); }
		setWindowOpen(true);
	}, [onOpenWindow]);
	// 没挑就关上:口径 / 地点改过的,后面那张盘按新的排一次(宿主的 onClose 自己判断要不要排)
	const closeWindow = ()=>{ setWindowOpen(false); if(typeof onClose === 'function'){ onClose(); } };
	const windowEntry = useMemo(()=>{ const label = school.entry || school.name; return { open: openWindow, label, button: `${label}…` }; }, [openWindow, school]);

	// ── 条件树 ──
	// 改动都经这里:记下怎么撤回(外面换了树 —— 载入事盘 / 宿主改 —— 撤销自动失效)。同一条连着改设定并成一步。
	// restore 缺省 = 把树换回改之前那一份;载入方案另带要一起撤回的参数 / 本命 / 时间地点
	const changeTree = (next, label, extra)=>{
		if(next === tree){ return; }
		const prev = tree;
		const { restore, note, merge } = extra || {};
		setUndo((list)=>{
			const top = list[list.length - 1];
			const alive = top && top.after === prev ? list : [];
			if(merge && top && top.after === prev && top.merge === merge){
				return [...alive.slice(0, -1), { ...top, after: next }];
			}
			return [...alive, { after: next, label, note: note || '', merge: merge || '', restore: restore || (()=>onTreeChange(prev)) }].slice(-UNDO_MAX);
		});
		onTreeChange(next);
	};
	const undoTop = undo.length && undo[undo.length - 1].after === tree ? undo[undo.length - 1] : null;
	const doUndo = ()=>{
		if(!undoTop){ return; }
		undoTop.restore();
		setUndo((list)=>list.slice(0, -1));
		setSelected(null);
	};
	const selectedNode = selected ? getAt(tree, selected) : null;
	const selectedIsGroup = isGroupNode(selectedNode);
	const selectedIndex = selected && selected.length ? selected[selected.length - 1] : -1;
	const selectedParent = selectedNode ? getAt(tree, selected.slice(0, -1)) : null;
	const cleanDraft = ()=>JSON.parse(JSON.stringify(draft));
	// 点选一行:条件行同时把设定载回「构造条件」,改完点「替换选中」
	const onSelect = (path, node)=>{
		setSelected(path);
		if(node && !isGroupNode(node) && types[node.type]){ setDraft({ kind: 'leaf', type: node.type, params: JSON.parse(JSON.stringify(node.params || {})), negate: !!node.negate }); }
	};
	const onAdd = ()=>changeTree(appendAt(tree, selectedIsGroup ? selected : [], [cleanDraft()]), '添加');   // 选中的是一组:加进那一组
	// 替换 = 换条件本身(类型 / 参数 / 取反),这一行与上方的连接门留原样
	const onReplace = ()=>{
		if(!selectedNode || selectedIsGroup){ return; }
		changeTree(mapAt(tree, selected, (old)=>(old && old.joiner !== undefined ? { ...cleanDraft(), joiner: old.joiner } : cleanDraft())), '替换');
	};
	const onAddGroup = ()=>changeTree(appendAt(tree, selectedIsGroup ? selected : [], [school.newGroup('any')]), '添加分组');
	const onRemove = (path)=>{ changeTree(removeAt(tree, path), '删除'); setSelected(null); };
	const onClearAll = ()=>{ changeTree({ ...tree, children: [] }, '清空'); setSelected(null); };
	const setNode = (patch)=>{ if(selectedNode){ changeTree(mapAt(tree, selected, (n)=>({ ...n, ...patch })), '修改', { merge: `g:${selected.join('.')}` }); } };
	const move = (delta)=>{
		if(!selectedNode){ return; }
		changeTree(moveBy(tree, selected, delta), '移动');
		setSelected([...selected.slice(0, -1), selectedIndex + delta]);
	};
	// 常用条件:一次写进来一条或几条。彼此用「或」连的、已有条件时包成一组,不与前面的混在一起左折叠;
	// 这句话是按哪种设置说的(如贵人按日干看),跟现在的不一样就一起换,撤销时一起回去
	const onStarter = (starter)=>{
		const leaves = starterLeaves(school, starter);
		const calibre = starter.options;
		let extra;
		const nowOptions = calibre ? schemeOptionsOf(getSchemeOptions, opts) : null;
		if(nowOptions && typeof onOptionsChange === 'function' && Object.keys(calibre).some((k)=>nowOptions[k] !== calibre[k])){
			const prevTree = tree;
			extra = { restore: ()=>{ onTreeChange(prevTree); onOptionsChange(nowOptions, { source: 'undo' }); } };
			onOptionsChange({ ...nowOptions, ...calibre });
		}
		const base = (tree.children || []).length;
		const grouped = leaves.length > 1 && base > 0 && leaves.slice(1).some((l)=>l.joiner !== 'all');
		changeTree(appendAt(tree, [], grouped ? [{ ...school.newGroup('all'), children: leaves }] : leaves), '添加', extra);
		// 有一项要自己定的(如往哪个方向):点选好那一行,设定已经载进「构造条件」
		if(starter.focus !== undefined && !grouped){ onSelect([base + starter.focus], leaves[starter.focus]); }else{ setSelected(null); }
	};

	// ── 方案 ──
	// 载入方案 / 最近找过的。mode:'conditions' = 只载条件(条件 / 口径 / 本命),时间范围与地点留当前的;'all' = 连时间范围与地点
	const applyScheme = (stored, how)=>{
		const rec = stored && stored.fromAgent && stored.tree ? { ...stored, tree: withLeafDefaults(stored.tree, types) } : stored;
		const mode = how && how.mode === 'all' ? 'all' : 'conditions';
		const fromHistory = !!(how && how.source === 'history');
		// 载入前审计值域:方案里的条件类 / 选项值可能已随版本演进被删 —— 那类行会静默恒不命中。
		// 只提示不拦载入:看得见哪些行失效,自行改设;静默才是事故。
		const issues = (rec && rec.tree) ? auditTreeAgainstRegistry(rec.tree, types) : [];
		if(issues.length){
			const who = fromHistory ? `最近${vocab.recent}(${localStampText(rec.at) || '时刻不明'})` : `方案「${rec && rec.name ? rec.name : ''}」`;
			message.warning(`${who}有 ${issues.length} 处已失效设置：${issues.join('；')}`, 8);
		}
		// 「撤销载入」把这次载入改动的都撤回(条件树 / 口径(连内嵌页的页面口径)/ 本命 / 连时间地点时的时间范围与地点)
		const conf = (rec && rec.config) || {};
		const prevTree = tree;
		if(school.schemeIo){
			const restoreConf = school.schemeIo.snapshot(props);
			const restore = ()=>{ onTreeChange(prevTree); if(rec && rec.config){ restoreConf(); } };
			if(rec && rec.tree){ changeTree(rec.tree, '载入', { restore }); }
			if(rec && rec.config){ school.schemeIo.apply(conf, mode, props); }
		}else{
			const prevCfg = cfg;
			const prevGeo = geo;
			const prevOptions = schemeOptionsOf(getSchemeOptions, opts);
			const prevNatal = natal;
			const prevNatalInput = natalInput;
			const hasNatal = Object.prototype.hasOwnProperty.call(conf, 'natal');
			const touchesNatal = !!(school.natal && (conf.natalInput || hasNatal));
			const restore = ()=>{
				onTreeChange(prevTree);
				if(mode === 'all' && conf.cfg){ onCfgChange(prevCfg); }
				if(mode === 'all' && conf.geo && typeof onGeoChange === 'function' && prevGeo){ onGeoChange({ ...prevGeo, zoneAuto: !!prevGeo.zoneAuto }); }
				if(conf.options && typeof onOptionsChange === 'function'){ onOptionsChange(prevOptions, { source: 'undo' }); }
				if(touchesNatal && typeof onNatalInputChange === 'function'){ onNatalInputChange(prevNatalInput); }
				if(touchesNatal && hasNatal && typeof onRestoreNatal === 'function'){ onRestoreNatal(prevNatal); }
			};
			if(rec && rec.tree){ changeTree(rec.tree, '载入', { restore }); }
			if(rec && rec.config){
				if(mode === 'all' && conf.cfg){ onCfgChange({ ...cfg, ...conf.cfg }); }
				// 存下的地点没写 zoneAuto(旧方案 / 旧记录)= 当时定下的时区,不沿用会话里的「按地点自动」
				if(mode === 'all' && conf.geo && typeof onGeoChange === 'function'){ onGeoChange({ ...(geo || {}), ...zeriSavedGeo(conf.geo) }); }
				// 方案 / 历史里没写的参数回出厂值(宿主完整缺省打底),不取本会话现值:否则会话里改过、方案没写的键混进来,再扫得到的不是当时的结果
				if(conf.options && typeof onOptionsChange === 'function'){ onOptionsChange(withFullDefaults(optionDefaults, conf.options), { source: 'scheme' }); }
				// 本命与输入框同一校验(zeriNatal):方案里的本命坏形 = 没有;输入框叠在构造缺省上(不留会话里上一位的)
				if(touchesNatal && typeof onNatalInputChange === 'function'){ onNatalInputChange(restoredNatalInput(conf.natalInput)); }
				if(school.natal && hasNatal && typeof onRestoreNatal === 'function'){ onRestoreNatal(normalizeSavedNatal(conf.natal)); }
			}
		}
		setSelected(null);
		if(!fromHistory && rec && rec.name){
			const where = day ? '时间范围' : '时间范围与地点';
			message.success(mode === 'all' ? `已载入方案「${rec.name}」(连${where})` : `已载入方案「${rec.name}」的条件(${where}留当前的)`);
		}
	};
	// 方案随存:时刻粒度的家存地点与参数(内嵌页的页面口径键由宿主给出);带本命区的家连本命一起存
	const schemeConfig = ()=>{
		if(school.schemeIo){ return school.schemeIo.toConfig(props); }
		const conf = { cfg };
		if(!day){ conf.geo = geo; conf.options = schemeOptionsOf(getSchemeOptions, opts); }
		if(school.natal){ conf.natal = natal; conf.natalInput = natalInput; }
		return conf;
	};
	// 方案 / 记录的一句说明:存下的时间范围与地点
	const describeScheme = (rec)=>{
		const c = (rec && rec.config) || {};
		const rc = school.schemeIo ? c : (c.cfg || {});
		const g = school.schemeIo ? c : (c.geo || {});
		const range = rc.startDate ? `${rc.startDate}${rc.endDate && rc.endDate !== rc.startDate ? ` ~ ${rc.endDate}` : ''}` : '';
		const place = day ? '' : (g.pos || (g.gpsLat !== undefined && g.gpsLat !== null ? formatGpsDms(g.gpsLon, g.gpsLat) : ''));
		return { range, place };
	};
	const summarizeTree = (t)=>treeSummary(t, (leaf)=>conditionText(school, leaf));

	// ── 时间 / 口径 / 能不能开始 ──
	const today = zeriNow(!day && geo && geo.zone ? geo.zone : '+08:00').today;
	const applyPreset = (days)=>{
		const end = civilDateStrOfJdn(civilJdnOfDateStr(today) + days - 1);   // 民用日历加天(不交给 JS Date)
		onCfgChange(day ? { ...cfg, startDate: today, endDate: end } : { ...cfg, startDate: today, startTime: '00:00', endDate: end, endTime: '23:59' });
	};
	const allFields = school.params ? school.params.fields(props).filter((f)=>!f.when || f.when(opts)) : [];
	const isNatalField = (f)=>(school.natalParams || []).includes(f.key);
	const settingFields = allFields.filter((f)=>!isNatalField(f));
	const natalFields = allFields.filter(isNatalField);
	const paramProblem = settingFields.map((f)=>(typeof f.problem === 'function' ? f.problem(opts) : '')).find(Boolean) || '';
	const defaults = typeof optionDefaults === 'function' ? optionDefaults() : (optionDefaults || {});
	// 时间范围跨夏令时切换:按起始日的时区扫,切换之后的钟面会差 1 小时(引擎整段用一个偏移);写明,别让人当成精确
	const endZone = !day ? zeriAutoZoneAt(geo, cfg && cfg.endDate) : null;
	const dstNote = autoZone && endZone && autoZone !== endZone
		? `⚠ 时间范围跨夏令时切换(起 ${formatZoneLabel(autoZone) || autoZone} → 止 ${formatZoneLabel(endZone) || endZone})：本次按起始日的时区扫描，切换之后的钟面差 1 小时；要精确请以切换日为界分两段扫描。`
		: '';
	const count = (tree.children || []).length;
	const runProblem = count ? (rangeProblem(cfg, day) || eraProblem(cfg, school, collectUiLeaves(tree, [])) || paramProblem || treeRunProblem(tree, types, emptyNumberFieldError)) : '';
	const canRun = count > 0 && !runProblem && !scanning;
	const run = ()=>{ if(canRun){ setPicked(null); onRun(); } };
	// 往后延一段再找:等时间改动落定再开始(宿主按提交后的时间扫)
	const pendingRun = useRef(null);
	const extend = (days)=>{
		const end = civilDateStrOfJdn(civilJdnOfDateStr(cfg.endDate) + days);
		pendingRun.current = end;
		onCfgChange({ ...cfg, endDate: end });
	};
	useEffect(()=>{
		if(pendingRun.current && cfg.endDate === pendingRun.current){ pendingRun.current = null; run(); }
	}, [cfg.endDate]);	// eslint-disable-line react-hooks/exhaustive-deps

	// ── 导出 ──
	const badge = school.badge;
	const fileMark = cancelled ? '(部分结果)' : (truncated ? '(达上限截断)' : '');
	const say = (t)=>toDisplayScript(t, 'components/zeri');   // 文件名、表头、时长、课名跟界面语言走
	const fileTitle = ()=>{ const [a, b] = [say(school.name), say(vocab.resultTitle)]; return /[A-Za-z]$/.test(a) ? `${a} ${b}` : a + b; };
	const exportCsv = ()=>{
		const header = ['序号', '开始', '结束', day ? '天数' : '时长'].map(say).concat(badge ? [zeriBadgeHeader(badge.header)] : []);
		const rows = (results || []).map((row, i)=>{
			const r = [i + 1, row.start, row.end, day ? row.days : say(durationText(row, false))];
			if(badge){ r.push(zeriBadgeText(badge.text(row))); }
			return r;
		});
		// 部分 / 截断的结果在文件名上标明(表格软件里看不到页面上的提示)
		announceSave(downloadText(toCsv(header, rows), `${fileTitle()}${say(fileMark)}_${dateStrOf(new Date())}.csv`, 'text/csv;charset=utf-8'), '已导出 CSV');
	};
	const exportCalendar = (only)=>{
		const rows = only ? [only] : results;
		const { text, count: n, skipped } = zeriRowsToIcs(rows, { title: school.name, zone: geo && geo.zone, place: geo && geo.pos, dayGrain: day, note: badge ? (row)=>zeriBadgeText(badge.text(row)) : null });
		if(!n){ message.info('这些日子不在日历文件能记的年份里'); return; }
		announceSave(downloadText(text, `${fileTitle()}_${dateStrOf(new Date())}.ics`, ICS_MIME), skipped ? `已存成日历文件，有 ${skipped} 条年份太早或太晚，没写进去` : '已存成日历文件');
	};

	const pick = useCallback((row, i, which)=>{
		setPicked({ epoch: scanEpoch || 0, i, which: which === 'end' ? 'end' : 'start' });
		setWindowOpen(false);
		onPickInterval(row, which === 'end' ? 'end' : 'start');
	}, [onPickInterval, scanEpoch]);
	const step = (delta)=>{
		if(!live){ return; }
		const i = live.i + delta;
		if(results[i]){ pick(results[i], i, 'start'); }
	};

	// 停在结果上导出:旁边那一格画的是哪一刻,先按那一刻起盘再导出 —— 正文与盘图才是眼前这一张,不是「此刻」或上次看的那张。
	// 页面留在结果上:起盘与重新打开「择日」并成一次更新
	const slot = school.key === 'tianxing' ? 'tianxing' : `${school.key}zeri`;
	const plotShown = ()=>{
		const at = answer.peek.shown || { i: answer.peek.get(), which: 'start' };
		const row = finding && section === 'results' && !scanning && results ? results[at.i] : null;
		if(!row || (!boardMoved && live && live.i === at.i && live.which === at.which)){ return null; }
		unstable_batchedUpdates(()=>{
			setPicked({ epoch, i: at.i, which: at.which });
			onPickInterval(row, at.which);
			if(open && typeof onOpenFind === 'function'){ onOpenFind(); }
		});
		return boardReached(slot, rowMoment(row, at.which), day);
	};
	const plotShownRef = useRef(plotShown);
	plotShownRef.current = plotShown;
	useEffect(()=>{
		const onPrepare = (evt)=>{
			const d = evt && evt.detail;
			const plotting = d && d.module === slot && Array.isArray(d.pending) ? plotShownRef.current() : null;
			if(plotting){ d.pending.push(plotting); }
		};
		window.addEventListener(MODULE_SNAPSHOT_PREPARE_EVENT, onPrepare);
		return ()=>window.removeEventListener(MODULE_SNAPSHOT_PREPARE_EVENT, onPrepare);
	}, [slot]);

	const closePreview = ()=>setPreviewRow(null);
	const preview = finding && previewRow ? (school.preview
		? school.preview({ row: previewRow, props, onClose: closePreview })
		: <ZeriMiniPanPopup tech={school.tech} row={previewRow} geo={props.previewGeo || geo} techOptions={props.previewOptions || options} onClose={closePreview} />	/* 冻结地点与参数优先:小盘口径 = 扫描口径 */
	) : null;
	const layer = (on)=>({ className: `zr-layer${on ? '' : ' is-away'}`, 'aria-hidden': on ? undefined : true });
	const page = BOARD_PAGE[school.key];

	// 整页与小窗口用的同一份
	const schemeProps = { store, onApply: (rec, how)=>{ applyScheme(rec, how); setSection('conditions'); }, summarize: summarizeTree, describe: describeScheme, actionLabel: vocab.recent };
	const m = {
		school, vocab, order, tree, count, section, setSection, hasAnswer, canRun, runProblem, onRun: run,
		draft, setDraft, draftProblem: draftProblem(school, draft), selected, onSelect, selectedNode, selectedIndex, selectedIsGroup, selectedIsLeaf: !!selectedNode && !selectedIsGroup,
		selectedLast: selectedParent ? (selectedParent.children || []).length - 1 : -1, setNode, move, onAdd, onReplace, onAddGroup, onRemove, onClearAll, onStarter,
		undoLabel: undoTop ? `撤销${undoTop.label}` : '', onUndo: doUndo,
		rangeProps: {
			school, vocab, cfg, onCfgChange, geo, onGeoChange, onReloadFromBoard, onPreset: applyPreset, settingFields, natalFields, options: opts, optionDefaults: defaults, onOptionsChange,
			pageDiffs: pageCalibreDiffs(school.pageCalibre, props), dstNote, natal, natalInput, natalStale, onNatalInputChange, onResolveNatal, onClearNatal,
		},
		schemeBar: { ...schemeProps, tree, schemeConfig },
		schemeManager: { ...schemeProps, exportBaseName: school.name, allLabel: vocab.allLoadLabel },
		answerProps: {
			school, vocab, cfg: results !== null && frozenCfg ? frozenCfg : cfg, results, scanning, progress, truncated, cancelled, scanErr, stale: !!resultsStale, staleNote: staleCalibreNote, scanEpoch: epoch,
			answer, panProps: props, panPage: page, picked: live, frozenTree: frozenTree || tree, onPick: pick, onEnlarge: setPreviewRow, onCancelScan, canRun, onExtend: extend, onCsv: exportCsv, onReport: (kind)=>{ saveWholeReport(kind).catch(()=>message.error('没导出来，再试一次')); }, onCalendar: ()=>exportCalendar(null),
		},
	};

	return (
		<div className="zr-page">
			<div className="zr-bar">
				<div className="zr-views">
					<XQSegmented name={`zr-view-${school.key}`} aria-label={school.name} value={open ? 'find' : 'board'}
						options={[{ value: 'find', label: '择日' }, { value: 'board', label: vocab.board }]} onChange={(e)=>onView(e.target.value)} />
				</div>
				{!open ? (
					<ZeriBoardStrip vocab={vocab} dayGrain={day} spans={day || !!school.continuous} rows={results} picked={live} moved={!!boardMoved} stale={!!resultsStale}
						onStep={step} onReplot={()=>pick(results[live.i], live.i, live.which)} onBack={()=>{ setSection('results'); if(lastSize.current === 'window'){ openWindow(); }else{ onView('find'); } }} onSave={onSave} onCalendar={exportCalendar} />
				) : <ZeriTitle school={school} />}
			</div>
			<div className="zr-stage">
				<div {...layer(!open)} data-figure-layer="board" data-horosa-i18n={page}><ZeriWindowContext.Provider value={windowEntry}>{board}</ZeriWindowContext.Provider></div>
				<div {...layer(!!open)}>{windowOpen ? null : <ZeriFindPage m={m} active={!!open} />}</div>
			</div>
			<ZeriFindWindow m={m} open={windowOpen} onClose={closeWindow} />
			{preview}
		</div>
	);
}
