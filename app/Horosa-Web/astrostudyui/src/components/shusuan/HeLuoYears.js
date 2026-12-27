// 河洛理数 · 大限流年总表:十二步大限各一段,段下每年一行;点一年在行下展开爻辞全文与十二个流月,点一月再展开三十个流日。
// 卦、爻、理数全由 heluoLocal 现成的函数出,这里只排表。
import React from 'react';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import HansText from '../common/HansText';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { enT2s as plain } from '../../utils/scriptConvert/enT2s';
import { liuNian, liuYue, liuRi, periodLiShu, guaRelations, yaoText, guaInfo, yaoName, wangShuai } from '../../utils/heluoLocal';
import { Gua64 } from '../gua/GuaConst';
import { Facts, GuaLines, Verse, VerseActs, has, thisYear } from './StageParts';
import LuckTable, { LuckRows } from './LuckTable';

const YUE_JIE = { 寅: '立春', 卯: '惊蛰', 辰: '清明', 巳: '立夏', 午: '芒种', 未: '小暑', 申: '立秋', 酉: '白露', 戌: '寒露', 亥: '立冬', 子: '大雪', 丑: '小寒' };
const YUE_SEASON = { 寅: '春', 卯: '春', 辰: '春', 巳: '夏', 午: '夏', 未: '夏', 申: '秋', 酉: '秋', 戌: '秋', 亥: '冬', 子: '冬', 丑: '冬' };

// 卦名按界面用字显示(底本是繁体名):按六爻认卦
const nameByLines = {};
export const guaCn = (name, lines)=>{
	const key = (lines || []).join('');
	if(!nameByLines[key]){
		const g = Gua64.find((x)=>Array.isArray(x.value) && x.value.join('') === key);
		nameByLines[key] = g ? g.name : name;
	}
	return nameByLines[key];
};
export const GuaName = ({ g })=><span data-horosa-i18n="huangji">{guaCn(g.name || g.gua, g.lines)}</span>;

const JI_CLASS = { 吉: 'shus-ji', 凶: 'shus-xiong', 平: 'shus-ping' };
export const Verdict = ({ v })=>(has(v) ? <span className={JI_CLASS[v] || undefined}>{v}</span> : null);

// 与命卦的关系(「即先天卦」不必说)
const relsOf = (lines, chart)=>(chart ? guaRelations(lines, chart).filter((r)=>r.indexOf('即') < 0) : []).map((r)=>({ text: plain(r), bad: /[正反]對/.test(r) }));

// 理数整句:先列与命卦的关系,再列本卦含 / 互卦藏 / 覆卦覆的元气、化工
export function LiShu({ lines, jg, chart }){
	const rels = relsOf(lines, chart);
	const items = periodLiShu(lines, jg);
	if(!rels.length && !items.length){ return null; }
	return (
		<span className="shus-tags">
			{rels.map((r)=><span key={r.text} className={r.bad ? 'is-bad' : ''}>{`${r.text}${r.bad ? '·凶' : ''}`}</span>)}
			{items.map((it)=><span key={it.text} className={it.fan ? 'is-bad' : ''}>{plain(it.text)}</span>)}
		</span>
	);
}

