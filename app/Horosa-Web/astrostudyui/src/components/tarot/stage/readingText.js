// 把算出来的数目写成句子:只管右栏怎么说,算法与留给 AI 的文字都不在这里。
import { SUITS, SUIT_CN, SIGN_CN, decanDate, isEnemy, isFriend, signDateRange } from '../decks/correspondences';
import { noteOf } from '../decks/cardNotes';
import { cardElement, isTrumpArcana } from '../engine/cardSchema';
import { SUIT_TIME_UNIT } from '../engine/verdict';
import { coupleOf, decadePartner, degreeRelation, sum21Partner } from '../engine/pairReading';
import { aceHuntTiming, decanTimingOf, firstMajorFromRest } from '../engine/timingMethods';

const FOCUS = {
	fire: '火最多，重心在行动和意志。',
	water: '水最多，重心在情感和关系。',
	air: '风最多，重心在思考和沟通。',
	earth: '土最多，重心在钱财和现实。',
};
const ELEMENT = { fire: '火', water: '水', air: '风', earth: '土' };
const LEAD = { fire: 'air', air: 'fire', water: 'earth', earth: 'water' };

/** 「合起来看」:两三句话说清这副牌的大势;没有可说的回 [] */
export function wholeSentences(summary){
	if(!summary || summary.total < 2){ return []; }
	const out = [];
	const share = summary.majors / summary.total;
	if(summary.total >= 5 && share > 0.4){ out.push('大牌比平常多，这件事分量重，不全由自己做主。'); }
	else if(share >= 0.5 && summary.total >= 3){ out.push('大牌占了一半以上，说的是大事。'); }
	else if(summary.total >= 5 && summary.majors === 0 && summary.domElement){ out.push('全是小牌，说的是日常的事，自己改得动。'); }
	const ec = summary.elemCount || {};
	const top = Math.max(0, ...Object.keys(ec).map((k)=>ec[k]));
	const lead = Object.keys(ec).filter((k)=>ec[k] === top);
	if(top >= 2 && lead.length === 1){ out.push(FOCUS[lead[0]]); }
	else if(top >= 1 && lead.length === 2 && LEAD[lead[0]] === lead[1]){ out.push(lead.indexOf('fire') >= 0 ? '火和风一样多，动起来、说出来都有力。' : '水和土一样多，情感和现实都要顾。'); }
	const ap = summary.activePassive;
	if(ap && ap.yang + ap.yin >= 2){
		if(ap.yang > ap.yin){ out.push('主动的牌多些，适合先出手。'); }
		else if(ap.yin > ap.yang){ out.push('安静的牌多些，先接受，先沉淀。'); }
	}
	const rev = summary.reversed;
	if(rev && rev === summary.total && rev >= 3){ out.push('每一张都是逆位：先读它正着的意思，再看它此刻卡在哪里，或者正从哪里松开。'); }
	else if(summary.reversalDiagnosis){ out.push('逆位偏多：事情没有自然展开，或者有人不愿面对。不妨改问「现在做什么最有帮助」，再抽一次。'); }
	else if(rev * 2 > summary.total){ out.push('逆位过半，眼下不太顺。'); }
	return out;
}

/** 牌数小图:四种花色、大牌、正逆各几张。非塔罗结构的牌(没有花色与大牌)回 null */
export function wholeCounts(summary){
	if(!summary){ return null; }
	const sc = summary.suitCount;
	const rows = SUITS.map((s)=>({ key: s, label: SUIT_CN[s], count: sc[s] }));
	rows.push({ key: 'major', label: '大牌', count: summary.majors });
	if(!rows.some((r)=>r.count)){ return null; }
	return { rows, max: Math.max(...rows.map((r)=>r.count)), upright: summary.total - summary.reversed, reversed: summary.reversed };
}

