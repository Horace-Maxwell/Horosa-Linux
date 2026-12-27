// 主限法 3D 天球(WS-3)宿主组件。
//
// 数据链:AstroDirectMain.buildPrimaryDirectionRequest(与 /predict/pd 同源构参,经
// buildRequest prop 注入 —— 绝不本地复刻构参,防两处漂移)→ services/astroPd3d.fetchPd3D
// (幂等缓存+在途合流)→ PDSphereEngine(赤道天球+地平三圈+周日运动播放)。
//
// AI 快照口径:主限天球不新增快照段 —— AI 导出/挂载复用主限表既有段
// (AstroDirectMain.buildPrimaryDirectSnapshotText → saveModuleAISnapshot('primarydirect'),
// 数据=同一份 pd 表行),本组件零新增段,防 AI 段表漂移。
import { Component } from 'react';
import { safeLocalStorageSet } from '../../utils/safeStorage';
import { writePdSphereStamp } from '../../utils/pdSphereStamp';
import { registerWebglFrameProvider } from '../../utils/pageScreenshot';
import { XQSpin, XQSlider, XQButton, XQSelect, XQPopover } from '../xq-ui';
import XQIcon from '../xq-icons';
import PdMethodPicker from '../astro/PdMethodPicker';
import { pdConfigOf, pdConfigKey, pdApplyArgs, pdRequestOverrideOf } from '../astro/pdMethodConfig';
import PdSphereDisplay, { SPHERE_CIRCLES } from './PdSphereDisplay';
import PDSphereEngine from './PDSphereEngine';
import { fetchPd3D } from '../../services/astroPd3d';
import { normalizePdType, pdExtraSettingsKey } from '../../utils/primaryDirectionSync';
import { pointerLocalRatio } from '../../utils/zoomDomain';
import {
	rowAgeYears, rowDateMs, nearestRowIndexByAge,
	bodySpeedMapOf,
} from './pdSphereMath';
import { TL_ZOOM_MIN, TL_ZOOM_MAX, clampZoom, fitPxPerYear } from './pdTimelineMath';
import { TL_PAD_X as PAD_X, TL_TRACK_H, TL_NOW, buildTimelineModel, timelineModelCache } from './pdTimelineModel';
import PdTimelineEventMemo, { PdTimelineEvent } from './PdTimelineEvent';
import { pdTimelineMemoEnabled } from '../../utils/perfFlags';
import { pdPointFullName, rowSummary, rowStory, skyTimeText, sameDirectionIndex, nextRowIndex } from './pdSphereText';
import { watchChartScript } from '../../utils/chartDrawGuard';
import { repaintTextSprites, ensureAstroFont } from './labelSprite';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import './pdSphere.less';

const DIRECT_HEX = '#ffd700';     // 顺向金(与引擎 PD_COLOR.direct 同值)
const CONVERSE_HEX = '#00e0e0';   // 逆向青(与引擎 PD_COLOR.converse 同值)
const TIMELINE_H = TL_TRACK_H + 6; // 时间轴 3.0 轨道高(双泳道各三车道;章档 18px 章高+22px 车距,可读性定案)
const LANE_W = 72;      // 时间轴左侧固定列(顺推 / 年龄 / 逆推),不随轨道横移

// 年龄轴上限岁数选项(pdYears;后端上限 360)。
const AGE_YEARS_OPTIONS = [50, 80, 100, 120, 150, 200, 300, 360];
const YEAR_MS = 365.2425 * 86400000;

/** pd3d 请求的重取键:与 AstroDirectMain.requestPrimaryDirectionRows 的 reqKey 同字段序 */
function computeReqKey(req){
	if(!req){
		return '';
	}
	try{
		return JSON.stringify({
			date: req.date,
			time: req.time,
			zone: req.zone,
			lat: req.lat,
			lon: req.lon,
			hsys: req.hsys,
			zodiacal: req.zodiacal,
			siderealAyanamsa: req.siderealAyanamsa,
			pdMethod: req.pdMethod,
			pdTimeKey: req.pdTimeKey,
			pdYears: req.pdYears,
			showPdBounds: req.showPdBounds,
			pdtype: req.pdtype,
			pdDirect: req.pdDirect,
			pdConverse: req.pdConverse,
			pdAntiscia: req.pdAntiscia,
			pdTerms: req.pdTerms,
			// 🔴 P0/P2 九新键必须进重取键:漏键=改投影/分宫/平行/扩展/自定义率后
			// 判「同请求」跳过 fetch → 天球与时间轴死不更新(用户实测「扩展不进时间轴」)。
			pdProjection: req.pdProjection,
			pdFrame: req.pdFrame,
			pdFramework: req.pdFramework,
			pdParallel: req.pdParallel,
			pdRaptParallel: req.pdRaptParallel,
			pdTimeKeyCustom: req.pdTimeKeyCustom,
			pdSignificators: req.pdSignificators,
			pdPromissorTypes: req.pdPromissorTypes,
			termsVariant: req.termsVariant,
			pdExtra: pdExtraSettingsKey(req),
			pdaspects: req.pdaspects,
		});
	}catch(e){
		return '';
	}
}

// 表行不出自当前命主时给的空表(同一个引用)
const NO_PD_ROWS = Object.freeze([]);

class AstroPDSphere extends Component{

