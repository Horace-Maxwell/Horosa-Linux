// 名人录中栏的卡片:一人一张,几张一排。名字与等级、原名与本行、日月升、出生、地点、亲属与事件数、八字 / 紫微 / 七政的要点、三行简介、五枚标签。整段简介与全部标签在详情里。
import React, { useEffect, useRef, useState } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import { signElementInk } from '../../utils/signElementInk';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { SIGN_IDS, TECHNIQUES, TECH_SCOPE, bornClock, bornDate, columnHeads, personName, placeText, pointGlyph, rowFacts, signGlyph, signName } from './rollText';
import { Fact } from './RollList';
import { tagOn, tagsOf } from './rollTags';

const KEPT = 4000;
const TAGS_ON_CARD = 5;
const SQL = 'SELECT id,rel_count rel,evt_count evt,summary_zh zh,wiki_summary en FROM person WHERE id IN ';
/** 卡片与名单上的简介、亲属数、事件数:只取眼前这一页,顺手把下一页也取来,翻过去就是现成的。 */
export function useBriefs(store, rows, next){
	const known = useRef(null);
	if(!known.current || known.current.store !== store){ known.current = { store, map: new Map(), asked: new Set() }; }
	const [, setBeat] = useState(0);
	useEffect(()=>{
		let cancelled = false;
		const { map, asked } = known.current;
		if(map.size > KEPT){ map.clear(); asked.clear(); }
		const ask = (list)=>{
			const want = list.filter((i)=>!asked.has(i));
			if(!want.length){ return Promise.resolve(false); }
			want.forEach((i)=>asked.add(i));
			const rowAt = store.rowOfId();
			return store.query(`${SQL}(${want.map((i)=>store.columns.id[i]).join(',')})`).then((got)=>{ got.forEach((r)=>map.set(rowAt.get(r.id), r)); return true; });
		};
		const failed = (list)=>()=>{ list.forEach((i)=>{ if(!map.has(i)){ asked.delete(i); } }); return false; };
		ask(rows).catch(failed(rows)).then((fresh)=>{
			if(cancelled){ return; }
			if(fresh){ setBeat((n)=>n + 1); }
			ask(next).catch(failed(next));
		});
		return ()=>{ cancelled = true; };
	}, [store, rows, next]);
	return known.current.map;
}
/** 简介取哪一种文字:中文界面先中文,没有就英文;看原名、英文与日文界面取英文。 */
export function briefText(brief, zh){
	if(!brief){ return { text: '', zh }; }
	return zh && brief.zh ? { text: brief.zh, zh: true } : { text: brief.en || '', zh: false };
}

const POINTS = [['太阳', AstroConst.SUN, 'sunSign'], ['月亮', AstroConst.MOON, 'moonSign'], ['上升', AstroConst.ASC, 'ascSign']];
function Triad({ c, i, timed }){
	return (
		<span className="adb-triad">
			{POINTS.map(([label, id, col])=>{
				const s = c[col][i];
				const ok = s < 12 && (col !== 'ascSign' || timed);
				return (
					<span key={col} className="adb-pt" style={ok ? { color: signElementInk(SIGN_IDS[s]) } : undefined} title={ok ? `${label} · ${signName(s)}` : label}>
						{id === AstroConst.ASC ? <i aria-hidden="true">↑</i> : <i className="adb-glyph" aria-hidden="true">{pointGlyph(id)}</i>}
						{ok ? <i className="adb-glyph" aria-hidden="true">{signGlyph(s)}</i> : <span className="adb-none">无时</span>}
					</span>
				);
			})}
		</span>
	);
}
// 一种盘一行:四柱、「紫微 七杀」、五行局自己就看得懂,不再注栏目名;命宫、度主、身宫前面注一个
const PLAIN = { bazi: [0, 1, 2, 3], ziwei: [0, 2], qizheng: [] };
function ChartLine({ tech, facts, lang }){
	const heads = columnHeads(tech, lang);
	return (
		<span className="adb-card-facts">
			{facts.map((f, k)=>(/^blank/.test(f.key) || (f.waiting && !f.text && !f.lord) ? null : (
				<span key={f.key} title={heads[k]}>{f.key === 'none' || PLAIN[tech].indexOf(k) >= 0 ? null : <small>{heads[k]}</small>}<Fact tech={tech} fact={f} lang={lang} /></span>
			)))}
		</span>
	);
}

