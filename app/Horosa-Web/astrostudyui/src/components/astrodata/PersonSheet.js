// 名人录的详情:名字与等级、四种盘(页签切换)、打开与存盘、生辰与资料来源、生平、亲属与往来、大事年表、分类标签。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XQButton, XQSegmented, XQSpin } from '../xq-ui';
import XQIcon from '../xq-icons';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { openExternalUrl } from '../../utils/aiAnalysisDesktop';
import { parseDateParts } from '../../utils/dateStrSafe';
import { ZHI, yearOfDay } from '../../utils/astrodata/celebrityPillars';
import { AstroFigure, AstroTable, BaziFigure, QizhengFigure, ZiweiFigure } from './PersonFigures';
import { baziChartOf, celebrityChartOf, qizhengChartOf, recordOf, skyChartOf, ziweiChartOf } from './personCharts';
import { eventText, relationRank, relationText } from './rollEvents';
import { tagsOf } from './rollTags';
import { personDoc } from './rollExport';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';
import { TECHNIQUES, TECH_SCOPE, ageAt, bornClock, bornDate, dateText, eventOrder, parseEventDate, personName, placeText, yearPillar } from './rollText';

const parseList = (s)=>{ try{ const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; }catch(e){ return []; } };
const DATA_SOURCE = { 'BC/BR in hand': '手上有出生证或出生记录', 'Quoted BC/BR': '引自出生证或出生记录', 'From memory': '凭记忆', 'News report': '新闻报道', 'Timed official source': '官方记录', 'Timed documented source, news': '文件或新闻报道' };
const ACCURACY = { Undetermined: '', 'Half hour': '准到半小时', Minute: '准到分', Second: '准到秒', 'Five minutes': '准到五分钟', 'Fifteen minutes': '准到一刻钟', '1 hours': '准到一小时', '2 hours': '准到两小时', '6 hours': '准到六小时', '12 hours': '准到半天', Day: '准到日' };
const TIME_TYPE = { 'standard time': '标准时', 'local mean time': '地方平时', 'war time': '战时时间', 'daylight saving time': '夏令时', 'half hour DST': '半小时夏令时', 'double war time': '双重战时时间' };
const STATUS_TEXT = {
	imported: '已经存进你的命盘。',
	refreshed: '你的命盘里已有这个人，出生时刻与地点已按库里的更新，其他没有动。',
	exists: '你的命盘里已经有同名同生辰的一张，没有再存。',
	archived: '这个人在你的归档里，没有改动。要用请先到命盘列表把它取回来。',
	session: '只在这次打开期间有效：本机存储写不进去。',
	failed: '没有存成。请看看本机存储是不是满了。',
};

// 一屏外的请求结果按人留在页面里,翻回来不再等
function useAsync(key, run){
	const [state, setState] = useState({ key: null, value: null, error: '' });
	const [attempt, setAttempt] = useState(0);
	const runRef = useRef(run);
	runRef.current = run;
	useEffect(()=>{
		let cancelled = false;
		if(!key){ return undefined; }
		Promise.resolve().then(()=>runRef.current()).then(
			(value)=>{ if(!cancelled){ setState({ key, value, error: '' }); } },
			(e)=>{ if(!cancelled){ setState({ key, value: null, error: (e && e.message) || '没有取到' }); } },
		);
		return ()=>{ cancelled = true; };
	}, [key, attempt]);
	const retry = ()=>{ setState({ key: null, value: null, error: '' }); setAttempt((n)=>n + 1); };
	return state.key === key ? { ...state, retry } : { key, value: null, error: '', retry };
}
const NoReply = ({ text, onRetry })=><p className="adb-wait"><span>{text}</span> <button type="button" className="adb-link" onClick={onRetry}>再试一次</button></p>;

