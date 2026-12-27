// 塔罗 / 雷诺曼:每一副牌 × 每一种牌阵 × 读法各档,右栏各页签的字逐句译一遍(做法同 shownSentencesAllLanguages.test.js)。
import React from 'react';
import { ConfigProvider } from 'antd';
import TarotMain from '../../components/tarot/TarotMain';
import { buildReading } from '../../components/tarot/engine/reading';
import { getDeck, getDeckCards, listDeckIds } from '../../components/tarot/engine/deckRegistry';
import { TIMING_METHODS } from '../../components/tarot/engine/timingMethods';
import { YESNO_MODES } from '../../components/tarot/engine/verdict';
import { pairRows } from '../../components/tarot/stage/readingText';
import { correspondenceView } from '../../components/tarot/engine/cardSchema';
import CardDetail from '../../components/tarot/CardDetail';
import { deckDefaults } from '../../components/tarot/main/settings';
import { page, say, shownSentenceTests } from './helpers/shownSentences';

global.React = React;
jest.setTimeout(280000);
const UNITS = ['天', '周', '月'];

function table(){ return new TarotMain({ height: 800, fields: {} }); }
function readings(){
	const m = table(); const base = m.state; let k = 0;
	listDeckIds().forEach((deckId)=>{
		const deck = getDeck(deckId), dd = deckDefaults(deckId);
		deck.caps.spreads.forEach((spreadType)=>{
			k += 1;
			const set = { reversals: k % 3 !== 0, dignities: !!deck.dignities || k % 2 === 0, showBottomCard: true, showCutCard: true, majorsOverlay: k % 5 === 0 };
			const reading = buildReading(deckId, spreadType, `句 ${k}`, set);
			m.state = { ...base, deckId, spreadType, reading, faceUp: null, useReversals: set.reversals, useDignities: set.dignities, showCorrespondences: true, variant: dd.variant,
				meaningSystem: ['manual', 'waite', 'degrees'][k % 3], verdictMode: YESNO_MODES[k % YESNO_MODES.length], timingMethod: TIMING_METHODS[k % TIMING_METHODS.length], timingUnit: UNITS[k % 3],
				quintMode: k % 2 ? 'standard' : 'fool22', clarifierShown: k % 4 === 0 };
			const caps = m.caps(), isTarot = caps.readingMethod === 'tarot';
			const show = (at, body)=>{ const el = body(); if(el){ page('tarot', at, <div>{el}</div>); } };
			show('总览', ()=>m.renderOverview(reading, caps, isTarot)); show('牌位', ()=>m.renderPositions(reading, caps)); show('牌义', ()=>m.renderMeanings(reading, caps, isTarot));
			if(!(reading.draws || []).length){ return; }
			show('综合', ()=>m.renderSynthesis(reading));
			if(isTarot){ show('对读', ()=>m.renderPairs(reading)); }
			if(caps.readingMethod === 'lenormand'){ show('组合读法', ()=>m.renderLenormand(reading)); }else{ show('定局', ()=>m.renderVerdict(reading)); }
			if(spreadType === 'opening_of_key'){ show('开钥', ()=>m.renderOok(reading)); }
		});
	});
}
// 相邻两张怎么说:每张牌都当过一次左边、一次右边,隔开的步子换七种
function pairs(){
	const cards = getDeckCards('rws'); const name = (c)=>c.name_cn;
	[1, 5, 11, 14, 22, 31, 57].forEach((step)=>cards.forEach((c, i)=>{
		const r = pairRows([{ card: c }, { card: cards[(i + step) % cards.length] }], name);
		r.majors.concat(r.adjacent, r.couples).forEach((x)=>(x.lines || []).forEach((l)=>say('tarot', '两张怎么连', l.text || l)));
	}));
}

// 每副牌每一张:三套牌义的正逆、点开的单牌详情
function cards(){
	const m = table(); const base = m.state;
	listDeckIds().forEach((deckId)=>{
		const deck = getDeck(deckId), dd = deckDefaults(deckId);
		getDeckCards(deckId).forEach((card)=>{
			['manual', 'waite', 'degrees'].forEach((meaningSystem)=>{
				m.state = { ...base, deckId, meaningSystem, variant: dd.variant, showCorrespondences: true, useReversals: true };
				[false, true].forEach((rev)=>say('tarot', '单牌·牌义', m.meaningOf(card, rev)));
			});
			page('tarot', '单牌·详情', <ConfigProvider autoInsertSpaceInButton={false}><CardDetail card={card} deck={deck} deckId={deckId} artStyle="symbol" view={correspondenceView(deck, m.state, m.caps())} draw={null} orient="" onBack={()=>{}} /></ConfigProvider>);
		});
	});
}

shownSentenceTests([readings, pairs, cards], 800);