// 理数一格:六个角色各占三个字位,有的写「含藏覆」,没有的点一个淡点(三个都没有就空着)。英文档用字头 C / H / I
const ROLES = [['天元', false], ['地元', false], ['化工', false], ['天元', true], ['地元', true], ['化工', true]];
const LETTER = { 含: 'C', 藏: 'H', 覆: 'I' };
function LiCell({ lines, jg, en }){
	const items = periodLiShu(lines, jg);
	return (
		<span className="shus-li">
			{ROLES.map(([role, fan], i)=>{
				const got = (label)=>items.some((x)=>x.label === label && x.role === role && x.fan === fan);
				const on = Object.keys(LETTER).map(got);
				return <span key={i}>{on.some(Boolean) ? Object.keys(LETTER).map((l, k)=>(on[k] ? <i key={l}>{en ? LETTER[l] : l}</i> : <i key={l} className="is-off" aria-hidden="true">·</i>)) : null}</span>;
			})}
		</span>
	);
}
// 表头:角色名,下面是这张命盘里它落在哪一卦
function LiHead({ jg }){
	const heads = [
		['天元', jg.yuan.tian.gua], ['地元', jg.yuan.di.gua], ['化工', (jg.huagong.guas || []).join('')],
		['反天', jg.fanYuan.tian.gua], ['反地', jg.fanYuan.di.gua], ['反化', (jg.fanhua.guas || []).join('')],
	];
	return <span className="shus-li">{heads.map(([k, g])=><span key={k}><span>{k}</span><b>{plain(g || '—')}</b></span>)}</span>;
}

// 表里那一格爻辞:整句照底本,与命卦有正对 / 反对 / 互的跟在后面写一笔
function VerseCell({ text, rels, ws }){
	return (
		<>
			{ws ? <span className="shus-ws">{ws}</span> : null}
			{has(text) ? <Verse text={text} /> : <span className="shus-quiet">空爻</span>}
			{(rels || []).map((r)=><span key={r.text} className={`shus-rel${r.bad ? ' is-bad' : ''}`}>{`${r.text.replace(/^本卦为?/, '').replace(/卦(之互)?$/, '$1')}${r.bad ? '·凶' : ''}`}</span>)}
		</>
	);
}

// 点开后的一爻:爻辞全文、诗、收进笔记;旁边是起算、理数、推命、摘要
function YaoMore({ gua, pos, lines, slot, jg, chart, title, facts, children }){
	const yt = yaoText(gua, pos) || {};
	const ni = ((guaInfo(gua) || {}).mingtiao || {})[slot] || '';
	const rows = [
		...(facts || []),
		['理数', <LiShu lines={lines} jg={jg} chart={chart} />],
		['爻辞推命', ni, { orig: true }],
		['摘要', yt.detail, { orig: true }],
	].filter(Boolean);
	return (
		<>
			<div className="shus-yao">
				<div>
					<div className="shus-yao-head">
						<GuaLines lines={lines} yuan={pos} />
						<div><h4><GuaName g={{ gua, lines }} /> <span>{yaoName(lines, pos)}</span> <Verdict v={yt.verdict} /></h4><p>{title}</p></div>
					</div>
					{has(yt.yaoci) ? <p className="shus-yao-verse"><Verse text={yt.yaoci} /></p> : <p className="shus-yao-verse is-missing">（空爻·无条文）</p>}
					{yt.shige ? <p className={`shus-poem ${SCRIPT_KEEP_CLASS}`}><HansText>{yt.shige}</HansText></p> : null}
					<VerseActs item={{ no: gua, lid: `${gua}-${pos - 1}`, text: yt.yaoci, source: 'heluo' }} />
				</div>
				<Facts rows={rows} />
			</div>
			{children}
		</>
	);
}

const ageSpan = (a, b)=><span className="shus-num">{`${a}–${b} 岁`}</span>;
export const segKey = (s)=>`${s.gua}|${s.pos}|${s.ageStart}`;

// 每步大限与它管的那几年
export function heluoSegs(m){
	const { dy, birthYear, opts } = m;
	const now = thisYear();
	return dy.all.map((s)=>{
		const years = liuNian(s, birthYear, { step2: (opts && opts.liunianStep2) || 'ying' });
		return { id: segKey(s), s, side: dy.xian.indexOf(s) >= 0 ? 'xian' : 'hou', years, now: years.some((y)=>y.year === now), verdict: (yaoText(s.gua, s.pos) || {}).verdict };
	});
}