function Figure({ tech, store, i, person, record, calibre, timed, lang }){
	const c = store.columns;
	const remote = useAsync(tech === 'astro' || tech === 'qizheng' ? `${tech}|${i}|${record.birth}` : null, ()=>(tech === 'astro' ? skyChartOf(record) : (timed ? qizhengChartOf(record) : null)));
	const local = useMemo(()=>{
		try{
			if(tech === 'bazi'){ return { bazi: baziChartOf(person, calibre) }; }
			if(tech === 'ziwei' && timed){ return { ziwei: ziweiChartOf(person, calibre) }; }
		}catch(e){ return { error: (e && e.message) || '排不出来' }; }
		return {};
	}, [tech, person, calibre, timed]);
	if(local.error){ return <p className="adb-wait">{`这张盘排不出来：${local.error}`}</p>; }
	if(tech === 'astro'){
		const at = { sky: remote.value, sun: c.sun[i], moon: c.moon[i], asc: c.asc[i], timed, lang };
		return (
			<div className="adb-sky">
				<AstroFigure {...at} />
				<AstroTable {...at} />
				{remote.error ? <NoReply text="排盘服务没有回应，这里先只有库里记的日月升。" onRetry={remote.retry} /> : null}
			</div>
		);
	}
	if(tech === 'bazi'){ return <BaziFigure bazi={local.bazi} timed={timed} lang={lang} />; }
	if(!timed){ return <p className="adb-wait">{tech === 'ziwei' ? '没有出生时刻，紫微斗数安不了命宫。' : '没有出生时刻，安不了命宫，也定不了命度主。'}</p>; }
	if(tech === 'ziwei'){ return <ZiweiFigure chart={local.ziwei} lang={lang} />; }
	if(remote.error){ return <NoReply text="排盘服务没有回应。" onRetry={remote.retry} />; }
	return remote.value ? <QizhengFigure facts={remote.value} lang={lang} /> : <div className="adb-loading"><XQSpin /></div>;
}

