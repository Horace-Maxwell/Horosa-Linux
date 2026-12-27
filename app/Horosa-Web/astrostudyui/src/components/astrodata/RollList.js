// 名人录中栏:一行一人,速查用。左边名字、本行、原名、生辰、地点,右边是当前技法的几样要点,对着同一排栏目头;简介在卡片与右栏里写全。
import React from 'react';
import { XQPagination } from '../xq-ui';
import { signElementInk } from '../../utils/signElementInk';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { SIGN_IDS, TECH_SCOPE, bornDate, columnHeads, ganElement, lordName, pinyinOf, zhiElement, personName, placeText, rowFacts, signGlyph, signName } from './rollText';

export const PAGE_SIZES = ['24', '48', '96'];

// 汉字照写;英文界面在下面注一行拼音
export function Han({ text, lang, children }){
	return <span className="adb-han"><span className={EN_KEEP_CLASS}>{children || text}</span>{lang === 'en' ? <small>{pinyinOf(text)}</small> : null}</span>;
}
const inkOf = (el)=>({ color: `var(--horosa-bazi-${el})` });
function Gz({ text, lead, lang }){
	if(!text){ return <span className="adb-none">无时</span>; }
	return (
		<span className={lead ? 'adb-gz is-lead' : 'adb-gz'}>
			<Han text={text} lang={lang}><b style={lead ? inkOf(ganElement(text[0])) : undefined}>{text[0]}</b><b style={lead ? inkOf(zhiElement(text[1])) : undefined}>{text[1]}</b></Han>
		</span>
	);
}
const NoTime = ()=><span className="adb-none">无时</span>;
export function Fact({ tech, fact, lang }){
	if(fact.key === 'none'){ return <NoTime />; }
	if(/^blank/.test(fact.key)){ return <span />; }
	if(tech === 'astro'){
		if(fact.sign === null){ return <NoTime />; }
		return <span className="adb-sign"><i className="adb-glyph" style={{ color: signElementInk(SIGN_IDS[fact.sign]) }} aria-hidden="true">{signGlyph(fact.sign)}</i><span>{signName(fact.sign)}</span></span>;
	}
	if(tech === 'bazi'){ return <Gz text={fact.gz} lead={fact.lead} lang={lang} />; }
	if(tech === 'ziwei'){
		if(fact.key === 'stars' && fact.stars){ return <span className="adb-stars">{fact.stars.length ? fact.stars.map((s)=><span key={s}>{s}</span>) : <span className="adb-none">无主星</span>}</span>; }
		if(!fact.text){ return <NoTime />; }
		return <span className="adb-char">{fact.key === 'life' ? <Han text={fact.text} lang={lang} /> : fact.text}</span>;
	}
	if(fact.waiting){ return <span className="adb-none" aria-label="正在起盘">…</span>; }
	const lord = lang === 'zh' ? fact.lord : lordName(fact.lord, lang);
	if(fact.key === 'degree'){ return lord ? <span className="adb-char">{lord}</span> : <NoTime />; }
	return fact.text ? <span className="adb-lord"><b><Han text={fact.text} lang={lang} /></b><span>{lord}</span></span> : <NoTime />;
}

export const PersonRow = React.memo(function PersonRow({ store, index, pillars, tech, i, original, lang, active, onOpen, stamp }){
	const name = personName(store, i, original);
	const zh = lang === 'zh' && !original;
	const lead = index.leadOf(i);
	const c = store.columns;
	return (
		<li className={active ? 'is-active' : ''} data-row={i} data-stamp={stamp}>
			<button type="button" aria-current={active ? 'true' : undefined} onClick={()=>onOpen(i)}>
				<span className="adb-who">
					<span className="adb-who-head">
						<span className={`adb-who-name${name.latin ? ` is-latin ${EN_KEEP_CLASS}` : ''}`}>{name.main}</span>
						{lead ? <span className="adb-who-job">{lead.zh}</span> : null}
					</span>
					<span className="adb-who-line">
						{name.sub && lang === 'zh' ? <span className={EN_KEEP_CLASS}>{name.sub}</span> : null}
						<span>{bornDate(store.text.birth[i], lang, true)}</span>
						<span className={zh ? undefined : EN_KEEP_CLASS}>{placeText(store.text.pos[i], store.text.posZh[i], zh ? 'zh' : 'en')}</span>
					</span>
				</span>
				<span className={`adb-facts is-${tech}`} data-horosa-i18n={TECH_SCOPE[tech]}>{rowFacts(tech, { store, index, pillars, i, lang }).map((f)=><Fact key={f.key} tech={tech} fact={f} lang={lang} />)}</span>
				<span className="adb-grade" title={c.aa[i] ? '资料等级 AA：出生证或当时的记录' : '资料等级 A：本人、家人或报道所说'}>{c.aa[i] ? 'AA' : 'A'}</span>
			</button>
		</li>
	);
});

export function ListHead({ tech, lang }){
	return (
		<div className="adb-list-head" aria-hidden="true">
			<span>姓名</span>
			<span className={`adb-facts is-${tech}`} data-horosa-i18n={TECH_SCOPE[tech]}>{columnHeads(tech, lang).map((h)=><span key={h}>{h}</span>)}</span>
			<span className="adb-grade">等级</span>
		</div>
	);
}

export function ListPager({ total, page, size, onChange }){
	if(total <= size){ return null; }
	return (
		<div className="adb-pager">
			<XQPagination current={page} total={total} pageSize={size} showSizeChanger={false} showQuickJumper showLessItems onChange={onChange} />
		</div>
	);
}
