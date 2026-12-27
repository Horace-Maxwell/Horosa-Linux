// 名人录左栏:检索筛选,一整块面板。表(关键词、模式、范围、性别、出生年、Rodden、排序)→ 盘面(太阳星座那一格,现在四种技法都能选)→ 分类 → 职业、生平事件、出生地、年代、生日 → 清空全部筛选。
// 点一下就筛,再点一下取消;已选的条件在中栏顶上另列一排,可以逐条去掉。
import React, { useEffect, useMemo, useState } from 'react';
import { XQInput, XQSegmented } from '../xq-ui';
import { EN_KEEP_CLASS, ensureScriptConverter, matchesUserQuery } from '../../utils/scriptMode';
import { signElementInk } from '../../utils/signElementInk';
import { GAN, ZHI, MAIN_STARS } from '../../utils/astrodata/celebrityPillars';
import { OCCUPATION_GROUPS } from '../../utils/astrodata/celebrityOccupations';
import { EVENT_GROUPS, eventGroupOf } from '../../utils/astrodata/celebrityDirectory';
import { eventText } from './rollEvents';
import RailSection from './RailSection';
import RollSearch, { Field, YearInput } from './RollSearch';
import { TAG_KIND_TEXT, searchTags, tagCatalog, tagOn } from './rollTags';
import { SIGN_IDS, TECHNIQUES, TECH_SCOPE, animalOf, dateText, signGlyph, signName, ganElement, zhiElement, lordName, pinyinOf, JU_TEXT, LORD_ORDER, branchesOfLord } from './rollText';

