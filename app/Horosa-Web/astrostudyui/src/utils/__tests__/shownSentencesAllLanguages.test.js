// 页面上由引擎现拼的句子,逐个取值译一遍:英文界面不剩汉字,日文界面每句都有译文。
// 做法:真页面 / 真引擎把各种盘跑一轮,产出的字放进页面分区,走与软件里同一个显示层(convertForDisplayNow),再看还剩什么。
// 不抽样:有限取值(六十甲子、六十四卦、九宫、各档选项)全走一遍;盘面类的用固定种子起一批。
// 收:古籍原句(EN_KEEP / SCRIPT_KEEP 类、svg 盘面字)照登,不算。
import React from 'react';
import moment from 'moment';
import ZhengChuanMain from '../../components/shusuan/ZhengChuanMain';
import HeLuoMain from '../../components/shusuan/HeLuoMain';
import CanPingMain from '../../components/shusuan/CanPingMain';
import { zcEnvOptionsFor } from '../../components/kinastro/kinastroOptions';
import { qiGuaManual } from '../../components/xiaochengtu/core/xiaochengtuQiGua';
import { buildPan, yingQiTui, tuiDao, zhengTuiText } from '../../components/xiaochengtu/core/xiaochengtuPan';
import { computeFenye, TAIYI_GONG_INFO } from '../../components/taiyi/core/taiyiDuanfa';
import { computeGeju } from '../../components/taiyi/core/taiyiGeju';
import { verdictOf, tianShi } from '../../components/gua/meihua/duan';
import { SHIBAZHAN_KEYS } from '../../components/gua/meihua/data/shibazhan';
import { Gua64 } from '../../components/gua/GuaConst';
import { analyzeLiuyao } from '../../components/gua/liuyaoFacade';
import { jianYaoSpanText } from '../../components/gua/LiuYaoConst';
import { DEFAULT_LIUYAO_SETTINGS } from '../../components/gua/liuyaoSchools';
import { roundsSummary } from '../../components/lingqian/core/lingqianCast';
import { lingqianOrdinal } from '../../components/lingqian/lingqianSnapshot';
import { wuyunOfGanzhi } from '../wuyunLiuqi';
import { COND_OPTIONS, RESULT_OPTIONS } from '../../components/verify/verifyOptions';
import { FATE_EVENT_GROUPS } from '../localdeeplearn';
import { opToText } from '../../components/ziwei/zwPatternText';
import { GE_PATTERNS } from '../../components/ziwei/data/ziweiTables';
import { runHorary, __resetHoraryMemoForTest } from '../../divination/horary/horaryEngine';
import { horaryJudgeOpts } from '../../divination/horary/horarySchools';
import { CATEGORY_DEF } from '../../divination/horary/significators';
import HoraryJudgment from '../../components/horary/HoraryJudgment';
import { runElection } from '../../divination/election/electionEngine';
import { buildMockResult } from '../../divination/election/__tests__/electionFixture';
import { personBazi, buildPersonalizedDates } from '../../components/calendar/riziEngine';
import { jianChuOf } from '../jianChu';
import { page, say, seeded, shownSentenceTests, strings } from './helpers/shownSentences';

global.React = React;   // 数算几页用经典写法,测试环境没有全局 React
jest.setTimeout(280000);
const G = [...'甲乙丙丁戊己庚辛壬癸'], Z = [...'子丑寅卯辰巳午未申酉戌亥'], GUA = [...'乾坤震巽坎离艮兑'];
const GZ60 = Array.from({ length: 60 }, (_, i)=>G[i % 10] + Z[i % 12]);
const { rnd, pick } = seeded(20261225);