	constructor(props){
		super(props);
		this.state = {
			loading: false,
			err: '',
			rows: [],
			selIdx: -1,
			dragAge: null,     // 拖拽游标年龄(非拖拽态 null)
			hoverIdx: -1,      // 拖拽中最近表行(实时高亮)
			plotW: 0,          // 时间轴视口宽(测量驱动;适配档=此宽/年限)
			tlZoom: null,      // px/年 缩放(null=适配面板宽;localStorage 记忆)
			// 年龄轴岁数覆写(null=跟随主限法设置的 props.pdYears);后天宫位固定 Alchabitius,不设选择器。
			axisYears: null,   // 年龄轴上限岁数覆写(驱动 pdYears 重取 + 轴显示)
			showHouses: false, // 后天宫位(Alchabitius)宫首在黄道上的显示开关
			trueMotion: true,  // 复合运动·真位层(周日旋转×黄道自行;默认开,localStorage 记忆)
			trueInfo: null,    // 播放落定信息 {days, drifts}(引擎回调喂入;DOM 信息行)
			playing: false,    // 正在播放(「播放」钮此时是「停」)
			pdDraft: null,     // 刚改、还没落库回来的一套推运设置(界面与取数先按它走,落库后清空)
			legend: true,      // 球旁图例开着
		};
		try{
			const tz = parseFloat(localStorage.getItem('horosa.pdsphere.tlZoom'));
			if(Number.isFinite(tz) && tz > 0){ this.state.tlZoom = clampZoom(tz); }
			const ay = parseInt(localStorage.getItem('horosa.pdsphere.axisYears'), 10);
			if(Number.isFinite(ay) && ay > 0){ this.state.axisYears = Math.min(360, Math.max(20, ay)); }
			this.state.showHouses = localStorage.getItem('horosa.pdsphere.showHouses') === '1';
			this.state.legend = localStorage.getItem('horosa.pdsphere.legend') !== '0';
		}catch(_){ }
		this._tlScroll = null;   // 时间轴横向滚动容器(原生 wheel 非 passive 监听挂此)
		this._tlWheel = null;
		this.engine = null;
		this.res = null;            // 最近一次 pd3d 响应(engine 之外时间轴也消费 rows)
		this.pendingRes = null;     // 引擎未就绪(容器无尺寸)时暂存,就绪即装载
		this.unmounted = false;
		this.reqSeq = 0;
		this.lastReqKey = '';
		this.hostRef = null;
		this.legendRef = null;
		this.infoRef = null;
		this.playSeq = 0;           // 播放代次:播完的回调只认自己那一次
		this._ro = null;
		this._raf = 0;
		this._dragTimer = null;
		this._dragging = false;

		this.handleRetry = this.handleRetry.bind(this);
		this.handlePlay = this.handlePlay.bind(this);
		this.changeConfig = this.changeConfig.bind(this);
		this.handleResetRotation = this.handleResetRotation.bind(this);
		this.handleTimelineDown = this.handleTimelineDown.bind(this);
		this.selectAndPlay = this.selectAndPlay.bind(this);
		this.handleTimelineMove = this.handleTimelineMove.bind(this);
		this.handleTimelineUp = this.handleTimelineUp.bind(this);
		this.handleTimelineLeave = this.handleTimelineLeave.bind(this);
		this.attachTlScroll = this.attachTlScroll.bind(this);
		this.setTlZoom = this.setTlZoom.bind(this);
	}

	componentDidMount(){
		this.unmounted = false;
		// 「播完回位」checkbox 与引擎行为同源 localStorage,挂载时同步显示态(引擎在播放时直读该键)。
		// 视角档按钮同步(引擎构造器读同键,双方一致)。
		try{
			if(localStorage.getItem('horosa.pdsphere.autoResetAfterPlay') === '1'){
				this.setState({ autoResetAfterPlay: true });
			}
			if(localStorage.getItem('horosa.pdsphere.trueMotion') === '0'){
				this.setState({ trueMotion: false });   // 与引擎构造器同键同步显示态
			}
			const vm0 = localStorage.getItem('horosa.pdsphere.viewMode');
			if(vm0 === 'observer' || vm0 === 'center'){ // 三档同步(globe=缺省不必置)
				this.setState({ viewMode: vm0 });
			}
		}catch(_){ }
		this.measureAndEnsureEngine();
		if(typeof ResizeObserver !== 'undefined' && this.hostRef){
			this._ro = new ResizeObserver(()=>{
				if(this._raf){
					cancelAnimationFrame(this._raf);
				}
				this._raf = requestAnimationFrame(()=>this.measureAndEnsureEngine());
			});
			this._ro.observe(this.hostRef);
		}
		// 导出附图:注册引擎帧 provider(Word/PDF 导出遇 WebGL 页时取当前 3D 帧当附图)。
		this._unregWebglFrame = registerWebglFrameProvider(()=>(this.engine ? this.engine.captureFrame() : null));
		this.fetchData();
	}

	componentDidUpdate(prevProps){
		// FreezeInactive 冻结非激活面板 → 本钩子只在激活/参数变化时走到;
		// 参数是否真变以「与 /predict/pd 同源的重取键」判定(引用变≠值变,防无谓重拉)。
		if(prevProps.height !== this.props.height){
			this.measureAndEnsureEngine();
		}
		if(this.props.active && !prevProps.active && this.engine){
			this.engine.wake(2);
		}
		// 改过的设置已经落库(或换了命主):交还给已落库的那份
		if(this.state.pdDraft && (pdConfigKey(this.props) === pdConfigKey(this.state.pdDraft)
			|| natalSourceKey(prevProps.value || {}) !== natalSourceKey(this.props.value || {}))){
			this.setState({ pdDraft: null });
		}
		// 分宫切换 → 宫首宫制随之重画(engine 内部同值早退,不触发无谓重建)。
		if(this.engine && this.engine.setPdFrame){
			this.engine.setPdFrame(this.currentConfig().pdFrame);
		}
		// 盘换 → 瞬时速表热更(逆行/速度随盘;引用同即免)
		if(this.engine && this.engine.setBodySpeeds && prevProps.value !== this.props.value){
			this.engine.setBodySpeeds(bodySpeedMapOf(this.props.value));
		}
		this.syncLabelBlocks();
		this.fetchData();
	}

	// —— 推运设置:界面显示与取数都按这一份(刚改的优先,否则已落库的) ——
	currentConfig(){
		return this.state.pdDraft || pdConfigOf(this.props);
	}