const THEME = { fire: '行动 / 意志', water: '情感 / 关系', air: '思维 / 沟通', earth: '物质 / 现实' };
/** 「综合」:每行一个名目、几个数、几句判定 */
export function numberRows(summary){
	if(!summary || !summary.total){ return []; }
	const rows = [];
	const add = (key, label, items, ...notes)=>{ if(items.length){ rows.push({ key, label, items, notes: notes.filter(Boolean) }); } };
	const ec = summary.elemCount;
	if(ec.fire + ec.water + ec.air + ec.earth){
		add('elem', '元素', Object.keys(ELEMENT).map((k)=>[ELEMENT[k], ec[k]]), summary.domElement ? `主导元素：${ELEMENT[summary.domElement]}（${THEME[summary.domElement]}）` : '');
	}
	if(summary.majors + summary.courts){
		const pct = Math.round(100 * summary.majors / summary.total);
		add('rank', '大牌与宫廷', [['大牌', summary.majors], ['宫廷', summary.courts]], `大牌占比 ${pct}%${pct >= 50 ? '（命运 / 重大主题）' : ''}`, summary.majorRatioNote);
	}
	add('turn', '正逆', [['正位', summary.total - summary.reversed], ['逆位', summary.reversed]], summary.reversalDiagnosis ? summary.reversalDiagnosis.note : '');
	const ap = summary.activePassive;
	if(ap && ap.yang + ap.yin){ add('polar', '极性', [['阳（火风）', ap.yang], ['阴（水土）', ap.yin]], ap.verdict); }
	const mc = summary.modeCount;
	if(mc && mc.本位 + mc.固定 + mc.变动 >= 3){ add('mode', '三态', [['本位（发起）', mc.本位], ['固定（坚持）', mc.固定], ['变动（变通）', mc.变动]]); }
	const oe = summary.oddEven;
	if(oe && oe.odd + oe.even >= 2){
		add('odd', '奇偶', [['奇（行动）', oe.odd], ['偶（承受）', oe.even]]);
		const pt = summary.phaseTally;
		if(pt['上升(初发)'] + pt['续座(全盛)'] + pt['下降(收变)']){ add('phase', '旬相', [['初发', pt['上升(初发)']], ['全盛', pt['续座(全盛)']], ['收变', pt['下降(收变)']]]); }
	}
	const rep = Object.keys(summary.repeats || {});
	if(rep.length){ add('repeat', '重复数字', rep.map((k)=>[`${k}`, summary.repeats[k]]), '该数字原型被强调'); }
	(summary.planetGroups || []).forEach((g)=>add(`p${g.planet}`, '行星主题线', [[g.cn, g.count]], g.theme));
	(summary.signGroups || []).forEach((g)=>add(`s${g.sign}`, '星座聚集', [[g.cn, g.count]], g.brief));
	return rows;
}

const PAIR_CN = { '火+风': '火与风都在，互相助力。', '水+土': '水与土都在，互相助力。', '火+水': '火与水都在，互相牵制。', '风+土': '风与土都在，互相牵制。' };
const LACK = { fire: '一张火也没有，少了行动的力气。', water: '一张水也没有，少了情感的部分。', air: '一张风也没有，少了思考和沟通。', earth: '一张土也没有，少了落到实处的部分。' };
export function elementSentences(summary){
	const ei = summary && summary.elementInteraction;
	if(!ei){ return []; }
	const lack = ei.missing.length && ei.missing.length < 4 ? ei.missing.map((e)=>LACK[e]) : [];
	return ei.improve.concat(ei.worsen).map((k)=>PAIR_CN[k]).filter(Boolean).concat(lack);
}

/** 是或否:结论与一句依据 */
export const YESNO_HOW = {
	majority: '看好牌多还是坏牌多，逆位的反过来算。',
	orientation: '正位多就是「是」，逆位多就是「否」。',
	single: '只看第一张是好牌还是坏牌，逆位的反过来算。',
	numeric: '把数字加起来，平均每张过五就是「是」。',
	polarity: '只看牌的好坏，不管正逆。',
	weighted_center: '数正位和逆位，正中那张算两倍。',
	anchor: '看答案位和最后一张：两张都正着、又不是坏牌，才算「是」。',
	single3: '只看第一张：好牌是「是」，难牌要多努力，逆位是「否」。',
};
export function yesNoText(v, draws, nameOf){
	const word = v.score === 0 && v.mode === 'single3' ? '是，但要努力' : ({ YES: '是', NO: '否' })[`${v.verdict}`.split(' ')[0]] || '说不准';
	let note = '';
	if(v.mode === 'weighted_center' && v.score === 0){ note = '正逆打平：也许结果还没成形，也许现在不该答，也许问题没问清楚。'; }
	if(v.mode === 'single3' && v.score === 0){ note = '牌是正的，却是一张难牌：能成，要多下工夫。'; }
	if(v.mode === 'anchor' && draws.length){
		const at = draws.findIndex((d)=>d.position && d.position.anchor);
		const a = draws[at >= 0 ? at : Math.floor((draws.length - 1) / 2)];
		const o = draws[draws.length - 1];
		note = v.score === -2 ? '答案位是一张逆位的王牌：时机还没到，先算「否」。' : `答案位是${nameOf(a.card)}，最后一张是${nameOf(o.card)}。`;
	}
	return { word, note };
}