const nf = (n)=>`${n}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const same = (a, b)=>JSON.stringify(a) === JSON.stringify(b);

// 几列小格:每格一个选项(字形 / 名字 / 人数),选中的描金
function Cells({ columns, options, value, onPick, label, className = '' }){
	return (
		<div className={`adb-cells ${className}`.trim()} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} role="group" aria-label={label}>
			{options.map((o)=>(
				<button key={o.key} type="button" className={o.big ? 'is-big' : undefined} title={o.title} aria-label={o.title} style={o.fill && same(value, o.value) ? { background: o.fill } : undefined} aria-pressed={same(value, o.value)} disabled={!o.count && !same(value, o.value)} onClick={()=>onPick(same(value, o.value) ? null : o.value)}>
					{o.glyph ? <span className="adb-glyph" style={{ color: o.ink }} aria-hidden="true">{o.glyph}</span> : null}
					{o.char ? <span className={`adb-cell-lead ${EN_KEEP_CLASS}`}>{o.char}</span> : null}
					{o.title ? null : <span className={o.big ? `adb-cell-char ${EN_KEEP_CLASS}` : 'adb-cell-name'} style={o.big && o.ink ? { color: o.ink } : undefined}>{o.name}</span>}
					{o.note ? <span className="adb-cell-note">{o.note}</span> : null}
					{o.title || o.count === undefined ? null : <span className="adb-cell-count">{nf(o.count)}</span>}
				</button>
			))}
		</div>
	);
}
// 一行一条的清单
function Lines({ options, value, onPick }){
	return (
		<ul className="adb-lines">
			{options.map((o)=>(
				<li key={o.key}>
					<button type="button" aria-pressed={same(value, o.value)} onClick={()=>onPick(same(value, o.value) ? null : o.value)}>
						<span className={o.keep || undefined}>{o.name}</span><span>{nf(o.count)}</span>
					</button>
				</li>
			))}
		</ul>
	);
}
// 大类 → 细目 两级
function Tree({ groups, value, onPick, openKey }){
	const [open, setOpen] = useState(openKey || null);
	return (
		<ul className="adb-lines adb-tree">
			{groups.filter((g)=>g.count > 0).map((g)=>(
				<li key={g.key}>
					<button type="button" aria-expanded={open === g.key} aria-pressed={g.value !== undefined && same(value, g.value)} onClick={()=>setOpen(open === g.key ? null : g.key)}>
						<span className={g.keep || undefined}>{g.name}</span><span>{nf(g.count)}</span>
					</button>
					{open === g.key ? (
						<Lines value={value} onPick={onPick} options={(g.value !== undefined ? [{ key: '*', name: g.allName || '全部', count: g.count, value: g.value }] : []).concat(g.items)} />
					) : null}
				</li>
			))}
		</ul>
	);
}

function useBase(index, facet, view){
	return useMemo(()=>(index.ready(facet) ? index.baseFor(facet, view) : null), [index, facet, view]);
}
function Waiting({ text = '正在推算，稍等…' }){ return <p className="adb-wait">{text}</p>; }

// 十二星座两排六格,下面一行图例
const ELEMENTS = ['火', '土', '风', '水'];
function SignFacet({ index, view, facet, value, onPick, label }){
	const base = useBase(index, facet, view);
	const counts = index.countBy(base, facet, SIGN_IDS.map((_, s)=>({ s })));
	const s = value ? value.s : null;
	const degrees = useMemo(()=>(s === null ? [] : index.countBy(base, facet, Array.from({ length: 30 }, (_, d)=>({ s, d })))), [index, base, facet, s]);
	return (
		<>
			<Cells columns={6} className="is-signs" label={label} value={value ? { s: value.s } : null} onPick={(v)=>onPick(v)}
				options={SIGN_IDS.map((id, k)=>({ key: id, value: { s: k }, glyph: signGlyph(k), fill: signElementInk(id), title: `${signName(k)} ${counts[k] === undefined ? '' : nf(counts[k])}`.trim(), count: counts[k] }))} />
			<div className="adb-legend" data-horosa-i18n="elemshort">{ELEMENTS.map((t, k)=><span key={t}><i style={{ background: signElementInk(SIGN_IDS[k]) }} aria-hidden="true" /><span>{t}</span></span>)}</div>
			{s === null ? null : (
				<div className="adb-degrees">
					<div className="adb-degrees-head">落在第几度</div>
					<div className="adb-degrees-grid">
						{degrees.map((n, d)=>(
							<button key={d} type="button" aria-pressed={value.d === d} aria-label={`${d}°`} title={`${d}° · ${n}`} disabled={!n} onClick={()=>onPick(value.d === d ? { s } : { s, d })}>{d}</button>
						))}
					</div>
				</div>
			)}
		</>
	);
}
// names = 词(星名、局名),不给 = 单个干支(大字;英文界面注拼音);leads = 词前面的地支
function CharFacet({ index, view, facet, value, onPick, chars, columns, names, leads, inkOf, label, values, lang }){
	const base = useBase(index, facet, view);
	if(!base){ return <Waiting />; }
	const vals = values || chars.map((_, k)=>k);
	const counts = index.countBy(base, facet, vals);
	return <Cells columns={columns} label={label} value={value === undefined ? null : value} onPick={onPick}
		options={chars.map((ch, k)=>({ key: ch, value: vals[k], big: !names, char: leads ? leads[k] : null, name: ch, note: !names && lang === 'en' ? pinyinOf(ch) : null, ink: inkOf ? inkOf(ch) : undefined, count: counts[k] }))} />;
}
const baziInk = (el)=>(el ? `var(--horosa-bazi-${el})` : undefined);
const ganInk = (ch)=>baziInk(ganElement(ch));
const zhiInk = (ch)=>baziInk(zhiElement(ch));
const ZHI_FROM_YIN = '寅卯辰巳午未申酉戌亥子丑'.split('');

function JobFacet({ index, view, value, onPick }){
	const base = useBase(index, 'job', view);
	const groups = useMemo(()=>(base ? OCCUPATION_GROUPS.map((g, k)=>{
		const counts = index.countBy(base, 'job', [{ group: k }].concat(g.items.map((o)=>o.key)));
		return {
			key: g.zh, name: g.zh, count: counts[0], value: { group: k }, allName: '这一类全部',
			items: g.items.map((o, x)=>({ key: o.key, name: o.zh, value: o.key, count: counts[x + 1] })).filter((o)=>o.count),
		};
	}) : []), [index, base]);
	if(!base){ return <Waiting text="正在从简介里认职业…" />; }
	const at = value ? (value.group === undefined ? OCCUPATION_GROUPS.find((g)=>g.items.some((o)=>o.key === value)) : OCCUPATION_GROUPS[value.group]) : null;
	const opened = at ? at.zh : null;
	return (
		<>
			<Tree groups={groups} value={value} onPick={onPick} openKey={opened} />
			<p className="adb-side-note">按英文简介的第一句归类，一人可以在几类里；没有简介的不在内。</p>
		</>
	);
}
function EventFacet({ index, view, value, onPick }){
	const base = useBase(index, 'event', view);
	const groups = useMemo(()=>{
		if(!base){ return []; }
		const types = index.directory.eventTypes;
		const groupAt = types.map(eventGroupOf);
		const byType = new Array(types.length).fill(0);
		const byGroup = EVENT_GROUPS.map(()=>0);
		base.forEach((i)=>{
			const seen = {};
			index.eventsAt(i, (t)=>{ byType[t] += 1; const g = groupAt[t]; if(!seen[g]){ seen[g] = true; byGroup[g] += 1; } });
		});
		return EVENT_GROUPS.map((g, k)=>({
			key: g.key, name: g.zh, count: byGroup[k], value: { group: k }, allName: '这一类全部',
			items: types.map((t, x)=>({ key: t, name: eventText(t), count: byType[x], value: { group: k, type: t }, at: groupAt[x] })).filter((o)=>o.at === k && o.count).sort((a, b)=>b.count - a.count),
		}));
	}, [index, base]);
	if(!base){ return <Waiting text="正在整理生平事件…" />; }
	return <Tree groups={groups} value={value} onPick={onPick} openKey={value ? EVENT_GROUPS[value.group].key : null} />;
}
function PlaceFacet({ index, view, value, onPick, lang }){
	const [find, setFind] = useState('');
	const [folded, setFolded] = useState(false);   // 简繁对照到了没有:没到时用繁体找不到简体的地名
	useEffect(()=>{ let cancelled = false; ensureScriptConverter().then(()=>{ if(!cancelled){ setFolded(true); } }); return ()=>{ cancelled = true; }; }, []);
	const [all, setAll] = useState(false);
	const [open, setOpen] = useState(null);
	const base = useBase(index, 'place', view);
	const places = index.places();
	const counts = useMemo(()=>{
		const m = new Int32Array(places.nodes.length);
		base.forEach((i)=>{ for(let k = places.leaf[i]; k >= 0; k = places.nodes[k].up){ m[k] += 1; } });
		return m;
	}, [places, base]);
	const nameOf = (n)=>(lang === 'zh' ? n.zh : n.en);
	const option = (k)=>({ key: places.nodes[k].key, value: places.nodes[k].key, name: nameOf(places.nodes[k]), count: counts[k] });
	const childrenOf = (up)=>places.nodes.map((n, k)=>k).filter((k)=>places.nodes[k].up === up && counts[k]).sort((a, b)=>counts[b] - counts[a]);
	const q = find.trim();
	const found = useMemo(()=>(q ? places.nodes.map((n, k)=>k).filter((k)=>counts[k] && (matchesUserQuery(places.nodes[k].zh, q, { anyScript: true }) || matchesUserQuery(`${places.nodes[k].en} / ${places.nodes[k].aka || ''}`, q))).sort((a, b)=>counts[b] - counts[a]).slice(0, 40) : null), [q, places, counts, folded]);   // eslint-disable-line react-hooks/exhaustive-deps
	const withUp = (k)=>{ const n = places.nodes[k]; const up = n.up >= 0 ? places.nodes[n.up] : null; return { ...option(k), name: up ? `${nameOf(n)} · ${nameOf(up)}` : nameOf(n) }; };
	const branch = (k, depth)=>{
		const kids = childrenOf(k);
		const isOpen = open !== null && open >= 0 && (open === k || places.nodes[open].up === k);
		return (
			<li key={k}>
				<button type="button" aria-expanded={kids.length ? !!isOpen : undefined} aria-pressed={same(value, places.nodes[k].key)} onClick={()=>(kids.length ? setOpen(isOpen ? (depth ? places.nodes[k].up : null) : k) : onPick(same(value, places.nodes[k].key) ? null : places.nodes[k].key))}>
					<span>{nameOf(places.nodes[k])}</span><span>{nf(counts[k])}</span>
				</button>
				{isOpen ? (
					<ul className="adb-lines">
						<li><button type="button" aria-pressed={same(value, places.nodes[k].key)} onClick={()=>onPick(same(value, places.nodes[k].key) ? null : places.nodes[k].key)}><span>全部</span><span>{nf(counts[k])}</span></button></li>
						{kids.slice(0, 60).map((c)=>(places.nodes[c].level === 1 ? branch(c, depth + 1) : (
							<li key={c}><button type="button" aria-pressed={same(value, places.nodes[c].key)} onClick={()=>onPick(same(value, places.nodes[c].key) ? null : places.nodes[c].key)}><span>{nameOf(places.nodes[c])}</span><span>{nf(counts[c])}</span></button></li>
						)))}
						{kids.length > 60 ? <li className="adb-side-note">{`还有 ${nf(kids.length - 60)} 处，在上面写名字就能找到。`}</li> : null}
					</ul>
				) : null}
			</li>
		);
	};
	const roots = childrenOf(-1);
	return (
		<>
			<XQInput size="small" allowClear value={find} onChange={(e)=>setFind(e.target.value)} placeholder="国家或城市" aria-label="找出生地" />
			{found ? (found.length ? <Lines options={found.map(withUp)} value={value} onPick={onPick} /> : <p className="adb-wait">没有这个地方。</p>) : (
				<ul className="adb-lines adb-tree">
					{(all ? roots : roots.slice(0, 12)).map((k)=>branch(k, 0))}
					{roots.length > 12 ? <li><button type="button" className="adb-more" onClick={()=>setAll(!all)}>{all ? '收起' : `其余 ${roots.length - 12} 个国家和地区`}</button></li> : null}
				</ul>
			)}
		</>
	);
}
// 年代:十年一格(填某一年在上面的表里)
function YearFacet({ index, view, facet, value, onPick }){
	const base = useBase(index, facet, view);
	const yearAt = facet === 'born' ? index.yearOf : index.deathOf;
	const rows = useMemo(()=>{
		if(!base){ return []; }
		const m = index.tally(base, (i)=>{ const y = yearAt(i); return y > 0 ? (y < 1800 ? Math.floor(y / 100) * 100 : Math.floor(y / 10) * 10) : null; });
		return Array.from(m.keys()).sort((a, b)=>b - a).map((from)=>({ from, to: from + (from < 1800 ? 99 : 9), count: m.get(from) }));
	}, [index, base, yearAt]);
	if(!base){ return <Waiting text="正在整理逝世年份…" />; }
	return <Cells columns={2} label={facet === 'born' ? '出生年代' : '逝世年代'} value={value || null} onPick={onPick} options={rows.map((r)=>({ key: r.from, value: { from: r.from, to: r.to }, name: `${r.from}–${r.to < 1800 ? r.to : `${r.to}`.slice(2)}`, count: r.count }))} />;
}
function BirthdayFacet({ index, view, value, onPick, today, lang }){
	const month = value ? +value.slice(0, 2) : null;
	const [open, setOpen] = useState(month || +today.slice(0, 2));
	const base = useBase(index, 'birthday', view);
	const mm = `${open}`.padStart(2, '0');
	const days = useMemo(()=>{ const n = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][open - 1]; return Array.from({ length: n }, (_, k)=>`${mm}-${`${k + 1}`.padStart(2, '0')}`); }, [open, mm]);
	const counts = useMemo(()=>{ const m = index.tally(base, (i)=>index.birthdayOf(i)); return days.map((d)=>m.get(d) || 0); }, [index, base, days]);
	return (
		<>
			<button type="button" className="adb-more adb-today" aria-pressed={value === today} onClick={()=>onPick(value === today ? null : today)}>今天生日的人</button>
			<div className="adb-months" role="group" aria-label="月份">
				{Array.from({ length: 12 }, (_, k)=>k + 1).map((m)=>(<button key={m} type="button" aria-pressed={open === m} onClick={()=>{ setOpen(m); }}>{dateText({ month: m }, lang, true)}</button>))}
			</div>
			<div className="adb-degrees-grid adb-days">
				{days.map((d, k)=>(<button key={d} type="button" aria-pressed={value === d} aria-label={dateText({ month: open, day: k + 1 }, lang)} title={`${counts[k]}`} disabled={!counts[k]} onClick={()=>onPick(value === d ? null : d)}>{k + 1}</button>))}
			</div>
			<button type="button" className="adb-more" aria-pressed={value === mm} onClick={()=>onPick(value === mm ? null : mm)}>{lang === 'en' ? `All of ${dateText({ month: open }, lang)}` : `整个 ${open} 月`}</button>
		</>
	);
}
function PlainFacet({ index, view, facet, value, onPick, options }){
	const base = useBase(index, facet, view);
	const counts = index.countBy(base, facet, options.map((o)=>o.value));
	return <Lines value={value === undefined ? null : value} onPick={onPick} options={options.map((o, k)=>({ ...o, key: `${o.value}`, count: counts[k] })).filter((o)=>o.count || same(value, o.value))} />;
}

function PalaceFacet(props){
	const { index, facet } = props;
	const p = index.palaces;
	if(p && !(facet === 'qzBody' ? p.frame.body : p.frame.life)){ return <p className="adb-side-note">{facet === 'qzBody' ? '现在用的宿度制或身宫法要逐人起盘才定得了身宫，这一项先不能筛。' : '现在用的宿度制或命度法要逐人起盘才定得了命宫，这一项先不能筛。'}</p>; }
	return <CharFacet {...props} />;
}
const STAR_NAMES = MAIN_STARS.concat(['无主星']);
const ZHI_LIST = ZHI.split('');
// 每一项:名字、在目录里怎么展开、选中后怎么说
export const SECTIONS = {
	sun: { label: '太阳', body: (p)=><SignFacet {...p} facet="sun" label="太阳星座" /> },
	moon: { label: '月亮', body: (p)=><SignFacet {...p} facet="moon" label="月亮星座" /> },
	asc: { label: '上升', body: (p)=><SignFacet {...p} facet="asc" label="上升星座" /> },
	dayGan: { label: '日主', body: (p)=><CharFacet {...p} facet="dayGan" columns={5} chars={GAN.split('')} inkOf={ganInk} label="日主" /> },
	monthZhi: { label: '月令', body: (p)=><CharFacet {...p} facet="monthZhi" columns={4} chars={ZHI_FROM_YIN} values={ZHI_FROM_YIN.map((z)=>ZHI.indexOf(z))} inkOf={zhiInk} label="月令" /> },
	dayZhi: { label: '日支', body: (p)=><CharFacet {...p} facet="dayZhi" columns={4} chars={ZHI_LIST} inkOf={zhiInk} label="日支" /> },
	yearGan: { label: '年干', body: (p)=><CharFacet {...p} facet="yearGan" columns={5} chars={GAN.split('')} inkOf={ganInk} label="年干" /> },
	yearZhi: { label: '年支', body: (p)=><CharFacet {...p} facet="yearZhi" columns={p.lang === 'zh' ? 3 : 2} names leads={ZHI_LIST} chars={ZHI_LIST.map((z, k)=>animalOf(k, p.lang))} label="年支" /> },
	hourZhi: { label: '时支', body: (p)=><CharFacet {...p} facet="hourZhi" columns={4} chars={ZHI_LIST} inkOf={zhiInk} label="时支" /> },
	zwStar: { label: '命宫主星', body: (p)=><CharFacet {...p} facet="zwStar" columns={2} names chars={STAR_NAMES} values={MAIN_STARS.concat(['none'])} label="命宫主星" /> },
	zwLife: { label: '命宫在', body: (p)=><CharFacet {...p} facet="zwLife" columns={4} chars={ZHI_LIST} label="命宫地支" /> },
	zwJu: { label: '五行局', body: (p)=><CharFacet {...p} facet="zwJu" columns={2} names chars={[2, 3, 4, 5, 6].map((k)=>JU_TEXT[k])} values={[2, 3, 4, 5, 6]} label="五行局" /> },
	qzLord: { label: '命主', body: (p)=><PalaceFacet {...p} facet="qzLord" columns={2} names chars={LORD_ORDER.map(lordName)} values={LORD_ORDER.map(branchesOfLord)} label="命主" /> },
	qzLife: { label: '命宫在', body: (p)=><PalaceFacet {...p} facet="qzLife" columns={4} chars={ZHI_LIST} label="命宫地支" /> },
	qzBody: { label: '身宫在', body: (p)=><PalaceFacet {...p} facet="qzBody" columns={4} chars={ZHI_LIST} label="身宫地支" /> },
	job: { label: '职业', body: (p)=><JobFacet {...p} /> },
	event: { label: '生平事件', body: (p)=><EventFacet {...p} /> },
	place: { label: '出生地', body: (p)=><PlaceFacet {...p} /> },
	born: { label: '出生年代', body: (p)=><YearFacet {...p} facet="born" /> },
	died: { label: '逝世年代', body: (p)=>(<><Field label="逝世年"><YearInput facet="died" label="逝世年份" filters={{ died: p.value }} onFilter={(_, v)=>p.onPick(v)} /></Field><YearFacet {...p} facet="died" /></>) },
	birthday: { label: '生日', body: (p)=><BirthdayFacet {...p} /> },
	gender: { label: '性别', body: (p)=><PlainFacet {...p} facet="gender" options={[{ value: 1, name: '男' }, { value: 0, name: '女' }, { value: -1, name: '未知' }]} /> },
	rodden: { label: '资料等级', body: (p)=>(<><PlainFacet {...p} facet="rodden" options={[{ value: 'AA', name: 'AA 出生证或当时的记录' }, { value: 'A', name: 'A 本人、家人或报道所说' }]} /></>) },
};
export const CHART_SECTIONS = {
	astro: ['sun', 'moon', 'asc'],
	bazi: ['dayGan', 'monthZhi', 'dayZhi', 'yearGan', 'yearZhi', 'hourZhi'],
	ziwei: ['zwStar', 'zwLife', 'zwJu'],
	qizheng: ['qzLord', 'qzLife', 'qzBody'],
};

/** 选中的那一项怎么说(目录右边与「正在看」都用它)。 */
export function filterText(key, v, { index, lang }){
	const gz = (text)=>(lang === 'en' ? pinyinOf(text) : text);
	switch(key){
		case 'sun': case 'moon': case 'asc': return `${signName(v.s)}${v.d === undefined ? '' : ` ${v.d}°`}`;
		case 'dayGan': case 'yearGan': return gz(GAN[v]);
		case 'dayZhi': case 'monthZhi': case 'hourZhi': case 'zwLife': case 'qzLife': case 'qzBody': return gz(ZHI[v]);
		case 'dayGz': return gz(index.gzText(v));
		case 'yearZhi': return lang === 'en' ? `${pinyinOf(ZHI[v])} · ${animalOf(v, lang)}` : `${ZHI[v]} ${animalOf(v, lang)}`;
		case 'zwStar': return v === 'none' ? '无主星' : v;
		case 'zwJu': return JU_TEXT[v];
		case 'qzLord': return lordName(LORD_ORDER.find((l)=>same(branchesOfLord(l), v)));
		case 'job': { if(v.group !== undefined){ return OCCUPATION_GROUPS[v.group].zh; } let t = v; OCCUPATION_GROUPS.forEach((g)=>g.items.forEach((o)=>{ if(o.key === v){ t = o.zh; } })); return t; }
		case 'event': return v.type ? eventText(v.type) : EVENT_GROUPS[v.group].zh;
		case 'place': { const p = index.places(); const n = p.nodes[p.byKey.get(v)]; return n ? (lang === 'zh' ? n.zh : n.en) : v; }
		case 'born': case 'died': return v.from === v.to ? `${v.from}年` : `${v.from}–${v.to}年`;
		case 'birthday': return dateText({ month: +v.slice(0, 2), day: v.length > 2 ? +v.slice(3) : 0 }, lang);
		case 'gender': return v === 1 ? '男' : (v === 0 ? '女' : '未知');
		default: return `${v}`;
	}
}
// 这一项的用词跟哪种技法的页面走
export const filterScope = (key)=>{ const t = Object.keys(CHART_SECTIONS).find((k)=>CHART_SECTIONS[k].indexOf(key) >= 0 || (k === 'bazi' && key === 'dayGz')); return t ? TECH_SCOPE[t] : undefined; };
export const filterLabel = (key, v)=>{
	if(key === 'dayGz'){ return '日柱'; }
	if(v && v.from !== undefined && v.from === v.to){ return key === 'born' ? '出生年' : '逝世年'; }   // 只要某一年的
	return SECTIONS[key] ? SECTIONS[key].label : key;
};

// ── 盘面:技法一排,这个技法能筛的几项一排,下面是选中那一项 ──
function ChartBlock({ tech, onTech, index, view, filters, onFilter, lang }){
	const keys = CHART_SECTIONS[tech];
	const [at, setAt] = useState({});
	const now = keys.indexOf(at[tech]) >= 0 ? at[tech] : keys[0];
	return (
		<>
			<XQSegmented name="adb-tech-left" className="adb-fill" aria-label="按哪一种技法看" value={tech} options={TECHNIQUES.map((t)=>({ value: t.key, label: t.label }))} onChange={(e)=>onTech(e.target.value)} />
			<div data-horosa-i18n={TECH_SCOPE[tech]}>
				<div className="adb-facet-tabs" role="tablist" aria-label="盘面">
					{keys.map((k)=>(<button key={k} type="button" role="tab" aria-selected={k === now} className={filters[k] === undefined ? undefined : 'has-value'} onClick={()=>setAt({ ...at, [tech]: k })}>{SECTIONS[k].label}</button>))}
				</div>
				<div key={now}>{SECTIONS[now].body({ index, view, value: filters[now], onPick: (x)=>onFilter(now, x), lang })}</div>
			</div>
		</>
	);
}

// ── 分类:一份总清单,按人数排;写几个字就找得到(巴黎 / 1946 / 上升 / Paris)──
const TAGS_SHOWN = 40;
function TagBlock({ store, index, view, filters, onFilter, lang }){
	const [find, setFind] = useState('');
	const [folded, setFolded] = useState(false);
	useEffect(()=>{ let cancelled = false; ensureScriptConverter().then(()=>{ if(!cancelled){ setFolded(true); } }); return ()=>{ cancelled = true; }; }, []);
	const catalog = useMemo(()=>tagCatalog({ store, index, view, lang }), [store, index, view, lang]);
	const shown = useMemo(()=>(find.trim() ? searchTags(catalog, find, TAGS_SHOWN) : catalog.slice(0, TAGS_SHOWN)), [catalog, find, folded]);   // eslint-disable-line react-hooks/exhaustive-deps
	return (
		<>
			<XQInput size="small" allowClear value={find} onChange={(e)=>setFind(e.target.value)} placeholder="巴黎 / 1946 / 上升" aria-label="找分类" />
			{shown.length ? (
				<ul className="adb-lines adb-tags-list" aria-label="分类">
					{shown.map((t)=>{
						const on = tagOn(filters, t);
						return (
							<li key={`${t.key}|${t.words[0]}|${t.text || ''}`}>
								<button type="button" aria-pressed={on} onClick={()=>onFilter(t.key, on ? null : t.value)}>
									<span><small>{TAG_KIND_TEXT[t.key]}</small>{t.sign === undefined ? <span>{t.text}</span> : <span><span>{signName(t.sign)}</span> {t.degree}°</span>}</span><span>{nf(t.count)}</span>
								</button>
							</li>
						);
					})}
				</ul>
			) : <p className="adb-wait">没有这个分类。</p>}
		</>
	);
}

const PEOPLE = [['job', 'user'], ['event', 'history'], ['place', 'locastro'], ['born', 'calendar'], ['died', 'clock'], ['birthday', 'star']];
/** store 为空 = 库还在打开:表格与各节的名字照样摆着。 */
export default function RollIndex({ store, tech, onTech, index, view, filters, onFilter, onClear, dirty, lang, today, form }){
	return (
		<aside className="adb-rail" aria-label="检索筛选">
			<h2>检索筛选</h2>
			<RollSearch {...form} index={view ? index : null} view={view} filters={filters} onFilter={onFilter} disabled={!store} />
			<div className="adb-part"><span className="adb-field-label">盘面</span>{view ? <ChartBlock tech={tech} onTech={onTech} index={index} view={view} filters={filters} onFilter={onFilter} lang={lang} /> : <div className="adb-hold" aria-hidden="true" />}</div>
			<div className="adb-part"><span className="adb-field-label">分类</span>{view ? <TagBlock store={store} index={index} view={view} filters={filters} onFilter={onFilter} lang={lang} /> : <div className="adb-hold is-tall" aria-hidden="true" />}</div>
			<div className="adb-more-parts">
				{PEOPLE.map(([key, icon])=>(
					<RailSection key={key} id={key} icon={icon} title={SECTIONS[key].label} value={store && filters[key] !== undefined ? filterText(key, filters[key], { index, lang }) : ''}>
						{()=>(view ? SECTIONS[key].body({ index, view, value: filters[key], onPick: (x)=>onFilter(key, x), lang, today }) : <div className="adb-hold" aria-hidden="true" />)}
					</RailSection>
				))}
			</div>
			<button type="button" className="adb-reset" disabled={!dirty} onClick={onClear}>清空全部筛选</button>
		</aside>
	);
}