	// 改一项:球先按新设置取数重画,同时交宿主落库(主限法表 / 主限法盘 / AI 快照随 chart.params 一起变)
	changeConfig(next){
		if(!this.props.onPdConfigApply || pdConfigKey(next) === pdConfigKey(this.currentConfig())){
			return;
		}
		this.setState({ pdDraft: next });
		this.props.onPdConfigApply(...pdApplyArgs(next));
	}

	// 图例与真实位置说明盖住的地方告诉引擎,标注不往那里放
	syncLabelBlocks(){
		if(!this.engine || !this.engine.setLabelBlocks){ return; }
		const blocks = [this.legendRef, this.infoRef].filter((el)=>el && el.isConnected).map((el)=>({
			x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight,
		}));
		const key = JSON.stringify(blocks);
		if(key === this._blockKey){ return; }
		this._blockKey = key;
		this.engine.setLabelBlocks(blocks);
	}

	componentWillUnmount(){
		this.unmounted = true;
		if(this._detachScript){ this._detachScript(); this._detachScript = null; }
		if(this._unregWebglFrame){
			this._unregWebglFrame();
			this._unregWebglFrame = null;
		}
		if(this._ro){
			try{
				this._ro.disconnect();
			}catch(e){ /* ignore */ }
			this._ro = null;
		}
		if(this._raf){
			cancelAnimationFrame(this._raf);
			this._raf = 0;
		}
		if(this._dragTimer){
			clearTimeout(this._dragTimer);
			this._dragTimer = null;
		}
		if(this._tlScroll && this._tlWheel){
			this._tlScroll.removeEventListener('wheel', this._tlWheel);
			this._tlScroll = null;
			this._tlWheel = null;
		}
		if(this.engine){
			this.engine.dispose();
			this.engine = null;
		}
	}

	// —— 引擎就绪(容器有真实尺寸才建;TabPane 首次激活前可能宽高 0) ——
	measureAndEnsureEngine(){
		if(this.unmounted || !this.hostRef){
			return;
		}
		const w = this.hostRef.clientWidth;
		const h = this.hostRef.clientHeight;
		if(this.state.plotW !== w){
			this.setState({ plotW: w });
		}
		if(w < 200 || h < 200){
			return;
		}
		if(!this.engine){
			this.engine = new PDSphereEngine({ dom: this.hostRef, width: w, height: h,
				onError: (msg)=>{ if(!this.unmounted){ this.setState({ err: `有一部分没画出来：${msg}。点「重试」再画一次。` }); } } });
			this.engine.init();
			// 界面简繁切换:标签字画在纹理上,重画后按需渲染一帧
			if(!this._detachScript){ this._detachScript = watchChartScript(()=>{ repaintTextSprites(); if(this.engine && typeof this.engine.render === 'function'){ this.engine.render(); } }); }
			// 占星字形字体在建场之后才到位时:labelSprite 已把标签重画成正确字形,这里补一帧(引擎空闲时不出帧)
			ensureAstroFont().then(()=>{ if(this.engine && typeof this.engine.wake === 'function'){ this.engine.wake(2); } });
			// checkbox 显示态与引擎真值同源(引擎构造器已读 localStorage 记忆;
			// 旧 render 兜底写死默认值 → 记忆过的开关刷新后「行为已变而勾选框没变」,一并归位)
			this.setState({
				frameLayers: { ...this.engine.frameLayers },
				virtualToggles: { ...this.engine.virtualToggles },
				focusMode: this.engine.focusMode !== false,
			});
			// 后天宫位显示初值同步引擎(localStorage 记忆的开关在首帧生效)
			// 宫首宫制随「定局分宫」——须在 setHouseDisplay 前置好,否则首帧按默认 Alcabitius 画。
			if(this.engine.setPdFrame){ this.engine.setPdFrame(this.currentConfig().pdFrame); }
			if(this.engine.setHouseDisplay){ this.engine.setHouseDisplay(!!this.state.showHouses); }
			// 复合运动:/chart objects 瞬时黄经速喂引擎(含逆行;缺则引擎回退平均日行表)+ 落定信息行回调
			if(this.engine.setBodySpeeds){ this.engine.setBodySpeeds(bodySpeedMapOf(this.props.value)); }
			this.engine.onTrueMotionInfo = (info)=>{
				if(!this.unmounted){ this.setState({ trueInfo: info }); }
			};
			this._blockKey = '';
			this.syncLabelBlocks();
			// 指到的点叫什么:走原生悬停提示
			this.engine.onHoverPoint = (pid)=>{
				if(this.hostRef){ this.hostRef.title = pid ? pdPointFullName(pid) : ''; }
			};
			// 3D 拾取回调:点实体天体 → 选该点参与的最近应期行(有选中行按其年龄就近;无则第一条)并播放
			this.engine.onPickPoint = (pid)=>{
				if(this.unmounted){ return; }
				const rows = this.shownRows() || [];
				const cand = [];
				rows.forEach((r, i)=>{ if(r && (r.prom === pid || r.sig === pid)){ cand.push(i); } });
				if(!cand.length){ return; }
				let pick = cand[0];
				const curIdx = this.state.selIdx;
				if(curIdx >= 0 && rows[curIdx]){
					const birthMs = this.getBirthMs ? this.getBirthMs() : null;
					const refAge = rowAgeYears(rows[curIdx], birthMs);
					if(Number.isFinite(refAge)){
						let best = Infinity;
						cand.forEach((i)=>{
							const a = rowAgeYears(rows[i], birthMs);
							const d = Number.isFinite(a) ? Math.abs(a - refAge) : Infinity;
							if(d < best){ best = d; pick = i; }
						});
					}
				}
				this.selectAndPlay(pick);
			};
			if(this.pendingRes){
				this.engine.setData(this.pendingRes);
				this.pendingRes = null;
			}
		}else{
			this.engine.resize(w, h);
		}
	}

