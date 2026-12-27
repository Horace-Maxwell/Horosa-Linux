import { Component } from 'react';
import { message } from 'antd';
import AstroChart3D from './AstroChart3D';
import Astro3DSettingsPanel from './Astro3DSettingsPanel';
import { STYLE_OPTIONS, STYLE_ARMILLARY, savedStyle } from './astro3dMain/sceneConst';
import { rememberLook } from './skyball/look';
import { fetchChart3DState } from '../../services/astro3d';
import AstroInfo from '../astro/AstroInfo';
import AstroAspect from '../astro/AstroAspect';
import AstroPlanet from '../astro/AstroPlanet';
import AstroLots from '../astro/AstroLots';
import DateTime from '../comp/DateTime';
import SpaceTimePanel from '../comp/SpaceTimePanel';
import { convertLatToStr, convertLonToStr} from '../astro/AstroHelper';
import { resolveGeoZone } from '../../utils/timezone';
import { geoNameRawPatch } from '../../utils/geoName';
import { getHousesOption } from '../comp/CompHelper'
import {
	XQButton,
	XQPanel,
	XQSelect,
	XQTabs,
	XQSideSection,
	XQSegmented,
} from '../xq-ui';
import XQIcon from '../xq-icons';
import Hint from '../common/Hint';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { flattenSky } from '../projection';
import { FlattenMenu } from '../projection/FlattenMenu';
import * as AstroConst from '../../constants/AstroConst';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
// 最小尺寸是屏幕可读意图(物理 px),壳缩放 z 下按 1/z 折算成布局 px;z=1 恒等。
import { visualFloorPx } from '../../utils/zoomDomain';
import { afterFirstChart } from '../../utils/afterFirstChart';
import { chart3dFirstSettleEnabled } from '../../utils/perfFlags';
import { warmCondOption } from '../../utils/optionIntent';

// 浑天仪那一包(二维画布天球 + 细目 + 显示设置):选了它立即取;选「简洁」的等首张盘画完再备着,切过去不用等
const loadBall = ()=>import('./skyball');

const TabPane = XQTabs.TabPane;
const Option = XQSelect.Option;
const OptGroup = XQSelect.OptGroup;

// 中心体选项(WS-2 全行星中心盘):值 = 后端 chart3d 白名单键(center 单参数,
// 中心增多不加参);'geo' = 本命地心默认路径(引擎零改),其余走 /chart3d/state
const CENTER_MODE_OPTIONS = [
	{ value: 'geo', label: '地心' },
	{ value: 'helio', label: '日心' },
	{ value: 'moon', label: '月心' },
	{ value: 'mercury', label: '水星心' },
	{ value: 'venus', label: '金星心' },
	{ value: 'mars', label: '火星心' },
	{ value: 'jupiter', label: '木星心' },
	{ value: 'saturn', label: '土星心' },
	{ value: 'uranus', label: '天王心' },
	{ value: 'neptune', label: '海王心' },
	{ value: 'pluto', label: '冥王心' },
];

class AstroChartMain3D extends Component{
	// jieqi/印度等变体传 hidemodes/hidezodiacal → 盘型选择连带隐藏(盘语义绑定地心,主限无义)。

