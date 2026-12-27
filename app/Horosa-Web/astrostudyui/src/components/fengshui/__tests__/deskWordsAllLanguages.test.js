// 十八种理气看法里能出现的每一句话:左栏的选项一项一项真按过去,再走二十四个坐向、六十年、九运,
// 把盘上、结论、全盘 / 这一宫 / 依据三处的字都收齐,逐句译:英文不剩汉字,日文每句都有译文。
// 逐个枚举,不抽样 —— 宅名「坎宅 … 离宅」只译过一个,只看一座宅看不出来。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

global.React = React;   // 左栏「房屋」里的命盘选择窗用经典写法,测试环境没有全局 React
const mockSeen = { ctrls: [], tree: null, palace: null, head: null, board: null };
jest.mock('../../xq-ui', ()=>{
	const R = require('react'); const real = jest.requireActual('../../xq-ui');
	const pick = (kind)=>(p)=>{ mockSeen.ctrls.push({ kind, label: p['aria-label'] || p.children, value: kind === 'check' ? !!p.checked : p.value, options: p.options, onChange: p.onChange }); return null; };
	const Box = (p)=>R.createElement('div', null, p.title, p.children);
	return { ...real, XQSelect: pick('select'), XQSegmented: pick('seg'), XQCheckbox: pick('check'), XQInputNumber: ()=>null, XQSideSection: Box, XQPopover: (p)=>R.createElement('div', null, p.content), XQButton: ()=>null };
});
jest.mock('../desk/ReadingPanel', ()=>(p)=>{ mockSeen.tree = p.tree; mockSeen.palace = p.palace; return null; });
jest.mock('../desk/Headline', ()=>(p)=>{ mockSeen.head = p.head; return null; });
jest.mock('../desk/HouseSection', ()=>()=>null);
jest.mock('../desk/ExportMenu', ()=>()=>null);
jest.mock('../desk/BoardStage', ()=>({ ...jest.requireActual('../desk/BoardStage'), __esModule: true, default: (p)=>{ mockSeen.board = p.data; return null; }, FreeStage: ()=>null }));

import LiqiWorkspace from '../LiqiWorkspace';
import { FsCard, FsRow, FsQuote } from '../desk/reading';
import { say } from '../desk/sayText';
import { normalizeDesk } from '../desk/houseModel';
import { METHOD_KEYS } from '../desk/methods';
import { YONGSHI_ALL } from '../zeriDeep';
import { SHAN_ORDER } from '../fengshuiData';
import * as BAGUA from '../baguaData';
import { computeRankShift, computeTiming, namePositionRelation, featureJudgment, composeHexagram, FEATURE_RULES } from '../baguaCore';
import { HARM_MAP, PALACE_FAMILY, REMEDY_LIB, DT, harmForMarker } from '../naqiRules';
import { MARKER_TYPES, BAGUA_MARKER_TYPES, SECTORS, WIND_NUMS } from '../engine/constants';
import { FILTERS, NAQI_TIPS, NAQI_ADVICE, BAGUA_TIPS, BAGUA_METHODS, MEMBER_RULE } from '../desk/planKit';
import { dirText } from '../fengshuiGeom';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa, setKanjiBase } from '../../../utils/scriptConvert/jaConverter';
import { strayHans } from '../../../utils/__tests__/helpers/strayHans';
import { toHant, toHantClassic } from '../../../utils/scriptConvert/hantConverter';

