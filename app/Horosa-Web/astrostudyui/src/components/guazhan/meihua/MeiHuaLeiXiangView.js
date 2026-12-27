// 右栏「类象」:这一卦里出现的几个单卦各代表什么 —— 原书类象表在前,别书所载另列(每条带书名),再是两卦并见与动哪一爻;
// 先列跟所问之事有关的几类,可按门类看、按字搜八卦。
// 下面记起卦当时看见听见的事,立刻算它与体卦的生克、对卦里的吉凶是解还是破。两种盘式下都在。
import { useState } from 'react';
import { XQButton as Button, XQInput as Input, XQSelect as Select } from '../../xq-ui';
import { EN_KEEP_CLASS } from '../../../utils/scriptMode';
import { userNameClass } from '../../../utils/uiEnglish';
import { GUA_NAMES, GUA_ELEM } from '../../gua/meihua/bagua';
import * as he from '../../gua/meihua/data/hexiang';
import { loadLeixiang, loadLeixiangBu, YING_KINDS, MAX_YING } from '../../gua/meihua/facade';
import { buByBook, buByMen, movedOf, searchXiang, twoGua } from '../../gua/meihua/tiyong';
import { TOPIC_LEIXIANG } from '../../gua/meihua/duan';
import { leixiangAt, yingAt } from './bookAt';
import { elemClass } from './MeiHuaBoard';
import { Choices } from './MeiHuaTiYongView';
import { useTable, TableError } from './useTable';
import './meihua.less';

const { Option } = Select;

function YingBox({ a, onYing, onBook }){
	const [kind, setKind] = useState('人事');
	const [gua, setGua] = useState(null);
	const [note, setNote] = useState('');
	const list = a.ying;
	const raw = list.map((y)=>({ kind: y.kind, gua: y.gua, note: y.note }));
	const add = (e)=>{
		e.preventDefault();
		if(!gua){ return; }
		onYing(raw.concat([{ kind, gua, note: note.trim() }]));
		setGua(null); setNote('');
	};
	return (
		<section className="mh-sec">
			<div className="mh-sec-head"><h4>起卦时看见听见什么</h4><button type="button" className="xq-hall-link" onClick={()=>onBook(yingAt())}>翻原文</button></div>
			{list.map((y, i)=>(
				<div key={i} className="mh-item">
					<p className="mh-pair"><span className="mh-key">{y.kind}</span><b className={elemClass(y.elem)}>{`${y.gua}${y.elem}`}</b>
						<button type="button" className="xq-hall-link mh-drop" aria-label={`去掉第 ${i + 1} 条见闻`} onClick={()=>onYing(raw.filter((x, k)=>k !== i))}>去掉</button></p>
					{y.note ? <p className={userNameClass(y.note) || undefined}>{y.note}</p> : null}
					{y.effect === 'none' ? null : <p className="mh-dim"><span>{y.relShort}</span><span className="mh-calc">{y.text}</span></p>}
				</div>
			))}
			{list.length && list[0].effect === 'none' ? <p className="mh-dim">{list[0].text}</p> : null}
			{list.length < MAX_YING ? (
				<form className="mh-ying" onSubmit={add}>
					<Select value={kind} onChange={setKind} aria-label="看见听见的是哪一类">{YING_KINDS.map((k)=><Option key={k} value={k}>{k}</Option>)}</Select>
					<Select value={gua === null ? undefined : gua} onChange={setGua} placeholder="属哪一卦" aria-label="属哪一卦">{GUA_NAMES.map((g)=><Option key={g} value={g}>{`${g}${GUA_ELEM[g]}`}</Option>)}</Select>
					<Input value={note} maxLength={60} onChange={(e)=>setNote(e.target.value)} placeholder="记一句，可不填" aria-label="记一句" />
					<Button htmlType="submit" disabled={!gua}>记下</Button>
				</form>
			) : <p className="mh-dim">记满三条了，去掉一条再加。</p>}
		</section>
	);
}