	// 时间轴 / 表行只用出自当前命主的那份:换盘后新数据在途 / 取失败时不拿上一位命主的表行
	shownRows(){
		return pickKeyedDerived(this.state.rows, this.state.rowsSig, natalSourceKey(this.props.value || {}), NO_PD_ROWS);
	}

	// —— 取数(构参与 /predict/pd 完全同源:buildRequest = AstroDirectMain 已绑方法) ——
	fetchData(force){
		const build = this.props.buildRequest;
		const draft = this.state.pdDraft;
		const req = typeof build === 'function' ? build(this.props.value || {}, draft ? pdRequestOverrideOf(draft) : {}) : null;
		if(!req){
			// base 盘缺日期等必备字段:不发请求(与 buildPrimaryDirectionRequest 的 NaN 守卫同口径)
			if(this.lastReqKey !== ''){
				this.lastReqKey = '';
			}
			return;
		}
		// 年龄轴岁数覆写打进请求(computeReqKey 含 pdYears → 覆写即触发重取;数据与轴同步扩展)。
		//  后天宫位固定 Alchabitius(不覆写 pdMethod);宫首显示纯前端派生。
		if(Number.isFinite(this.state.axisYears) && this.state.axisYears > 0){ req.pdYears = this.state.axisYears; }
		const key = computeReqKey(req);
		if(!force && key && key === this.lastReqKey){
			return;
		}
		this.lastReqKey = key;
		const seq = ++this.reqSeq;
		const rowsSig = natalSourceKey(this.props.value || {});   // 本次表行出自哪位命主(读时与当前盘比,见 shownRows)
		this.setState({ loading: true, err: '' });
		fetchPd3D(req).then((res)=>{
			if(this.unmounted || seq !== this.reqSeq){
				return;
			}
			if(!res || res.err || !res.frame){
				try{ console.warn('[AstroPDSphere] 数据判失败：', res ? { err: res.err, keys: Object.keys(res).slice(0, 12) } : res); }catch(_){ }
				this.setState({ loading: false, err: '主限天球数据获取失败：本地排盘服务未就绪或参数无效。' });
				return;
			}
			this.res = res;
			const rows = Array.isArray(res.rows) ? res.rows : [];
			// 同一张盘换了推运方法:还停在同一次推运上,弧换成新算的
			const old = this.state.selIdx >= 0 ? pickKeyedDerived(this.state.rows, this.state.rowsSig, rowsSig, NO_PD_ROWS)[this.state.selIdx] || null : null;
			const keepIdx = sameDirectionIndex(rows, old);
			const frac = keepIdx >= 0 && this.engine && this.engine.poseFraction ? (this.state.playing ? 1 : this.engine.poseFraction()) : 0;
			this.playSeq += 1;
			this.setState({ loading: false, err: '', rows, rowsSig, selIdx: keepIdx, hoverIdx: -1, dragAge: null, playing: false });
			if(keepIdx >= 0){ this._stampAiCurrentRow(rows[keepIdx]); }
			// 引擎装载与网络错误隔离:setData 内任何渲染异常曾顺着 promise 链掉进 catch,
			// 被误报成「本地排盘服务未就绪」(实爆:数据 200 而报错卡常驻)——就地捕获暴露真因。
			try{
				if(this.engine){
					this.engine.setData(res);
					if(keepIdx >= 0){ this.engine.poseRow(keepIdx, frac); }
				}else{
					this.pendingRes = res;
					this.measureAndEnsureEngine();
				}
			}catch(e){
				try{ console.error('[AstroPDSphere] 引擎装载异常(数据已到，渲染层报错)：', e); }catch(_){ }
				if(!this.unmounted){ this.setState({ err: `渲染层装载异常（数据已到）：${(e && e.message) || e}。可点「重试」。` }); }
			}
		}).catch((e)=>{
			try{ console.warn('[AstroPDSphere] fetch 异常：', e && (e.stack || e.message || e)); }catch(_){ }
			if(this.unmounted || seq !== this.reqSeq){
				return;
			}
			this.setState({ loading: false, err: '主限天球数据获取失败：本地排盘服务未就绪。' });
		});
	}

	handleRetry(){
		this.fetchData(true);
	}

	// —— 出生时刻(时间轴年龄基准;沿用快照链 Date.parse 解析口径) ——
	getBirthMs(){
		const params = (this.props.value && this.props.value.params) || {};
		const t = rowDateMs(params.birth);
		return Number.isFinite(t) ? t : NaN;
	}

	getAxisYears(){
		// 页内覆写优先;否则跟随主限法设置的 props.pdYears。
		if(Number.isFinite(this.state.axisYears) && this.state.axisYears > 0){
			return this.state.axisYears;
		}
		const y = Math.round(Number(this.props.pdYears));
		return Number.isFinite(y) && y > 0 ? y : 100;
	}


	// —— 时间轴缩放(px/年 唯一标尺;tlZoom=null → 适配面板宽) ——
	getPxPerYear(){
		const fit = fitPxPerYear(Math.max(120, (this.state.plotW || 320) - LANE_W - PAD_X * 2), this.getAxisYears());
		const z = this.state.tlZoom;
		return z ? clampZoom(z) : fit;
	}

