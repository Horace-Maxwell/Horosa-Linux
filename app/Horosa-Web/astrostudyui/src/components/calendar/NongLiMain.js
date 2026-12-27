import { Component } from 'react';
import { jieqiDeltaText } from '../../utils/jieqiDelta';
import { leapPrefix } from '../../utils/lunarText';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { Divider, message } from 'antd';
import { announceSave } from '../../utils/saveNotice';
import { saveBlobSmart } from '../../utils/fileSave';
import { ICS_MIME } from '../../utils/icsExport';
import { XQButton as Button } from '../xq-ui';
import * as Constants from '../../utils/constants';
import request from '../../utils/request';
import DateTimeSelector from '../comp/DateTimeSelector';
import { convertLonToStr, convertLatToStr } from '../astro/AstroHelper';
import { dstAwareZoneAt } from '../../utils/timezone';
import DateTime from '../comp/DateTime';
import NongLi from './NongLi';
import NongLiDayCard from './NongLiDayCard';
import {Week} from '../../msg/types';
import { saveModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { yearMonthKey, monthDayLabel, datePartOf, dateKeyOfStr } from '../../utils/dateStrSafe';
import { moonQuartersOfDays } from '../../utils/moonPhaseDays';

// 日干支五行着色（与八字模块同色变量 --horosa-bazi-*）。农历网格 dayExtra 用。
const GAN_WX = { 甲: 'wood', 乙: 'wood', 丙: 'fire', 丁: 'fire', 戊: 'earth', 己: 'earth', 庚: 'metal', 辛: 'metal', 壬: 'water', 癸: 'water' };
const ZHI_WX = { 子: 'water', 丑: 'earth', 寅: 'wood', 卯: 'wood', 辰: 'earth', 巳: 'fire', 午: 'fire', 未: 'earth', 申: 'metal', 酉: 'metal', 戌: 'earth', 亥: 'water' };

// 格子里的月相记号(● ◐ ○ ◑ 由样式画)
const PHASE_CLASS = { 朔: 'is-new', 上弦: 'is-first', 望: 'is-full', 下弦: 'is-last' };

// AI 导出/挂载快照 builder（纯函数,jest 直测）。四同步:段头须与 aiExport preset('calendar') 逐字一致。
// 月历行只收与 days[0] 同月的项(days 可能带下月补位);字段均后端真值直引,不在前端重算。
export function buildNongliSnapshotText(state){
	const st = state || {};
	const days = Array.isArray(st.days) ? st.days : [];
	const lines = [];
	const monthOf = (d)=>{
		const birth = `${d && d.birth ? d.birth : ''}`;
		return yearMonthKey(birth);   // 民用日期串单源(公元前 / 五位年不切错位)
	};
	const dayOf = (d)=>{
		const birth = `${d && d.birth ? d.birth : ''}`;
		return monthDayLabel(birth);
	};

	const queryMonth = st.date && st.date.format ? st.date.format('YYYY-MM') : (days[0] ? monthOf(days[0]) : '');
	lines.push('[起盘信息]');
	if(queryMonth){ lines.push(`查询月份：${queryMonth}`); }
	if(st.date && st.date.zone !== undefined && st.date.zone !== null && `${st.date.zone}` !== ''){
		lines.push(`时区：${utcZoneText(st.date.zone)}`);   // zone 形如 +08:00(或小时数 8),此前拼成「东+08:00区」
	}
	if(st.lon){ lines.push(`历算经度：${st.lon}`); }

	const zone = st.date ? st.date.zone : null;
	let phases = {};
	if(days.length){
		const curMonth = monthOf(days[0]);
		const rows = days.filter((d)=>d && monthOf(d) === curMonth);
		phases = rows.length ? moonQuartersOfDays(datePartOf(rows[0].birth), datePartOf(rows[rows.length - 1].birth), zone) : {};
		if(rows.length){
			lines.push('');
			lines.push('[当月月历]');
			lines.push('| 公历 | 星期 | 农历 | 日干支 | 节气/朔望 |');
			lines.push('| --- | --- | --- | --- | --- |');
			rows.forEach((d)=>{
				let nl = `${d.day || ''}`;
				if(d.dayInt === 1){
					nl = `${leapPrefix(d)}${d.month || ''}${d.day || ''}`;
				}
				const notes = [];
				if(d.jieqi){ notes.push(`${d.jieqi} ${d.jieqiTime || ''}`.trim()); }
				if(d.moonTime){ notes.push(`朔 ${d.moonTime}`); }   // 历法服务只随日子给合朔(历代历书初一不在实朔当天时,落在初二 / 三十)
				const ph = phases[datePartOf(d.birth)];
				if(ph){ notes.push(`${ph.name} ${ph.time}`); }
				lines.push(`| ${dayOf(d)} | ${Week[`${d.dayOfWeek}`] || ''} | ${nl} | ${d.dayGanZi || ''} | ${notes.join('；')} |`);
			});
		}
	}

	const sel = st.dateSelected;
	if(sel && sel.birth){
		lines.push('');
		lines.push('[选中日详情]');
		lines.push(`公历：${sel.birth.split(' ')[0]} ${Week[`${sel.dayOfWeek}`] || ''}`);
		const selMonth = `${leapPrefix(sel)}${sel.month || ''}`;
		lines.push(`农历：${sel.year || ''}年${selMonth}${sel.day || ''}`);
		if(sel.yearNaying){ lines.push(`年纳音：${sel.yearNaying}`); }
		lines.push(`干支：${sel.yearJieqi || ''}年 ${sel.monthGanZi || ''}月 ${sel.dayGanZi || ''}日 ${sel.time || ''}时`);
		if(sel.jiedelta || sel.chef){ lines.push(`节候：${[jieqiDeltaText(sel), sel.chef].filter(Boolean).join('，')}`); }
		if(sel.jieqi){ lines.push(`节气：${sel.jieqi} ${sel.jieqiTime || ''}${sel.jieqiJdn ? `（jdn ${sel.jieqiJdn}）` : ''}`); }
		if(sel.moonTime){ lines.push(`朔：${sel.date || ''} ${sel.moonTime}${sel.moonJdn ? `（jdn ${sel.moonJdn}）` : ''}`); }
		const selDay = datePartOf(sel.birth);
		const selPhase = phases[selDay] || moonQuartersOfDays(selDay, selDay, zone)[selDay];   // 选中的可能是上月补位那几天
		if(selPhase){ lines.push(`${selPhase.name}：${selPhase.time}`); }
		if(sel.qimengYearGua){
			const gua = st.yearGua;
			// 卦名↔释文配对校验:clickDate 里 requestYearGua(异步) 与 saveAISnapshot
			// 同步背靠背,首版快照曾拼出「新卦名+旧卦释文」错配对;网络静默失败(requestYearGua 的
			// 空载荷守卫 return 不 setState)时第二版纠正不发生,错配恒留。释文只在与当前卦名配对
			// (guaName 随取数落档)时才拼;不配对=只出卦名,缺比错好。
			const descOk = gua && gua.desc && gua.guaName === sel.qimengYearGua;
			lines.push(`奇门年卦：${sel.qimengYearGua}${descOk ? `（${gua.desc}）` : ''}`);
		}
	}

	if(lines.length <= 1){
		return '';
	}
	lines.push('');
	lines.push('[方法说明]');
	lines.push('月干支：以当天正午12点是否已跨节气决定归属月。');
	lines.push('年柱口径：干支年以节气（立春）为界；农历年月日以朔望月与置闰为准，两者并列显示。');
	lines.push('节气/朔望时刻为该历算经度下的真时刻；jdn 为对应儒略日数。上弦、望、下弦按日月黄经差 90°、180°、270° 求得，准到分（公历 1583～9999 年）。');
	return lines.join('\n');
}

// 时区文本:'+08:00' → 'UTC+08:00';小时数 8 / '8' / -5.5 → 'UTC+08:00' / 'UTC-05:30'
export function utcZoneText(zone){
	if(zone === undefined || zone === null || `${zone}` === ''){ return 'UTC'; }
	const str = `${zone}`.trim();
	if(/^[+-]\d{2}:\d{2}$/.test(str)){ return `UTC${str}`; }
	const n = Number(str);
	if(!Number.isFinite(n)){ return `UTC${str}`; }
	const sign = n < 0 ? '-' : '+';
	const abs = Math.abs(n);
	const hh = `${Math.floor(abs)}`.padStart(2, '0');
	const mm = `${Math.round((abs - Math.floor(abs)) * 60)}`.padStart(2, '0');
	return `UTC${sign}${hh}:${mm}`;
}

class NongLiMain extends Component{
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
		this.state = {
			date: new DateTime(),
			gpsLon: this.props.fields.gpsLon.value,
			gpsLat: this.props.fields.gpsLat.value,
			lon: '120e00',
			lat: '0n00',
			days: [],
			prevDays: [],
			dateSelected: null,
			yearGua: null,
		};

		this.genParams = this.genParams.bind(this);
		this.requestNongli = this.requestNongli.bind(this);
		this.onTimeChanged = this.onTimeChanged.bind(this);
		this.changeGeo = this.changeGeo.bind(this);
		this.stepMonth = this.stepMonth.bind(this);
		this.dayExtra = this.dayExtra.bind(this);
		this.clickDate = this.clickDate.bind(this);
		this.requestYearGua = this.requestYearGua.bind(this);
		this.exportYear = this.exportYear.bind(this);
		this.saveAISnapshot = this.saveAISnapshot.bind(this);
		this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);
	}

	// AI 导出实时取数(同太乙机制):导出侧派发 refresh 事件,这里按当前 state 即时构建快照回填,
	// 保证「显示什么就导出什么」,不依赖懒存缓存是否已物化。
	handleSnapshotRefreshRequest(evt){
		const moduleName = evt && evt.detail ? evt.detail.module : '';
		if(moduleName !== 'calendar'){
			return;
		}
		const snapshotText = this.saveAISnapshot();
		if(snapshotText && evt && evt.detail && typeof evt.detail === 'object'){
			evt.detail.snapshotText = snapshotText;
		}
	}

	saveAISnapshot(){
		const snapshotText = `${buildNongliSnapshotText(this.state) || ''}`.trim();
		if(snapshotText){
			saveModuleAISnapshot('calendar', snapshotText);
		}
		return snapshotText;
	}

	genParams(){
		const params = {
			date: this.state.date.format('YYYY-MM-DD'),
			ad: this.state.date.ad || 1,
			zone: this.state.date.zone,
			lon: this.state.lon,
		}
		return params;
	}

	async requestNongli(){
		// 请求代次:只认最后一次发出的那个月(连点月份步进 / 快速改日期时,先发的晚回会把网格拉回上一个月、清掉选中日)
		const seq = (this._monthReqSeq = (this._monthReqSeq || 0) + 1);
		const params = this.genParams();

		const data = await request(`${Constants.ServerRoot}/calendar/month`, {
			body: JSON.stringify(params),
		});
		if(seq !== this._monthReqSeq || this._unmounted){ return; }
		if(!data){ return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败),此次不更新、重试即恢复
		const result = data[Constants.ResultKey];

		// 换了月就直接写出时间条所选那天的细目,不用再点一次;年卦没变就接着用,不重取
		const want = dateKeyOfStr(this.state.date.format('YYYY-MM-DD'));
		const pick = (result.days || []).find((d)=>d && d.birth && dateKeyOfStr(d.birth) === want) || null;
		const keepGua = !!(pick && this.state.yearGua && this.state.yearGua.guaName === pick.qimengYearGua);
		this._yearGuaReqSeq = (this._yearGuaReqSeq || 0) + 1;   // 换月前发出的年卦请求作废
		this.setState({
			days: result.days,
			prevDays: result.prevDays,
			dateSelected: pick,
			yearGua: keepGua ? this.state.yearGua : null,   // 不清会在没有年卦的月份仍画着上一年的卦
		}, ()=>{
			if(pick && !keepGua){ this.requestYearGua(); }
			this.saveAISnapshot();
		});
	}

	// 这一年的节气与朔望存成日历文件:逐月向历法服务取(页面上已有的那个月也重取,口径同一份)
	async exportYear(){
		const d = this.state.date;
		const year = (d.ad || 1) < 0 ? -d.year : d.year;
		if(!(year >= 1583 && year <= 9999)){ message.info('日历文件只能记公历 1583 年到 9999 年'); return; }
		const seq = (this._exportSeq = (this._exportSeq || 0) + 1);   // 连点两次只认最后一次
		const stale = ()=>this._unmounted || seq !== this._exportSeq;
		this.setState({ exporting: true });
		try{
			const base = this.genParams();
			const months = await Promise.all(Array.from({ length: 12 }, (_, i)=>request(`${Constants.ServerRoot}/calendar/month`, {
				body: JSON.stringify({ ...base, date: `${`${year}`.padStart(4, '0')}-${`${i + 1}`.padStart(2, '0')}-15` }), silent: true,
			})));
			if(stale()){ return; }
			const days = [];
			months.forEach((m)=>{ const r = m && m[Constants.ResultKey]; if(r && r.days){ days.push(...r.days); } });
			if(months.some((m)=>!m || !m[Constants.ResultKey])){ message.error('没能取全这一年的历法，请稍后再试'); return; }
			const { skyIcsOfYear } = await import('../../utils/almanacCalendar');
			if(stale()){ return; }
			const out = skyIcsOfYear(days, year, `${year} 年节气与朔望`);
			await announceSave(saveBlobSmart(`${year}年节气与朔望.ics`, new Blob([out.text], { type: ICS_MIME })), `已存下 ${year} 年的节气与朔望`);
		}catch(e){
			message.error('没能存成日历文件，请再试一次');
		}finally{
			if(!stale()){ this.setState({ exporting: false }); }
		}
	}

	async requestYearGua(){
		// 请求代次:快速连选两天时只认最后一次(先发的晚回会把释文落成上一天的年卦)
		const seq = (this._yearGuaReqSeq = (this._yearGuaReqSeq || 0) + 1);
		if(this.state.dateSelected === undefined || this.state.dateSelected === null){
			return null;
		}
		let date = this.state.dateSelected;
		let gua = date.qimengYearGua;
		if(gua === undefined || gua === null){
			// 新选日无年卦时清旧值:不清则页面(render 只看 state.yearGua)仍画
			// 上一个日期的卦释,与所选日错配。快照侧有 qimengYearGua 守卫反而不受影响。
			if(this.state.yearGua){
				this.setState({ yearGua: null }, this.saveAISnapshot);
			}
			return;
		}

		let params = {
			name: [gua],
		}
		const data = await request(`${Constants.ServerRoot}/gua/desc`, {
			body: JSON.stringify(params),
		});
		if(seq !== this._yearGuaReqSeq || this._unmounted){ return; }
		if(!data){ return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败),此次不更新、重试即恢复
		const result = data[Constants.ResultKey];

		const st = {
			// guaName 随释文落档:快照侧只在卦名配对时拼 desc(防「新卦名+旧释文」错配对)。
			yearGua: result[gua] ? { ...result[gua], guaName: gua } : null,
		};

		this.setState(st, this.saveAISnapshot);
	}

	onTimeChanged(dt){
		this.setState({
			date: dt.value,
		}, ()=>{
			this.requestNongli();
		});
	}

	changeGeo(rec){
		// 选新地点时按新坐标自动校正时区(未在 atlas 内手改时区时),genParams 读 this.state.date.zone。
		// setZone 仅改时区标签、保留钟面时刻(见 DateTime.setZone),不移位时间。
		const patch = {
			lat: convertLatToStr(rec.lat),
			lon: convertLonToStr(rec.lng),
			gpsLat: rec.gpsLat,
			gpsLon: rec.gpsLng,
		};
		const cur = this.state.date;
		if(cur && cur.clone){
			const d = cur.clone();
			try{
				if(rec.zone){
					d.setZone(rec.zone);
					patch.date = d;
				}else{
					const ds = d.format ? d.format('YYYY-MM-DD') : null;
					const z = dstAwareZoneAt(rec.gpsLat, rec.gpsLng, ds);
					if(z && z.offset){ d.setZone(z.offset); patch.date = d; }
				}
			}catch(e){ /* 推断失败保留原时区 */ }
		}
		this.setState(patch, ()=>{
			this.requestNongli();
		});
	}

	// 月历上这些日子(含上月补位)的上弦 / 望 / 下弦,键 = 日期串;时刻按页面的时区写,与节气一致
	monthPhases(){
		const { days, prevDays, date } = this.state;
		const first = (prevDays && prevDays[prevDays.length - 1]) || days[0], last = days[days.length - 1];
		if(!first || !first.birth || !last || !last.birth){ return {}; }
		const from = datePartOf(first.birth), to = datePartOf(last.birth);
		const key = `${from}|${to}|${date.zone}`;
		if(!this._phases || this._phases.key !== key){ this._phases = { key, map: moonQuartersOfDays(from, to, date.zone) }; }
		return this._phases.map;
	}

	// 翻月:几号不变(月末按目标月的天数收);n = 0 回到今天
	stepMonth(n){
		const cur = this.state.date;
		const value = n ? cur.clone() : new DateTime();
		if(n){ value.addCalendar(n, 'm'); }else if(cur.zone){ value.setZone(cur.zone); }
		this.onTimeChanged({ value });
	}

	clickDate(date){
		let lastdt = this.state.dateSelected;
		let lastGua = lastdt ? lastdt.qimengYearGua : null;
		let same = lastGua === date.qimengYearGua;

		this.setState({
			dateSelected: date,
		}, ()=>{
			if(!same){
				this.requestYearGua();
			}
			this.saveAISnapshot();
		});
	}

	// 农历网格格内附加：当日干支（五行着色）+ 有节气者附节气精确时刻（时分秒）。
	// 纯用后端 days 已带字段（dayGanZi/jieqi/jieqiTime），零逐格重算 → 不拖慢农历渲染。
	dayExtra(date){
		const gz = `${date.dayGanZi || ''}`;
		const gan = gz[0];
		const zhi = gz[1];
		const moon = date.moonTime ? { name: '朔', time: `${date.moonTime}`.slice(0, 5) } : this.monthPhases()[datePartOf(date.birth)];
		if(!gz && !moon && !(date.jieqi && date.jieqiTime)){ return null; }
		// jieqiTime 后端为完整时刻串（"YYYY-MM-DD HH:mm:ss"）；格内日期已在，仅取时分秒。
		const jqTime = date.jieqiTime ? (`${date.jieqiTime}`.split(' ')[1] || `${date.jieqiTime}`) : '';
		return (
			<span className='horosa-nongli-cellrich'>
				{gz ? (
					<span className='horosa-nl-cell-gz'>
						<span className={`horosa-wx-${GAN_WX[gan] || 'earth'}`}>{gan}</span>
						<span className={`horosa-wx-${ZHI_WX[zhi] || 'earth'}`}>{zhi}</span>
					</span>
				) : null}
				{date.jieqi && jqTime ? (
					<span className='horosa-nl-cell-jieqi'>{jqTime}</span>
				) : null}
				{moon ? (
					<span className='horosa-nl-cell-moon'>
						<i className={PHASE_CLASS[moon.name]} aria-hidden='true' />
						<span>{moon.name}</span> <span>{moon.time}</span>
					</span>
				) : null}
			</span>
		);
	}

	componentDidMount(){
		this._unmounted = false;
		if(typeof window !== 'undefined'){
			window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
		this.requestNongli();
	}

	componentWillUnmount(){
		this._unmounted = true;
		if(typeof window !== 'undefined'){
			window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}


	render(){
		let height = this.props.height ? this.props.height : 760;
		if(height === '100%'){
			height = '100%'   // 充满整块board面板(原 calc(100%-30px) 令农历网格矮30px→底部黑条)
		}else{
			height = height - 30;
		}

		const sel = this.state.dateSelected;

		return (
			<div className='horosa-calendar-workbench'>
				<section className='horosa-calendar-board-panel horosa-nongli-board'>
					<NongLi
						height={height}
						date={this.state.date}
						days={this.state.days}
						prevDays={this.state.prevDays}
						focusDate={sel ? datePartOf(sel.birth) : null}
						onDateClick={this.clickDate}
						onStep={this.stepMonth}
						dayExtra={this.dayExtra}
					/>
				</section>
				<aside className='horosa-calendar-detail-panel'>
					<div className='horosa-calendar-control-strip'>
						<DateTimeSelector
							value={this.state.date}
							defaultTimeType='M'
							showTime={false}
							showAdjust={true}
							onlyMonthAdjust={true}
							onChange={this.onTimeChanged}
						/>
						<Button className="horosa-calendar-export" size="small" loading={!!this.state.exporting} onClick={this.exportYear} title="存成日历文件，双击就能加进系统日历或手机日历">把这一年的节气朔望存进日历</Button>
					</div>
					<Divider />
					<div className='horosa-calendar-selected'>
						<NongLiDayCard date={sel} phase={sel ? this.monthPhases()[datePartOf(sel.birth)] : null} yearGua={this.state.yearGua} />
					</div>
				</aside>
			</div>
		);
	}
}

export default NongLiMain;