/** 按字搜:八卦里哪几卦有它,原书与别书一起找 */
function Found({ list, onGua }){
	if(!list.length){ return <p className="mh-dim">没有找到</p>; }
	return list.map((x)=>(
		<div key={x.gua} className="mh-item">
			<p className="mh-pair"><button type="button" className={`mh-gua-btn ${elemClass(GUA_ELEM[x.gua])}`} onClick={()=>onGua(x.gua)}>{`${x.gua}${GUA_ELEM[x.gua]}`}</button></p>
			<dl className="mh-leixiang">{x.list.map((h, i)=>(
				<div key={i}><dt>{h.men}</dt><dd><span className={EN_KEEP_CLASS}>{h.words.join('、')}</span><small className="mh-src">{h.src ? h.src.name : '原书'}</small></dd></div>
			))}</dl>
		</div>
	));
}

/** 别书所载:按门类看(每门下一书一行)或按书看 */
function BuSection({ bu, gua, only }){
	const [by, setBy] = useState('men');
	const list = by === 'men' ? buByMen(bu, gua, only) : buByBook(bu, gua, only);
	return (
		<section className="mh-sec">
			<div className="mh-sec-head"><h4>别书所载</h4><Choices label="别书所载怎么排" value={by} options={[{ value: 'men', label: '按门类' }, { value: 'book', label: '按书' }]} onPick={setBy} /></div>
			{by === 'men' ? (
				<dl className="mh-leixiang">{list.map((m)=>(
					<div key={m.men}><dt>{m.men}</dt><dd>{m.list.map((x)=><p key={x.book.key}><small className="mh-book" title={x.book.name}>{x.book.short}</small><span className={EN_KEEP_CLASS}>{x.text}</span></p>)}</dd></div>
				))}</dl>
			) : list.map((b)=>(
				<div key={b.book.key} className="mh-item">
					<p className="mh-key">{b.book.name}</p>
					<dl className="mh-leixiang">{b.list.map((x)=><div key={x.men}><dt>{x.men}</dt><dd className={EN_KEEP_CLASS}>{x.text}</dd></div>)}</dl>
				</div>
			))}
			{list.length ? null : <p className="mh-dim">别的书没有这几类</p>}
		</section>
	);
}

const YAO = ['初爻', '二爻', '三爻'];
/** 两卦并见、动哪一爻、本卦变卦的取象。先列这一卦里真出现的,「全部」给整张表 */
function HeSection({ gua, a }){
	const [all, setAll] = useState(false);
	const wide = all || !a;
	const inGua = a ? a.leixiang.map((x)=>x.gua) : [];
	const moved = movedOf(a);
	const mates = GUA_NAMES.filter((g)=>he.HE_XIANG[gua][g] && (wide || (g !== gua && inGua.indexOf(g) >= 0)));
	const yaos = he.BIAN_YAO[gua].map((y, i)=>({ ...y, n: i + 1 })).filter((y)=>wide || (moved && moved.gua === gua && moved.yao === y.n && moved.to === y.to));
	const two = twoGua(a).map((x)=>({ ...x, hit: he.GUA64_XIANG[he.shortName(x.name)] })).filter((x)=>x.hit);
	const say = (list)=>list.map(([src, text])=><p key={src}><small className="mh-book" title={he.HE_BOOKS[src].name}>{he.HE_BOOKS[src].short}</small><span className={EN_KEEP_CLASS}>{text}</span></p>);
	const de = he.DE_SHI[gua];
	return (
		<section className="mh-sec">
			<div className="mh-sec-head"><h4>合象与变象</h4>
				{a ? <button type="button" className="xq-hall-link" aria-pressed={all} onClick={()=>setAll(!all)}>{all ? '只看这一卦有的' : '全部'}</button> : null}
			</div>
			<dl className="mh-leixiang mh-he">
				<div><dt>生合得令</dt><dd>{say([['bian', de.de]])}</dd></div>
				<div><dt>刑克耗气</dt><dd>{say([['bian', de.shi]])}</dd></div>
				{yaos.map((y)=><div key={`y${y.n}`} className={!wide || (moved && moved.gua === gua && moved.yao === y.n) ? 'is-now' : undefined}><dt>{`${YAO[y.n - 1]}动变${y.to}`}</dt><dd>{say(y.list)}</dd></div>)}
				{mates.map((g)=><div key={g} className={wide && inGua.indexOf(g) >= 0 && inGua.indexOf(gua) >= 0 && g !== gua ? 'is-now' : undefined}><dt>{`${gua}见${g}`}</dt><dd>{say(he.HE_XIANG[gua][g])}</dd></div>)}
				{two.map((x)=>(
					<div key={x.label}><dt><span>{x.label}</span><span>{x.name}</span></dt><dd>
						{say([['xing', x.hit.xing], ['yi', x.hit.xiang]].filter((l)=>l[1]))}
					</dd></div>
				))}
			</dl>
		</section>
	);
}

