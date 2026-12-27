// 塔罗页 · 牌局设置改值、抽牌与复现、事盘回灌、存案、AI 快照刷新
// 从 TarotMain.js 按职责拆出的 TarotMain 方法:this 仍是 TarotMain 实例,门面里 mixinMethods(TarotMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { answerNothing } from '../../../utils/moduleSnapshotRefresh';
import { message } from 'antd';
import { timePatchFromDateTime, geoPatchFromRec, buildQiKeTimeLines } from '../../../utils/divinationTimeDraft';
import { saveModuleAISnapshotLazy, saveModuleAISnapshot, clearModuleAISnapshot } from '../../../utils/moduleAiSnapshot';
import { openKentangCaseDrawer, getKentangSavedCasePayload } from '../../../utils/kentangCaseSave';
import { buildReading } from '../engine/reading';
import { getDeck, getDeckCards, DEFAULT_DECK } from '../engine/deckRegistry';
import { resolveDrawnInput, drawnFits, drawnCountOf } from '../engine/manualDraw';
import { normalizeDrawn } from '../engine/pool';
import { uiCardName, uiCardNamePair } from './cardName';
import { SPREADS, DEFAULT_SPREAD, orientationLabel } from '../engine/spreads';
import { buildReadingText } from '../engine/reportText';
import { settingsFromState, statePatchFromSavedSettings } from '../engine/settingsMap';
import { resolveSeed, deckDefaults, TAROT_PAGE_SETTINGS } from './settings';
import { shuffledDeck } from '../stage/handPick';