const SM = require('../../../utils/scriptMode');
const HELP = { en: require('../../../utils/scriptConvert/en/help.json'), ja: require('../../../utils/scriptConvert/ja/help.json') };
const { setHelpTable: helpEn } = require('../../../utils/scriptConvert/enConverter');
const { setHelpTable: helpJa } = require('../../../utils/scriptConvert/jaConverter');
const HAN = /[㐀-鿿]/;
const LIQI = METHOD_KEYS.filter((k)=>k !== 'naqi' && k !== 'bagua');
const GONGS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const WORDS = new Map();   // 原句 → 在哪一法、哪一处见到
function put(t, at){ const s = `${t === undefined || t === null ? '' : t}`.trim(); if(HAN.test(s) && !WORDS.has(s)){ WORDS.set(s, at); } }
function add(t, at){ `${t === undefined || t === null ? '' : t}`.split('　').forEach((x)=>put(x, at)); }   // 解读里全角空格隔开的几句各查各的;盘上一行整行查
function walk(n, at){
	if(n === null || n === undefined || typeof n === 'boolean'){ return; }
	if(typeof n === 'string'){ add(n, at); return; }
	if(Array.isArray(n)){ n.forEach((x)=>walk(x, at)); return; }
	if(!React.isValidElement(n) || n.type === 'button' || n.type === 'svg'){ return; }
	if(n.type === FsQuote){ walk(n.props.title, at); return; }   // 古籍原句照登
	if(n.type === FsCard){ walk(n.props.title, at); }
	if(n.type === FsRow){ walk(n.props.k, at); walk(n.props.v, at); return; }
	if(typeof n.props.children !== 'function'){ walk(n.props.children, at); }
}
const face = (c, at)=>{ if(!c){ return; } (c.mains || []).forEach((m)=>{ add(m.label, at); add(m.t, at); }); add(c.main, at); add(c.sub, at); (c.lines || []).filter(Boolean).forEach((l)=>put(l.t || l, at)); };

let renders = 0;
// 画一次:收字,交回左栏这时的控件
function show(school, desk, onDesk){
	Object.assign(mockSeen, { ctrls: [], tree: null, palace: null, head: null, board: null });
	renderToStaticMarkup(<LiqiWorkspace school={school} desk={desk} onDesk={onDesk} active={false} />);
	renders += 1;
	const { ctrls, tree, palace, head, board } = mockSeen;
	if(head){ add(head.title, `${school} 结论`); add(head.lead, `${school} 结论`); (head.tags || []).forEach((t)=>add(t.t, `${school} 结论`)); if(head.more){ add(head.more.t, `${school} 结论`); } if(head.todo){ add(head.todo.label, `${school} 结论`); } }
	if(board){ face(board.center, `${school} 盘`); Object.keys(board.cells || {}).forEach((g)=>face(board.cells[g], `${school} 盘`)); (board.legend || []).forEach((l)=>add(l.t, `${school} 盘`)); }
	walk(tree, `${school} 解读`);
	if(palace){ GONGS.forEach((g)=>walk(palace(g), `${school} 这一宫`)); }
	return ctrls;
}
// 一项一项按:每个控件的每一档各按一次;按出新控件就从那一步接着按它们
function press(school, desk0){
	const known = new Set(); const queue = [[desk0, 0]];
	while(queue.length){
		const [desk, depth] = queue.shift();
		const fresh = show(school, desk, ()=>{}).map((c, i)=>[c, i]).filter(([c])=>!known.has(`${c.label}`));
		fresh.forEach(([c])=>known.add(`${c.label}`));
		fresh.forEach(([c, i])=>{
			add(typeof c.label === 'string' ? c.label : '', `${school} 选项`); (c.options || []).slice(0, 80).forEach((o)=>add(o.label, `${school} 选项`));
			const vals = c.kind === 'check' ? [!c.value] : (c.options || []).map((o)=>o.value).filter((v)=>v !== c.value);
			(vals.length > 64 ? vals.slice(0, 12) : vals).forEach((v)=>{
				let next = null;
				const again = show(school, desk, (fn)=>{ next = typeof fn === 'function' ? fn(desk) : fn; })[i];
				again.onChange(c.kind === 'check' ? { target: { checked: v } } : (c.kind === 'seg' ? { target: { value: v } } : v));
				if(!next){ return; }
				const more = show(school, next, ()=>{});
				if(depth < 3 && more.some((x)=>!known.has(`${x.label}`))){ queue.push([next, depth + 1]); }
			});
		});
	}
}

