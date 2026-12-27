// 「逐条看」里「这一刻是……」那一格的写法(只管界面显示;AI 快照与导出里的读数原样不动)。
// 七政、印度两家引擎给的是一串原始读数(「金:寅宫·房宿·速+1.078」「tithi13·vara1·月宿3……」):
// 从里面挑出跟这条条件有关的那一项,套回条件自己的那句话,「想要的」和「这一刻是」就能对着读。
import React from 'react';
import { conditionNodes } from './conditionSummaryDisplay';
import { tianxingReading } from './zeriSkyReading';
import { DIGNITY_TABLE, DIZHI } from '../guolao/guolaoData';
import { currentScriptMode, UI_JA } from '../../utils/scriptMode';

const SEP = { '@': ' · ', '/': ', ', ';': '; ', '；': '; ', ':': ': ', '=': ' ', '(': ' (', ')': ')', '、': ', ', '·': ' · ' };
const SEP_JA = { ...SEP, ':': '：', '(': '（', ')': '）', '、': '、', '·': '・', '/': '、', ';': '；', '；': '；' };
// 太乙的数理、分野、诸神之算一条读数里连着好几个断语
const TAIYI_LIST = /^(?:.算数理:|..算=|太乙\d宫:)/;
// 黄历用事「嫁娶:宜(嫁娶)」:日文里这几个词就是原词,只差标点
const YONGSHI = /^[^:()]+:(?:宜忌冲突|宜|忌|无断)(?:\([^()]*\))?$/;
// 太乙的局、三元:前面那个字「想要的」里已经写着,英文 / 日文只写后面的(「局」单独一个字也没法译)
const HEADLESS = /^(?:局:(.+)|三元:(.元)\(.*\))$/;
// 日文:「格局:文昌对」这样「名目:内容」的读数,冒号与括号用全角。三传另有整句的译法;带时刻的不动
const JA_HEAD = /^(?!三传)[^:()]{1,10}:(?!.*\d:\d)/;
// 「命主」在日文对照里是「本人」,紫微的命主是一颗星
const JA_HEAD_WORD = { 命主: '命主星' };
// 引擎没给这一项的读数(只判了合不合)
const NONE = { none: true };

const QZ = /^(.+?):(.)宫·(.)宿·速([+-]?\d+(?:\.\d+)?(?:°\d+′\d+″)?)(?:·态:(.+))?$/;
function qizhengReading(ui, text){
	const m = QZ.exec(text);
	if(!m){ return NONE; }
	const [, , gong, xiu, speed, states] = m;
	const withParams = (params)=>({ leaf: { ...ui, params: { ...ui.params, ...params } } });
	if(ui.type === 'body_in_gong'){ return withParams({ values: [gong] }); }
	if(ui.type === 'body_in_xiu'){ return withParams({ values: [xiu] }); }
	const placed = (type, value)=>({ ...ui, type, params: { body: ui.params.body, values: [value] } });
	if(ui.type === 'dignity'){
		const state = (DIGNITY_TABLE[ui.params.body] || [])[DIZHI.indexOf(gong)];   // 引擎只回落在哪一宫;庙旺平落陷照同一张表查出来写明
		return state ? { ...withParams({ values: [state] }), moreLeaf: placed('body_in_gong', gong) } : { leaf: placed('body_in_gong', gong) };
	}
	if(ui.type === 'deg_lord'){ return { leaf: placed('body_in_xiu', xiu) }; }
	if(ui.type === 'dignity_seven'){ return !states || states === '无' ? { text: '没有这几种状态' } : withParams({ values: states.split('/') }); }
	if(ui.type === 'speed_state'){ return { ...withParams({ state: speed[0] === '-' ? 'retro' : 'direct' }), more: `一天走 ${speed.replace(/^[+-]/, '')}${/°/.test(speed) ? '' : '°'}` }; }
	return NONE;
}

const IN = /^tithi(\d+)·vara([^·]+)·月宿(\d+)·yoga(\d+)·lagna(\d+)(?:·(.+))?$/;
function indiaReading(ui, text){
	const m = IN.exec(text);
	if(!m){ return NONE; }
	const [, tithi, vara, nak, yoga, lagna, more] = m;
	const as = (type, params)=>({ leaf: { ...ui, type, params } });
	switch(ui.type){
	case 'tithi': return as('tithi', { values: [Number(tithi)] });   // 半日(Karana)没有读数:Tithi 定不了是前半还是后半
	case 'vara': return vara === '—' ? NONE : as('vara', { values: [Number(vara)] });
	case 'nakshatra': return (ui.params.body || 'Moon') === 'Moon' ? as('nakshatra', { body: 'Moon', values: [Number(nak)] }) : NONE;
	case 'tara_bala': case 'chandra_bala': return as('nakshatra', { body: 'Moon', values: [Number(nak)] });
	case 'yoga': return as('yoga', { values: [Number(yoga)] });
	case 'lagna': return as('lagna', { values: [Number(lagna)] });
	case 'nak_pada': { const p = /宿足(\d)/.exec(more || ''); return p ? as('nak_pada', { ...ui.params, values: [p[1]] }) : NONE; }
	case 'bhava_from_lagna': { const p = /落第(\d+)宫/.exec(more || ''); return p ? as('bhava_from_lagna', { ...ui.params, group: 'custom', values: [p[1]] }) : NONE; }
	case 'panchaka': {
		const p = /panchaka余\d+\((.+)\)/.exec(more || '');
		if(!p){ return NONE; }
		return p[1] === '无忌' ? { text: '五忌一个都没有' } : as('panchaka', { mode: 'in', values: [p[1]] });
	}
	default: return NONE;
	}
}

