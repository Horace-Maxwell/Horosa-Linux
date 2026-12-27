// 右栏「体用」:这一卦按梅花怎么断 —— 占类断语、四行体用表、谁生谁克主什么、日子、体用各诀、怎么起的、爻辞卦辞。
// 取数只用 analyzeMeihua 的结果;两种盘式下都在。原书的话按原文出(EN_KEEP_CLASS:英文 / 日文界面不译),旁边的白话照常换语言。
import { useState } from 'react';
import { EN_KEEP_CLASS } from '../../../utils/scriptMode';
import { SHIBAZHAN } from '../../gua/meihua/data/shibazhan';
import { POSTURES, POSTURE_LABEL } from '../../gua/meihua/yingqi';
import { dongText, faText, yaociNote, zhiNote, HU_FROM_BIAN } from '../../gua/meihua/say';
import { SHENG_TI, KE_TI } from '../../gua/meihua/data/shengkeZhushi';
import { GUA_ELEM, GUA_NAMES } from '../../gua/meihua/bagua';
import { FAWEI_BOOK, GE_SRC, ZHAN_BU } from '../../gua/meihua/data/zhanBu';
import { loadTiyongLun } from '../../gua/meihua/facade';
import { nearLun, otherLine, relTable } from '../../gua/meihua/tiyong';
import { XQSelect as Select } from '../../xq-ui';
import { YaoPicker, elemClass } from './MeiHuaBoard';
import { topicAt } from './bookAt';
import { useTable, TableError } from './useTable';
import './meihua.less';

const { Option } = Select;
const ROW_FROM = { yong: '用卦', tiHu: '体互', yongHu: '用互', bian: '变卦' };

/** 一排文字单选(选中加底线) */
export function Choices({ label, value, options, onPick }){
	const move = (e)=>{
		const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const list = Array.from(e.currentTarget.parentNode.querySelectorAll('[role="radio"]'));
		const next = list[(list.indexOf(e.currentTarget) + d + list.length) % list.length];
		if(next){ next.focus(); next.click(); }
	};
	return (
		<span className="mh-choices" role="radiogroup" aria-label={label}>
			{options.map((o)=>(
				<button key={o.value} type="button" role="radio" className="xq-hall-choice" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1}
					onKeyDown={move} onClick={()=>onPick(o.value)}>{o.label}</button>
			))}
		</span>
	);
}

const Sec = ({ title, extra, children })=>(
	<section className="mh-sec">
		<div className="mh-sec-head"><h4>{title}</h4>{extra || null}</div>
		{children}
	</section>
);

// 逐卦的一张小表(生体八卦、克体八卦、用卦是哪一卦……),这一卦里出现的排在最前
function ByGua({ head, map, now }){
	const list = GUA_NAMES.filter((g)=>map[g]);
	return (
		<div className="mh-item">
			<p className="mh-key">{head}</p>
			<dl className="mh-leixiang">{list.filter((g)=>now.indexOf(g) >= 0).concat(list.filter((g)=>now.indexOf(g) < 0)).map((g)=>(
				<div key={g} className={now.indexOf(g) >= 0 ? 'is-now' : undefined}><dt>{`${g}${GUA_ELEM[g]}`}</dt><dd className={EN_KEEP_CLASS}>{map[g]}</dd></div>
			))}</dl>
		</div>
	);
}

/** 所问那一占的全文:五种关系各怎么说(本书一句、别书一句),再是没收进上面的原句 */
function WholeZhan({ a }){
	const key = a.topic.key;
	const zhan = SHIBAZHAN[key];
	const z = ZHAN_BU[key];
	const f = z.fawei;
	const rels = relTable(key, zhan);
	const yong = a.rows[0].gua;
	const all = Array.from(new Set(a.rows.map((r)=>r.gua)));
	const own = zhan.byYong || zhan.byBian;
	return (
		<div className="mh-whole">
			{f.rel || zhan.lines ? (
				<dl className="mh-leixiang mh-rels">{rels.map((r)=>(
					<div key={r.rel} className={r.rel === a.rows[0].rel ? 'is-now' : undefined}><dt>{r.rel}</dt><dd>
						{r.own ? <p className={EN_KEEP_CLASS}>{r.own}</p> : <p className="mh-dim">这一占没有写</p>}
						{r.other ? <p className="mh-dim"><span className={EN_KEEP_CLASS}>{r.other}</span><small className="mh-src">{FAWEI_BOOK}</small></p> : null}
					</dd></div>
				))}</dl>
			) : <p className="mh-dim">问天时不分体用，书里没有五种关系的断语。</p>}
			<div className="mh-item">
				<p className="mh-key">{zhan.src}</p>
				{[...z.more, ...(zhan.full || [])].map((x)=><p key={x} className={`mh-body ${EN_KEEP_CLASS}`}>{x}</p>)}
			</div>
			{own ? <ByGua head={zhan.byYong ? '用卦是哪一卦' : '变出哪一卦'} map={own} now={[zhan.byYong ? yong : a.rows[3].gua]} /> : null}
			{z.ge ? <div className="mh-item"><p className="mh-key">{GE_SRC}</p>{z.ge.map((x)=><p key={x} className={`mh-body ${EN_KEEP_CLASS}`}>{x}</p>)}</div> : null}
			<div className="mh-item">
				<p className="mh-key"><span>{FAWEI_BOOK}</span><span className="mh-calc">{f.pian}</span></p>
				{f.notes.map((x)=><p key={x} className={`mh-body ${EN_KEEP_CLASS}`}>{x}</p>)}
			</div>
			{f.byYong ? <ByGua head={f.byYongHead} map={f.byYong} now={[yong]} /> : null}
			{f.byGua ? <ByGua head={f.byGuaHead} map={f.byGua} now={key === 'fenmu' ? [a.ti.gua, yong] : all} /> : null}
		</div>
	);
}

