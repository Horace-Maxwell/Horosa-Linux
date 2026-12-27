// 六爻页 · 梅花盘的数据面:切盘式不动卦、起卦记录随卦存、换卦清手选与见闻、设置只在亲手改时落盘、事盘往返、旧事盘不受影响。
import GuaZhanMain from '../GuaZhanMain';
import { setGlobalStore } from '../../../utils/storageutil';
import { GUAZHAN_PAGE_SETTINGS } from '../main/pageSettings';
import { MEIHUA_PAGE_SETTINGS } from '../../gua/meihua/settings';
import { freshMeihuaState } from '../../gua/meihua/state';
import { buildTimeGua } from '../main/gua';
import { buildGuaSnapshotText } from '../main/snapshot';

// 2024-02-06 巳时:立春已过、还没到正月初一(断网时的农历写法)
const OFFLINE = { year: '甲辰', yearJieqi: '甲辰', yearGanZi: '甲辰', yearGZByLunar: '癸卯', monthGanZi: '丙寅', dayGanZi: '戊戌', time: '丁巳', monthInt: 12, dayInt: 27, leap: false };

function makeInst(nongli = OFFLINE){
	const inst = new GuaZhanMain({ fields: null, dispatch: ()=>{} });
	inst.setState = (st, cb)=>{
		const prevState = inst.state;
		const patch = typeof st === 'function' ? st(inst.state) : st;
		if(patch){
			inst.state = { ...inst.state, ...patch };
			inst.componentDidUpdate({ fields: null }, prevState);
		}
		if(cb){ cb(); }
	};
	inst.requestNongli = (f, cb)=>{ inst.setState({ nongli }, cb); };
	inst.requestGuaDesc = ()=>{};
	inst.genFields = ()=>({});
	return inst;
}
const yaoKey = (inst)=>inst.state.yao.map((y)=>`${y.value}${y.change ? '*' : ''}`).join('');
const caseStore = (cid, seq, gua)=>({ user: { caseApplySeq: seq, appliedCaseCid: cid, currentCase: {
	cid: { value: cid }, updateTime: { value: `t-${cid}` }, sourceModule: { value: 'guazhan' }, caseType: { value: 'liuyao' },
	payload: { value: JSON.stringify({ gua }) } } } });

beforeEach(()=>{ window.localStorage.clear(); });
afterEach(()=>{ setGlobalStore({}); window.localStorage.clear(); });

describe('切盘式', ()=>{
	test('🔴 来回切:六爻、动爻、干支、起卦记录一字不动;盘式记到本机', ()=>{
		const inst = makeInst();
		inst.castMeihua('baoshu', { nums: [8, 3] });
		const before = { yao: inst.state.yao, nongli: inst.state.nongli, cast: inst.state.cast, currentGua: inst.state.currentGua, origin: inst.state.guaOrigin };
		inst.setBoardMode('meihua');
		expect(inst.state.meihua.board).toBe('meihua');
		expect(GUAZHAN_PAGE_SETTINGS.load().boardMode).toBe('meihua');
		inst.setBoardMode('liuyao');
		expect({ yao: inst.state.yao, nongli: inst.state.nongli, cast: inst.state.cast, currentGua: inst.state.currentGua, origin: inst.state.guaOrigin }).toEqual(before);
		inst.setBoardMode('没有这种');
		expect(inst.state.meihua.board).toBe('liuyao');
	});
});

