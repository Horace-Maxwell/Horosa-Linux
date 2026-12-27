import { answerNothing } from '../../utils/moduleSnapshotRefresh';
import { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import AstroChart from '../astro/AstroChart';
import GeoCoordModal from '../amap/GeoCoordModal';
import {
	XQButton as Button,
	XQInput as Input,
	XQSegmented,
	XQSelect as Select,
	XQSideSection,
	XQState,
} from '../xq-ui';
import XQIcon from '../xq-icons';
import { GermanyShell, Field } from '../germany/GermanyKit';
import { WheelTools } from '../auxchart/AuxLabShell';
import DiceReading, { DiceBlank } from './DiceReading';
import BlankWheel from '../astro/BlankWheel';
import * as AstroHelper from '../astro/AstroHelper';
import { resolveGeoZone } from '../../utils/timezone';
import { zoneOffsetsWith, zoneOptionLabel } from '../../utils/zoneOptions';
import { geoNameRawPatch } from '../../utils/geoName';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import { randomInt } from '../../utils/trueRandom';
import { oneLineText } from '../../utils/oneLineText';
import { saveModuleAISnapshotLazy, saveModuleAISnapshot, } from '../../utils/moduleAiSnapshot';
import DateTime from '../comp/DateTime';
import moment from 'moment';
import { classicalBackendOverrides, classicalGlobalValue, chartOrbOverridesFromFields } from '../../utils/classicalChartGlobals';

const VIEWS = [{ key: 'touzichart', label: '骰子盘' }, { key: 'chart', label: '天象盘' }];
// 只影响掷星从哪几颗里抽,不影响背景盘面
const POOLS = [{ value: 0, label: '含三王星' }, { value: 1, label: '不含三王星' }];

const ALL_PLANETS = [
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, 
	AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN, 
	AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE, AstroConst.DARKMOON, AstroConst.PURPLE_CLOUDS
];

const TRAD_PLANETS = [
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, 
	AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN, 
	AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE, AstroConst.DARKMOON, AstroConst.PURPLE_CLOUDS
];

function msg(id){
	if(id === undefined || id === null){
		return '';
	}
	if(AstroText.AstroTxtMsg[id]){
		return AstroText.AstroTxtMsg[id];
	}
	if(AstroText.AstroMsg[id]){
		return `${AstroText.AstroMsg[id]}`;
	}
	return `${id}`;
}

function splitDegree(degree){
	let d = Number(degree);
	if(Number.isNaN(d)){
		return [0, 0];
	}
	if(d < 0){
		d += 360;
	}
	const deg = Math.floor(d % 30);
	const min = Math.floor(((d % 30) - deg) * 60);
	return [deg, min];
}

export function buildChartObjectLines(chartObj){
	const lines = [];
	const chart = chartObj && chartObj.chart ? chartObj.chart : null;
	if(!chart){
		return lines;
	}
	const houses = chart.houses || [];
	const objects = chart.objects || [];
	if(houses.length === 0){
		return lines;
	}
	// 逆行列:盘面星体带 ℞ 标(lonspeed<0)而快照此前不带 → AI 不知逆行;无速度字段的星(角点/虚点)为 —。
	lines.push('| 宫位 | 星体 | 度 | 座 | 分 | 逆行 |');
	lines.push('| --- | --- | --- | --- | --- | --- |');
	houses.forEach((house)=>{
		const inHouse = objects.filter((obj)=>obj.house === house.id);
		if(inHouse.length === 0){
			lines.push(`| ${msg(house.id)} | 无 | — | — | — | — |`);
			return;
		}
		inHouse.forEach((obj, k)=>{
			const sd = splitDegree(obj.signlon);
			const retro = Number.isFinite(Number(obj.lonspeed)) && Number(obj.lonspeed) < 0 ? '逆' : '—';
			lines.push(`| ${k === 0 ? msg(house.id) : '—'} | ${msg(obj.id)} | ${sd[0]} | ${msg(obj.sign)} | ${sd[1]} | ${retro} |`);
		});
	});
	return lines;
}

// 两盘相位(盘面 AstroChart 画的相位线来自 chart.aspects.normalAsp)此前不进快照。
// 行=(主体,相位,对象,相态,误差),相态:入相/离相(Exact 与 Separative 折为离相,同西占快照口径)/None 为 —。
export function buildChartAspectLines(chartObj){
	const chart = chartObj && chartObj.chart ? chartObj.chart : null;
	// 后端把相位放在 chart 旁边(与星盘页同一形状);早先只在 chart 里找,快照里一条相位也没有
	const aspects = chart ? (chartObj.aspects || chart.aspects) : null;
	const normal = aspects && aspects.normalAsp ? aspects.normalAsp : null;
	if(!normal){
		return [];
	}
	const round3 = (v)=>(v === undefined || v === null || Number.isNaN(Number(v)) ? '' : `${Math.round(Number(v) * 1000) / 1000}`);
	const rows = [];
	const ids = (chart.objects || []).map((o)=>o.id).filter((id)=>normal[id]);
	Object.keys(normal).forEach((id)=>{ if(ids.indexOf(id) < 0){ ids.push(id); } });
	ids.forEach((id)=>{
		const one = normal[id];
		if(!one){ return; }
		const subject = msg(id);
		(one.Applicative || []).forEach((asp)=>rows.push(`| ${subject} | ${asp.asp}˚ | ${msg(asp.id)} | 入相 | ${round3(asp.orb)} |`));
		(one.Exact || []).forEach((asp)=>rows.push(`| ${subject} | ${asp.asp}˚ | ${msg(asp.id)} | 离相 | ${round3(asp.orb)} |`));
		(one.Separative || []).forEach((asp)=>rows.push(`| ${subject} | ${asp.asp}˚ | ${msg(asp.id)} | 离相 | ${round3(asp.orb)} |`));
		(one.None || []).forEach((asp)=>rows.push(`| ${subject} | ${asp.asp}˚ | ${msg(asp.id)} | — | ${round3(asp.orb)} |`));
	});
	if(!rows.length){
		return [];
	}
	return ['| 主体 | 相位 | 对象 | 相态 | 误差 |', '| --- | --- | --- | --- | --- |', ...rows];
}

function buildDiceSnapshotText(params, result, text){
	const lines = [];
	const diceChart = result && result.diceChart ? result.diceChart : null;
	const skyChart = result && result.chart ? result.chart : null;

	lines.push('[起盘信息]');
	lines.push(`日期：${params.date} ${params.time}`);
	lines.push(`时区：${params.zone}`);
	lines.push(`经纬度：${params.lon} ${params.lat}`);
	// 说清作用域:tradition 只决定**掷出的那颗星**从哪个池里抽;后端 PerChart 不读该键,
	//   背景盘面恒按完整星集绘制 —— 此前一句「传统模式:无三王星」让人以为整盘都不含三王星。
	lines.push(`掷星星池：${params.tradition ? '传统七政 + 交点 / 虚点(不含三王星)' : '含三王星的完整星集'}(背景盘面仍按完整星集绘制)`);
	lines.push(`问题：${oneLineText(text) || '未填写'}`);

	lines.push('');
	lines.push('[骰子结果]');
	lines.push(`行星：${msg(result ? result.planet : null)}`);
	lines.push(`星座：${msg(result ? result.sign : null)}`);
	lines.push(`宫位：${msg('House' + ((result && result.house !== undefined && result.house !== null) ? (result.house + 1) : ''))}`);

	lines.push('');
	lines.push('[骰子盘宫位与星体]');
	lines.push(...buildChartObjectLines(diceChart));

	lines.push('');
	lines.push('[天象盘宫位与星体]');
	lines.push(...buildChartObjectLines(skyChart));

	// 两盘相位段(有相位数据才产段;缺数据时既有输出逐字不变)。
	const diceAsp = buildChartAspectLines(diceChart);
	if(diceAsp.length){
		lines.push('');
		lines.push('[骰子盘相位]');
		lines.push(...diceAsp);
	}
	const skyAsp = buildChartAspectLines(skyChart);
	if(skyAsp.length){
		lines.push('');
		lines.push('[天象盘相位]');
		lines.push(...skyAsp);
	}

	return lines.join('\n');
}



// 写槽 meta 单一来源(起课时地):平时写槽与刷新应答共用
function diceSnapshotMeta(params){
	const p = params || {};
	return { date: p.date, time: p.time, zone: p.zone, lon: p.lon, lat: p.lat };
}

class DiceMain extends Component{
	// 渲染守卫:宿主无关 dispatch 不再全树重渲(nextState 引用变照常放行;
	// 开关 horosa.perf.chartSCU,语义详 chartUpdateGuard.wrapperPropsEqual)。
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}


	constructor(props) {
		super(props);

		this.unmounted = false;

		this.submit = this.submit.bind(this);
		this.requestDirection = this.requestDirection.bind(this);
		this.genParams = this.genParams.bind(this);
		this.requestData = this.requestData.bind(this);
		this.changeZone = this.changeZone.bind(this);
		this.changeTradition = this.changeTradition.bind(this);
		this.changeText = this.changeText.bind(this);
		this.changeGeo = this.changeGeo.bind(this);
			this.getChartDisplay = this.getChartDisplay.bind(this);
			this.getPlanetsDisplay = this.getPlanetsDisplay.bind(this);
			this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);

			// AI 导出实时取数:requestDirection 的 params/result 是请求局部量(date/time 来自当次
			// new DateTime(),从不入 state),refresh 时无法从 state 字节等价重建 → 留存最近一次成功
			// 起盘的构建入参,refresh 监听据此即时重建快照(显示什么就导出什么)。
			this._lastDiceSnapshotInput = null;

		let fld = this.props.fields;
		this.state = {
			zone: fld.zone.value,
			lat: fld.lat.value,
			lon: fld.lon.value,
			gpsLat: fld.gpsLat.value,
			gpsLon: fld.gpsLon.value,
			hsys: fld.hsys.value,
			zodiacal: fld.zodiacal.value, siderealAyanamsa: fld.siderealAyanamsa ? fld.siderealAyanamsa.value : '',
			pos: fld.pos && fld.pos.value ? fld.pos.value : '',
			tradition: fld.tradition.value,
			virtualPointReceiveAsp: fld.virtualPointReceiveAsp.value,
			view: 'touzichart',
			busy: false,
			failed: false,
			txt: null,
			diceChart: null,
			chart: null,
			planet: null,
			sign: null,
			house: null,
		}

		if(this.props.hook){
			this.props.hook.fun = (fields)=>{
				if(this.unmounted){
					return;
				}
				let fld = fields;
				// 宿主每次切子页签都调本钩:此前无条件以本命 fields 回填 → 骰子页手改过的经纬/时区/三王星被覆盖。
				//   现只回填**未在本页手改过**的组(geo / zone / tradition;改过的保留本页值)。
				const touched = this._localTouched || {};
				const patch = {
					hsys: fld ? fld.hsys.value: this.state.hsys,
					zodiacal: fld ? fld.zodiacal.value: this.state.zodiacal, siderealAyanamsa: fld ? (fld.siderealAyanamsa ? fld.siderealAyanamsa.value : '') : this.state.siderealAyanamsa,
					virtualPointReceiveAsp: fld ? fld.virtualPointReceiveAsp.value: this.state.virtualPointReceiveAsp,
				};
				if(!touched.zone){ patch.zone = fld ? fld.zone.value : this.state.zone; }
				if(!touched.geo){
					patch.lat = fld ? fld.lat.value : this.state.lat;
					patch.lon = fld ? fld.lon.value : this.state.lon;
					patch.gpsLat = fld ? fld.gpsLat.value : this.state.gpsLat;
					patch.gpsLon = fld ? fld.gpsLon.value : this.state.gpsLon;
					patch.pos = fld ? (fld.pos && fld.pos.value ? fld.pos.value : '') : this.state.pos;
				}
				if(!touched.tradition){ patch.tradition = fld ? fld.tradition.value: this.state.tradition; }
				this.setState(patch);
			};

		}
	}

	genParams(){
		// 「此刻」按页面所选时区(含选地点自动校正)取墙钟:此前 new DateTime() 取本机本地时间却硬编码 +08:00,
		// 时区下拉是死开关,且本机不在东八区时盘按「本机墙钟 + 东八区」换算,起盘瞬间错开 |本机时区−8| 小时。
		const _zone = this.state.zone || '+08:00';
		const _m = moment().utcOffset(_zone);
		let datetime = new DateTime({ ad: 1, zone: _zone, year: _m.year(), month: _m.month() + 1, date: _m.date(), hour: _m.hour(), minute: _m.minute(), second: _m.second() });
		// 三颗骰子各掷一次:星、座、宫都在各自的面数上等概率取(真随机,见 utils/trueRandom.js)
		const pool = this.state.tradition ? TRAD_PLANETS : ALL_PLANETS;
		let planet = pool[randomInt(pool.length)];
		let ranSign = randomInt(12);
		let ranHouse = randomInt(12);
		let params = {
			date: datetime.format('yyyy-MM-dd'),
			time: datetime.format('HH:mm:ss'),
			ad: datetime.ad,
			zone: datetime.zone,
			lon: this.state.lon,
			lat: this.state.lat,
			gpsLon: this.state.gpsLon,
			gpsLat: this.state.gpsLat,
			hsys: this.state.hsys,
			zodiacal: this.state.zodiacal, siderealAyanamsa: this.state.siderealAyanamsa,
			tradition: this.state.tradition,
			virtualPointReceiveAsp: this.state.virtualPointReceiveAsp,
			sign: AstroConst.LIST_SIGNS[ranSign],
			house: ranHouse,
			planet: planet,
			// 古典设置单源接入(古典口径在全局仓,直读;/predict/dice 装饰器统一 push)。
			...classicalBackendOverrides(classicalGlobalValue),
			// 容许度随盘走(存在宿主 fields,不在全局仓):骰子盘的相位与主盘同一把尺
			...chartOrbOverridesFromFields(this.props.fields),
		};
		return params;
	}

	requestData(){
		let params = this.genParams();
		this.requestDirection(params);
	}

	async requestDirection(params){
		// 连掷乱序防:每掷=独立随机占,快速连掷两在途,先掷后回会覆盖后掷(显示与
		// _lastDiceSnapshotInput/AI 快照全取旧占)。代际失配即弃+unmounted 守卫补齐。
		const seq = ++this._diceSeq || (this._diceSeq = 1);
		this.setState({ busy: true, failed: false });
		let data = null;
		try{
			data = await request(`${Constants.ServerRoot}/predict/dice`, {
				body: JSON.stringify(params),
			});
		}catch(e){
			data = null;
		}
		if(this.unmounted || seq !== this._diceSeq){ return; }
		const result = data ? data[Constants.ResultKey] : null;
		if(!result){   // 没取到(断网时 request 回空):上一掷照旧留着,写明这一掷没成
			this.setState({ busy: false, failed: true });
			return;
		}

		const st = {
			diceChart: result.diceChart,
			chart: result.chart,
			house: result.house,
			planet: result.planet,
			sign: result.sign,
			busy: false,
			castAt: `${params.date} ${params.time}`,   // 盘按这一刻排
		};

		this.setState(st);
		const diceTxt = this.state.txt;
		this._lastDiceSnapshotInput = { params, result, text: diceTxt };
		saveModuleAISnapshotLazy('otherbu', ()=>buildDiceSnapshotText(params, result, diceTxt), diceSnapshotMeta(params));
	}

	submit(){
		this.requestData();
	}


    changeGeo(geo){
		this.markLocalTouched('geo');
        let gps = {
            lat: geo.gpsLat,
            lon: geo.gpsLng,
        };
        let latdeg = AstroHelper.splitDegree(gps.lat);
        let londeg = AstroHelper.splitDegree(gps.lon);
        let latdir = 'n';
        let londir = 'e';
        if(londeg[0] < 0 || (londeg[3] && londeg[3].length)){
            londir = 'w';
            londeg[0] = -londeg[0];
            londeg[1] = Math.abs(londeg[1]);
        }
        if(latdeg[0] < 0 || (latdeg[3] && latdeg[3].length)){
            latdir = 's';
            latdeg[0] = -latdeg[0];
            latdeg[1] = Math.abs(latdeg[1]);
        }
        let lat = latdeg[0] + latdir + (latdeg[1] < 10 ? '0' + latdeg[1] : latdeg[1]);
        let lon = londeg[0] + londir + (londeg[1] < 10 ? '0' + londeg[1] : londeg[1]);

        // 选地点 → 时区自动校正(骰子按此刻起盘、以今天作 DST 锚点;手动改过时区则沿用 geo.zone)
        const nextZone = resolveGeoZone(geo, null);

		this.setState({
			zone: nextZone || this.state.zone,
			lat: lat,
			lon: lon,
			gpsLat: gps.lat,
			gpsLon: gps.lon,
			pos: geoNameRawPatch(geo).pos || '',
		});
	}

	markLocalTouched(group){
		this._localTouched = { ...(this._localTouched || {}), [group]: true };
	}

	changeTradition(value){
		this.markLocalTouched('tradition');
		this.setState({
			tradition: value,
		});
	}

	changeZone(value){
		this.markLocalTouched('zone');
		this.setState({
			zone: value,
		});
	}

	changeText(e){
		this.setState({
			txt: e.target.value,
		});
	}

	getChartDisplay(){
		let chartDisp = this.props.chartDisplay.slice(0);
		return chartDisp;
	}

	getPlanetsDisplay(){
		let planetDisp = new Set();
		if(this.state.diceChart){
			for(let i=0; i<this.state.diceChart.chart.objects.length; i++){
				let obj = this.state.diceChart.chart.objects[i];
				planetDisp.add(obj.id);
			}
		}
		for(let i=0; i<this.props.planetDisplay.length; i++){
			let id = this.props.planetDisplay[i];
			planetDisp.add(id);
		}
		if(this.state.tradition){
			planetDisp.delete(AstroConst.URANUS);
			planetDisp.delete(AstroConst.NEPTUNE);
			planetDisp.delete(AstroConst.PLUTO);
		}else{
			planetDisp.add(AstroConst.URANUS);
			planetDisp.add(AstroConst.NEPTUNE);
			planetDisp.add(AstroConst.PLUTO);
		}
		AstroConst.LIST_SMALL_PLANETS.map((item, idx)=>{
			planetDisp.delete(item);
			return null;
		});
		planetDisp.delete(AstroConst.MC);
		planetDisp.delete(AstroConst.ASC);
		planetDisp.delete(AstroConst.IC);
		planetDisp.delete(AstroConst.DESC);
		if(this.state.planet){ planetDisp.add(this.state.planet); }   // 掷出来的那颗一定画着:掷完再改「掷哪些星」不能把它藏掉

		let res = [];
		for(let planet of planetDisp){
			res.push(planet);
		}
		return res;
	}

	// AI 导出/挂载实时取数:导出侧派发 refresh 事件,这里用最近一次起盘的构建入参即时重建快照
	// 并回填,保证「显示什么就导出什么」——不依赖懒存缓存是否已物化(rehydrate/未重排时缓存
	// 可能为空,此前缺此监听 → 显示有盘却报「当前页面没有可导出文本」)。
	handleSnapshotRefreshRequest(evt){
		const moduleName = evt && evt.detail ? evt.detail.module : '';
		if(moduleName !== 'otherbu'){
			return;
		}
		const last = this._lastDiceSnapshotInput;
		if(!last || !last.result){
			answerNothing(evt);
			return;
		}
		let text = '';
		try{
			text = `${buildDiceSnapshotText(last.params, last.result, last.text) || ''}`.trim();
		}catch(e){
			text = '';
		}
		if(text){
			saveModuleAISnapshot('otherbu', text, diceSnapshotMeta(last.params));   // 刷新应答与平时写槽同一份时地 meta
			if(evt && evt.detail && typeof evt.detail === 'object'){
				evt.detail.snapshotText = text;
			}
		}
	}

	componentDidMount(){
		this.unmounted = false;
		if(typeof window !== 'undefined'){
			window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}

	componentWillUnmount(){
		this.unmounted = true;
		if(typeof window !== 'undefined'){
			window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}


	renderLeft(){
		const s = this.state;
		const place = s.pos || '未命名地点';
		return (
			<>
				<XQSideSection iconName={sideSectionIcon('input')} title="所问之事" collapsible={false} className="horosa-side-input-section">
					<Input.TextArea aria-label="所问之事" value={s.txt || ''} onChange={this.changeText} placeholder="想问什么，写一句" autoSize={{ minRows: 3, maxRows: 7 }} />
					<Field label="掷哪些星">
						<XQSegmented aria-label="掷哪些星" value={s.tradition ? 1 : 0} options={POOLS} onChange={(e)=>this.changeTradition(e.target.value)} />
					</Field>
					<Button type="primary" className="xq-dice-roll" loading={s.busy} onClick={this.submit}>{s.diceChart ? '再掷一次' : '掷骰子'}</Button>
				</XQSideSection>
				<XQSideSection iconName={sideSectionIcon('place')} title="地点与时区" collapsible={false} className="horosa-side-input-section">
					<div className="horosa-field-block">
						<GeoCoordModal onOk={this.changeGeo} lat={s.gpsLat} lng={s.gpsLon}>
							<button type="button" className="horosa-unified-field horosa-place-field">
								<XQIcon name="locastro" />
								<span><strong title={place}>{place}</strong><small>{s.lon} · {s.lat}</small></span>
								<XQIcon name="globe" />
							</button>
						</GeoCoordModal>
					</div>
					<Field label="时区">
						<Select value={s.zone} onChange={this.changeZone} size="small" style={{ width: '100%' }} aria-label="时区" options={zoneOffsetsWith(s.zone).map((z)=>({ value: z, label: zoneOptionLabel(z) }))} />
					</Field>
				</XQSideSection>
			</>
		);
	}

	renderBoard(){
		const s = this.state;
		const dice = s.view === 'touzichart';
		const chart = dice ? s.diceChart : s.chart;
		if(!chart){
			return (
				<BlankWheel>
					<Button type="primary" loading={s.busy} onClick={this.submit}>掷骰子</Button>
				</BlankWheel>
			);
		}
		return (
			<>
				<AstroChart value={chart}
					wheelArt={this.props.wheelArt}
					keyPlanets={dice && s.planet ? [s.planet] : []}
					chartDisplay={dice ? this.getChartDisplay() : this.props.chartDisplay}
					planetDisplay={dice ? this.getPlanetsDisplay() : this.props.planetDisplay}
					lotsDisplay={this.props.lotsDisplay}
					showAstroMeaning={this.props.showAstroMeaning}
					height="100%"
				/>
				<WheelTools dispatch={this.props.dispatch} />
			</>
		);
	}

	renderRight(){
		const s = this.state;
		return (
			<div className="xq-ger-pane">
				{s.failed ? <XQState status="error" layout="inline" title="这一掷没有取到盘，再掷一次" /> : null}
				{s.planet ? <DiceReading text={s.txt} at={s.castAt} planet={s.planet} sign={s.sign} house={s.house} /> : <DiceBlank />}
			</div>
		);
	}

	render(){
		return (
			<GermanyShell title="骰子设置" navLabel="骰子视图" views={VIEWS} view={this.state.view} onView={(view)=>this.setState({ view })}
				left={this.renderLeft()} right={this.renderRight()} className="is-wheel xq-dice">
				{this.renderBoard()}
			</GermanyShell>
		);
	}
}

export default DiceMain;
