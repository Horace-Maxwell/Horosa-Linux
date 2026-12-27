// 风水 · 理气 / 水法 / 大卦 / 形势 / 择日 十八法的统一工作区:左 = 房屋 + 这一法的选项,中 = 结论与盘,右 = 解读。实时重算,全在本机。
// 坐向、入宅年与元运、命主、流年是「这套房子」的,十八法共用一份(desk/houseModel);各法自己的参数在 desk.params。
// 与户型图两法(画布)互斥;由 FengShuiMain 挂载并保管 desk(没给 desk 时自己管一份,单独渲染也能用)。
// 模块级助手按职责拆在 liqiWorkspace/ 下:options(选项表、吉凶配色、缺省状态) → compute(按流派分派重算、罗盘读数、坐山流年查验)
//   → snapshot(AI 快照正文、流派中文名);版面小件在 desk/。读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { message } from 'antd';
import { XQSelect, XQSegmented, XQInputNumber, XQCheckbox, XQSideSection, XQPopover, XQButton } from '../xq-ui';
import { XQCurrentMark } from '../xq-icons';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import CompactTimeField from '../comp/CompactTimeField';
import DateTime from '../comp/DateTime';
import TwentyFourShanRing from './charts/TwentyFourShanRing';
import SixtyFourGuaRing from './charts/SixtyFourGuaRing';
import LuopanDial from './charts/LuopanDial';
import XianfaRing from './charts/XianfaRing';
import SixtyFourGuaCircle from './charts/SixtyFourGuaCircle';
import XingshiFormGallery from './charts/XingshiFormGallery';
import { jinsuoXingOptionsFor, pruneJinsuoXing } from './jinsuo';
import { YONGSHI_ALL } from './zeriDeep';
import { LUOPAN_TYPES } from './fengshuiLuopanData';
import { DECLINATION_TABLE, declinationProv } from './fengshuiDeclinationData';
import { duanyuByPan, XUANKONG_DUANYU, DUANYU_SOURCES, DUANYU_MISSING_NOTE, DUANYU_INDEX_NOTE } from './fengshuiDuanyuData';
import { XINGSHI_TABLES } from './xingshi';
import { XUANKONG_SCHOOLS, JIAN_BOUNDARY_NOTE, LUOPAN_LAYERS, LUOPAN_DEFAULT_LAYERS, SHAN_CENTER_DEG, HOUTIAN_POS, ZIBAI_STAR, GONG_GUA } from './fengshuiData';
import { huangquanOf } from './sanhe';
import { implOf } from './liqi/registry';
import { saveModuleAISnapshot, clearModuleAISnapshot } from '../../utils/moduleAiSnapshot';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { scriptFilterBy } from '../../utils/scriptMode';
import { civilLastDayOfMonth } from '../../utils/civilCalendar';
import { LUOPAN_RULE_LABEL, LUOPAN_RULE_JX, SHAN_OPTS, GUA8_OPTS, GANZHI60, STAR09_OPTS, GONG9_OPTS, TIVAR_OPTS, SK_OPTS, XIANGFA_OPTS, SAND_WATER, COME_GO, ZHAI_TYPE_OPTS, QK_POS9, FROM_OPTS, XK_SCHOOL_OPTS, JIANB_OPTS, WUHUANG_OPTS, JINSUO_GUA_SHANS, BOSHA_OPTS, LUOPAN_LAYER_OPTS, NUM_GUA, ON_OFF_USE, yunName } from './liqiWorkspace/options';
import { LIQI_UNAVAILABLE_HINT, computeLiqi, zuoShanYearCheck } from './liqiWorkspace/compute';
import { buildSnapshot, SCHOOL_CN } from './liqiWorkspace/snapshot';
import Field from './desk/Field';
import HouseSection from './desk/HouseSection';
import Headline from './desk/Headline';
import OctantTable from './desk/OctantTable';
import ReadingPanel from './desk/ReadingPanel';
import BoardStage, { FreeStage, ORIENTS, overlayNorth } from './desk/BoardStage';
import ExportMenu from './desk/ExportMenu';
import { exportMethod } from './desk/exportKit';
import { isWholeReport, saveWholeReport } from '../../utils/wholeReport';
import { gongAt } from './desk/boardGeom';
import { FROM_PLAN } from './desk/planKit';
import ScoreStrip from './desk/ScoreStrip';
import { boardOf } from './desk/boardData';
import { methodDesc } from './desk/methods';
import { headlineOf } from './desk/headlines';
import { houseInto, houseView, normalizeDesk, patchHouse, houseSnapshotLine, zeriYearNote, ZERI_YEARS } from './desk/houseModel';
import { FsNote, readingUi, card, row, note, quote } from './desk/reading';
export { liqiDefaultState } from './liqiWorkspace/options';
export { LIQI_UNAVAILABLE_HINT, computeLiqi, luopanReading, zuoShanYearCheck } from './liqiWorkspace/compute';
export { buildSnapshot, SCHOOL_CN } from './liqiWorkspace/snapshot';

// 流年各法能算的年份(紫白不限)
const YEAR_RANGE = { zibai: null, zeri: ZERI_YEARS };
const YEAR_RANGE_DEFAULT = [1864, 2100];
const DIR_ROWS = { 坎: '北', 艮: '东北', 震: '东', 巽: '东南', 离: '南', 坤: '西南', 兑: '西', 乾: '西北' };
const GUA_ROWS = Object.keys(DIR_ROWS).map((g)=>({ key: g, gong: HOUTIAN_POS[g], label: DIR_ROWS[g], sub: g }));
const SHOUSHA_OPTS = [{ value: '', label: '未定' }, { value: 'shan', label: '见山' }, { value: 'gao', label: '高楼' }, { value: 'shui', label: '见水' }, { value: 'kong', label: '空地' }];
const MONTH_OPTS = [{ value: 0, label: '不看' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m)=>({ value: m, label: `${m}月` }))];

// 中栏没有整张图的两法(逐项分数与图库):只出报告
const NO_PICTURE = ['xingshi', 'shuilong'];
// 十八法里没有自己选项的:左栏只有「房屋」一节
const NO_OPTIONS = ['liufa', 'mingli'];