const SHUFFLE_MS = 1000;   // 洗牌那一段动画的长度
const calmMotion = ()=>!!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export const caseStateMethods = {
	handleSnapshotRefreshRequest(evt){
		const moduleName = evt && evt.detail ? evt.detail.module : '';
		if(moduleName !== 'tarot'){ return; }
		const reading = this.state ? this.state.reading : null;
		if(!reading){ answerNothing(evt); return; }
		let text = '';
		try{ text = `${buildReadingText(reading, this.state.question, this.snapshotOpts()) || ''}`.trim(); }catch(e){ text = ''; }
		if(text){
			saveModuleAISnapshot('tarot', text);
			if(evt && evt.detail && typeof evt.detail === 'object'){ evt.detail.snapshotText = text; }
		}
	},

	// 快照各处(导出、存档、问 AI)同一份附项:翻开的澄清牌、起牌时刻
	snapshotOpts(){
		return { clarifier: !!this.state.clarifierShown, timeLines: buildQiKeTimeLines(this.activeFields()) };
	},

	// 单一重算路径:据当前 state(+ 给定 seed)算 reading,setState + 快照。所有变更入口都走它,杜绝漂移。
	// 实体牌局(state.drawn = 录入 / 载入的牌面)没给新种子时按牌面重排;给了种子 = 改回洗牌抽牌,实体牌面作废。
	applyRecompute(seedOverride){
		if(seedOverride === undefined && this.state.drawn){
			const st = settingsFromState(this.state);
			const fit = drawnFits(this.state.deckId, this.state.spreadType, this.state.drawn, st);
			if(!fit.ok){
				// 换了牌组 / 牌阵、或改了指示牌后,录入的牌面放不进这一局:不硬排,清掉让用户按新牌阵重录
				message.info(this.state.seedMode === 'hand' ? '牌阵或设置换了，请重新挑牌' : `${fit.message}；你报的那几张请按现在的牌阵重报一次`);
				clearModuleAISnapshot('tarot');   // 页面上已经没有这一局:导出、问 AI 也不许再给
				this.setState({ reading: null, drawn: null, faceUp: null, detailCard: null });
				return;
			}
			const reading = buildReading(this.state.deckId, this.state.spreadType, '', { ...st, drawn: this.state.drawn });
			this.setState({ reading, lastSeed: '' }, () => {
				saveModuleAISnapshotLazy('tarot', () => buildReadingText(this.state.reading, this.state.question, this.snapshotOpts()));
			});
			return;
		}
		const seed = seedOverride !== undefined ? seedOverride : this.state.lastSeed;
		if(seed === undefined || seed === null || seed === ''){ return; }
		const reading = buildReading(this.state.deckId, this.state.spreadType, `${seed}`, settingsFromState(this.state));
		this.setState({ reading, lastSeed: `${seed}`, drawn: null }, () => {
			saveModuleAISnapshotLazy('tarot', () => buildReadingText(this.state.reading, this.state.question, this.snapshotOpts()));
		});
	},

	// 定局法切换:牌(seed 所出)冻结不重抽,仅按新 mode 重建 reading.settings 并重存快照
	// (旧版只 setState → UI 活算新 mode、快照仍旧 mode,两处 Yes/No 可相互矛盾)。
	changeVerdictMode(mode){
		TAROT_PAGE_SETTINGS.save({ verdictMode: mode });
		this.setState({ verdictMode: mode }, () => {
			const seed = this.state.lastSeed;
			if((seed !== undefined && seed !== null && seed !== '') || this.state.drawn){ this.applyRecompute(); return; }
			const r = this.state.reading;
			if(r && r.settings){
				const reading = { ...r, settings: { ...r.settings, verdictMode: mode } };
				this.setState({ reading }, () => {
					saveModuleAISnapshotLazy('tarot', () => buildReadingText(this.state.reading, this.state.question, this.snapshotOpts()));
				});
			}
		});
	},

	restoreFromCurrentCase(force){
		const saved = getKentangSavedCasePayload('tarot');
		if(!saved || !saved.payload){ return false; }
		if(!force && this.lastRestoredCaseId === saved.caseVersion){ return false; }
		const payload = saved.payload;
		const options = payload.options && typeof payload.options === 'object' ? payload.options : {};
		this.lastRestoredCaseId = saved.caseVersion;
		this.stopShuffle();
		const deckId = getDeck(options.deckId) ? (options.deckId || DEFAULT_DECK) : DEFAULT_DECK;
		const spreadType = SPREADS[options.spreadType] ? options.spreadType : DEFAULT_SPREAD;
		const seed = options.seed !== undefined && options.seed !== null ? `${options.seed}` : '';
		// 实体牌局:牌面按存档原样复现,录入格同步回填(还能接着改一张再排)
		const drawn = normalizeDrawn(options.drawn);
		const sidOf = {};
		getDeckCards(deckId).forEach((c) => { sidOf[c.id] = c.sid; });
		const dd = deckDefaults(deckId);
		const st = options.settings || {};
		// 载入回灌走 SETTINGS_STATE_MAP 单源(与保存同键集,防「存而不载」);缺省回落 deck 默认/当前值。
		const settingsPatch = statePatchFromSavedSettings(st, {
			useReversals: dd.reversals, useDignities: dd.dignities, variant: dd.variant, showCorrespondences: dd.showCorrespondences,
			sig: this.state.sig, birth: this.state.birth,
			verdictMode: 'majority', artStyle: 'image',
			meaningSystem: dd.meaningSystem, reversalMode: 'stored', suitElementSwap: false,
			dummettOrder: 'C', ookTable: 'standard',
			reversalGen: 'shuffle', crossingUpright: true,
			quintMode: 'standard', showBottomCard: false,
			edVersion: 'modern', astroModern: false,
			timingMethod: 'suit_unit', timingUnit: '周', majorsOverlay: false, showCutCard: false, includeBlank: false,
			courtElementSystem: 'gd', courtZodiacSystem: 'gd_span',
		});
		this.setState({
			deckId, spreadType,
			// 盘面按存档种子原样复现(下面 applyRecompute);种子来源按存档里记下的你当时的来源档 ——
			// 与灵棋同:只有当时确是手动种子才切到手动并填入,否则「再抽」照你的来源抽新的一副。
			// 旧档存的一律是 manual + 种子,照旧(无从知道当时的来源)
			seedMode: drawn ? 'physical' : (options.seedMode || this.state.seedMode),
			drawn: drawn || null,
			...(drawn ? { drawnInput: drawn.map((d) => ({ sid: sidOf[d.id] || '', reversed: !!d.reversed })) } : {}),
			manualSeed: options.seedMode === 'manual' ? options.seed : this.state.manualSeed,
			question: options.question !== undefined ? options.question : this.state.question,
			...settingsPatch,
			lastSeed: seed,
			faceUp: null, phase: '', fan: null, detailCard: null, reporting: false,   // 存过的一局直接翻开着显示
			// 载档必清本地时地草稿:存档记的 divTime 取自 activeFields()(草稿优先),
			// 不清则载回来左栏仍显示用户先前改的草稿时地,与存档所记不符
			// (guice / lingqi / feigong / xiaoliuren / xiaochengtu 皆已如此)。
			localFields: null,
		}, () => {
			if(drawn){ this.applyRecompute(); }
			else if(seed){ this.applyRecompute(seed); }
			else if(payload.reading){ this.setState({ reading: payload.reading }); }
		});
		return true;
	},

	changeDeck(deckId){
		const dd = deckDefaults(deckId);
		const deck = getDeck(deckId);
		// 牌阵:若当前牌阵不在新牌组允许列表 → 回落该牌组首个允许牌阵
		const allowed = (deck.caps && deck.caps.spreads) || Object.keys(SPREADS);
		const spreadType = allowed.indexOf(this.state.spreadType) >= 0 ? this.state.spreadType : (allowed[0] || DEFAULT_SPREAD);
		const patch = { deckId, spreadType, useReversals: dd.reversals, useDignities: dd.dignities, variant: dd.variant, showCorrespondences: dd.showCorrespondences, meaningSystem: dd.meaningSystem };
		// 换牌组连同吸附后的五项一起落盘。牌阵不跟着落:这里的 spreadType 取自当前 state,可能是刚载入的事盘带来的,
		// 不是你亲手选的;库里那份牌阵若不在新牌组的允许表里,读回时自有同一条回落(savedTarotState)。
		const { spreadType: _omitSpread, ...persistPatch } = patch;
		TAROT_PAGE_SETTINGS.save(persistPatch);
		// 实体牌局换牌组:同一张实体牌按 sid 换到新牌组(韦特 ↔ 托特等七十八张同构的照样认);新牌组没有这张 → 牌面作废,录入格只留认得的
		const physical = {};
		if(this.state.drawn || (this.state.drawnInput || []).length){
			const oldSid = {};
			getDeckCards(this.state.deckId).forEach((c) => { oldSid[c.id] = c.sid; });
			const newId = {};
			getDeckCards(deckId).forEach((c) => { newId[c.sid] = c.id; });
			physical.drawnInput = (this.state.drawnInput || []).map((v) => (v && v.sid && newId[v.sid] !== undefined ? v : {}));
			if(this.state.drawn){
				const remapped = this.state.drawn.map((d) => ({ id: newId[oldSid[d.id]], reversed: !!d.reversed }));
				if(remapped.every((d) => Number.isInteger(d.id))){ physical.drawn = remapped; }
				else{ physical.drawn = null; physical.reading = null; clearModuleAISnapshot('tarot'); message.info('新换的这副牌里没有你报的那几张，请重报一次'); }
			}
		}
		const fanOut = this.state.phase === 'fan';   // 正摊开着挑牌:换完再洗一副摊开
		this.setState((prev) => ({ ...patch, ...physical, detailCard: null, fan: null, phase: '', ...this.dealAgain(prev) }), () => { if(fanOut && this.canHandPick()){ this.openFan(); } this.applyRecompute(); });
	},

	// 换牌阵:实体牌录入格截到新牌阵的张数(单张逆位占卜不定长:只留到最后一张选了牌的那一格)
	changeSpread(spreadType){
		TAROT_PAGE_SETTINGS.save({ spreadType });
		const need = drawnCountOf(spreadType);
		const input = this.state.drawnInput || [];
		let lastPicked = -1;
		input.forEach((v, i)=>{ if(v && v.sid){ lastPicked = i; } });
		const drawnInput = need === null ? input.slice(0, lastPicked + 1) : input.slice(0, need);
		const fanOut = this.state.phase === 'fan';
		this.setState((prev) => ({ spreadType, ...(drawnInput.length !== input.length ? { drawnInput } : {}), detailCard: null, fan: null, phase: '', ...this.dealAgain(prev) }), () => { if(fanOut && this.canHandPick()){ this.openFan(); } this.applyRecompute(); });
	},

	// 通用设置入口:落盘只收 schema 里的键 —— 指示牌 / 生日这类输入也走这里,但不在 schema 里,自动被忽略。
	changeSetting(patch){
		TAROT_PAGE_SETTINGS.save(patch);
		// 摊开着挑牌时改了设置(逆位、指示牌、空白牌都管洗牌):按新设置重洗一副
		this.setState(patch, () => { if(this.state.phase === 'fan'){ this.openFan(); return; } this.applyRecompute(); });
	},

	// 实体牌:录入格 → 牌面(认牌名、核张数与牌池);不齐 / 不对就提示、不排
	physicalDrawn(){
		const s = this.state;
		const need = drawnCountOf(s.spreadType);
		const n = need === null ? (s.drawnInput || []).filter((v) => v && v.sid).length : need;
		const list = [];
		for(let i = 0; i < n; i++){
			const v = (s.drawnInput || [])[i];
			if(!v || !v.sid){ return { ok: false, message: `第 ${i + 1} 张还没选牌` }; }
			list.push({ card: v.sid, reversed: !!v.reversed });
		}
		if(!list.length){ return { ok: false, message: '还没报牌' }; }
		const st = settingsFromState(s);
		const r = resolveDrawnInput(s.deckId, s.spreadType, list, st);
		if(!r.ok){ return r; }
		const fit = drawnFits(s.deckId, s.spreadType, r.drawn, st);
		return fit.ok ? { ok: true, drawn: r.drawn } : fit;
	},

	setDrawnInput(i, patch){
		const next = (this.state.drawnInput || []).slice();
		next[i] = { ...(next[i] || {}), ...patch };
		this.setState({ drawnInput: next });
	},

	addDrawnRow(){ this.setState({ drawnInput: (this.state.drawnInput || []).concat([{}]) }); },

	// 删掉第 i 格(单张逆位占卜多翻了一张时用;后面的格往前补)
	removeDrawnRow(i){ const next = (this.state.drawnInput || []).slice(); next.splice(i, 1); this.setState({ drawnInput: next }); },

	// 换了牌组 / 牌阵,牌要重新发一遍:还在一张张翻的(faceUp 是清单)重新扣上,本来全开着的照旧开着
	dealAgain(prev){ return prev.reading ? { faceUp: prev.faceUp ? [] : prev.faceUp, dealt: (prev.dealt || 0) + 1 } : {}; },

	stopShuffle(){ if(this.shuffleTimer){ clearTimeout(this.shuffleTimer); this.shuffleTimer = null; } },

	// 抽牌:报牌的按报的摆开;亲手挑的先摊开扇面;其余洗一次牌再发。
	drawCards(){
		this.stopShuffle();
		if(this.state.seedMode === 'physical'){
			const r = this.physicalDrawn();
			if(!r.ok){ message.warning(r.message); this.setState({ reporting: true }); return; }
			this.setState((prev) => ({ drawn: r.drawn, reporting: false, faceUp: null, detailCard: null, dealt: (prev.dealt || 0) + 1 }), () => this.applyRecompute());
			return;
		}
		if(this.state.seedMode === 'hand' && this.canHandPick()){ this.openFan(); return; }
		const seed = resolveSeed(this.state.seedMode === 'hand' ? 'random' : this.state.seedMode, this.state.manualSeed, this.activeFields(), this.state.spreadType);
		const calm = calmMotion();
		this.setState((prev) => ({
			phase: calm ? '' : 'shuffle', faceUp: prev.autoReveal ? null : [], detailCard: null, reporting: false, fan: null,
			dealt: (prev.dealt || 0) + 1, rightPanelTab: 'overview',
		}), () => this.applyRecompute(seed));
		if(!calm){ this.shuffleTimer = setTimeout(() => { this.shuffleTimer = null; if(!this.unmounted){ this.setState({ phase: '' }); } }, SHUFFLE_MS); }
	},

	// 亲手挑:先把整副牌洗好再摊开。开钥要整副牌分步推演,挑不了
	canHandPick(){ const sp = SPREADS[this.state.spreadType]; return !!sp && !sp.ook; },
	openFan(){
		const seed = resolveSeed('random', 0, null, this.state.spreadType);
		const cards = shuffledDeck(this.state.deckId, this.state.spreadType, seed, settingsFromState(this.state));
		this.setState({ phase: 'fan', fan: { cards, picked: [] }, detailCard: null, reporting: false });
	},
	pickFromFan(i){
		const fan = this.state.fan;
		if(!fan || fan.picked.indexOf(i) >= 0){ return; }
		const picked = fan.picked.concat([i]);
		const need = drawnCountOf(this.state.spreadType);
		const done = need === null ? !!fan.cards[i].reversed : picked.length >= need;
		if(!done){ this.setState({ fan: { ...fan, picked } }); return; }
		const drawn = picked.map((k) => ({ id: fan.cards[k].id, reversed: !!fan.cards[k].reversed }));
		this.setState((prev) => ({
			drawn, fan: null, phase: '', drawnInput: this.inputOfDrawn(drawn), faceUp: prev.autoReveal ? null : [],
			dealt: (prev.dealt || 0) + 1, rightPanelTab: 'overview',
		}), () => this.applyRecompute());
	},
	closeFan(){ this.setState({ phase: '', fan: null }); },
	inputOfDrawn(drawn){
		const sidOf = {};
		getDeckCards(this.state.deckId).forEach((c) => { sidOf[c.id] = c.sid; });
		return drawn.map((d) => ({ sid: sidOf[d.id] || '', reversed: !!d.reversed }));
	},

	// ── 翻牌 ──
	isFaceUp(k){ const f = this.state.faceUp; return !f || f.indexOf(k) >= 0; },
	allFaceUp(){
		const f = this.state.faceUp;
		const draws = (this.state.reading && this.state.reading.draws) || [];
		return !f || draws.every((_d, k) => f.indexOf(k) >= 0);
	},
	revealAll(){ this.setState({ faceUp: null }); },
	// 点一张牌:扣着的翻开,翻开的看详情
	pressCard(k){
		const d = this.state.reading && this.state.reading.draws[k];
		if(!d){ return; }
		if(this.isFaceUp(k)){ this.openDetail(d.card); return; }
		this.setState((prev) => { const next = (prev.faceUp || []).concat([k]); return { faceUp: next.length >= prev.reading.draws.length ? null : next }; });
	},
	openDetail(card){ this.setState({ detailCard: card || null }); },

	// 再问一件事:收起这一局,回到开场(连同留给 AI 的那份快照一起清掉)
	askAgain(){
		this.stopShuffle();
		clearModuleAISnapshot('tarot');
		this.setState({ reading: null, lastSeed: '', drawn: null, drawnInput: [], question: '', faceUp: null, phase: '', fan: null, detailCard: null, reporting: false, clarifierShown: false });
	},

	clickReproduce(){
		if(this.state.drawn){ message.info('这一局按牌面本身存，不用锁定'); return; }
		if(!this.state.lastSeed){ return; }
		this.setState({ seedMode: 'manual', manualSeed: this.state.lastSeed });
		message.success('锁定了，再抽一次还是这一副');
	},

	// 快捷栏契约:抽牌=主键豁免;锁定复现等左栏已有控件不进栏;cnyibu 容器透传渲染。
	getQuickDockConfig(){
		return {
			hasResult: !!this.state.reading,
			primary: { key: 'draw', label: ({ physical: '排出', hand: '洗好，摊开来' })[this.state.seedMode] || '抽牌', onClick: ()=>this.drawCards() },
			save: ()=>this.clickSaveCase(),
		};
	},

	// 当前生效 fields:本地草稿优先,否则主命盘 fields。
	activeFields(){
		return this.state.localFields || this.props.fields || {};
	},

	// [自由起盘] 左栏时间选择 → 写本地草稿。「出生信息」种子模式按此时刻算种子(可复现)。
	onTimeChanged(value){
		const dt = value && value.time;
		if(!dt){ return; }
		const base = this.state.localFields || this.props.fields || {};
		this.setState({ localFields: { ...base, ...timePatchFromDateTime(dt) } }, ()=>this.redrawByBirth());
	},

	// [自由起盘] 左栏经纬度选择 → 写本地草稿(经纬 + 时区 + 地名)。生辰种子含经纬熵;亦入事盘。
	changeGeo(rec){
		const base = this.state.localFields || this.props.fields || {};
		this.setState({ localFields: { ...base, ...geoPatchFromRec(rec, base) } }, ()=>this.redrawByBirth());
	},

	// 「出生信息」是可复现的起法:改了时间地点,已有的一局跟着换;还没抽就等按下去
	redrawByBirth(){
		if(this.state.seedMode !== 'birth' || !this.state.reading){ return; }
		this.applyRecompute(resolveSeed('birth', 0, this.activeFields(), this.state.spreadType));
	},

	clickSaveCase(){
		if(!this.state.reading){ message.info('还没抽牌'); return; }
		openKentangCaseDrawer({
			dispatch: this.props.dispatch, fields: this.activeFields(), module: 'tarot', label: '塔罗',
			payload: {
				options: {
					deckId: this.state.deckId, spreadType: this.state.spreadType,
					// 记你当时的种子来源;复现靠 seed(载入按它原样重排这一副)
					// 实体牌局:牌面(drawn)冻结在存档里,种子留空
					seedMode: this.state.drawn ? 'physical' : this.state.seedMode, seed: this.state.drawn ? '' : this.state.lastSeed, question: this.state.question,
					settings: settingsFromState(this.state),
					...(this.state.drawn ? { drawn: this.state.drawn.map((d) => ({ id: d.id, reversed: !!d.reversed })) } : {}),
				},
				reading: this.state.reading,
				snapshot: buildReadingText(this.state.reading, this.state.question, this.snapshotOpts()),
			},
		});
	},

	setRightPanelTab(key){ this.setState({ rightPanelTab: key, detailCard: null }); },

	currentDeck(){ return getDeck(this.state.deckId); },

	caps(){ const d = this.currentDeck(); return (d && d.caps) || {}; },

	// 朝向标签三态:横置(凯尔特交叉牌恒正读)/正位/逆位。
	orientLabel(d){ return d && d.crossed ? '横置' : orientationLabel(d && d.isReversed); },

	// 统一牌名:塔罗体系按 deck 出各派名;异构牌组(雷诺曼/扑克/Kipper)用其自有 name_cn(否则 displayNameCn 会出 undefined)。
	// 第二行的英文名;英文界面里两个名字相同时为空
	cardEn(card){ return card ? uiCardNamePair(card, this.currentDeck(), this.caps().readingMethod === 'tarot').second : ''; },
	cardLabel(card){ return uiCardName(card, this.currentDeck(), this.caps().readingMethod === 'tarot'); },
};