function TopicSection({ a, onTopic, onBook }){
	const [whole, setWhole] = useState(false);
	const t = a.topic;
	const other = otherLine(a);
	const alts = t.alts.indexOf(t.key) >= 0 ? t.alts : t.alts.concat([t.key]);
	return (
		<Sec title={`问${t.name}`} extra={<button type="button" className="xq-hall-link" onClick={()=>onBook(topicAt(t.key))}>翻原文</button>}>
			{alts.length > 1 ? (
				<div className="mh-line"><span className="mh-key">看成</span>
					<Choices label="看成哪一占" value={t.key} options={alts.map((k)=>({ value: k, label: SHIBAZHAN[k].name }))} onPick={(k)=>onTopic(k === t.auto ? null : k)} />
				</div>
			) : null}
			{t.line ? <p className={`mh-quote ${EN_KEEP_CLASS}`}>{t.line}</p> : null}
			{a.verdict.tianshi ? (
				<div className="mh-line mh-counts">{a.verdict.tianshi.counts.map((c)=>(
					<span key={c.gua} className={c.off ? 'is-off' : undefined}><b>{c.gua}</b><i>{c.n}</i></span>
				))}</div>
			) : null}
			{a.verdict.tianshi ? a.verdict.lines.map((x)=><p key={x} className={`mh-quote ${EN_KEEP_CLASS}`}>{x}</p>) : null}
			{other ? <p className="mh-dim"><span className={EN_KEEP_CLASS}>{other}</span><small className="mh-src">{FAWEI_BOOK}</small></p> : null}
			{t.byGua ? <p className="mh-pair"><span className="mh-key">{`${t.byGua.on === 'yong' ? '用卦' : '变卦'}${t.byGua.gua}`}</span><span className={EN_KEEP_CLASS}>{t.byGua.text}</span></p> : null}
			{t.notes.map((x)=><p key={x} className={`mh-dim ${EN_KEEP_CLASS}`}>{x}</p>)}
			<button type="button" className="xq-hall-link mh-more" aria-expanded={whole} onClick={()=>setWhole(!whole)}>{whole ? '收起这一占' : '这一占的全文'}</button>
			{whole ? <WholeZhan a={a} /> : null}
		</Sec>
	);
}

const TABLE_HEAD = ['位置', '哪一卦', '与体', '当令', '先后'];
function TiYongTable({ a, onGua }){
	const row = (key, label, gua, elem, rel, qi, stage)=>(
		<tr key={key} className={key === 'ti' ? 'is-ti' : undefined}>
			<th scope="row">{label}</th>
			<td><button type="button" className={`mh-gua-btn ${elemClass(elem)}`} onClick={()=>onGua(gua)} title="看这一卦的类象">{`${gua}${elem}`}</button></td>
			<td>{rel}</td>
			<td>{qi || '—'}</td>
			<td>{stage}</td>
		</tr>
	);
	return (
		<table className="mh-table">
			<thead><tr>{TABLE_HEAD.map((t)=><th key={t} scope="col">{t}</th>)}</tr></thead>
			<tbody>
				{row('ti', '体卦', a.ti.gua, a.ti.elem, '—', a.ti.qi, '—')}
				{a.rows.map((r)=>row(r.key, r.label, r.gua, r.elem, r.relShort, r.qi, r.stage))}
			</tbody>
		</table>
	);
}

