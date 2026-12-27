// 塔罗页 · 中栏:开场、洗牌、挑牌、牌阵(标题条 + 牌桌 + 牌义出处)、开钥分堆
// 从 TarotMain.js 按职责拆出的 TarotMain 方法:this 仍是 TarotMain 实例,门面里 mixinMethods(TarotMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import React from 'react';
import { getDeck, getDeckCards } from '../engine/deckRegistry';
import { correspondenceView, shortMeaning } from '../engine/cardSchema';
import { SPREADS } from '../engine/spreads';
import { drawnCountOf } from '../engine/manualDraw';
import { MAJORS_CORR, pathJoin } from '../decks/correspondences';
import { PUBLIC_DOMAIN_ATTRIBUTION } from '../decks/meanings78';
import { userNameClass } from '../../../utils/uiEnglish';
import CardStage, { TarotCard, ratioOf } from '../stage/CardStage';
import TarotHall from '../stage/TarotHall';
import { FanPick, ShuffleStack } from '../stage/DeckArt';
import { dignityText } from '../stage/readingText';

export const spreadViewMethods = {
	renderCenter(){
		const s = this.state;
		const reading = s.reading;
		if(s.phase === 'fan' && s.fan){ return this.renderFan(); }
		if(s.reporting || (!reading && s.seedMode === 'physical')){ return this.renderPhysicalEntry(); }
		if(!reading){ return this.renderHall(); }
		if(s.phase === 'shuffle'){ return <div className="trt-stage">{this.renderHead(reading, true)}<div className="trt-table is-shuffling"><ShuffleStack /></div></div>; }
		if(!reading.draws || !reading.draws.length){
			return (
				<div className="trt-stage">
					{this.renderHead(reading)}
					<div className="trt-table"><p className="trt-hint">{(reading.firstReversal && reading.firstReversal.error) || '这次没有抽到牌，再洗一次。'}</p></div>
				</div>
			);
		}
		return (
			<div className="trt-stage">
				{this.renderHead(reading)}
				{reading.spreadType === 'opening_of_key' ? this.renderOokTable(reading) : this.renderTable(reading)}
				{/* 这一行说的是七十八张体系的牌义;雷诺曼、扑克一类各有自己的牌义,不写它 */}
				{this.caps().readingMethod === 'tarot' ? <p className="trt-attr">{PUBLIC_DOMAIN_ATTRIBUTION}</p> : null}
			</div>
		);
	},

	// ── 开场 ──
	renderHall(){
		const s = this.state;
		const allowed = this.allowedSpreads();
		const ook = s.spreadType === 'opening_of_key';
		const sigMode = s.sig.mode === 'none' ? 'manual' : s.sig.mode;
		const links = [
			['physical', '我自己抽好了，逐张报'],
			['hand', '摊开来自己挑'],
			['birth', '按出生信息抽'],
			['random', '还是随机洗牌'],
		].filter(([k]) => (k === 'random' ? s.seedMode !== 'random' : k !== s.seedMode) && !(ook && (k === 'physical' || k === 'hand')))
			.map(([k, label]) => ({ key: k, label, onClick: () => this.pickWay(k) }));
		return (
			<TarotHall
				question={s.question} onQuestion={(q) => this.setState({ question: q })}
				spreads={SPREADS} allowed={allowed} spreadType={s.spreadType}
				onSpread={this.changeSpread} onMore={() => this.setState({ spreadPickerOpen: true })}
				actLabel={this.actLabel()} onAct={this.drawCards}
				blocked={ook && s.sig.mode === 'none'}
				sigValue={s.sig.mode === 'manual' ? s.sig.manualId : null}
				sigOptions={ook && (s.sig.mode === 'none' || s.sig.mode === 'manual') ? this.courtOptions() : null}
				onSig={(id) => this.changeSetting({ sig: { ...s.sig, mode: sigMode, manualId: id } })}
				links={links}
			/>
		);
	},

	renderFan(){
		const { fan, spreadType } = this.state;
		const sp = SPREADS[spreadType];
		const need = drawnCountOf(spreadType);
		const next = sp.positions[fan.picked.length];
		return <FanPick count={fan.cards.length} picked={fan.picked} need={need} label={next ? next.label : ''} onPick={(i) => this.pickFromFan(i)} onAgain={() => this.openFan()} onCancel={() => this.closeFan()} />;
	},

	// ── 标题条:所问(没写就是牌阵名)、牌组与牌阵、代表自己的牌;右边三个动作 ──
	renderHead(reading, busy){
		const q = this.state.question;
		const spread = SPREADS[reading.spreadType];
		const sig = reading.significator && reading.significator.card;
		return (
			<header className="trt-head">
				<div className="trt-head-text">
					<h2 className={q ? (userNameClass(q) || undefined) : undefined}>{q || spread.label}</h2>
					<p>
						{q ? <span>{spread.label}</span> : null}
						<span>{reading.deckTitle}</span>
						{sig ? <span><span>代表你的牌</span> {this.cardLink(sig)}</span> : null}
					</p>
				</div>
				<div className="trt-head-acts">
					{!busy && !this.allFaceUp() ? <button type="button" className="xq-hall-link is-main" onClick={this.revealAll}>全部翻开</button> : null}
					<button type="button" className="xq-hall-link" onClick={this.state.seedMode === 'physical' ? () => this.setState({ reporting: true }) : this.drawCards} disabled={busy}>{this.state.seedMode === 'physical' ? '改这几张' : '重新洗牌'}</button>
					<button type="button" className="xq-hall-link" onClick={this.askAgain}>问别的事</button>
				</div>
			</header>
		);
	},

	/** 牌下面的字:牌名、正逆、几个关键词、左右两张的影响 */
	cardText(d){
		const caps = this.caps();
		const dig = dignityText(d.dignity);
		return {
			name: this.cardLabel(d.card),
			en: this.cardEn(d.card),
			orient: caps.reversals !== false ? this.orientLabel(d) : '',
			// 括号里那段「危险」留给右栏,牌旁只放得下要紧的几个词
			words: shortMeaning(this.meaningOf(d.card, d.isReversed).replace(/\(危险[^)]*\)/g, ''), 3),
			mark: dig && !dig.plain ? dig.word : null,
		};
	},

	renderTable(reading){
		const s = this.state;
		const spread = SPREADS[reading.spreadType];
		// 生命树的连线与占象同一对应视角:进阶对应关着时按牌组缺省(看不见的变体不改连线)
		let paths = null;
		if(reading.spreadType === 'tree_of_life'){
			const deck = getDeck(reading.deckId);
			const variant = correspondenceView(deck, reading.settings, (deck && deck.caps) || {}).variant;
			paths = MAJORS_CORR.map((m) => pathJoin(m.id, variant)).filter(Boolean);
		}
		const key = spread.fixedCenter ? getDeckCards(s.deckId).find((c) => c.sid === spread.fixedCenter) : null;
		return (
			<CardStage
				reading={reading} spread={spread} deckId={reading.deckId} artStyle={s.artStyle} dealt={s.dealt}
				isOpen={(k) => this.isFaceUp(k)} textOf={(d) => this.cardText(d)} onPress={this.pressCard}
				currentId={s.detailCard ? s.detailCard.id : null}
				extraLinks={paths} fixedCard={key} fixedName={key ? this.cardLabel(key) : ''} fixedEn={key ? this.cardEn(key) : ''}
			/>
		);
	},

	// ── 开钥:五步各一行,指示牌落在哪一堆、从它数过去的牌 ──
	renderOokTable(reading){
		const s = this.state;
		const ook = reading.ook;
		if(!ook || ook.error){
			return <div className="trt-table"><div className="trt-hint"><p>开钥要先选一张代表自己的牌，五步都从它数起。</p><button type="button" className="xq-hall-link" onClick={() => this.setState({ settingsOpen: true, settingsTab: 'draw' })}>去选</button></div></div>;
		}
		const h = 104;
		const w = h * ratioOf(reading.deckId, s.artStyle);
		return (
			<div className="trt-ook">
				{ook.operations.map((op) => (
					<section key={op.op}>
						<header><i>{op.op}</i><h3>{op.name}</h3><p><span>落在</span> <b>{op.pileLabel}</b><span>{`这一堆 ${op.pileSize} 张`}</span></p></header>
						<div className="trt-ook-chain">
							{(op.chain || []).length ? op.chain.map((it, i) => (
								<div key={i} className={`trt-ook-card${i === 0 ? ' is-sig' : ''}`} style={{ width: Math.max(w, 72) }}>
									<span style={{ width: w, height: h }}>
										<TarotCard card={it.card} deckId={reading.deckId} artStyle={s.artStyle} open reversed={it.isReversed} label={this.cardLabel(it.card)} onPress={() => this.openDetail(it.card)} current={!!s.detailCard && s.detailCard.id === it.card.id} />
									</span>
									<b>{this.cardLabel(it.card)}</b>
									{this.enLine(it.card)}
								</div>
							)) : <p className="trt-quiet">代表你的牌没有落在这一堆。</p>}
						</div>
					</section>
				))}
				{ook.op5 ? (
					<section className="is-sum">
						<header><i>5</i><h3>{ook.op5.name}</h3></header>
						<ul>{ook.operations.map((op) => <li key={op.op}><span>{op.name}</span><b>{op.pileLabel}</b><em>{`数到 ${op.chain.length} 张，配成 ${op.pairs.length} 对`}</em></li>)}</ul>
					</section>
				) : null}
			</div>
		);
	},
};