// 八字十神的读数逐柱连写(「年比肩 月正官 日日元 时食神」,旧结果是一字简称「年比 月官」)、空亡是「日空子丑」:写成看得懂的词
const TEN_GOD = { 比: '比肩', 劫: '劫财', 食: '食神', 伤: '伤官', 才: '偏财', 财: '正财', 杀: '七杀', 官: '正官', 枭: '偏印', 印: '正印' };
function baziReading(text){
	const g = /^年(..?) 月(..?) 日日元 时(..?)$/.exec(text);
	const name = (x)=>TEN_GOD[x] || (Object.keys(TEN_GOD).some((k)=>TEN_GOD[k] === x) ? x : '');
	if(g && g.slice(1).every(name)){ return { parts: ['年', '月', '时'].map((p, i)=>`${p}干${name(g[i + 1])}`) }; }
	const k = /^(?:[年月日时]空..(?: |$))+$/.test(text) ? text.split(' ') : null;
	return k ? { parts: k.map((x)=>`${x[0]}柱空亡在${x[2]}、${x[3]}`) } : { text };
}

// 其余几家的读数本来就是话,只把半角标点换成中文标点、「丙@中5宫」写成「丙在中5宫」
export function plainReading(text){
	return `${text || ''}`
		.replace(/^命中 /, '')
		.replace(/@/g, '在')
		.replace(/([\u3400-\u9fff）】])\s*:\s*/g, '$1：')
		.replace(/,\s*(?=[\u3400-\u9fff])/g, '，')
		.replace(/;\s*/g, '；')
		.replace(/\(([^()]*)\)/g, '（$1）')
		.replace(/（\?）/g, '');
}

export function readingOf(schoolKey, ui, text){
	const raw = `${text === undefined || text === null ? '' : text}`.trim();
	if(!raw){ return NONE; }
	if(ui && schoolKey === 'qizheng'){ return qizhengReading(ui, raw); }
	if(ui && schoolKey === 'tianxing'){
		const parts = tianxingReading(ui.type, ui.params, raw);
		return parts ? (parts.length ? { parts } : NONE) : { text: raw };
	}
	if(ui && schoolKey === 'bazi'){ return baziReading(raw); }
	if(ui && schoolKey === 'india'){ return /^tithi\d/.test(raw) ? indiaReading(ui, raw) : { text: raw }; }
	// 太乙分野的「气」一栏,原文把「绝气」「易气」「绝阴」又接了一个气字
	return { text: raw.replace(/(绝气|易气|绝阳|绝阴|枢纽)气/g, '$1') };
}

// 渲染;phrase = 英文 / 日文档(那两档的译文按原句对,不改标点)
export function readingNodes(school, ui, text, phrase, seen){
	// 后端没给读数、逐值问出来的(见 zeriProbes)
	if(seen){ return seen.text || conditionNodes(school, { ...ui, type: seen.type, params: seen.params }, true); }
	const r = readingOf(school.key, ui, text);
	if(r.none){ return <span aria-hidden="true">—</span>; }
	if(r.leaf){ return <>{conditionNodes(school, r.leaf, !!ui && r.leaf.type === ui.type)}{r.more ? <span className="zr-ex-more">{r.more}</span> : null}{r.moreLeaf ? <span className="zr-ex-more">{conditionNodes(school, r.moreLeaf, true)}</span> : null}</>; }
	if(r.parts){ return r.parts.map((x, i)=><React.Fragment key={x}>{i ? <span aria-hidden="true">{phrase ? ' · ' : '，'}</span> : null}<span>{x}</span></React.Fragment>); }
	if(!phrase){ return plainReading(r.text); }
	// 英文 / 日文:「命中 丙@中5宫」「青龙回首@坤2宫；飞鸟跌穴:无」拆成格局 / 干星门神与宫各一段,逐段换字
	const ja = currentScriptMode() === UI_JA;
	const bare = HEADLESS.exec(r.text);
	if(bare){ return bare[1] || bare[2]; }
	const cut = r.text.indexOf('@') >= 0 ? /([@/;；]|:(?=无))/ : (TAIYI_LIST.test(r.text) ? /([:=()、·])/ : (ja && YONGSHI.test(r.text) ? /([:()/])/ : (ja && JA_HEAD.test(r.text) ? /([:();])/ : null)));
	if(!cut){ return r.text; }
	const sep = ja ? SEP_JA : SEP;
	return r.text.replace(/^命中 /, '').split(cut).filter(Boolean).map((x, i)=>(sep[x] ? <span key={i} aria-hidden="true">{sep[x]}</span> : <span key={i}>{(ja && !i && JA_HEAD_WORD[x]) || x}</span>));
}
