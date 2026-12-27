// 塔罗页 · 左栏(所问、牌阵与牌组、怎么抽、时间与地点)、自己报牌的录入页、「更多设置」弹窗
// 从 TarotMain.js 按职责拆出的 TarotMain 方法:this 仍是 TarotMain 实例,门面里 mixinMethods(TarotMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import React from 'react';
import { Input } from 'antd';
import { XQButton as Button, XQSelect as Select, XQSegmented, XQSideSection, XQCheckbox, XQInputNumber, XQSwitch, XQModal, XQTabs as Tabs, XQSettingGroup, XQSettingRow, XQPopconfirm } from '../../xq-ui';
import { sideSectionIcon } from '../../../constants/sideSectionIcons';
import SpaceTimePanel, { buildDateTimeFromFields } from '../../comp/SpaceTimePanel';
import { SPREADS } from '../engine/spreads';
import { deckHasRealArt, deckArtIsMajorsOnly } from '../engine/cardArt';
import { SIGN_CN, SUIT_CN, COURT_CN, COURT_ORDER, SUITS } from '../decks/correspondences';
import { DUMMETT_ORDERS } from '../decks/visconti';
import { REVERSAL_MODE_GROUPS, REVERSAL_TEMPLATES } from '../engine/reversalModes';
import { YESNO_MODE_LABEL } from '../engine/verdict';
import { TIMING_METHODS, TIMING_METHOD_LABEL } from '../engine/timingMethods';
import { SIGN_KEYS } from './layout';
import { TAROT_PAGE_SETTINGS, changedMoreKeys, moreDefaults } from './settings';
import { readingPool } from '../engine/pool';
import { resolveSettings } from '../engine/reading';
import { isTrumpArcana } from '../engine/cardSchema';
import { resolveSignificatorSid } from '../engine/significator';
import { settingsFromState } from '../engine/settingsMap';
import { seedDisplayText } from '../../../utils/trueRandom';
import SpreadDiagram from '../stage/SpreadDiagram';
import { SpreadPicker, DeckPicker, DeckThumb, cardsNeeded } from '../stage/pickers';
const { Option, OptGroup } = Select;
const { TabPane } = Tabs;

// 怎么抽:随机排第一;「出生信息」「固定种子」可以重现同一副,「自己抽好的牌」照报的摆
const DRAW_WAYS = [
	{ value: 'random', label: '随机洗牌' },
	{ value: 'hand', label: '摊开来自己挑' },
	{ value: 'physical', label: '我自己抽好了，逐张报' },
	{ value: 'birth', label: '按出生信息' },
	{ value: 'manual', label: '用固定种子' },
];
export const YESNO_GROUPS = [
	{ label: '通行五法', items: ['majority', 'orientation', 'single', 'numeric', 'polarity'] },
	{ label: '进阶三法', items: ['weighted_center', 'anchor', 'single3'] },
];