	/** 设缩放并锚定(anchorClientX=光标锚点;null=视口中心锚定;next=null 回适配档) */
	setTlZoom(next, anchorClientX){
		const sc = this._tlScroll;
		const prev = this.getPxPerYear();
		const z = next === null ? null : clampZoom(next);
		let anchorAge = null;
		let vx = 0;
		if(sc){
			// 锚点位移是视觉域,scrollLeft / PAD_X / 每年像素是布局域:先按「容器布局宽 ÷ rect 宽」折回再混算(缩放档下此前缩放锚点漂移)。
			const rect = sc.getBoundingClientRect();
			const kx = pointerLocalRatio(sc, rect).kx;
			vx = ((anchorClientX !== null && anchorClientX !== undefined) ? (anchorClientX - rect.left) : rect.width / 2) * kx;
			anchorAge = (sc.scrollLeft + vx - PAD_X) / Math.max(0.0001, prev);
		}
		this.setState({ tlZoom: z }, ()=>{
			safeLocalStorageSet('horosa.pdsphere.tlZoom', z === null ? '' : String(z));
			if(sc && anchorAge !== null){
				const cur = this.getPxPerYear();
				sc.scrollLeft = Math.max(0, anchorAge * cur + PAD_X - vx);
			}
		});
	}

	/** 滚动容器 ref:挂原生非 passive wheel(React onWheel 是 passive,preventDefault 无效)——
	 *  Ctrl/⌘+滚轮=光标锚定缩放;竖滚轮=横向平移(剪辑软件手感) */
	attachTlScroll(el){
		if(this._tlScroll === el){
			return;
		}
		if(this._tlScroll && this._tlWheel){
			this._tlScroll.removeEventListener('wheel', this._tlWheel);
		}
		this._tlScroll = el;
		this._tlWheel = null;
		if(el){
			this._tlWheel = (e)=>{
				if(e.ctrlKey || e.metaKey){
					e.preventDefault();
					const k = Math.exp(-e.deltaY * 0.0022);
					this.setTlZoom(this.getPxPerYear() * k, e.clientX);
				}else if(Math.abs(e.deltaY) > Math.abs(e.deltaX)){
					e.preventDefault();
					el.scrollLeft += e.deltaY;
				}
			};
			el.addEventListener('wheel', this._tlWheel, { passive: false });
		}
	}

	// —— AI 快照可选行:把当前选中行的语义文本盖章进 storage,
	//    AstroDirectMain.buildPrimaryDirectSnapshotText 读取后附「当前动画所指」段。
	//    零再推导 —— 全部字段来自 row 本身(rowSummary+cat 口径字样)。
	_stampAiCurrentRow(row){
		const catTxt = row.cat === 'M' ? '世俗 In Mundo' : (row.cat === 'T' ? '界推运'
			: (normalizePdType(this.currentConfig().pdtype) === 4 ? '场平面 Field Plane' : '黄道 In Zodiaco'));
		// 盖章带盘签名(props.value.params = /chart 回显),读取方只认同一张盘。
		writePdSphereStamp((this.props.value && this.props.value.params) || {}, `${rowSummary(row)}（${catTxt}口径）`);
	}

	// —— 行选择与播放 ——
	selectAndPlay(idx){
		const row = this.shownRows()[idx];
		if(!row || !this.engine){
			return;
		}
		const seq = ++this.playSeq;
		this.setState({ selIdx: idx, hoverIdx: -1, playing: true });
		this._stampAiCurrentRow(row);
		this.engine.playRow(idx, ()=>{
			if(!this.unmounted && seq === this.playSeq){ this.setState({ playing: false }); }
		});
	}

	selectOnly(idx){
		const row = this.shownRows()[idx];
		if(!row || !this.engine){
			return;
		}
		this.playSeq += 1;
		this.setState({ selIdx: idx, hoverIdx: -1, playing: false });
		this._stampAiCurrentRow(row);
		this.engine.rotateToRow(idx);
	}

	// 播放 / 停同一个钮:没选过就从今天之后最近的一次开始
	handlePlay(){
		if(this.state.playing){
			this.playSeq += 1;
			this.setState({ playing: false });
			if(this.engine){ this.engine.stopPlayback(); }
			return;
		}
		const birthMs = this.getBirthMs();
		const idx = this.state.selIdx >= 0 ? this.state.selIdx
			: nextRowIndex(this.shownRows(), birthMs, (Date.now() - birthMs) / YEAR_MS);
		if(idx >= 0){ this.selectAndPlay(idx); }
	}

	handleResetRotation(){
		this.playSeq += 1;
		if(this.state.playing){ this.setState({ playing: false }); }
		if(this.engine){
			this.engine.resetRotation();
		}
	}

	// —— 时间轴拖拽(拖=最近行实时高亮;松手 debounce 300ms 落行。主限天球以 3D 转动
	//    呈现拖点时刻,故不再 POST /predict/pdchart 取 2D 快照 —— 该端点为主限法盘
	//    (AstroPrimaryDirectionChart)专用,此处无消费方,发了就是死请求) ——
	timelineAgeFromEvent(evt){
		const svg = evt.currentTarget;
		// 同域:鼠标位移与 rect 宽(视觉域)先折回布局域,再与 PAD_X(CSS px)相减。
		const rect = svg.getBoundingClientRect();
		const kx = pointerLocalRatio(svg, rect).kx;
		const plotW = Math.max(1, rect.width * kx - PAD_X * 2);
		const x = (evt.clientX - rect.left) * kx - PAD_X;
		const ratio = Math.max(0, Math.min(1, x / plotW));
		return ratio * this.getAxisYears();
	}

	handleTimelineDown(evt){
		// 🔴 断掉按下时的 focus 默认行为:焦点滚动会把 overflow:hidden 的祖先容器
		// 编程式滚出视口(用户实告:选中章后向上滚,整页被顶出空白)。拖拽用 pointer 事件,不受影响。
		if(evt && evt.preventDefault){ evt.preventDefault(); }
		// 🔴 拖拽期锁定 pointer 到本 svg:WebKit 拖拽 autoscroll 会自动滚动可滚祖先
		// (「拖动选中之后才发生」的真机路径),capture 后不再寻祖滚动。
		try{ if(evt && evt.currentTarget && evt.currentTarget.setPointerCapture && evt.pointerId !== undefined){ evt.currentTarget.setPointerCapture(evt.pointerId); this._tlCaptured = { el: evt.currentTarget, id: evt.pointerId }; } }catch(e){ /* 老内核无 capture,守卫链兜底 */ }
		if(!this.shownRows().length){
			return;
		}
		this._dragging = true;
		this.applyDragAge(this.timelineAgeFromEvent(evt));
	}

