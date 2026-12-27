// 塔罗页 · 右栏:总览、牌位表、牌义表、综合、对读、组合读法(雷诺曼)、定局、开钥、生命牌、日课;点一张牌整栏换成这张牌的详情
// 从 TarotMain.js 按职责拆出的 TarotMain 方法:this 仍是 TarotMain 实例,门面里 mixinMethods(TarotMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import React from 'react';
import { message } from 'antd';
import { XQButton as Button, XQTabs as Tabs } from '../../xq-ui';
import { buildReading } from '../engine/reading';
import { newTarotRandomSeed } from '../engine/shuffle';
import { getDeckCards } from '../engine/deckRegistry';
import { cardMeaning, correspondenceCell, correspondenceView } from '../engine/cardSchema';
import { orientationLabel } from '../engine/spreads';
import { yesNo, quintessence, theosophicalGroups, countingChain, birthCards, yearCard, majorByNumber, pairings, clarifier } from '../engine/verdict';
import { decanTimingOf } from '../engine/timingMethods';
import { comboHints, COMBO_GUARD_NOTES } from '../decks/comboThemes';
import { courtSignDetect, COURT_READING_RULES, COURT_CHARACTER_NOTE } from '../decks/courtSystems';
import { appendDailyLog, dailyStats, drawDailySeed, loadDailyLog, loadDailySeed, saveDailyLog } from '../engine/dailyCourse';
import { SUIT_CN, SUITS } from '../decks/correspondences';
import { DUMMETT_ORDERS } from '../decks/visconti';
import CardDetail, { ScaleDots } from '../CardDetail';
import CardFace from '../stage/CardFace';
import { ratioOf } from '../stage/CardStage';
import { YESNO_HOW, dignityText, elementSentences, numberRows, pairRows, slotText, timingRows, wholeCounts, wholeSentences, yesNoText } from '../stage/readingText';
import { RIGHT_TABS, SUIT_COLOR, suitColorOf } from './layout';
import { userNameClass } from '../../../utils/uiEnglish';
import { labelCellStyle } from '../../../utils/labelCell';
const { TabPane } = Tabs;

const today = ()=>{ const t = new Date(); const p = (n)=>String(n).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };

export const rightPanelMethods = {
	meaningOf(card, reversed){ return cardMeaning(card, reversed, this.state.meaningSystem, this.state.reversalMode); },

	/** 一张小牌,点开看详情 */
	miniCard(card, { reversed = false, h = 84 } = {}){
		const s = this.state;
		return (
			<button type="button" className={`trt-mini${reversed ? ' is-reversed' : ''}`} style={{ width: h * ratioOf(s.deckId, s.artStyle), height: h, '--trt-suit': suitColorOf(card) }} aria-label={this.cardLabel(card)} title={this.cardLabel(card)} onClick={() => this.openDetail(card)}>
				<CardFace card={card} deckId={s.deckId} artStyle={s.artStyle} />
			</button>
		);
	},
	/** 文字里的牌名,点开看详情 */
	cardLink(card, key){ return <button type="button" key={key} className="trt-link" onClick={() => this.openDetail(card)}>{this.cardLabel(card)}</button>; },

	enLine(card){ const en = this.cardEn(card); return en ? <span className="trt-en">{en}</span> : null; },

	/** 这张牌在眼前这局里的那一位(主牌先,盖牌后) */
	drawOf(card){
		const draws = (this.state.reading && this.state.reading.draws) || [];
		const own = draws.find((d) => d.card && d.card.id === card.id);
		if(own){ return own; }
		const over = draws.find((d) => d.overlay && d.overlay.card && d.overlay.card.id === card.id);
		return over ? { position: over.position, isReversed: over.overlay.isReversed, card } : null;
	},

	renderRightPanel(){
		const s = this.state;
		const reading = s.reading;
		const caps = this.caps();
		const isTarot = caps.readingMethod === 'tarot';
		if(s.detailCard){
			const draw = this.drawOf(s.detailCard);
			return (
				<div className="trt-right-scroll is-detail">
					<CardDetail
						key={s.detailCard.sid} card={s.detailCard} deck={this.currentDeck()} deckId={s.deckId} artStyle={s.artStyle}
						view={correspondenceView(this.currentDeck(), s, caps)} draw={draw}
						orient={draw && caps.reversals !== false ? this.orientLabel(draw) : ''}
						onBack={() => this.openDetail(null)}
					/>
				</div>
			);
		}
		const tarotOnly = isTarot; const len = caps.readingMethod === 'lenormand';
		const ook = !!(reading && reading.spreadType === 'opening_of_key');
		const tabs = [
			['overview', '总览', true, () => this.renderOverview(reading, caps, isTarot)],
			['positions', '牌位', true, () => this.renderPositions(reading, caps)],
			['meanings', '牌义', true, () => this.renderMeanings(reading, caps, isTarot)],
			['synthesis', '综合', true, () => opened(() => this.renderSynthesis(reading))],
			['pairs', '对读', tarotOnly, () => opened(() => this.renderPairs(reading))],
			['lenormand', '组合读法', len, () => opened(() => this.renderLenormand(reading))],
			['verdict', '定局', !len, () => opened(() => this.renderVerdict(reading))],
			['ook', '开钥', ook, () => this.renderOok(reading)],
			['birthcards', '生命牌', tarotOnly, () => this.renderBirthCards()],
			['daily', '日课', tarotOnly, () => this.renderDaily()],
		].filter((t) => t[2] && RIGHT_TABS.indexOf(t[0]) >= 0);
		const activeKey = tabs.some((t) => t[0] === s.rightPanelTab) ? s.rightPanelTab : 'overview';
		const has = !!(reading && reading.draws && reading.draws.length);
		// 牌还扣着时,综合 / 对读 / 定局说的都是没翻开的牌,先请人翻开
		const opened = (body) => {
			if(!has){ return <p className="trt-hint">尚未抽牌</p>; }
			if(this.allFaceUp()){ return body(); }
			return <div className="trt-hint"><p>牌还没翻完</p><Button onClick={this.revealAll}>全部翻开</Button></div>;
		};
		return (
			<Tabs activeKey={activeKey} onChange={this.setRightPanelTab} tabPosition="top" className="horosa-content-tabs trt-tabs">
				{tabs.map(([key, label, , body]) => (
					<TabPane tab={label} key={key}><div className="trt-right-scroll">{activeKey === key ? body() : null}</div></TabPane>
				))}
			</Tabs>
		);
	},

	// ── 总览:所问、每一位的牌、切牌与牌底、合起来的几句 ──
	renderOverview(reading, caps, isTarot){
		const s = this.state;
		const draws = (reading && reading.draws) || [];
		const fr = reading && reading.firstReversal;
		if(!draws.length){ return <p className="trt-hint">{fr && fr.error ? fr.error : '尚未抽牌'}</p>; }
		const deck = this.currentDeck();
		const many = draws.length > 13;
		const all = this.allFaceUp();
		// 全局牌阵的位置就是三十六宫,写宫名;别的牌阵写牌位自己的名字与它问的是什么
		const houses = reading.lenormand && reading.lenormand.gt ? reading.lenormand.gt.houses : null;
		const headOf = (p, k) => {
			const h = houses && houses[k];
			if(!h){ return { title: p.label, ask: p.meaning }; }
			return /^位置/.test(h.house) ? { title: `第 ${h.pos} 张`, ask: '' } : { title: `第 ${h.pos} 宫：${h.house}`, ask: '' };
		};
		return (
			<div className={`trt-read${many ? ' is-many' : ''}`}>
				{s.question ? <section className="trt-sec"><h3>所问</h3><p className={`trt-say ${userNameClass(s.question) || ''}`}>{s.question}</p></section> : null}
				{fr && !fr.error ? (
					<section className="trt-sec">
						<h3>单张逆位占卜</h3>
						<p className="trt-say">{`翻至第 ${fr.count} 张现逆位`} <b>{fr.level}</b></p>
						<p>{fr.note}</p>
						{(fr.questions || []).length ? <ul className="trt-asks">{fr.questions.map((q) => <li key={q}>{q}</li>)}</ul> : null}
					</section>
				) : null}
				{draws.map((d, k) => {
					const p = d.position;
					if(!d.card){ return null; }
					const head = headOf(p, k);
					if(!this.isFaceUp(k)){
						return (
							<section className="trt-item is-down" key={p.i}>
								<h3>{head.title}</h3>
								{head.ask ? <p className="trt-item-ask">{head.ask}</p> : null}
								<button type="button" className="xq-hall-link" onClick={() => this.pressCard(k)}>翻开这张</button>
							</section>
						);
					}
					const dig = dignityText(d.dignity);
					const slot = slotText(d, s.suitElementSwap);
					const over = d.overlay && d.overlay.card ? d.overlay : null;
					return (
						<section className="trt-item" key={p.i}>
							<h3>{head.title}</h3>
							{head.ask ? <p className="trt-item-ask">{head.ask}</p> : null}
							<div className="trt-item-body">
								{this.miniCard(d.card, { reversed: d.isReversed, h: many ? 62 : 92 })}
								<div>
									<p className="trt-item-name">
										{this.cardLink(d.card)}
										{caps.reversals !== false ? <i className={d.isReversed ? 'is-reversed' : ''}>{this.orientLabel(d)}</i> : null}
										{caps.colorScale ? <ScaleDots card={d.card} /> : null}
									</p>
									{this.enLine(d.card)}
									<p className="trt-item-mean">{this.meaningOf(d.card, d.isReversed)}</p>
									{slot ? <p className="trt-item-note">{slot}{d.isReversed ? <span>逆位，另有一层要疏通。</span> : null}</p> : null}
									{dig ? <p className="trt-item-note trt-dig" title={d.dignity.notes}><b>{dig.word}</b>{dig.notes.map((t) => <span key={t}>{t}</span>)}</p> : null}
									{isTarot ? <p className="trt-corr">{correspondenceCell(d.card, deck, s, caps)}</p> : null}
									{over ? (
										<div className="trt-over">
											<p className="trt-item-name"><span>上面盖的一张</span> {this.cardLink(over.card)} <i className={over.isReversed ? 'is-reversed' : ''}>{orientationLabel(over.isReversed)}</i></p>
											{this.enLine(over.card)}
											<p className="trt-item-mean">{this.meaningOf(over.card, over.isReversed)}</p>
										</div>
									) : null}
								</div>
							</div>
						</section>
					);
				})}
				{all && draws.some((d) => d.overlay) ? <p className="trt-quiet">大牌讲为什么会这样，盖在上面的小牌讲具体是什么事。</p> : null}
				{all && reading.cutCard && reading.cutCard.card ? this.renderExtraCard('切牌', '问这件事时的底层心态', reading.cutCard) : null}
				{all && reading.bottomCard && reading.bottomCard.card ? this.renderExtraCard('牌底牌', '为整局定调', reading.bottomCard) : null}
				{all ? this.renderWhole(reading) : <div className="trt-hint"><Button onClick={this.revealAll}>全部翻开</Button></div>}
			</div>
		);
	},

	/** 牌名格:花色色的牌名,下面一行英文名 */
	nameCell(card){
		return <><button type="button" className="trt-link trt-suit-name" style={{ color: suitColorOf(card) }} onClick={() => this.openDetail(card)}>{this.cardLabel(card)}{card.symbol ? <i>{card.symbol}</i> : null}</button>{this.enLine(card)}</>;
	},

	// ── 牌位总表 ──
	renderPositions(reading, caps){
		const draws = (reading && reading.draws) || [];
		if(!draws.length){ return <p className="trt-hint">尚未抽牌</p>; }
		const turn = caps.reversals !== false;
		return (
			<table className="trt-sheet">
				<thead><tr><th style={labelCellStyle('位置')}>位置</th><th style={labelCellStyle('牌')}>牌</th>{turn ? <th style={labelCellStyle('正逆')}>正逆</th> : null}<th style={labelCellStyle('含义')}>含义</th></tr></thead>
				<tbody>{draws.map((d, k) => {
					const up = d.card && this.isFaceUp(k);
					const slot = up ? slotText(d, this.state.suitElementSwap) : '';
					return (
						<tr key={d.position.i}>
							<td><b>{d.position.i}</b> <span>{d.position.label}</span></td>
							<td>{up ? this.nameCell(d.card) : <button type="button" className="xq-hall-link" onClick={() => this.pressCard(k)}>翻开</button>}</td>
							{turn ? <td className={`trt-sheet-turn${up && d.isReversed ? ' is-reversed' : ''}`}>{up ? this.orientLabel(d) : ''}</td> : null}
							<td><span>{d.position.meaning}</span>{slot ? <em>{slot}</em> : null}</td>
						</tr>
					);
				})}</tbody>
			</table>
		);
	},

	// ── 牌义总表 ──
	renderMeanings(reading, caps, isTarot){
		const s = this.state;
		const draws = (reading && reading.draws) || [];
		if(!draws.length){ return <p className="trt-hint">尚未抽牌</p>; }
		const deck = this.currentDeck();
		const turn = caps.reversals !== false;
		const shown = draws.map((d, k) => ({ d, k })).filter((x) => x.d.card && this.isFaceUp(x.k));
		if(!shown.length){ return <div className="trt-hint"><p>牌还没翻开</p><Button onClick={this.revealAll}>全部翻开</Button></div>; }
		return (
			<table className="trt-sheet">
				<thead><tr><th style={labelCellStyle('牌')}>牌</th>{turn ? <th style={labelCellStyle('正逆')}>正逆</th> : null}{isTarot ? <th style={labelCellStyle('对应')}>对应</th> : null}{caps.dignities ? <th style={labelCellStyle('尊位')}>尊位</th> : null}<th style={labelCellStyle('关键义')}>关键义</th></tr></thead>
				<tbody>{shown.map(({ d }) => {
					const dig = dignityText(d.dignity);
					const over = d.overlay && d.overlay.card ? d.overlay : null;
					return (
						<tr key={d.position.i}>
							<td>{this.nameCell(d.card)}</td>
							{turn ? <td className={`trt-sheet-turn${d.isReversed ? ' is-reversed' : ''}`}>{this.orientLabel(d)}</td> : null}
							{isTarot ? <td className="trt-sheet-corr">{correspondenceCell(d.card, deck, s, caps)}</td> : null}
							{caps.dignities ? <td>{d.dignity ? <span title={dig.notes.join('；')}>{d.dignity.strength}</span> : '—'}</td> : null}
							<td>
								<span>{this.meaningOf(d.card, d.isReversed)}</span>
								{over ? <em><span>盖：</span>{this.cardLink(over.card)}<span>{`（${orientationLabel(over.isReversed)}）`}</span><span>{this.meaningOf(over.card, over.isReversed)}</span></em> : null}
							</td>
						</tr>
					);
				})}</tbody>
			</table>
		);
	},

	renderExtraCard(title, ask, it){
		return (
			<section className="trt-item">
				<h3>{title}</h3>
				<p className="trt-item-ask">{ask}</p>
				<div className="trt-item-body">
					{this.miniCard(it.card, { reversed: it.isReversed, h: 92 })}
					<div>
						<p className="trt-item-name">{this.cardLink(it.card)}<i className={it.isReversed ? 'is-reversed' : ''}>{orientationLabel(it.isReversed)}</i></p>
						{this.enLine(it.card)}
						<p className="trt-item-mean">{this.meaningOf(it.card, it.isReversed)}</p>
					</div>
				</div>
			</section>
		);
	},

	/** 总览末尾:合起来的几句 */
	renderWhole(reading){
		const lines = wholeSentences(reading.summary);
		const pair = reading.lenormand && reading.lenormand.kind === 'pair' ? reading.draws.map((d) => d.card) : null;
		if(!lines.length && !pair){ return null; }
		return (
			<section className="trt-sec trt-whole">
				<h3>综合</h3>
				{pair && pair.length > 1 ? <p className="trt-say">{this.cardLink(pair[0])} <span>是主题，</span>{pair.slice(1).map((c, i) => <React.Fragment key={c.id}>{i ? <span>、</span> : null}{this.cardLink(c)}</React.Fragment>)} <span>说明它是什么样的。</span></p> : null}
				{lines.length ? <p className="trt-say">{lines.map((t) => <span key={t}>{t}</span>)}</p> : null}
			</section>
		);
	},

	// ── 综合:花色与元素分布、主导与重点、占星与四要素判定 ──
	renderSynthesis(reading){
		const summary = reading.summary;
		const counts = wholeCounts(summary);
		const nums = numberRows(summary);
		const mix = elementSentences(summary);
		const order = this.caps().dummett ? DUMMETT_ORDERS[this.state.dummettOrder || 'C'] : null;
		if(!counts && !nums.length){ return <p className="trt-hint">这副牌没有花色与元素</p>; }
		return (
			<>
				{counts ? (
					<section className="trt-sec">
						<h3>花色分布</h3>
						<div className="trt-bars" aria-label="各种牌有几张">
							{counts.rows.map((r) => (
								<div key={r.key} className={r.count ? '' : 'is-zero'}><span>{r.label}</span><i><b style={{ width: `${Math.round(100 * r.count / counts.max)}%`, background: SUIT_COLOR[r.key] }} /></i><em>{r.count}</em></div>
							))}
						</div>
					</section>
				) : null}
				{nums.length ? (
					<section className="trt-sec">
						<h3>主导与重点</h3>
						<dl className="trt-counts">
							{nums.map((r) => (
								<div key={r.key}>
									<dt>{r.label}</dt>
									<dd>{r.items.map(([k, n]) => <span key={k}><span>{k}</span><b>{n}</b></span>)}{(r.notes || []).map((t) => <em key={t}>{t}</em>)}</dd>
								</div>
							))}
							{mix.length ? <div><dt>四要素互动</dt><dd>{mix.map((t) => <em key={t}>{t}</em>)}</dd></div> : null}
						</dl>
					</section>
				) : null}
				{order ? (
					<section className="trt-sec">
						<h3>大牌次序</h3>
						<p className="trt-say">{order.label}</p>
						<p className="trt-item-ask">{order.note}</p>
					</section>
				) : null}
			</>
		);
	},

	// ── 对读:大牌对流、相邻两张、配偶对 ──
	renderPairs(reading){
		const rel = pairRows(reading.draws, (c) => this.cardLabel(c));
		const names = (p) => <span className="trt-two">{this.cardLink(p.a)}<i>／</i>{this.cardLink(p.b)}</span>;
		if(!rel.majors.length && !rel.adjacent.length && !rel.couples.length){ return <p className="trt-hint">此阵未构成对读关系(无大牌且相邻牌无度值衔接)。</p>; }
		return (
			<>
				{rel.majors.length ? (
					<section className="trt-sec">
						<h3>大牌对流(十进对 · 和21补牌)</h3>
						{rel.majors.map((x) => (
							<div className="trt-rel" key={x.card.sid}>
								<h4>{this.cardLink(x.card)}</h4>
								{x.lines.map((l) => <p key={l.text}>{l.text}{l.met ? <b className="trt-met">同阵相会</b> : null}</p>)}
							</div>
						))}
					</section>
				) : null}
				{rel.adjacent.length ? (
					<section className="trt-sec">
						<h3>相邻对读(度序 · 视线)</h3>
						{rel.adjacent.map((x) => (
							<div className="trt-rel" key={`${x.a.sid}-${x.b.sid}`}>
								<h4>{names(x)}</h4>
								{x.lines.map((t) => <p key={t}>{t}</p>)}
							</div>
						))}
					</section>
				) : null}
				{rel.couples.length ? (
					<section className="trt-sec">
						<h3>配偶对(同阵相会)</h3>
						{rel.couples.map((x) => (
							<div className="trt-rel" key={`${x.a.sid}-${x.b.sid}`}>
								<h4>{names(x)}</h4>
								{x.lines.map((t) => <p key={t}>{t}</p>)}
							</div>
						))}
					</section>
				) : null}
				<p className="trt-quiet">方位法则：左=承受/来处，右=行动/去向；升序相邻=实现之路。</p>
			</>
		);
	},

	/** 组合征象 / 牌间关系 / 计数链 / 宫廷指认 */
	renderLinks(reading){
		const chain = countingChain(reading.draws, 0, Math.min(reading.draws.length, 8));
		const near = pairings(reading.draws);
		const names = (p) => <span className="trt-two">{this.cardLink(p.a)}<i>／</i>{this.cardLink(p.b)}</span>;
		if(reading.draws.length < 2){ return null; }
		return (
			<section className="trt-sec">
				<h3>牌间关系</h3>
				<dl className="trt-dl is-pairs">
					{near.adjacent.length ? <div><dt>相邻</dt><dd>{near.adjacent.map((p, i) => <React.Fragment key={i}>{names(p)}</React.Fragment>)}</dd></div> : null}
					{near.mirror.length ? <div><dt>镜像</dt><dd>{near.mirror.map((p, i) => <React.Fragment key={i}>{names(p)}</React.Fragment>)}</dd></div> : null}
					{near.bridge ? <div><dt>桥接（首尾）</dt><dd>{names(near.bridge)}</dd></div> : null}
					{chain.length ? <div><dt>计数链</dt><dd className="trt-chain">{chain.map((c, i) => <React.Fragment key={i}>{i ? <i>→</i> : null}{this.cardLink(c)}</React.Fragment>)}</dd></div> : null}
				</dl>
			</section>
		);
	},
	renderCombos(reading, byName){
		const hints = comboHints(reading.draws);
		if(!hints.length){ return null; }
		const guards = [...new Set(hints.filter((h) => h.guard).map((h) => COMBO_GUARD_NOTES[h.guard]))];
		return (
			<section className="trt-sec">
				<h3>组合征象</h3>
				{hints.map((h) => (
					<div className="trt-rel" key={h.key}>
						<h4><span>{h.theme}</span></h4>
						<p className="trt-two">{h.matched.map((n) => (byName[n] ? this.cardLink(byName[n], n) : <span key={n}>{n}</span>))}</p>
						<p>{h.hint}</p>
					</div>
				))}
				{guards.map((t) => <p className="trt-quiet" key={t}>{t}</p>)}
			</section>
		);
	},
	renderCourts(reading, byName){
		const courts = courtSignDetect(reading.draws);
		if(!courts.length){ return null; }
		return (
			<section className="trt-sec">
				<h3>宫廷指认</h3>
				{courts.map((c) => (
					<div className="trt-rel" key={c.sid}>
						<h4>{byName[c.name] ? this.cardLink(byName[c.name]) : <span>{c.name}</span>}</h4>
						<p className="trt-traits">{[c.age, c.appearance, c.vehicle].filter(Boolean).map((t) => <span key={t}>{t}</span>)}</p>
						{c.hits.length ? <p>{`伴牌检测：更似${c.hits.map((h) => `${h.signCn}座`).join('、')}之人`}</p> : (c.baseSignCn ? <p>{`单座制约：${c.baseSignCn}座`}</p> : null)}
					</div>
				))}
				{COURT_READING_RULES.map((r) => <p className="trt-quiet" key={r}>{r}</p>)}
				<p className="trt-quiet">{COURT_CHARACTER_NOTE}</p>
			</section>
		);
	},

	// ── 定局:是或否、组合征象、精华牌、牌间关系、计时、计数链、宫廷指认、澄清牌 ──
	renderVerdict(reading){
		const s = this.state;
		const cards = getDeckCards(s.deckId);
		const v = yesNo(reading.draws, s.verdictMode);
		const said = yesNoText(v, reading.draws, (c) => this.cardLabel(c));
		const quint = quintessence(reading.draws, cards, undefined, s.quintMode);
		const groups = s.quintMode === 'fool22' ? theosophicalGroups(reading.draws, cards) : null;
		const when = timingRows(reading, cards, s.timingMethod || 'suit_unit', s.timingUnit);
		const cl = s.clarifierShown ? clarifier(reading.draws, cards, reading.restIds) : null;
		const noRest = !(reading.restIds && reading.restIds.length);
		const isTarot = this.caps().readingMethod === 'tarot';
		const byName = {};
		reading.draws.forEach((d) => { if(d.card){ byName[d.card.name_cn] = d.card; } });
		return (
			<>
				<section className="trt-sec">
					<h3>Yes / No</h3>
					<div className="trt-field"><span>定局法</span>{this.verdictSelect()}</div>
					<p className="trt-answer">{said.word}</p>
					{said.note ? <p className="trt-say">{said.note}</p> : null}
					<p className="trt-quiet"><span>{YESNO_HOW[s.verdictMode] || ''}</span> <span>{`得分 ${v.score}`}</span></p>
				</section>
				{this.renderCombos(reading, byName)}
				<section className="trt-sec">
					<h3>计时</h3>
					<div className="trt-field"><span>计时法</span>{this.timingSelect()}</div>
					{s.timingMethod === 'major_number' ? <div className="trt-field"><span>单位</span>{this.timingUnitSwitch()}</div> : null}
					{when.error ? <p className="trt-say">{when.error}</p> : (
						<dl className="trt-dl is-when">
							{when.rows.map((r, i) => <div key={i}><dt>{r.label}</dt><dd>{r.card ? this.cardLink(r.card) : null}<b>{r.text}</b>{r.more ? <em>{r.more}</em> : null}</dd></div>)}
						</dl>
					)}
					{when.note ? <p className="trt-say">{when.note}</p> : null}
					<p className="trt-quiet">占验有效期以一年内为度；逾期之问不以时相许。</p>
				</section>
				{isTarot ? (
					<section className="trt-sec">
						<h3>精华牌</h3>
						<div className="trt-field"><span>口径</span>{this.quintSwitch()}</div>
						{quint ? (
							<div className="trt-item-body">
								{this.miniCard(quint, { h: 92 })}
								<div><p className="trt-item-name">{this.cardLink(quint)}</p>{this.enLine(quint)}<p className="trt-item-mean">{this.meaningOf(quint, false)}</p></div>
							</div>
						) : <p className="trt-say">这副牌算不出来。</p>}
						{groups ? (
							<dl className="trt-dl">
								{[['底层（三张和）', groups.total], ['外显（两头和）', groups.outer], ['左 / 承受', groups.left], ['右 / 主动', groups.right]].map(([k, c]) => <div key={k}><dt>{k}</dt><dd>{c ? this.cardLink(c) : '—'}</dd></div>)}
							</dl>
						) : null}
						{s.quintMode === 'fool22' && !groups ? <p className="trt-quiet">分组加法仅三张牌阵显示(总和/外显/左承受/右主动)。</p> : null}
					</section>
				) : null}
				{this.renderLinks(reading)}
				{this.renderCourts(reading, byName)}
				<section className="trt-sec">
					<h3>澄清牌</h3>
					{noRest ? <p className="trt-say">自己挑、自己报的一局没有余牌。</p> : (
						<>
							<Button onClick={() => this.setState({ clarifierShown: !s.clarifierShown }, () => this.applyRecompute())}>{s.clarifierShown ? '收起澄清牌' : '抽一张澄清牌'}</Button>
							{cl ? (
								<div className="trt-item-body">
									{this.miniCard(cl, { h: 92 })}
									<div><p className="trt-item-name">{this.cardLink(cl)}</p>{this.enLine(cl)}<p className="trt-item-mean">{this.meaningOf(cl, false)}</p></div>
								</div>
							) : null}
						</>
					)}
				</section>
			</>
		);
	},

	// ── 雷诺曼一类:牌与牌连着读 ──
	renderLenormand(reading){
		const len = reading.lenormand;
		const links = (cards) => { const list = (cards || []).filter(Boolean); return list.length ? <span className="trt-two is-wrap">{list.map((c) => this.cardLink(c, c.id))}</span> : '—'; };
		if(!len){ return <p className="trt-hint">单张牌没有搭配</p>; }
		if(len.kind === 'pair'){
			const cs = reading.draws.map((d) => d.card);
			return (
				<section className="trt-sec">
					<h3>连成一句话</h3>
					<dl className="trt-dl"><div><dt>主题</dt><dd>{links(cs.slice(0, 1))}</dd></div><div><dt>说明它的</dt><dd>{links(cs.slice(1))}</dd></div></dl>
					{cs.slice(1).map((c) => <div className="trt-rel" key={c.id}><h4><span className="trt-two">{this.cardLink(cs[0])}<i>＋</i>{this.cardLink(c)}</span></h4><p><span>{this.meaningOf(cs[0], false)}</span><i className="trt-plus">＋</i><span>{this.meaningOf(c, false)}</span></p></div>)}
				</section>
			);
		}
		if(len.kind === 'box9'){
			return (
				<section className="trt-sec">
					<h3>九宫盒</h3>
					<dl className="trt-dl"><div><dt>正中，重点</dt><dd>{links([len.box9.center])}</dd></div><div><dt>围着它的</dt><dd>{links(len.box9.around)}</dd></div></dl>
					{len.box9.center ? <p className="trt-item-mean">{this.meaningOf(len.box9.center, false)}</p> : null}
				</section>
			);
		}
		const gt = len.gt;
		const byName = {};
		reading.draws.forEach((d) => { if(d.card){ byName[d.card.name_cn] = d.card; } });
		const line = (arr) => { const list = (arr || []).filter(Boolean); return list.length ? <span className="trt-two is-wrap">{list.map((n, i) => (byName[n] ? this.cardLink(byName[n], `${n}${i}`) : <span key={`${n}${i}`}>{n}</span>))}</span> : '—'; };
		const place = (p) => (p ? `第 ${p.row + 1} 行第 ${p.col + 1} 张` : '不在牌阵里');
		return (
			<>
				<section className="trt-sec">
					<h3>你在哪里</h3>
					<dl className="trt-dl">
						<div><dt>男方的牌</dt><dd>{gt.manName && byName[gt.manName] ? this.cardLink(byName[gt.manName]) : null}<b>{place(gt.man)}</b></dd></div>
						<div><dt>女方的牌</dt><dd>{gt.womanName && byName[gt.womanName] ? this.cardLink(byName[gt.womanName]) : null}<b>{place(gt.woman)}</b></dd></div>
					</dl>
				</section>
				{[['man', '从男方的牌往四面看', gt.manLines, gt.manKnight], ['woman', '从女方的牌往四面看', gt.womanLines, gt.womanKnight]].map(([k, title, l, knight]) => (l ? (
					<section className="trt-sec" key={k}>
						<h3>{title}</h3>
						<dl className="trt-dl">
							<div><dt>左边，过去</dt><dd>{line(l.past)}</dd></div>
							<div><dt>右边，未来</dt><dd>{line(l.future)}</dd></div>
							<div><dt>上边，心里清楚的</dt><dd>{line(l.above)}</dd></div>
							<div><dt>下边，没意识到的</dt><dd>{line(l.below)}</dd></div>
							{knight ? <div><dt>隔一格斜着看</dt><dd>{line(knight)}</dd></div> : null}
						</dl>
					</section>
				) : null))}
				<section className="trt-sec">
					<h3>四个角，说结论</h3>
					<p>{line(gt.corners)}</p>
				</section>
				<section className="trt-sec">
					<h3>牌落在哪一宫</h3>
					<ol className="trt-houses">{(gt.houses || []).map((h) => <li key={h.pos}><i>{h.pos}</i>{/^位置/.test(h.house) ? null : <span>{h.house}</span>}{byName[h.card] ? this.cardLink(byName[h.card]) : <span>{h.card}</span>}</li>)}</ol>
				</section>
			</>
		);
	},

	// ── 开钥 ──
	renderOok(reading){
		const ook = reading && reading.ook;
		if(!ook || ook.error){ return <p className="trt-hint">开钥要先选一张指示牌，在「更多设置」的「抽牌」里选。</p>; }
		return (
			<>
				{ook.operations.map((op) => (
					<section key={op.op} className="trt-sec">
						<h3><i className="trt-no">{op.op}</i><span>{op.name}</span></h3>
						<p className="trt-item-ask"><span>落在</span> <b>{op.pileLabel}</b> <span>{`这一堆 ${op.pileSize} 张`}</span></p>
						<dl className="trt-dl is-pairs">
							<div><dt>数过去的牌</dt><dd className="trt-chain">{(op.chain || []).length ? op.chain.map((it, i) => <React.Fragment key={i}>{i ? <i>→</i> : null}{this.cardLink(it.card)}</React.Fragment>) : '—'}</dd></div>
							<div><dt>两头配对</dt><dd>{(op.pairs || []).length ? op.pairs.map((p, i) => <span className="trt-two" key={i}>{this.cardLink(p.a)}{p.b ? <><i>／</i>{this.cardLink(p.b)}</> : <em>正中一张</em>}{p.strength ? <em>{dignityText(p).word}</em> : null}</span>) : '—'}</dd></div>
						</dl>
					</section>
				))}
				{ook.op5 ? (
					<section className="trt-sec">
						<h3><i className="trt-no">5</i><span>{ook.op5.name}</span></h3>
						<ul className="trt-asks">{ook.operations.map((op) => <li key={op.op}><span>{op.name}</span><span>：</span><b>{op.pileLabel}</b></li>)}</ul>
					</section>
				) : null}
			</>
		);
	},

	// ── 日课:一天一张。头一回按「抽今日牌」时真随机抽定,当天再看都是这张 ──
	renderDaily(){
		const s = this.state;
		const day = today();
		const seed = loadDailySeed(day, s.deckId);
		const log = loadDailyLog();
		const stats = dailyStats(log);
		const r = seed ? buildReading(s.deckId, 'single', seed, { reversals: s.useReversals }) : null;
		const d = r && r.draws && r.draws[0];
		const done = log.some((x) => x.d === day && x.deck === s.deckId);
		const draw = () => {
			if(drawDailySeed(day, s.deckId, newTarotRandomSeed('single'))){ this.forceUpdate(); }
			else{ message.warning('没存进去，本机存储满了或不可用'); }
		};
		const save = () => {
			if(saveDailyLog(appendDailyLog(log, { d: day, deck: s.deckId, sid: d.card.sid, rev: !!d.isReversed }))){ message.success('已记入日课'); this.forceUpdate(); }
			else{ message.warning('没存进去，本机存储满了或不可用'); }
		};
		const mean = (system) => cardMeaning(d.card, d.isReversed, system, s.reversalMode);
		return (
			<>
				<section className="trt-sec">
					<h3><span>今日牌</span> <time>{day}</time></h3>
					{d && d.card ? (
						<>
							<div className="trt-item-body">
								{this.miniCard(d.card, { reversed: d.isReversed, h: 124 })}
								<div>
									<p className="trt-item-name">{this.cardLink(d.card)}{this.caps().reversals !== false ? <i className={d.isReversed ? 'is-reversed' : ''}>{this.orientLabel(d)}</i> : null}</p>
									{this.enLine(d.card)}
								</div>
							</div>
							<dl className="trt-dl">
								<div><dt>具体一日</dt><dd>{mean('manual')}</dd></div>
								<div><dt>原型一课</dt><dd>{mean('waite')}</dd></div>
								<div><dt>向上一层</dt><dd>{mean('degrees')}</dd></div>
								{decanTimingOf(d.card) ? <div><dt>对应</dt><dd>{decanTimingOf(d.card)}</dd></div> : null}
							</dl>
							<div className="trt-pair is-tight"><Button onClick={save} disabled={done}>{done ? '今日已记入' : '记入日课'}</Button></div>
						</>
					) : <div className="trt-pair is-tight"><Button onClick={draw}>抽今日牌</Button></div>}
				</section>
				<section className="trt-sec">
					<h3>日志与统计</h3>
					{stats.total ? (
						<>
							<p className="trt-say"><span>{`累计 ${stats.total} 天，逆位 ${stats.reversed} 次`}</span></p>
							<div className="trt-bars" aria-label="各种牌有几张">
								{SUITS.map((k) => [k, SUIT_CN[k]]).concat([['major', '大牌']]).map(([k, label]) => (
									<div key={k} className={stats.suitCount[k] ? '' : 'is-zero'}><span>{label}</span><i><b style={{ width: `${Math.round(100 * stats.suitCount[k] / stats.total)}%`, background: SUIT_COLOR[k] }} /></i><em>{stats.suitCount[k]}</em></div>
								))}
							</div>
							<p>{`大牌占 ${stats.majorPct}%，理论约 ${stats.baselinePct}%`}{stats.majorPct > stats.baselinePct + 10 ? <span>，近期主题偏「大事 / 命题」</span> : null}</p>
							{stats.top.length ? <dl className="trt-dl"><div><dt>高频牌</dt><dd>{stats.top.map((t) => <span className="trt-top" key={t.sid}><span>{t.name}</span><em>{t.count}</em></span>)}</dd></div></dl> : null}
						</>
					) : <p className="trt-quiet">尚无日志</p>}
				</section>
			</>
		);
	},

	// ── 生命牌 ──
	renderBirthCards(){
		const b = this.state.birth;
		const cards = getDeckCards(this.state.deckId);
		const found = [];
		let note = '';
		if(b.year && b.month && b.day){
			const bc = birthCards(Number(b.year), Number(b.month), Number(b.day));
			found.push([`人格牌 #${bc.personality}`, majorByNumber(cards, bc.personality <= 21 ? bc.personality : 0)]);
			found.push([`灵魂牌 #${bc.soul}`, majorByNumber(cards, bc.soul)]);
			if(b.refYear){ const yn = yearCard(Number(b.month), Number(b.day), Number(b.refYear)); found.push([`${b.refYear} 流年牌`, majorByNumber(cards, yn <= 21 ? yn : 0)]); }
			if(bc.personality === 19){ note = '19 型：另含中间牌 命运之轮(10)'; }
		}
		return (
			<section className="trt-sec">
				<h3>生命牌</h3>
				{this.renderBirthInputs()}
				{found.length ? (
					<div className="trt-birthcards">
						{found.filter((x) => x[1]).map(([k, c]) => (
							<div key={k}>{this.miniCard(c, { h: 124 })}<b>{k}</b><span>{this.cardLabel(c)}</span>{this.enLine(c)}</div>
						))}
					</div>
				) : <p className="trt-quiet">输入完整生日后显示</p>}
				{note ? <p className="trt-quiet">{note}</p> : null}
			</section>
		);
	},
};