	constructor(props) {
		super(props);
		this.state = {
			centerMode: 'geo',
			tabH: null,   // [右栏满高] 实测 tabs 内容高;null=回退旧扣高公式
			look: savedStyle(),
			ball: null,         // 浑天仪那一包;没到之前画布先空着底色
			ballEngine: null,
			tab: '1',
			immersive: false,   // 页内全屏:收右栏与标题行,画布铺满本页(双击画布 / 按钮进出,Esc 退出)
		}
		// 右栏 tabs 实测高:写死扣高(height-252)与各卡实际高度脱节 → 底部大空白;RO 量真值。
		this.attachSideTabsRO = (node)=>{
			if(!node || node === this._sideTabsNode || typeof ResizeObserver === 'undefined'){ return; }
			if(this._sideRO){ this._sideRO.disconnect(); }
			this._sideTabsNode = node;
			const measure = ()=>{
				try{
					const nav = node.querySelector('.ant-tabs-nav');
					const h = Math.floor(node.clientHeight - (nav ? nav.offsetHeight : 46) - 2);
					// 量到就用(页签区下限由样式给出:.horosa-3d-tabs-fill min-height 320)—— 此前只认 > 160,矮了就停在旧值,内联高回落「height − 252」的写死扣高
					if(h > 0 && Math.abs(h - (this.state.tabH || 0)) > 6){ this.setState({ tabH: h }); }
				}catch(e){}
			};
			this._sideRO = new ResizeObserver(()=>{ clearTimeout(this._sideROT); this._sideROT = setTimeout(measure, 80); });
			if(chart3dFirstSettleEnabled()){ measure(); }   // 刚挂上就量好,第一帧即终值,不先按估的高度画一遍再跳
			try{ this._sideRO.observe(node); }catch(e){}
		};
		this._centerReq = 0;   // 中心盘请求序号(快速连切时只认最新一发)

		this.changeTime = this.changeTime.bind(this);
		this.changeZodiacal = this.changeZodiacal.bind(this);
		this.changeHsys = this.changeHsys.bind(this);
		this.changeGeo = this.changeGeo.bind(this);
		this.changeSouthChart = this.changeSouthChart.bind(this);
		this.changeCenterMode = this.changeCenterMode.bind(this);
		this.toggleImmersive = this.toggleImmersive.bind(this);
		this.onBallEngine = this.onBallEngine.bind(this);
		this.changeTab = this.changeTab.bind(this);
		this.changeLook = this.changeLook.bind(this);
		this.flatten = this.flatten.bind(this);
		this.onImmersiveKeyDown = this.onImmersiveKeyDown.bind(this);

		if(this.props.hook){
			this.props.hook.fun = ()=>{
				return;
			};
		}
	}

	changeTime(tm){
		if(this.props.onChange){
			this.props.onChange({
				tm: tm.time,
				ad: tm.ad,
				zone: tm.time.zone,
				confirmed: tm.confirmed,
			});
		}
	}

	changeZodiacal(val){
		if(this.props.onChange){
			const parsed = AstroConst.parseZodiacSelectValue(val);
			this.props.onChange({
				zodiacal: parsed.zodiacal,
				siderealAyanamsa: parsed.siderealAyanamsa,
			});
		}
	}

	changeHsys(val){
		if(this.props.onChange){
			this.props.onChange({
				hsys: val,
			});
		}
	}

	changeSouthChart(val){
		if(this.props.fields.gpsLat === undefined || this.props.fields.gpsLat === null || this.props.fields.gpsLat.value >= 0){
			return;
		}
		if(this.props.onChange){
			this.props.onChange({
				southchart: val,
			});
		}
	}

	// —— WS-2 全行星中心盘(中心体切换) ——

	/** /chart3d/state 构参:props.fields 的 date/time/zone/ad/lat/lon(与 fieldsToParams 同格式) */
	buildChart3DParams(center){
		const f = this.props.fields;
		if(!f || !f.date || !f.date.value || !f.time || !f.time.value || !f.lat || !f.lon){
			return null;
		}
		return {
			date: f.date.value.format('YYYY/MM/DD'),
			time: f.time.value.format('HH:mm:ss'),
			zone: f.date.value.zone,
			ad: f.date.value.ad,
			lat: f.lat.value,
			lon: f.lon.value,
			center: center,
		};
	}

	/** 失败回落:警示 + 选择器回地心 + 引擎完全退出多中心逻辑;并作废一切在途响应 */
	revertCenterToGeo(warnText){
		if(warnText){
			message.warning(warnText);
		}
		this._centerReq = (this._centerReq || 0) + 1; // 在途响应按 seq 判据全部作废
		if(this.state.centerMode !== 'geo'){
			this.setState({ centerMode: 'geo' });
		}
		const engine = this.chart3dRef ? this.chart3dRef.astro3d : null;
		if(engine){
			engine.setCenterMode('geo');
		}
	}