describe('梅花起法', ()=>{
	test('报数、物数、字占、端法、丈尺、加数各起得出;起卦记录带演算、时辰与填的东西', ()=>{
		const inst = makeInst();
		const cases = [
			['baoshu', { nums: [8, 3] }], ['wushu', { count: 7 }], ['shengyin', { count: 3 }], ['zizhan', { text: '今日动静如何', tones: ['平', '入', '去', '去', '平', '平'] }],
			['zhangchi', { zhang: 2, chi: 3 }], ['chicun', { chi: 5, cun: 4 }], ['duanfa', { wu: '乾', fang: '东南', thing: '老人' }], ['jiashu', { extra: 4, extraLabel: '王姓' }],
		];
		cases.forEach(([fa, input])=>{
			expect(`${fa}:${inst.castMeihua(fa, input)}`).toBe(`${fa}:true`);
			expect(inst.state.cast).toMatchObject({ fa, shi: 6 });
			expect(inst.state.cast.steps.length).toBeGreaterThan(1);
			expect(inst.state.yao.filter((y)=>y.change)).toHaveLength(1);
			const a = inst.getMeihuaAnalysis();
			expect(a.cast.fa).toBe(fa);
			expect(a.dong.by).toBe('single');
		});
		expect(inst.state.cast.input).toEqual({ extra: 4, extraLabel: '王姓' });
	});
	test('填得不够:不起卦、眼前的卦不动', ()=>{
		const inst = makeInst();
		inst.castMeihua('baoshu', { nums: [8, 3] });
		const before = yaoKey(inst);
		expect(inst.castMeihua('baoshu', { nums: [] })).toBe(false);
		expect(inst.castMeihua('zizhan', { text: '天下太平' })).toBe(false);   // 四字要平仄
		expect(yaoKey(inst)).toBe(before);
	});
	test('换了一卦:手选动爻与当时见闻清掉,看成哪一占、坐站走、取法留着', ()=>{
		const inst = makeInst();
		inst.castMeihua('baoshu', { nums: [8, 3] });
		inst.setMeihuaPick(2); inst.setMeihuaTopic('jiaoyi'); inst.setMeihuaPosture('zuo');
		inst.setMeihuaYing([{ kind: '人事', gua: '乾', note: '老人经过' }]);
		expect(inst.getMeihuaAnalysis().dong).toMatchObject({ by: 'pick', pos: 2 });
		inst.castMeihua('baoshu', { nums: [1, 1] });
		expect(inst.state.meihua).toMatchObject({ pick: null, ying: [], topic: 'jiaoyi', posture: 'zuo' });
	});
});

describe('设置', ()=>{
	test('梅花取法只在亲手改时落盘,眼前的卦当场跟着变', ()=>{
		const inst = makeInst();
		inst.castMeihua('baoshu', { nums: [8, 3] });
		const ti = inst.getMeihuaAnalysis().ti.gua;
		inst.changeMeihuaSetting('tiRule', 'dong');
		expect(MEIHUA_PAGE_SETTINGS.load().tiRule).toBe('dong');
		expect(inst.getMeihuaAnalysis().rows[0].gua).toBe(ti);
		inst.changeMeihuaSetting('没有这项', 1);
		inst.resetMeihuaSettings();
		expect(inst.state.meihua.settings.tiRule).toBe('jing');
		expect(MEIHUA_PAGE_SETTINGS.load().tiRule).toBe('jing');
	});
	test('时间起卦换年:正月初一与立春在两个节点之间起出不同的卦;改了当场重起;摇来的卦不动', ()=>{
		const inst = makeInst();
		inst.setState({ nongli: OFFLINE });
		inst.genTimeGua();
		expect(inst.state.cast.fa).toBe('time');
		const lichun = yaoKey(inst);
		expect(lichun).toBe(buildTimeGua(OFFLINE).yao.map((y)=>`${y.value}${y.change ? '*' : ''}`).join(''));
		inst.changeTimeCastOption('timeYear', 'lunar');
		expect(yaoKey(inst)).not.toBe(lichun);
		// 无头重算读同一份本机设置
		expect(buildTimeGua(OFFLINE).yao.map((y)=>`${y.value}${y.change ? '*' : ''}`).join('')).toBe(yaoKey(inst));
		inst.castMeihua('baoshu', { nums: [8, 3] });
		const cast = yaoKey(inst);
		inst.changeTimeCastOption('timeYear', 'lichun');
		expect(yaoKey(inst)).toBe(cast);
	});
	test('要填东西的起法不记,重开回到上一次记住的', ()=>{
		const inst = makeInst();
		inst.setCastFa('yarrow'); inst.setCastFa('zizhan');
		expect(inst.state.castFa).toBe('zizhan');
		expect(GUAZHAN_PAGE_SETTINGS.load().castFa).toBe('yarrow');
	});
});

