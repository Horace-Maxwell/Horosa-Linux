// 名人录:名字、日期、地点与各技法要点怎么写。中文界面出中文列,英文 / 日文界面出原文列(库里没有日文列)。
import * as AstroConst from '../../constants/AstroConst';
import { AstroMsg, AstroMsgCN } from '../../constants/AstroText';
import { currentScriptMode, UI_EN, UI_JA } from '../../utils/scriptMode';
import { parseDateParts } from '../../utils/dateStrSafe';
import { GAN, ZHI, GZ60, NO_PILLAR, mainStarsAt } from '../../utils/astrodata/celebrityPillars';
import { PALACE_LORD } from '../guolao/guolaoData';

export const TECHNIQUES = [
	{ key: 'astro', label: '占星', nav: 'astrochart' },
	{ key: 'bazi', label: '八字', nav: 'bazi' },
	{ key: 'ziwei', label: '紫微', nav: 'ziwei' },
	{ key: 'qizheng', label: '七政', nav: 'guolao' },
];
// 各技法用词与它自己那一页一致(「七杀」在八字与紫微里各有叫法):译文先查那一页的
export const TECH_SCOPE = { astro: 'astrodata', bazi: 'bazi astrodata', ziwei: 'ziwei astrodata', qizheng: 'guolao astrodata' };
export const uiLang = (mode = currentScriptMode())=>(mode === UI_EN ? 'en' : (mode === UI_JA ? 'ja' : 'zh'));

// ── 星座 ──
export const SIGN_IDS = AstroConst.LIST_SIGNS;
export const signName = (k)=>AstroMsgCN[SIGN_IDS[k]] || '';
export const signGlyph = (k)=>AstroMsg[SIGN_IDS[k]] || '';
export const pointGlyph = (id)=>AstroMsg[id] || '';
export const pointName = (id)=>AstroMsgCN[id] || id;
const ELEMENTS = ['fire', 'earth', 'air', 'water'];
export const signElement = (k)=>ELEMENTS[k % 4];
export function degreeText(lon){
	const inSign = ((lon % 30) + 30) % 30;
	const m = Math.floor((inSign % 1) * 60 + 1e-6);
	return `${Math.floor(inSign + 1e-9)}°${`${m}`.padStart(2, '0')}′`;
}

// ── 干支 ──
const GAN_ELEMENT = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water'];
const ZHI_ELEMENT = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water'];
export const ganElement = (ch)=>GAN_ELEMENT[GAN.indexOf(ch)] || '';
export const zhiElement = (ch)=>ZHI_ELEMENT[ZHI.indexOf(ch)] || '';
export const ganzhi = (v)=>(v === NO_PILLAR ? '' : GZ60[v]);
// 英文界面:干支照写汉字,旁边注拼音
const GAN_PY = ['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui'];
const ZHI_PY = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai'];
export const pinyinOf = (text)=>Array.from(text || '').map((ch)=>GAN_PY[GAN.indexOf(ch)] || ZHI_PY[ZHI.indexOf(ch)] || '').filter(Boolean).join(' ');
const ANIMALS = {
	zh: Array.from('鼠牛虎兔龙蛇马羊猴鸡狗猪'),
	en: ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'],
	ja: ['ね', 'うし', 'とら', 'う', 'たつ', 'み', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'い'],
};
export const animalOf = (zhi, lang)=>(ANIMALS[lang] || ANIMALS.zh)[zhi];
export const JU_TEXT = { 2: '水二局', 3: '木三局', 4: '金四局', 5: '土五局', 6: '火六局' };
const JU_SHORT = { 2: 'Water 2', 3: 'Wood 3', 4: 'Metal 4', 5: 'Earth 5', 6: 'Fire 6' };

// ── 七政:宫支 → 宫主 ──
export const branchLord = (zhi)=>(PALACE_LORD[zhi] ? PALACE_LORD[zhi][1] : '');
const LORD_LONG = { 日: '太阳', 月: '太阴', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 计: '计都', 罗: '罗睺', 炁: '紫炁', 孛: '月孛', 天: '天王', 海: '海王', 冥: '冥王' };
const LORD_EN = { 计: 'Ketu', 罗: 'Rahu', 炁: 'Zi Qi', 孛: 'Yue Bei' };
export const lordName = (s, lang)=>(lang === 'en' && LORD_EN[s]) || LORD_LONG[s] || s || '';
export const LORD_ORDER = ['日', '月', '水', '金', '火', '木', '土'];
export const branchesOfLord = (lord)=>ZHI.split('').map((_, k)=>k).filter((k)=>branchLord(ZHI[k]) === lord);

// ── 名字与地点 ──
// original:false = 中文译名为主;true = 原名为主、译名在下;'only' = 只要原名(英文、日文界面)
export function personName(store, i, original){
	const { text } = store;
	const zh = original ? '' : text.zh[i];
	return zh ? { main: zh, sub: text.name[i], latin: false } : { main: text.name[i], sub: original === true && text.zh[i] ? text.zh[i] : '', latin: true };
}
export function placeText(pos, posZh, lang){
	if(lang !== 'zh'){ return pos || ''; }
	const parts = `${posZh || pos || ''}`.split(/[,，]/).map((s)=>s.trim()).filter(Boolean);
	return parts.reverse().join(' ');
}