const cellsOf = (x, ctx, ws)=>{
	const yt = yaoText(x.gua, x.pos) || {};
	return {
		gua: <GuaName g={x} />, yao: yaoName(x.lines, x.pos), ji: <Verdict v={yt.verdict} />,
		text: <VerseCell text={yt.yaoci} rels={relsOf(x.lines, ctx.chart)} ws={ws} />,
		li: <LiCell lines={x.lines} jg={ctx.jg} en={ctx.en} />,
	};
};
const yaoCols = (jg, guaLabel, textHead)=>[{ k: 'gua', label: guaLabel }, { k: 'yao', label: '动爻' }, { k: 'ji', label: '吉凶' }, { k: 'text', label: '爻辞', head: textHead }, { k: 'li', label: '理数', head: <LiHead jg={jg} /> }];

function DayRows({ month, ctx }){
	const rows = React.useMemo(()=>liuRi(month.lines, month.pos).map((d)=>({
		id: d.dayInMonth, cells: { mon: `第${d.dayInMonth}日`, ...cellsOf(d, ctx) },
		detail: ()=><YaoMore gua={d.gua} pos={d.pos} lines={d.lines} slot="liunian" jg={ctx.jg} chart={ctx.chart} title={<><span>{`${month.label}月`}</span> <span>{`第${d.dayInMonth}日`}</span></>} />,
	})), [month, ctx]);
	return <LuckRows title={<><span>流日</span> <span>{`${month.label}月`}</span></>} cols={[{ k: 'mon', label: '日' }, ...yaoCols(ctx.jg, '流日卦')]} rows={rows} />;
}

function MonthRows({ year, ctx }){
	const rows = React.useMemo(()=>liuYue(year.lines, year.pos, { mode: ctx.yueMode }).map((mo)=>{
		const jie = YUE_JIE[mo.zhi] || '';
		const at = ctx.jieQi(mo.zhi === '丑' ? year.year + 1 : year.year, jie);
		const w = YUE_SEASON[mo.zhi] ? wangShuai(mo.gua, YUE_SEASON[mo.zhi]) : null;
		const ws = w ? `${w.low.state}/${w.up.state}` : '';
		return {
			id: mo.month, cells: { mon: `${mo.label}月`, gz: at ? jie : '', jie: at, ...cellsOf(mo, ctx, ws) },
			detail: ()=>(
				<YaoMore gua={mo.gua} pos={mo.pos} lines={mo.lines} slot="liunian" jg={ctx.jg} chart={ctx.chart} title={<><span className="shus-num">{year.year || ''}</span> <span>{year.ganzhi}</span> <span>{`${mo.label}月`}</span></>}
					facts={[at ? ['起算', <><span>{jie}</span> <span className="shus-num">{at}</span></>] : null, ws ? ['旺衰', ws] : null]}>
					{ctx.showDay ? <DayRows month={mo} ctx={ctx} /> : null}
				</YaoMore>
			),
		};
	}), [year, ctx]);
	return (
		<LuckRows title={<><span>流月</span> <span>{year.ganzhi}</span></>} rows={rows}
			cols={[{ k: 'mon', label: '月' }, { k: 'gz', label: '节气' }, { k: 'jie', label: '起算', num: true }, ...yaoCols(ctx.jg, '流月卦', <><span className="shus-ws">旺衰</span><span>爻辞</span></>)]} />
	);
}