/** 时间:每行 { label, card, text };算不出来的回 { error } */
export function timingRows(reading, cards, method, unit){
	const draws = reading.draws.filter((d)=>d.card);
	if(method === 'decan_full'){
		const rows = draws.map((d)=>({ label: d.position.label, card: d.card, text: decanTimingOf(d.card) }));
		return rows.some((r)=>r.text) ? { rows: rows.map((r)=>({ ...r, text: r.text || '没有对应的日期' })) } : { error: '这副牌没有对应的日期。' };
	}
	if(method !== 'major_number' && method !== 'major_zodiac' && method !== 'ace_hunt'){
		if(!draws.some((d)=>isTrumpArcana(d.card.arcana) || SUIT_TIME_UNIT[d.card.suit])){ return { error: '这副牌不按花色算时间。' }; }
		return { rows: draws.map((d)=>{
			const c = d.card;
			const u = SUIT_TIME_UNIT[c.suit];
			if(isTrumpArcana(c.arcana)){ return { label: d.position.label, card: c, text: '大牌，时间说不准' }; }
			if(!u){ return { label: d.position.label, card: c, text: '没有对应的时间' }; }
			const word = { '时辰/小时': '小时', 月: '个月', 日: '天' }[u] || u;
			if(c.court){ return { label: d.position.label, card: c, text: ({ 小时: '按小时算，说不准几小时', 个月: '按月算，说不准几个月', 天: '按天算，说不准几天' })[word] || '按周算，说不准几周' }; }
			return { label: d.position.label, card: c, text: `约 ${c.number} ${word}`, more: decanDate(c) };
		}) };
	}
	if(reading.manual){ return { error: '这一种要再从余牌里翻，自己挑、自己报的一局没有余牌。改看花色或旬星就能算。' }; }
	const byId = {};
	cards.forEach((c)=>{ byId[c.id] = c; });
	if(method === 'ace_hunt'){
		const r = aceHuntTiming(cards, reading.seed);
		if(r.error){ return { error: '这副牌没有四种花色的小牌，这一种用不了。' }; }
		const ace = cards.find((c)=>c.name_cn === r.aceName);
		const rows = [{ label: '季节', card: ace, text: ({ 春: '春季', 夏: '夏季', 秋: '秋季', 冬: '冬季' })[r.season], more: '' }];
		if(!r.month){ return { rows, note: '翻出来的牌里没有管这一季的宫廷牌：一年内说不准，或者不在这一年。' }; }
		rows.push({ label: '月份', card: cards.find((c)=>c.name_cn === r.month.name), text: `${SIGN_CN[r.month.sign]}座`, more: r.month.range });
		(r.decans || []).forEach((x)=>rows.push({ label: '哪十天', card: cards.find((c)=>c.name_cn === x.name), text: x.date }));
		return { rows, note: r.decans ? '' : '翻出来的牌里没有更细的，只到月份。' };
	}
	const major = firstMajorFromRest(reading.restIds, byId);
	if(!major){ return { error: '余下的牌里没有大牌，这一种用不了。' }; }
	if(method === 'major_number'){
		if(major.number === 0){ return { rows: [{ label: '再翻一张大牌', card: major, text: '期限内难成，不必等' }] }; }
		return { rows: [{ label: '再翻一张大牌', card: major, text: ({ 天: `约 ${major.number} 天内`, 月: `约 ${major.number} 个月内` })[unit] || `约 ${major.number} 周内` }] };
	}
	return { rows: [{ label: '再翻一张大牌', card: major, ...(major.astro && SIGN_CN[major.astro] ? { text: `${SIGN_CN[major.astro]}座`, more: signDateRange(major.astro) || '' } : { text: '一年内说不准' }) }] };
}