	handleTimelineMove(evt){
		if(!this._dragging){
			return;
		}
		this.applyDragAge(this.timelineAgeFromEvent(evt));
	}

	handleTimelineLeave(){
		// 🔴 捕获期忽略 pointerleave:capture 后指针越出 svg 仍会发一次 leave,此时释放
		// 捕获=WebKit 拖拽 autoscroll 复活(寻可滚祖先把页面顶出)。真正的结束只认 up。
		if(this._tlCaptured){ return; }
		this.handleTimelineUp();
	}

	handleTimelineUp(){
		if(this._tlCaptured){
			try{ this._tlCaptured.el.releasePointerCapture(this._tlCaptured.id); }catch(e){ /* 已释放 */ }
			this._tlCaptured = null;
		}
		if(!this._dragging){
			return;
		}
		this._dragging = false;
		const idx = this.state.hoverIdx;
		this.setState({ dragAge: null });
		if(this._dragTimer){
			clearTimeout(this._dragTimer);
		}
		this._dragTimer = setTimeout(()=>{
			this._dragTimer = null;
			if(!this.unmounted && idx >= 0){
				this.selectOnly(idx);
			}
		}, 300);
	}

	applyDragAge(age){
		const idx = nearestRowIndexByAge(this.shownRows(), age, this.getBirthMs());
		this.setState({ dragAge: age, hoverIdx: idx });
	}

	// —— 时间轴 3.0(视频剪辑式):px/年 缩放标尺 + 横向滚动 + glyph 简写章 + LOD ——
	// 旧 2.0 固定宽纯色点蜂群:数百点挤死、看不出哪个是哪个(用户实测)。现:
	//   缩放:滑杆 / Ctrl+滚轮(光标锚定)/「适配」一键回全宽;竖滚轮=横向平移;
	//   LOD:px/年 ≥ TL_CHIP_MODE_MIN 出「迫星[相位]→应星」glyph 章(ywastrochart 与 2D 盘同源),
	//        更小退化为重要度分级色点 —— 几百行任何缩放都不糊;
	//   车道:章按实际宽度区间装箱防撞(双泳道各三车道);点击章=选行+播放,拖轴=按年龄检索(逻辑不变)。
	// 摆位(事件落点 / 章还是点 / 泳道 / 刻度):事件表与缩放没变就沿用上一份
	timelineModel(){
		const args = [this.shownRows(), this.getBirthMs(), this.getAxisYears(), this.getPxPerYear()];
		if(!pdTimelineMemoEnabled()){ return buildTimelineModel(...args); }
		if(!this._tlModel){ this._tlModel = timelineModelCache(); }
		return this._tlModel(...args);
	}

	renderTimeline(){
		const rows = this.shownRows();
		const birthMs = this.getBirthMs();
		const axisYears = this.getAxisYears();
		const { plotW, contentW, xOf, lanes, placed, ticks } = this.timelineModel();
		const { chipMode, CHIP_H, laneDirectTop, axisY, laneConverseTop, laneH } = lanes;
		const Mark = pdTimelineMemoEnabled() ? PdTimelineEventMemo : PdTimelineEvent;

		let todayAge = NaN;
		if(Number.isFinite(birthMs)){
			todayAge = (Date.now() - birthMs) / YEAR_MS;
		}

		return (
			<svg role="group" aria-label="主限时间轴"
				width={contentW}
				height={TL_TRACK_H}
				style={{ display: 'block', touchAction: 'none', cursor: rows.length ? 'ew-resize' : 'default' }}
				onPointerDown={this.handleTimelineDown}
				onPointerMove={this.handleTimelineMove}
				onPointerUp={this.handleTimelineUp}
				onPointerLeave={this.handleTimelineLeave}
			>
				{/* 泳道背景条带(主题色淡底) */}
				<rect x={PAD_X - 8} y={laneDirectTop - 5} width={plotW + 16} height={laneH + 10} rx="6"
					fill={DIRECT_HEX} fillOpacity="0.06" stroke={DIRECT_HEX} strokeOpacity="0.18" strokeWidth="1" />
				<rect x={PAD_X - 8} y={laneConverseTop - 5} width={plotW + 16} height={laneH + 10} rx="6"
					fill={CONVERSE_HEX} fillOpacity="0.05" stroke={CONVERSE_HEX} strokeOpacity="0.16" strokeWidth="1" />
				{/* 轴线 + 缩放自适应刻度 */}
				<line x1={PAD_X} y1={axisY} x2={PAD_X + plotW} y2={axisY} stroke="#55688a" strokeWidth="1" />
				{ticks.map((a)=>(
					<g key={`tick-${a}`}>
						<line x1={xOf(a)} y1={laneDirectTop - 5} x2={xOf(a)} y2={laneConverseTop + laneH + 5}
							stroke="#3d4f6e" strokeWidth="1" strokeOpacity="0.32" />
						<line x1={xOf(a)} y1={axisY - 4} x2={xOf(a)} y2={axisY + 4} stroke="#7c90b3" strokeWidth="1.2" />
						<text x={xOf(a)} y={axisY - 7} textAnchor="middle" fontSize="12" fill="#a8bcd8">{a}</text>
					</g>
				))}
				{/* 今日游标 */}
				{Number.isFinite(todayAge) && todayAge >= 0 && todayAge <= axisYears ? (
					<g>
						<line x1={xOf(todayAge)} y1={laneDirectTop - 12} x2={xOf(todayAge)} y2={laneConverseTop + laneH + 6}
							stroke="#ff6b6b" strokeWidth="1.4" strokeDasharray="4 3" />
						<text x={xOf(todayAge)} y={laneDirectTop - TL_NOW.rise} textAnchor="middle" fontSize={TL_NOW.size} fontWeight="700" fill="#ff6b6b">今</text>
					</g>
				) : null}
				{/* 拖拽游标 */}
				{this.state.dragAge !== null ? (
					<line x1={xOf(this.state.dragAge)} y1={laneDirectTop - 10} x2={xOf(this.state.dragAge)} y2={laneConverseTop + laneH + 4}
						stroke="#c3d3ee" strokeWidth="1.2" />
				) : null}
				{/* 事件(章档 glyph 简写 / 点档分级色点;点击=选行+播放) */}
				{placed.map((ev)=>(
					<Mark
						key={`ev-${ev.idx}`}
						ev={ev} chipMode={chipMode} chipH={CHIP_H}
						color={ev.conv ? CONVERSE_HEX : DIRECT_HEX}
						active={ev.idx === this.state.selIdx}
						hover={ev.idx === this.state.hoverIdx}
						onPick={this.selectAndPlay}
					/>
				))}
			</svg>
		);
	}