// 户型图两法:六十四卦的判词、四类象 × 八方、破局 × 八方家人、龙虎灶台四格、标记名
function plans(){
	const G = BAGUA.GUA_8.map((x)=>x.gua), at = 'bagua 解读', na = 'naqi 解读';
	Object.values(BAGUA.HEXAGRAM_TEXTS).forEach((t)=>Object.keys(t).forEach((k)=>put(t[k], at)));
	G.forEach((a)=>G.forEach((b)=>{
		put(composeHexagram(a, b).name, at); put(namePositionRelation(a, b).text, at);
		const r = computeRankShift(a, b); put(r.note, at); if(r.dir !== '平'){ put(`${r.dir} ${r.years} 年`, at); }
		const t = computeTiming(composeHexagram(a, b), { benmingGua: a, roomGua: b }); put(t.window, at); put(t.note, at);
	}));
	Object.keys(FEATURE_RULES).forEach((f)=>G.forEach((g)=>{ const j = featureJudgment(f, g); put(j.label, at); put(j.xiang, at); put(j.family, at); put(j.text, at); }));
	SECTORS.forEach((x)=>{ put(dirText(x.name), na); ['wind', 'water'].forEach((c)=>{ const h = harmForMarker(c, WIND_NUMS.has(x.num) ? 'wind' : 'water', x.num); if(h){ put(h.label, na); put(h.affect, na); } }); });
	Object.values(HARM_MAP).forEach((h)=>{ put(h.label, na); put(h.affect, na); }); Object.values(PALACE_FAMILY).forEach((x)=>put(x, na));
	Object.values(REMEDY_LIB).forEach((l)=>l.forEach((x)=>put(x, na))); Object.values(DT).forEach((x)=>{ put(x.pattern, na); put(x.text, na); });
	MARKER_TYPES.forEach((x)=>put(x.label, na)); BAGUA_MARKER_TYPES.forEach((x)=>put(x.label, at)); FILTERS.forEach((x)=>put(x.label, na));
	[...NAQI_TIPS, NAQI_ADVICE].forEach((x)=>put(x, na)); [...BAGUA_TIPS, ...BAGUA_METHODS, MEMBER_RULE].forEach((x)=>put(x, at));
}

// 看哪一天的两法:日子写死、三年里每隔十一天取一天(十二建除、二十八宿、六十甲子日都轮到),不跟着跑测试的那天走;
// 时柱、来龙、用事、坐向一起换着配
const HOURS = Array.from({ length: 60 }, (_, i)=>'甲乙丙丁戊己庚辛壬癸'[i % 10] + '子丑寅卯辰巳午未申酉戌亥'[i % 12]);
function days(school, at){
	for(let k = 0; k < 170; k += 1){
		const d = new Date(2026, 0, 1 + k * 11, 12); const md = { m: `${d.getMonth() + 1}`, d: `${d.getDate()}` };
		const params = school === 'zibai' ? { zbDate: { ...md, hour: `${(k * 5) % 24}` } }
			: { zr: { ...md, showDeep: true, hourGanZhi: HOURS[(k * 7) % 60], laiLong: SHAN_ORDER[(k * 5) % 24], yongShi: YONGSHI_ALL[k % YONGSHI_ALL.length].key, zibaiA: (k % 9) + 1, zibaiB: ((k * 4) % 9) + 1 } };
		show(school, at({ xiang: SHAN_ORDER[(k * 7) % 24], flowYear: d.getFullYear(), zhuYear: 1950 + (k % 60), zhuMale: k % 2 === 0 }, params), ()=>{});
	}
}

beforeAll(()=>{
	SM.__resetScriptModeForTest();
	plans();
	LIQI.forEach((school)=>{
		const at = (house, params)=>normalizeDesk({ house: { xiang: '午', moveYear: 2026, zhuYear: 1990, ...house }, params });
		press(school, at({}));
		const none = ()=>{};
		SHAN_ORDER.forEach((xiang, i)=>{
			for(let y = 2026; y < 2038; y += 1){ show(school, at({ xiang, flowYear: y }), none); }   // 坐山 × 太岁一轮:犯岁破 / 三煞 / 年五黄的各种凑法
			show(school, at({ xiang, deg: (SHAN_ORDER.indexOf('子') === i ? 0 : ((i - SHAN_ORDER.indexOf('子')) * 15 + 364) % 360), yun: (i % 9) + 1, zhai: i % 2 ? 'yin' : 'yang' }), none);
		});
		if(school === 'zeri' || school === 'zibai'){ days(school, at); }
		for(let y = 1984; y < 2044; y += 1){ show(school, at({ flowYear: y, zhuYear: y - 30, zhuMale: y % 2 === 0, moveYear: y }), none); }
	});
});
afterEach(()=>{ SM.__resetScriptModeForTest(); });