function ZhuShi({ a }){
	const [all, setAll] = useState(false);
	const z = a.zhushi;
	const nowOf = (kind)=>z.items.filter((it)=>it.kind === kind).map((it)=>it.gua);
	return (
		<Sec title="生体克体，主什么" extra={<button type="button" className="xq-hall-link" aria-pressed={all} onClick={()=>setAll(!all)}>{all ? '只看这一卦有的' : '八卦全表'}</button>}>
			{z.items.map((it)=>(
				<div key={`${it.kind}${it.gua}`} className="mh-item">
					<p className="mh-pair"><span className="mh-key">{it.kind === 'sheng' ? '生体' : '克体'}</span><b className={elemClass(it.elem)}>{`${it.gua}${it.elem}`}</b><span className="mh-from">{it.from.map((k)=><span key={k}>{ROW_FROM[k]}</span>)}</span></p>
					<p className={`mh-body ${EN_KEEP_CLASS}`}>{it.text}</p>
					{it.beiKe.length ? <p className="mh-dim">{`又受${it.beiKe.map((x)=>`${x}${GUA_ELEM[x]}`).join('、')}克，力量减轻`}</p> : null}
				</div>
			))}
			{z.neither ? <p className={`mh-body ${EN_KEEP_CLASS}`}>{z.neither}</p> : null}
			{all ? <><ByGua head="生体之卦" map={SHENG_TI} now={nowOf('sheng')} /><ByGua head="克体之卦" map={KE_TI} now={nowOf('ke')} /></> : null}
			{a.dang.ti || a.dang.yong ? <p className="mh-dim"><span>{`体党 ${a.dang.ti}，用党 ${a.dang.yong}`}</span>{a.dang.note ? <span className="mh-calc">{a.dang.note}</span> : null}</p> : null}
		</Sec>
	);
}

const LUN_FIRST = 5;
/** 体用各诀:先列这一卦用得着的,「全部」按类看 */
function LunSection({ a }){
	const [data, err, retry] = useTable(loadTiyongLun);
	const [all, setAll] = useState(false);
	const [group, setGroup] = useState('');
	const [more, setMore] = useState(false);
	const near = data ? nearLun(data.TIYONG_LUN, a) : [];
	const list = !data ? [] : (all ? data.TIYONG_LUN.filter((x)=>!group || x.group === group) : (more ? near : near.slice(0, LUN_FIRST)));
	const pick = (e)=>setGroup(e || '');
	return (
		<Sec title="体用各诀" extra={data ? <button type="button" className="xq-hall-link" aria-pressed={all} onClick={()=>setAll(!all)}>{all ? '只看这一卦用得着的' : `全部 ${data.TIYONG_LUN.length} 条`}</button> : null}>
			<TableError err={err} onRetry={retry} />
			{all && data ? (
				<Select className="mh-lun-pick" value={group} onChange={pick} aria-label="看哪一类">
					<Option value="">全部各类</Option>
					{data.LUN_GROUPS.map((g)=><Option key={g.key} value={g.key}>{g.name}</Option>)}
				</Select>
			) : null}
			{list.map((x, i)=>(
				<div key={x.key} className="mh-item mh-lun">
					{all && !group && (!i || list[i - 1].group !== x.group) ? <h5>{data.LUN_GROUPS.find((g)=>g.key === x.group).name}</h5> : null}
					<p className="mh-lun-head"><b>{x.name}</b><small className="mh-src">{x.src}</small></p>
					<p>{x.say}</p>
					<p className={`mh-dim ${EN_KEEP_CLASS}`}>{x.text}</p>
				</div>
			))}
			{!all && near.length > LUN_FIRST ? <button type="button" className="xq-hall-link mh-more" aria-expanded={more} onClick={()=>setMore(!more)}>{more ? '收起' : `再看 ${near.length - LUN_FIRST} 条`}</button> : null}
		</Sec>
	);
}