	/** 取数并驱动引擎:同中心=数据刷新,换中心=换系动画(引擎内判);序号防连切错序 */
	applyCenterMode(center){
		const engine = this.chart3dRef ? this.chart3dRef.astro3d : null;
		this._centerReq = (this._centerReq || 0) + 1;   // 换到哪个中心都作废在途的那一份(回地心也一样)
		if(center === 'geo'){
			if(engine){
				engine.setCenterMode('geo');
			}
			return;
		}
		const params = this.buildChart3DParams(center);
		if(!engine || !params){
			this.revertCenterToGeo('3D 引擎未就绪，已回到地心');
			return;
		}
		const seq = this._centerReq;
		fetchChart3DState(params).then((rsp)=>{
			// 只按 seq 判废:缓存命中时 resolve 在 microtask 先于 React setState 提交,
			// 读 this.state.centerMode 会把合法响应误判成过期(实爆:切日心被静默丢弃);
			// revert/再切换都 bump seq,序号判据已完备。
			if(seq !== this._centerReq){
				return;   // 已被更新的选择/回退接管
			}
			// boundless 协议:业务数据包在 Result 字段(照 models/astro 的 rsp.Result 剥壳先例);
			// 直判 rsp.bodies 恒 undefined → 曾把 99KB 合法响应误报成「计算失败」。
			const payload = (rsp && rsp.Result !== undefined && rsp.Result !== null) ? rsp.Result : rsp;
			if(!payload || payload.err || !payload.bodies || !payload.bodies.length){
				this.revertCenterToGeo('中心盘计算失败，已回到地心');
				return;
			}
			const eng = this.chart3dRef ? this.chart3dRef.astro3d : null;
			if(!eng){
				this.revertCenterToGeo('3D 引擎未就绪，已回到地心');
				return;
			}
			eng.setCenterMode(center, payload);
		}).catch(()=>{
			if(seq !== this._centerReq){
				return;
			}
			this.revertCenterToGeo('中心盘计算失败，已回到地心');
		});
	}

	changeCenterMode(val){
		const center = val || 'geo';
		if(center === this.state.centerMode){
			return;
		}
		this.setState({ centerMode: center });
		this.applyCenterMode(center);
	}

	/** 画法:简洁 / 浑天仪(记在本机,下次进来还是它)。两种画法各有各的引擎,换过去的那一个挂上、换下来的那一个撤掉 */
	changeLook(e){
		const look = e && e.target ? e.target.value : e;
		if(look === this.state.look){ return; }
		rememberLook(look);
		if(look === STYLE_ARMILLARY){ this.wantBall(); }
		this._centerReq = (this._centerReq || 0) + 1;   // 发给旧引擎的中心盘作废;新引擎就绪后重取
		this.setState((prev)=>({ look, tab: look !== STYLE_ARMILLARY ? (prev.tab === '6' ? '1' : prev.tab) : (prev.ball && prev.tab === '1' ? '6' : prev.tab) }), ()=>{
			if(look !== STYLE_ARMILLARY && this.state.centerMode !== 'geo'){ this.applyCenterMode(this.state.centerMode); }
		});
	}

	wantBall(){
		if(this.state.ball || this._ballAsked){ return; }
		this._ballAsked = true;
		const seq = this._ballSeq = (this._ballSeq || 0) + 1;
		loadBall().then((ball)=>{ if(!this._gone && seq === this._ballSeq){ this.setState((prev)=>({ ball, tab: prev.look === STYLE_ARMILLARY && prev.tab === '1' ? '6' : prev.tab })); } }, ()=>{
			if(this._gone || seq !== this._ballSeq){ return; }
			this._ballAsked = false;
			if(this.state.look === STYLE_ARMILLARY){ message.warning('浑天仪没有载入，请再点一次'); }
		});
	}

	// 浑天仪的引擎好了:右栏的细目与显示设置接上它;正换着中心的补取一次。点到什么就翻到「细目」
	onBallEngine(engine){
		if(this._offBall){ this._offBall(); this._offBall = null; }
		if(this._gone){ return; }
		this.setState({ ballEngine: engine }, ()=>{ if(engine && this.state.centerMode !== 'geo'){ this.applyCenterMode(this.state.centerMode); } });
		if(!engine){ return; }
		let last = engine.pick;
		this._offBall = engine.on('pick', ()=>{ if(engine.pick !== last){ last = engine.pick; if(this.state.tab !== '6'){ this.setState({ tab: '6' }); } } });
	}