function shusuan(){
	const birth = (i)=>{ const y = 1930 + (i * 7) % 90, d = `${y}-${`${1 + (i * 5) % 12}`.padStart(2, '0')}-${`${1 + (i * 11) % 28}`.padStart(2, '0')}`; return { date: { value: moment(d) }, time: { value: moment(`${d} ${`${(i * 2 + 1) % 24}`.padStart(2, '0')}:00:00`) }, gender: { value: i % 2 }, timeAlg: { value: 1 }, lon: { value: '' } }; };
	const both = (at, El, f, opts)=>['center', 'aux'].forEach((slot)=>page('shusuan', at, <El slot={slot} fields={f} opts={opts} />));
	for(let i = 0; i < 24; i += 1){
		const f = birth(i);
		['tieban', 'shaozi', 'dading', 'liuqin'].forEach((school)=>both(`正传·${school}`, ZhengChuanMain, f, { school, fatherAge: 20 + i, motherAge: 18 + i, askGz: GZ60[(i * 7) % 60] }));
		both('河洛', HeLuoMain, f, {}); both('参评', CanPingMain, f, { dayunMode: i % 2 ? 'bazi' : '' });
	}
	Z.forEach((z)=>zcEnvOptionsFor(z).forEach((e)=>both('正传·六亲', ZhengChuanMain, birth(3), { school: 'liuqin', askHourZhi: z, env: e.value })));
	both('正传·心易', ZhengChuanMain, birth(1), { school: 'xinyi', item: '父母', sound: '日', ke: '一刻', gong: '乾' });
}
function bu(){
	GUA.forEach((up)=>GUA.forEach((lo)=>[[], [1], [2], [3], [4], [5], [6]].forEach((dongYaos)=>{
		const qi = qiGuaManual({ up, lo, dongYaos }), pan = buildPan(qi);
		[1, 2, 3, 4, 6, 7, 8, 9].forEach((g)=>{
			const y = yingQiTui(pan, g); (y ? y.steps : []).forEach((s)=>{ say('cnyibu', '小成图', s.label); say('cnyibu', '小成图', s.text); }); if(y){ say('cnyibu', '小成图', y.summary); }
			const td = tuiDao(pan, g); if(td && !td.fuWei){ say('cnyibu', '小成图', zhengTuiText(td)); } if(td && td.pang){ say('cnyibu', '小成图', zhengTuiText(td.pang)); }
		});
	})));
	const ELEM = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
	const RELS = ['用生体', '体克用', '比和', '体生用', '用克体'];
	SHIBAZHAN_KEYS.forEach((topicKey)=>GUA.forEach((ti)=>GUA.forEach((yong)=>RELS.forEach((r1)=>RELS.forEach((r2)=>{
		const row = (gua, rel, key)=>({ gua, elem: ELEM[gua], rel, key });
		const v = verdictOf({ ti: { gua: ti, elem: ELEM[ti], yueZhi: '午', qi: ['旺', '衰', '平'][GUA.indexOf(yong) % 3] }, rows: [row(yong, r1, 'yong'), row(ti, r2, 'hu1'), row(yong, r1, 'hu2'), row(ti, r2, 'bian')], topicKey, trigs: [ti, yong, ti, yong] });
		say('guazhan', '梅花', v.title); if(!v.tianshi){ (v.lines || []).forEach((l)=>say('guazhan', '梅花', l)); }   // 问天时那几句是原书原话,照登
	})))));
	Z.forEach((z)=>GUA.forEach((a)=>GUA.forEach((b)=>{ const t = tianShi([a, b, a, b], z); say('guazhan', '梅花天时', t.title); })));
	for(let i = 0; i < 400; i += 1){
		const gz = ()=>GZ60[Math.floor(rnd() * 60)], [y, m, d, h] = [gz(), gz(), gz(), gz()], mv = [1, 2, 3, 4, 5, 6].filter(()=>rnd() < 0.3);
		const a = analyzeLiuyao(Gua64[i % 64], mv, { dayGan: d[0], dayZhi: d[1], monthGan: m[0], monthZhi: m[1], monthNum: ((Z.indexOf(m[1]) + 10) % 12) + 1, yearGan: y[0], yearZhi: y[1], hourZhi: h[1], jieqiName: '冬至', askType: i % 2 ? 'weather_rain' : 'weather_sun' }, { ...DEFAULT_LIUYAO_SETTINGS, tianshiSchool: 'ancient' });
		say('guazhan', '六爻·间爻', jianYaoSpanText(a.shiPos || i % 6 + 1, a.yingPos || (i + 3) % 6 + 1)); (a.jianYao || []).forEach((r)=>r.tags.forEach((x)=>say('guazhan', '六爻·间爻', x)));
		strings('guazhan', '六爻·占天时', a.tianshi, /key|src|source/i);
	}
	[[1], [1, 2], [1, 2, 3]].forEach((rs)=>['', '圣圣', '笑圣'].forEach((t)=>say('cnyibu', '灵签', roundsSummary(rs.map((no)=>({ no: no * 11, throws: [...t].map((c)=>(c === '圣' ? 'sheng' : 'xiao')) })), lingqianOrdinal))));
}
function taiyi(){
	const POS = [...'子丑艮寅卯辰巽巳午未坤申酉戌乾亥'];
	Object.keys(TAIYI_GONG_INFO).forEach((n)=>POS.forEach((sf)=>{
		const f = computeFenye({ taiyiNum: Number(n), sf });
		if(f && f.taiyi){ const t = f.taiyi, s = f.shiji; say('taiyi', '分野', `太乙临${t.gong}${t.gua}·${t.zhou}(${t.men}·${t.qi})·${t.omen}${s ? `；始击临${s.gong}${s.gua}·${s.zhou}` : ''}`); }
	}));
	for(let i = 0; i < 1200; i += 1){
		(computeGeju({ taiyiPalace: pick(POS), taiyiNum: 1 + (i % 9), skyeyes: pick(POS), sf: pick(POS), homeGeneralPalace: pick(POS), awayGeneralPalace: pick(POS), homeVGenPalace: pick(POS), awayVGenPalace: pick(POS) }) || []).forEach((g)=>{ say('taiyi', '格局', g.name); say('taiyi', '格局', g.text); });
	}
}
function facts(){
	COND_OPTIONS.concat(RESULT_OPTIONS).forEach((o)=>{ if(o.userText){ return; } const s = o.tech === 'ziwei' || o.tech === 'guolao' ? `${o.tech} verify` : 'verify'; say(s, '验证·选项', o.label); say(s, '验证·选项', o.text); });
	FATE_EVENT_GROUPS.forEach((g)=>{ say('verify', '命主实况', g.title); Object.values(g.events).forEach((e)=>{ say('verify', '命主实况', e.label); say('verify', '命主实况', e.type === 1 ? `命主实况「${e.label}」 ≥ 1` : `命主实况「${e.label}」是「是」`); }); });
}
function ming(){
	GZ60.forEach((gz)=>{ const w = wuyunOfGanzhi(gz); ['zhongyun', 'sitian', 'zaiquan', 'zhuyun', 'keyun', 'zhuqi', 'keqi'].forEach((k)=>{ [].concat(w[k] || []).forEach((x)=>{ if(x && x.text){ say('mingother', '五运六气', x.text); } }); }); });
	const walk = (c)=>{ if(!c || typeof c !== 'object'){ return; } if(c.op){ say('ziwei', '紫微格局', opToText(c)); } Object.keys(c).forEach((k)=>walk(c[k])); };
	Object.keys(GE_PATTERNS).forEach((n)=>{ say('ziwei', '紫微格局', n); walk(GE_PATTERNS[n]); });
	Z.forEach((m)=>Z.forEach((z)=>{ const r = jianChuOf(m, z); say('jianchu dunjia', '建除', r.name); say('dunjia', '建除', `${z} 值${r.name}（${{ ji: '吉', xiong: '凶' }[r.jx] || '平'}） · 今日日值`); }));
}
// 随便换几颗星的位置,让引擎的各种断语都出现
const IDS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const SIGN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
function shaken(){
	const r = JSON.parse(JSON.stringify(buildMockResult())), c = r.chart || r;
	(c.objects || []).forEach((o)=>{ if(IDS.indexOf(o.id) < 0){ return; } const lon = rnd() * 360; o.lon = lon; o.sign = SIGN[Math.floor(lon / 30)]; o.signlon = lon % 30; o.house = `House${1 + Math.floor(rnd() * 12)}`; o.movedir = rnd() < 0.2 && o.id !== 'Sun' && o.id !== 'Moon' ? 'Retrograde' : 'Direct'; o.selfDignity = rnd() < 0.5 ? [pick(['ruler', 'exalt', 'trip', 'term', 'face', 'exile', 'fall'])] : []; });
	return r;
}
// 卜卦整页:星随机落座落宫、相位照黄经差算,各页签的内容都渲染出来
const RULER = { Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Mars', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Saturn', Pisces: 'Jupiter' };
const signAt = (lon)=>SIGN[Math.floor((((lon % 360) + 360) % 360) / 30)];
function horaryChart(){
	const asc = rnd() * 360; const at = (id, lon)=>({ id, lon: (lon + 360) % 360, sign: signAt(lon), signlon: ((lon % 30) + 30) % 30 });
	const objects = [{ ...at('Asc', asc), type: 'Angle' }, { ...at('MC', asc + 270), type: 'Angle' }]; const normalAsp = {};
	const slot = ()=>({ Applicative: [], Separative: [], Exact: [], None: [], Obvious: [] });
	const speed = { Sun: 0.98, Moon: 13.2, Mercury: 1.4, Venus: 1.1, Mars: 0.6, Jupiter: 0.08, Saturn: 0.03 };
	IDS.forEach((id)=>{ const lon = rnd() * 360; const back = id !== 'Sun' && id !== 'Moon' && rnd() < 0.25; normalAsp[id] = slot(); objects.push({ ...at(id, lon), type: 'Planet', house: `House${1 + Math.floor((((lon - asc) % 360 + 360) % 360) / 30)}`, lonspeed: back ? -speed[id] : speed[id], movedir: back ? 'Retrograde' : 'Direct', selfDignity: rnd() < 0.5 ? [pick(['ruler', 'exalt', 'trip', 'term', 'face', 'exile', 'fall'])] : [] }); });
	IDS.forEach((a)=>IDS.forEach((b)=>{ if(a === b){ return; } const d = Math.abs(((objects.find((o)=>o.id === a).lon - objects.find((o)=>o.id === b).lon) % 360 + 540) % 360 - 180); [0, 60, 90, 120, 180].forEach((asp)=>{ const orb = Math.abs(d - asp); if(orb < 7){ normalAsp[a][rnd() < 0.6 ? 'Applicative' : 'Separative'].push({ id: b, asp, orb }); } }); }));
	const houses = SIGN.map((_s, i)=>{ const h = at(`House${i + 1}`, asc + i * 30); return { ...h, ruler: RULER[h.sign], planets: [] }; });
	return { chart: { objects, houses, isDiurnal: rnd() < 0.5 }, aspects: { normalAsp }, receptions: {}, mutuals: {}, surround: null, lots: [], params: { birth: '2026-01-01' } };
}
function horaryPage(){
	Object.keys(CATEGORY_DEF).forEach((c, i)=>[0, 1].forEach((k)=>{
		__resetHoraryMemoForTest();
		const el = new HoraryJudgment({ chart: horaryChart(), category: c, schoolId: ['classical', 'modern'][k], overrides: { verdictProfile: k ? 'v2' : 'legacy', considerationsMode: ['strict', 'warn', 'soft', 'off'][(i + k) % 4] } }).render();
		[].concat(el.props.children).flat().filter(Boolean).forEach((p)=>{ if(p.props && p.props.children){ page('auxchart', `卜卦页·${p.key}`, <div>{p.props.children}</div>); } });
	}));
}
function sky(){
	const cats = Object.keys(CATEGORY_DEF);
	for(let i = 0; i < 160; i += 1){
		const r = shaken(); __resetHoraryMemoForTest(); let j = null; const hr = horaryChart();
		try{ j = runHorary(hr, cats[i % cats.length], horaryJudgeOpts(i % 2 ? 'classical' : 'modern', { verdictProfile: i % 3 ? 'v2' : 'legacy' }, null)); }catch(e){ j = null; }
		if(j && j.verdict){ (j.verdict.positive || []).concat(j.verdict.negative || [], j.verdict.conditions || []).forEach((x)=>say('auxchart', '卜卦·证词', x.text)); }
		if(j && j.theft){ (j.theft.steps || []).forEach((x)=>{ say('auxchart', '卜卦·失窃', x.label); say('auxchart', '卜卦·失窃', x.text); }); }
		if(j && j.timing){ strings('auxchart', '卜卦·应期', j.timing, /key|unit|planet|sign/i); }
		if(j && j.topic){ strings('auxchart', '卜卦·专题', j.topic, /key|planet|sign|source/i); }
		let e = null; try{ e = runElection(r, ['marriage', 'business', 'travel', 'surgery', 'building'][i % 5]); }catch(x){ e = null; }
		if(e){ ['overall', 'hard_flags', 'sections', 'topicPack', 'considerations', 'crisis', 'timing', 'recommendations'].forEach((k)=>strings('zeri auxchart', `择日·${k}`, e[k], /key|^id|planet|sign$|source|detail_md|topic$|src/i)); }
	}
}
function dates(){
	const P = (d, g)=>personBazi({ date: d, time: '10:00:00', gender: g });
	[1984, 1987, 1990, 1993, 1996, 1999, 2001, 2004].forEach((y, i)=>{
		const persons = [{ role: 'groom', name: '', gender: 1, bazi: P(`${y}-06-01`, 1) }, { role: 'bride', name: '', gender: 0, bazi: P(`${y + 1}-08-01`, 0) }];
		buildPersonalizedDates({ event: i % 2 ? 'marriage' : 'move', persons, year: 2026, topN: 40 }).list.forEach((d)=>{ (d.reasons || []).forEach((r)=>say('calendar', '日子馆', r.text)); (d.perPerson || []).forEach((p)=>(p.reasons || []).forEach((r)=>say('calendar', '日子馆', r.text))); });
	});
}

shownSentenceTests([shusuan, bu, taiyi, facts, ming, horaryPage, sky, dates], 5000);
