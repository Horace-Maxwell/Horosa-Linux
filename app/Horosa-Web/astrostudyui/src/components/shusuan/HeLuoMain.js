import { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { deriveNongliUniversalSync, subscribeRemoteNongli } from '../../utils/divinationTimeDraft';
import { createSignatureMemo } from '../../utils/memoBySignature';
import { fieldVal, devFreeze } from './shusuanShared';   // 数算族共用小工具(单源)
import { sharedNativeModelEnabled } from '../../utils/perfFlags';

import { Solar } from 'lunar-javascript';
import { buildLocalBaziResult } from '../../utils/baziLunarLocal';
import calc, { daYun, judge, chartExtras, heluoSolarTermOfDate, buildSnapshotText, NAME_TO_TRI, guaLines } from '../../utils/heluoLocal';
import { Gua64 } from '../gua/GuaConst';   // 复用 六爻/统摄法 的纳甲六亲世应
import { saveModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { parseYearFromDateStr } from '../../utils/dateStrSafe';
import { ganzhiYearBase } from '../../utils/ganzhiYearBase';
import { chartDayBoundary } from '../../utils/dayBoundaryResolve';
import { Stage } from './StageParts';
import { HeLuoCenter, HeLuoDetail } from './HeLuoViews';

// 纳甲天干（内卦/外卦）：仅乾坤内外异，余卦内外同
const NAJIA_GAN = { 乾: ['甲', '壬'], 坤: ['乙', '癸'], 震: ['庚', '庚'], 巽: ['辛', '辛'], 坎: ['戊', '戊'], 離: ['己', '己'], 艮: ['丙', '丙'], 兌: ['丁', '丁'] };
const LIUQIN_SHORT = { 父母: '父', 兄弟: '兄', 官鬼: '官', 妻财: '财', 妻財: '财', 子孙: '子', 子孫: '子' };

// 快照 [起卦详情] 段所需模型片段(与中栏「起卦详情」卡同一 getModel 产物;无头侧由 aiAnalysisContext 同形构造)。
function heluoSnapshotDetail(m) {
	if (!m) return null;
	return { fourPillars: m.fourPillars, monthZhi: m.monthZhi, st: m.st, nayin: m.nayin, birthYear: m.birthYear, extras: m.extras };
}



// slot: 'center'(主信息·滑动) | 'aux'(辅助信息·卡片)。四柱来自 baziLunarLocal（星阙自己的八字，不走后端）。

// WP-F 极速化:模块级共享模型 memo —— 宿主把本组件渲染【两次】(center 与 aux 两实例),
// 各自的实例 memo 互不相通 → 同一次时间变更本地引擎白算两遍。此层跨实例共享:
// center 先算、aux 同签名直接命中(4 槽足够:两实例只差 slot,签名同源)。
// 共享引用只读契约:各消费方 render 不就地改写 model(dev 下深冻结保险丝);关开关=各算各的旧行为。
const sharedModelMemo = createSignatureMemo(4);

class HeLuoMain extends Component {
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

	// AI 导出/挂载实时取数:导出侧派发 refresh 事件,这里用当前显示盘即时构建快照并回填,
	// 保证「显示什么就导出什么」——不依赖 saveSnap 的 lastSnapKey 去重缓存是否已物化
	// (rehydrate/未重排时缓存可能为空,此前缺此监听 → 显示有盘却报「当前页面没有可导出文本」)。
	// 仅 center 实例(主信息)出快照,与 saveSnap 的 slot==='aux' 早返语义一致,避免 aux 实例覆盖。
	handleSnapshotRefreshRequest(evt){
		const moduleName = evt && evt.detail ? evt.detail.module : '';
		if(moduleName !== 'heluo'){
			return;
		}
		if(this.props.slot === 'aux'){
			return;
		}
		let text = '';
		try{
			const m = this.getModel();
			text = m ? `${buildSnapshotText(m.chart, m.jg, m.dy, { season: m.extras && m.extras.season, opts: m.opts, detail: heluoSnapshotDetail(m) }) || ''}`.trim() : '';
		}catch(e){
			text = '';
		}
		if(text){
			saveModuleAISnapshot('heluo', text, { source: 'react', savedAt: Date.now() });
			if(evt && evt.detail && typeof evt.detail === 'object'){
				evt.detail.snapshotText = text;
			}
		}
	}

	// 真实节气：化工(象限+土用) + 三候(节气内 5 日一候)。单源 heluoSolarTermOfDate(与 AI 挂载同一份);
	// 按出生地时区换算后再比节气(东八区不变)。
	solarTerm(dateStr, zone) {
		return heluoSolarTermOfDate(dateStr, zone, this.props.quHuaGong || 'tuWangKunGen');
	}

	// 某公历年某节气的交时 label（'MM-DD HH:mm'）；display-only、零回归，复用 lunar-javascript。
	jieQiLabel(year, name) {
		if (!year || !name) return '';
		try {
			if (!this._jqCache) this._jqCache = {};
			let tbl = this._jqCache[year];
			if (!tbl) { tbl = Solar.fromYmd(year, 6, 1).getLunar().getJieQiTable(); this._jqCache[year] = tbl; }
			const t = tbl[name];
			if (!t) return '';
			const s = t.toYmdHms();
			return s ? s.slice(5, 16) : '';
		} catch (e) { return ''; }
	}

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
			// 性别以左栏下拉(props.gender '1'/'0')为准，接线到本地引擎；缺省回退 fields。
			gender: this.props.gender !== undefined ? Number(this.props.gender) : fieldVal(f, 'gender', 1),
			timeAlg: fieldVal(f, 'timeAlg', 1),
			// 日界 / 晚子时改读盘面 fields(载盘还原 / 八字左栏改过的值),缺席才回退全局:此前恒读全局 →
			//   左栏或存盘日界 ≠ 全局时,23 点档出生者本页四柱与八字页、AI 挂载分叉。缺省(fields 由全局播种)逐字不变。
			...chartDayBoundary(f),
		};
		// 实例 memo:输入签名(四柱参数+日界/晚子+取化工法)不变即返缓存,避免 render/componentDidUpdate→saveSnap/
		// 快照 handler 多处反复跑「八字+calc+daYun+solarTerm+judge+extras」全量重算(卡顿根因)。算法不变。
		const sig = JSON.stringify({ ...params, quHuaGong: this.props.quHuaGong || '', opts: this.props.opts || {} });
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
		const fourPillars = { year: gz(fc.year), month: gz(fc.month), day: gz(fc.day), hour: gz(fc.time) };
		if (!fourPillars.year || !fourPillars.month || !fourPillars.day || !fourPillars.hour) return cache(null);
		const monthZhi = fourPillars.month.charAt(1);
		const hourZhi = fourPillars.hour.charAt(1);
		// 🔴 河洛是干支/易数体系:流年/纪年/五寄中宫的「年」一律是**干支年**,不是出生公历年。
		// 立春前出生者两者差一年(公历已跨、干支未跨),直接用公历年会让流年整体错一位
		// (2026-01-31→年柱乙巳,旧算给丙午)。以已算好的年柱反推,天然覆盖立春交节时刻前后。
		const birthYear = ganzhiYearBase(parseYearFromDateStr(dateStr) || 0, fourPillars.year);
		const gender = bazi.gender === 'Female' ? '女' : '男';
		let chart;
		try { chart = calc({ fourPillars, gender, hourZhi, birthYear, monthZhi, opts: this.props.opts || {} }); } catch (e) { return cache(null); }
		if (!chart.xian.name || !chart.hou.name) return cache(null);
		const dy = daYun(chart.xian, chart.hou, birthYear);
		const st = this.solarTerm(dateStr, params.zone);
		const jg = judge(chart, fourPillars, monthZhi, st);
		const nayinStr = (fc.year && (fc.year.naying || fc.year.nayin)) || '';
		const nayin = '金木水火土'.includes(nayinStr.slice(-1)) ? nayinStr.slice(-1) : '';
		const extras = chartExtras(chart, fourPillars, monthZhi, jg, { sanhou: st ? st.houLabel : '', nayin });
		return cache({ fourPillars, monthZhi, hourZhi, birthYear, gender, chart, dy, jg, st, nayin: nayinStr, extras, opts: this.props.opts || {} });
	}

	saveSnap() {
		if (this.props.slot === 'aux') return;
		const m = this.getModel();
		if (!m) return;
		// 去重键须含全部快照决定项:除先后天卦名/元堂外,还有取化工法(化工行)+opts(流年次步动爻/纪年基准/取数寄宫等)。
		// 只键卦身份会漏「卦不变但流年/纪年/化工变」→ AI 挂载默认路径读到陈旧模块快照(实证 bug)。
		// 再带上模型的输入签名:两个生日可以起出同一卦同一元堂,四柱、岁数与流年却不同。
		const key = `${this._modelKey || ''}|${m.chart.xian.name}|${m.chart.xian.yuan}|${m.chart.hou.name}|${m.chart.hou.yuan}|${m.chart.tian}|${m.chart.di}|q:${this.props.quHuaGong || ''}|o:${JSON.stringify(m.opts || {})}`;
		if (key === this.lastSnapKey) return;
		this.lastSnapKey = key;
		const text = buildSnapshotText(m.chart, m.jg, m.dy, { season: m.extras && m.extras.season, opts: m.opts, detail: heluoSnapshotDetail(m) });
		if (text) saveModuleAISnapshot('heluo', text, { source: 'react', savedAt: Date.now() });
	}

	// 纳甲六亲世应（复用 Gua64，按六爻 value 匹配）+ 天干补全成完整干支
	najia(name) {
		const t = NAME_TO_TRI[name];
		if (!t) return [];
		const lines = guaLines(t.up, t.low);
		const g64 = Gua64.find((g) => Array.isArray(g.value) && g.value.length === 6 && g.value.every((b, i) => b === lines[i]));
		const out = [];
		for (let p = 1; p <= 6; p += 1) {
			const tri = p <= 3 ? t.low : t.up;
			const gan = (NAJIA_GAN[tri] || ['', ''])[p <= 3 ? 0 : 1];
			let zhi = '';
			let liuqin = '';
			let shiYing = '';
			if (g64 && g64.yaoname && g64.yaoname[p - 1]) {
				const yn = g64.yaoname[p - 1];
				zhi = yn[0];
				let rest = yn.slice(2);
				const tail = rest.slice(-1);
				if (tail === '世' || tail === '应' || tail === '應') { shiYing = tail === '應' ? '应' : tail; rest = rest.slice(0, -1); }
				liuqin = LIUQIN_SHORT[rest] || rest;
			}
			out.push({ yao: p, ganzhi: gan + zhi, liuqin, shiYing });
		}
		return out;
	}

	render() {
		const m = this.getModel();
		if (!m) {
			if (this.props.slot === 'aux') return null;
			return <Stage title="河洛理数"><p className="shus-quiet">还没填出生时间</p></Stage>;
		}
		if (this.props.slot === 'aux') { return <HeLuoDetail m={m} />; }
		return <HeLuoCenter m={m} najia={(name) => this.najia(name)} jieQi={(year, name) => this.jieQiLabel(year, name)} />;
	}
}

export default HeLuoMain;