	changeTab(tab){ this.setState({ tab }); }

	// 页内全屏:不用元素全屏接口(桌面壳的网页视图不开放,双击会没反应),改成本页收栏 —— 右栏与标题行收起,
	// 画布铺满本页;画布宿主自带尺寸观察,列宽一变就按实测重排,这里再补一次兜底(观察器合帧时晚一拍)。
	toggleImmersive(){
		this.setState((prev)=>({ immersive: !prev.immersive }), ()=>{
			clearTimeout(this._immersiveT);
			this._immersiveT = setTimeout(()=>{
				const chart = this.chart3dRef;
				if(chart && typeof chart.handleResize === 'function'){ chart.handleResize(); }
			}, 80);
		});
	}

	onImmersiveKeyDown(e){
		if(!this.state.immersive || !e || e.key !== 'Escape' || e.defaultPrevented){ return; }
		this.toggleImmersive();
	}

	componentDidMount(){
		window.addEventListener('keydown', this.onImmersiveKeyDown);
		if(this.state.look === STYLE_ARMILLARY){ this.wantBall(); }
		else { afterFirstChart().then(()=>{ if(!this._gone){ loadBall().catch(()=>{}); } }); }
	}

	componentDidUpdate(prevProps){
		// 非地心模式下盘数据变化(改时间/地点)→ 同中心重取 3D 状态原地刷新;
		// 地心默认路径零涉(条件恒假)
		if(this.state.centerMode !== 'geo'
			&& prevProps.value !== this.props.value
			&& this.props.value && !this.props.value.err){
			this.applyCenterMode(this.state.centerMode);
		}
	}

	changeGeo(rec){
		if(this.props.onChange){
			const payload = {
				lon: convertLonToStr(rec.lng),
				lat: convertLatToStr(rec.lat),
				gpsLon: rec.gpsLng,
				gpsLat: rec.gpsLat
			};
			// 选地点 → 时区自动校正(与 2D 占星一致:重锚出生时刻到新偏移、保留钟面时刻;手动改过则用 rec.zone)
			const chartObj = this.props.value;
			const f = this.props.fields || {};
			const curZone = (chartObj && chartObj.params) ? chartObj.params.zone : (f.zone ? f.zone.value : null);
			const birth = (chartObj && chartObj.params) ? chartObj.params.birth : null;
			if(birth){
				const dt = new DateTime();
				if(curZone){ dt.setZone(curZone); }
				if(birth.length > 11){ dt.parse(birth, 'YYYY-MM-DD HH:mm:ss'); }else{ dt.parse(birth, 'YYYY-MM-DD'); }
				const z = resolveGeoZone(rec, dt.format ? dt.format('YYYY-MM-DD') : null);
				if(z && dt.setZone){ dt.setZone(z); }
				payload.tm = dt;
				payload.ad = dt.ad;
				payload.zone = dt.zone;
			}else{
				const z = resolveGeoZone(rec, null);
				if(z){ payload.zone = z; }
			}
			Object.assign(payload, geoNameRawPatch(rec));
			this.props.onChange(payload);
		}
	}