// 年表每一条旁边的行运:八字 = 流年与大运,紫微 = 大限走到哪一宫,占星 / 七政 = 只写年岁
// 流年以立春换年,虚岁以正月初一换年
function yearMark(tech, d, birth, { bazi, ziwei }){
	if(tech === 'bazi'){
		const run = bazi && bazi.direction ? bazi.direction.filter((x)=>x.startYear <= d.year).pop() : null;
		return `${yearPillar(yearOfDay(d, 'lichun'))}年${run ? ` · ${run.mainDirect.ganzi}运` : ''}`;
	}
	const b = parseDateParts(birth);
	if(tech === 'ziwei' && ziwei && b){
		const nominal = yearOfDay(d, 'lunar') - yearOfDay({ year: +b.year, month: d.month ? +b.month : 0, day: +b.day }, 'lunar') + 1;
		const h = ziwei.houses.find((x)=>x.direction && nominal >= x.direction[0] && nominal <= x.direction[1]);
		return h ? `大限${h.name}` : '';
	}
	return '';
}
function Chronology({ events, birth, tech, charts, lang }){
	return (
		<section>
			<h3>大事年表</h3>
			<ol className="adb-years">
				{events.map((e, k)=>{
					const age = e.at ? ageAt(birth, e.at) : null;
					const mark = e.at ? yearMark(tech, e.at, birth, charts) : '';
					return (
						<li key={k}>
							<span className="adb-year-at"><b>{e.at ? e.at.year : '—'}</b>{age !== null && age >= 0 ? <span>{age}岁</span> : null}</span>
							<span className="adb-year-what">
								<b>{eventText(e.type)}</b>
								{e.at && e.at.month ? <span>{dateText({ month: e.at.month, day: e.at.day }, lang)}</span> : null}
								{mark ? <span className="adb-year-mark" data-horosa-i18n={TECH_SCOPE[tech]}>{mark}</span> : null}
								{e.notes ? <span className={`adb-year-note ${EN_KEEP_CLASS}`} lang="en">{e.notes}</span> : null}
							</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
// 库里给关系分的类
const RELATION_KIND = { Family: '家庭', Associates: '往来', Hierarchical: '上下级', 'Misc.': '其他', 'acted on by Criminal': '罪案', 'had as Victim': '罪案', Victim: '罪案', Criminal: '罪案' };
// '7 December 1875 Jul.Cal. (19 Dec 1875 greg.)':生日照年月日写,历法另注
const CALENDAR_NOTE = /\b(Jul\.Cal\.|greg\.|BC)/;
// 名录里也有的那几位:简介写全,不截
const askBriefs = (store, ids)=>store.query(`SELECT id,summary_zh zh,wiki_summary en FROM person WHERE id IN (${ids.map((i)=>store.columns.id[i]).join(',')})`);
function useRelativeBriefs(store, list){
	const ids = useMemo(()=>list.map((r)=>store.rowOfTitle(r.title)).filter((i)=>i >= 0), [store, list]);
	const got = useAsync(ids.length ? ids.join(',') : null, ()=>askBriefs(store, ids));
	return useMemo(()=>new Map((got.value || []).map((r)=>[store.rowOfId().get(r.id), r])), [got.value, store]);
}
// 亲疏在前、同一种关系按生年
const orderedRelations = (store, list)=>list.map((r)=>({ ...r, label: relationText(r.rel), kind: RELATION_KIND[r.cat] || '其他', at: store.rowOfTitle(r.title), born: parseEventDate(r.date) })).sort((a, b)=>relationRank(a.label) - relationRank(b.label) || (a.label < b.label ? -1 : (a.label > b.label ? 1 : 0)) || eventOrder(a.born) - eventOrder(b.born));
const relativeName = (store, r, original)=>(r.at >= 0 ? personName(store, r.at, original).main : `${r.name}`.split(', ').reverse().join(' '));
function Relations({ store, index, list, original, zh, lang, onOpen }){
	const ordered = useMemo(()=>orderedRelations(store, list), [store, list]);
	const briefs = useRelativeBriefs(store, ordered);
	const groups = [];
	ordered.forEach((r)=>{ const g = groups[groups.length - 1]; if(g && g.label === r.label){ g.people.push(r); }else{ groups.push({ label: r.label, kind: r.kind, people: [r] }); } });
	return (
		<section>
			<h3>亲属与往来<small className="adb-num">{list.length}</small></h3>
			<dl className="adb-kin">
				{groups.map((g)=>(
					<React.Fragment key={g.label}>
						<dt><span>{g.label}</span>{g.kind === g.label ? null : <small>{g.kind}</small>}</dt>
						<dd>{g.people.map((r, k)=>{
							const name = relativeName(store, r, original);
							const lead = r.at >= 0 ? index.leadOf(r.at) : null;
							const brief = briefs.get(r.at);
							const line = brief ? (zh && brief.zh) || brief.en || '' : '';
							return (
								<div key={k} className="adb-kin-one">
									{r.at >= 0 ? <button type="button" className={EN_KEEP_CLASS} onClick={()=>onOpen(r.at)}>{name}</button> : <span className={EN_KEEP_CLASS}>{name}</span>}
									{lead ? <small>{lead.zh}</small> : null}
									<span className="adb-kin-born adb-num" title={CALENDAR_NOTE.test(r.date || '') ? r.date : undefined}>{r.born ? dateText(r.born, lang, true) : r.date}</span>
									{line ? <p className={zh && brief.zh ? undefined : EN_KEEP_CLASS} lang={zh && brief.zh ? undefined : 'en'}>{line}</p> : null}
								</div>
							);
						})}</dd>
					</React.Fragment>
				))}
			</dl>
		</section>
	);
}

export default function PersonSheet({ store, index, pillars, calibre, i, tech, onTech, open, original, lang, onSave, onOpenIn, onNear, onOpen, onClose }){
	const { text, columns: c } = store;
	const detail = useAsync(`${i}`, ()=>store.query('SELECT * FROM person WHERE id=?', [c.id[i]]).then((rows)=>rows[0]));
	const row = detail.value;
	const [saved, setSaved] = useState({ i: -1, status: '', name: '' });
	const saveSeq = useRef(0);
	const [bioIn, setBioIn] = useState(null);   // null = 随界面;'zh' / 'en' = 点过切换
	const box = useRef(null);
	const title = useRef(null);
	useEffect(()=>{ if(box.current){ box.current.scrollTop = 0; } setBioIn(null); }, [i]);
	useEffect(()=>{ if(open && title.current){ title.current.focus({ preventScroll: true }); } }, [open, i]);   // 滑出来后键盘就在这一页里
	const timed = c.time[i] === 1;
	const person = useMemo(()=>store.personAt(i), [store, i]);
	const record = useMemo(()=>recordOf(celebrityChartOf(store, i, { cid: null, adb_url: '' })), [store, i]);
	const events = useMemo(()=>(row ? parseList(row.evt_json).map((e)=>({ ...e, at: parseEventDate(e.date) })).sort((a, b)=>eventOrder(a.at) - eventOrder(b.at)) : []), [row]);
	const relations = useMemo(()=>(row ? parseList(row.rel_json) : []), [row]);
	const charts = useMemo(()=>{
		if(!events.length || !timed){ return {}; }
		try{ return tech === 'bazi' ? { bazi: baziChartOf(person, calibre) } : (tech === 'ziwei' ? { ziwei: ziweiChartOf(person, calibre) } : {}); }catch(e){ return {}; }
	}, [events.length, timed, tech, person, calibre]);
	const name = personName(store, i, original);
	const birth = text.birth[i];
	const death = index.deathOf(i);
	const now = TECHNIQUES.find((t)=>t.key === tech);
	const lead = index.leadOf(i);
	const zh = lang === 'zh' && !original;   // 中文还是原名:名字、地名、简介一起换
	const useZh = bioIn ? bioIn === 'zh' : zh;
	const bio = row ? (useZh && row.summary_zh ? row.summary_zh : row.wiki_summary) : '';
	const bioIsZh = !!(row && useZh && row.summary_zh);
	const bioBoth = !!(row && row.summary_zh && row.wiki_summary);
	const busy = saved.i === i && saved.status === 'busy';
	const save = ()=>{
		if(!row || busy){ return; }
		const seq = ++saveSeq.current;       // 存着这位又去存下一位:前一位的结果回来晚了,不盖掉后一位的
		const done = (status, name)=>{ if(seq === saveSeq.current){ setSaved({ i, status, name }); } };
		setSaved({ i, status: 'busy', name: '' });
		Promise.resolve(onSave(celebrityChartOf(store, i, row))).then((r)=>done(r.status, r.name), ()=>done('failed', ''));
	};
	const other = person.birth !== birth ? person.birth : '';
	// 「AI 导出」导出打开着的这个人;页面没开着就让名录那边答
	useOwnExport('astrodata', async (c)=>{
		if(!open || !box.current || !isOnScreen(box.current)){ return null; }
		const kin = orderedRelations(store, relations), ids = kin.map((r)=>r.at).filter((x)=>x >= 0);
		const briefs = new Map((ids.length ? await askBriefs(store, ids).catch(()=>[]) : []).map((r)=>[store.rowOfId().get(r.id), r]));
		return personDoc(c, {
			el: box.current, name, lead, zh,
			kin: kin.map((r)=>{ const b = briefs.get(r.at), l = r.at >= 0 ? index.leadOf(r.at) : null; return { label: r.label, name: relativeName(store, r, original), job: l ? l.zh : '', born: r.born ? dateText(r.born, lang, true) : r.date, brief: b ? (zh && b.zh) || b.en || '' : '' }; }),
			events: events.map((e)=>{ const age = e.at ? ageAt(birth, e.at) : null; return { year: e.at ? e.at.year : '', age: age !== null && age >= 0 ? age : '', what: eventText(e.type), day: e.at && e.at.month ? dateText({ month: e.at.month, day: e.at.day }, lang) : '', mark: e.at ? yearMark(tech, e.at, birth, charts) : '', note: e.notes || '' }; }),
		});
	});
	const near = [lead ? { key: 'job', value: lead.key, text: `同行：${lead.group}` } : null]
		.concat(tagsOf({ store, index, i, lang }))
		.concat(tech === 'bazi' ? [{ key: 'dayGz', value: pillars.at(i).day, text: `同是${index.gzText(pillars.at(i).day)}日` }]
			: tech === 'ziwei' ? (timed && pillars.at(i).life < 12 ? [{ key: 'zwLife', value: pillars.at(i).life, text: `命宫同在${ZHI[pillars.at(i).life]}` }] : [])
				: tech === 'qizheng' ? (timed && index.palaces && index.palaces.life[i] < 12 ? [{ key: 'qzLife', value: index.palaces.life[i], text: `命宫同在${ZHI[index.palaces.life[i]]}` }] : [])
					: [])
		.filter((x)=>x && x.value !== '' && x.value !== undefined);
	const facts = [
		['出生记录', <React.Fragment key="b"><span className={lang === 'zh' || !row ? undefined : EN_KEEP_CLASS}>{lang === 'zh' || !row ? `${bornDate(birth, lang)}${timed ? ` ${bornClock(birth)}` : ''}` : row.born_display}</span>{timed ? null : <> · <span>时刻不详</span></>}</React.Fragment>],
		other ? ['排盘用的日期', `${bornDate(other, lang)}（换成通行历法）`] : null,
		['出生地', <span key="p" className={zh ? undefined : EN_KEEP_CLASS}>{`${placeText(text.pos[i], text.posZh[i], zh ? 'zh' : 'en')}${row ? ` · ${row.lat} ${row.lon}` : ''}`}</span>],
		['时区', row ? [`${row.zone || ''}`.replace(/^([+-]\d\d:\d\d):00$/, '$1'), row.tz_abbr, TIME_TYPE[row.time_type] || row.time_type].filter(Boolean).join(' · ') : '…'],
		['性别', c.gender[i] === 1 ? '男' : (c.gender[i] === 0 ? '女' : '未知')],
	].filter((x)=>x && x[1]);
	const credit = [
		['资料等级', c.aa[i] ? 'AA' : 'A'],
		row ? ['资料来源', [DATA_SOURCE[row.data_source] || row.data_source, ACCURACY[row.time_accuracy] === undefined ? row.time_accuracy : ACCURACY[row.time_accuracy]].filter(Boolean).join('，')] : null,
		row && row.collector ? ['采集者', <span key="c" className={EN_KEEP_CLASS}>{row.collector}</span>] : null,
		text.title[i] && text.title[i] !== text.name[i] ? ['索引名', <span key="t" className={EN_KEEP_CLASS}>{text.title[i]}</span>] : null,
	].filter((x)=>x && x[1]);
	return (
		<article className="adb-sheet">
			<header>
				<div>
					<h2 ref={title} tabIndex={-1} className={name.latin ? EN_KEEP_CLASS : undefined}>{name.main}</h2>
					<p className="adb-sheet-sub">
						{name.sub ? <span className={EN_KEEP_CLASS}>{name.sub}</span> : null}
						{lead ? <span>{lead.zh}</span> : null}
						{death ? <span>{`${death}年逝世`}</span> : null}
						<span className="adb-badge"><i aria-hidden="true">✦</i>{c.aa[i] ? 'AA' : 'A'}</span>
					</p>
				</div>
				<button type="button" className="adb-sheet-close" aria-label="关闭" onClick={onClose}><XQIcon name="close" /></button>
			</header>
			<div className="adb-sheet-body" ref={box}>
			<div className="adb-sheet-tabs"><XQSegmented name="adb-sheet-tech" aria-label="用哪一种盘看这个人" value={tech} options={TECHNIQUES.map((t)=>({ value: t.key, label: t.label }))} onChange={(e)=>onTech(e.target.value)} /></div>
			<section className="adb-figure" data-horosa-i18n={TECH_SCOPE[tech]}><Figure lang={lang} tech={tech} store={store} i={i} person={person} record={record} calibre={calibre} timed={timed} /></section>
			<div className="adb-acts" data-export-skip="1">
				<XQButton type="primary" onClick={()=>onOpenIn(tech, row ? celebrityChartOf(store, i, row) : null)} disabled={!row}>{`用${now.label}打开`}</XQButton>
				<XQButton onClick={save} disabled={!row || busy}>存进我的命盘</XQButton>
				{row && row.adb_url ? <XQButton onClick={()=>openExternalUrl(row.adb_url)}>Astro-Databank 原页</XQButton> : null}
				{row && row.wiki_url ? <XQButton onClick={()=>openExternalUrl(row.wiki_url)}><span className={EN_KEEP_CLASS}>Wikipedia</span></XQButton> : null}
			</div>
			{saved.i === i && STATUS_TEXT[saved.status] ? <p className="adb-saved" role="status">{STATUS_TEXT[saved.status]}</p> : null}
			{detail.error ? <p className="adb-wait">{`这个人的资料没有读出来：${detail.error}`}</p> : null}
			<dl className="adb-facts-list">{facts.map(([k, v])=>(<React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>))}</dl>
			<div className="adb-cred">{credit.map(([k, v])=>(<span key={k}><span>{k}</span> <b>{v}</b></span>))}</div>
			{timed ? null : <p className="adb-side-note">没有出生时刻的人按正午 12:00 排盘，上升、宫位、时柱与命宫都不可用。</p>}
			{bio ? (
				<section>
					<h3>生平</h3>
					<p className={`adb-bio${bioIsZh ? '' : ` ${EN_KEEP_CLASS}`}`} lang={bioIsZh ? undefined : 'en'}>{bio}</p>
					<p className="adb-credit">
						<span>{bioIsZh && row.summary_src !== 'wiki' ? '由英文维基百科机器翻译' : (bioIsZh ? '中文维基百科' : '英文维基百科')} · CC BY-SA 4.0</span>
						{bioBoth ? <button type="button" className="adb-link" onClick={()=>setBioIn(bioIsZh ? 'en' : 'zh')}>{bioIsZh ? '改看英文' : '改看中文'}</button> : null}
					</p>
				</section>
			) : null}
			{relations.length ? <Relations key={`r${i}`} store={store} index={index} list={relations} original={original} zh={zh} lang={lang} onOpen={onOpen} /> : null}
			{events.length ? <Chronology key={`e${i}`} events={events} birth={birth} tech={tech} charts={charts} lang={lang} /> : null}
			<section>
				<h3>分类标签<small className="adb-num">{near.length}</small></h3>
				<div className="adb-tags is-all" data-export-keep="1">{near.map((x)=>(<button key={x.key} type="button" className={x.key === 'place' && lang !== 'zh' ? EN_KEEP_CLASS : undefined} title="从全库里找同一类的人" onClick={()=>onNear(x.key, x.value)}>{x.text}</button>))}</div>
			</section>
			</div>
		</article>
	);
}