/** calm = 第一屏已经画出来:四柱与命宫等到那时才推,先占住同样高的一行。 */
export const PersonCard = React.memo(function PersonCard({ store, index, pillars, i, original, lang, active, onOpen, onTag, filters, brief, calm }){
	const name = personName(store, i, original);
	const lead = index.leadOf(i);
	const c = store.columns;
	const timed = c.time[i] === 1;
	const zh = lang === 'zh' && !original;
	const sub = name.sub || (name.latin && store.text.title[i] !== name.main ? store.text.title[i] : '');
	const bio = briefText(brief, zh);
	const place = placeText(store.text.pos[i], store.text.posZh[i], zh ? 'zh' : 'en');
	const tags = tagsOf({ store, index, i, lang, placed: calm });
	return (
		<article className={active ? 'adb-card is-active' : 'adb-card'} data-row={i}>
			<header className="adb-card-top">
				<div>
					<h3><button type="button" className={`adb-card-open${name.latin ? ` is-latin ${EN_KEEP_CLASS}` : ''}`} aria-current={active ? 'true' : undefined} onClick={()=>onOpen(i)}>{name.main}</button></h3>
					<p className="adb-card-sub">{sub ? <span className={EN_KEEP_CLASS}>{sub}</span> : null}{lead ? <span className="adb-card-job">{lead.zh}</span> : null}</p>
				</div>
				<span className="adb-badge" title={c.aa[i] ? '资料等级 AA：出生证或当时的记录' : '资料等级 A：本人、家人或报道所说'}><i aria-hidden="true">✦</i>{c.aa[i] ? 'AA' : 'A'}</span>
			</header>
			<Triad c={c} i={i} timed={timed} />
			<dl className="adb-card-lines">
				<dt>出生</dt><dd><span className="adb-num">{bornDate(store.text.birth[i], lang)}</span>{timed ? <span className="adb-num">{bornClock(store.text.birth[i])}</span> : <span className="adb-notimed">时刻不详</span>}</dd>
				<dt>地点</dt><dd><span className={zh ? undefined : EN_KEEP_CLASS}>{place}</span><span className="adb-card-count"><span><span>亲属</span> {brief ? brief.rel : 0}</span><span><span>事件</span> {brief ? brief.evt : 0}</span></span></dd>
				{TECHNIQUES.filter((t)=>t.key !== 'astro').map((t)=>(
					<React.Fragment key={t.key}>
						<dt>{t.key === 'ziwei' ? '斗数' : t.label}</dt>
						<dd data-horosa-i18n={TECH_SCOPE[t.key]}>{calm ? <ChartLine tech={t.key} lang={lang} facts={rowFacts(t.key, { store, index, pillars, i, lang })} /> : null}</dd>
					</React.Fragment>
				))}
			</dl>
			{bio.text ? <p className={`adb-card-bio${bio.zh ? '' : ` ${EN_KEEP_CLASS}`}`} lang={bio.zh ? undefined : 'en'}>{bio.text}</p> : null}
			<div className="adb-tags">{tags.slice(0, TAGS_ON_CARD).map((t)=>{ const on = tagOn(filters, t); return <button key={t.key} type="button" aria-pressed={on} className={t.key === 'place' && lang !== 'zh' ? EN_KEEP_CLASS : undefined} onClick={()=>onTag(t.key, on ? null : t.value)}>{t.text}</button>; })}</div>
		</article>
	);
});
// 还没取到时占位:与真卡片同一副骨架
export const CardBones = ({ count = 6 })=>Array.from({ length: count }, (_, k)=>(
	<div key={k} className="adb-card is-bones" aria-hidden="true">
		<i style={{ width: '56%' }} /><i style={{ width: '38%' }} /><i style={{ width: '74%' }} /><i style={{ width: '62%' }} /><i style={{ width: '70%' }} /><i /><i /><i /><i style={{ width: '48%' }} />
	</div>
));