async function use(mode){
	SM.__resetScriptModeForTest();
	setKanjiBase(toHant, toHantClassic);
	SM.__setEnConverterForTest(toEn); SM.__setJaConverterForTest(toJa);
	helpEn(HELP.en); helpJa(HELP.ja);
	await SM.applyScriptMode(mode);
}
const TERM = /^(?:[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]+|[子丑寅卯辰巳午未申酉戌亥]{3}三[合会]|斗首五行[木火土金水])$/;   // 日文本来就这样写
const JA_KEPT = 103;   // 只减不增:多出一条就补译文;确是诀文 / 专名再改这个数

test('十八法都走到,按过的状态与收到的句子够多', ()=>{
	const by = {}; WORDS.forEach((at)=>{ const k = at.split(' ')[0]; by[k] = (by[k] || 0) + 1; });
	expect(LIQI.filter((k)=>!by[k])).toEqual([]);
	expect(renders).toBeGreaterThan(3000);
	expect(WORDS.size).toBeGreaterThan(3000);
});
test('🔴 英文:一句不剩汉字', async ()=>{
	await use(SM.UI_EN);
	// 干支后面跟着拼音的写法(丙午 Bing Wu、子 Zi)是有意留的
	const left = []; WORDS.forEach((at, s)=>{ const r = say(s); if(HAN.test(r.replace(/[㐀-鿿]{1,2} (?=[A-Z][a-z]+)/g, ''))){ left.push([s, at, r]); } });
	if(process.env.FW_OUT){ require('fs').writeFileSync(`${process.env.FW_OUT}/fw_en.json`, JSON.stringify(left, null, 1)); }
	expect(left.map(([z, at, r])=>`${at} | ${z} | ${r}`).slice(0, 40)).toEqual([]);
});
test('🔴 日文:每句都有译文', async ()=>{
	await use(SM.UI_JA);
	const { toDisplayClassic } = SM; const left = new Map();
	WORDS.forEach((at, s)=>{
		const r = say(s);
		s.replace(/\*\*/g, '').split(/[，。；：、！？（）()《》「」【】“”·／/＝=→\s—\d.°+-]+/).forEach((p)=>{
			if(p.length < 5 || TERM.test(p)){ return; }
			const k = toDisplayClassic(p);
			if(r.indexOf(k) >= 0 && !left.has(p)){ left.set(p, [p, at, s, r]); }
		});
	});
	const list = Array.from(left.values());
	const stray = []; WORDS.forEach((at, s)=>{ const r = say(s); const c = strayHans(r); if(c.length){ stray.push(`${at} | ${c.join('')} | ${r}`); } });
	if(process.env.FW_OUT){ require('fs').writeFileSync(`${process.env.FW_OUT}/fw_stray.json`, JSON.stringify(stray, null, 1)); }
	expect(stray.slice(0, 40)).toEqual([]);
	if(process.env.FW_OUT){ require('fs').writeFileSync(`${process.env.FW_OUT}/fw_ja.json`, JSON.stringify(list, null, 1)); }
	// 现代汉语的虚词还在 = 整句没译。余下照汉字显示的只剩诀文与专名(穿山七十二龙、巨门作穴窝中求 …)
	expect(list.filter(([p])=>/[的了这没把么们给从哪怎差虽刚却每]|不在|最好|可以|不是|就是/.test(p)).map(([p, at, , r])=>`${at} | ${p} | ${r}`)).toEqual([]);
	expect(list.length).toBeLessThanOrEqual(JA_KEPT);
});
