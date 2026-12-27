// 神数正传 —— 数算子tab。纯前端（零后端 / 零随机）。
// 受控：school 及各流派选项由上层（数算宿主）左栏提供；slot: 'center'(主信息) | 'aux'(辅助信息)。
// 四柱来自 baziLunarLocal（星阙自己的八字，不走后端），与 canping/heluo 同源。
//
// 条文正文库体积大（铁板 465KB / 邵子 437KB），故动态载入独立 chunk：
// 条文号同步即得并先行显示，正文到达后再填 —— 首屏不等条文库。
import React, { Component } from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { createSignatureMemo } from '../../utils/memoBySignature';
import { fieldVal, devFreeze } from './shusuanShared';   // 数算族共用小工具(单源)
import { sharedNativeModelEnabled } from '../../utils/perfFlags';
import { buildLocalBaziResult } from '../../utils/baziLunarLocal';
import { deriveDadingYearPillars, dadingYears } from '../../utils/zhengchuanDadingLocal';
import { deriveNongliUniversalSync, subscribeRemoteNongli } from '../../utils/divinationTimeDraft';
import { lunarByDayBoundary } from '../../utils/dayBoundary';
import { calcTieban, loadTiebanVerses } from '../../utils/zhengchuanTiebanLocal';
import { calcShaozi, loadShaoziVerses } from '../../utils/zhengchuanShaoziLocal';
import { dadingDeathYear, dadingDeathMonth } from '../../utils/zhengchuanDadingLocal';
import { calcLiuqin } from '../../utils/zhengchuanLiuqinLocal';
import { calcXinyi } from '../../utils/zhengchuanXinyiLocal';
import { buildZhengChuanSnapshotText } from '../../utils/zhengchuanSnapshot';
import { saveModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { SCHOOL_LABEL } from './zhengchuanSchools';
import { chartDayBoundary } from '../../utils/dayBoundaryResolve';
import { ganzhiYearBase } from '../../utils/ganzhiYearBase';
import { parseYearFromDateStr } from '../../utils/dateStrSafe';
import { enT2s as plain } from '../../utils/scriptConvert/enT2s';
import { Facts, Sec, Stage, Verse } from './StageParts';
import { gapRows, lunarMonth, numText, soundText, surnames, yaoRow, SHAOZI_TOPICS, Steps, tiebanItems, ZhengChuanCenter } from './ZhengChuanViews';

// deriveDadingYearPillars 迁 utils/zhengchuanDadingLocal(纯函数,页面与 AI 无头同源);此处保留同名再导出。
export { deriveDadingYearPillars } from '../../utils/zhengchuanDadingLocal';


// WP-F 极速化:模块级共享模型 memo —— 宿主把本组件渲染【两次】(center 与 aux 两实例),
// 各自的实例 memo 互不相通 → 同一次时间变更本地引擎白算两遍。此层跨实例共享:
// center 先算、aux 同签名直接命中(4 槽足够:两实例只差 slot,签名同源)。
// 共享引用只读契约:各消费方 render 不就地改写 model(dev 下深冻结保险丝);关开关=各算各的旧行为。
const sharedModelMemo = createSignatureMemo(4);

class ZhengChuanMain extends Component {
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
		this.state = { verses: null, versesFor: null };   // versesFor: 当前 verses 属于哪一派
		this.lastSnapKey = '';
		this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);
	}

	componentDidMount() {
		this.loadVerses();
		this.saveSnap();
		this.reportOwnHourZhi();
		if (typeof window !== 'undefined') {
			this._dayBoundaryListener = () => { if (!this._unmounted) this.forceUpdate(); };
			window.addEventListener('horosa:day-boundary-changed', this._dayBoundaryListener);
			window.addEventListener('horosa:late-zi-hour-mode-changed', this._dayBoundaryListener);
			window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
		// 全年份域:域外远程农历回包后清 memo 重渲(域内桥不触发,零影响)
		this._unsubRemoteNongli = subscribeRemoteNongli(() => {
			if (this._unmounted) return;
			this._modelKey = null; delete this._modelCache; this.forceUpdate();
		});
	}

	componentDidUpdate(prev) {
		if (prev.opts !== this.props.opts) this.loadVerses();
		this.saveSnap();
		this.reportOwnHourZhi();
	}

	// 本人时支回报宿主(提交之后、只在变化时):宿主的「演算时天象」下拉在演算时辰留空时据此只列那一套档,
	// 显示的就是引擎实际所用的天象(此前两套都列,夜生人选「晴」下拉显示晴、引擎按「明」算)
	reportOwnHourZhi() {
		if (typeof this.props.onOwnHourZhi !== 'function') return;
		let m = null;
		try { m = this.getModel(); } catch (e) { m = null; }
		const p = m && m._pillars;
		const z = p && p[3] && p[3].length >= 2 ? p[3][1] : '';
		if (z && z !== this._reportedHourZhi) {
			this._reportedHourZhi = z;
			this.props.onOwnHourZhi(z);
		}
	}

	componentWillUnmount() {
		this._unmounted = true;
		if (this._unsubRemoteNongli) { try { this._unsubRemoteNongli(); } catch (e) { /* noop */ } }
		if (typeof window !== 'undefined') {
			window.removeEventListener('horosa:day-boundary-changed', this._dayBoundaryListener);
			window.removeEventListener('horosa:late-zi-hour-mode-changed', this._dayBoundaryListener);
			window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}

	/**
	 * 条文正文库按需载入（独立 chunk）；条文号已同步显示，正文到达后 setState 填入。
	 * 条文库按【派系归属】管理(state.versesFor):
	 *   · 切到无条文库的派(大定 / 六亲 / 心易)不清库 —— 渲染只认「归属 = 当前派」的库,切回原派直接复用;
	 *     旧实现在此分支清库却不复位「已为哪派发起过」的标记 → 铁板→大定→铁板 之后永远「条文库载入中」;
	 *   · 晚到的旧派结果不许串到当前派(回来时已切走 → 丢弃);
	 *   · 在途去重只按「在途派」判;加载失败清在途标记,下次 opts 变化即重试(旧实现吞错后永不再载)。
	 */
	loadVerses() {
		const s = this.school();
		const loader = s === 'tieban' ? loadTiebanVerses : (s === 'shaozi' ? loadShaoziVerses : null);
		if (!loader) { return; }
		if (this.state.versesFor === s && this.state.verses) { return; }
		if (this._versesInFlight === s) { return; }
		this._versesInFlight = s;
		loader().then((v) => {
			const currentKey = this.school();   // 回包时的现状派
			const stillCurrent = currentKey === s;
			if (this._versesInFlight === s) { this._versesInFlight = null; }
			if (this._unmounted || !stillCurrent) { return; }
			this.setState({ verses: v, versesFor: s });
		}).catch(() => {
			if (this._versesInFlight === s) { this._versesInFlight = null; }
		});
	}

	/** 当前派可用的条文库(归属不符 = 无;大定等无条文库的派恒为 null)。 */
	currentVerses() {
		const s = this.school();
		return (this.state.versesFor === s && this.state.verses) ? this.state.verses : null;
	}

	// AI 导出/挂载实时取数：导出侧派发 refresh 事件，这里用当前显示的盘即时构建快照并回填，
	// 保证「显示什么就导出什么」——不依赖懒存缓存是否已物化。
	handleSnapshotRefreshRequest(evt) {
		if (!evt || !evt.detail || evt.detail.module !== 'zhengchuan') return;
		if (this.props.slot === 'aux') return;      // 双盘对比时只 center 回填，避免 aux 覆盖
		let text = '';
		try {
			const m = this.getModel();
			if (m) text = `${buildZhengChuanSnapshotText(m, this.currentVerses() || {}) || ''}`.trim();
		} catch (e) { text = ''; }
		if (text) {
			saveModuleAISnapshot('zhengchuan', text, { source: 'react', savedAt: Date.now() });
			evt.detail.snapshotText = text;
		}
	}

	school() { return (this.props.opts && this.props.opts.school) || 'tieban'; }

	/** 实例 memo：输入签名不变即返缓存，避免 render/didUpdate/快照 handler 多处反复全量重算。 */
	getModel() {
		const f = this.props.fields || {};
		const opts = this.props.opts || {};
		// 心易为查询层（古籍未出起数入口）→ 不依赖生辰，须先于下方「无生辰即空」之闸
		if (this.school() === 'xinyi') {
			// 性别左栏优先(与下方生辰分支同口径)
			const xyGender = this.props.gender !== undefined ? Number(this.props.gender) : fieldVal(f, 'gender', 1);
			const qsig = JSON.stringify({ ...opts, g: xyGender });
			if (this._modelKey === qsig && Object.prototype.hasOwnProperty.call(this, '_modelCache')) return this._modelCache;
			this._modelKey = qsig;
			this._modelCache = calcXinyi({ ...opts, gender: xyGender });
			return this._modelCache;
		}
		const dm = f.date && f.date.value ? f.date.value : null;
		const tm = f.time && f.time.value ? f.time.value : null;
		if (!dm || !tm) return null;
		const params = {
			date: dm.format('YYYY-MM-DD'), time: tm.format('HH:mm:ss'),
			lon: fieldVal(f, 'lon', ''),
			// 时区:此前不传 → baziLunarLocal 按 +08:00 校正真太阳时,非东八区命例四柱错、与 AI 挂载分叉。
			zone: fieldVal(f, 'zone', '') || (f && f.date && f.date.value && f.date.value.zone) || '',
			// 性别以左栏下拉(props.gender)为准,缺省回退 fields(与河洛/参评同口径;此前只读
			// fields → 左栏改性别不生效)。
			gender: this.props.gender !== undefined ? Number(this.props.gender) : fieldVal(f, 'gender', 1),
			timeAlg: fieldVal(f, 'timeAlg', 1),
			// 日界 / 晚子时改读盘面 fields(与八字页、AI 挂载同源),缺席才回退全局;缺省逐字不变
			...chartDayBoundary(f),
		};
		const sig = JSON.stringify({ ...params, ...opts });
		if (this._modelKey === sig && Object.prototype.hasOwnProperty.call(this, '_modelCache')) return this._modelCache;
		// WP-F:实例 memo miss → 先查模块级共享(另一实例可能已算过同签名)
		if (sharedNativeModelEnabled()) {
			const sharedHit = sharedModelMemo.get(sig);
			if (sharedHit !== undefined) {
				this._modelKey = sig; this._modelCache = sharedHit;
				return sharedHit;
			}
		}
		// 🔴 诸引擎【不回传】四柱与性别(实测 m.pillars / m.gender 皆 undefined) —— 其只出算得之数。
		//    而盘面要显四柱,故于此补挂 _pillars/_gender 专供显示,不动引擎之契约(免其金标受累)。
		const cache = (v) => {
			this._modelKey = sig;
			this._modelCache = v && typeof v === 'object' ? { ...v, _pillars: pillars, _gender: gender, _birthYear: ganzhiYearBase(parseYearFromDateStr(params.date) || 0, pillars[0]) } : v;   // 流年对公历年按年柱所在的干支年起
			// WP-F:共享层存【挂好 _pillars/_gender 的成品】——两实例同 fields,挂的值必相同,共享安全;
			// dev 深冻结当只读保险丝。
			if (sharedNativeModelEnabled()) { sharedModelMemo.set(sig, devFreeze(this._modelCache)); }
			return this._modelCache;
		};

		let bazi;
		try { bazi = buildLocalBaziResult(params).bazi; } catch (e) { bazi = null; }
		if (!bazi) {
			// 全年份域:lunar-js 域(AD1~9999)外走远程农历桥(与八字/主链同源;远程回包经
			// subscribeRemoteNongli 触发重渲后补全)。在途返 null 不缓存(否则空态永久)。
			const _nlr = deriveNongliUniversalSync(this.props.fields);
			if (_nlr) { bazi = { nongli: _nlr, fourColumns: _nlr.bazi, gender: params.gender }; }
			else { return null; }
		}
		const fc = (bazi && bazi.fourColumns) || {};
		const gz = (p) => (p && (p.ganzi || p.ganZhi)) || '';
		const pillars = [gz(fc.year), gz(fc.month), gz(fc.day), gz(fc.time)];
		if (pillars.some((x) => x.length < 2)) return cache(null);
		const gender = Number(params.gender) === 0 ? '女' : '男';
		const nl = bazi.lunar || bazi.nongli || {};
		// 农历月 / 日 / 闰按日界口径(23 点档「子初换日」随日柱进位次日,与八字日柱、紫微同源;其余逐字不变)
		const lb = lunarByDayBoundary(nl);
		const lunarMonth = lb.monthNum || 1;
		const lunarDay = lb.dayNum || 1;
		const isLeapMonth = lb.leap;

		try {
			const s = this.school();
			if (s === 'tieban') {
				return cache(calcTieban({
					yearGz: pillars[0], monthGz: pillars[1], dayGz: pillars[2], hourGz: pillars[3],
					gender, lunarMonth, lunarDay, isLeapMonth,
					askGz: opts.askGz || pillars[3],
				}));
			}
			if (s === 'shaozi') {
				return cache(calcShaozi({
					pillars, gender, lunarMonth, lunarDay, isLeapMonth,
					fatherAge: Number(opts.fatherAge) || 27, motherAge: Number(opts.motherAge) || 26,
					yuan: opts.yuan || 'zhong',
				}));
			}
			if (s === 'liuqin') {
				return cache(calcLiuqin({
					pillars, gender: bazi.gender === 'Female' ? 0 : 1, lunarMonth, lunarDay, isLeapMonth,
					yearZhi: pillars[0][1], hourZhi: pillars[3][1], yangYear: '甲丙戊庚壬'.indexOf(pillars[0][0]) >= 0,
					askHourZhi: opts.askHourZhi || pillars[3][1], env: opts.env || (
						// 演算时辰在卯–申走天四象(晴阴雨雪)、酉–寅走地四象(明晦雨雪)；默认取各自首项
						'卯辰巳午未申'.indexOf(opts.askHourZhi || pillars[3][1]) >= 0 ? '晴' : '明'),
				}));
			}
			if (s === 'dading') {
				// 🔴 七位之中，四柱由生辰定，而【虚岁·大运·小运·岁君】四者由所推之【流年】定 ——
				//    此四者本可自生辰与流年推得，从前却要用户逐个手填干支(且得自己算虚岁)，实为苦役。
				//    今取所推之年一项，余者尽自八字既有之推运表派生:
				//      · 虚岁/小运/岁君 —— smallDirection 一表俱全(其 yearGanzi 即当年太岁);
				//      · 大运 —— mainDirection 按年区间取;起运前其干支为空,恰合古法「未行大运」,
				//        此时自然回落月柱(即下方 || pillars[1] 那一路)。
				//    绝不另造一份推法:与八字盘同出一源，则同一人于八字页与本页所见之大运必同。
				const derived = deriveDadingYearPillars(bazi, opts.dadingYear);
				const input = {
					pillars,
					// 手填者优先(留作古法特例之用)，无则用所推之年派生者，再无则回落本命四柱
					dayun: opts.dayun || derived.dayun || pillars[1],
					xiaoyun: opts.xiaoyun || derived.xiaoyun || pillars[3],
					suijun: opts.suijun || derived.suijun || pillars[0],
					age: Number(opts.age) || derived.age || 40,
				};
				const year = dadingDeathYear(input);
				const month = year ? dadingDeathMonth(pillars[1], pillars[0][0]) : null;
				return cache(year ? { school: 'dading', input, year, month, derived, years: dadingYears(bazi, pillars) } : null);
			}
		} catch (e) { return cache(null); }
		return cache(null);
	}

	saveSnap() {
		if (this.props.slot === 'aux') return;
		const m = this.getModel();
		if (!m) return;
		const key = `${m.school}|${this._modelKey}|${this.currentVerses() ? 'v' : '-'}`;
		if (key === this.lastSnapKey) return;
		this.lastSnapKey = key;
		const text = buildZhengChuanSnapshotText(m, this.currentVerses() || {});
		if (text) saveModuleAISnapshot('zhengchuan', text, { source: 'react', savedAt: Date.now() });
	}

	verse(n) {
		if (n === null || n === undefined) return '';
		const v = this.currentVerses();
		return v ? (v[String(n)] || '') : '';      // 条文库没到:先出条文号,正文稍候
	}

	/** 右栏细目:本派算出来的每一段都在这里,一页列完。流年是 108 年全表,不截断。 */
	detailSections(m) {
		const verse = (n) => <Verse text={this.verse(n)} />;
		const row = (no, n) => <><b className="shus-num">{no}</b> {n}</>;
		const notes = (list) => ((list || []).length ? { title: '说明', rows: list.map((n, i) => [`${i + 1}`, n]) } : null);
		const gaps = { title: '这一派还缺什么', rows: gapRows(m.meta) };
		if (m.school === 'tieban') {
			const b = m.benming; const ln = m.liunian;
			return [
				{ title: '本命条文', rows: tiebanItems(m).map((x) => [x.head, x.no ? row(x.no, verse(x.no)) : x.missing]) },
				ln ? { title: '流年总纲', rows: [['天四声（12 年一循环）', ln.seq.join(' ')], ['后天命数', ln.houTian], ['覆盖', `${ln.rows.length} 年（1~${ln.rows.length}）`]] } : null,
				ln ? { title: `流年条文（${ln.rows.length} 年全）`, rows: ln.rows.map((x) => [`${x.age}岁 ${x.gz}`, x.missing ? '古籍原缺此格' : row(x.num, verse(x.num))]) } : null,
				notes(b.notes),
			];
		}
		if (m.school === 'shaozi') {
			return [
				{ title: '断本命', rows: SHAOZI_TOPICS.map((k) => { const v = m.benming && m.benming[k]; return v ? [k, v.num ? row(v.num, verse(v.num)) : '（不可得）'] : null; }).filter(Boolean) },
				{ title: '三命数', rows: [['天命数', m.tianMing.num], ['地命数', m.diMing.num], ['人命数', m.renMing.num != null ? m.renMing.num : '—']] },
				m.dress ? { title: '装卦', rows: m.dress.yaos.slice().reverse().map(yaoRow) } : null,
				notes(m.notes),
			];
		}
		if (m.school === 'dading') {
			return [
				{ title: '七位策数', rows: m.year.items.map((x) => [`${x.gz}（${x.nayin}）`, `太玄 ${x.gan}＋${x.zhi} ＋ 本数 ${x.ben} ＝ ${x.ce}`]) },
				m.month && m.month.hit ? { title: '死月扫描', rows: m.month.scan.map((x) => [`${lunarMonth(x.monthNo)} ${x.gz}`, `${x.sum}×${x.mul}=${x.prod} → 余${x.r45} → 三因${x.tripled} → ${x.r12}${x.exhausted ? '（尽）' : ''}`]) } : null,
			];
		}
		if (m.school === 'liuqin') {
			const sx = m.shengxiao; const xs = m.xingshi; const xj = m.xuanji;
			return [
				sx ? { title: '六亲属相', rows: ['spouse', 'parent'].map((k) => { const it = sx.items[k]; const d = it && it.dun; return [k === 'spouse' ? '夫妻' : '父母', d ? <><span>{`${it.gong} 宫 ${it.gz} → 遁得 ${d.hitGz}`}</span> → <span>{`属${d.shengxiao}`}</span></> : '（不可得）']; }) } : null,
				xs ? { title: '妻室姓氏', rows: xs.missing ? [['本格不推', xs.missing]] : [
					['先天／后天五行', `${xs.xianTianWuxing || '—'}／${xs.houTianWuxing || '—'}`], ['入谱', `第 ${xs.tableNo} 表 ${xs.ganRow} 行`],
					['合者', surnames(xs.candidates)], ['条文号', xs.chengShuNote],
				] } : null,
				xj ? { title: '玄机卦动爻', rows: [['宫位', xj.gong], ['四象', xj.sixiang || '—'], ['动爻', xj.dongYao ? `${xj.dongYao} 爻动` : '—']] } : null,
				gaps,
			];
		}
		return [
			m.bake ? { title: '八刻分命', rows: [['刻数 × 宫', `${m.bake.ke} × ${plain(m.bake.gong)}`], ['本命卦', plain(m.bake.gua || '—')]] } : null,
			m.xiang ? { title: plain(m.xiang.item), rows: [['声音', soundText(m.xiang.sound)], ['条文号', m.xiang.picked.map((x) => x.num).join('、')], ['取值之别', m.xiang.pickNote], ['本格全数', m.xiang.all.map(numText).join('、')], ['括号之注', m.xiang.bracketNote, { orig: true }]] } : null,
			m.xingqing ? { title: '性情项', rows: [['地支', m.xingqing.zhi], ['余数', m.xingqing.yushu], ['条文号', m.xingqing.nums.join('、')], ['存疑', m.xingqing.ambiguous]] } : null,
			gaps,
		];
	}

	render() {
		const aux = this.props.slot === 'aux';
		const m = this.getModel();
		if (!m) {
			return aux ? null : <Stage title="神数正传" sub={SCHOOL_LABEL[this.school()]}><p className="shus-quiet">还没填出生时间</p></Stage>;
		}
		const loading = (m.school === 'tieban' || m.school === 'shaozi') && !this.currentVerses();
		if (aux) {
			return (
				<div className="shus-detail">
					{this.detailSections(m).filter((x) => x && ((x.rows && x.rows.length) || (x.steps && x.steps.length))).map((x) => (
						<Sec key={x.title} title={x.title}>{x.steps ? <Steps steps={x.steps} /> : <Facts rows={x.rows} />}</Sec>
					))}
				</div>
			);
		}
		// 取条文的函数只在条文库换了时才换:总表据它决定要不要重排
		const lib = this.currentVerses();
		if (!this._verseOf || this._verseLib !== lib) { this._verseLib = lib; this._verseOf = (n) => this.verse(n); }
		return <ZhengChuanCenter m={m} label={SCHOOL_LABEL[m.school] || ''} verse={this._verseOf} loading={loading} opts={this.props.opts} />;
	}
}

export default ZhengChuanMain;