function Days({ a, onPosture }){
	const q = a.yingqi;
	const c = q.cheng;
	return (
		<Sec title="日子">
			{q.ji.map((d)=><p key={`j${d.gua}`} className="mh-pair"><span className="mh-key">转好</span><b>{d.text}</b><span className="mh-dim">{`${d.gua}${GUA_ELEM[d.gua]}生体，${d.speed}`}</span></p>)}
			{q.xiong.map((d)=><p key={`x${d.gua}`} className="mh-pair"><span className="mh-key">有阻</span><b>{d.text}</b><span className="mh-dim">{`${d.gua}${GUA_ELEM[d.gua]}克体`}</span></p>)}
			{!q.ji.length && !q.xiong.length ? <p className="mh-body">卦里没有生体、克体的卦，日子看体卦自己的时令。</p> : null}
			{q.zu.length ? <p className="mh-dim"><span>有生又有克，中间有阻：</span>{q.zu.map((z)=><span key={z.gua} className="mh-from-one">{`${z.gua}${GUA_ELEM[z.gua]}克体阻${z.n}日`}</span>)}</p> : null}
			{c ? (
				<div className="mh-item">
					<p className="mh-pair"><span className="mh-key">近事</span><b>{`${c.n} 日`}</b><span className="mh-dim">{`成卦之数 ${c.base}`}</span></p>
					<div className="mh-line"><span className="mh-key">问的时候</span><Choices label="问的时候坐着、站着还是走着" value={c.posture} options={POSTURES.map((k)=>({ value: k, label: POSTURE_LABEL[k] }))} onPick={onPosture} /></div>
					<p className="mh-dim">坐着加倍，站着照数，走着取半。</p>
				</div>
			) : null}
			{q.quan ? (
				<div className="mh-item">
					<p className="mh-pair"><span className="mh-key">久远的事</span><b>{q.quan.n}</b><span className="mh-dim">全卦之数</span></p>
					<p className="mh-dim">{q.quan.parts.map((p, i)=><span key={i} className="mh-part">{`${p.gua}${p.n}`}</span>)}</p>
					<p className="mh-dim">屋宅器物这类长久的事才用：耐久的按年，近的按月、按日。</p>
				</div>
			) : null}
		</Sec>
	);
}

/** 怎么起的:起法 + 一步一行的演算。左栏「怎么算的」与这里同一件 */
export function CastSteps({ cast, fa }){
	const steps = (cast && cast.steps) || [];
	return (
		<div className="mh-steps">
			{fa ? <p className="mh-pair"><span className="mh-key">起法</span><b>{fa}</b></p> : null}
			{steps.map((s, i)=>(
				<div key={i} className="mh-step"><span className="mh-key">{s.label}</span><span className="mh-step-detail">{s.detail}</span><b>{s.value}</b></div>
			))}
		</div>
	);
}

export default function MeiHuaTiYongView({ analysis: a, guaDesc, onTopic, onPosture, onPick, onGua, onBook }){
	if(!a){ return <div className="mh-side"><p className="mh-dim">还没起卦</p></div>; }
	if(a.pending){
		return <div className="mh-side"><Sec title="先选梅花看哪一爻"><p className="mh-body">{dongText(a)}</p><YaoPicker value={null} onPick={onPick} /></Sec></div>;
	}
	const org = guaDesc && guaDesc.guaOrg;
	const yc = a.yaoci.list.filter((y)=>y.text);
	return (
		<div className="mh-side">
			<TopicSection key={a.topic.key} a={a} onTopic={onTopic} onBook={onBook} />
			<Sec title="体用生克">
				<TiYongTable a={a} onGua={onGua} />
				{a.verdict.tianshi ? null : <p className="mh-body mh-say">{a.verdict.lines.map((x, i)=><span key={i}>{x}</span>)}</p>}
				{a.hu.fromBian ? <p className="mh-dim">{HU_FROM_BIAN}</p> : null}
				{zhiNote(a) ? <p className="mh-dim">{zhiNote(a)}</p> : null}
			</Sec>
			{/* 问天时「不分体用，全观诸卦」:生体克体主什么、按体用推的日子都不列 */}
			{a.verdict.tianshi ? null : <ZhuShi a={a} />}
			{a.verdict.tianshi ? null : <Days a={a} onPosture={onPosture} />}
			<LunSection a={a} />
			<Sec title="怎么起的">
				<CastSteps cast={{ steps: a.steps }} fa={faText(a)} />
				<p className="mh-dim"><span>{dongText(a)}</span>{a.dong.calc ? <span className="mh-calc">{a.dong.calc}</span> : null}</p>
			</Sec>
			{yc.length || (org && org['卦辞']) ? (
				<Sec title="爻辞与卦辞">
					{yaociNote(a) ? <p className="mh-dim">{yaociNote(a)}</p> : null}
					{yc.map((y)=><div key={y.pos} className="mh-item"><p className={`mh-quote ${EN_KEEP_CLASS}`}>{y.text}</p>{y.xiang ? <p className={`mh-dim ${EN_KEEP_CLASS}`}>{`象曰：${y.xiang}`}</p> : null}</div>)}
					{org && org['卦辞'] ? <p className={`mh-body ${EN_KEEP_CLASS}`}>{org['卦辞']}</p> : null}
				</Sec>
			) : null}
		</div>
	);
}