	// —— 球旁图例:哪种颜色是哪一圈(顺推 / 逆推的颜色由时间轴两条泳道自己写着,不重复) ——
	renderLegend(){
		const open = this.state.legend;
		const layers = this.state.frameLayers || {};
		const rings = SPHERE_CIRCLES.filter((c)=>c.key !== 'grid' && layers[c.key] !== false);
		return (
			<div className='pds-legend' ref={(el)=>{ this.legendRef = el; }}>
				<button type='button' className='pds-legend-head' aria-expanded={open} onClick={()=>{
					safeLocalStorageSet('horosa.pdsphere.legend', open ? '0' : '1');
					this.setState({ legend: !open });
				}}><span>图例</span><XQIcon name={open ? 'chevronDown' : 'chevronUp'} /></button>
				{open ? (
					<ul>
						{rings.map((c)=>(<li key={c.key}><i className='pds-legend-line' style={{ background: c.color }} />{c.label}</li>))}
						{this.state.trueMotion ? (
							<li title='按同一段时间里星自己又走了多远画出来的位置'><i className='pds-legend-dot' />星的真实位置</li>
						) : null}
					</ul>
				) : null}
			</div>
		);
	}

	// —— 球上方一行大字:几岁 · 哪一天 · 谁推到谁 · 什么相位 ——
	renderStory(){
		const rows = this.shownRows();
		const row = this.state.hoverIdx >= 0 ? rows[this.state.hoverIdx] : (this.state.selIdx >= 0 ? rows[this.state.selIdx] : null);
		const st = rowStory(row, this.getBirthMs());
		if(!st){
			return null;
		}
		return (
			<>
				<p className={`pds-story-main${st.converse ? ' pds-converse' : ''}`}>
					<b>{st.age}</b>
					<time>{st.date}</time>
					<span className='pds-story-who'><em>{st.from}</em><i>推到</i><em>{st.to}</em></span>
					{st.aspect ? <span>{st.aspect}</span> : null}
				</p>
				<p className='pds-story-sub'><span data-horosa-i18n='pdmotion direction'>{st.converse ? '逆推' : '顺推'}</span><span>弧 {st.arc}</span></p>
			</>
		);
	}

	renderTimelineHelp(){
		return (
			<XQPopover ariaLabel='怎么用时间轴' placement='topRight' overlayClassName='pdm-pop pdm-pop-dark' content={(
				<div className='pds-help'>
					<h4>怎么用时间轴</h4>
					<p>点一个圆点，天球就演示这一次推运。</p>
					<p>按住横轴左右拖，按岁数找最近的一次。</p>
					<p>滚轮左右移动，按住 Ctrl 再滚是放大。放大到够宽，圆点会变成星与相位的符号。</p>
					<p>圆点越大越要紧：太阳、月亮的合相与对分相最大，其次水星、金星、火星，再次木星、土星；六分、四分、三分相与界、映点最小。</p>
					<p>红色虚线是今天。</p>
				</div>
			)}>
				<button type='button' className='pds-help-btn' aria-label='怎么用时间轴'><XQIcon name='help' /></button>
			</XQPopover>
		);
	}