describe('事盘', ()=>{
	const old = { yao: [1, 0, 1, 1, 0, 1].map((v, i)=>({ value: v, change: i === 3 })), currentGua: 5, guaOrigin: 'cast', nongli: { dayGanZi: '甲子', monthGanZi: '丙寅', time: '丙寅' } };
	test('🔴 存什么、取回什么:起卦记录与梅花那一份往返不变', ()=>{
		const inst = makeInst();
		inst.castMeihua('duanfa', { wu: '乾', fang: '东南', thing: '老人' });
		inst.setBoardMode('meihua'); inst.setMeihuaTopic('jibing'); inst.setMeihuaPosture('xing');
		const gua = JSON.parse(JSON.stringify({ yao: inst.state.yao, currentGua: inst.state.currentGua, guaOrigin: inst.state.guaOrigin, nongli: inst.state.nongli, cast: inst.state.cast, meihua: inst.state.meihua }));
		const b = makeInst();
		setGlobalStore(caseStore('c-mh', 1, gua));
		b.restoreFromCurrentCase(true);
		expect(b.state.cast).toEqual(inst.state.cast);
		expect(b.state.meihua).toEqual(inst.state.meihua);
		expect(b.getMeihuaAnalysis()).toEqual(inst.getMeihuaAnalysis());
	});
	test('旧事盘没有这两份:回六爻盘 + 出厂取法,不沿用本机后来改的,也不写回本机;没记起法的不编', ()=>{
		MEIHUA_PAGE_SETTINGS.save({ tiRule: 'dong' }); GUAZHAN_PAGE_SETTINGS.save({ boardMode: 'meihua' });
		const inst = makeInst();
		expect(inst.state.meihua.board).toBe('meihua');
		setGlobalStore(caseStore('c-old', 1, old));
		inst.restoreFromCurrentCase(true);
		expect(inst.state.cast).toBeNull();
		expect(inst.state.meihua).toMatchObject({ board: 'liuyao', pick: null, settings: { tiRule: 'jing', multiDong: 'auto' } });
		expect(MEIHUA_PAGE_SETTINGS.load().tiRule).toBe('dong');
		expect(GUAZHAN_PAGE_SETTINGS.load().boardMode).toBe('meihua');
		expect(inst.getMeihuaAnalysis().cast.fa).toBeNull();
	});
	test('🔴 快照:梅花三段只加在末尾,前面各段与没有梅花数据时逐字相同;第一行写明盘式', ()=>{
		const plain = buildGuaSnapshotText({}, old);
		const at = plain.indexOf('\n[梅花体用]');
		expect(at).toBeGreaterThan(0);
		expect(plain.slice(at).match(/\[梅花[^\]]+\]/g)).toEqual(['[梅花体用]', '[梅花断语]', '[梅花应期]']);
		const mh = buildGuaSnapshotText({}, { ...old, cast: { fa: 'coins', shi: 3 }, meihua: { ...freshMeihuaState('meihua'), topic: 'shiwu', ying: [{ kind: '声音', gua: '兑', note: '有人笑' }] } });
		expect(mh.slice(0, mh.indexOf('\n[梅花体用]'))).toBe(plain.slice(0, at));
		expect(plain).toContain('当前盘式：六爻');
		expect(mh).toContain('当前盘式：梅花');
		expect(mh).toContain('起法：摇钱（先得卦）');
		expect(mh).toContain('问失物：');
		expect(mh).toContain('当时所见（声音）：兑金 有人笑');
	});
	test('六爻没齐:快照没有梅花三段', ()=>{
		expect(buildGuaSnapshotText({}, { ...old, yao: old.yao.map((y, i)=>(i === 5 ? { value: -1, change: false } : y)), currentGua: null }) || '').not.toContain('[梅花体用]');
	});
});
