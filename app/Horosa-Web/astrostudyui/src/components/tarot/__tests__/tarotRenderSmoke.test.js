// TP10 渲染冒烟(jsdom 真渲染,替代 live preview 的可复跑实证):
// 开场 / 洗牌翻牌 / 中栏牌阵与开钥 / 右栏全页签 / 单牌详情 / 更多设置,逐项断言「真渲染不抛且出关键文字」。
// 病灶类型:本轮新增的渲染分支若在真实 React 树里炸(缺 import/空值穿透/位义字段缺失),引擎测试一律拦不住。
import React from 'react';
import ReactDOM from 'react-dom';
import TarotMain from '../TarotMain';
import { buildReading } from '../engine/reading';
import { getDeckCards } from '../engine/deckRegistry';
import { clarifier } from '../engine/verdict';
import { shuffledDeck } from '../stage/handPick';
import { changedMoreKeys } from '../main/settings';
import { loadModuleAISnapshot, saveModuleAISnapshot } from '../../../utils/moduleAiSnapshot';

jest.setTimeout(60000);

// jsdom 无 matchMedia(antd 栅格的 responsiveObserve 首屏即调用)——补最小 polyfill,否则 mount 阶段即抛。
if(!window.matchMedia){
	window.matchMedia = (query) => ({
		matches: false, media: query, onchange: null,
		addListener: () => {}, removeListener: () => {},
		addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
	});
}

let container;
let inst;