// ── 日期 ──
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dateText({ year, month, day }, lang, short){
	if(lang === 'en'){
		const md = month ? `${short ? MONTHS[month - 1].slice(0, 3) : MONTHS[month - 1]}${day ? ` ${day}` : ''}` : '';
		return [md, year || ''].filter(Boolean).join(day ? ', ' : ' ');
	}
	return `${year ? `${year}年` : ''}${month ? `${month}月` : ''}${day ? `${day}日` : ''}`;
}
/** '06-17' → 6月17日生日 / Born June 17。 */
export function birthdayText(md, lang){
	const at = { month: +md.slice(0, 2), day: +md.slice(3) };
	return lang === 'en' ? `Born ${dateText(at, lang)}` : `${dateText(at, lang)}生日`;
}
export function bornDate(birth, lang, short){
	const p = parseDateParts(birth);
	return p ? dateText({ year: +p.year, month: +p.month, day: +p.day }, lang, short) : '';
}
export const bornClock = (birth)=>`${birth || ''}`.split(' ')[1].replace(/:00$/, '');
/** '14 May 1904' / 'February 1901' / '1884' / '6 July 1553 Jul.Cal. (…)' → { year, month, day } */
export function parseEventDate(s){
	const m = /^(?:(\d{1,2})\s+)?(?:([A-Z][a-z]+)\s+)?(\d{3,4})\b/.exec(`${s || ''}`.trim());
	if(!m){ return null; }
	const month = m[2] ? MONTHS.findIndex((x)=>x.slice(0, 3) === m[2].slice(0, 3)) + 1 : 0;
	return { year: +m[3], month, day: month && m[1] ? +m[1] : 0 };
}
export const eventOrder = (d)=>(d ? d.year * 400 + d.month * 32 + d.day : 1e9);
/** 事件发生时满几岁(只知道年份时按年相减)。 */
export function ageAt(birth, d){
	const b = parseDateParts(birth);
	if(!b || !d){ return null; }
	const years = d.year - b.year;
	return d.month && d.day && (d.month < b.month || (d.month === +b.month && d.day < +b.day)) ? years - 1 : years;
}
export const yearPillar = (year)=>GZ60[((year - 4) % 60 + 60) % 60];

// ── 一行里的要点 ──
const NO_TIME = [{ key: 'none' }, { key: 'blank' }, { key: 'blank2' }];   // 没有时刻:说一次就够
export function rowFacts(tech, { store, index, pillars, i, lang }){
	const c = store.columns;
	const timed = c.time[i] === 1;
	if(tech === 'astro'){
		return [
			{ key: 'sun', sign: c.sunSign[i] },
			{ key: 'moon', sign: c.moonSign[i] },
			{ key: 'asc', sign: timed ? c.ascSign[i] : null },
		];
	}
	if(tech === 'bazi'){
		const p = pillars.at(i);
		return [
			{ key: 'year', gz: ganzhi(p.year) }, { key: 'month', gz: ganzhi(p.month) },
			{ key: 'day', gz: ganzhi(p.day), lead: true }, { key: 'hour', gz: timed ? ganzhi(p.hour) : '' },
		];
	}
	if(tech === 'ziwei'){
		if(!timed){ return NO_TIME; }
		const p = pillars.at(i);
		if(p.life === NO_PILLAR){ return NO_TIME; }
		return [
			{ key: 'stars', stars: mainStarsAt(p.ziwei, p.life) },
			{ key: 'life', text: ZHI[p.life] },
			{ key: 'ju', text: (lang === 'en' ? JU_SHORT : JU_TEXT)[p.ju] || '' },
		];
	}
	if(!timed){ return NO_TIME; }
	// 起过盘的以盘为准;还没起的先用全库推好的宫
	const f = index.qizhengOf ? index.qizhengOf(i) : null;
	const at = (key)=>{ const v = index.palaces && index.palaces[key] ? index.palaces[key][i] : 255; return v === 255 ? '' : ZHI[v]; };
	const life = f ? f.lifeZi : at('life');
	const body = f ? f.bodyZi : at('body');
	const waiting = !f;
	return [
		{ key: 'life', text: life, lord: branchLord(life), waiting: waiting && !life },
		{ key: 'degree', lord: f ? f.degMaster : '', waiting },
		{ key: 'body', text: body, lord: branchLord(body), waiting: waiting && !body },
	];
}
export const COLUMN_HEADS = {
	astro: ['太阳', '月亮', '上升'],
	bazi: ['年柱', '月柱', '日柱', '时柱'],
	ziwei: ['命宫主星', '命宫', '五行局'],
	qizheng: ['命宫', '度主', '身宫'],
};
// 英文栏目头要短到放得进一栏
const COLUMN_HEADS_EN = { bazi: ['Year', 'Month', 'Day', 'Hour'], ziwei: ['Main Stars', 'Life', 'Bureau'], qizheng: ['Life', 'Degree', 'Body'] };
export const columnHeads = (tech, lang)=>(lang === 'en' && COLUMN_HEADS_EN[tech]) || COLUMN_HEADS[tech];