export default function LiqiWorkspace({ school, geo = null, active = true, desk, onDesk, plan = null, onPickImage, onFrame }) {
	useUiScriptMode();   // 任一显示语言切换后重画(带加粗的条文在渲染时先换整句;只订英文开关时 日 → 简 / 繁 不重画,日文留在页上)
	const [own, setOwn] = useState(()=>(desk ? null : normalizeDesk(null)));
	const D = desk || own;
	const change = onDesk || setOwn;
	const S = D.params;
	const view = useMemo(()=>houseView(D.house), [D.house]);
	const E = useMemo(()=>houseInto(S, view), [S, view]);
	const put = (key)=>(v)=>change((d)=>({ ...d, params: { ...d.params, [key]: typeof v === 'function' ? v(d.params[key]) : v } }));
	const setHouse = (patch)=>change((d)=>({ ...d, house: patchHouse(d.house, patch) }));
	const setView = (patch)=>change((d)=>({ ...d, view: { ...d.view, ...patch } }));
	const setFollow = (patch)=>change((d)=>({ ...d, params: { ...d.params, follow: { ...(d.params.follow || {}), ...patch } } }));

	const { month, jian, tiVariant, shuiKou, waterFlow, sectors, waters, zhaiMode, sanheDeep, sands, bazhaiDeep, xkDeep, zbDate, fx, fxWaters, jy, dg, xs, zr, jsDeep, jsShans, jsXings, lp, regStates } = E;
	const [setMonth, setJian, setTiVariant, setShuiKou, setWaterFlow, setSectors, setWaters, setZhaiMode, setSanheDeep, setSands, setBazhaiDeep, setXkDeep, setZbDate, setFx, setFxWaters, setJy, setDg, setXs, setZr, setJsDeep, setJsShans, setJsXings, setLp, setRegStates]
		= ['month', 'jian', 'tiVariant', 'shuiKou', 'waterFlow', 'sectors', 'waters', 'zhaiMode', 'sanheDeep', 'sands', 'bazhaiDeep', 'xkDeep', 'zbDate', 'fx', 'fxWaters', 'jy', 'dg', 'xs', 'zr', 'jsDeep', 'jsShans', 'jsXings', 'lp', 'regStates'].map(put);

	// registry 派共用一份 state:{ [school]: patchObj };取值时与该派 defaults 合并
	const impl = implOf(school);
	const regP = impl ? { ...impl.defaults, ...(regStates[school] || {}) } : null;
	const regPatch = (patch)=>setRegStates((prev)=>({ ...prev, [school]: { ...(prev[school] || {}), ...patch } }));

	const scan = school === 'zhaiduan' ? geo : null;   // 户型图几何只有阳宅判断用得到
	const result = useMemo(()=>computeLiqi(school, E, { geo: scan }), [school, E, scan]);

	const yearNote = school === 'zeri' ? zeriYearNote(S.zr, view) : '';
	useEffect(()=>{
		if (active === false) { return; }   // 隐藏保活期间不写快照(画布派快照为准);切回时按 active 依赖重存
		// 这一法还没排出来(命理派没填命主):上一法的正文不能留着,存事盘与 AI 都会当成是这一法的
		if (!result || !result.available) { clearModuleAISnapshot('fengshui'); return; }
		const text = buildSnapshot(school, result);
		const more = [houseSnapshotLine(view), yearNote].filter(Boolean).join('\n');
		if (text) { saveModuleAISnapshot('fengshui', more ? `${text}\n${more}` : text, { source: 'liqi', school }); }
	}, [result, school, active, view, yearNote]);

	const rootRef = useRef(null);
	const [gong, setGong] = useState(0);
	const [hover, setHover] = useState(0);
	const [tab, setTab] = useState('all');
	const picked = gong || view.gXiang;
	const pick = (g)=>{ setGong(g); setTab('palace'); };

	if (!result) { return null; }
	// 参数不全时各派 compute 返回 { available:false }(如命理派没填命主)——盘与右栏都读不到字段,在这里收口成提示
	const unavailable = result.available === false;
	const board = unavailable ? null : (impl ? (impl.board ? impl.board(result, regP) : null) : boardOf(school, result, E));
	const base = headlineOf(school, result, E, view);
	const head = { ...base, eyebrow: [SCHOOL_CN[school]].concat(base.eyebrow), warn: yearNote };
	const spec = octantSpec();
	const palace = !unavailable && board ? (g)=>(<>
		{renderPalace(g)}
		{spec && g !== 5 && (spec.rows || GUA_ROWS).some((r)=>r.gong === g) ? card(spec.title, <OctantTable spec={spec} only={g} />) : null}
	</>) : null;

	return (
		<div className="horosa-fengshui-liqi fsd-grid" ref={rootRef}>
			<div className="horosa-fengshui-liqi-params fsd-panel fsd-left">
				<HouseSection house={D.house} view={view} onHouse={setHouse} yearRange={YEAR_RANGE[school] === undefined ? YEAR_RANGE_DEFAULT : YEAR_RANGE[school]} />
				{NO_OPTIONS.indexOf(school) >= 0 ? null : renderParams()}
				{spec ? sec(spec.title, <OctantTable spec={spec} hover={hover} onHover={setHover} />, 'octant') : null}
			</div>
			<div className="horosa-fengshui-liqi-chart fsd-panel fsd-center">
				<Headline head={head} onTodo={callField} actions={unavailable ? null : <ExportMenu noBoard={NO_PICTURE.indexOf(school) >= 0} onExport={exportThis} />} />
				{unavailable ? (
					<div className="fsd-stage"><div className="fsd-start horosa-fengshui-liqi-unavailable" role="note">
						{school === 'mingli' ? <><h3>先填命主</h3><p>命理派拿人的命卦去配这座宅，要知道这个人的出生年和男女。</p></> : <p>{LIQI_UNAVAILABLE_HINT[school] || LIQI_UNAVAILABLE_HINT.default}</p>}
						{school === 'mingli' ? <XQButton type="primary" onClick={()=>callField('zhuYear')}>填上命主</XQButton> : null}
					</div></div>
				) : (board
					? <BoardStage data={board} view={view} opts={D.view} onOpts={setView} plan={plan} onPickImage={onPickImage} onFrame={onFrame}
						picked={tab === 'palace' ? picked : 0} hover={hover} onPick={pick} onHover={setHover} label={`${SCHOOL_CN[school]}九宫盘`} />
					: renderChart())}
			</div>
			<div className="horosa-fengshui-liqi-panel fsd-panel fsd-right">
				{unavailable ? <div className="fsd-read-body"><FsNote>{methodDesc(school)}</FsNote></div> : <ReadingPanel tree={renderPanel()} palace={palace} gong={picked} hover={hover} onGong={board ? pick : null} onHover={setHover} view={view} tab={tab} onTab={setTab} />}
			</div>
		</div>
	);

	// 导出:盘面按现在的画法(九宫盘,或叠在户型图上),报告正文就是右栏的全盘与依据
	function exportThis(kind) {
		if (isWholeReport(kind)) { saveWholeReport(kind).catch(()=>message.error('没导出来，再试一次')); return; }
		const onPlan = D.view.board === 'plan' && plan;
		exportMethod(kind, {
			method: SCHOOL_CN[school], place: [view.text, view.yunText], head, tree: renderPanel(),
			board: board ? { data: board, view, orient: D.view.orient, opts: D.view, plan: onPlan ? plan : null, north: onPlan ? overlayNorth(plan, D.view, view) : 0 } : null,
			host: rootRef.current && rootRef.current.querySelector('.fsd-stage.is-free'),
		}).then((why)=>{ if (why === 'none') { message.info('这一法没有整张的盘，存整份报告吧'); } }, ()=>message.error('没导出来，再试一次'));
	}

	// 点「填上命主」这类:把左栏那一项滚到眼前、光标放进去
	function callField(name) {
		if (name === 'zrOn') { setZr({ ...zr, ...todayMD() }); return; }
		const el = rootRef.current && rootRef.current.querySelector(`[data-fsd-field="${name}"]`);
		if (!el) { return; }
		const shut = el.closest('.xq-side-section-collapsed');
		if (shut) { const h = shut.querySelector('.xq-side-section-header'); if (h) { h.click(); } }
		setTimeout(()=>{
			const box = el.closest('.fsd-left');
			if (box) { box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - 60); }
			const input = el.querySelector('input:not([type="radio"])');
			if (input) { input.focus(); }
			el.classList.add('is-called');
			setTimeout(()=>el.classList.remove('is-called'), 1600);
		}, shut ? 260 : 0);
	}

	// 户型图上放过门、床、灶的:各在哪一方(正北按画布量过的;没量过就按向首推)。跟左栏已选的一样就不提
	function planGuas() {
		if (!plan || !plan.rect || !(plan.marks || []).length) { return null; }
		const north = overlayNorth(plan, D.view, view), patch = {}, say = [];
		[['doorGua', '大门'], ['mainGua', '主卧'], ['stoveGua', '灶']].forEach(([key, name])=>{
			const at = plan.marks.filter((m)=>FROM_PLAN[key].indexOf(m.type) >= 0).map((m)=>gongAt(plan.rect, north, m)).filter(Boolean);
			if (key === 'mainGua' && new Set(at).size > 1) { return; }   // 放了几张床,分不出哪间是主卧
			if (at.length && bazhaiDeep[key] !== GONG_GUA[at[0]]) { patch[key] = GONG_GUA[at[0]]; say.push([name, DIR_ROWS[GONG_GUA[at[0]]]]); }
		});
		return say.length ? { patch, say } : null;
	}

	// ── 左栏小件 ─────────────────────────────────────────────
	function sel(label, value, opts, onCh, key, name, extra) {
		return <Field key={key || label} name={name || key} label={label} wide={opts.some((o)=>`${o.label}`.length > 11)}><XQSelect value={value} options={opts} aria-label={label} onChange={(ev)=>onCh(ev && ev.target ? ev.target.value : ev)} dropdownMatchSelectWidth={false} {...extra} /></Field>;
	}
	function segField(label, value, opts, onCh, key, wide) {
		return <Field key={key || label} name={key} label={label} wide={wide}><XQSegmented value={value} options={opts} aria-label={label} onChange={(ev)=>onCh(ev.target ? ev.target.value : ev)} /></Field>;
	}
	function check(label, on, onCh, key) {
		return <div key={key || label} className="fsd-check"><XQCheckbox checked={!!on} onChange={(e)=>onCh(e.target.checked)}>{label}</XQCheckbox></div>;
	}
	function sec(title, nodes, key, shut, icon) {
		return <XQSideSection key={`${school}-${key}`} iconName={sideSectionIcon(icon || 'switches')} title={title} storageKey={`fengshui.${school}.${key}`} defaultOpen={!shut}><div className="fsd-fields">{nodes}</div></XQSideSection>;
	}
	function more(nodes) {
		return (
			<XQPopover trigger="click" placement="rightTop" overlayClassName="horosa-settings-popover" destroyTooltipOnHide ariaLabel="更多选项"
				content={<div className="horosa-settings-popover-panel fsd-pop"><div className="horosa-settings-popover-title">不常改的几项</div><div className="fsd-fields">{nodes}</div></div>}>
				<XQButton size="small" iconName="sliders">更多</XQButton>
			</XQPopover>
		);
	}
	// 该月最后一天(民用历单源:1500-02 有 29 日;lunar-javascript 对 2 月 31 日不报错而滚到下月,日框须按月夹取)
	function daysInMonthOf(y, m) {
		const yy = +y, mm = +m;
		if (!Number.isInteger(yy) || yy === 0 || !Number.isInteger(mm) || mm < 1 || mm > 12) { return 31; }
		return civilLastDayOfMonth(yy, mm);
	}
	function clampDay(y, m, d) {
		if (d === '' || d === null || d === undefined) { return d; }
		const n = +d;
		if (!Number.isFinite(n)) { return d; }
		return String(Math.max(1, Math.min(daysInMonthOf(y, m), Math.trunc(n))));
	}
	// 数字框走全站数字输入(步进箭头 / 主题 / 焦点环与别页一致);对外仍是字符串口径:清空回 ''。
	function numField(label, value, onCh, extra = {}, key) {
		const n = (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) ? null : Number(value);
		return <Field key={key || label} name={key} label={label}><XQInputNumber value={n} aria-label={label} onChange={(v)=>onCh(v === null || v === undefined ? '' : `${v}`)} {...extra} /></Field>;
	}
	// 日期走全站时间组件(单击弹编辑器、双击键入;只选日期)。未填(月 / 日为空)= 不启用,先给一个开关。
	// 不用 <label> 包:标签会把点击再转发给里面的触发块,弹层一开即关。
	function dateField(label, y, m, d, onPick, key) {
		const dt = new DateTime();
		dt.setDateTime(Number(y) || dt.year, Number(m) || 1, Number(d) || 1, 0, 0, 0);
		return (
			<Field key={key} name={key} label={label}>
				<div className="horosa-fengshui-liqi-date"><CompactTimeField label="" hint="" noAdjust needZone={false} showTime={false} value={dt}
					timeText={dt.format('YYYY-MM-DD')}
					onChange={(res)=>{ const t = res && res.time; if(t){ onPick(t.year, t.month, t.date); } }} /></div>
			</Field>
		);
	}
	function todayMD() {
		const now = new Date();
		return { m: `${now.getMonth() + 1}`, d: `${now.getDate()}` };
	}

	// ── 八方实况:左栏一张表,右栏「这一宫」只取那一行 ─────────────
	function octantSpec() {
		if (impl) { return impl.octant ? impl.octant({ p: regP, patch: regPatch }) : null; }
		const byGua = (title, opts, map, set, empty)=>({ title, opts, rows: GUA_ROWS, get: (g)=>map[g] || empty, set: (g, v)=>set({ ...map, [g]: v }) });
		if (school === 'xuankong') { const m = xkDeep.shousha || {}; return { title: '八方看得见什么', opts: SHOUSHA_OPTS, get: (g)=>m[g] || '', set: (g, v)=>setXkDeep({ ...xkDeep, shousha: { ...m, [g]: v } }) }; }
		if (school === 'sanhe') { return byGua('八方砂水', SAND_WATER, sands, setSands, 'flat'); }
		if (school === 'fuxing') { return byGua('八方来去水', COME_GO, fxWaters, setFxWaters, ''); }
		if (school === 'jinsuo' && jsDeep.gran !== 'shan24') { return byGua('八方砂水', SAND_WATER, sectors, setSectors, 'flat'); }
		if (school === 'qiankun') {
			const at = {}; (result.positions || []).forEach((p)=>{ at[p.key] = p.pos; });
			return { title: '九个水位', opts: COME_GO, rows: QK_POS9.map((p)=>({ key: p.key, gong: at[p.key], label: p.label.replace(/[（(].*/, ''), sub: at[p.key] ? DIR_ROWS[GONG_GUA[at[p.key]]] : '' })),
				get: (k)=>waters[k] || '', set: (k, v)=>setWaters({ ...waters, [k]: v }) };
		}
		return null;
	}

	function renderParams() {
		if (impl) { return <impl.Params p={regP} patch={regPatch} ui={{ sel, segField, numField, check, sec, more }} />; }
		if (school === 'xuankong') {
			const over = result.jianInfo && result.jianInfo.jian;
			return sec('排盘', <>
				{segField('起星', jian ? 'y' : 'n', [{ value: 'n', label: '下卦起星' }, { value: 'y', label: '替卦起星' }], (v)=>setJian(v === 'y'))}
				{over && !jian ? <button type="button" className="fsd-link is-line" onClick={()=>setJian(true)}>向首已经兼过了，改用替卦看看</button> : null}
				{jian ? sel('替星', tiVariant, TIVAR_OPTS, setTiVariant) : null}
				{sel('门派', xkDeep.school, XK_SCHOOL_OPTS, pickXkSchool)}
				{sel('流月', month, MONTH_OPTS, (v)=>setMonth(+v || 0))}
				{more(<>
					{segField('兼多少度算替卦', `${xkDeep.jianBoundary}`, JIANB_OPTS, (v)=>setXkDeep({ ...xkDeep, jianBoundary: Number(v) }))}
					{segField('五黄分运', xkDeep.wuHuangSplit, WUHUANG_OPTS, (v)=>setXkDeep({ ...xkDeep, wuHuangSplit: v }))}
				</>)}
			</>, 'opt');
		}
		if (school === 'sanhe') {
			return sec('水口与立向', <>
				{sel('去水口', shuiKou, SK_OPTS, setShuiKou)}
				{segField('水势', waterFlow, [{ value: 'leftToRight', label: '左水倒右' }, { value: 'rightToLeft', label: '右水倒左' }], setWaterFlow)}
				{sel('立向法', sanheDeep.xiangFaType, XIANGFA_OPTS, (v)=>setSanheDeep({ ...sanheDeep, xiangFaType: v }))}
				{sel('来龙', sanheDeep.laiLong, [{ value: '', label: '不评' }, ...SHAN_OPTS], (v)=>setSanheDeep({ ...sanheDeep, laiLong: v }))}
				{more(segField('消砂以谁为我', sanheDeep.boshaVariant, BOSHA_OPTS, (v)=>setSanheDeep({ ...sanheDeep, boshaVariant: v })))}
			</>, 'opt');
		}
		if (school === 'zibai') {
			const on = !!(zbDate.m && zbDate.d);
			return sec('月、日、时', <>
				{sel('流月', month, MONTH_OPTS, (v)=>setMonth(+v || 0))}
				{segField('看哪一天', on ? 'on' : 'off', ON_OFF_USE, (v)=>setZbDate(v === 'on' ? { ...zbDate, ...todayMD() } : { m: '', d: '', hour: '' }))}
				{on ? dateField('日期', view.dayYear, zbDate.m, clampDay(view.dayYear, zbDate.m, zbDate.d),
					(y, m, d)=>{ setHouse({ flowYear: y }); setZbDate({ ...zbDate, m: `${m}`, d: `${d}` }); }, 'zb-date') : null}
				{on ? numField('几点', zbDate.hour, (v)=>setZbDate({ ...zbDate, hour: v }), { min: 0, max: 23, precision: 0, placeholder: '0–23，不填不看' }) : null}
			</>, 'opt', false, 'date');
		}
		if (school === 'bazhai') {
			const fromPlan = planGuas();
			const none = [{ value: '', label: '没定' }, ...GUA8_OPTS.map((o)=>({ value: o.value, label: `${o.label}（${DIR_ROWS[o.value]}）` }))];
			return (<>
				{sec('取法', <>
					{segField('起伏位', bazhaiDeep.faMai, [{ value: 'zuoshan', label: '坐山' }, { value: 'menshang', label: '大门' }, { value: 'sanyuan', label: '三元' }], (v)=>setBazhaiDeep({ ...bazhaiDeep, faMai: v }))}
					{segField('论命卦', bazhaiDeep.lunMing ? 'y' : 'n', [{ value: 'y', label: '论' }, { value: 'n', label: '只论宅' }], (v)=>setBazhaiDeep({ ...bazhaiDeep, lunMing: v === 'y' }))}
					{more(<>
						{segField('门主灶照谁看', zhaiMode, [{ value: 'zhai', label: '照宅卦' }, { value: 'ming', label: '照命卦' }], setZhaiMode)}
						{sel('进深', bazhaiDeep.zhaiType, ZHAI_TYPE_OPTS, (v)=>setBazhaiDeep({ ...bazhaiDeep, zhaiType: v }))}
					</>)}
				</>, 'opt')}
				{sec('门、主卧、灶在哪一方', <>
					{sel('大门', bazhaiDeep.doorGua, none, (v)=>setBazhaiDeep({ ...bazhaiDeep, doorGua: v }), 'doorGua')}
					{sel('主卧', bazhaiDeep.mainGua, none, (v)=>setBazhaiDeep({ ...bazhaiDeep, mainGua: v }))}
					{sel('灶', bazhaiDeep.stoveGua, none, (v)=>setBazhaiDeep({ ...bazhaiDeep, stoveGua: v }))}
					{fromPlan ? <div className="fsd-under"><button type="button" className="fsd-link" onClick={()=>setBazhaiDeep({ ...bazhaiDeep, ...fromPlan.patch })}>照户型图上的标记填</button><span className="fsd-person fsd-dim">{fromPlan.say.map(([k, v])=><span key={k}><span>{k}</span> <span>{v}</span></span>)}</span></div> : null}
				</>, 'sanyao', false, 'houses')}
			</>);
		}
		if (school === 'jinsuo') {
			const fine = jsDeep.gran === 'shan24';
			return (<>
				{sec('怎么填', segField('填到多细', jsDeep.gran, [{ value: 'gong8', label: '八个方位' }, { value: 'shan24', label: '二十四山' }], (v)=>setJsDeep({ ...jsDeep, gran: v })), 'opt')}
				{fine ? sec('二十四山砂水', JINSUO_GUA_SHANS.map(([gua, shans])=>(
					<div key={gua} className="fsd-group" data-horosa-i18n="fsland fengshui"><div className="fsd-subhead">{`${DIR_ROWS[gua]} ${gua}宫`}</div>{shans.map((sn)=>shanRow(sn))}</div>
				)), 'shan24', false, 'list') : null}
			</>);
		}
		if (school === 'qiankun') { return null; }
		if (school === 'fuxing') {
			const own2 = S.follow && S.follow.fx === false;
			return sec('翻卦', <>
				{sel('起卦本卦', own2 ? fx.benGua : '', [{ value: '', label: `跟着向首（${view.xiangGua}）` }, ...GUA8_OPTS], (v)=>{ if (v) { change((d)=>({ ...d, params: { ...d.params, fx: { ...d.params.fx, benGua: v }, follow: { ...(d.params.follow || {}), fx: false } } })); } else { setFollow({ fx: true }); } })}
				{segField('从哪起', fx.qiFrom, FROM_OPTS, (v)=>setFx({ ...fx, qiFrom: v }), undefined, true)}
			</>, 'opt');
		}
		if (school === 'jingyin') {
			return sec('龙与水', <>
				{sel('来龙', jy.long, SHAN_OPTS, (v)=>setJy({ ...jy, long: v }))}
				{sel('来水', jy.water, SHAN_OPTS, (v)=>setJy({ ...jy, water: v }))}
			</>, 'opt');
		}
		if (school === 'dagua') {
			const byDeg = dg.deg !== '' && !Number.isNaN(Number(dg.deg));
			return (<>
				{sec('取卦', <>
					{view.hasDeg ? segField('照什么取', byDeg ? 'deg' : 'own', [{ value: 'deg', label: '向首度数' }, { value: 'own', label: '自己选卦' }], (v)=>setFollow({ dg: v === 'deg' })) : null}
					{byDeg ? null : sel('向卦下卦', dg.lower, GUA8_OPTS, (v)=>setDg({ ...dg, lower: v }))}
					{byDeg ? null : sel('向卦上卦', dg.upper, GUA8_OPTS, (v)=>setDg({ ...dg, upper: v }))}
					{more(<>
						{segField('卦运怎么定', dg.yunScheme, [{ value: 'struct', label: '由卦推出' }, { value: 'input', label: '照易盘填' }], (v)=>setDg({ ...dg, yunScheme: v }))}
						{dg.yunScheme === 'input' ? numField('向卦卦运', dg.xiangYun, (v)=>setDg({ ...dg, xiangYun: v }), { min: 1, max: 9, precision: 0, placeholder: '1–9' }) : null}
						{dg.yunScheme === 'input' ? numField('坐卦卦运', dg.zuoYun, (v)=>setDg({ ...dg, zuoYun: v }), { min: 1, max: 9, precision: 0, placeholder: '1–9' }) : null}
					</>)}
				</>, 'opt')}
				{sec('些子法', <>
					{segField('二元八运与四数', dg.showDeep ? 'on' : 'off', ON_OFF_USE, (v)=>setDg({ ...dg, showDeep: v === 'on' }))}
					{dg.showDeep ? (<>
						{sel('来龙下卦', dg.longLower, [{ value: '', label: '没定' }, ...GUA8_OPTS], (v)=>setDg({ ...dg, longLower: v }))}
						{sel('来龙上卦', dg.longUpper, [{ value: '', label: '没定' }, ...GUA8_OPTS], (v)=>setDg({ ...dg, longUpper: v }))}
						{sel('抽第几爻', String(dg.chouYao || 0), [{ value: '0', label: '不抽' }, ...[1, 2, 3, 4, 5, 6].map((n)=>({ value: String(n), label: `${['初', '二', '三', '四', '五', '上'][n - 1]}爻` }))], (v)=>setDg({ ...dg, chouYao: +v }))}
					</>) : null}
				</>, 'deep')}
			</>);
		}
		if (school === 'xingshi') { return renderXingshiParams(); }
		if (school === 'zeri') {
			const on = !!(zr.m && zr.d);
			return (<>
				{sec('日子', <>
					{segField('看哪一天', on ? 'on' : 'off', ON_OFF_USE, (v)=>setZr(v === 'on' ? { ...zr, ...todayMD() } : { ...zr, m: '', d: '' }))}
					{on ? dateField('日期', zr.year, zr.m, clampDay(zr.year, zr.m, zr.d), (y, m, d)=>{ setHouse({ flowYear: y }); setZr({ ...zr, m: `${m}`, d: `${d}` }); }, 'zr-date') : null}
					{sel('来龙', zr.laiLong, [{ value: '', label: '不评' }, ...SHAN_OPTS], (v)=>setZr({ ...zr, laiLong: v }))}
				</>, 'opt', false, 'date')}
				{on ? sec('再细看', <>
					{segField('用事与紫白', zr.showDeep ? 'on' : 'off', ON_OFF_USE, (v)=>setZr({ ...zr, showDeep: v === 'on' }))}
					{zr.showDeep ? (<>
						{sel('用事', zr.yongShi, [{ value: '', label: '没定' }, ...YONGSHI_ALL.map((x)=>({ value: x.key, label: `${x.cls}·${x.name}` }))], (v)=>setZr({ ...zr, yongShi: v }))}
						{sel('时柱', zr.hourGanZhi, [{ value: '', label: '只算三柱' }, ...GANZHI60.map((g)=>({ value: g, label: g }))], (v)=>setZr({ ...zr, hourGanZhi: v }))}
						<div className="fsd-subhead">紫白查检</div>
						{sel('一颗星', String(zr.zibaiA || 0), STAR09_OPTS, (v)=>setZr({ ...zr, zibaiA: +v }))}
						{sel('另一颗', String(zr.zibaiB || 0), STAR09_OPTS, (v)=>setZr({ ...zr, zibaiB: +v }))}
						{sel('冲伏的星', String(zr.chongFuStar || 0), STAR09_OPTS, (v)=>setZr({ ...zr, chongFuStar: +v }))}
						{sel('到哪一宫', String(zr.chongFuGong || 0), GONG9_OPTS, (v)=>setZr({ ...zr, chongFuGong: +v }))}
						{sel('凶组合', zr.dongCombo, [{ value: '', label: '不查' }, ...['21', '51', '35', '57', '275', '792', '795', '79', '96', '34'].map((c)=>({ value: c, label: c }))], (v)=>setZr({ ...zr, dongCombo: v }))}
					</>) : null}
				</>, 'deep') : null}
			</>);
		}
		if (school === 'luopan') { return renderLuopanParams(); }
		return null;
	}
	function shanRow(sn) {
		const now = jsShans[sn] || 'flat';
		const forms = now !== 'flat' ? jinsuoXingOptionsFor(sn, now) : [];   // 只列该山该侧断诀里真会命中的形态(无则不出下拉)
		return (
			<React.Fragment key={sn}>
				{segField(`${sn}山`, now, SAND_WATER, (v)=>{
					setJsShans({ ...jsShans, [sn]: v });
					// 砂 / 水 / 平切换后,原选的形态不在新一侧的档里 → 清掉
					const nx = pruneJinsuoXing(jsXings, sn, v);
					if (nx !== jsXings) { setJsXings(nx); }
				}, `js24-${sn}`)}
				{forms.length ? sel('　形态', pruneJinsuoXing(jsXings, sn, now)[sn] || '', [{ value: '', label: '不限' }, ...forms.map((x)=>({ value: x.key, label: x.label }))], (v)=>setJsXings({ ...jsXings, [sn]: v }), `jsx-${sn}`) : null}
			</React.Fragment>
		);
	}

	function renderXingshiParams() {
		const nine = xs.scoreMode === 'nine';
		const optsOf = (arr, get)=>[{ value: '', label: '没定' }, ...arr.map(get)];
		const jxCn = (jx)=>(jx === 'good' ? '吉' : (jx === 'bad' ? '凶' : '平'));
		const tri = (v)=>(v === true ? 'y' : (v === false ? 'n' : 'na'));
		const un = (v)=>(v === 'y' ? true : (v === 'n' ? false : null));
		const three = (yes, no)=>[{ value: 'y', label: yes }, { value: 'na', label: '没定' }, { value: 'n', label: no }];
		return (<>
			{sec('评分', segField('看几项', xs.scoreMode || 'five', [{ value: 'five', label: '五诀简版' }, { value: 'nine', label: '九纲全参' }], (v)=>setXs({ ...xs, scoreMode: v })), 'mode')}
			{sec('龙', <>
				{segField('龙的生死', xs.longSheng ? 'sheng' : 'si', [{ value: 'sheng', label: '生龙' }, { value: 'si', label: '死龙' }], (v)=>setXs({ ...xs, longSheng: v === 'sheng' }))}
				{sel('九星形体', xs.longStar || '', optsOf(XINGSHI_TABLES.nineStar, (s)=>({ value: s.name, label: `${s.name}（${s.wuxing}·${jxCn(s.jx)}）` })), (v)=>setXs({ ...xs, longStar: v }))}
				{check('剥换多，脱去了煞气', xs.boHuan, (v)=>setXs({ ...xs, boHuan: v }))}
				{check('过峡紧，束得住气', xs.guoXiaGood, (v)=>setXs({ ...xs, guoXiaGood: v }))}
				{nine ? segField('入首数节', tri(xs.ruShouGe), three('合格', '不合'), (v)=>setXs({ ...xs, ruShouGe: un(v) })) : null}
				{nine ? segField('龙的贵贱', xs.longGuiJian || 'na', [{ value: 'gui', label: '贵龙' }, { value: 'na', label: '没定' }, { value: 'jian', label: '贱龙' }], (v)=>setXs({ ...xs, longGuiJian: v === 'na' ? null : v })) : null}
				{nine ? sel('枝脚四格（参考，不计分）', xs.zhijiao || '', optsOf(XINGSHI_TABLES.zhijiao4, (x)=>({ value: x.name, label: `${x.name}（${x.rank}）` })), (v)=>setXs({ ...xs, zhijiao: v })) : null}
				{nine ? sel('开帐三格（参考，不计分）', xs.kaizhang || '', optsOf(XINGSHI_TABLES.kaizhang3, (x)=>({ value: x.name, label: `${x.name}·${x.zhu}` })), (v)=>setXs({ ...xs, kaizhang: v })) : null}
			</>, 'long')}
			{sec('穴', <>
				{sel('穴形', xs.xueType || '', optsOf(XINGSHI_TABLES.xueType, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, xueType: v }))}
				{sel('定穴九法', xs.dingXue || '', optsOf(XINGSHI_TABLES.dingXue, (x)=>({ value: x, label: x })), (v)=>setXs({ ...xs, dingXue: v }))}
				{sel('倒杖法', xs.daoZhang || '', optsOf(XINGSHI_TABLES.daoZhang, (x)=>({ value: x.name, label: `${x.name}（${x.use}）` })), (v)=>setXs({ ...xs, daoZhang: v }))}
				{['朝山证', '龙虎证', '明堂证'].map((k)=>check({ 朝山证: '朝山、案山证得出穴', 龙虎证: '龙虎证得出穴', 明堂证: '明堂证得出穴' }[k], (xs.zhengXue || []).indexOf(k) >= 0, (v)=>toggleZheng(k, v), k))}
				{nine ? sel('定穴十三法', xs.dingXue13 || '', optsOf(XINGSHI_TABLES.dingXue13, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, dingXue13: v })) : null}
				{nine ? sel('结穴局势', xs.jieXueJu || '', optsOf(XINGSHI_TABLES.jieXue5, (x)=>({ value: x, label: x })), (v)=>setXs({ ...xs, jieXueJu: v })) : null}
				{nine ? sel('怪穴', xs.guaiXue || '', optsOf(XINGSHI_TABLES.guaiXue8, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, guaiXue: v })) : null}
				{nine ? sel('九星变穴（参考，不计分）', xs.bianXue || '', optsOf(XINGSHI_TABLES.bianXue8, (x)=>({ value: x.star, label: `${x.star}→${x.xue}` })), (v)=>setXs({ ...xs, bianXue: v })) : null}
				{nine ? segField('唇毡', tri(xs.chunZhan), three('有', '无'), (v)=>setXs({ ...xs, chunZhan: un(v) })) : null}
				{nine ? segField('界水分合', tri(xs.fenHe), three('分明', '不明'), (v)=>setXs({ ...xs, fenHe: un(v) })) : null}
				{nine ? segField('天心十道', xs.dixinQue === true ? 'que' : 'ok', [{ value: 'ok', label: '四应登对' }, { value: 'que', label: '有空缺' }], (v)=>setXs({ ...xs, dixinQue: v === 'que' })) : null}
			</>, 'xue')}
			{sec('砂', <>
				{segField('砂的向背', xs.shaYouQing === false ? 'n' : (xs.shaYouQing ? 'y' : 'na'), [{ value: 'y', label: '有情' }, { value: 'na', label: '一般' }, { value: 'n', label: '无情' }], (v)=>setXs({ ...xs, shaYouQing: un(v) }))}
				{check('有贵砂、富砂', (xs.guiSha || []).length, (v)=>setXs({ ...xs, guiSha: v ? ['贵砂'] : [] }))}
				{check('有凶砂', (xs.xiongSha || []).length, (v)=>setXs({ ...xs, xiongSha: v ? ['凶砂'] : [] }))}
			</>, 'sha')}
			{sec('水与向', <>
				{sel('水城五星', xs.shuiCheng || '', optsOf(XINGSHI_TABLES.shuiCheng, (x)=>({ value: x.name, label: `${x.name}（${jxCn(x.jx)}）` })), (v)=>setXs({ ...xs, shuiCheng: v }))}
				{check('来水处开阔（天门开）', xs.laiShuiKai, (v)=>setXs({ ...xs, laiShuiKai: v }))}
				{check('去水处关锁（地户闭）', xs.quShuiGuan, (v)=>setXs({ ...xs, quShuiGuan: v }))}
				{check('向首朝着秀峰秀水', xs.xiangChaoJi, (v)=>setXs({ ...xs, xiangChaoJi: v }))}
				{check('向首犯冲、犯煞', xs.xiangChongSha, (v)=>setXs({ ...xs, xiangChongSha: v }))}
				{nine ? check('前面没有案山也没有朝山', xs.wuAnChao, (v)=>setXs({ ...xs, wuAnChao: v })) : null}
				{nine && xs.wuAnChao ? check('但有逆水朝入，或堂中聚水', xs.niShuiOrJuShui, (v)=>setXs({ ...xs, niShuiOrJuShui: v })) : null}
				{nine ? sel('水之五局（参考，不计分）', xs.shui5ju || '', optsOf(XINGSHI_TABLES.shui5ju, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, shui5ju: v })) : null}
			</>, 'shui')}
			{nine ? sec('明堂', <>
				{sel('明堂吉格', xs.mingtangJi || '', optsOf(XINGSHI_TABLES.mingtangJi, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, mingtangJi: v }))}
				{sel('明堂凶格', xs.mingtangXiong || '', optsOf(XINGSHI_TABLES.mingtangXiong, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, mingtangXiong: v }))}
				{XINGSHI_TABLES.mingtang4.map((y)=>check(y.name, (xs.mingtang4 || []).indexOf(y.name) >= 0, (v)=>setXs({ ...xs, mingtang4: flip(xs.mingtang4, y.name, v) }), `mt4-${y.name}`))}
				{check('明堂倾泻倒侧', xs.mingtangQingxie, (v)=>setXs({ ...xs, mingtangQingxie: v }))}
			</>, 'mingtang') : null}
			{nine ? sec('龙虎', <>
				{sel('龙虎形态', xs.longhuXing || '', optsOf(XINGSHI_TABLES.longhuDuan, (x)=>({ value: x.xing, label: `${x.xing}→${x.duan}` })), (v)=>setXs({ ...xs, longhuXing: v }))}
				{sel('龙虎六忌', (xs.longhu6ji || [])[0] || '', optsOf(XINGSHI_TABLES.longhu6ji, (x)=>({ value: x, label: x })), (v)=>setXs({ ...xs, longhu6ji: v ? [v] : [] }))}
				{check('缺了一边，但有水绕、水归补上', xs.longhuBuchang, (v)=>setXs({ ...xs, longhuBuchang: v }))}
			</>, 'longhu') : null}
			{nine ? sec('水口', <>
				{sel('水口五砂', xs.shuikouSha || '', optsOf(XINGSHI_TABLES.shuikou5, (x)=>({ value: x.name, label: x.name })), (v)=>setXs({ ...xs, shuikouSha: v }))}
				{XINGSHI_TABLES.shuikou3guan.map((g)=>check(g, (xs.shuikouGuan || []).indexOf(g) >= 0, (v)=>setXs({ ...xs, shuikouGuan: flip(xs.shuikouGuan, g, v) }), `sk3-${g}`))}
				{segField('水口关锁', tri(xs.shuikouLock), three('紧闭', '旷荡'), (v)=>setXs({ ...xs, shuikouLock: un(v) }))}
			</>, 'shuikou') : null}
			{nine ? sec('穴证', XINGSHI_TABLES.zhengXue13.map((z)=>check(z.name, (xs.zhengXue13 || []).indexOf(z.key) >= 0, (v)=>setXs({ ...xs, zhengXue13: flip(xs.zhengXue13, z.key, v) }), `zx13-${z.key}`)), 'taiji') : null}
		</>);
	}
	function flip(list, k, on) {
		const cur = new Set(list || []);
		if (on) { cur.add(k); } else { cur.delete(k); }
		return Array.from(cur);
	}

	function renderLuopanParams() {
		const CITY_OPTS = [{ value: '', label: '不选' }].concat(
			Object.keys(DECLINATION_TABLE).reduce((acc, prov)=>acc.concat(
				DECLINATION_TABLE[prov].map(([c, d])=>({ value: c, label: `${declinationProv(prov, c)}·${c} ${d > 0 ? '西偏' : '东偏'}${Math.abs(d)}°` }))), []));
		const TRI = (on, off)=>[{ value: 'y', label: on }, { value: 'na', label: '没定' }, { value: 'n', label: off }];
		const triVal = (v)=>(v === true ? 'y' : (v === false ? 'n' : 'na'));
		const triSet = (k)=>(v)=>setLp({ ...lp, [k]: v === 'y' ? true : (v === 'n' ? false : null) });
		return (<>
			{sec('罗盘', <>
				{sel('盘式', lp.panType, LUOPAN_TYPES.map((t)=>({ value: t.key, label: t.name })), (v)=>setLp({ ...lp, panType: v }))}
				{numField('指针度数', lp.deg, (v)=>turnTo(Number(v) || 0), { min: 0, max: 360, step: 0.1 }, 'lpDeg')}
				{E.follow.lp ? null : <button type="button" className="fsd-link is-line" onClick={()=>setFollow({ lp: true })}>{`指针转回坐山${view.zuo}`}</button>}
			</>, 'opt', false, 'school')}
			{sec('盘上画哪几层', <>
				<div className="fsd-quad" role="group" aria-label="盘上画哪几层">
					{LUOPAN_LAYER_OPTS.map((l)=>(
						<button key={l.key} type="button" title={l.label} aria-pressed={lp.layers.indexOf(l.key) >= 0} className={`fsd-chip${lp.layers.indexOf(l.key) >= 0 ? ' is-on' : ''}`} onClick={()=>toggleLayer(l.key)}>{l.label.split('·')[0].trim()}</button>
					))}
				</div>
				<div className="fsd-under">
					<button type="button" className="fsd-link" onClick={()=>setLp({ ...lp, layers: LUOPAN_LAYERS.map((l)=>l.key) })}>全部画上</button>
					<button type="button" className="fsd-link" onClick={()=>setLp({ ...lp, layers: LUOPAN_DEFAULT_LAYERS })}>只画三针</button>
				</div>
			</>, 'layers', false, 'display')}
			{sec('兼线能不能立', <>
				{sel('兼到哪座山', lp.jianShan, [{ value: '', label: '不查' }, ...SHAN_OPTS], (v)=>setLp({ ...lp, jianShan: v }))}
				{lp.jianShan ? numField('兼几度', lp.jianDeg, (v)=>setLp({ ...lp, jianDeg: Math.max(0, Math.min(15, Number(v) || 0)) }), { min: 0, max: 15, step: 0.5 }) : null}
				{lp.jianShan ? segField('照哪一派', lp.jianSchool, [{ value: 'xuankong', label: '玄空' }, { value: 'sanhe', label: '三合' }], (v)=>setLp({ ...lp, jianSchool: v })) : null}
			</>, 'jian', true)}
			{sec('地图方位换成罗盘度数', <>
				{numField('真方位角', lp.trueDeg, (v)=>setLp({ ...lp, trueDeg: v }), { min: 0, max: 360, step: 0.01, placeholder: '地图上量到的度数' })}
				{sel('所在城市', lp.city, CITY_OPTS, (v)=>setLp({ ...lp, city: v || '' }), 'city', 'city', { showSearch: true, filterOption: scriptFilterBy() })}
				{segField('磁偏角的正负', lp.decSource, [{ value: 'book', label: '西偏为正' }, { value: 'wmm', label: '东偏为正' }], (v)=>setLp({ ...lp, decSource: v }))}
			</>, 'mag', true, 'global')}
			{sec('不知道哪边是向', <>
				{segField('房子', lp.isDanyuan ? 'dy' : 'du', [{ value: 'du', label: '独门独院' }, { value: 'dy', label: '单元住宅' }], (v)=>setLp({ ...lp, isDanyuan: v === 'dy' }))}
				{lp.isDanyuan ? (<>
					{segField('采光面与外面空旷面', triVal(lp.innerOuterMatch), TRI('一致', '不一致'), triSet('innerOuterMatch'))}
					{segField('外面的气场明显更强', triVal(lp.outerStrong), TRI('是', '否'), triSet('outerStrong'))}
				</>) : (<>
					{segField('前方有真水（江河湖塘）', triVal(lp.hasWater), TRI('有', '无'), triSet('hasWater'))}
					{segField('前方有明堂（广场、街道、公园）', triVal(lp.hasMingtang), TRI('有', '无'), triSet('hasMingtang'))}
					{lp.hasMingtang === true ? segField('那一方明显胜过其他三方，又开大窗', triVal(lp.mingtangDominant), TRI('是', '否'), triSet('mingtangDominant')) : null}
					{segField('四面形势', triVal(lp.fourSidesSimilar), TRI('相当', '不相当'), triSet('fourSidesSimilar'))}
				</>)}
			</>, 'which', true, 'help')}
		</>);
	}
	// 罗盘指针:用户自己转过就不再跟着坐山
	function turnTo(d) {
		const deg = Math.round((((d % 360) + 360) % 360) * 100) / 100;
		change((cur)=>({ ...cur, params: { ...cur.params, lp: { ...cur.params.lp, deg }, follow: { ...(cur.params.follow || {}), lp: false } } }));
	}

	// 门派联动：仅「中州 ⇒ 五黄两元八运」一条（古籍明载）；替星方案与兼向度界始终独立、不随门派暗改。
	function pickXkSchool(v) {
		const s = XUANKONG_SCHOOLS.find((x)=>x.key === v);
		const auto = s && s.auto ? s.auto : null;
		setXkDeep({ ...xkDeep, school: v, ...(auto && auto.wuHuangSplit ? { wuHuangSplit: auto.wuHuangSplit } : null) });
	}
	function toggleLayer(key) {
		const cur = new Set(lp.layers);
		if (cur.has(key)) { cur.delete(key); } else { cur.add(key); }
		setLp({ ...lp, layers: LUOPAN_LAYERS.filter((l)=>cur.has(l.key)).map((l)=>l.key) });
	}
	function toggleZheng(key, on) { setXs({ ...xs, zhengXue: flip(xs.zhengXue, key, on) }); }

	// ── 中栏:没有九宫的几法 ───────────────────────────────────
	function renderChart() {
		if (impl) { return <FreeStage>{(box)=><impl.Chart result={result} p={regP} patch={regPatch} chartBox={box} />}</FreeStage>; }
		const fit = (box, node)=><div className="fsd-fit" style={{ width: Math.max(420, Math.min(720, box.w || 640, box.h || 640)) }}>{node}</div>;
		// 二十四山环与九宫盘用同一个朝向开关:上南下北 / 上北下南 / 向首在上
		const turn = D.view.orient === 'north' ? 0 : (D.view.orient === 'xiang' ? -SHAN_CENTER_DEG[view.xiang] : 180);
		const orientBar = <XQSegmented aria-label="盘的朝向" value={D.view.orient} options={ORIENTS} onChange={(e)=>setView({ orient: e.target.value })} />;
		if (school === 'sanhe') {
			const hasDeg = sanheDeep.zuoDeg !== '' && !Number.isNaN(Number(sanheDeep.zuoDeg));
			return <FreeStage bar={orientBar}>{(box)=>(<div className="horosa-fengshui-chart-stack">{fit(box, <TwentyFourShanRing ring={result.ring} zuoShan={view.zuo} xiangShan={view.xiang} size={700} turn={turn} />)}
				{hasDeg ? <><h3 className="fsd-stage-sub">坐山这一度的线法</h3>{fit(box, <XianfaRing deg={Number(sanheDeep.zuoDeg)} size={560} />)}</> : null}</div>)}</FreeStage>;
		}
		if (school === 'jingyin') {
			return <FreeStage bar={orientBar}>{(box)=>fit(box, <TwentyFourShanRing turn={turn} ring={null} zuoShan={result.items[0].shan} xiangShan={result.items[1].shan} waterShan={result.items[2].shan} names={['龙', '向', '水']} size={700} />)}</FreeStage>;
		}
		if (school === 'dagua') {
			// 有度数走圆图（管「落在哪」），否则走并列双卦（管「看清爻象」）。
			const pair = <SixtyFourGuaRing xiang={result.xiang} zuo={result.zuo} zheng={result.zheng} ling={result.ling} flags={result.flags} size={620} />;
			return <FreeStage>{(box)=>(result.degInfo ? (<div className="horosa-fengshui-chart-stack">{fit(box, <SixtyFourGuaCircle deg={result.deg} heShiOf={result.zuo ? result.zuo.name : null} size={620} />)}<h3 className="fsd-stage-sub">向卦与坐卦</h3>{fit(box, pair)}</div>) : fit(box, pair))}</FreeStage>;
		}
		if (school === 'xingshi') {
			const rows = [{ k: '龙', v: result.long }, { k: '穴', v: result.xue }, { k: '砂', v: result.sha }, { k: '水', v: result.shui }, { k: '向', v: result.xiang }]
				.concat(result.scoreMode === 'nine' ? [{ k: '明堂', v: result.mingtang }, { k: '龙虎', v: result.longhu }, { k: '水口', v: result.shuikou }, { k: '穴证', v: result.taiji }] : []);
			return <FreeStage><ScoreStrip items={rows.map((r)=>({ k: r.k, score: r.v.score, jx: r.v.jx }))} /><XingshiFormGallery sel={xs} onPick={(f, v)=>setXs({ ...xs, [f]: v })} /></FreeStage>;
		}
		if (school === 'luopan') {
			// 🔴 用 effLayers（盘式过滤后）而非 lp.layers：三元盘没有人盘中针 / 天盘缝针廿四山,也没有七十二龙 / 一百二十龙 / 六十龙分金 —— 切档时盘面上这些层必须真的消失。
			return <FreeStage bar={<><XQButton size="small" onClick={()=>setHouse({ deg: Math.round((result.deg + 180) % 360 * 100) / 100 })}>把这个度数记成坐山</XQButton>
				{E.follow.lp ? null : <XQButton size="small" variant="ghost" onClick={()=>setFollow({ lp: true })}>转回坐山</XQButton>}</>}>
				{(box)=><LuopanDial deg={result.deg} zuoShan={lp.zuoShan} xiangShan={lp.xiangShan} layers={result.effLayers} size={Math.max(440 + Math.max(0, result.effLayers.length - 5) * 24, Math.floor(Math.min(box.w || 720, box.h || 720)) - 4)} onDegChange={turnTo} />}
			</FreeStage>;
		}
		return null;
	}

	// ── 右栏「这一宫」───────────────────────────────────────────
	function renderPalace(g) {
		if (impl) { return impl.Palace ? impl.Palace({ result, gong: g, ui: readingUi, p: regP, patch: regPatch }) : null; }
		const of = (list)=>(list || []).find((x)=>x.gong === g);
		const star = (n)=>(n ? `${n} ${ZIBAI_STAR[n] || ''}` : '');
		if (school === 'xuankong') {
			const p = of(result.palaces); if (!p) { return null; }
			const ss = result.shousha && of(result.shousha.rows);
			const hui = (result.yearHui || []).filter((h)=>h.gong === g), hui2 = (result.monthHui || []).filter((h)=>h.gong === g);
			const said = duanyuByPan(result.palaces).filter((h)=>h.gong === g);
			return (<>
				{card('三盘的星', <>
					{row('山星', `${star(p.shan)}，${p.shanTime}`, p.shanTime === '失令' ? '' : 'good')}
					{row('向星', `${star(p.xiang)}，${p.xiangTime}`, p.xiangTime === '失令' ? '' : 'good')}
					{row('运星', star(p.yun))}
					{result.yearPan ? row('流年星', star(result.yearPan[g])) : null}
					{result.monthPan ? row('流月星', star(result.monthPan[g])) : null}
				</>)}
				{card('山向两星同宫', <>{row('断', p.combo.note, p.combo.badge)}</>)}
				{hui.length || hui2.length ? card('今年这个月', hui.concat(hui2).map((h, i)=>row('遇到', h.warn, h.jx, `h${i}`))) : null}
				{ss ? card('收山出煞', ss.hits.map((h, i)=>row(h.ok ? '合' : '违', h.text, h.ok ? 'good' : 'bad', `s${i}`))) : null}
				{said.length ? card('赋文里说到这一宫', said[0].hits.map((d)=>quote(d.text, `《${d.src}》`, '', `${d.src}-${d.no}`))) : null}
			</>);
		}
		if (school === 'zibai') {
			const at = (label, list)=>{ const p = of(list); return p ? row(label, `${p.starName}`, p.jx, label) : null; };
			const p = of(result.yearPalaces); if (!p) { return null; }
			return (<>
				{card('到这一方的星', <>{at('年星', result.yearPalaces)}{at('月星', result.monthPalaces)}{at('日星', result.dayPalaces)}{at('时星', result.hourPalaces)}</>)}
				{p.meaning ? card(p.meaning.name, <>{row('五行', p.meaning.wuxing)}{row('当令主', p.meaning.good, 'good')}{row('失令主', p.meaning.bad, 'bad')}</>) : null}
			</>);
		}
		if (school === 'bazhai') {
			const p = of(result.palaces); const six = of(result.liushi); if (!p) { return null; }
			const here = [['大门', bazhaiDeep.doorGua], ['主卧', bazhaiDeep.mainGua], ['灶', bazhaiDeep.stoveGua]].filter((x)=>x[1] === p.gua).map((x)=>x[0]);
			return card(`${p.name}（${p.star}）`, <>{row('等第', p.rank, p.jx)}{row('主', p.desc)}{six ? row('宜放', six.advice) : null}{here.length ? row('现在是', here.join('、')) : null}</>);
		}
		if (school === 'mingli') {
			const p = of(result.fangwei); if (!p) { return null; }
			return card(p.star, <>{row('等第', p.rank, p.jx)}{row('主', p.desc)}</>);
		}
		if (school === 'jinsuo') {
			const p = of(result.palaces); if (!p) { return null; }
			const rows = result.duanjue ? result.duanjue.rows.filter((r)=>HOUTIAN_POS[(JINSUO_GUA_SHANS.find((x)=>x[1].indexOf(r.shan) >= 0) || [])[0]] === g) : [];
			const mine = JINSUO_GUA_SHANS.find((x)=>HOUTIAN_POS[x[0]] === g);
			return (<>
				{card('得位没有', <>{row('这一方要', p.needLabel)}{row('现在', p.desc, p.deWei ? 'good' : (p.actual === 'flat' ? '' : 'bad'))}{p.remedy ? row('化解', p.remedy) : null}</>)}
				{p.yingqi ? card('应期', <>{row('现在', p.yingqi.text, p.yingqi.jx === 'neutral' ? '' : p.yingqi.jx)}{p.yingqi.nextYears.length ? row('本星回宫', p.yingqi.nextYears.join('、')) : null}</>) : null}
				{rows.length ? card('逐山断诀', rows.map((r)=>row(`${r.shan} · ${r.actual === 'water' ? '水' : '砂'}`, r.text, r.deWei ? 'good' : 'bad', r.shan))) : null}
				{jsDeep.gran === 'shan24' && mine ? card('这一宫的三山', <div className="fsd-fields">{mine[1].map((sn)=>shanRow(sn))}</div>) : null}
			</>);
		}
		if (school === 'qiankun') {
			const list = result.positions.filter((p)=>p.pos === g);
			return list.length ? list.map((p)=>card(p.name, <>{row('主', p.role)}{row('现在', p.result, p.jx)}</>)) : card('这一方', <>{row('水位', '九个水位都不在这一方')}</>);
		}
		if (school === 'fuxing') {
			const p = of(result.palaces); if (!p) { return null; }
			return card(`${p.star}（${p.youxing}）`, <>{row('吉凶', p.jx === 'good' ? '吉星' : '凶星', p.jx)}{row('现在', p.result, p.verdictJx)}</>);
		}
		if (school === 'liufa') {
			const lz = (result.items[0] || {}).extra || {};
			const p = of(((result.items[3] || {}).extra || {}).list); if (!p) { return null; }
			return card(`${p.stage}气`, <>{row('意思', p.desc, p.jx)}{g === lz.zhengGong ? row('零正', '正神方，宜山、宜实、宜高') : null}{g === lz.lingGong ? row('零正', '零神方，宜水、宜虚、宜低') : null}</>);
		}
		if (school === 'zeri') {
			const yg = result.yg;
			const gods = (yg.twelveGods || []).filter((x)=>x.gong === g);
			return (<>
				{card('本年犯不犯', <>
					{yg.suipo.gong === g ? row('岁破', yg.suipo.note, 'bad') : null}
					{yg.wuHuang && yg.wuHuang.gong === g ? row('年五黄', yg.wuHuang.note, 'bad') : null}
					{yg.sansha.list.filter((s)=>s.gong === g).map((s)=>row(s.name, `${yg.sansha.ju}三煞在${s.zhi}，${yg.sansha.note}`, 'bad'))}
					{yg.taisui.gong === g ? row('太岁', yg.taisui.note) : null}
					{yg.jiDongGongs.indexOf(g) < 0 && yg.taisui.gong !== g ? row('本年', '不犯岁破、三煞、年五黄', 'good') : null}
				</>)}
				{gods.length ? card('太岁十二神', gods.map((x)=>row(x.name, `在${x.zhi}`, x.jx === 'caution' ? '' : x.jx, `${x.name}-${x.zhi}`))) : null}
			</>);
		}
		return null;
	}

	// ── 右栏「全盘」与「依据」(card / note 的末一项给 'basis' 就归「依据」)────────
	function renderPanel() {
		// p/patch 亦传右栏：几何自动检测之「采纳此条」须能回写勾选（其余派忽略即可）。
		if (impl) { return impl.Panel({ result, ui: readingUi, p: regP, patch: regPatch }); }
		if (school === 'xuankong') { return renderXuankongPanel(); }
		if (school === 'sanhe') { return renderSanhePanel(); }
		if (school === 'zibai') { return renderZibaiPanel(); }
		if (school === 'bazhai') { return renderBazhaiPanel(); }
		if (school === 'qiankun') { return renderQiankunPanel(); }
		if (school === 'jinsuo') { return renderJinsuoPanel(); }
		if (school === 'fuxing') {
			return (<>{card('八方九星', result.palaces.map((p)=>row(`${DIR_ROWS[p.gua]} ${p.star}`, p.result, p.verdictJx !== 'neutral' ? p.verdictJx : p.jx, `fx-${p.gong}`, undefined, p.gong)))}
				{note(result.note, 'basis')}</>);
		}
		if (school === 'jingyin') {
			return (<>{card('净阴净阳', <>{result.items.map((it)=>row(it.key, `${it.shan}（${it.yy || '—'}）`, '', `jy-${it.key}`))}{row('判定', result.verdict.text, result.verdict.jx)}</>)}
				{result.liuxiu ? card('六秀催官', <>{row(result.liuxiu.list.join('、'), result.liuxiu.text, 'good')}</>) : null}
				{note(result.note, 'basis')}</>);
		}
		if (school === 'dagua') { return renderDaguaPanel(); }
		if (school === 'xingshi') { return renderXingshiPanel(); }
		if (school === 'zeri') { return renderZeriPanel(); }
		if (school === 'luopan') { return renderLuopanPanel(); }
		if (school === 'liufa') {
			return (<>
				{card('六法合参', <>{result.items.map((it)=>row(it.name, it.verdict, it.jx === 'neutral' ? '' : it.jx))}{row('综断', result.summary.text, result.summary.jx)}</>)}
				{result.items.filter((it)=>it.detail).map((it)=>card(it.name, note(it.detail), 'basis'))}
				{note(result.note, 'basis')}
			</>);
		}
		if (school === 'mingli') {
			const m = result.ming; const z = result.zhai; const mt = result.match;
			return (<>
				{card('人和宅', <>{row('东西四组', mt.groupText, mt.sameGroup ? 'good' : 'bad')}
					{mt.star ? row('宅对命', `${mt.star.name}·${mt.star.rank}`, mt.star.jx) : null}
					{mt.wuxing ? row('五行生克', `${mt.wuxing.label}——${mt.wuxing.text}`, mt.wuxing.jx) : null}
					{row('综断', mt.verdict.text, mt.verdict.jx)}</>)}
				{card('命主', <>{row('命卦', `${m.gua}（${m.group}·${m.ganzhi}年）`)}{row('五行', `${m.wuxing}（河图 ${m.hetu}）`)}{row('宜居宜用', m.yiJu)}{row('喜忌', m.xiYong)}</>)}
				{card('宅', <>{row('宅坐卦', `${z.zuoGua}（${z.dir}·${z.group}）`)}{row('五行', z.wuxing)}</>)}
				{card('四吉方', result.jiFang.map((f)=>row(`${DIR_ROWS[f.gua]} ${f.star}`, `${f.rank}·${f.desc}`, 'good', `j-${f.gong}`, undefined, f.gong)))}
				{card('四凶方', result.xiongFang.map((f)=>row(`${DIR_ROWS[f.gua]} ${f.star}`, `${f.rank}·${f.desc}`, 'bad', `x-${f.gong}`, undefined, f.gong)))}
				{note(result.note, 'basis')}
			</>);
		}
		return null;
	}

	function renderJinsuoPanel() {
		const dj = result.duanjue;
		return (<>{card(`得位 ${result.deCount}/8 · ${result.score} 分`, result.palaces.map((p)=>row(`${DIR_ROWS[p.gua]} ${p.gua}`, p.desc, p.deWei ? 'good' : (p.actual === 'flat' ? '' : 'bad'), `d-${p.gong}`, undefined, p.gong)))}
			{result.mixedGuas && result.mixedGuas.length ? note(`三山参差之宫作未定：${result.mixedGuas.join('、')}（本法以宫论得位，一宫内砂水并见者不臆断）`) : null}
			{dj ? card('断诀（二十四山）', <>
				{dj.rows.map((r)=>row(`${r.shan} · ${r.actual === 'water' ? '水' : '砂'}${r.fang ? ` · ${r.fang}` : ''}`, r.text, r.deWei ? 'good' : 'bad', `jd-${r.shan}`))}
				{dj.rows.filter((r)=>r.conds.length).map((r)=>row(`${r.shan}·待验`, r.conds.map((c)=>`若${c.cond}则${c.text}`).join('；'), '', `jc-${r.shan}`))}
			</>) : null}
			{dj && dj.gongQuan.length ? card('本宫全砂／全水', dj.gongQuan.map((g)=>row(
				`${g.gua}宫 · 全${g.side === 'shui' ? '水' : '砂'}`, g.text + (g.extraFired ? `；（${g.extraFired.cond}）${g.extraFired.text}` : ''), '', `jq-${g.gua}-${g.side}`))) : null}
			{dj && dj.kuaGong.length ? card('跨宫组合', dj.kuaGong.map((k, i)=>row(`${k.guas.join('、')} · ${k.side === 'shui' ? '水' : '砂'}`, k.text, '', `jk-${i}`))) : null}
			{result.remedies.length ? card('化解', result.remedies.map((r, i)=>row(`化解${i + 1}`, r))) : null}
			{result.palaces.some((p)=>p.yingqi) ? card(`应期（${yunName(result.yun)} · ${result.year}年）`, <>
				{result.palaces.map((p)=>row(`${DIR_ROWS[p.gua]} ${p.gua}`, p.yingqi.text, p.yingqi.jx === 'neutral' ? '' : p.yingqi.jx, `yq-${p.gong}`, undefined, p.gong))}
				{result.palaces.filter((p)=>p.yingqi.nextYears.length).slice(0, 1).map((p)=>row('本星回宫', `${p.gua}方 ${p.yingqi.nextYears.join('、')}（九年一循环，余方类推）`))}
			</>) : null}
			{note(result.note, 'basis')}
			{dj ? note(dj.note, 'basis') : null}</>);
	}

	function renderLuopanPanel() {
		const r = result;
		const g = r.gua64;
		const zuoDeg = SHAN_CENTER_DEG[r.zuoShan]; const xiangDeg = SHAN_CENTER_DEG[r.xiangShan];
		const fmtRange = (d)=>(d === undefined ? '—' : `${((d - 7.5) + 360) % 360}°–${(d + 7.5) % 360}°`);
		return (<>
			{card('三针', <>
				{r.needles.map((n)=>row(n.name, `${n.shan}山`, n.key === 'zheng' ? 'good' : ''))}
				{row('卦宫', r.gongName || '—')}
				{row('三元龙', `${r.yuanlong || '—'}元 · ${r.yinyang || '—'}`)}
				{row('净阴净阳', r.jingYinYang || '—')}
			</>)}
			{card('线法三层', <>
				{row('穿山七十二龙', `${r.chuanshan.ganzhi} · ${r.chuanshan.positional}`, r.chuanshan.jx)}
				{row('透地六十龙', `${r.toudi.ganzhi}${r.toudi.nayin ? ` · ${r.toudi.nayin.name}` : ''}${r.toudi.kong ? ' · 空亡' : ''}`, r.toudi.jx)}
				{row('百二十分金', `${r.fenjin.ganzhi} · ${r.fenjin.positional}`, r.fenjin.jx)}
			</>)}
			{card('卦爻与宿度', <>
				{row('六十四卦', `${g.gua}（${g.sector}宫）· ${g.yao}爻`)}
				{row('入卦度', `${g.degInGua.toFixed(3)}°`)}
				{r.xiu ? row('二十八宿', `${r.xiu.name}宿（${r.xiu.xiang}）`, r.xiu.jx) : null}
			</>)}
			{card('坐向', <>
				{row('坐山', `${r.zuoShan}（${fmtRange(zuoDeg)}）`)}
				{row('向首', `${r.xiangShan}（${fmtRange(xiangDeg)}）`)}
			</>)}
			{r.jian ? card(`坐${r.jian.zuoShan}兼${r.jian.jianShan} ${r.jian.jianDeg}°，能不能立`, <>
				{row('结论', r.jian.verdict.text, r.jian.verdict.jx)}
				{r.jian.items.map((x)=>row(x.name, x.text, x.ok ? 'good' : 'bad', `jc-${x.key}`))}
				{note(r.jian.note)}
			</>) : null}
			{r.magnetic ? card('磁偏角换算', <>
				{row('结论', r.magnetic.verdict.text, r.magnetic.verdict.jx)}
				{r.magnetic.dec != null ? row('取值', `${r.magnetic.prov ? `${r.magnetic.prov}·` : ''}${r.magnetic.city || '—'} ${r.magnetic.dec}°（${r.magnetic.applyNote}）`) : null}
				{note(r.magnetic.signNote)}
				{note(r.magnetic.epochNote)}
			</>) : null}
			{r.panxiang.verdict ? card('哪边是向', <>
				{row('结论', r.panxiang.verdict.text, r.panxiang.verdict.jx)}
				{r.panxiang.steps.map((x, i)=>row(x.name, x.text, x.jx || '', `px-${i}`))}
			</>) : null}
			{r.fenjinPick ? card(`分金择优（${r.fenjinPick.shan}山 · 百二十分金）`, <>
				{row('结论', r.fenjinPick.verdict.text, r.fenjinPick.verdict.jx)}
				{r.fenjinPick.best ? row('首选', `${r.fenjinPick.best.ganzhi}（中线 ${r.fenjinPick.best.degMid.toFixed(2)}°，距山心最近）`, 'good') : null}
				{r.fenjinPick.rows.map((x)=>row(`${x.ganzhi} ${x.deg0.toFixed(1)}°–${x.deg1.toFixed(1)}°`,
					`${x.why}；${x.positional}`, x.usable ? 'good' : 'bad', `fp-${x.idx}`))}
				{note(r.fenjinPick.rule)}
			</>) : null}
			{r.chuanshanPick ? card(`穿山七十二龙择优（${r.chuanshanPick.shan}山）`, <>
				{row('结论', r.chuanshanPick.verdict.text, r.chuanshanPick.verdict.jx)}
				{r.chuanshanPick.rows.map((x)=>row(`${x.ganzhi} ${x.deg0.toFixed(1)}°–${x.deg1.toFixed(1)}°`,
					`${x.why}；${x.positional}`, x.usable ? 'good' : 'bad', `cp-${x.idx}`))}
				{note(r.chuanshanPick.rule)}
			</>) : null}

			{r.panTypeMeta ? card(`盘式：${r.panTypeMeta.name}`, <>
				{row('特征', r.panTypeMeta.feature)}
				{r.panTypeMeta.note ? row('取法', r.panTypeMeta.note) : null}
				{r.droppedLayers.length
					? row('这种盘没有', r.droppedLayers.map((k)=>(LUOPAN_LAYER_OPTS.find((l)=>l.key === k) || {}).label || k).join('、'))
					: null}
				{Object.keys(r.paiNeedle).map((k)=>row(SCHOOL_CN[k] || k, r.paiNeedle[k].label, '', `pn-${k}`))}
				{note(r.panTypeNote)}
			</>, 'basis') : null}
			{card('立向的道理', <>
				{row('要旨', r.lixiang.tiyong)}
				{r.lixiang.steps.map((x)=>row(x.name, x.text, '', `lx-${x.key}`))}
				{row('三元龙相兼', r.lixiang.jianRules.map((x)=>x.text).join('；'))}
				{r.lixiang.jianDegRules.map((x)=>row(x.school === 'sanhe' ? '三合度界' : '玄空度界', x.text, '', `ld-${x.school}`))}
				{note(r.lixiang.importance)}
			</>, 'basis')}
			{card('怎么判哪边是向', <>
				{r.panxiang.verdict ? null : r.panxiang.steps.map((x, i)=>row(x.name, x.text, x.jx || '', `px-${i}`))}
				{r.panxiang.concepts.map((c)=>row(c.name, c.text, '', `pc-${c.key}`))}
				{note(r.panxiang.conceptNote)}
			</>, 'basis')}
			{card('在哪里下罗盘', <>
				{r.xiaLuopan.nei.map((x)=>row(`内六事·${x.scene}`, x.how, '', `xn-${x.key}`))}
				{r.xiaLuopan.wai.map((x)=>row(`外六事·${x.scene}`, x.how, '', `xw-${x.key}`))}
				{note(r.xiaLuopan.note)}
			</>, 'basis')}
			{card('罗盘使用要求', r.useRules.map((x)=>row(LUOPAN_RULE_LABEL[x.key] || '要求', x.text, LUOPAN_RULE_JX[x.key] || '', `ur-${x.key}`)), 'basis')}
			{card('三针分工', note('正针（地盘）格龙立向、中针（人盘）退半山消砂、缝针（天盘）进半山纳水；三合盘三针俱全，三元盘以正针配六十四卦层为主。'), 'basis')}
			{card('廿四天星（三吉六秀八贵）', <>
				{Object.keys(r.tianxing.ji).map((k)=>row(r.tianxing.ji[k].name, r.tianxing.ji[k].shans.join('、') + ' 山', 'good', `tx-${k}`))}
				{row('八贵合计', r.tianxing.baGui.join('、') + ' 八山所配天星特别吉利', 'good')}
				{row('用法', r.tianxing.use)}
				{note(r.tianxing.note)}
			</>, 'basis')}
			{card('地母翻卦九星（坐山九星）', <>
				{row('九星', r.dimu9.stars.join('·'))}
				{note(r.dimu9.note)}
			</>, 'basis')}
			{card('易盘内容（三元盘）', <>
				{r.yipan.map((y)=>row(y.name, y.text, '', `yp-${y.key}`))}
				{note(r.yao384Note)}
			</>, 'basis')}
			{card('罗盘构成', r.parts.map((x)=>row(x.name, x.text, '', `pt-${x.key}`)), 'basis')}
			{card('八煞黄泉盘', note(r.huangquanNote), 'basis')}
			{card('廿四节气两式', note(r.jieqiNote), 'basis')}
			{note('二十八宿层按四象七宿等分示意，非周天盈缩实度。', 'basis')}
		</>);
	}

	function renderXuankongPanel() {
		const ss = result.shousha;
		const wuG = result.monthPan ? [1, 2, 3, 4, 5, 6, 7, 8, 9].find((g)=>result.monthPan[g] === 5) : null;
		const nameOf = (g)=>(g === 5 ? '中宫' : `${DIR_ROWS[GONG_GUA[g]]}方`);
		const hits = duanyuByPan(result.palaces);
		return (<>
			{card('格局', <>
				{row('坐向', `坐${result.zuoShan}向${result.xiangShan}`)}
				{result.jianInfo ? row('兼向', result.jianInfo.mode, result.jianInfo.kong ? 'bad' : '') : null}
				{row('起星', `${result.method}起星${result.jian && result.sameAsXiaGua ? '。与下卦起星相同' : ''}`)}
				{row('格局', result.ge, result.ge.indexOf('旺山旺向') >= 0 ? 'good' : (result.ge.indexOf('上山下水') >= 0 ? 'bad' : ''))}
				{row('正神', `${result.zhengShen.name}，宜山宜实`)}
				{row('零神', `${result.lingShen.name}，宜水宜虚`)}
				{result.wuHuang ? row('本运元属', result.wuHuang.text) : null}
			</>)}
			{result.flags.length ? card('结构', result.flags.map((f)=>row(f.label, f.nature === 'good' ? '吉' : (f.nature === 'mild' ? '吉（假打劫·力缓）' : '凶'), f.nature))) : null}
			{result.gate && result.gate.available ? card('城门诀', <>
				{result.gate.zheng ? row('正城门', `${result.gate.zheng.name}（向星${result.gate.zheng.xiangStar}·${result.gate.zheng.heShi ? '合十' : '旺'}）`, 'good', undefined, undefined, result.gate.zheng.gong) : null}
				{result.gate.fu ? row('副城门', `${result.gate.fu.name}（向星${result.gate.fu.xiangStar}）`, 'good', undefined, undefined, result.gate.fu.gong) : null}
			</>) : null}
			{ss ? card('收山出煞', <>
				{row('结论', ss.verdict.text, ss.verdict.jx === 'neutral' ? '' : ss.verdict.jx)}
				{ss.rows.map((r)=>row(nameOf(r.gong), r.hits.map((h)=>`${h.ok ? '合' : '违'}：${h.text}`).join('；'), r.badN === 0 ? 'good' : (r.okN === 0 ? 'bad' : ''), `ss-${r.gong}`, undefined, r.gong))}
			</>) : null}
			{card('山向两星，逐宫看', result.palaces.map((p)=>row(`${nameOf(p.gong)} ${p.shan}·${p.xiang}`, p.combo.note, p.combo.badge, `sx-${p.gong}`, undefined, p.gong)))}
			{result.yearHui && result.yearHui.length ? card('流年会断', result.yearHui.map((h, i)=>row(nameOf(h.gong), h.warn, h.jx, `yh-${i}`, undefined, h.gong))) : null}
			{result.monthPan ? card('流月飞星', <>{row('月入中', `${result.monthPan[5]} ${ZIBAI_STAR[result.monthPan[5]]}`)}{row('向首月星', `${result.monthPan[result.gXiang]} ${ZIBAI_STAR[result.monthPan[result.gXiang]]}`)}{wuG ? row('月五黄', `${nameOf(wuG)}，忌动`, 'bad') : null}</>) : null}
			{hits.length ? hits.map((h)=>card(`${nameOf(h.gong)}　山${h.stars[0]} 向${h.stars[1]} 运${h.stars[2]}`, h.hits.map((d)=>quote(d.text, `《${d.src}》`, '', `${d.src}-${d.no}`)), 'basis'))
				: card('赋文', <>{row('本盘', '本盘诸宫之星卦，赋文中未见明写者——不臆断')}</>, 'basis')}
			{card('这样排是照哪一家', <>
				{row('门派', result.school ? result.school.name : '—')}
				{result.school && result.school.focus && result.school.focus.length ? row('看重', result.school.focus.join('、')) : null}
				{row('替星', (TIVAR_OPTS.find((o)=>o.value === result.tiVariant) || {}).label || result.tiVariant)}
				{row('替卦度界', `出中 ${result.jianBoundary}°`)}
				{row('五黄分运', result.wuHuangSplit === 'liangyuan' ? '两元八运（五黄分属二·八）' : '下卦运（五运自成一运）')}
				{result.school && result.school.desc ? note(result.school.desc) : null}
				{note(`${JIAN_BOUNDARY_NOTE}替星方案与度界彼此独立，可任意组合。`)}
				{ss ? note(ss.note) : null}
			</>, 'basis')}
			{card(`赋文出处（共 ${XUANKONG_DUANYU.length} 条）`, <>
				{DUANYU_SOURCES.map((x)=>row(x.name, x.note, '', `ds-${x.key}`))}
				{note(DUANYU_INDEX_NOTE)}
				{note(DUANYU_MISSING_NOTE)}
			</>, 'basis')}
		</>);
	}

	function renderSanhePanel() {
		const autoXf = !sanheDeep.xiangFaType;
		const cur = result.shuiFa13Cur, sf = result.shuiFa13;
		const hq = huangquanOf(GONG_GUA[view.gZuo], [view.xiang]);   // 这座宅自己的坐向;宜立的向另列
		return (<>
			{card('定局', <>
				{row('水口', `${result.shuiKou}（${result.ju || '未定'}）`)}
				{result.xiangFa ? row('宜立', `${result.xiangFa.shuangshan || ''}向，${result.xiangFa.type}`, 'good') : null}
				{row('立向取法', autoXf ? `按水势，${waterFlow === 'rightToLeft' ? '右水倒左取正生向' : '左水倒右取正旺向'}` : `自己指定的${sanheDeep.xiangFaType}`)}
				{result.xiangFa ? row('收水', result.xiangFa.note) : null}
			</>)}
			{cur ? card('现在的水法', quote(cur.text, `${sf.ju} · ${cur.name}`)) : null}
			{card('黄泉八煞', <>
				{hq.baYao ? row('八曜煞', hq.baYao.text, 'bad') : null}
				{hq.siDa ? row('四大黄泉', hq.siDa[0].text, 'bad') : row('四大黄泉', `向${view.xiang}没有列出忌方。列出的只有甲、乙、丙、丁、庚、辛、壬、癸八个向`)}
				{result.huangquan && result.huangquan.siDa ? result.huangquan.siDa.filter((s)=>s.xiang !== view.xiang).map((s)=>row(`改立${result.xiangFa.shuangshan}向`, s.text, '', `hq-${s.xiang}`)) : null}
			</>)}
			{result.geLong ? card('格龙（来龙）', <>{row('来龙', result.geLong.text, result.geLong.jx)}{note(result.geLong.note)}</>) : null}
			{result.bosha ? card(`拨砂五格（我是${result.bosha.myWuxing}${result.bosha.boshaVariant === 'laigong' ? `，${result.bosha.myShan}山中针${result.bosha.mySub ? `(${result.bosha.mySub})` : ''}` : ''}）`, result.bosha.sands.filter((s)=>s.wuGe).length
				? result.bosha.sands.filter((s)=>s.wuGe).map((s)=>row(`${DIR_ROWS[s.gua]}砂（${s.shaWuxing}）`, `${s.wuGe.ge}·${s.wuGe.zhu}`, s.wuGe.jx === 'mild' ? '' : s.wuGe.jx, `bs-${s.gua}`))
				: row('还没填', '在左边「八方砂水」里把有砂的那几方选成「砂」')) : null}
			{result.xianfa ? card('坐山这一度的线法', <>{row('穿山七十二龙', `${result.xianfa.chuanshan.shan}·${result.xianfa.chuanshan.ganzhi}·${result.xianfa.chuanshan.positional}`, result.xianfa.chuanshan.jx)}{row('透地六十龙', `${result.xianfa.toudi.ganzhi}${result.xianfa.toudi.kong ? '·空亡' : ''}${result.xianfa.toudi.nayin ? '·' + result.xianfa.toudi.nayin.name : ''}`, result.xianfa.toudi.jx)}{row('百二十分金', `${result.xianfa.fenjin.ganzhi}·${result.xianfa.fenjin.positional}`, result.xianfa.fenjin.jx)}{result.laosanhe ? row('老三合纳音', result.laosanhe.note) : null}</>) : null}
			{sf ? card(`十三水法（${sf.ju}）`, <>
				{note(sf.head)}
				{sf.rows.map((r)=>row(cur && cur.no === r.no ? <>{`${r.no}. ${r.name}`}<span className="fsd-now"><XQCurrentMark />当前</span></> : `${r.no}. ${r.name}`, r.text, cur && cur.no === r.no && r.jx !== 'neutral' ? r.jx : '', `sf-${r.no}`))}
				{note(`${sf.ji}　${sf.xiangFaNote}`)}
				{row('填字', sf.source)}
				{sf.derived ? note(sf.deriveNote) : null}
			</>, 'basis') : null}
			{result.bosha && result.bosha.note ? note(result.bosha.note, 'basis') : null}
		</>);
	}
	function renderZibaiPanel() {
		const list = (rows, key)=>rows.map((p)=>row(p.gong === 5 ? '中宫' : `${DIR_ROWS[p.gua]}方`, p.starName, p.jx, `${key}-${p.gong}`, undefined, p.gong));
		return (<>
			{card(`${result.year}年（${result.yearCenterStar}入中）`, list(result.yearPalaces, 'y'))}
			{result.monthPalaces ? card(`${result.month}月（${result.monthCenterStar}入中）`, list(result.monthPalaces, 'm')) : null}
			{result.dayInfo ? card(`${result.dayInfo.dayGanZhi}日（${result.dayInfo.yang ? '阳遁' : '阴遁'}${result.dayInfo.yuanName ? `${result.dayInfo.yuanName}` : ''}，${ZIBAI_STAR[result.dayInfo.center]}入中）`, list(result.dayPalaces, 'd')) : null}
			{result.hourInfo ? card(`${result.hourInfo.shiZhi}时（${ZIBAI_STAR[result.hourInfo.center]}入中）`, list(result.hourPalaces, 'h')) : null}
			{card('紫白诀', result.jue.map((j, i)=>quote(j.text, '', '', `jue-${i}`)), 'basis')}
			{note(result.note, 'basis')}
		</>);
	}
	function renderBazhaiPanel() {
		const sy = result.sanyuan;
		const set3 = [['大门', bazhaiDeep.doorGua], ['主卧', bazhaiDeep.mainGua], ['灶', bazhaiDeep.stoveGua]];
		const miss = set3.filter((x)=>!x[1]).map((x)=>x[0]);
		return (<>
			{card('宅与命', <>
				{row('宅卦', `坐${result.zuoGua} · ${result.zhaiGroup}`)}
				{result.mingGua ? row('命卦', `${NUM_GUA[result.mingGua] || result.mingGua} · ${result.mingGroup}`) : null}
				{result.match ? row('相配', result.match.text, result.match.same ? 'good' : 'bad') : null}
				{result.lunMing === false ? row('论命卦', '不论（真八宅只论宅不论命）') : null}
				{row('起伏位', result.faMai === 'menshang' ? `大门在${result.fuweiGua}，从大门起` : (result.faMai === 'sanyuan' ? `三元阳宅，从${result.fuweiGua}起` : `从坐山${result.fuweiGua}起，通行的取法`))}
				{row('宅类', result.zhaiTypeInfo.name)}
			</>)}
			{sy ? card('三元阳宅', <>
				{row('结论', sy.verdict.text, sy.verdict.jx)}
				{row('门卦', `${sy.menGua || '—'}${sy.menGong ? `（${sy.menGong}宫）` : ''} · ${yunName(sy.yun)}`)}
				{row('游年之用', sy.youNianRole)}
				{row('兴替反转', sy.fanZhuan, sy.xingTi === 'xing' ? 'good' : 'bad')}
				{note(sy.note)}
			</>) : null}
			{result.sanYao ? card('门、主卧、灶两两相配', <>{row('门→主', result.sanYao.menMain.name, result.sanYao.menMain.jx)}{row('主→灶', result.sanYao.mainStove.name, result.sanYao.mainStove.jx)}{row('门→灶', result.sanYao.menStove.name, result.sanYao.menStove.jx)}{row('综断', result.sanYao.verdict.text, result.sanYao.verdict.jx)}</>)
				: card(`门、主卧、灶宜在哪（${result.mode === 'ming' ? '照命卦' : '照宅卦'}）`, <>
					{row('大门', result.doorMainStove.door)}{row('主卧', result.doorMainStove.main)}{row('灶', result.doorMainStove.stove)}
					{set3.map(([k, g])=>{ const pal = g ? (result.palaces || []).find((p)=>p.gua === g) : null; return pal ? row(`现在的${k}`, `${DIR_ROWS[g]}，${pal.name}（${pal.rank || ''}）`, pal.jx, `sy-${k}`, undefined, pal.gong) : null; })}
					{miss.length < 3 ? row('还差', `${miss.join('、')}。三样都定了，就看两两相配`) : null}
				</>)}
			{card('八方各宜放什么', result.liushi.map((p)=>row(`${DIR_ROWS[p.gua]} ${p.star}`, p.advice, p.jx, `ls-${p.gong}`, undefined, p.gong)))}
			{note(result.note, 'basis')}
		</>);
	}
	function renderQiankunPanel() {
		return (<>
			{card('先后天位', <>{row('先天位', `${result.xianTian}，主丁`)}{row('后天位', `${result.houTian}，主财`)}{row('案劫', `${result.anJie}，在向首`)}{row('合局', result.heJu ? '丁财两旺·合局' : '未合局', result.heJu ? 'good' : '')}</>)}
			{card('九个水位', result.positions.map((p)=>row(`${p.name}${p.pos ? ` ${DIR_ROWS[GONG_GUA[p.pos]]}` : ''}`, p.pos ? p.result : `${p.result}（位置依局图）`, p.jx, `qk-${p.key}`, undefined, p.pos)))}
			{note(result.note, 'basis')}
		</>);
	}
	function renderDaguaPanel() {
		return (<>
			{card('六十四卦', <>{row('向卦', `${result.xiang.name}（卦运${result.xiang.yun}·${result.xiang.yuan}）`, result.xiangDeLing ? 'good' : '')}{row('坐卦', `${result.zuo.name}（卦运${result.zuo.yun}·${result.zuo.yuan}）`, result.zuoDeLing ? 'good' : '')}</>)}
			{card('卦气', result.flags.map((f, i)=>row(f.jx === 'good' ? '合' : (f.jx === 'bad' ? '不合' : '平'), f.label, f.jx, `f-${i}`)))}
			{card('零正', <>{row('正神', result.zheng.text)}{row('零神', result.ling.text)}</>)}
			{result.deep ? renderDaguaDeep(result.deep) : null}
			{card('三般卦', result.sanban.map((s)=>quote(s.text, s.name)), 'basis')}
			{note(result.note, 'basis')}
		</>);
	}

	function renderDaguaDeep(d) {
		const ROLE = { xiang: '向', shan: '山(坐)', long: '龙', shui: '水' };
		const four = ['xiang', 'shan', 'long', 'shui'].map((k)=>[k, d.siShu.after[k]]).filter(([, v])=>v);
		return (<>
			{card('二元八运', <>
				{d.eryuan.cur ? row('当运', `${d.eryuan.cur.gua}${yunName(d.eryuan.cur.yun)} ${d.eryuan.cur.from}–${d.eryuan.cur.to}（${d.eryuan.cur.years}年·${d.eryuan.cur.yuan}）`, 'good') : null}
				{row('正神／零神', `${d.eryuan.zhengLing.yuan}：正神 ${d.eryuan.zhengLing.zheng.join('·')} ／ 零神 ${d.eryuan.zhengLing.ling.join('·')}`)}
			</>)}
			{card(`六十四卦四数${d.chouYao ? `（已抽第${d.chouYao}爻）` : ''}`, <>
				{four.map(([k, v])=>row(`${ROLE[k]}·${v.name}`,
					`先天卦气${v.xianTianQi}／先天卦位${v.xianTianWei}／星运${v.xingYun || '—'}(${v.xingYunCls || '—'})／后天卦位${v.houTianWei}(${v.gong}宫)`,
					'', `ss-${k}`))}
				{d.chouYao ? four.map(([k])=>row(`${ROLE[k]}·抽前`, d.siShu.before[k].name, '', `sb-${k}`)) : null}
			</>)}
			{d.jiaoTong.length ? card('些子法三校（雌雄／生旺／交通）', <>
				{row('结论', d.verdict.text, d.verdict.jx === 'neutral' ? '' : d.verdict.jx)}
				{d.ciXiong.map((c)=>row(`讲雌雄·${c.label}`, c.verdict ? `${c.verdict.a}与${c.verdict.b}：${c.verdict.name}——${c.verdict.text}` : '—',
					c.verdict && c.verdict.jx !== 'neutral' ? c.verdict.jx : '', `cx-${c.label}`))}
				{d.shengWang.map((x)=>row(`求生旺·${ROLE[x.role]}`, `五行(先天卦气) ${x.qi}／卦运 ${x.yun}`, '', `sw-${x.role}`))}
				{d.jiaoTong.map((p)=>row(`交通·${p.label}`,
					[`五行：${p.wuxing ? p.wuxing.text : '—'}`, `卦运：${p.guayun ? p.guayun.text : '—'}`,
						`亲缘：${p.qinyuan ? p.qinyuan.text : '—'}`, `打劫：${p.dajie ? p.dajie.text : '—'}`,
						`后天卦位：${p.houtian ? p.houtian.name : '—'}`].join('；'),
					p.okN >= 3 ? 'good' : (p.okN === 0 ? 'bad' : ''), `jt-${p.label}`))}
				{d.jiaoTong.some((p)=>p.guayun && p.guayun.undefinedGe) ? note(d.jiaoTong.find((p)=>p.guayun && p.guayun.undefinedGe).guayun.undefinedGe) : null}
			</>) : note(d.verdict.text)}
			{card('二元八运年表（阳爻九年·阴爻六年·无五运）', d.eryuan.list.map((e)=>row(`${e.gua}${yunName(e.yun)}`, `${e.from}–${e.to}　${e.note}`, d.eryuan.cur && d.eryuan.cur.yun === e.yun ? 'good' : '', `ey-${e.yun}`)), 'basis')}
			{card('五种交通方式', d.jiaoTongKinds.map((j)=>row(j.name, j.ge.join('／'), '', `jk-${j.key}`)), 'basis')}
			{note(d.note, 'basis')}
			{note(d.luopanNote, 'basis')}
			{note(d.yaoXuNote, 'basis')}
		</>);
	}
	function renderXingshiPanel() {
		const seg = (t)=>row(t.k, `${t.v.score > 0 ? '+' : ''}${t.v.score} 分`, t.v.jx);
		const nine = result.scoreMode === 'nine';
		const wuJue = [{ k: '龙法', v: result.long }, { k: '穴法', v: result.xue }, { k: '砂法', v: result.sha }, { k: '水法', v: result.shui }, { k: '向法', v: result.xiang }];
		const siGang = nine ? [{ k: '明堂', v: result.mingtang }, { k: '龙虎', v: result.longhu }, { k: '水口', v: result.shuikou }, { k: '太极(穴证)', v: result.taiji }] : [];
		return (<>
			{card('综合', <>{row('总分', `${result.total} · ${result.grade.text}`, result.grade.jx)}{nine ? row('贵贱之权', result.weightNote, '') : null}</>)}
			{nine && result.taiji.veto.length ? card('犯了就不用再看的', result.taiji.veto.map((t, i)=>row(`${i + 1}`, t, 'bad', `veto-${i}`))) : null}
			{card(nine ? '九纲评分 · 五诀' : '五诀评分', wuJue.map(seg))}
			{nine ? card('九纲评分 · 四纲', siGang.map(seg)) : null}
			{nine && result.modulation.length ? card('轻重怎么调',
				result.modulation.map((m)=>row(m.key === 'jiaLong' ? '入首定真假' : (m.key === 'zhenLong' ? '入首定真假' : (m.key === 'shaByLong' ? '砂受龙格调制' : '朝山权重')),
					m.text, m.jx === 'neutral' ? '' : m.jx, `mod-${m.key}`))) : null}
			{card('已定形体', <>
				{row('九星形体', result.long.star ? `${result.long.star.name}（${result.long.star.wuxing}·${result.long.star.shape}）` : '—', result.long.star ? result.long.star.jx : '')}
				{row('穴形', result.xue.type || '—')}
				{row('定穴九法', result.xue.dingXue || '—', result.xue.dingXue ? 'good' : '')}
				{row('倒杖', result.xue.daoZhang || '—')}
				{row('水城', result.shui.cheng ? `${result.shui.cheng.name}（${result.shui.cheng.shape}）` : '—', result.shui.cheng ? result.shui.cheng.jx : '')}
			</>)}
			{nine ? card('九纲已定项', <>
				{row('明堂', `${result.mingtang.ji ? result.mingtang.ji.name : '—'}${result.mingtang.xiong ? ` / ${result.mingtang.xiong.name}` : ''}${result.mingtang.yao.length ? `（合${result.mingtang.yao.length}要求）` : ''}`, result.mingtang.jx)}
				{row('龙虎断', result.longhu.duan ? `${result.longhu.duan.xing} → ${result.longhu.duan.duan}` : '—', result.longhu.duan ? result.longhu.duan.jx : '')}
				{result.longhu.buchangText ? row('缺失补偿', result.longhu.buchangText, 'good') : null}
				{row('水口', `${result.shuikou.sha ? result.shuikou.sha.name : '—'}${result.shuikou.guan.length ? `·${result.shuikou.guan.join('/')}` : ''}${result.shuikou.lock === true ? '·关锁紧闭' : (result.shuikou.lock === false ? '·旷荡不关' : '')}`, result.shuikou.jx)}
				{row('证穴', `${result.taiji.zhengMain} 主法${result.taiji.zhengSpec ? ` + ${result.taiji.zhengSpec} 特法` : ''}`, result.taiji.zhengCount ? 'good' : '')}
				{row('定穴十三法', result.taiji.dingXue ? result.taiji.dingXue.name : '—', result.taiji.dingXue ? 'good' : '')}
				{result.taiji.jieJu ? row('结穴局势', result.taiji.jieJu) : null}
				{result.taiji.guaiXue ? row('怪穴', `${result.taiji.guaiXue.name} → ${result.taiji.guaiXue.how}`) : null}
			</>) : null}
			{nine && result.refs.length ? card('只作参考，不计分', result.refs.map((x)=>row(x.kind, x.text, x.jx === 'neutral' ? '' : x.jx, `ref-${x.kind}`))) : null}
			{note(result.note, 'basis')}
		</>);
	}
	function renderZeriDeep(d) {
		return (<>
			{d.yongShi ? card(`用事：${d.yongShi.cls}·${d.yongShi.name}`, <>
				{row('释义', d.yongShi.text)}
				{row('轻重', d.yongShi.rank === 1 ? '最重之事' : (d.yongShi.rank === 2 ? '次重' : '其余'))}
				{note(d.yongShiNote)}
			</>) : null}
			{d.sanBu.ganZhi ? card('四柱干支搭配', <>
				{row('四柱', d.sanBu.ganZhi.pillars.join(' '))}
				{row('结论', d.sanBu.ganZhi.verdict.text, d.sanBu.ganZhi.verdict.jx === 'neutral' ? '' : d.sanBu.ganZhi.verdict.jx)}
				{d.sanBu.ganZhi.tuanJie.length ? row('团结', d.sanBu.ganZhi.tuanJie.map((t)=>`${t.kind}：${t.text}`).join('；'), 'good') : null}
				{d.sanBu.ganZhi.xiangZhan.length ? row('相战', d.sanBu.ganZhi.xiangZhan.map((z)=>`${z.kind}：${z.text}`).join('；'), 'bad') : null}
				{d.sanBu.ganZhi.hanNuan ? row('寒暖调候', `${d.sanBu.ganZhi.hanNuan.need}——${d.sanBu.ganZhi.hanNuan.ok ? `已有 ${d.sanBu.ganZhi.hanNuan.got.join('、')}` : '课中未见'}`,
					d.sanBu.ganZhi.hanNuan.ok ? 'good' : 'bad') : null}
				{d.sanBu.ganZhi.rules.map((r)=>row(r.name, r.text, '', `zr-${r.key}`))}
			</>) : null}
			{d.zibai.combo ? card('紫白 · 组合查检', <>
				{row(d.zibai.combo.k, d.zibai.combo.text, d.zibai.combo.jx === 'neutral' ? '' : d.zibai.combo.jx)}
				{note(d.zibai.comboNote)}
			</>) : null}
			{d.zibai.chongFu ? card('紫白 · 冲伏', row(d.zibai.chongFu.kind, d.zibai.chongFu.text,
				d.zibai.chongFu.jx === 'neutral' ? '' : d.zibai.chongFu.jx)) : null}
			{d.zibai.huaSha ? card('动象宫 · 化煞选星', <>
				{row(`宜取 ${d.zibai.huaSha.star} 白／紫`, d.zibai.huaSha.why, 'good')}
				{note(d.zibai.huaSha.note)}
			</>) : null}
			{d.douShou ? card(`斗首法（坐${d.douShou.zuoShan} · 斗首五行${d.douShou.myWuxing}）`, <>
				{d.douShou.rows.map((x, i)=>row(`${x.pillar}柱 ${x.gz}`, `天干${x.gan}化气${x.huaQi || '—'}→${x.liuQin || '—'}（${x.rel || '—'}）；地支正五行${x.zhiWuxing || '—'}`, '', `zd-${i}`))}
				{d.douShou.checks.map((c)=>row(c.name, <><div>{c.text}</div><div>{`要点：${c.want}`}</div></>, c.ok === null ? '' : (c.ok ? 'good' : 'bad'), `zc-${c.key}`))}
				{row('当令', d.douShou.dangLing)}
			</>) : null}
			{card('紫白法 · 四流歌诀', d.zibai.jue4.map((j)=>quote(j.lines.join(''), j.name, '', `zj-${j.key}`)), 'basis')}
			{card('紫白 · 时间旺衰', d.zibai.shiJian.map((x, i)=>row(`${x.stars.join('·')}星`, `${x.wang}；${x.ke}。${x.note}`, '', `zs-${i}`)), 'basis')}
			{card('紫白 · 空间旺衰与冲伏', d.zibai.kongJian.map((x, i)=>row(`${x.stars.join('·')}星`, x.text, '', `zk-${i}`)), 'basis')}
			{card('紫白 · 用事宫四选', d.zibai.gong4.map((g)=>row(g.name, g.text, '', `zg-${g.key}`)), 'basis')}
			{card('紫白 · 两说并陈', <>
				{quote(d.zibai.liangShuo.zongJing, '《宗镜》')}
				{quote(d.zibai.liangShuo.zhuJi, '《诹吉述正》')}
			</>, 'basis')}
			{card('客星趋避', <>
				{row('释义', d.sanBu.keXing.def)}
				{row('次第', d.sanBu.keXing.order)}
				{d.sanBu.keXing.aim.map((a, i)=>row(`目的${i + 1}`, a, '', `za-${i}`))}
				{d.sanBu.keXing.biList.map((b)=>row(b.name, b.text, 'bad', `zb-${b.key}`))}
			</>, 'basis')}
			{card('天地人沟通', d.sanBu.gouTong.map((g)=>row(g.name, g.items.join('；'), '', `zt-${g.key}`)), 'basis')}
			{d.douShou ? card('斗首五行歌诀', <>
				{note(`斗首五行：${d.douShou.jue.shan}`)}
				{note(`化气五行：${d.douShou.jue.gan}`)}
				{note(`正五行：${d.douShou.jue.zhi}`)}
				{note(d.douShou.note)}
			</>, 'basis') : null}
			{note(d.sanBu.note, 'basis')}
			{note(d.note, 'basis')}
		</>);
	}

	function renderZeriPanel() {
		const yg = result.yg;
		const chk = result.zuoShanCheck || zuoShanYearCheck(zr.zuoShan, yg);   // 与快照同源
		const zm = result.zaoming;
		return (<>
			{chk ? card(`坐${zr.zuoShan}，今年能不能动`, <>{row('坐山所在', chk.gongName)}{row('犯不犯', chk.text, chk.hits.length ? 'bad' : 'good')}</>) : null}
			{result.course ? card(`这一天（${result.course.dayGanZhi}）`, <>{row('建除', `${result.course.jianChu.name}日`, result.course.jianChu.jx, undefined, 'jianchu')}{row('黄黑道', `${result.course.huangHei.shen}·${result.course.huangHei.dao}`, result.course.huangHei.jx)}{row('值宿', `${result.course.xiu.name}宿（${result.course.xiu.xiang}）`, result.course.xiu.jx)}</>) : null}
			{zm ? card(`杨公造命（坐${zm.zuoShan}）`, <>
				{row('课评', `${zm.score} · ${zm.grade.text}`, zm.grade.jx)}
				{zm.laiLong ? row('来龙', `${zm.laiLong.shan}山 · ${zm.laiLong.ju}（龙五行 ${zm.laiLong.wuxing}）`) : null}
				{zm.zhuMing ? row('主命', `${zm.zhuMing.year}年 ${zm.zhuMing.isMale ? '男' : '女'} · ${zm.zhuMing.gua}命（${zm.zhuMing.group}·${zm.zhuMing.wuxing}）`) : null}
			</>) : null}
			{zm ? ['补龙', '扶山', '相主', '避煞'].map((gang)=>{
				const list = zm.items.filter((it)=>it.gang === gang);
				const done = zm.gangDone.indexOf(gang) >= 0;
				return card(gang, list.length ? list.map((it, i)=>row(`${it.pillar}柱 ${it.zhi}`, it.effect, it.jx, `${gang}-${i}`)) : row('评语', done ? '这一项没有应到' : (gang === '补龙' ? '没选来龙，不评' : (gang === '相主' ? '没填命主，不评' : '不评'))));
			}) : null}
			{zm && zm.deep ? renderZeriDeep(zm.deep) : null}
			{card(`${yg.yearGanZhi}年的年神`, <>
				{row('太岁', `${yg.taisui.dir}。${yg.taisui.note}`, '', undefined, undefined, yg.taisui.gong)}
				{row('岁破', `${yg.suipo.dir}。大凶，忌动`, 'bad', undefined, undefined, yg.suipo.gong)}
				{row('三煞', `${yg.sansha.ju}·${yg.sansha.list.map((s)=>`${s.name}${s.zhi}`).join('/')}`, 'bad')}
				{yg.wuHuang.dir ? row('年五黄', `${yg.wuHuang.dir}。忌动土`, 'bad', undefined, undefined, yg.wuHuang.gong) : null}
				{row('忌动方', yg.jiDongDirs.join('、'), 'bad')}
			</>)}
			{note('年神方位叠盘标忌动；造命四纲＝补龙·扶山·相主·避煞，来龙与主命留空则该纲不评。', 'basis')}
		</>);
	}
}