/** 牌与牌:大牌的两个搭档、相邻两张、成对的大牌 */
export function pairRows(draws, nameOf){
	const list = (draws || []).filter((d)=>d && d.card);
	const here = {};
	list.forEach((d)=>{ here[d.card.sid] = true; });
	const majors = list.filter((d)=>isTrumpArcana(d.card.arcana)).map((d)=>{
		const c = d.card;
		const dec = decadePartner(c);
		const sum = sum21Partner(c);
		const lines = [];
		if(dec && dec.partner){
			const m = /^同为第(\d+)度/.exec(dec.note);
			const p = nameOf(dec.partner);
			if(m){ lines.push({ card: dec.partner, met: !!here[dec.partner.sid], text: dec.note.indexOf('此牌为「光明') >= 0 ? `和${p}同是第 ${m[1]} 度：这张讲外面的、明亮的一面，那张讲里面的、暗的一面。` : `和${p}同是第 ${m[1]} 度：这张讲里面的、暗的一面，那张讲外面的、明亮的一面。` }); }
			else{ lines.push({ card: dec.partner, met: !!here[dec.partner.sid], text: `和${p}是一头一尾：一个没有起点，一个没有终点。` }); }
		}
		if(sum && sum.partner && !(dec && dec.partner && dec.partner.sid === sum.partner.sid)){
			lines.push({ card: sum.partner, met: !!here[sum.partner.sid], text: `和${nameOf(sum.partner)}相加是二十一：一张露在外面，另一张就藏在里面。` });
		}
		return { card: c, lines };
	}).filter((x)=>x.lines.length);
	const adjacent = [];
	for(let i = 0; i + 1 < list.length; i++){
		const a = list[i].card;
		const b = list[i + 1].card;
		const lines = [];
		const rel = degreeRelation(a, b);
		if(rel){
			const n = (rel.text.match(/第(\d+)度/g) || []).map((t)=>t.replace(/\D/g, ''));
			if(rel.kind === 'resonance'){ lines.push(`都是第 ${n[0]} 度，互相呼应，这一度的意思加倍。`); }
			else if(rel.kind === 'evolve'){ lines.push(`从第 ${n[0]} 度到第 ${n[1]} 度，是往前走的次序。`); if(n[0] % 2 === 0){ lines.push('从承受转成行动。'); } }
			else{ lines.push(`从第 ${n[0]} 度回到第 ${n[1]} 度，是往回落的次序：也许在歇口气，也许退步了。`); if(n[1] % 2 === 0){ lines.push('从行动退回承受。'); } }
		}
		const couple = coupleOf(a, b);
		if(couple){ lines.push(couple); }
		const ga = (noteOf(a) || {}).gaze;
		const gb = (noteOf(b) || {}).gaze;
		const A = nameOf(a);
		const B = nameOf(b);
		if(ga === 'right'){ lines.push(`${A}面向${B}，把力量递过去。`); }
		if(ga === 'left'){ lines.push(`${A}背对${B}，正在离开它说的处境。`); }
		if(gb === 'left'){ lines.push(`${B}回头看着${A}，接住它的力量。`); }
		if(gb === 'right'){ lines.push(`${B}望着更远处，已经在看下一步。`); }
		if(ga === 'front'){ lines.push(`${A}正对着你，话是说给你自己听的。`); }
		if(gb === 'front' && i + 2 >= list.length){ lines.push(`${B}正对着你，话是说给你自己听的。`); }
		if(lines.length){ adjacent.push({ a, b, lines }); }
	}
	const couples = [];
	const ms = list.filter((d)=>isTrumpArcana(d.card.arcana)).map((d)=>d.card);
	for(let i = 0; i < ms.length; i++){
		for(let j = i + 1; j < ms.length; j++){
			const t = coupleOf(ms[i], ms[j]);
			if(t && !adjacent.some((x)=>(x.a === ms[i] && x.b === ms[j]) || (x.a === ms[j] && x.b === ms[i]))){ couples.push({ a: ms[i], b: ms[j], lines: [t] }); }
		}
	}
	return { majors, adjacent, couples };
}

/** 左右两张的影响:先一个词,再左右各一句 */
const NEAR = [
	[/^([左右])邻同元素/, (m)=>`${m[1]}边同一种元素，大大加强`],
	[/^([左右])邻([火水风土])友好/, (m)=>`${m[1]}边是${m[2]}，加强`],
	[/^([左右])邻([火水风土])敌对/, (m)=>`${m[1]}边是${m[2]}，减弱`],
	[/^([左右])邻([火水风土])同性/, (m)=>`${m[1]}边是${m[2]}，略微加强`],
	[/^([左右])邻([火水风土])中立/, (m)=>`${m[1]}边是${m[2]}，没有影响`],
	[/^两邻相争/, ()=>'左右互相牵制，以这张为主'],
];
export function dignityText(dignity){
	if(!dignity){ return null; }
	const notes = `${dignity.notes || ''}`.split('；').map((t)=>{
		const hit = NEAR.find(([re])=>re.test(t));
		return hit ? hit[1](hit[0].exec(t)) : '';
	}).filter(Boolean);
	return { word: ({ 强: '左右使它加强', 弱: '左右使它减弱' })[dignity.strength] || '左右不增不减', notes, plain: dignity.strength !== '强' && dignity.strength !== '弱' };
}

/** 牌位自带元素的牌阵(四元素):落下来的牌合不合这个位置 */
export function slotText(d, swap){
	const slot = d && d.position && d.position.slotElement;
	if(!slot || !d.card){ return ''; }
	const el = cardElement(d.card, swap);
	if(!el){ return '这张牌不归哪一种元素，直接看牌义。'; }
	if(el === slot){ return '牌和位置同一种元素，这一面很充足。'; }
	if(isFriend(slot, el)){ return '牌和位置互相帮，这一面有助力。'; }
	if(isEnemy(slot, el)){ return '牌和位置互相顶，这一面费力。'; }
	return '牌和位置不帮也不碍。';
}
