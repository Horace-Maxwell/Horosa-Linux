// 右栏里的单牌详情:一张大图、它的各种对应、几套牌义、分事来看、可以问自己的话、画面里有什么、我自己的理解。
// 全部数据经 accessor 取用,缺的那一层不出;任何牌组的牌都可打开(异构牌组仅显有的层)。
import React from 'react';
import { Input, message } from 'antd';
import { XQButton as Button } from '../xq-ui';
import { astroLine, correspondenceSuffix, cardMeaning, isTrumpArcana } from './engine/cardSchema';
import { uiCardNamePair } from './main/cardName';
import { scaleColor, minorScaleColor, SCALE_META, SCALE_ORDER } from './engine/colorScales';
import {
	ESOTERIC_TITLE_MAJOR, COURT_TITLE, LETTER_META, MAJOR_ALIAS, decanMajors, pipDignity,
	signDateRange, MAJORS_CORR, SIGN_CN, PLANET_CN,
} from './decks/correspondences';
import { traditionalMeaningOf } from './decks/traditionalMeanings';
import { domainsOf, DOMAIN_KEYS, DOMAIN_CN, easternFigureOf } from './decks/domainMeanings';
import { noteOf } from './decks/cardNotes';
import { dualTrackOf } from './decks/dualTrackMeanings';
import { questionsOf } from './decks/questions22';
import { heroineOf } from './decks/heroineNarrative';
import { reversalHintOf } from './decks/reversalHints';
import { degreesMeaningOf } from './decks/marseilleMeanings';
import { courtEieOf, courtZodiacOf, COURT_AGE, COURT_APPEARANCE, KNIGHT_VEHICLE } from './decks/courtSystems';
import { decanTimingOf } from './engine/timingMethods';
import { personalMeaningOf, savePersonalMeaning } from './decks/personalMeanings';
import CardFace from './stage/CardFace';
import { ratioOf } from './stage/CardStage';
import { suitColorOf } from './main/layout';

const MAJOR_BY_SID = {};
MAJORS_CORR.forEach((m) => { MAJOR_BY_SID[m.id] = m; });

/** 四色阶(国王 / 王后 / 王子 / 公主四界各一色);没有色的回 [] */
export function scaleSwatches(card){
	return SCALE_ORDER.map((sk) => ({ sk, meta: SCALE_META[sk], c: isTrumpArcana(card.arcana) ? scaleColor(card, sk) : minorScaleColor(card, sk) })).filter((x) => x.c);
}
export function ScaleDots({ card }){
	const list = scaleSwatches(card);
	if(!list.length){ return null; }
	return (
		<span className="trt-scales" role="img" aria-label="四色阶">
			{list.map((x) => <i key={x.sk} title={`${x.meta.label}（${x.meta.world}）${x.c.name}`} style={{ background: x.c.hex }} />)}
		</span>
	);
}

