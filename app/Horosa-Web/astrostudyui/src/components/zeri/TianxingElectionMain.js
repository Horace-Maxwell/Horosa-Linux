import { scanEndTime } from '../../divination/zeri/hourlyScanEngine';
import { Component } from 'react';
import { readGlobalZeriSnapshotExplainRows } from '../../utils/zeriSnapshotPrefs';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { XQTabs } from '../xq-ui';
import DivinationChartShell from '../divination/DivinationChartShell';
import { definePageSettings } from '../../utils/pageSettingsStore';
import { shellFieldSchema, seedShellFromSaved } from '../../utils/divinationShellSettings';
import DateTime from '../comp/DateTime';
import { convertLonToStr, convertLatToStr } from '../astro/AstroHelper';
import { getClassicalChartGlobals, chartOrbOverridesFromFields } from '../../utils/classicalChartGlobals';
import { natalClassicalParams } from '../astro/AstroExtraCommon';
import AstroInfo from '../astro/AstroInfo';
import AstroAspect from '../astro/AstroAspect';
import AstroPlanet from '../astro/AstroPlanet';
import AstroLots from '../astro/AstroLots';
import AstroThemaMundi from '../astro/AstroThemaMundi';
import AstroDerivedHouses from '../astro/AstroDerivedHouses';
import AstroEminence from '../astro/AstroEminence';
import AstroKlimata from '../astro/AstroKlimata';
import AstroPredictPlanetSign from '../astro/AstroPredictPlanetSign';
import AstroAnalysisLab from '../astro/AstroAnalysisLab';
import AstroEgypt from '../astro/AstroEgypt';
import { newGroup, compileTree } from '../../divination/zeri/conditionTypes';
import { runScan } from '../../divination/zeri/scanOrchestrator';
import { pushHistory } from '../../divination/zeri/schemeStore';
import { explainWithProbes } from './zeriProbes';
import { beginScanRun, scanRunIsCurrent, canonicalJson, SCAN_UNCOMPILED_SENTINEL, partialMark, brokenScanState, readPartialMark } from './zeriCaseRestore';
import { buildTianxingSnapshot } from '../../divination/zeri/tianxingSnapshot';
import TianxingZeriWorkbench from './TianxingZeriWorkbench';
import { momentTextOfFields, noteBoardMoment, saveBoardCase, zeriBoardHeight, zeriGeoFromFields, zeriInitialGeo, rowMoment, rowMomentParts, prepareFullExplains, fullExplainAt } from './zeriHostUtils';
import { renderZeriEntry } from './ZeriEntry';
import { getDivinationSavedCasePayload } from '../../utils/divinationCaseSave';
import { defaultAfter23NewDay } from '../../utils/dayBoundary';
import { toSlashDate } from '../../utils/dateStrSafe';

const TabPane = XQTabs.TabPane;

// 天星择日:「看盘」= 西占单轮盘(DivinationChartShell 默认 /chart 链,与辅盘·择日盘同款),「择日」在 TianxingZeriWorkbench(十家共用整页);
// 点结果 → 以区间起始时刻 + 找的时候的地点 / 盘面起盘并切到「看盘」。
// 四本账已全接(独立技法键 tianxing):储存 localcases/导出 aiExport/导出设置 migration keys/
// AI 挂载 aiAnalysisContext(sectionsOnly 直读 payload.aiSnapshot);buildAiSnapshot 段头与
// AI_EXPORT_PRESET_SECTIONS.tianxing 逐字成对;独立 module 与辅盘 ElectionMain 零竞写。

function fmtDateInput(d){
	const y = d.getFullYear();
	const m = `${d.getMonth() + 1}`.padStart(2, '0');
	const day = `${d.getDate()}`.padStart(2, '0');
	return `${y}-${m}-${day}`;
}

// 一条条件都没有:「择日」左栏先给现成的问法
function initialTree(){
	return { ...newGroup('all'), children: [] };
}

// 排盘设置跨会话保留:本页的口径只有盘壳左栏的黄道 / 宫制两项(搜索条件树与时间窗是每一次搜索的输入)。
export const TIANXING_PAGE_SETTINGS = definePageSettings('horosa.zeri.tianxing.settings.v1', {
	...shellFieldSchema(0),
});