export const inputPanelMethods = {
	allowedSpreads(){ return (this.caps().spreads || Object.keys(SPREADS)).filter((k) => SPREADS[k]); },

	// 当前牌阵张数 < 4 → 「大牌加盖」引擎门槛不可达,置灰并说明
	isSmallSpread(){
		const sp = SPREADS[this.state.spreadType];
		return !!(sp && Array.isArray(sp.positions) && sp.positions.length < 4);
	},

	pickWay(v){
		TAROT_PAGE_SETTINGS.save({ seedMode: v });
		this.setState({ seedMode: v, reporting: v === 'physical', ...(v === 'hand' ? {} : { fan: null, phase: '' }) });
	},

	actLabel(){ return ({ physical: '排出', hand: '洗好，摊开来' })[this.state.seedMode] || '洗牌'; },

	renderInputPanel(){
		const s = this.state;
		const caps = this.caps();
		const deck = this.currentDeck();
		const allowed = this.allowedSpreads();
		const spreadType = allowed.indexOf(s.spreadType) >= 0 ? s.spreadType : allowed[0];
		const changed = changedMoreKeys(s).length;
		return (
			<div className="trt-stack">
				<XQSideSection iconName={sideSectionIcon('target')} title="问什么" collapsible={false}>
					<Input value={s.question} onChange={(e) => this.setState({ question: e.target.value })} onBlur={() => this.applyRecompute()} onPressEnter={(e) => e.target.blur()} placeholder="如：这段关系的走向" aria-label="所问之事" maxLength={200} />
				</XQSideSection>
				<XQSideSection iconName={sideSectionIcon('school')} title="牌阵与牌组" collapsible={false}>
					<button type="button" className="trt-choose" onClick={() => this.setState({ spreadPickerOpen: true })} aria-haspopup="dialog">
						<SpreadDiagram type={spreadType} width={44} height={40} />
						<span className="trt-choose-text"><b>{SPREADS[spreadType].label}</b><span>{`${cardsNeeded(spreadType)} 张牌`}</span></span>
						<em>更换</em>
					</button>
					<button type="button" className="trt-choose" onClick={() => this.setState({ deckPickerOpen: true })} aria-haspopup="dialog">
						<DeckThumb deckId={s.deckId} artStyle={s.artStyle} />
						<span className="trt-choose-text"><b>{deck.title}</b><span>{`${deck.size} 张牌`}</span></span>
						<em>更换</em>
					</button>
					{caps.reversals !== false ? (
						<div className="trt-line"><span id="trt-rev-label">逆位</span><XQSwitch checked={!!s.useReversals} onChange={(on) => this.changeSetting({ useReversals: on })} aria-labelledby="trt-rev-label" /></div>
					) : null}
				</XQSideSection>
				<XQSideSection iconName={sideSectionIcon('input')} title="怎么抽" collapsible={false}>
					<div className="xq-pick" role="radiogroup" aria-label="怎么抽">
						{DRAW_WAYS.map((w) => (
							<button key={w.value} type="button" role="radio" aria-checked={s.seedMode === w.value} onClick={() => this.pickWay(w.value)}>{w.label}</button>
						))}
					</div>
					{s.seedMode === 'manual' ? (
						<div className="trt-field"><label htmlFor="trt-seed">种子</label>
							{/* 文本框:锁定复现带来的种子可能是真随机记录(tr1-…)、旧随机种子(rnd-…)或出生信息串,数字框装不下、一碰就改;原样存原样显 */}
							<Input id="trt-seed" value={s.manualSeed === undefined || s.manualSeed === null ? '' : `${s.manualSeed}`} onChange={(e) => this.setState({ manualSeed: e.target.value })} placeholder="任意数字或文字" />
						</div>
					) : null}
					<Button type="primary" className="trt-act" onClick={this.drawCards}>{s.reading && s.seedMode !== 'physical' ? '重新洗牌' : this.actLabel()}</Button>
					{s.reading ? (
						<div className="trt-pair">
							<Button onClick={this.clickSaveCase}>存为事盘</Button>
							{s.drawn
								? <Button onClick={() => this.setState({ seedMode: 'physical', reporting: true, phase: '', fan: null })}>改这几张</Button>
								: <Button onClick={this.clickReproduce} title={`${s.lastSeed}`}>锁定这一副</Button>}
						</div>
					) : null}
					{!s.drawn && s.lastSeed ? <div className="trt-quiet" title={`${s.lastSeed}`}><span>当前种子</span> <code>{seedDisplayText(s.lastSeed)}</code></div> : null}
				</XQSideSection>
				{/* 「出生信息」按这里的时刻与地点起;存事盘时也记这个时刻。平时用不到,收着 */}
				<XQSideSection key={s.seedMode === 'birth' ? 'time-open' : 'time'} iconName={sideSectionIcon('time')} title="时间与地点" defaultOpen={s.seedMode === 'birth'}>
					<SpaceTimePanel
						fields={this.activeFields()}
						value={buildDateTimeFromFields(this.activeFields())}
						onTimeChange={this.onTimeChanged}
						onGeoChange={this.changeGeo}
					/>
				</XQSideSection>
				<div className="trt-more">
					<Button onClick={() => this.setState({ settingsOpen: true })}>更多设置…</Button>
					{changed ? (
						<div className="trt-more-note">
							<span>{`改过 ${changed} 项`}</span>
							<button type="button" className="xq-hall-link" onClick={() => this.resetMore()}>恢复默认</button>
						</div>
					) : null}
				</div>
			</div>
		);
	},

	/** 「更多设置」全部回缺省(牌组、牌阵、逆位、怎么抽、生日不动) */
	resetMore(){
		const def = moreDefaults(this.state.deckId);
		TAROT_PAGE_SETTINGS.save(def);
		this.setState((prev) => ({ ...def, sig: { ...prev.sig, mode: 'none' } }), () => this.applyRecompute());
	},

	renderPickers(){
		const s = this.state;
		return (
			<>
				<SpreadPicker open={!!s.spreadPickerOpen} onClose={() => this.setState({ spreadPickerOpen: false })} allowed={this.allowedSpreads()} value={s.spreadType} onPick={this.changeSpread} />
				<DeckPicker open={!!s.deckPickerOpen} onClose={() => this.setState({ deckPickerOpen: false })} value={s.deckId} onPick={this.changeDeck} />
			</>
		);
	},

	// 自己抽好的牌逐张报:按牌阵位序选牌(可搜中文 / 英文名 / sid)+ 正逆;单张逆位占卜按翻牌顺序报到第一张逆位为止。
	// 牌池与抽牌同一来源(readingPool:大牌子集阵只列大牌、空白牌开着才列空白牌),指示牌不列(抽牌前已拿出)。
	renderPhysicalEntry(){
		const s = this.state;
		const sp = SPREADS[s.spreadType];
		if(!sp){ return null; }
		const back = <button type="button" className="xq-hall-link" onClick={() => this.setState({ seedMode: 'random', reporting: false })}>还是洗牌抽</button>;
		if(sp.ook){
			return (
				<div className="xq-hall"><div className="xq-hall-inner">
					<h2 className="xq-hall-title">把抽到的牌报上来</h2>
					<p className="xq-hall-lead">开钥要整副七十八张分步推演，报不全。换一个牌阵，或者让软件洗牌。</p>
					<div className="xq-hall-links"><button type="button" className="xq-hall-link" onClick={() => this.setState({ spreadPickerOpen: true })}>换牌阵</button>{back}</div>
				</div></div>
			);
		}
		const deck = this.currentDeck();
		const eff = resolveSettings(deck, settingsFromState(s));
		const sigSid = deck.caps && deck.caps.significator ? resolveSignificatorSid(eff.sig) : null;
		const pool = readingPool(deck, s.spreadType, eff).filter((c) => c.sid !== sigSid);
		const groupOf = (c) => (isTrumpArcana(c.arcana) ? '大牌' : (SUIT_CN[c.suit] || deck.title));
		const groups = [];
		pool.forEach((c) => { const g = groupOf(c); let e = groups.find((x) => x.label === g); if(!e){ e = { label: g, cards: [] }; groups.push(e); } e.cards.push(c); });
		const input = s.drawnInput || [];
		const rows = sp.firstReversal
			? Array.from({ length: Math.max(1, input.length) }, (_, i) => ({ key: `flip_${i}`, label: `第 ${i + 1} 张`, alwaysUpright: false }))
			: sp.positions.map((p, i) => ({ key: p.key || `p${i}`, label: p.label || `位 ${i + 1}`, alwaysUpright: !!p.alwaysUpright }));
		const showRev = !!eff.reversals;
		const taken = {};
		input.forEach((v) => { if(v && v.sid){ taken[v.sid] = (taken[v.sid] || 0) + 1; } });
		const filled = rows.filter((_r, i) => input[i] && input[i].sid).length;
		return (
			<div className="xq-hall trt-report">
				<div className="xq-hall-inner">
					<h2 className="xq-hall-title">把抽到的牌报上来</h2>
					<p className="xq-hall-lead">{sp.firstReversal ? '一张张翻，按次序报，报到第一张逆位为止。' : '按牌阵的次序，一位选一张。'}</p>
					<div className={`trt-report-rows${rows.length > 6 ? ' is-two' : ''}`}>
						{rows.map((row, i) => {
							const v = input[i] || {};
							return (
								<div className="trt-report-row" key={row.key}>
									<span className="trt-report-no">{i + 1}</span>
									<span className="trt-report-pos">{row.label}</span>
									<Select
										showSearch allowClear optionFilterProp="label" placeholder="选牌"
										aria-label={row.label}
										value={v.sid || undefined}
										onChange={(sid) => this.setDrawnInput(i, { sid: sid || undefined })}
										className="trt-report-pick" listHeight={320}
									>
										{groups.map((g) => (
											<OptGroup label={g.label} key={g.label}>
												{g.cards.map((c) => (<Option value={c.sid} key={c.sid} disabled={!!taken[c.sid] && c.sid !== v.sid} label={`${this.cardLabel(c)} ${c.name_en || ''} ${c.sid}`}>{this.cardLabel(c)}</Option>))}
											</OptGroup>
										))}
									</Select>
									{showRev && !row.alwaysUpright
										? <XQCheckbox checked={!!v.reversed} onChange={(e) => this.setDrawnInput(i, { reversed: e.target.checked })}>逆位</XQCheckbox>
										: null}
									{sp.firstReversal && rows.length > 1 ? <button type="button" className="xq-hall-link" onClick={() => this.removeDrawnRow(i)}>删掉</button> : null}
								</div>
							);
						})}
					</div>
					{sp.firstReversal ? <button type="button" className="xq-hall-link trt-report-add" onClick={() => this.addDrawnRow()}>再翻一张</button> : null}
					<Button type="primary" className="xq-hall-act" disabled={!filled} onClick={this.drawCards}>排出</Button>
					<div className="xq-hall-links">
						<button type="button" className="xq-hall-link" onClick={() => this.setState({ spreadPickerOpen: true })}>换牌阵</button>
						{s.reading ? <button type="button" className="xq-hall-link" onClick={() => this.setState({ reporting: false })}>回到牌阵</button> : back}
					</div>
				</div>
			</div>
		);
	},

	// ── 更多设置 ──
	renderMoreSettings(){
		const s = this.state;
		const caps = this.caps();
		const isTarot = caps.readingMethod === 'tarot';
		const close = () => this.setState({ settingsOpen: false });
		const changed = changedMoreKeys(s).length;
		return (
			<XQModal className="trt-modal trt-settings" title="更多设置" visible={!!s.settingsOpen} onCancel={close} footer={null} width={720} data-agent-ok="1">
				<Tabs activeKey={s.settingsTab} onChange={(k) => this.setState({ settingsTab: k })} rail={false}>
					<TabPane tab="抽牌" key="draw"><div className="trt-settings-page">{this.renderSettingsDraw(s, caps, isTarot)}</div></TabPane>
					<TabPane tab="读法" key="read"><div className="trt-settings-page">{this.renderSettingsRead(s, caps, isTarot)}</div></TabPane>
					{isTarot ? <TabPane tab="对应" key="corr"><div className="trt-settings-page">{this.renderSettingsCorr(s, caps)}</div></TabPane> : null}
					{caps.readingMethod !== 'lenormand' ? <TabPane tab="另外算的" key="calc"><div className="trt-settings-page">{this.renderSettingsCalc(s, caps, isTarot)}</div></TabPane> : null}
				</Tabs>
				<div className="trt-settings-foot">
					<span>{changed ? `改过 ${changed} 项` : '都是默认'}</span>
					<XQPopconfirm title="把这几页全部改回默认？" okText="改回默认" cancelText="不改" onConfirm={() => this.resetMore()} disabled={!changed}>
						<Button disabled={!changed}>恢复默认</Button>
					</XQPopconfirm>
					<Button type="primary" onClick={close}>好了</Button>
				</div>
			</XQModal>
		);
	},

	renderSettingsDraw(s, caps, isTarot){
		const rev = caps.reversals !== false;
		const cross = !!(SPREADS[s.spreadType] && SPREADS[s.spreadType].positions.some((p) => p.crossFixed)) && rev;
		const small = this.isSmallSpread();
		const own = s.drawn ? '自己报牌、亲手挑的一局没有余牌，这一项不出。' : '';
		return (
			<>
				<XQSettingGroup title="牌桌">
					<XQSettingRow label="直接全部翻开" control={<XQSwitch checked={!!s.autoReveal} onChange={(on) => { TAROT_PAGE_SETTINGS.save({ autoReveal: on }); this.setState((prev) => ({ autoReveal: on, faceUp: on ? null : prev.faceUp })); }} />} />
					{deckHasRealArt(s.deckId) ? (
						<XQSettingRow label="牌面" hint={deckArtIsMajorsOnly(s.deckId) && this.currentDeck().size > 22 ? '这副只有二十二张大牌有原画，小牌一律画成符号。' : undefined} control={(
							<XQSegmented value={s.artStyle} onChange={(e) => { TAROT_PAGE_SETTINGS.save({ artStyle: e.target.value }); this.setState({ artStyle: e.target.value }); }} options={[{ label: '原画', value: 'image' }, { label: '符号', value: 'symbol' }]} />
						)} />
					) : null}
				</XQSettingGroup>
				{isTarot ? (
					<XQSettingGroup title="怎么洗、怎么发">
						{rev ? (
							<XQSettingRow label="逆位怎么来" disabled={!s.useReversals} hint={s.useReversals ? '洗出来：每张牌一半机会倒着。指定三张：整副转正，只有三张倒着。全倒：每张都按逆位读。' : '要先在左边打开逆位。'} control={(
								<XQSegmented disabled={!s.useReversals} value={s.reversalGen || 'shuffle'} onChange={(e) => this.changeSetting({ reversalGen: e.target.value })} options={[{ label: '洗出来', value: 'shuffle' }, { label: '指定三张', value: 'fingers3' }, { label: '全倒', value: 'all' }]} />
							)} />
						) : null}
						{cross ? <XQSettingRow label="横压的那张只读正位" hint="凯尔特十字第二张横放着，古法不分正逆。关掉就按洗出来的正逆读。" control={<XQSwitch checked={s.crossingUpright !== false} onChange={(on) => this.changeSetting({ crossingUpright: on })} />} /> : null}
						{caps.blank ? <XQSettingRow label="加一张空白牌" hint="牌堆多一张空白的，抽到它表示现在还没有答案。" control={<XQSwitch checked={!!s.includeBlank} onChange={(on) => this.changeSetting({ includeBlank: on })} />} /> : null}
						<XQSettingRow label="切牌" hint={own || '洗完切一刀，切开处那张说的是你问这件事时的心态。'} control={<XQSwitch checked={!!s.showCutCard} onChange={(on) => this.changeSetting({ showCutCard: on })} />} />
						<XQSettingRow label="牌底那张" hint={own || '看一眼整副牌最底下的一张，给全局定个调子。'} control={<XQSwitch checked={!!s.showBottomCard} onChange={(on) => this.changeSetting({ showBottomCard: on })} />} />
						<XQSettingRow label="大牌上再盖一张小牌" disabled={small} hint={small ? '四张以上的牌阵才用得上。' : (own || '大牌有四张以上或过半时，每张大牌再盖一张小牌：大牌讲为什么，小牌讲具体是什么事。')} control={<XQSwitch checked={!!s.majorsOverlay} disabled={small} onChange={(on) => this.changeSetting({ majorsOverlay: on })} />} />
					</XQSettingGroup>
				) : null}
				{caps.significator ? this.renderSettingsSig(s, caps) : null}
				{!isTarot && !deckHasRealArt(s.deckId) ? <p className="trt-quiet">这副牌没有别的抽法可调。</p> : null}
			</>
		);
	},

	/** 十六张宫廷牌的选项(代表自己的牌手选时用) */
	courtOptions(){
		return SUITS.reduce((all, suit) => all.concat(COURT_ORDER.map((court) => ({ value: `${suit}_${court}`, label: `${SUIT_CN[suit]}${COURT_CN.rws[court]}` }))), []);
	},

	renderSettingsSig(s, caps){
		const modes = [{ label: '不用', value: 'none' }, { label: '按性别年龄星座', value: 'auto' }, { label: '自己指定', value: 'manual' }];
		if(caps.etteillaDual){ modes.push({ label: '男女各一张', value: 'etteilla' }); }
		return (
			<XQSettingGroup title="代表自己的牌">
				<XQSettingRow label="怎么选" hint="选定的那张先拿出来，不参加洗牌，所以抽到的牌会整个换掉。" control={modes.length > 3 ? (
					<Select value={s.sig.mode} onChange={(v) => this.changeSetting({ sig: { ...s.sig, mode: v } })}>{modes.map((m) => <Option key={m.value} value={m.value}>{m.label}</Option>)}</Select>
				) : (
					<XQSegmented value={s.sig.mode} onChange={(e) => this.changeSetting({ sig: { ...s.sig, mode: e.target.value } })} options={modes} />
				)} />
				{s.sig.mode === 'auto' ? (
					<>
						<XQSettingRow label="性别" control={<XQSegmented value={s.sig.gender} onChange={(e) => this.changeSetting({ sig: { ...s.sig, gender: e.target.value } })} options={[{ label: '男', value: 'male' }, { label: '女', value: 'female' }]} />} />
						<XQSettingRow label="年龄" control={<XQInputNumber value={s.sig.age} min={0} max={120} onChange={(v) => this.changeSetting({ sig: { ...s.sig, age: v } })} />} />
						<XQSettingRow label="星座" hint={s.sig.sign ? undefined : '还没选星座，先当作不用。'} control={(
							<Select value={s.sig.sign || undefined} onChange={(v) => this.changeSetting({ sig: { ...s.sig, sign: v } })} placeholder="选星座">{SIGN_KEYS.map((k) => (<Option value={k} key={k}>{SIGN_CN[k]}</Option>))}</Select>
						)} />
					</>
				) : null}
				{s.sig.mode === 'etteilla' ? (
					<XQSettingRow label="问的人" hint="这一派男用第一张，女用第八张。" control={<XQSegmented value={s.sig.gender} onChange={(e) => this.changeSetting({ sig: { ...s.sig, gender: e.target.value } })} options={[{ label: '男', value: 'male' }, { label: '女', value: 'female' }]} />} />
				) : null}
				{s.sig.mode === 'manual' ? (
					<XQSettingRow label="哪一张" control={(
						<Select value={s.sig.manualId} onChange={(v) => this.changeSetting({ sig: { ...s.sig, manualId: v } })}>{this.courtOptions().map((o) => <Option key={o.value} value={o.value}>{o.label}</Option>)}</Select>
					)} />
				) : null}
			</XQSettingGroup>
		);
	},

	renderSettingsRead(s, caps, isTarot){
		const rev = caps.reversals !== false;
		const mode = s.reversalMode || 'stored';
		return (
			<>
				{isTarot ? (
					<XQSettingGroup title="牌义">
						<XQSettingRow label="用哪套牌义" hint="逐张：每张牌各有各的意思。1911：韦特书里的数字与花色推出来的意思。数字度：马赛牌按一到十的阶段来读。" control={(
							<XQSegmented value={s.meaningSystem || 'manual'} onChange={(e) => this.changeSetting({ meaningSystem: e.target.value })} options={[{ label: '逐张', value: 'manual' }, { label: '1911', value: 'waite' }, { label: '数字度', value: 'degrees' }]} />
						)} />
						{rev ? (
							<XQSettingRow label="逆位怎么读" disabled={!s.useReversals} hint={s.useReversals ? ((REVERSAL_TEMPLATES[mode] && REVERSAL_TEMPLATES[mode].note) || '用每张牌自己写好的逆位意思。') : '要先在左边打开逆位。'} control={(
								<Select value={s.reversalMode || 'stored'} disabled={!s.useReversals} onChange={(v) => this.changeSetting({ reversalMode: v })} listHeight={360}>
									{REVERSAL_MODE_GROUPS.map((g) => (
										<OptGroup label={g.group} key={g.group}>
											{g.items.map((m) => (<Option value={m} key={m}>{m === 'stored' ? '每张牌自带的' : (REVERSAL_TEMPLATES[m] && REVERSAL_TEMPLATES[m].label) || m}</Option>))}
										</OptGroup>
									))}
								</Select>
							)} />
						) : null}
					</XQSettingGroup>
				) : <p className="trt-quiet">这副牌按牌与牌的组合来读，没有别的读法可调。</p>}
				{caps.dignities ? (
					<XQSettingGroup title="左右两张的影响">
						<XQSettingRow label="看元素强弱" hint="每张牌看左右两边是什么元素：同类加强，火遇水、风遇土就减弱。" control={<XQSwitch checked={!!s.useDignities} onChange={(on) => this.changeSetting({ useDignities: on })} />} />
						{s.useDignities ? (
							<XQSettingRow label="强弱分几档" hint="三档：火与土、风与水算不好不坏。四档：这两对也算略有帮助，早期的教法。" control={(
								<XQSegmented value={s.edVersion || 'modern'} onChange={(e) => this.changeSetting({ edVersion: e.target.value })} options={[{ label: '三档', value: 'modern' }, { label: '四档', value: 'mathers' }]} />
							)} />
						) : null}
					</XQSettingGroup>
				) : null}
			</>
		);
	},

	renderSettingsCorr(s, caps){
		const show = !!s.showCorrespondences;
		return (
			<>
				<XQSettingGroup title="占星与字母">
					{caps.variant ? <XQSettingRow label="把对应写全" hint="每张牌后面多写生命树上的路径、位置和季节。" control={<XQSwitch checked={show} onChange={(on) => this.changeSetting({ showCorrespondences: on })} />} /> : null}
					{caps.variant && show ? (
						<XQSettingRow label="字母与路径按哪一派" hint="托特把皇帝和星星的字母对调；大陆派的字母整个往后错一位。" control={(
							<XQSegmented value={s.variant} onChange={(e) => this.changeSetting({ variant: e.target.value })} options={[{ label: '金色黎明', value: 'A' }, { label: '托特', value: 'B' }, { label: '大陆', value: 'C' }]} />
						)} />
					) : null}
					{caps.variant && show ? <XQSettingRow label="愚者、倒吊人、审判注上新行星" hint="旁边加注天王星、海王星、冥王星。" control={<XQSwitch checked={!!s.astroModern} onChange={(on) => this.changeSetting({ astroModern: on })} />} /> : null}
				</XQSettingGroup>
				<XQSettingGroup title="花色与宫廷牌">
					<XQSettingRow label="权杖归风、宝剑归火" hint="少数人这样用。打开后元素的多少和强弱都会跟着变。" control={<XQSwitch checked={!!s.suitElementSwap} onChange={(on) => this.changeSetting({ suitElementSwap: on })} />} />
					{show ? (
						<XQSettingRow label="宫廷牌的元素" hint={s.courtElementSystem === 'alt' ? '国王属土，王后属水，骑士属火，侍从属风。' : '位阶一层元素，花色一层元素，合起来读。'} control={(
							<XQSegmented value={s.courtElementSystem || 'gd'} onChange={(e) => this.changeSetting({ courtElementSystem: e.target.value })} options={[{ label: '两层元素', value: 'gd' }, { label: '按位阶', value: 'alt' }]} />
						)} />
					) : null}
					{show ? (
						<XQSettingRow label="宫廷牌的星座" hint={s.courtZodiacSystem === 'simple' ? '一张管一个星座，侍从不配。' : '一张从前一个星座的末尾跨到下一个星座。'} control={(
							<XQSegmented value={s.courtZodiacSystem || 'gd_span'} onChange={(e) => this.changeSetting({ courtZodiacSystem: e.target.value })} options={[{ label: '跨两座', value: 'gd_span' }, { label: '一座', value: 'simple' }]} />
						)} />
					) : null}
					{caps.dummett ? (
						<XQSettingRow label="大牌的历史次序" hint={(DUMMETT_ORDERS[s.dummettOrder || 'C'] || {}).note || ''} control={(
							<XQSegmented value={s.dummettOrder || 'C'} onChange={(e) => this.changeSetting({ dummettOrder: e.target.value })} options={[{ label: 'A 南', value: 'A' }, { label: 'B 东', value: 'B' }, { label: 'C 西', value: 'C' }]} />
						)} />
					) : null}
				</XQSettingGroup>
			</>
		);
	},

	renderSettingsCalc(s, caps, isTarot){
		return (
			<>
				<XQSettingGroup title="断事">
					<XQSettingRow label="是或否怎么判" hint="在右栏「定局」里看结果。" control={this.verdictSelect()} />
					<XQSettingRow label="精华牌怎么算" hint="把所有牌的数字加起来，归到一张大牌。两种算法只差愚者算零还是算二十二。" control={this.quintSwitch()} />
					<XQSettingRow label="时间怎么算" hint="用牌推事情大概多久会有动静。" control={this.timingSelect()} />
					{s.timingMethod === 'major_number' ? <XQSettingRow label="时间的单位" control={this.timingUnitSwitch()} /> : null}
				</XQSettingGroup>
				{caps.ook ? (
					<XQSettingGroup title="开钥">
						<XQSettingRow label="宫廷牌数几张" disabled={s.spreadType !== 'opening_of_key'} hint={s.spreadType !== 'opening_of_key' ? '只在开钥牌阵里用。' : (s.ookTable === 'sephira' ? '国王二，王后三，骑士六，侍从九。' : '宫廷牌一律数四，侍从数七。')} control={(
							<XQSegmented disabled={s.spreadType !== 'opening_of_key'} value={s.ookTable || 'standard'} onChange={(e) => this.changeSetting({ ookTable: e.target.value })} options={[{ label: '通行', value: 'standard' }, { label: '按生命树', value: 'sephira' }]} />
						)} />
					</XQSettingGroup>
				) : null}
				{isTarot ? (
					<XQSettingGroup title="生命牌">
						<XQSettingRow stacked label="生日" hint="算出人格牌、灵魂牌；填了年份，再算那一年的流年牌。" control={this.renderBirthInputs()} />
					</XQSettingGroup>
				) : null}
			</>
		);
	},

	// 下面四个控件右栏「定局」里也摆一份:改哪边都一样
	verdictSelect(){
		return (
			<Select value={this.state.verdictMode} onChange={(v) => this.changeVerdictMode(v)} aria-label="是或否怎么判">
				{YESNO_GROUPS.map((g) => (
					<OptGroup label={g.label} key={g.label}>{g.items.map((m) => (<Option value={m} key={m}>{YESNO_MODE_LABEL[m]}</Option>))}</OptGroup>
				))}
			</Select>
		);
	},
	quintSwitch(){
		return <XQSegmented value={this.state.quintMode || 'standard'} onChange={(e) => this.changeSetting({ quintMode: e.target.value })} options={[{ label: '通行', value: 'standard' }, { label: '愚人廿二', value: 'fool22' }]} aria-label="精华牌怎么算" />;
	},
	timingSelect(){
		return (
			<Select value={this.state.timingMethod || 'suit_unit'} onChange={(v) => this.changeSetting({ timingMethod: v })} aria-label="时间怎么算">
				{TIMING_METHODS.map((m) => (<Option value={m} key={m}>{TIMING_METHOD_LABEL[m]}</Option>))}
			</Select>
		);
	},
	timingUnitSwitch(){
		return <XQSegmented value={this.state.timingUnit || '周'} onChange={(e) => this.changeSetting({ timingUnit: e.target.value })} options={[{ label: '天', value: '天' }, { label: '周', value: '周' }, { label: '月', value: '月' }]} aria-label="时间的单位" />;
	},
	renderBirthInputs(){
		const b = this.state.birth;
		const set = (patch) => this.changeSetting({ birth: { ...b, ...patch } });
		return (
			<div className="trt-birth" role="group" aria-label="生日">
				<label><span>年</span><XQInputNumber value={b.year} onChange={(v) => set({ year: v })} aria-label="出生年" /></label>
				<label><span>月</span><XQInputNumber min={1} max={12} value={b.month} onChange={(v) => set({ month: v })} aria-label="出生月" /></label>
				<label><span>日</span><XQInputNumber min={1} max={31} value={b.day} onChange={(v) => set({ day: v })} aria-label="出生日" /></label>
				<label><span>看哪一年</span><XQInputNumber value={b.refYear} onChange={(v) => set({ refYear: v })} aria-label="看哪一年" /></label>
			</div>
		);
	},
};