/** 一段:标题 + 几行「名目 · 内容」;一行都没有就整段不出 */
function Section({ title, rows, children }){
	const list = (rows || []).filter((r) => r && r[1]);
	if(!list.length && !children){ return null; }
	return (
		<section className="trt-sec">
			<h3>{title}</h3>
			{list.length ? <dl className="trt-dl">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
			{children}
		</section>
	);
}

/** 我自己的理解:写在本机,换牌时换成那张牌的 */
function PersonalNote({ sid }){
	const [saved, setSaved] = React.useState(() => personalMeaningOf(sid));
	const [draft, setDraft] = React.useState(saved);
	React.useEffect(() => { const v = personalMeaningOf(sid); setSaved(v); setDraft(v); }, [sid]);
	const write = (text, done) => {
		if(savePersonalMeaning(sid, text)){ setSaved(text); setDraft(text); message.success(done); }
		else{ message.warning('没存进去，本机存储满了或不可用'); }
	};
	return (
		<div className="trt-mynote" data-agent-deny="1">
			<Input.TextArea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="这张牌对你意味着什么" aria-label="我自己的理解" autoSize={{ minRows: 2, maxRows: 6 }} maxLength={500} />
			<div className="trt-pair is-tight">
				<Button size="small" disabled={(draft || '') === (saved || '')} onClick={() => write(draft, '存下了')}>存下</Button>
				{saved ? <Button size="small" onClick={() => write('', '已清掉')}>清掉</Button> : null}
			</div>
			<p className="trt-quiet">只存在这台电脑上，不随事盘走，也不交给 AI。</p>
		</div>
	);
}

/**
 * card / deck / view    牌、牌组、对应口径(correspondenceView 的结果)
 * draw                  这张牌在眼前这局里的位置(没有就不写位置)
 */
export default function CardDetail({ card, deck, deckId, artStyle, view, draw, orient, onBack }){
	const v = view || {};
	const isMajor = isTrumpArcana(card.arcana);
	const isCourt = !!card.court;
	const isTarot = !!deck && !!deck.caps && deck.caps.readingMethod === 'tarot';
	const { first, second } = uiCardNamePair(card, deck, isTarot);
	const lm = isMajor ? LETTER_META[card.sid] : null;
	const trad = traditionalMeaningOf(card);
	const domains = domainsOf(card);
	const note = noteOf(card);
	const dual = dualTrackOf(card);
	const questions = questionsOf(card);
	const dm = decanMajors(card);
	const dig = pipDignity(card);
	const dmNames = dm && dm.majors && dm.majors.length ? dm.majors.map((sid) => (MAJOR_BY_SID[sid] ? MAJOR_BY_SID[sid].cn : sid)).join(' + ') : null;
	const court = isCourt ? [courtEieOf(card, v.courtElementSystem), courtZodiacOf(card, v.courtZodiacSystem), COURT_AGE[card.court], COURT_APPEARANCE[card.suit], card.court === 'knight' ? KNIGHT_VEHICLE[card.suit] : ''].filter(Boolean).join(' · ') : null;
	const h = 200;
	return (
		<div className="trt-detail">
			<button type="button" className="xq-hall-link trt-back" onClick={onBack}>返回</button>
			<header className="trt-detail-head">
				<span className={`trt-bigcard${draw && draw.isReversed ? ' is-reversed' : ''}`} style={{ width: h * ratioOf(deckId, artStyle), height: h, '--trt-suit': suitColorOf(card) }}><CardFace card={card} deckId={deckId} artStyle={artStyle} /></span>
				<div>
					<h2>{first}</h2>
					{second ? <p className="trt-detail-en">{second}</p> : null}
					<ScaleDots card={card} />
					{draw ? <p className="trt-detail-at"><b>{draw.position.label}</b>{orient ? <i className={draw.isReversed ? 'is-reversed' : ''}>{orient}</i> : null}</p> : null}
					{draw ? <p className="trt-quiet">{draw.position.meaning}</p> : null}
				</div>
			</header>
			<Section title="正着和倒着" rows={[
				['正位', cardMeaning(card, false, 'manual', 'stored')],
				['逆位', card.meaningsManual ? card.meaningsManual.rev : null],
			]} />
			<Section title="分事来看" rows={domains ? DOMAIN_KEYS.map((k) => [DOMAIN_CN[k], domains[k]]) : []}>
				{domains && domains.health ? <p className="trt-quiet">健康一项是占卜的老说法，不是医疗建议。</p> : null}
			</Section>
			{questions && questions.length ? (
				<Section title="可以问问自己"><ul className="trt-asks">{questions.map((q) => <li key={q}>{q}</li>)}</ul></Section>
			) : null}
			<Section title="倒着的时候怎么看" rows={[
				['要点', reversalHintOf(card)],
				['从画面看', note && note.reverseImage],
				['当成一段旅程', isMajor ? heroineOf(card) : null],
			]} />
			<Section title="大体与两性" rows={dual ? [['大体上', dual.general], ['两性关系上', dual.relation], ['倒立时', dual.reversed], ['回退所指', dual.retreatTo]] : []} />
			<Section title="别的几套牌义" rows={[
				['Waite 1911', cardMeaning(card, false, 'waite', 'stored')],
				['数字度（马赛）', degreesMeaningOf(card)],
				['十八九世纪的老说法', trad ? trad.up : null],
				['老说法·逆位', trad ? trad.rev : null],
			]} />
			{note && (note.image || (note.symbols && note.symbols.length) || note.special) ? (
				<Section title="画面里有什么" rows={[['图景', note.image], ['符号', note.symbols && note.symbols.length ? note.symbols.join('、') : null], ['特别之处', note.special]]} />
			) : null}
			<Section title="对应" rows={[
				['占象', card.arcana !== 'blank' ? `${astroLine(card, deck, v.variant, v.astroModern, { elementSystem: v.courtElementSystem, zodiacSystem: v.courtZodiacSystem })}${correspondenceSuffix(card, v.variant)}` : null],
				['秘传称号', isMajor ? ESOTERIC_TITLE_MAJOR[card.sid] : (isCourt ? (COURT_TITLE[card.suit] && COURT_TITLE[card.suit][card.court]) : (card.decanTitle && card.number >= 2 ? `Lord of ${card.decanTitle}` : null))],
				['字母', lm ? `${card.hebrew}(${lm.kind}字母)·义「${lm.sense}」·数值 ${lm.value}·天赋「${lm.gift}」·门户 ${lm.gateway}·音 ${lm.note}` : null],
				['历史别名', isMajor ? MAJOR_ALIAS[card.sid] : null],
				['东方对应人物', easternFigureOf(card)],
				['大牌读小牌', dmNames ? `${dmNames}${dm.kind === 'decan' ? '(旬星二连)' : (dm.kind === 'span' ? '(跨段二连)' : '(象限三连)')}` : null],
				['行星尊贵', dig ? dig.label : null],
				['对应的日子', decanTimingOf(card)],
				['星座区间', isMajor && card.astro && SIGN_CN[card.astro] ? `${SIGN_CN[card.astro]}座 ${signDateRange(card.astro) || ''}` : null],
				['行星', isMajor && card.astro && PLANET_CN[card.astro] ? PLANET_CN[card.astro] : null],
				['宫廷', court],
			]} />
			<Section title="我自己的理解"><PersonalNote sid={card.sid} /></Section>
		</div>
	);
}
