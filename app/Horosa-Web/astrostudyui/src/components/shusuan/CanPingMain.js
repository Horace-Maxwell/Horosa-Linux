import { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { parseYearFromDateStr } from '../../utils/dateStrSafe';
import { ganzhiYearBase } from '../../utils/ganzhiYearBase';
import { deriveNongliUniversalSync, subscribeRemoteNongli } from '../../utils/divinationTimeDraft';
import { createSignatureMemo } from '../../utils/memoBySignature';
import { fieldVal, devFreeze } from './shusuanShared';   // 数算族共用小工具(单源)
import { sharedNativeModelEnabled } from '../../utils/perfFlags';
import { buildLocalBaziResult } from '../../utils/baziLunarLocal';
import { lunarByDayBoundary } from '../../utils/dayBoundary';
import { calculate as canpingCalculate, liunianSeries, buildSnapshotText } from '../../utils/canpingLocal';
import { saveModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { chartDayBoundary } from '../../utils/dayBoundaryResolve';
import { Stage } from './StageParts';
import { CanPingCenter, CanPingDetail } from './CanPingViews';

// 受控：method 由上层(数算宿主)左栏「取法」提供；slot: 'center'(主信息·滑动) | 'aux'(辅助信息·卡片)。
// 四柱来自 baziLunarLocal（星阙自己的八字，不走后端）。

// WP-F 极速化:模块级共享模型 memo —— 宿主把本组件渲染【两次】(center 与 aux 两实例),
// 各自的实例 memo 互不相通 → 同一次时间变更本地引擎白算两遍。此层跨实例共享:
// center 先算、aux 同签名直接命中(4 槽足够:两实例只差 slot,签名同源)。
// 共享引用只读契约:各消费方 render 不就地改写 model(dev 下深冻结保险丝);关开关=各算各的旧行为。
const sharedModelMemo = createSignatureMemo(4);

class CanPingMain extends Component {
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
		this.state = { method: props.method || 'ming' };
		this.lastSnapKey = '';
		this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);
	}

	componentDidMount() {
		this.saveSnap();
		// v2.2.1: 监听全局日界 / 晚子时·时柱起干切换 → 强制重渲(getModel 内部经 chartDayBoundary:本盘没值时实时读全局)。
		if(typeof window !== 'undefined'){
			this._dayBoundaryListener = () => { if(!this._unmounted) this.forceUpdate(); };
			this._lateZiHourListener = () => { if(!this._unmounted) this.forceUpdate(); };
			window.addEventListener('horosa:day-boundary-changed', this._dayBoundaryListener);
			window.addEventListener('horosa:late-zi-hour-mode-changed', this._lateZiHourListener);
			window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}		// 全年份域:域外远程农历回包后清实例 memo 重渲(域内桥不触发,零影响)
		this._unsubRemoteNongli = subscribeRemoteNongli(() => {
			if (this._unmounted) return;
			this._modelKey = null;
			delete this._modelCache;
			this.forceUpdate();
		});
	}
	componentDidUpdate() { this.saveSnap(); }
	componentWillUnmount() {
		this._unmounted = true;
		if(typeof window !== 'undefined'){
			if(this._dayBoundaryListener){
				window.removeEventListener('horosa:day-boundary-changed', this._dayBoundaryListener);
			}
			if(this._lateZiHourListener){
				window.removeEventListener('horosa:late-zi-hour-mode-changed', this._lateZiHourListener);
			}
			window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}		if (this._unsubRemoteNongli) { try { this._unsubRemoteNongli(); } catch (e) { /* noop */ } }
	}

	// AI 导出/挂载实时取数:导出侧派发 refresh 事件,这里用当前显示的盘即时构建快照并回填,
	// 保证「显示什么就导出什么」——不依赖懒存缓存是否已物化(reload/rehydrate 未重排时缓存可能为空,
	// 此前缺此监听 → 显示有盘却报「当前页面没有可导出文本」)。与 saveSnap 同源同构(getModel→buildSnapshotText)。
	handleSnapshotRefreshRequest(evt){
		const moduleName = evt && evt.detail ? evt.detail.module : '';
		if(moduleName !== 'canping'){
			return;
		}
		// 与 saveSnap 同语义:双盘对比时只 center 实例回填,避免 aux 覆盖 center 的导出快照。
		if(this.props.slot === 'aux'){
			return;
		}
		let text = '';
		try{
			const m = this.getModel();
			if(m){
				text = `${buildSnapshotText(m.r, { liunianRows: (m.series && m.series.rows) || null }) || ''}`.trim();
			}
		}catch(e){
			text = '';
		}
		if(text){
			saveModuleAISnapshot('canping', text, { source: 'react', savedAt: Date.now() });
			if(evt && evt.detail && typeof evt.detail === 'object'){
				evt.detail.snapshotText = text;
			}
		}
	}

	curMethod() { return this.props.method !== undefined ? this.props.method : this.state.method; }

	getModel() {
		const f = this.props.fields || {};
		const dateMoment = f.date && f.date.value ? f.date.value : null;
		const timeMoment = f.time && f.time.value ? f.time.value : null;
		if (!dateMoment || !timeMoment) return null;
		const dateStr = dateMoment.format('YYYY-MM-DD');
		const params = {
			date: dateStr,
			time: timeMoment.format('HH:mm:ss'),
			lon: fieldVal(f, 'lon', ''),
			// 时区:此前不传 → baziLunarLocal 按 +08:00 校正真太阳时,非东八区命例四柱错、与 AI 挂载分叉。
			zone: fieldVal(f, 'zone', '') || (f && f.date && f.date.value && f.date.value.zone) || '',
			// 性别以左栏下拉(props.gender '1'/'0')为准,接线到本地引擎;缺省回退 fields。
			// 🔴 此前只读 fields → 左栏改性别本命条文不换层(男命/女命)=死开关(用户实测)。
			gender: this.props.gender !== undefined ? Number(this.props.gender) : fieldVal(f, 'gender', 1),
			timeAlg: fieldVal(f, 'timeAlg', 1),
			// 日界 / 晚子时改读盘面 fields(载盘还原 / 八字左栏改过的值),缺席才回退全局:此前恒读全局 →
			//   左栏或存盘日界 ≠ 全局时,23 点档出生者本页四柱与八字页、AI 挂载分叉。缺省(fields 由全局播种)逐字不变。
			...chartDayBoundary(f),
		};
		const method = this.curMethod();
		// 实例 memo:输入签名(四柱参数+取法+日界/晚子)不变即返缓存,避免 render/componentDidUpdate→saveSnap/
		// 快照 handler 多处反复跑「八字+canpingCalculate+120 年 liunianSeries」全量重算(卡顿根因)。算法不变。
		const sig = JSON.stringify({ ...params, method, opts: this.props.opts || {} });
		if (this._modelKey === sig && Object.prototype.hasOwnProperty.call(this, '_modelCache')) {
			return this._modelCache;
		}
		// WP-F:实例 memo miss → 先查模块级共享(另一实例可能已算过同签名)
		if (sharedNativeModelEnabled()) {
			const sharedHit = sharedModelMemo.get(sig);
			if (sharedHit !== undefined) {
				this._modelKey = sig; this._modelCache = sharedHit;
				return sharedHit;
			}
		}
		const cache = (v) => {
			this._modelKey = sig; this._modelCache = v;
			// WP-F:存入模块级共享(另一实例同签名直接命中);dev 深冻结当只读保险丝。
			if (sharedNativeModelEnabled()) { sharedModelMemo.set(sig, devFreeze(v)); }
			return v;
		};
		let bazi;
		try { bazi = buildLocalBaziResult(params).bazi; } catch (e) { bazi = null; }
		if (!bazi) {
			// 全年份域:lunar-js 域(AD1~9999)外走远程农历桥(域内行为零变;远程回包经
			// subscribeRemoteNongli 触发重渲后补全),四柱/农历自桥产同形对象取。
			const nl = deriveNongliUniversalSync(this.props.fields);
			if (nl) { bazi = { nongli: nl, fourColumns: nl.bazi, gender: params.gender }; }
			else {
				// 远程在途:绝不把 null 落实例/模块级 memo(否则回包后共享缓存仍回放 null)
				return null;
			}
		}
		if (!bazi) { return cache(null); }
		const fc = (bazi && bazi.fourColumns) || {};
		const gz = (p) => (p && (p.ganzi || p.ganZhi)) || '';
		const yearGz = gz(fc.year);
		const monthBranch = gz(fc.month).charAt(1);
		const dayBranch = gz(fc.day).charAt(1);
		const hourBranch = gz(fc.time).charAt(1);
		if (!yearGz || !monthBranch || !dayBranch || !hourBranch) return cache(null);
		// 性别单一来源=params.gender(左栏优先);bazi.gender 只是它的回声,远程农历桥分支下
		// 甚至直接透传 params.gender,故一律以 params 为准。
		const gender = Number(params.gender) === 0 ? '女' : '男';
		// 🔴 干支年基准(非出生公历年):立春前出生者差一年,直接用公历年流年整体错一位。
		const birthYear = ganzhiYearBase(parseYearFromDateStr(dateStr) || 0, yearGz);
		// 起运岁按生日推算需农历月/日（《参评诀》单月三十逆数、双月初一顺数）
		const nl = bazi.lunar || bazi.nongli || {};
		// 农历月 / 日按日界口径(23 点档「子初换日」随日柱进位次日,与八字日柱、紫微同源;其余逐字不变)
		const lb = lunarByDayBoundary(nl);
		const lunarMonth = lb.monthNum || 0;
		const lunarDay = lb.dayNum || 0;
		const dayunRule = (this.props.opts && this.props.opts.dayunRule) || 'mingGongQiyun';
		// 八字大运法真源注入:bazi.direction=lunar-js 节气起运(与八字模块同一函数
		// 同一结果),干支/起讫虚岁/公历年份逐字节同源——用户实测「起运岁数与年份对不上」的根治。
		// 远程农历桥分支(域外年)无 direction → 不注入,引擎回退旧排序法(零崩)。
		let baziYun = null;
		if (dayunRule === 'baziStyle') {
			try {
				const dir = bazi && bazi.direction;
				if (Array.isArray(dir) && dir.length) {
					baziYun = dir.map((d) => {
						const gzd = (d.mainDirect && (d.mainDirect.ganzi || d.mainDirect.ganZhi)) || '';
						return { branch: gzd.charAt(1) || '', ganzi: gzd, ageStart: d.age, ageEnd: d.age + 9, startYear: d.startYear, endYear: d.endYear };
					}).filter((d) => d.branch);
					if (!baziYun.length) { baziYun = null; }
				}
			} catch (e) { baziYun = null; }
		}
		const base = { yearGz, monthBranch, dayBranch, hourBranch, gender, method, qiyunAge: 1, lunarMonth, lunarDay, dayunRule, baziYun };
		const r = canpingCalculate(base);
		if (!r) return cache(null);
		let series = null;
		try { series = liunianSeries({ ...base, birthYear, startAge: 1, endAge: 120 }); } catch (e) { series = null; }
		return cache({ r, series, birthYear });
	}

	saveSnap() {
		if (this.props.slot === 'aux') return;
		const m = this.getModel();
		if (!m) return;
		const r = m.r;
		// 🔴 去重键必须含**一切影响输出的维度**:漏 gender 会让改性别后条文真变而快照不刷新
		// (AI 导出/挂载读陈旧盘);漏 opts 同理(大运法换档)。河洛同坑已修,此处对齐。
		// 键改用 this._modelKey(=全部输入签名:日期/时/经度/时区/性别/时间算法/日界/取法/opts;与正传同法):
		//   旧键 `${yearGz}|${method}|g|o` 不含月/日/时支与出生年 → 改时辰或月份(年柱不变)本命数与流年表真变而快照不重写。
		const key = this._modelKey || `${r.fourPillars.yearGz}|${r.method}|g:${r.gender}|o:${JSON.stringify(this.props.opts || {})}`;
		if (key === this.lastSnapKey) return;
		this.lastSnapKey = key;
		const text = buildSnapshotText(r, { liunianRows: (m.series && m.series.rows) || null });
		if (text) saveModuleAISnapshot('canping', text, { source: 'react', savedAt: Date.now() });
	}

	render() {
		const m = this.getModel();
		if (!m) {
			if (this.props.slot === 'aux') return null;
			return <Stage title="邵子参评数"><p className="shus-quiet">还没填出生时间</p></Stage>;
		}
		return this.props.slot === 'aux' ? <CanPingDetail m={m} /> : <CanPingCenter m={m} />;
	}
}

export default CanPingMain;