	// 重 wrapper sCU(照 BaZi/ZiWeiMain 既有范式):全 props 机械浅比(函数型视为恒等,
	// 开关 horosa.perf.chartSCU 关=恒重渲旧行为),state 引用变照常重渲(setState 恒换引用)。
	// 收益:激活态下宿主无关 dispatch 不再整树白跑本重组件。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){ return true; }
		return !wrapperPropsEqual(this.props, nextProps);
	}

	componentWillUnmount(){
		this._gone = true;
		if(this._offBall){ this._offBall(); this._offBall = null; }
		clearTimeout(this._sideROT);
		clearTimeout(this._immersiveT);
		if(this._sideRO){ this._sideRO.disconnect(); }
		window.removeEventListener('keydown', this.onImmersiveKeyDown);
	}

	// 只有主盘的 3D(3D 星盘页)能化成平面盘;节气等别处借用这套组件时,页面上没有对应的平面盘
	canFlatten(){ return this.props.currentTab === 'astrochart3D'; }

	flatten(key){
		const engine = this.chart3dRef && this.chart3dRef.astro3d, stage = this.stageRef && (this.stageRef.closest('.ant-tabs-tabpane') || this.stageRef), box = stage && stage.getBoundingClientRect();
		flattenSky({ sky: engine && box ? engine.projectionScene(box) : null, box, key, go: ()=>window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key } })) });
	}

	render(){
		let chartObj = this.props.value;
		let fields = this.props.fields;
		let dt = new DateTime();
		// 部分态 chartObj(有 params 无 zone)按缺失处理回退 fields,防 setZone(undefined) 崩渲染
		if(chartObj && chartObj.params && chartObj.params.zone){
			dt.setZone(chartObj.params.zone);
		}else{
			dt.setZone(fields.zone.value);
		}
		let dtstr = chartObj ? chartObj.params.birth : null;
		if(dtstr){
			if(dtstr.length > 11){
				dt.parse(dtstr, 'YYYY-MM-DD HH:mm:ss');
			}else{
				dt.parse(dtstr, 'YYYY-MM-DD');
			}
		}	

		let height = this.props.height ? this.props.height : 760;
		let chartHeight = Math.max(visualFloorPx(360), height - 28);
		let tabHeight = this.state.tabH || (height - 252);

		let showzodical = true;
		let showhsys = true;
		let showdateselector = true;
		let showlots = true;
		let indiahsys = false;
		// 中心体切换(WS-2):新 prop hidemodes 显式关闭;jieqi/印度/希腊等变体
		// (均传 hidezodiacal=1,fields 形态各异且盘语义绑定地心)一并隐藏,
		// 既有变体 props 不必新增传参即保持原工作方式
		let showmodes = true;
		if(this.props.hidemodes || this.props.hidezodiacal){
			showmodes = false;
		}
		if(this.props.hidezodiacal){
			showzodical = false
		}
		if(this.props.hidehsys){
			showhsys = false;
		}
		if(this.props.hidedateselector){
			showdateselector = false;
			tabHeight = tabHeight + 112;
		}
		if(this.props.hidelots){
			showlots = false;
		}
		if(this.props.indiahsys){
			indiahsys = true;
			showhsys = false;
		}
		const southBirth = !!(fields.gpsLat && fields.gpsLat.value < 0);

		let needChart3D = false;
		if((this.props.currentTab && this.props.currentTab === 'astrochart3D') || this.props.needChart3D){
			needChart3D = true;
		}

		// 选了浑天仪(包已到)就由它画;三维引擎只管「简洁」
		const wantsBall = this.state.look === STYLE_ARMILLARY, Ball = wantsBall ? this.state.ball : null;
		// 嵌在带侧栏页签的页里(分至):设置在左、盘在中、信息在右,与旁边的星盘 / 宿盘同一副骨架;自己一页时设置收在右栏的「显示」
		const split = !!this.props.settingsLeft;
		const tabNow = split && this.state.tab === '5' ? '1' : this.state.tab;
		const hasParams = showzodical || showhsys || indiahsys || showmodes;   // 一项都不归它管时不画空卡
		const display = Ball ? <Ball.SkyBallSettings engine={this.state.ballEngine} /> : (
			<Astro3DSettingsPanel
				getEngine={()=>this.chart3dRef && this.chart3dRef.astro3d}
				engineTick={`${chartObj ? chartObj.chartId : ''}|${this.state.look}`}
			/>
		);

		return (
			<div className={`horosa-3d-page xq-chart-renderer xq-chart-renderer-3d${split ? ' is-split' : ''}${this.state.immersive ? ' is-immersive' : ''}`}>
				{split ? (
					<XQPanel className="horosa-3d-setup">
						<div className="horosa-3d-title">3D 星盘设置</div>
						<div className="horosa-3d-setup-body">{display}</div>
					</XQPanel>
				) : null}
				<XQPanel className="horosa-3d-stage">
					<div className="horosa-3d-stage-title">
						<div className="horosa-3d-title">3D 星盘</div>
						{/* [主限天球入口下线] 原「星盘/主限天球」切换移除——主限天球只从星运页进入。 */}
						<div className="horosa-3d-stage-actions">
							<XQSegmented className="horosa-3d-look" value={this.state.look} options={STYLE_OPTIONS} onChange={this.changeLook} aria-label="画法" />
							{this.canFlatten() ? (
								<FlattenMenu onPick={this.flatten} placement="bottomRight">
									<XQButton size="small" iconName="newChart" aria-haspopup="menu" title="把眼前这座天球投影成平面盘">化成盘</XQButton>
								</FlattenMenu>
							) : null}
							<XQButton size="small" iconName="fullscreen" className="horosa-3d-fullscreen-btn" title="双击画布也可进出全屏" onClick={this.toggleImmersive}>全屏</XQButton>
						</div>
					</div>
					<div className="horosa-3d-canvas-wrap" ref={(el)=>{ this.stageRef = el; }}>
						{/* 原 boardMode==='pdsphere' 分支已删:
						    boardMode 在 constructor 里硬编码 'chart' 且全文件无任何 setState 改它,
						    该条件恒 false —— 是死路径。但它那行静态 import AstroPDSphere 会把
						    PDSphereEngine + three 白白拖进本 3D chunk。主限天球只从星运页进入。 */}
						{Ball ? (
							<Ball.SkyBall
								ref={(inst)=>{ this.chart3dRef = inst; }}
								value={chartObj}
								fields={this.props.fields}
								chartDisplay={this.props.chartDisplay}
								planetDisplay={this.props.planetDisplay}
								lotsDisplay={this.props.lotsDisplay}
								awake={needChart3D}
								immersive={this.state.immersive}
								onEngine={this.onBallEngine}
								onToggleFullscreen={this.toggleImmersive}
								skyPort={this.canFlatten() ? 'astrochart3D' : undefined}
							/>
						) : null}
						{wantsBall ? null : <AstroChart3D
							ref={(inst)=>{ this.chart3dRef = inst; }}
							value={chartObj}
							fields={this.props.fields}
							chartDisplay={this.props.chartDisplay}
							planetDisplay={this.props.planetDisplay}
							lotsDisplay={this.props.lotsDisplay}
							height={chartHeight}
							needChart3D={needChart3D}
							onToggleFullscreen={this.toggleImmersive}
							skyPort={this.canFlatten() ? 'astrochart3D' : undefined}
						/>}
						{this.state.immersive ? (
							<button type="button" className="horosa-3d-immersive-exit" onClick={this.toggleImmersive} aria-label="退出全屏">
								<XQIcon name="fullscreenExit" /><span>退出全屏</span><kbd>Esc</kbd>
							</button>
						) : null}
					</div>
				</XQPanel>
				<XQPanel className="horosa-3d-side">
					{/* 3D 页右栏三段式:时间(不折叠)/盘面参数/地点;XQSectionTitle 升级可折叠段 */}
					{showdateselector ? (
						<XQSideSection iconName={sideSectionIcon('time')} title="时间与地点" collapsible={false}>
							<SpaceTimePanel fields={fields} value={dt} timeText={dt.format('YYYY-MM-DD HH:mm:ss')}
								onTimeChange={this.changeTime} onGeoChange={this.changeGeo} />
						</XQSideSection>
					) : null}
					{hasParams ? <XQSideSection iconName={sideSectionIcon('chartStyle')} title="盘面参数" storageKey="astro3d.params" className="horosa-side-input-section">
					<div className="horosa-field-grid horosa-3d-params">
						{showzodical ? (
							<div className="horosa-field-block">
								<div className="horosa-field-label">黄道</div>
								<XQSelect
									onChange={this.changeZodiacal} onIntent={(v)=>warmCondOption(this, 'changeZodiacal', [v])}
									value={AstroConst.zodiacSelectValue(fields.zodiacal.value, fields.siderealAyanamsa && fields.siderealAyanamsa.value)}
									dropdownMatchSelectWidth={false}
								>
									{AstroConst.groupOptions(AstroConst.buildZodiacOptions()).map((grp)=>(
										<OptGroup label={grp.group} key={grp.group}>
											{grp.items.map((item)=>(<Option value={item.value} key={item.value}>{item.label}</Option>))}
										</OptGroup>
									))}
								</XQSelect>
							</div>
						) : null}
						{showhsys || indiahsys ? (
							<div className="horosa-field-block">
								<div className="horosa-field-label">宫制</div>
								<XQSelect onChange={this.changeHsys} onIntent={(v)=>warmCondOption(this, 'changeHsys', [v])} value={fields.hsys.value} dropdownMatchSelectWidth={false}>
									{indiahsys ? [
										<Option value={0} key={0}>整宫制</Option>,
										<Option value={5} key={5}>Vehlow Equal</Option>,
									] : getHousesOption(true)}
								</XQSelect>
							</div>
						) : null}
						{showmodes ? (
							<div className="horosa-field-block">
								<div className="horosa-field-label">中心</div>
								<XQSelect onChange={this.changeCenterMode} value={this.state.centerMode} dropdownMatchSelectWidth={false}>
									{CENTER_MODE_OPTIONS.map((item)=>(
										<Option value={item.value} key={item.value}>{item.label}</Option>
									))}
								</XQSelect>
							</div>
						) : null}
						{showhsys && southBirth ? (   // 只对南纬盘生效,北纬盘两种画法相同 → 不出现
							<div className="horosa-field-block">
								<div className="horosa-field-label">南半球星座</div>
								<XQSelect onChange={this.changeSouthChart} value={fields.southchart.value} dropdownMatchSelectWidth={false}>
									<Option value={0}>天文星座</Option>
									<Option value={1}>涵义星座</Option>
								</XQSelect>
							</div>
						) : null}
					</div>
					</XQSideSection> : null}
					<div className="horosa-3d-tabs-fill" ref={this.attachSideTabsRO}>
					{/* 非地心时右栏四页签仍是地心盘(/chart3d/state 只重算球体与轨道)→ 明说,不再让帮助的「整盘重算」误导 */}
					{this.state.centerMode && this.state.centerMode !== 'geo' ? <div className="horosa-3d-geo-note">信息、相位、行星、希腊点为地心盘 <Hint>以下信息 / 相位 / 行星 / 希腊点为地心盘（换心只作用于 3D 球体与轨道；单击提示按黄道设置取座）</Hint></div> : null}
					<XQTabs activeKey={tabNow} onChange={this.changeTab} tabPosition='top' className={`horosa-3d-tabs${Ball ? ' skyball-tabs' : ''}`}>
						{Ball ? <TabPane tab="细目" key="6"><Ball.SkyBallDetail engine={this.state.ballEngine} /></TabPane> : null}
						<TabPane tab="信息" key="1">
							<AstroInfo height={tabHeight}
								value={chartObj} fields={fields}
								planetDisplay={this.props.planetDisplay}
								showPlanetHouseInfo={this.props.showPlanetHouseInfo}
								showAstroMeaning={this.props.showAstroMeaning}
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
							<AstroPlanet
								value={chartObj}
								height={tabHeight}
								showPlanetHouseInfo={this.props.showPlanetHouseInfo}
								showAstroMeaning={this.props.showAstroMeaning}
							/>
						</TabPane>
						{showlots ? (
							<TabPane tab="希腊点" key="4">
								<AstroLots value={chartObj} height={tabHeight} showAstroMeaning={this.props.showAstroMeaning}/>
							</TabPane>
						) : null}
						{/* 显示设置(替代画布内 lil-gui);engineTick=chartObj 变化触发面板重同步 */}
						{split ? null : <TabPane tab="显示" key="5">{display}</TabPane>}
					</XQTabs>
					</div>
				</XQPanel>
			</div>
		);
	}

}

export default AstroChartMain3D;