const TONE = { 吉: 'ji', 凶: 'xiong' };
// 理数三个字的图例:字样与表里同一套
const LEGEND = [['含', '本卦里有'], ['藏', '互卦里有'], ['覆', '覆卦里有']];
const Legend = ({ en })=><p className="shus-li-key"><span>理数</span>{LEGEND.map(([k, t])=><span key={k}><i>{en ? LETTER[k] : k}</i><span>{t}</span></span>)}</p>;
const STEP_COLS = [{ k: 'lead' }, { k: 'gua' }, { k: 'yao' }, { k: 'ji' }, { k: 'text' }];
// 立春时刻逐年算一遍要一百来毫秒:表先出来,时刻随后补上;同一个生年只算一次
let jieMemo = { key: '', map: {} };
function useLiChun(m, segs, jieQi){
	const key = `${m.birthYear}|${segs.length ? segs[segs.length - 1].s.ageEnd : 0}`;
	const [map, setMap] = React.useState(()=>(jieMemo.key === key ? jieMemo.map : {}));
	React.useEffect(()=>{
		let cancelled = false;
		if(jieMemo.key === key){ setMap(jieMemo.map); return undefined; }
		const t = setTimeout(()=>{
			const next = {};
			segs.forEach((g)=>g.years.forEach((y)=>{ if(y.year){ next[y.year] = jieQi(y.year, '立春'); } }));
			jieMemo = { key, map: next };
			if(!cancelled){ setMap(next); }
		}, 30);
		return ()=>{ cancelled = true; clearTimeout(t); };
	}, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
	return map;
}

export default function HeLuoYears({ m, jieQi }){
	const en = useUiScriptMode() === 'en';
	const { chart, jg, opts } = m;
	const segs = React.useMemo(()=>heluoSegs(m), [m]);
	const lichun = useLiChun(m, segs, jieQi);
	const jieRef = React.useRef(jieQi);
	jieRef.current = jieQi;
	const ctx = React.useMemo(()=>({ chart, jg, en, jieQi: (y, n)=>jieRef.current(y, n), yueMode: (opts && opts.liuYueMode) || 'ying', showDay: !(opts && opts.showLiuRi === false) }), [chart, jg, en, opts]);
	const cols = React.useMemo(()=>[{ k: 'age', label: '岁', num: true }, { k: 'year', label: '年', num: true }, { k: 'gz', label: '干支' }, { k: 'jie', label: '立春', num: true }, ...yaoCols(jg, '值年卦')], [jg]);
	const groups = React.useMemo(()=>{
		const now = thisYear();
		return segs.map((g)=>{
			const { s, years } = g;
			const base = cellsOf(s, { ...ctx, chart: null });
			return {
				id: g.id, jump: `${s.ageStart}–${s.ageEnd}`, now: g.now, part: g.side === 'xian' ? '先天' : '后天', tone: TONE[g.verdict], since: years[0] && years[0].year,
				cells: {
					...base,
					lead: <><b>{g.side === 'xian' ? '先天' : '后天'}</b><span className="shus-lead-age">{ageSpan(s.ageStart, s.ageEnd)}</span>{years[0] && years[0].year ? <span className="shus-lead-year shus-num">{`${years[0].year}–${years[years.length - 1].year}`}</span> : null}</>,
					text: <><span>{base.text}</span><span>{s.yang ? '阳9' : '阴6'}</span></>,
				},
				detail: ()=><YaoMore gua={s.gua} pos={s.pos} lines={s.lines} slot={g.side === 'xian' ? 'xiantian' : 'houtian'} jg={jg} chart={chart} title={<><span>大限</span> {ageSpan(s.ageStart, s.ageEnd)}</>} facts={[['阴阳', s.yang ? '阳9' : '阴6']]} />,
				rows: years.map((y)=>({
					id: y.age, now: y.year === now,
					cells: { age: y.age, year: y.year || '', gz: y.ganzhi, jie: lichun[y.year] || '', ...cellsOf(y, ctx) },
					detail: ()=>(
						<YaoMore gua={y.gua} pos={y.pos} lines={y.lines} slot="liunian" jg={jg} chart={chart} title={<><span className="shus-num">{y.year || ''}</span> <span>{y.ganzhi}</span> <span className="shus-num">{y.age}</span> <span>岁</span></>}
							facts={[lichun[y.year] ? ['起算', <><span>立春</span> <span className="shus-num">{lichun[y.year]}</span></>] : null]}>
							<MonthRows year={y} ctx={ctx} />
						</YaoMore>
					),
				})),
			};
		});
	}, [segs, ctx, chart, jg, lichun]);
	return (
		<LuckTable kind="heluo" label="大限流年" cols={cols} stepCols={STEP_COLS} groups={groups}
			note={<Legend en={en} />} />
	);
}
