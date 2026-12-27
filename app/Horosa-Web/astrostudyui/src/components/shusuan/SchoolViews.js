// 数算后端六门的中栏:邵子 / 铁板 / 鬼谷 / 北极 / 南极 / 蠢子。一门一页,内容全部铺开(顺序照旧版盘面:要目 → 四柱 → 取数与条文 → 各宫各项 → 大运)。
// props.host = 宿主给的现状与动作(见 shusuanHost.js):{ service, pan, view, branch, gender, rec, ownIdx, … }
import React from 'react';
import { EN_KEEP_CLASS, SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { Cell, Grid, PillarGrid, Sec, Strip, Verse, VerseCell, VerseGrid, fourPillars, has, useOriginals, VerseActs } from './StageParts';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { ganzhiYearBase } from '../../utils/ganzhiYearBase';
import { addDisplayYears, parseYearFromDateStr } from '../../utils/dateStrSafe';
import { formatHumanValue } from '../../utils/humanReadableFields';
import { lunarDateName } from '../../utils/lunarText';
import { isUiEnglish } from '../../utils/uiEnglish';
import KaoKePanel from './KaoKePanel';
import TieBanFrame from './TieBanFrame';
import { loadSource } from './verseLibrary';
import { KE_COUNT, keLabel, keClock, verseRowsByKe } from './kaoke';
import { enT2s as plain } from '../../utils/scriptConvert/enT2s';
import HansText from '../common/HansText';
import { BEIJI_SHORT, beijiCells, beijiRaw, clean, tiebanCells } from './kaokeSnapshot';

const pillarList = (pan, notes = {})=>((pan && pan.pillars) || []).map((p)=>({ label: p.label, ganzhi: p.ganzhi, note: notes[p.key] }));
const Gua = ({ children })=>(has(children) ? <span data-horosa-i18n="huangji">{plain(children)}</span> : '—');
const yearsOf = (y)=>(y ? <span className="shus-num">{`${y}–${addDisplayYears(y, 9)}`}</span> : null);
// 大运一步一格:岁数、公历年、干支、号码、条文
const LuckCell = ({ from, to, year, gz, no, extra, text, orig })=>(
	<Cell className="is-luck">
		<span className="shus-cell-head"><b><span className="shus-num">{`${from}–${to} 岁`}</span></b>{yearsOf(year)}</span>
		{has(gz) || has(no) ? <strong className="shus-cell-value">{gz}{has(no) ? <i>{no}</i> : null}{has(extra) ? <em>{extra}</em> : null}</strong> : null}
		{has(text) ? <p><Verse text={text} orig={orig !== false} /></p> : null}
	</Cell>
);

// 出生的公历年;虚岁 age 那一年按年柱所在的干支年数
const birthYearOf = (pan)=>parseYearFromDateStr(`${(pan && pan.dateStr) || ''}`) || 0;
const yearAtAge = (pan, yearGz, age)=>{ const y = ganzhiYearBase(birthYearOf(pan), yearGz); return y ? addDisplayYears(y, Number(age) - 1) : 0; };

// 条文原文写明时刻的两门(邵子 / 蠢子):从条文库里挑出本时辰各刻的条文
function useVerseKe(source, branch, gender){
	const [st, setSt] = React.useState({ sig: '', rows: null });
	const sig = `${source}|${branch}|${gender}`;
	React.useEffect(()=>{
		let cancelled = false;
		if(!source || !branch){ return undefined; }
		loadSource(source).then((list)=>{ if(!cancelled){ setSt({ sig, rows: verseRowsByKe(list, branch, gender) }); } })
			.catch(()=>{ if(!cancelled){ setSt({ sig, rows: [] }); } });
		return ()=>{ cancelled = true; };
	}, [sig]);   // eslint-disable-line react-hooks/exhaustive-deps
	return { rows: st.rows || emptyRows(), ready: st.sig === sig };
}
const emptyRows = ()=>Array.from({ length: KE_COUNT }, (_, idx)=>({ idx, cells: [] }));

// 刻进取号的两门(北极 / 铁板):同一时辰八刻各算一遍
function usePanKe(host, toCells){
	const [st, setSt] = React.useState({ sig: '', rows: null });
	const sig = host.keSig;
	React.useEffect(()=>{
		let cancelled = false;
		Promise.all(Array.from({ length: KE_COUNT }, (_, idx)=>host.panOfKe(idx).catch(()=>null))).then((pans)=>{
			if(cancelled){ return; }
			setSt({ sig, rows: pans.map((p, idx)=>({ idx, cells: p ? toCells(p) : [] })) });
		});
		return ()=>{ cancelled = true; };
	}, [sig]);   // eslint-disable-line react-hooks/exhaustive-deps
	return { rows: st.rows || emptyRows(), ready: st.sig === sig };
}

function KaoKe({ host, data, find }){
	return (
		<KaoKePanel school={host.service} branch={host.branch} rows={data.rows} busy={!data.ready} rec={host.rec} ownIdx={host.ownIdx} chosen={host.chosen}
			onChoose={host.onChooseKe} onMark={host.onMark} onFindKe={find ? (idx)=>host.onLocateKe(find, idx) : null} elsewhere={host.elsewhere} saved={host.saved} />
	);
}

// 出生时间(或考刻定下的)那一刻的条文,带一个去「考刻」的入口
function OwnKe({ host, data }){
	const idx = host.chosen >= 0 ? host.chosen : host.ownIdx;
	const row = idx >= 0 && data.ready ? data.rows[idx] : null;
	const cells = row ? row.cells : [];
	if(!cells.length){ return null; }
	return (
		<Sec title={<><span>{`${host.branch}时`}</span> <span>{keLabel(host.service, idx)}</span></>} extra={<XQTextAction onClick={()=>host.onView('kaoke')}>{host.chosen >= 0 ? '重新考刻' : '去考刻'}</XQTextAction>}>
			<VerseGrid items={cells.map((c)=>({ id: c.id, head: c.topic, no: c.no, text: c.text, orig: c.orig !== false }))} />
		</Sec>
	);
}

// ── 邵子神数 ──
export function ShaoZiView({ host }){
	const { pan, view } = host;
	const sz = pan.shaozi || {};
	const full = pan.full || {};
	const key = full.key || {};
	const data = useVerseKe('shaozi', host.branch, host.gender);
	if(view === 'kaoke'){ return <KaoKe host={host} data={data} find="shaozi" />; }
	const digits = [['年位', sz.yearDigit, sz.guaYear], ['月位', sz.monthDigit, sz.guaMonth], ['日位', sz.dayDigit, sz.guaDay], ['时位', sz.hourDigit, sz.guaHour]];
	return (
		<>
			<Strip items={[['条文号', sz.tiaowenId], ['集', sz.collection], ['卦名', <Gua>{sz.guaName || full.gua}</Gua>], ['基础数', full.base_number], ['钥匙', has(key['名稱']) ? <span data-horosa-i18n="shusuan huangji">{plain(key['名稱'])}</span> : ''], ['刻数', pan.ke]]} />
			<PillarGrid list={pillarList(pan, { year: sz.nayinYear, day: sz.nayinDay })} />
			<Grid cols={3}>
				<Cell label="四位起数">
					<div className="shus-digits">{digits.map(([k, n, g])=><div key={k}><span>{k}</span><strong>{has(n) ? n : '—'}</strong><em><Gua>{g}</Gua></em></div>)}</div>
				</Cell>
				<VerseCell big item={{ head: '条文', no: sz.tiaowenId, text: clean(sz.tiaowenText), source: 'shaozi', acts: true }} />
				<Cell label="64钥匙"><p>{plain(key['說明'] || '—')}</p>{has(key['特殊事項']) ? <em>{plain(formatHumanValue(key['特殊事項']))}</em> : null}</Cell>
			</Grid>
			<OwnKe host={host} data={data} />
		</>
	);
}

// ── 铁板神数 ──
export function TieBanView({ host }){
	const { pan, view } = host;
	const t = pan.tieban || {};
	const kj = t.kunji || {};
	const sp = t.suanpan || {};
	if(view === 'kaoke'){ return <TieBanKaoKe host={host} />; }
	const abacus = t.method === 'suanpan';
	const verses = kj.palace_verses || {};
	const birth = birthYearOf(pan);
	const textOf = (v)=>clean(v && typeof v === 'object' ? v.text : v);
	return (
		<>
			<Strip items={abacus
				? [['算法', t.methodLabel], ['算盘总数', sp.total_number], ['条文编号', sp.tiaowen_key], ['五部', sp.department], ['纳音', sp.nayin], ['岁君加数', sp.suijun_add]]
				: [['算法', t.methodLabel], ['铁板号码', kj.tieban_number], ['坤集条文号', kj.tiaowen_number], ['命宫', kj.ming_palace], ['身宫', kj.shen_palace], ['刻分', <><span>{kj.ke_label}</span> / <span className="shus-num">{kj.fen}</span></>]]} />
			<PillarGrid list={pillarList(pan, { year: abacus ? sp.nayin : kj.year_nayin })} />
			{abacus ? (
				<Grid cols={2}>
					<Cell label="算盘结构"><strong className="shus-cell-value shus-num">{[sp.stem_sum, sp.branch_sum, sp.suijun_add].map((x)=>(has(x) ? x : '—')).join(' + ')}</strong><p>{sp.note}</p></Cell>
					<VerseCell big item={{ head: '条文', no: sp.tiaowen_key, text: textOf(sp.tiaowen), acts: true }} />
				</Grid>
			) : (
				<Grid cols={3}>
					<Cell label="命身刻分"><strong className="shus-cell-value">{[kj.ming_palace, kj.shen_palace, plain(kj.wuxing_ju || '')].filter(has).join(' / ')}</strong><p><span>河洛数</span> <span className="shus-num">{kj.he_luo_number}</span></p><p><span>扣入天干</span> <span>{[].concat(kj.kunji_tiangan || []).join(' ')}</span></p></Cell>
					<VerseCell big item={{ head: '坤集条文', no: kj.tiaowen_number, text: textOf(kj.tiaowen_data), source: 'tieban', acts: true }} />
					<VerseCell big item={{ head: '铁板号码条文', no: kj.tieban_number, text: clean(kj.verse), source: 'tiebanPalace', acts: true }} />
				</Grid>
			)}
			{Object.keys(verses).length ? <Sec title="十二宫条文"><VerseGrid items={Object.keys(verses).map((name)=>({ id: name, head: plain(name), sub: verses[name].branch, no: verses[name].number, text: clean(verses[name].verse) }))} /></Sec> : null}
			{(t.dayun || []).length ? (
				<Sec title="大运">
					<Grid cols={4}>{t.dayun.map((d, i)=>{ const age = Number(has(d.age) ? d.age : d.dayun_number) || 0; return <LuckCell key={i} from={age} to={age + 9} year={birth ? addDisplayYears(birth, age) : 0} no={d.tiaowen_number || d.tiaowen_key} text={textOf(d.tiaowen)} />; })}</Grid>
				</Sec>
			) : null}
			<TieBanFrame fw={host.frame} pan={pan} />
		</>
	);
}
function TieBanKaoKe({ host }){ return <KaoKe host={host} data={usePanKe(host, tiebanCells)} />; }

// ── 鬼谷分定经 ──
const FEN_ROWS = [['foundation', '基業', '基业'], ['siblings', '兄弟', '兄弟'], ['conduct', '行藏', '行藏'], ['marriage', '婚姻', '婚姻'], ['children', '子息', '子息'], ['harvest', '收成', '收成']];
export function FenDjingView({ host }){
	const { pan } = host;
	const f = pan.fendjing || {};
	const raw = f.raw || {};
	const ming = Array.isArray(raw['命格']) ? raw['命格'] : [f.minggeName, f.minggeText];
	const orig = !!raw['判斷'];
	const keep = orig ? SCRIPT_KEEP_CLASS : EN_KEEP_CLASS;
	const name = <span className={keep}><HansText>{`${ming[0] || '—'}`.trim()}</HansText></span>;
	return (
		<>
			<Strip items={[['两头钳', f.twoGanKey], ['年干', f.yearStem], ['时干', f.hourStem], ['命格', name], ['来源', f.stemOverride ? '手动指定' : '自动换算'], ['组合库', f.dataSize]]} />
			<PillarGrid list={pillarList(pan)} />
			<Grid cols={1}><Cell label="判断" className="is-big"><p className={keep}><HansText>{raw['判斷'] || f.judgment || '—'}</HansText></p></Cell></Grid>
			<Grid cols={2}>
				<Cell label="命格" className="is-big"><strong className="shus-cell-value">{name}</strong><p><Verse text={clean(ming[1])} orig={orig} /></p><VerseActs item={{ no: f.twoGanKey, text: clean(ming[1]), source: 'fendjing' }} /></Cell>
				<Cell label="两头取象"><strong className="shus-cell-value">{f.twoGanKey || '—'}</strong><p><span>{`${f.yearStem || '—'}年干`}</span> · <span>{`${f.hourStem || '—'}时干`}</span></p></Cell>
			</Grid>
			<Sec title="六段断语"><VerseGrid items={FEN_ROWS.map(([k, r, label])=>({ id: k, head: label, text: clean(raw[r] || (f.sections || {})[k]), orig: !!raw[r] }))} /></Sec>
		</>
	);
}

// ── 北极神数 ──
const BEIJI_ORDER = Object.keys(BEIJI_SHORT);
export function BeiJiView({ host }){
	const { pan, view } = host;
	if(view === 'kaoke'){ return <BeiJiKaoKe host={host} />; }
	const b = pan.beiji || {};
	const raw = beijiRaw(b);
	const found = b.search || {};
	const list = (b.queries || []).slice().sort((x, y)=>BEIJI_ORDER.indexOf(x.type) - BEIJI_ORDER.indexOf(y.type)).map((q)=>({
		id: q.type, head: q.label, no: q.code, sub: <><span>{q.palaceName ? `${q.palaceName}宫` : ''}</span>{q.surname ? <> <span>{`· 姓${q.surname}`}</span></> : null}</>,
		text: clean(raw[q.type] || q.verse), orig: false,
	}));
	const hits = [
		...(found.lookup && has(found.lookup.verse) ? [{ id: 'lookup', head: '查的那条', no: found.lookup.code, text: clean(found.lookup.verse), orig: false }] : []),
		...(found.results || []).map((r, i)=>({ id: `${r.code}-${i}`, no: r.code, text: clean(r.verse), orig: false })),
	];
	const gz = `${b.yearStem || ''}${b.yearBranch || ''}`;
	return (
		<>
			<Strip items={[
				['年干支', gz], ['生肖', b.yearShengxiao], ['时辰', b.hourBranch ? `${b.hourBranch}时` : ''],
				['刻', <><span className="shus-num">{b.keValue}</span> · <span>{b.keLabel}</span></>], ['刻法', b.keModeLabel], ['条文库', b.verseCount],
				b.keMode === 'manual' ? ['自动刻', <><span className="shus-num">{b.autoKeValue}</span> · <span>{b.autoKeLabel}</span></>] : null,
			]} />
			<PillarGrid list={[{ label: '年干', ganzhi: b.yearStem }, { label: '年支', ganzhi: b.yearBranch }, { label: '时辰', ganzhi: b.hourBranch, note: keClock(b.hourBranch, Number(b.keValue) - 1) }, { label: '刻分', ganzhi: b.keLabel }]} />
			<Sec title="九项条文" extra={<XQTextAction onClick={()=>host.onView('kaoke')}>{host.chosen >= 0 ? '重新考刻' : '去考刻'}</XQTextAction>}><VerseGrid items={list} /></Sec>
			{hits.length || has(found.keyword) ? <Sec title="检索到的条文" extra={has(found.keyword) ? <span className="shus-quiet"><span>{found.keyword}</span> <span className="shus-num">{found.count}</span></span> : null}>{hits.length ? <VerseGrid items={hits} /> : null}</Sec> : null}
			<Sec title="大运">
				<Grid cols={4}>{(b.dayun || []).map((d)=><LuckCell key={`${d.index}_${d.code}`} from={d.startAge} to={d.endAge} year={yearAtAge(pan, gz, d.startAge)} gz={d.stemBranch} no={d.code} extra={has(d.direction) ? `${d.direction}行` : ''} text={clean(d.verse)} orig={false} />)}</Grid>
			</Sec>
		</>
	);
}
function BeiJiKaoKe({ host }){ return <KaoKe host={host} data={usePanKe(host, beijiCells)} find="beiji" />; }

// ── 南极神数 ──
export function NanJiView({ host }){
	const { pan } = host;
	const n = pan.nanji || {};
	const fp = n.fourPillars || {};
	const q = n.query || {};
	const p = n.password || {};
	const d = n.divine || {};
	const book = useOriginals('nanji');
	const toItem = (e, i)=>{
		const o = book.find(`${e.rawSection || e.section} ${e.rawCode || e.code}`);
		return { id: `${i}`, head: o ? o.no : `${e.section} · ${e.code}`, headOrig: !!o, text: book.ready ? clean(o ? o.text : e.verse) : '', orig: !!o, note: book.ready ? (o ? o.sub : e.comment) : '', noteOrig: !!o, missing: book.ready ? undefined : ' ' };
	};
	const asked = has(host.asked.nanjiSection) || has(host.asked.nanjiJianchu) || has(host.asked.nanjiXiu);
	return (
		<>
			<Strip items={[['宫部', n.palaceSection], ['起盘方式', n.modeLabel], ['年干阴阳', fp.yearYinyang], ['条文库', n.verseCount], ['查询密码', q.code], ['命中数', q.count], ['星图', d.chart ? `第${d.chart}图` : ''], ['推演宫', d.palace], ['宿度', has(d.degree) ? `${d.degree}` : '']]} />
			<PillarGrid list={fourPillars([fp.year, fp.month, fp.day, fp.hour])} />
			{has(n.dayPillarNote) ? <p className="shus-quiet">{n.dayPillarNote}</p> : null}
			{(q.entries || []).length ? <Sec title="查得的条文"><VerseGrid items={q.entries.map(toItem)} /></Sec> : null}
			{asked && q.section && !(q.entries || []).length ? <p className="shus-quiet"><span>{q.section}</span> <span>{q.code}</span> <span>没有条文。</span></p> : null}
			<Sec title="宫部条文"><VerseGrid items={(n.palaceEntries || []).map(toItem)} /></Sec>
			<Sec title="大运"><Grid cols={4}>{(n.daYun || []).map((x)=><LuckCell key={x.index} from={x.startAge} to={x.endAge} year={yearAtAge(pan, fp.year, x.startAge)} gz={x.ganzhi} />)}</Grid></Sec>
			<Sec title="密码与星图">
				<Grid cols={2}>
					<Cell label="密码"><strong className="shus-cell-value">{p.code || '—'}</strong><p>{p.meaning}</p></Cell>
					<Cell label="星图推演"><strong className="shus-cell-value">{[d.chart ? `第${d.chart}图` : '', d.palace, has(d.degree) ? `${d.degree}` : ''].filter(has).join(' · ') || '—'}</strong><p>{d.text}</p></Cell>
				</Grid>
			</Sec>
		</>
	);
}

// ── 蠢子数 ──
// 后端给的农历月日写成「4月24日」,照公历译会成「Apr 24」:英文档先写成农历的念法(四月廿四)再译
const lunarMonthDay = (t)=>{ const m = isUiEnglish() ? /^(\d+)月(\d+)日$/.exec(`${t || ''}`) : null; return m ? lunarDateName(m[1], m[2]) : t; };
const flag = (on, text)=>(on === true ? text : '');
const joinOr = (list)=>{ const t = list.filter(has); return t.length ? t.map((x, i)=><React.Fragment key={i}>{i ? '、' : null}<span>{x}</span></React.Fragment>) : '—'; };
export function ChunZiView({ host }){
	const { pan, view } = host;
	const c = pan.chunzi || {};
	const a = c.analysis || {};
	const fa = a.parents || {}; const sp = a.spouse || {}; const ch = a.children || {};
	const book = useOriginals('chunzi');
	const data = useVerseKe('chunzi', host.branch, host.gender);
	if(view === 'kaoke'){ return <KaoKe host={host} data={data} find="chunzi" />; }
	const toItem = (v, i)=>{
		const o = book.find(v.rawCode || v.code);
		return { id: `${v.rawCode || v.code}_${i}`, head: o ? o.no : v.code, headOrig: !!o, sub: [v.category ? `${v.category}宿` : '', v.star, v.degree ? `${v.degree}度` : '', v.branch].filter(has).join(' · '), text: book.ready ? clean(o ? o.text : v.verse) : '', orig: !!o, missing: book.ready ? undefined : ' ' };
	};
	const s = c.search || {};
	const found = [
		['代码查询', s.lookupResults && s.lookupResults.results && s.lookupResults.results.length ? s.lookupResults.results : (s.lookup && has(s.lookup.verse) ? [s.lookup] : []), ''],
		['关键词', (s.keyword || {}).results, (s.keyword || {}).keyword], ['多标签', (s.tags || {}).results, [].concat((s.tags || {}).tags || []).join(' ')],
		['宿名', (s.mansion || {}).results, (s.mansion || {}).mansion], ['时辰', (s.hour || {}).results, (s.hour || {}).branch],
	].filter((x)=>x[1] && x[1].length);
	return (
		<>
			<Strip cols={4} items={[['命造', c.genderLabel], ['刻法', c.keModeLabel], ['刻数', c.keValueLabel], ['月日匹配', c.lunarModeLabel], ['农历月日', lunarMonthDay(c.lunarText)], ['候选代码', (c.codes || []).length], ['显示数量', c.resultLimit ? `${c.resultLimit}条` : ''], ['条文库', c.verseCount]]} />
			<PillarGrid list={c.pillars} />
			<Grid cols={4}>
				<Cell label="父母"><p>{joinOr([has(fa.father) ? `父属${fa.father}` : '', has(fa.mother) ? `母属${fa.mother}` : '', flag(fa.father_first, '父先亡'), flag(fa.mother_first, '母先亡')])}</p></Cell>
				<Cell label="妻宫"><p>{joinOr([has(sp.zodiac) ? `属${sp.zodiac}` : '', flag(sp.concubine, '侧室'), flag(sp.remarriage, '再娶')])}</p></Cell>
				<Cell label="子息"><p>{joinOr([has(ch.count) ? `${ch.count}` : '', flag(ch.stone_skin, '带石皮')])}</p></Cell>
				<Cell label="事业 / 特记"><p>{joinOr([].concat(a.career || [], a.conflicts || [], a.flags || [], a.longevity ? `寿元${a.longevity}岁` : []))}</p></Cell>
			</Grid>
			<Sec title="候选条文">{(c.verses || []).length ? <VerseGrid items={c.verses.map(toItem)} /> : <p className="shus-quiet">这个时辰没有取到条文</p>}</Sec>
			<OwnKe host={host} data={data} />
			{found.map(([title, list, what])=>(
				<Sec key={title} title={<><span>{title}</span>{has(what) ? <> <span className="shus-quiet" data-horosa-i18n={title === '宿名' ? 'xiu shusuan' : undefined}>{what}</span></> : null}</>}><VerseGrid items={list.map(toItem)} /></Sec>
			))}
		</>
	);
}

// 盘面一页铺完;能逐刻对照的四门多一页「考刻」
export function viewsOf(service, pan){
	const ke = service === 'shaozi' || service === 'beiji' || service === 'chunzi' || (service === 'tieban' && ((pan || {}).tieban || {}).method !== 'suanpan');
	return ke ? [{ key: 'pan', label: '盘面' }, { key: 'kaoke', label: '考刻' }] : [{ key: 'pan', label: '盘面' }];
}

export const SCHOOL_VIEW = { shaozi: ShaoZiView, tieban: TieBanView, fendjing: FenDjingView, beiji: BeiJiView, nanji: NanJiView, chunzi: ChunZiView };