function mount(props){
	container = document.createElement('div');
	document.body.appendChild(container);
	inst = ReactDOM.render(<TarotMain height={800} fields={{}} {...(props || {})} />, container);
	return inst;
}
function unmount(){
	if(container){ ReactDOM.unmountComponentAtNode(container); container.remove(); container = null; }
	inst = null;
}
// setState 后同步走一次 render(React 17 在非事件回调里的 setState 是同步刷新的)
function set(patch){
	ReactDOM.unstable_batchedUpdates(() => { inst.setState(patch); });
}
const text = () => container.textContent || '';
const all = () => document.body.textContent || '';
const button = (label) => Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').replace(/\s/g, '') === label);
const click = (node) => ReactDOM.unstable_batchedUpdates(() => { node.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

afterEach(() => unmount());

describe('塔罗渲染冒烟 · 先问再抽', () => {
	afterEach(() => { jest.useRealTimers(); });

	test('打开页面不自动抽牌:停在开场,没有盘;上一局留给 AI 的快照一并清掉', () => {
		saveModuleAISnapshot('tarot', '上次那一局');
		mount();
		expect(inst.state.reading).toBeNull();
		expect(text()).toContain('想好一件事，再洗牌');
		expect(text()).toContain('尚未抽牌');
		expect(inst.getQuickDockConfig().hasResult).toBe(false);
		const left = loadModuleAISnapshot('tarot');
		expect(left ? left.content || '' : '').not.toContain('上次那一局');
	});

	test('洗牌 → 牌扣着发出来 → 点一张翻一张 → 全翻开才有末尾的「综合」;再点看这张牌，能返回', () => {
		jest.useFakeTimers();
		mount();
		set({ spreadType: 'three' });
		click(button('洗牌'));
		expect(inst.state.reading.draws.length).toBe(3);   // 结果当场就有:快捷栏与 AI 助手抽完立刻读得到
		expect(inst.state.phase).toBe('shuffle');
		ReactDOM.unstable_batchedUpdates(() => { jest.advanceTimersByTime(1500); });
		expect(inst.state.phase).toBe('');
		const cards = () => Array.from(container.querySelectorAll('.trt-table .trt-card'));
		expect(cards().length).toBe(3);
		expect(cards().some((c) => c.classList.contains('is-open'))).toBe(false);
		const first = inst.cardLabel(inst.state.reading.draws[0].card);
		expect(text()).not.toContain(first);   // 没翻开的牌不许在别处露名字
		click(cards()[0]);
		expect(cards()[0].classList.contains('is-open')).toBe(true);
		expect(text()).toContain(first);
		expect(container.querySelector('.trt-whole')).toBeNull();
		set({ rightPanelTab: 'verdict' });
		expect(text()).toContain('牌还没翻完');
		click(button('全部翻开'));
		expect(cards().every((c) => c.classList.contains('is-open'))).toBe(true);
		set({ rightPanelTab: 'overview' });
		expect(container.querySelector('.trt-whole')).not.toBeNull();
		click(cards()[1]);
		expect(inst.state.detailCard).toBe(inst.state.reading.draws[1].card);
		expect(text()).toContain('正着和倒着');
		click(button('返回'));
		expect(inst.state.detailCard).toBeNull();
	});

	test('「直接全部翻开」打开后抽完就是正面;存过的一局也直接翻开着', () => {
		jest.useFakeTimers();
		mount();
		set({ autoReveal: true });
		inst.drawCards();
		ReactDOM.unstable_batchedUpdates(() => { jest.advanceTimersByTime(1500); });
		expect(inst.allFaceUp()).toBe(true);
	});

	test('问别的事:收起这一局回到开场', () => {
		mount();
		inst.applyRecompute('smoke-again');
		set({ question: '去还是留' });
		inst.askAgain();
		expect(inst.state.reading).toBeNull();
		expect(inst.state.question).toBe('');
		expect(text()).toContain('想好一件事，再洗牌');
	});

	test('摊开来自己挑:挑够张数就成阵，拿到的就是点的那几张(次序与正逆照洗好的那副)', () => {
		mount();
		set({ spreadType: 'three', seedMode: 'hand', useReversals: true });
		inst.drawCards();
		expect(inst.state.phase).toBe('fan');
		const deck = inst.state.fan.cards;
		expect(container.querySelectorAll('.trt-pick-card').length).toBe(deck.length);
		expect(new Set(deck.map((c) => c.id)).size).toBe(78);
		[40, 3, 77].forEach((i) => { click(container.querySelectorAll('.trt-pick-card')[i]); });
		expect(inst.state.fan).toBeNull();
		expect(inst.state.reading.draws.map((d) => [d.card.id, d.isReversed])).toEqual([40, 3, 77].map((i) => [deck[i].id, deck[i].reversed]));
		expect(inst.state.reading.manual).toBe(true);
	});

	test('摊开的那副牌与用同一个种子直接抽是同一个次序(洗牌只有一份)', () => {
		const settings = { reversals: true, sig: { mode: 'manual', manualId: 'cups_queen' } };
		const fan = shuffledDeck('rws', 'three', 'same-seed', settings);
		const r = buildReading('rws', 'three', 'same-seed', settings);
		expect(fan.length).toBe(77);   // 代表自己的那张先拿出来
		expect(fan.slice(0, 3).map((c) => [c.id, c.reversed])).toEqual(r.draws.map((d) => [d.card.id, d.isReversed]));
	});
});

describe('塔罗渲染冒烟 · 中栏三分支', () => {
	test('几何分支:凯尔特十字真渲染出牌位标签与横置徽章', () => {
		mount();
		set({ spreadType: 'celtic', useReversals: true });
		inst.applyRecompute('smoke-celtic');
		expect(text()).toContain('凯尔特十字');
		expect(text()).toContain('环绕(现状)');
		expect(text()).toContain('横置'); // 交叉牌第三态在真实牌面上出现
	});

	test('矩阵分支:22 张英雄阵渲染出行列标签与全部 22 位', () => {
		mount();
		set({ spreadType: 'hero22' });
		inst.applyRecompute('smoke-hero22');
		const t = text();
		expect(t).toContain('英雄×四中心');
		expect(t).toContain('内在障碍'); // 列标签
		expect(t).toContain('性/创造'); // 行标签
		expect(inst.state.reading.draws.length).toBe(22);
	});

	test('大牌子集阵:因果七杯渲染出图钥(不入抽)与七位', () => {
		mount();
		set({ spreadType: 'causal7' });
		inst.applyRecompute('smoke-causal7');
		const t = text();
		expect(t).toContain('图钥(不入抽)');
		expect(t).toContain('蛇杯(性与创造)');
		expect(inst.state.reading.draws.every((d) => d.card.arcana === 'major')).toBe(true);
	});

	test('开钥分堆视图:金色黎明+指示牌 → 五操作分区渲染', () => {
		mount();
		set({ deckId: 'golden_dawn', spreadType: 'opening_of_key', sig: { mode: 'manual', manualId: 'wands_king' } });
		inst.applyRecompute('smoke-ook');
		const t = text();
		expect(t).toContain('黄道十二宫');
		expect(t).toContain('代表你的牌');
		expect(container.querySelectorAll('.trt-ook section').length).toBe(5);
		expect(container.querySelectorAll('.trt-ook-card.is-sig').length).toBe(4);   // 四步各从代表自己的牌数起
	});
});

describe('塔罗渲染冒烟 · 右栏全页签', () => {
	test('八个页签逐个切换真渲染:总览 / 牌位 / 牌义 / 综合 / 对读 / 定局 / 生命牌 / 日课', () => {
		mount();
		// 生日算出来的牌要填齐生日才出,故先给生日(顺带实证人格 / 灵魂牌计算链在真实渲染里通)
		set({ spreadType: 'three', useDignities: true, showCorrespondences: true, showCutCard: true, showBottomCard: true, birth: { year: 1990, month: 6, day: 15, refYear: 2026 } });
		inst.applyRecompute('smoke-tabs');
		const expects = {
			overview: ['已过去或正在消退的影响', '切牌', '牌底牌'],
			positions: ['位置', '正逆', '含义', '已过去或正在消退的影响'],
			meanings: ['对应', '关键义'],
			synthesis: ['花色分布', '权杖', '元素', '大牌占比', '极性'],
			pairs: ['方位法则'],
			verdict: ['Yes / No', '计时', '精华牌', '牌间关系', '计数链', '抽一张澄清牌'],
			birthcards: ['人格牌', '灵魂牌', '2026 流年牌'],
			daily: ['今日牌', '抽今日牌', '日志与统计'],
		};
		Object.keys(expects).forEach((tab) => {
			set({ rightPanelTab: tab });
			expects[tab].forEach((word) => { expect(`${tab}:${word}:${text().includes(word)}`).toBe(`${tab}:${word}:true`); });
		});
	});

	test('日课:按一下真随机抽定今日牌,当天再看还是那张;牌位 / 牌义总表带英文名', () => {
		mount();
		localStorage.removeItem('horosa.tarot.dailyDraw');
		set({ spreadType: 'three', rightPanelTab: 'daily' });
		inst.applyRecompute('smoke-daily');
		click(button('抽今日牌'));
		const seed = JSON.parse(localStorage.getItem('horosa.tarot.dailyDraw')).seeds.rws;
		expect(seed.length).toBeGreaterThan(8);
		expect(text()).toContain('向上一层');
		set({ rightPanelTab: 'overview' });
		set({ rightPanelTab: 'daily' });
		expect(JSON.parse(localStorage.getItem('horosa.tarot.dailyDraw')).seeds.rws).toBe(seed);
		['positions', 'meanings'].forEach((tab) => {
			set({ rightPanelTab: tab });
			const sheet = container.querySelector('.ant-tabs-tabpane-active .trt-sheet');   // 收起的页签留在页面里,只看眼前这一页
			expect(sheet.querySelectorAll('tbody tr').length).toBe(3);
			inst.state.reading.draws.forEach((d) => { expect(sheet.textContent).toContain(inst.cardEn(d.card)); });
		});
	});

	test('开钥页签可达(RIGHT_TABS 曾漏登记致点不进去)', () => {
		mount();
		set({ deckId: 'thoth', spreadType: 'opening_of_key', sig: { mode: 'manual', manualId: 'cups_queen' } });
		inst.applyRecompute('smoke-ooktab');
		set({ rightPanelTab: 'ook' });
		expect(inst.state.rightPanelTab).toBe('ook'); // 守卫不再把它打回第一页
		expect(text()).toContain('两头配对');
	});

	test('定局页:换算时间的方法,整段跟着变', () => {
		mount();
		set({ spreadType: 'celtic', rightPanelTab: 'verdict', timingMethod: 'decan_full' });
		inst.applyRecompute('smoke-verdict');
		const t = text();
		expect(t).toContain('计时');
		expect(t).toContain('旬窗'); // 旬星全谱法真产出
		expect(t).toContain('精华牌');
	});

	test('再翻一张:翻的是洗好那副牌里接下来的一张,不是固定哪张', () => {
		mount();
		set({ spreadType: 'three', rightPanelTab: 'verdict', clarifierShown: true });
		const seen = new Set();
		['c1', 'c2', 'c3', 'c4', 'c5'].forEach((seed) => {
			inst.applyRecompute(seed);
			const next = inst.state.reading.restIds[0];
			expect(clarifier(inst.state.reading.draws, getDeckCards('rws'), inst.state.reading.restIds).id).toBe(next);
			seen.add(next);
		});
		expect(seen.size).toBeGreaterThan(1);
	});

	test('雷诺曼牌组:「组合读法」页出现,没有对读 / 定局 / 生命牌 / 日课', () => {
		mount();
		set({ deckId: 'lenormand', spreadType: 'grand_tableau', rightPanelTab: 'lenormand' });
		inst.applyRecompute('smoke-lenormand');
		expect(text()).toContain('牌落在哪一宫');
		expect(container.querySelectorAll('.trt-houses li').length).toBe(36);
		const tabs = Array.from(container.querySelectorAll('[role="tab"]')).map((n) => n.textContent);
		expect(tabs).toEqual(['总览', '牌位', '牌义', '综合', '组合读法']);
	});
});

describe('塔罗渲染冒烟 · 详情面板与设置项', () => {
	test('单牌详情:在右栏里打开,各段都在(正逆 / 几套牌义 / 对应 / 问自己 / 我自己的理解)', () => {
		mount();
		inst.applyRecompute('smoke-detail');
		set({ detailCard: getDeckCards('rws').find((c) => c.sid === 'the_star') });
		const panel = container.querySelector('.trt-detail');
		expect(panel).not.toBeNull();
		['正着和倒着', '分事来看', '可以问问自己', '倒着的时候怎么看', '别的几套牌义', 'Waite 1911', '画面里有什么', '对应', '占象', '我自己的理解'].forEach((word) => {
			expect(`${word}:${panel.textContent.includes(word)}`).toBe(`${word}:true`);
		});
	});

	test('更多设置四页真渲染;改一项记一项,恢复默认全部回去', () => {
		mount();
		set({ spreadType: 'celtic', useReversals: true, showCorrespondences: true, useDignities: true, settingsOpen: true });
		const words = {
			draw: ['直接全部翻开', '逆位怎么来', '横压的那张只读正位', '加一张空白牌', '切牌', '牌底那张', '大牌上再盖一张小牌', '代表自己的牌'],
			read: ['用哪套牌义', '逆位怎么读'],
			corr: ['把对应写全', '字母与路径按哪一派', '宫廷牌的元素', '宫廷牌的星座', '权杖归风、宝剑归火'],
			calc: ['是或否怎么判', '精华牌怎么算', '时间怎么算', '生日'],
		};
		Object.keys(words).forEach((tab) => {
			set({ settingsTab: tab });
			words[tab].forEach((w) => { expect(`${tab}:${w}:${all().includes(w)}`).toBe(`${tab}:${w}:true`); });
		});
		// 韦特这副牌缺省不写全对应、不看左右强弱:上面打开的两项各算一项
		expect(changedMoreKeys(inst.state).sort()).toEqual(['showCorrespondences', 'useDignities']);
		inst.changeSetting({ timingMethod: 'decan_full' });
		expect(changedMoreKeys(inst.state).sort()).toEqual(['showCorrespondences', 'timingMethod', 'useDignities']);
		expect(text()).toContain('改过 3 项');
		inst.resetMore();
		expect(changedMoreKeys(inst.state)).toEqual([]);
		set({ settingsOpen: false });
	});

	test('数字度轨切换后牌义页出「第N度」;马赛牌组切入自动吸附该轨', () => {
		mount();
		set({ meaningSystem: 'degrees', rightPanelTab: 'overview', spreadType: 'three' });
		inst.applyRecompute('smoke-degrees');
		expect(text()).toMatch(/第\d度|使者|学徒|内化掌握/);
		inst.changeDeck('tdm');
		expect(inst.state.meaningSystem).toBe('degrees');
	});
});

describe('塔罗渲染冒烟 · 实体牌录入', () => {
	test('自己抽好了逐张报:按位选牌(三张阵三行、可勾逆位);单张逆位占卜有「再翻一张」;开钥给说明不给选牌的格子', () => {
		mount();
		set({ deckId: 'rws', spreadType: 'three', useReversals: true, seedMode: 'physical' });
		expect(container.querySelectorAll('.trt-report-row').length).toBe(3);
		expect(text()).toContain('把抽到的牌报上来');
		expect(container.querySelectorAll('.trt-report-row .ant-checkbox').length).toBe(3);
		set({ spreadType: 'first_reversal' });
		expect(text()).toContain('再翻一张');
		set({ deckId: 'golden_dawn', spreadType: 'opening_of_key' });
		expect(container.querySelectorAll('.trt-report-row').length).toBe(0);
		expect(text()).toContain('报不全');
	});
});