const mainTables = ()=>Promise.all([loadLeixiang(), loadLeixiangBu()]).then(([main, bu])=>({ main, bu }));

export default function MeiHuaLeiXiangView({ analysis, gua: picked, onGua, onYing, onBook }){
	const [data, err, retry] = useTable(mainTables);
	const [all, setAll] = useState(false);
	const [men, setMen] = useState('');
	const [query, setQuery] = useState('');
	const a = analysis && !analysis.pending ? analysis : null;
	const inGua = a ? a.leixiang : [];
	const rest = GUA_NAMES.filter((g)=>!inGua.some((x)=>x.gua === g));
	const gua = GUA_NAMES.indexOf(picked) >= 0 ? picked : (a ? a.rows[0].gua : '乾');
	const near = a && TOPIC_LEIXIANG[a.topic.key] ? TOPIC_LEIXIANG[a.topic.key] : [];
	const table = data ? data.main.LEIXIANG[gua] : null;
	const keys = data ? data.main.LEIXIANG_ORDER.filter((k)=>table[k]) : [];
	const wide = all || !near.length;
	const shown = men ? [men] : (wide ? near.concat(keys.filter((k)=>near.indexOf(k) < 0)) : near);
	const only = men ? [men] : (wide ? null : near);
	const found = data && query.trim() ? searchXiang(query, data.main, data.bu, men) : null;
	const pick = (g)=>{ setQuery(''); onGua(g); };
	const tab = (g, roles)=>(
		<button key={g} type="button" className={`mh-gua-tab${roles ? '' : ' is-rest'}`} aria-pressed={g === gua} onClick={()=>pick(g)}>
			<b className={roles ? elemClass(GUA_ELEM[g]) : undefined}>{g}</b>{roles ? <span className="mh-roles">{roles.map((r)=><i key={r}>{r}</i>)}</span> : null}
		</button>
	);
	return (
		<div className="mh-side">
			<div className="mh-gua-tabs" role="group" aria-label="看哪一卦的类象">
				{inGua.map((x)=>tab(x.gua, x.roles))}
				{rest.map((g)=>tab(g, null))}
			</div>
			{data ? (
				<div className="mh-find">
					<Input allowClear value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="搜八卦：马、南方、文书" aria-label="按字搜八卦类象" />
					<Select value={men} onChange={(v)=>setMen(v || '')} aria-label="看哪一门类">
						<Option value="">全部门类</Option>
						{data.bu.BU_ORDER.map((k)=><Option key={k} value={k}>{k}</Option>)}
					</Select>
				</div>
			) : null}
			{found ? <section className="mh-sec"><Found list={found} onGua={pick} /></section> : (
				<>
					<section className="mh-sec">
						<div className="mh-sec-head"><h4>{`${gua}${GUA_ELEM[gua]}`}</h4>
							{near.length && !men ? <button type="button" className="xq-hall-link" aria-pressed={all} onClick={()=>setAll(!all)}>{all ? '只看跟所问有关的' : '全部'}</button> : null}
							<button type="button" className="xq-hall-link" onClick={()=>onBook(leixiangAt(gua))}>翻原文</button>
						</div>
						<TableError err={err} title="类象表没有载入" onRetry={retry} />
						{table ? (
							<dl className="mh-leixiang">
								{shown.filter((k)=>table[k]).map((k)=><div key={k}><dt>{k}</dt><dd className={EN_KEEP_CLASS}>{table[k]}</dd></div>)}
							</dl>
						) : null}
						{table && !shown.some((k)=>table[k]) ? <p className="mh-dim">原书没有这一门</p> : null}
					</section>
					{data ? <BuSection bu={data.bu} gua={gua} only={only} /> : null}
					{men ? null : <HeSection gua={gua} a={a} />}
				</>
			)}
			{a ? <YingBox a={a} onYing={onYing} onBook={onBook} /> : null}
		</div>
	);
}