	render(){
		const height = this.props.height ? this.props.height : 640;
		const rows = this.shownRows();
		const engine = this.engine;
		const axisYears = this.getAxisYears();
		const ppy = this.getPxPerYear();
		const seen = Math.max(1, Math.round(Math.max(120, (this.state.plotW || 320) - LANE_W - PAD_X * 2) / ppy));
		const info = this.state.trueMotion && this.state.trueInfo && Array.isArray(this.state.trueInfo.drifts) && this.state.trueInfo.drifts.length
			? this.state.trueInfo : null;
		const { lanes } = this.timelineModel();
		const vt = this.state.virtualToggles || { aspect: true, antiscia: false, term: false };

		return (
			<div className='horosa-pdsphere-chrome pds' style={{ height }}>
				<div className='pds-bar'>
					<PdMethodPicker variant='dark' config={this.currentConfig()} onChange={this.changeConfig} busy={this.state.loading} />
					<span className='pds-bar-gap' />
					<XQButton size='small' type='primary' iconName={this.state.playing ? 'stop' : 'play'} disabled={!rows.length} onClick={this.handlePlay}>
						{this.state.playing ? '停止' : '播放'}
					</XQButton>
					<XQButton size='small' iconName='refresh' onClick={this.handleResetRotation}>复位</XQButton>
					<PdSphereDisplay
						layers={this.state.frameLayers}
						onLayer={(key, on)=>{
							this.setState((st)=>({ frameLayers: { ...(st.frameLayers || {}), [key]: on } }));
							if(engine && engine.setFrameLayers){ engine.setFrameLayers({ [key]: on }); }
						}}
						aspects={!!vt.aspect}
						onAspects={(on)=>{
							const next = { ...vt, aspect: on };
							this.setState({ virtualToggles: next });
							if(engine && engine.setVirtualToggles){ engine.setVirtualToggles(next); }
						}}
						houses={!!this.state.showHouses}
						onHouses={(on)=>{
							this.setState({ showHouses: on });
							safeLocalStorageSet('horosa.pdsphere.showHouses', on ? '1' : '0');
							if(engine && engine.setHouseDisplay){ engine.setHouseDisplay(on); }
						}}
						trueMotion={!!this.state.trueMotion}
						onTrueMotion={(on)=>{
							// 复合运动·真位层:周日旋转同时诸曜沿黄道自行;冻结迫星仍是命中载体
							this.setState((st)=>({ trueMotion: on, trueInfo: on ? st.trueInfo : null }));
							if(engine && engine.setTrueMotion){ engine.setTrueMotion(on); }
						}}
						autoReset={!!this.state.autoResetAfterPlay}
						onAutoReset={(on)=>{
							this.setState({ autoResetAfterPlay: on });
							safeLocalStorageSet('horosa.pdsphere.autoResetAfterPlay', on ? '1' : '0');
						}}
						viewMode={this.state.viewMode || 'globe'}
						onViewMode={(v)=>{
							this.setState({ viewMode: v });
							if(engine && engine.applyViewMode){ engine.applyViewMode(v, true); }
						}}
						focusMode={this.state.focusMode !== false}
						onFocusMode={(on)=>{
							this.setState({ focusMode: on });
							if(engine && engine.setFocusMode){ engine.setFocusMode(on); }
						}}
					/>
				</div>
				<div className='pds-story' aria-live='polite'>{this.renderStory()}</div>

				{/* 3D 天球画布宿主:最小 210px(引擎 < 200 不建 / 不重设尺寸)—— 窗口太矮时整块滚动,画布不被裁 */}
				<div className='pds-stage' ref={(el)=>{ this.hostRef = el; }}>
					{this.renderLegend()}
					{/* 真实位置:此弧历时多少、各星自己又走了多远(播放 / 拖拽落定时报) */}
					{info ? (
						<div className='pds-info' ref={(el)=>{ this.infoRef = el; }}>
							<div>{skyTimeText(info.days)}</div>
							<div>这段时间里星自己又走了</div>
							<ul>
								{info.drifts.map((d)=>{
									const v = Number(d.dLon) || 0;
									return <li key={d.pid}><span>{pdPointFullName(d.pid)}</span><b>{v > 0 ? '+' : ''}{v.toFixed(2)}°</b></li>;
								})}
							</ul>
						</div>
					) : null}
					{this.state.loading && rows.length ? <div className='pds-busy'><XQSpin size='small' /><span>正在按新设置重算</span></div> : null}
					{this.state.loading && !rows.length ? <div className='pds-cover'><XQSpin tip='主限天球计算中…' /></div> : null}
					{this.state.err ? (
						<div className={rows.length ? 'pds-busy' : 'pds-cover'}>
							<span>{this.state.err}</span>
							<XQButton size='small' onClick={this.handleRetry}>重试</XQButton>
						</div>
					) : null}
					{!this.state.loading && !this.state.err && !rows.length ? (
						<div className='pds-cover pds-quiet'><span>这些岁数里没有推运</span></div>
					) : null}
				</div>

				<div className='pds-time' style={{ flexBasis: TIMELINE_H + 36 }}>
					<div className='pds-time-bar'>
						<span>年龄轴</span>
						<XQSelect
							size='small' aria-label='年龄轴到几岁' value={axisYears} style={{ width: 'auto', minWidth: 104 }}
							popupClassName='horosa-pdsphere-dark-pop'
							onChange={(v)=>{ this.setState({ axisYears: v }, ()=>{ safeLocalStorageSet('horosa.pdsphere.axisYears', String(v)); this.fetchData(); }); }}
							options={AGE_YEARS_OPTIONS.map((y)=>({ value: y, label: `到 ${y} 岁` }))}
						/>
						<span className='pds-time-zoom'>
							<span>缩放</span>
							<XQSlider
								min={TL_ZOOM_MIN} max={TL_ZOOM_MAX} step={0.5} tooltip={{ open: false }}
								value={Math.min(TL_ZOOM_MAX, Math.max(TL_ZOOM_MIN, Math.round(ppy * 2) / 2))}
								onChange={(v)=>this.setTlZoom(Number(v), null)}
							/>
							<span className='pds-time-seen'>{`一屏 ${seen} 年`}</span>
						</span>
						<XQButton size='small' disabled={this.state.tlZoom === null} onClick={()=>this.setTlZoom(null, null)}>适配</XQButton>
						<span className='pds-bar-gap' />
						<span className='pds-sizes'>
							<span><i style={{ width: 11, height: 11 }} />日月的合与冲</span>
							<span><i style={{ width: 8, height: 8 }} />行星的合与冲</span>
							<span><i style={{ width: 5, height: 5 }} />其余相位</span>
						</span>
						{this.renderTimelineHelp()}
					</div>
					<div className='pds-lanes'>
						<div className='pds-lane-names' style={{ width: LANE_W }} aria-hidden='true' data-horosa-i18n='pdmotion direction'>
							<span className='pds-direct' style={{ top: lanes.laneDirectTop + lanes.laneH / 2 }}>顺推</span>
							<span style={{ top: lanes.axisY - 7 }}>年龄</span>
							<span className='pds-converse' style={{ top: lanes.laneConverseTop + lanes.laneH / 2 }}>逆推</span>
						</div>
						<div className='pds-track' ref={this.attachTlScroll}>
							{this.renderTimeline()}
						</div>
					</div>
				</div>
			</div>
		);
	}
}

export default AstroPDSphere;