export default class TianxingElectionMain extends Component{
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}

	constructor(props){
		super(props);
		// 壳只在构造时读 defaults:用保存值播种一次(引用恒定)。没存过 = 原来的出厂值逐字相同。
		this._shellSeed = seedShellFromSaved(TIANXING_PAGE_SETTINGS, { tradition: 1, zodiacal: 0, hsys: 0 }, {}, []);
		const today = new Date();
		const monthLater = new Date(today.getTime() + 30 * 86400000);
		const { geo } = zeriInitialGeo(props.fields);   // 起始地点跟主盘(没有 = 北京),时区按地点求(含夏令时)
		const seed = this._shellSeed.defaults || {};
		this.state = {
			searchOpen: true,	// 「择日」在前;false = 看盘
			cfg: {
				startDate: fmtDateInput(today),
				startTime: '00:00',
				endDate: fmtDateInput(monthLater),
				endTime: '23:59',
				gpsLat: geo.gpsLat,
				gpsLon: geo.gpsLon,
				pos: geo.pos || '',
				zone: geo.zone || '+08:00',
				zoneAuto: !!geo.zoneAuto,
				// 口径与「看盘」左栏的盘面参数同一套(含上回留下的)
				hsys: Number(seed.hsys || 0),
				zodiacal: Number(seed.zodiacal || 0),
				siderealAyanamsa: seed.siderealAyanamsa || '',
			},
			tree: initialTree(),
			scanning: false,
			progress: null,
			results: null,
			truncated: false,
			scanErr: '',
			cancelled: null,   // 中途取消的标记(取消时写 { at })
			pickText: '',        // 点选结果那一刻(看盘上方一条认行用)
			boardMoved: false,   // 点选之后左栏又把时刻改到别处
		};
		this.boardPage = null;
		this._abort = null;
		this._scanGeo = null;
		this._scanZone = null;
	}

	componentWillUnmount(){
		this._unmounted = true;   // 预取判读树回调守卫
		if(this._offFullExplains){ this._offFullExplains(); }
		if(this._abort){
			this._abort.abort();
		}
	}

	componentDidMount(){
		this._offFullExplains = prepareFullExplains(this, 'tianxing', (row)=>this.explainInterval(row));
		this.restoreWorkbenchFromCase();
	}

	componentDidUpdate(){
		this.restoreWorkbenchFromCase();
	}

	openSearch = ()=>{
		this.setState({ searchOpen: true });
	};

	patchCfg = (patch)=>{
		this.setState((s)=>({ cfg: { ...s.cfg, ...patch } }));
	};

	// 「用当前命盘的」:地点换成当前命盘的(时区按地点在起始日求,之后随起始日重求)
	reloadFromBoard = ()=>{
		const geo = zeriGeoFromFields(this.props.fields, this.state.cfg.startDate);
		if(geo){ this.patchCfg({ gpsLat: geo.gpsLat, gpsLon: geo.gpsLon, pos: geo.pos || '', zone: geo.zone, zoneAuto: !!geo.zoneAuto }); }
	};

	// 口径(黄道 / 宫制)两处同一套:这里改了,「看盘」左栏与那张盘跟着换,并记住;左栏改了,这里跟着换(onBoardCalibreChange)
	onCalibreChange = (options)=>{
		const patch = { hsys: Number(options.hsys || 0), zodiacal: Number(options.zodiacal || 0), siderealAyanamsa: options.siderealAyanamsa || '' };
		TIANXING_PAGE_SETTINGS.save(patch);
		this.patchCfg(patch);
		this.pushCalibreToBoard(patch);
	};

	// 载入方案 / 撤销载入:整份 cfg 换掉;方案带来的口径也上盘,但不当成你的习惯记住
	onFlatCfgChange = (cfg)=>{
		this.setState({ cfg });
		this.pushCalibreToBoard(cfg);
	};

	pushCalibreToBoard(cfg){
		const page = this.boardPage;
		const now = page && page.state ? page.state.fields : null;
		if(!now || typeof page.patchFields !== 'function'){ return; }
		const patch = {};
		['hsys', 'zodiacal', 'siderealAyanamsa'].forEach((k)=>{
			const cur = now[k] ? now[k].value : undefined;
			if(`${cur === undefined || cur === null ? '' : cur}` !== `${cfg[k] === undefined || cfg[k] === null ? '' : cfg[k]}`){ patch[k] = cfg[k]; }
		});
		if(Object.keys(patch).length){ page.patchFields(patch); }
	}

	onBoardCalibreChange = (patch)=>{
		TIANXING_PAGE_SETTINGS.save(patch);
		const next = {};
		if(patch.hsys !== undefined){ next.hsys = Number(patch.hsys || 0); }
		if(patch.zodiacal !== undefined){ next.zodiacal = Number(patch.zodiacal || 0); }
		if(patch.siderealAyanamsa !== undefined){ next.siderealAyanamsa = patch.siderealAyanamsa || ''; }
		if(Object.keys(next).length){ this.patchCfg(next); }
	};

	// 存为事盘:把「择日」这一份(条件 / 时间地点 / 结果 / 扫描口径)随事盘的 extra 存下;重开时整份回来
	zeriCasePayload(){
		const has = Array.isArray(this.state.results);
		return {
			version: 1,
			cfg: { ...((has && this._scanCfg) || this.state.cfg) },
			tree: JSON.parse(JSON.stringify((has && this._scanUiTree) || this.state.tree)),
			results: has ? this.state.results : null,
			truncated: !!this.state.truncated,
			cancelled: partialMark(this),
			classical: has ? (this._scanClassical || null) : null,
			pickText: this.state.pickText || '',
		};
	}

	beforeSaveCase = ()=>{
		const page = this.boardPage;
		if(!page || typeof page.setExtra !== 'function'){ return null; }
		return new Promise((resolve)=>{ page.setExtra({ zeri: this.zeriCasePayload() }, resolve); });
	};

	// 载入天星事盘(只认显式载入,同一条再载入一次也还原):盘由壳自己复原,这里复原「择日」那一份与扫描冻结口径。
	// 事盘里没有这一份(更早存的)= 清成没找过,不留本会话上一次的结果
	restoreWorkbenchFromCase(){
		let c = null;
		try{ c = getDivinationSavedCasePayload('tianxing'); }catch(e){ c = null; }
		if(!c || !c.caseVersion || c.caseVersion === this._restoredCase){ return; }
		this._restoredCase = c.caseVersion;
		const extra = c.payload && c.payload.extra;
		const zeri = extra && extra.zeri && typeof extra.zeri === 'object' ? extra.zeri : {};
		if(this.state.scanning){ this.cancelScan(); beginScanRun(this); }
		const settings = (c.payload && c.payload.settings) || {};
		const cfg = zeri.cfg && zeri.cfg.startDate ? { ...this.state.cfg, zoneAuto: false, ...zeri.cfg }
			: { ...this.state.cfg, hsys: Number(settings.hsys || 0), zodiacal: Number(settings.zodiacal || 0), siderealAyanamsa: settings.siderealAyanamsa || '' };
		const tree = zeri.tree && Array.isArray(zeri.tree.children) ? zeri.tree : this.state.tree;
		const results = Array.isArray(zeri.results) ? zeri.results : null;
		this._scanEpoch = (this._scanEpoch || 0) + 1;
		this._explainEpoch = (this._explainEpoch || 0) + 1;
		if(results){ this.freezeScan(cfg, tree, zeri.classical || null); }
		else{ this.clearFreeze(); }
		this.setState({
			cfg, tree, results, scanning: false, progress: null, scanErr: '', truncated: !!(results && zeri.truncated),
			cancelled: results ? readPartialMark(zeri.cancelled) : null, snapshotExplains: null,
			pickText: typeof zeri.pickText === 'string' ? zeri.pickText : '', boardMoved: false,
			searchOpen: false,   // 重开事盘先看那张盘;点「回到结果」就是当时那一份
		}, ()=>{ if(results){ this.prefetchSnapshotExplains(results); } });
	}

	// 冻结这一次扫描的口径:点选起盘、判读、小盘、快照都按它,不受之后改动影响
	freezeScan(cfg, uiTree, classical){
		const base = this.buildScanBase(cfg, classical);
		this._scanGeo = { gpsLon: base.gpsLon, gpsLat: base.gpsLat, pos: cfg.pos || '' };
		this._scanZone = base.zone;
		this._scanChart = { hsys: base.hsys, zodiacal: base.zodiacal, siderealAyanamsa: base.siderealAyanamsa };
		this._scanBase = base;
		try{ this._scanTree = compileTree(uiTree); }catch(e){ this._scanTree = null; }
		// 冻结 UI 树(详情面「设定」列配冻结判读树)
		this._scanUiTree = JSON.parse(JSON.stringify(uiTree));
		this._scanCfg = { ...cfg };   // 冻结时段 / 地点 / 盘面:快照的「征象搜索配置」与命中区间同一次
		this._scanClassical = classical || this.scanClassicalParams(cfg);
		this._scanUiJson = this._scanTree ? this.uiJsonOf({ cfg, tree: uiTree, classical: this._scanClassical }) : SCAN_UNCOMPILED_SENTINEL;
		return base;
	}

	clearFreeze(){
		this._scanGeo = null;
		this._scanZone = null;
		this._scanChart = null;
		this._scanBase = null;
		this._scanTree = null;
		this._scanUiTree = null;
		this._scanCfg = null;
		this._scanClassical = null;
		this._scanUiJson = '';
	}

	// over / classical 缺省 = 此刻的(载入事盘时传存下的那一份)
	buildScanBase(over, classical){
		const cfg = over || this.state.cfg;
		return {
			startDate: toSlashDate(cfg.startDate),
			startTime: `${cfg.startTime || '00:00'}:00`,
			endDate: toSlashDate(cfg.endDate),
			endTime: scanEndTime(cfg.endTime),
			zone: cfg.zone || '+08:00',
			gpsLat: cfg.gpsLat,
			gpsLon: cfg.gpsLon,
			hsys: Number(cfg.hsys || 0),
			zodiacal: Number(cfg.zodiacal || 0),
			siderealAyanamsa: cfg.siderealAyanamsa || undefined,
			// 古典口径全段随全局设置透传(此前只带 houseCuspAdvance 一键——界系/三分/三态阈/
			// 空亡等在扫描侧全走默认,与主排盘口径分叉)。全局仓全量值经请求体单源判非默认+键名映射;
			// 默认态恒 {}(引擎缺省 = 主排盘同律)。
			// 并入页面 siderealAyanamsa:全局仓无此键,R4u user 三元段判 p.siderealAyanamsa
			// ==='user' 在纯仓形态恒不触发 → 'user' 档扫描请求缺 T0/Deg 静默回落 lahiri,与主排盘分叉。
			...(classical || this.scanClassicalParams(cfg)),
			ad: 1,
			precision: 'second',
		};
	}

	// 扫描所用的全局古典口径(界系 / 三分 / 交点真平 / 昼夜缓冲 …,随全局设置单例)—— 扫描构参与过期指纹同一来源
	scanClassicalParams(scanCfg){
		const cfg = scanCfg || this.state.cfg || {};
		return natalClassicalParams({ ...getClassicalChartGlobals(), siderealAyanamsa: cfg.siderealAyanamsa });
	}

	// 过期判据的指纹(纯函数):时段 / 地点 / 黄道 / 宫制(cfg)+ 条件树 + 全局古典口径。扫描读全局设置单例,
	// 扫完在设置里改了古典口径,结果行起出的盘与浮窗按新口径、判读按旧口径 —— 指纹含它,「结果已过期」照亮
	uiJsonOf(parts){
		const q = parts || {};
		return canonicalJson({ cfg: q.cfg, tree: q.tree, classical: q.classical });
	}

	currentUiJson(){
		return this.uiJsonOf({ cfg: this.state.cfg, tree: this.state.tree, classical: this.scanClassicalParams(this.state.cfg) });
	}

	async runSearch(){
		let tree = null;
		try{
			if(!this.state.tree.children.length){
				throw new Error('请先添加至少一条征象条件');
			}
			tree = compileTree(this.state.tree);
		}catch(e){
			this.setState({ scanErr: e.message || '条件无效' });
			return;
		}
		const base = this.buildScanBase();
		if(!(base.gpsLat !== undefined && base.gpsLon !== undefined)){
			this.setState({ scanErr: '请先在工作台选择地点(经纬度)' });
			return;
		}
		this.freezeScan(this.state.cfg, this.state.tree, null);
		// 代际:详情缓存按代际隔离(旧一次的判读绝不复用到新结果)
		this._scanEpoch = (this._scanEpoch || 0) + 1;
		pushHistory(this.state.cfg, this.state.tree);
		// 运行代次:只认最后一次开始的扫描(取消后立刻重扫、或卸载后,上一轮晚到的进度 / 结果 / 收尾不再写)
		const run = beginScanRun(this);
		this._abort = new AbortController();
		this._scanAt = '';
		// 开扫即作废上一轮的快照判读(缓存清空 + 推进代次;理由同七政 / 印度宿主)
		this._explainEpoch = (this._explainEpoch || 0) + 1;
		this.setState({ scanning: true, scanErr: '', progress: null, results: null, truncated: false, cancelled: null, snapshotExplains: null });
		try{
			const out = await runScan({
				base,
				tree,
				signal: this._abort.signal,
				onProgress: (p) => {
					if(this._unmounted || !scanRunIsCurrent(this, run)){ return; }
					// 流式:部分区间边扫边上屏(重叶多段扫描时结果区不再空白)
					this._scanAt = (p && p.at) || this._scanAt;
					const patch = { progress: p };
					if(p && p.partial){ patch.results = p.partial; }
					this.setState(patch);
				},
			});
			if(this._unmounted || !scanRunIsCurrent(this, run)){ return; }
			this.setState({ scanning: false, results: out.intervals, truncated: out.truncated, progress: null, snapshotExplains: null });
			this.prefetchSnapshotExplains(out.intervals);   // 服务端判读预取前 N 行进快照
		}catch(e){
			if(this._unmounted || !scanRunIsCurrent(this, run)){ return; }
			if(e && e.name === 'AbortError'){
				// 取消:已扫出的部分结果留着,但标明只是部分(表头 / 快照写「只扫到 某日」,不冒充完整结果)
				this.setState({ scanning: false, progress: null, results: this.state.results || [], cancelled: { at: this._scanAt || '' } }, ()=>{
					this.prefetchSnapshotExplains(this.state.results);   // 部分结果也按本轮口径预取前 N 行判读
				});
				return;
			}
			// 服务中途断了:已扫出的留着,同样标明只是部分
			const broke = brokenScanState(this);
			this.setState({ scanning: false, progress: null, scanErr: e.message || '扫描失败', ...broke });
		}
	}

	// AI 快照的搜索段:有结果时取扫描冻结的口径与条件树 —— 活树 / 活配置改过就与命中区间对不上(此前取活值;九家早已取冻结值)
	aiSnapshotCtx(){
		const hasResults = Array.isArray(this.state.results);
		return {
			cfg: (hasResults && this._scanCfg) || this.state.cfg,
			tree: (hasResults && this._scanUiTree) || this.state.tree,
			results: this.state.results,
			truncated: this.state.truncated,
			cancelled: partialMark(this),
			explainAt: (row, i)=>fullExplainAt(this, i) || (this.state.snapshotExplains ? this.state.snapshotExplains[i] || null : null),   // 预取缓存
		};
	}

	cancelScan(){
		if(this._abort){
			this._abort.abort();
		}
	}

	// 点击结果行:以区间起始时刻+扫描时的地点/盘面起盘(单次 patchFields),并关闭工作台看盘。
	useInterval(row, patchFields, which){
		if(typeof patchFields !== 'function'){
			return;
		}
		const zone = this._scanZone || '+08:00';
		const dt = new DateTime();
		dt.setZone(zone);
		// 起盘用安全时刻 pick/pickEnd(端点向内 ε 秒级,引擎产出)——区间端点恰是征象
		// 翻转瞬间,分钟截断的显示串回填必落边界错侧(真机实抓:月 29°59′「未入庙」)。
		const text = rowMoment(row, which);
		const parsed = dt.parse ? dt.parse(text, 'YYYY-MM-DD HH:mm:ss') : null;
		if(!parsed){
			return;
		}
		const patch = {
			date: parsed,
			time: parsed.clone ? parsed.clone() : parsed,
			ad: parsed.ad,
			zone,
		};
		const geo = this._scanGeo;
		if(geo && geo.gpsLon !== undefined){
			patch.gpsLon = geo.gpsLon;
			patch.gpsLat = geo.gpsLat;
			patch.lon = convertLonToStr(geo.gpsLon);
			patch.lat = convertLatToStr(geo.gpsLat);
			patch.pos = geo.pos || '';   // 扫描时没填地名就写空:留着旧地名会与新坐标对不上
		}
		if(this._scanChart){
			patch.hsys = this._scanChart.hsys;
			patch.zodiacal = this._scanChart.zodiacal;
			patch.siderealAyanamsa = this._scanChart.siderealAyanamsa || '';   // 空 = 默认岁差,也要写回
		}
		patchFields(patch);
		this.setState({ searchOpen: false, pickText: text, boardMoved: false });
	}

	// 右栏=占星主页同款判读七页签(信息/相位/行星/古典/可能性/格局/埃及,组件全吃 props 零 store 依赖,
	// 逐字照抄 AstroChartMain.renderContentPanel)。
	renderRight({ chart, fields, patchFields }){
		this._patchFields = patchFields;
		const chartObj = chart;
		// 实测校准:面板内容视口 = props.height − 15(tabs bar+padding 已被 shell 满高 CSS 吸收;
		// 主页的 −100 与辅盘的 −56 折扣都是各自 chrome 的遗产,照抄会在页签底部留等高空白带——用户圈报)。
		const tabHeight = zeriBoardHeight(this.props.height || 760) - 15;
		if(!chartObj){
			return <div style={{ padding: 16, color: 'var(--horosa-text-secondary)' }}>排盘中…</div>;
		}
		return (
			<XQTabs defaultActiveKey="1" tabPosition='top' className="horosa-inspector-tabs horosa-content-tabs">
				<TabPane tab="信息" key="1">
					<AstroInfo mode="summary" height={tabHeight}
						value={chartObj} fields={fields}
						planetDisplay={this.props.planetDisplay}
						showPlanetHouseInfo={this.props.showPlanetHouseInfo}
						showAstroMeaning={this.props.showAstroMeaning}
						showOnlyRulExaltReception={this.props.showOnlyRulExaltReception}
					/>
				</TabPane>
				<TabPane tab="相位" key="2">
					<AstroAspect
						value={chartObj} height={tabHeight}
						lotsDisplay={this.props.lotsDisplay}
						planetDisplay={this.props.planetDisplay}
						showPlanetHouseInfo={this.props.showPlanetHouseInfo}
						showAstroMeaning={this.props.showAstroMeaning}
					/>
				</TabPane>
				<TabPane tab="行星" key="3">
					<div className="horosa-planet-with-lots" style={{ height: tabHeight }}>
						<AstroPlanet
							value={chartObj}
							fill={true}
							showPlanetHouseInfo={this.props.showPlanetHouseInfo}
							showAstroMeaning={this.props.showAstroMeaning}
						/>
						<div className="horosa-lots-under-planets">
							<div className="horosa-info-card-title">希腊点</div>
							<AstroLots value={chartObj} fill={true} showAstroMeaning={this.props.showAstroMeaning}/>
						</div>
					</div>
				</TabPane>
				<TabPane tab="古典" key="4">
					<div style={{ height: tabHeight, overflowY: 'auto', overflowX: 'auto' }}>
						<AstroInfo mode="classical" height={tabHeight}
							value={chartObj} fields={fields}
							planetDisplay={this.props.planetDisplay}
							showPlanetHouseInfo={this.props.showPlanetHouseInfo}
							showAstroMeaning={this.props.showAstroMeaning}
							showOnlyRulExaltReception={this.props.showOnlyRulExaltReception}
						/>
						<div className="horosa-classical-scroll">
							<div className="horosa-classical-section">
								<span className="horosa-classical-section-zh">衍化</span>
								<span className="horosa-classical-section-en">Derivations</span>
							</div>
							<AstroThemaMundi />
							<AstroDerivedHouses value={chartObj} />
							<AstroEminence value={chartObj} />
							<AstroKlimata value={chartObj} fields={fields} />
						</div>
					</div>
				</TabPane>
				<TabPane tab="可能性" key="5">
					<AstroPredictPlanetSign height={tabHeight}
						value={chartObj} fields={fields}
						planetDisplay={this.props.planetDisplay}
						showPlanetHouseInfo={this.props.showPlanetHouseInfo}
					/>
				</TabPane>
				<TabPane tab="格局" key="6">
					<AstroAnalysisLab
						value={chartObj}
						height={tabHeight}
						voidClassical={this.props.voidClassical}
					/>
				</TabPane>
				<TabPane tab="埃及" key="egypt">
					<AstroEgypt value={chartObj} height={tabHeight} />
				</TabPane>
			</XQTabs>
		);
	}

	// 判读树是服务端异步:扫描完成后预取前 N 行(全局可配,缺省 3)存 state,buildAiSnapshot 闭包按需读取
	// (壳在存档 / 刷新请求时现算快照,不必重存);新一轮扫描作废旧批。
	prefetchSnapshotExplains = (rows) => {
		const n = Math.min(readGlobalZeriSnapshotExplainRows(), Array.isArray(rows) ? rows.length : 0);
		const epoch = (this._explainEpoch = (this._explainEpoch || 0) + 1);
		if(!n){ return; }
		Promise.all(rows.slice(0, n).map((r)=>Promise.resolve().then(()=>this.explainInterval(r)).catch(()=>null))).then((list)=>{
			if(this._unmounted || epoch !== this._explainEpoch){ return; }
			this.setState({ snapshotExplains: list });
		});
	};

	explainInterval = async (row) => {
		const { fetchElectionExplain } = require('../../services/electionScan');
		const base = this._scanBase || this.buildScanBase();
		const t = toSlashDate(rowMoment(row));
		return fetchElectionExplain({ ...base, conditions: this._scanTree, t });
	};

	// 界面上「逐条看」:后端没说清的几类再逐值问一遍(快照用上面那个,不多问)
	readInterval = async (row) => {
		const { fetchElectionExplain } = require('../../services/electionScan');
		const base = this._scanBase || this.buildScanBase();
		const t = toSlashDate(rowMoment(row));
		return explainWithProbes('tianxing', this._scanTree, (conditions)=>fetchElectionExplain({ ...base, conditions, t }));
	};

	previewChartParams = (row, which) => {
		const geo = this._scanGeo || {};
		const chart = this._scanChart || {};
		const at = rowMomentParts(row, which) || { date: '', time: '' };
		return {
			ad: 1,
			date: toSlashDate(at.date),
			time: at.time,
			zone: this._scanZone || '+08:00',
			gpsLat: geo.gpsLat, gpsLon: geo.gpsLon,
			lat: geo.gpsLat !== undefined ? convertLatToStr(geo.gpsLat) : null,
			lon: geo.gpsLon !== undefined ? convertLonToStr(geo.gpsLon) : null,
			pos: geo.pos || '',
			hsys: chart.hsys || 0,
			zodiacal: chart.zodiacal || 0,
			siderealAyanamsa: chart.siderealAyanamsa || '',
			tradition: 1, southchart: 0, doubingSu28: 0, strongRecption: 0,
			simpleAsp: 0, virtualPointReceiveAsp: 1, predictive: 0,
			pdaspects: [0, 60, 90, 120, 180], after23NewDay: defaultAfter23NewDay(),   // 日界取全局现值(此前写死 1)
			// 浮窗与扫描同源构参:全局古典口径(界系/三分/交点真平/昼夜缓冲/福点反转/落宫前移…)
			// 与 'user' 档历元两键——此前浮窗只带时地/宫制/黄道,非缺省全局口径下浮窗盘与扫描判定、主盘三者不同形。
			...natalClassicalParams({ ...getClassicalChartGlobals(), siderealAyanamsa: chart.siderealAyanamsa }),
			// 容许度随盘走(宿主 fields):浮窗盘的相位线与壳内盘同一把尺。扫描判定不吃它——
			// 每条扫描条件自带容许度,判读类条件用固定星体表(引擎侧口径,见 election_scan_cores)。
			...chartOrbOverridesFromFields(this.props.fields),
		};
	};

	// 壳每次重排后都会现算快照口径;借右栏渲染这一拍比一下所见时刻与点选的那一刻
	noteBoard(fields, busy){
		if(!busy){ noteBoardMoment(this, momentTextOfFields(fields)); }
	}

	render(){
		const board = (
			<div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
				<DivinationChartShell
					renderLeftExtra={renderZeriEntry}
					ref={(page)=>{ this.boardPage = page; }}
					hostState={this.state}   /* 右栏读本页 state;壳的渲染守卫把函数类属性都当没变,要靠这一项知道本页状态变了 */
					title="天星择日"
					kicker="择日搜索"
					pageClass="horosa-zeri-page"
					defaults={this._shellSeed.defaults}
					restoreBaseline={this._shellSeed.restoreBaseline}   /* 载入事盘:事盘里没有的设置键回出厂值,不沿用本机保存的偏好 */
					onUserFieldChange={this.onBoardCalibreChange}   /* 壳左栏亲手改黄道 / 宫制 → 落盘,并同步到「择日」的口径 */
					fields={this.props.fields}
					height={zeriBoardHeight(this.props.height)}
					chartDisplay={this.props.chartDisplay}
					planetDisplay={this.props.planetDisplay}
					lotsDisplay={this.props.lotsDisplay}
					showAstroMeaning={this.props.showAstroMeaning}
					dispatch={this.props.dispatch}
					saveModule="tianxing"
					beforeSaveCase={this.beforeSaveCase}
					buildAiSnapshot={(chart, fields, extra) => buildTianxingSnapshot(chart, fields, extra, this.aiSnapshotCtx())}
					renderRight={(args) => { this.noteBoard(args.fields, args.busy); return this.renderRight(args); }}
				/>
			</div>
		);
		return (
			<div style={{ height: '100%', flex: '1 1 auto', minWidth: 0, width: '100%', display: 'flex', flexDirection: 'column' }}>
				<TianxingZeriWorkbench
					board={board}
					open={this.state.searchOpen}
					onOpenFind={this.openSearch}
					onClose={() => this.setState({ searchOpen: false })}
					onSave={this.props.dispatch ? () => saveBoardCase(this.boardPage) : undefined}
					pickText={this.state.pickText}
					boardMoved={!!this.state.boardMoved}
					flatCfg={this.state.cfg}
					frozenCfg={this._scanCfg}
					onCfgPatch={this.patchCfg}
					onFlatCfgChange={this.onFlatCfgChange}
					onCalibreChange={this.onCalibreChange}
					onReloadFromBoard={zeriGeoFromFields(this.props.fields) ? this.reloadFromBoard : undefined}
					tree={this.state.tree}
					onTreeChange={(tree) => this.setState({ tree })}
					onRun={() => this.runSearch()}
					onCancelScan={() => this.cancelScan()}
					onPickInterval={(row, which) => this.useInterval(row, this._patchFields, which)}
					onExplain={this.readInterval}
					onPreviewParams={this.previewChartParams}
					scanEpoch={this._scanEpoch || 0}
					frozenTree={this._scanUiTree}
					resultsStale={!!(this.state.results && this._scanUiJson && this.currentUiJson() !== this._scanUiJson)}
					previewDisplay={{
						chartDisplay: this.props.chartDisplay,
						planetDisplay: this.props.planetDisplay,
						lotsDisplay: this.props.lotsDisplay,
						showAstroMeaning: this.props.showAstroMeaning,
						wheelArt: this.props.wheelArt,	// 小盘的盘式
					}}
					scanning={this.state.scanning}
					progress={this.state.progress}
					results={this.state.results}
					truncated={this.state.truncated}
					scanErr={this.state.scanErr}
					cancelled={this.state.cancelled}
				/>
			</div>
		);
	}
}
