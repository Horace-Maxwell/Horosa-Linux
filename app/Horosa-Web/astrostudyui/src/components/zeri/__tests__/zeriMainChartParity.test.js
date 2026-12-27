// 择日判条件用的盘 = 主功能同一时刻、同一口径起出来的盘。
// 主功能那一侧是真跑出来的正文(夹具,来历见 helpers/mainChartFacts.js),这里逐项核对两件事:
//  ① 七家本地引擎每个时刻的盘面要项与主功能一字不差;
//  ② 每条条件判出来的「合 / 不合」,与拿主功能那张盘直接看出来的一致,每家每套口径合与不合都不少于二十个。
// 时刻里有:两年内随手抽的、同一天十二个时辰、子时前后、交节前后各十分钟、纽约夏令时切换、悉尼、公元一百与六百年。
import { FACTS, liurengScanFacts, taiyiScanFacts, qimenScanFacts, sanshiScanFacts, baziScanFacts, ziweiScanFacts } from './helpers/mainChartFacts';
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { computeLiurengScanPan, explainLiurengAt } from '../../../divination/zeri/liurengZeriScanEngine';
import { computeTaiyiScanPan, explainTaiyiAt } from '../../../divination/zeri/taiyiZeriScanEngine';
import { computeBaziScanPan, explainBaziAt } from '../../../divination/zeri/baziZeriScanEngine';
import { computeZiweiScanPan, explainZiweiAt } from '../../../divination/zeri/ziweiZeriScanEngine';
import { computeQimenScanPan, buildQimenScanSeeds, explainQimenAt } from '../../../divination/zeri/qimenScanEngine';
import { computeSanshiScanPan, explainSanshiAt } from '../../../divination/zeri/sanshiZeriScanEngine';
import { explainHuangliAt } from '../../../divination/zeri/huangliZeriScanEngine';
import { liurengZeriFullDefaultOptions } from '../LiurengZeriMain';
import { taiyiZeriFullDefaultOptions } from '../TaiyiZeriMain';
import { baziZeriFullDefaultOptions } from '../BaziZeriMain';
import { ziweiZeriFullDefaultOptions, ziweiZeriScanOptions } from '../ZiweiZeriMain';
import { sanshiZeriFullDefaultOptions } from '../SanshiZeriMain';
import { dunjiaFactoryOptions } from '../../dunjia/DunJiaMain';
import { geoPairToRecordFields } from '../../../utils/aiTools/normalize/geoCompass';
import { ZWEngineOptions } from '../../ziwei/ziweiOptions';

const fs = require('fs');
const path = require('path');
const FIXTURE = path.join(__dirname, 'fixtures/mainChartFacts.json');

// 第二套口径:每家都动几项会换盘的设置
const OTHER = {
	liureng: { guirengType: 0, yueMode: 'jieqi', fenZhouYe: 'maoyou', seHaiMethod: 'mengzhongji' },
	taiyi: { tn: 2, after23NewDay: 0, yearBound: 'lunar' },
	qimen: { qijuMethod: 'chaibu', kongMode: 'time', yimaMode: 'time', timeAlg: 1, after23NewDay: 0, school: '飞盘' },
	sanshi: { guirengType: 0, qijuMethod: 'chaibu', taiyiAccum: 1, timeAlg: 1 },
	bazi: { timeAlg: 1, after23NewDay: 0, phaseType: 1, godKeyPos: '日', southMonth: 'chong', minggongMethod: 'shufa' },
	ziwei: { huoling: 'nanpai', yearBoundary: 'lichun', timeAlg: 1, kuiYue: 'geng_ma_hu' },
	huangli: {},
};
// 主功能紫微默认按真太阳时,择日默认按钟表时;第一套两边都按真太阳时
const FIRST = { ziwei: { timeAlg: 0 } };
const TECH = { liureng: 'liureng', taiyi: 'taiyi', qimen: 'qimen', sanshi: 'sanshiunited', huangli: 'huangli', bazi: 'bazi', ziwei: 'ziwei' };
const DEFAULTS = {
	liureng: liurengZeriFullDefaultOptions, taiyi: taiyiZeriFullDefaultOptions, qimen: dunjiaFactoryOptions, sanshi: sanshiZeriFullDefaultOptions,
	bazi: baziZeriFullDefaultOptions, ziwei: ziweiZeriFullDefaultOptions, huangli: ()=>({}),
};
const optionsOf = (key, cal)=>{
	const base = key === 'ziwei' ? ziweiZeriScanOptions(DEFAULTS.ziwei(), ZWEngineOptions) : DEFAULTS[key]();
	return { ...base, ...((cal === 'b' ? OTHER : FIRST)[key] || {}) };
};

// 三式里与独立页一字不差的那一家存成 '=',两套口径相同的黄历也是;读进来先还原
function expand(data){
	if(data.facts.b.huangli === '='){ data.facts.b.huangli = data.facts.a.huangli; }
	['a', 'b'].forEach((cal)=>data.facts[cal].sanshi.forEach((f, i)=>{
		if(f){ [['lr', 'liureng'], ['qm', 'qimen'], ['ty', 'taiyi']].forEach(([k, solo])=>{ if(f[k] === '='){ f[k] = data.facts[cal][solo][i]; } }); }
	}));
	return data;
}
// 只重跑其中几家也行(换一两家的推法时):jsonl 里没有的技法、没有的文件,原来存的照旧
function regenerate(dir){
	const cases = fs.readFileSync(path.join(dir, 'cases.csv'), 'utf8').trim().split('\n').slice(1).map((l)=>l.split(','))
		.map(([id, , at, zone, lat, lon])=>({ id, at, zone, lat: +lat, lon: +lon }));
	const old = expand(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')));
	const sameCases = JSON.stringify(old.cases) === JSON.stringify(cases);
	const out = { cases, facts: {} };
	['a', 'b'].forEach((cal)=>{
		out.facts[cal] = {};
		const read = (f)=>{ const p = path.join(dir, `${f}_${cal}.jsonl`); 
			if(!fs.existsSync(p)){ return null; }
			const byId = {};	// 并行跑出来的行不按原次序
			fs.readFileSync(p, 'utf8').trim().split('\n').forEach((l)=>{ const r = JSON.parse(l); byId[r.id] = r.results; });
			return cases.map((c)=>byId[c.id]); };
		const timepoint = read('case'); const natal = read('natal');
		Object.keys(TECH).forEach((key)=>{
			const rows = key === 'bazi' || key === 'ziwei' ? natal : timepoint;
			const has = rows && rows.some((r)=>r[TECH[key]]);
			if(!has && !sameCases){ throw new Error(`时刻换了,${key} 也要重跑`); }
			out.facts[cal][key] = has ? rows.map((r)=>{ const v = r[TECH[key]]; return v && v.ok ? FACTS[TECH[key]](v.data.content) : null; }) : old.facts[cal][key];
		});
	});
	// 三式里与独立页一字不差的那一家不重复存(比较用原样,存成 '=')
	['a', 'b'].forEach((cal)=>out.facts[cal].sanshi.forEach((f, i)=>{
		if(!f){ return; }
		[['lr', 'liureng'], ['qm', 'qimen'], ['ty', 'taiyi']].forEach(([k, solo])=>{ const o = out.facts[cal][solo][i]; if(o && Object.keys(f[k]).every((x)=>f[k][x] === o[x])){ f[k] = '='; } });
	}));
	out.facts.b.huangli = '=';
	fs.writeFileSync(FIXTURE, `${JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{')}\n`);
}
if(process.env.ZERI_MAIN_DIR){ regenerate(process.env.ZERI_MAIN_DIR); }

const DATA = expand(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')));
const CASES = DATA.cases.map((c, i)=>{
	const [date, time] = [c.at.slice(0, c.at.length - 9), c.at.slice(-8)];
	return { ...c, i, date, time, year: parseInt(date.slice(0, date.length - 6), 10), geo: { zone: c.zone, ad: 1, gender: 1, gpsLat: c.lat, gpsLon: c.lon, ...geoPairToRecordFields(c.lat, c.lon) } };
});
const MODERN = CASES.filter((c)=>c.year > 0);
const seedCache = {};
const seedsOf = (c)=>{ const k = `${c.year}|${c.zone}`; if(!seedCache[k]){ seedCache[k] = buildQimenScanSeeds(c.year, c.year, c.zone); } return seedCache[k]; };

const compileOf = (key)=>SCHOOLS_FOR_TEST.find((s)=>s.key === key).compile;

const PAN = {
	liureng: (c, o)=>liurengScanFacts(computeLiurengScanPan(c.geo, o, c.date, c.time)),
	taiyi: (c, o)=>taiyiScanFacts(computeTaiyiScanPan(c.geo, o, c.date, c.time)),
	qimen: (c, o)=>qimenScanFacts(computeQimenScanPan(c.geo, o, seedsOf(c), c.date, c.time)),
	sanshi: (c, o)=>sanshiScanFacts(computeSanshiScanPan({ seeds: seedsOf(c) }, c.geo, o, c.date, c.time)),
	bazi: (c, o)=>baziScanFacts(computeBaziScanPan(c.geo, o, c.date, c.time)),
	ziwei: (c, o)=>ziweiScanFacts(computeZiweiScanPan(c.geo, o, c.date, c.time)),
};
const flat = (o, p = '', out = {})=>{ Object.keys(o).forEach((k)=>{ if(o[k] && typeof o[k] === 'object'){ flat(o[k], `${p}${k}.`, out); }else{ out[`${p}${k}`] = `${o[k]}`; } }); return out; };

describe('盘面:择日的盘与主功能的盘逐项相同', ()=>{
	['a', 'b'].forEach((cal)=>Object.keys(PAN).forEach((key)=>{
		test(`${key} · ${cal === 'a' ? '默认口径' : '另一套口径'}`, ()=>{
			const o = optionsOf(key, cal);
			const bad = [];
			let compared = 0;
			MODERN.forEach((c)=>{
				const main = flat(DATA.facts[cal][key][c.i]);
				const scan = flat(PAN[key](c, o));
				Object.keys(scan).forEach((k)=>{
					compared += 1;
					if(scan[k] !== main[k]){ bad.push(`${c.id} ${c.at} ${k}: 择日 ${scan[k]} / 主功能 ${main[k]}`); }
				});
			});
			expect(bad).toEqual([]);
			expect(compared).toBeGreaterThan(MODERN.length * 6);
		});
	}));
	test('两套口径真的换了盘(不是同一张盘比两遍)', ()=>{
		['liureng', 'taiyi', 'qimen', 'sanshi', 'bazi', 'ziwei'].forEach((key)=>{
			const changed = MODERN.filter((c)=>JSON.stringify(DATA.facts.a[key][c.i]) !== JSON.stringify(DATA.facts.b[key][c.i]));
			expect(changed.length).toBeGreaterThan(10);
		});
	});
});

// ── 条件:左边是界面上的条件,右边是拿主功能那张盘怎么看出来 ──
const Z = '子丑寅卯辰巳午未申酉戌亥';
const idx = (z)=>Z.indexOf(z);
const last = (s)=>s.charAt(s.length - 1);
const sp = (s)=>`${s || ''}`.split(' ');
const chong = (a, b)=>(idx(a) + 6) % 12 === idx(b);
const liuhe = (a, b)=>(idx(a) + idx(b)) % 12 === 1;
const NUM = { 坎1: 8, 坤2: 3, 震3: 4, 巽4: 1, 中5: 5, 乾6: 9, 兑7: 6, 艮8: 7, 离9: 2 };
const palaceOf = (f, n)=>{ const p = sp(f.palaces).find((s)=>NUM[s.slice(0, 2)] === n); return { tian: p.charAt(2), god: p.charAt(3), door: p.charAt(4), star: p.charAt(5), di: p.charAt(6) }; };
const cnNum = (s)=>{ const D = '零一二三四五六七八九'; const m = /^(?:(.)?十)?(.)?$/.exec(s); return s.indexOf('十') < 0 ? D.indexOf(s) : (m[1] ? D.indexOf(m[1]) : 1) * 10 + (m[2] ? D.indexOf(m[2]) : 0); };
const NAYIN5 = (s)=>last(s);
const SS = { 比: '比肩', 劫: '劫财', 食: '食神', 伤: '伤官', 才: '偏财', 财: '正财', 杀: '七杀', 官: '正官', 枭: '偏印', 印: '正印' };
const mainSuan = (f, i)=>+sp(f.suan)[i];

const LR = [
	['ke_name', { values: ['重审课', '元首课'] }, (f)=>['重审课', '元首课'].includes(f.keName)],
	['chuan_zhi', { pos: '0', values: ['寅', '申', '巳', '亥'] }, (f)=>'寅申巳亥'.includes(last(sp(f.chuan)[0]))],
	['chuan_zhi', { pos: 'any', values: ['子'] }, (f)=>sp(f.chuan).some((s)=>last(s) === '子')],
	['chuan_jiang', { pos: 'any', values: ['青龙', '贵人'] }, (f)=>sp(f.chuanJiang).some((s)=>s === '青龙' || s === '贵人')],
	['chuan_liuqin', { pos: '0', values: ['妻财', '子孙'] }, (f)=>['妻财', '子孙'].includes(sp(f.liuqin)[0])],
	['chuan_kong', { mode: 'none' }, (f)=>sp(f.chuan).every((s)=>f.kong.indexOf(last(s)) < 0)],
	['tianpan_at', { di: '子', values: ['寅', '卯', '辰', '巳'] }, (f)=>'寅卯辰巳'.includes(f.tian.charAt(0))],
	['guiren_pos', { values: ['子', '丑', '寅', '卯', '辰', '巳'], dir: 'any' }, (f)=>sp(f.jiang).indexOf('贵人') < 6],
	['jiang_at', { jiang: '青龙', values: ['寅', '卯', '辰', '巳', '午'] }, (f)=>'寅卯辰巳午'.includes(Z.charAt(sp(f.jiang).indexOf('青龙')))],
	['yue_jiang_is', { values: ['辰', '卯'] }, (f)=>'辰卯'.includes(f.yuejiang)],
	['ke_shang', { pos: '0', values: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(f.ke.charAt(0))],
	['hour_zhi', { values: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(last(sp(f.pillars)[3]))],
	['day_ganzhi', { values: ['甲', '丙', '戊'] }, (f)=>'甲丙戊'.includes(sp(f.pillars)[2].charAt(0))],
	['xun_ding', { who: 'kong', values: ['子', '丑', '寅', '卯'] }, (f)=>/[子丑寅卯]/.test(f.kong)],
	['shensha_at', { who: '驿马', values: ['寅', '申'] }, (f)=>/驿马[寅申]/.test(f.sha)],
	['shensha_at', { who: '日德', values: ['寅', '巳', '申'] }, (f)=>/日德[寅巳申]/.test(f.sha)],
	['shensha_at', { who: '月德', values: ['甲', '丙'] }, (f)=>/月德[甲丙]/.test(f.sha)],
	['dage_hit', { mode: 'with', values: ['chongshen', 'jianji'] }, (f)=>/重审|见机/.test(f.dage)],
	['xiaoju_hit', { mode: 'with', values: ['yuantai', 'zhanguan'] }, (f)=>/元胎|斩关/.test(f.xiaoju)],
	['xiaoju_hit', { mode: 'without', values: ['jieli', 'gugua'] }, (f)=>!/解离|孤寡/.test(f.xiaoju)],
	['xun_ding', { who: 'ding', values: ['丑', '卯'] }, (f)=>'丑卯'.includes(f.ding)],
	['chuan_chong_ri', { rel: 'chong' }, (f)=>chong(last(sp(f.chuan)[0]), last(sp(f.pillars)[2]))],
];
const TY = [
	['yinyang_ju', { value: '阳' }, (f)=>f.ju.indexOf('阳') === 0],
	['ju_num', { values: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24'] }, (f)=>cnNum(f.ju.replace(/^[阴阳]遁|局$/g, '')) <= 24],
	['taiyi_gong', { values: ['子', '艮', '卯'] }, (f)=>'子艮卯'.includes(f.gong)],
	['wenchang_gong', { values: ['子', '丑', '艮', '寅', '卯'] }, (f)=>'子丑艮寅卯'.includes(f.wenchang)],
	['shiji_gong', { values: ['午', '未', '坤', '申', '酉', '戌'] }, (f)=>'午未坤申酉戌'.includes(f.shiji)],
	['jishen_gong', { who: 'jigod', values: ['寅', '丑', '子', '亥'] }, (f)=>'寅丑子亥'.includes(f.jishen)],
	['victory_side', { value: 'home' }, (f)=>f.sheng === '主胜'],
	['suan_range', { who: 'awayCal', min: 1, max: 16 }, (f)=>mainSuan(f, 1) >= 1 && mainSuan(f, 1) <= 16],
	['suan_parity', { who: 'homeCal', value: 'odd' }, (f)=>mainSuan(f, 0) % 2 === 1],
	['dajiang_gong', { who: 'homeGeneral', values: ['1', '3', '4', '9'] }, (f)=>['1', '3', '4', '9'].includes(sp(f.jiang)[0])],
	['dajiang_same', { rel: 'zhu_ke_same' }, (f)=>sp(f.jiang)[0] === sp(f.jiang)[1]],
	['nayin_taiyi', { values: ['金', '木'] }, (f)=>'金木'.includes(NAYIN5(f.nayin))],
	['sanyuan_wuziyuan', { dim: 'wuziyuan', sy: [], wz: ['甲子元', '丙子元'] }, (f)=>/^[甲丙]子元/.test(f.wuzi)],
	['god_gong', { who: 'kingbase', values: ['子', '丑', '寅', '卯', '辰', '巳'] }, (f)=>'子丑寅卯辰巳'.includes(f.ji.charAt(0))],
	['god_gong', { who: 'skyyi', values: ['子', '艮', '卯', '巽', '中'] }, (f)=>'子艮卯巽中'.includes(f.shen.split('/')[1])],
	['ehui_has', { suan: 'any', kinds: ['重阳厄', '重阴厄', '无门厄'] }, (f)=>/重阳厄|重阴厄|无门厄/.test(f.ehui)],
	['shuli_kind', { suan: 'away', kinds: ['长数'] }, (f)=>/长数/.test(f.shuli.split('|')[1])],
];
const QM = [
	['tian_gan', { values: ['丙', '丁'], palaces: ['8', '7', '4'], matchMode: 'any' }, (f)=>[8, 7, 4].some((n)=>'丙丁'.includes(palaceOf(f, n).tian))],
	['di_gan', { values: ['戊'], palaces: ['8', '3', '4', '1'], matchMode: 'any' }, (f)=>[8, 3, 4, 1].some((n)=>palaceOf(f, n).di === '戊')],
	['door', { values: ['开', '休', '生'], palaces: ['2'], matchMode: 'any' }, (f)=>'开休生'.includes(palaceOf(f, 2).door)],
	['star', { values: ['辅', '心'], palaces: ['9', '6', '7'], matchMode: 'any' }, (f)=>[9, 6, 7].some((n)=>'辅心'.includes(palaceOf(f, n).star))],
	['god', { values: ['符', '合'], palaces: ['8', '2'], matchMode: 'any' }, (f)=>[8, 2].some((n)=>'符合'.includes(palaceOf(f, n).god))],
	['pattern_ji', { names: ['玉女守门', '真诈', '重诈'], palaces: [], matchMode: 'any' }, (f)=>/玉女守门|真诈|重诈/.test(f.ge)],
	['pattern_ji', { names: ['门宫和义'], palaces: [], matchMode: 'any' }, (f)=>/门宫和义/.test(f.ge)],
	['pattern_xiong', { names: ['五不遇时'], palaces: [], matchMode: 'any' }, (f)=>/五不遇时/.test(f.ge)],
	['pattern_xiong', { names: ['三奇入墓', '悖格', '日格'], palaces: ['8', '7', '4', '1'], matchMode: 'any' }, (f)=>sp(f.ge).some((s)=>'坎艮震巽'.includes(s.charAt(0)) && /三奇入墓|悖格|日格/.test(s))],
	['men_gong_relation', { values: ['po'], palaces: ['7', '4', '1'], matchMode: 'any' }, (f)=>sp(f.ge).some((s)=>'艮震巽'.includes(s.charAt(0)) && /门迫/.test(s))],
	['qm_shensha', { name: '日禄', values: ['寅', '卯', '巳', '午'] }, (f)=>/日禄[寅卯巳午]/.test(f.sha)],
	['qm_shensha', { name: '天马', values: ['寅', '辰', '午'] }, (f)=>/天马[寅辰午]/.test(f.sha)],
	['palace_flag', { values: ['kongWang'], palaces: ['7', '4'], matchMode: 'any' }, (f)=>/艮8|震3/.test(f.kong)],
	['zhishi', { doors: ['休', '生', '伤', '杜'], palaces: [] }, (f)=>'休生伤杜'.includes(f.zhishi.charAt(0))],
	['ju_info', { dun: '阴遁', juShu: [], sanYuan: ['上元', '中元'] }, (f)=>f.ju.indexOf('阴遁') === 0 && !/下元/.test(f.ju)],
	['pillar_ganzhi', { pillar: 'time', gans: [], zhis: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(last(sp(f.pillars)[3]))],
	['xun_shou', { dim: 'xunShou', values: ['甲子', '甲寅', '甲辰'] }, (f)=>['甲子', '甲寅', '甲辰'].includes(f.xun)],
	['fuyin_ju', { value: 'none' }, (f)=>!f.bing],
];
const BZ = [
	['day_ganzhi', { values: ['甲', '乙', '丙'] }, (f)=>'甲乙丙'.includes(sp(f.pillars)[2].charAt(0))],
	['hour_ganzhi', { values: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(last(sp(f.pillars)[3]))],
	['month_year_gz', { pillar: 'month', values: ['戌', '酉'] }, (f)=>'戌酉'.includes(last(sp(f.pillars)[1]))],
	['zhi_relation', { a: 'day', b: 'time', rel: 'liuhe' }, (f)=>liuhe(last(sp(f.pillars)[2]), last(sp(f.pillars)[3]))],
	['zhi_relation', { a: 'year', b: 'day', rel: 'chong' }, (f)=>chong(last(sp(f.pillars)[0]), last(sp(f.pillars)[2]))],
	['nayin_wuxing', { pillar: 'day', values: ['金', '火'] }, (f)=>'金火'.includes(NAYIN5(sp(f.nayin)[2]))],
	['shishen_at', { layer: 'stem', gods: ['正官', '七杀'], pillars: ['time'], matchMode: 'any' }, (f)=>['正官', '七杀'].includes(SS[sp(f.shishen)[3]])],
	['zhu_phase', { phases: ['长生', '沐浴', '冠带', '临官', '帝旺'], pillars: ['time'], matchMode: 'any' }, (f)=>['长生', '沐浴', '冠带', '临官', '帝旺'].includes(sp(f.xingyun)[3])],
	['zhu_xunkong', { pillars: ['day'], zhis: ['子', '寅', '辰'] }, (f)=>/[子寅辰]/.test(sp(f.kong)[2])],
	['canggan_has', { mode: 'has', gans: ['丁'], pillars: ['day', 'time'] }, (f)=>/丁/.test(sp(f.cang).slice(2).join(''))],
	['tai_ming_shen', { who: 'ming', dim: 'ganzhi', values: ['子', '丑', '寅', '卯', '辰', '巳'] }, (f)=>'子丑寅卯辰巳'.includes(last(f.ming))],
	['shensha_has', { values: ['天乙贵人'], pillars: ['day', 'time'], matchMode: 'any' }, (f)=>/天乙贵人/.test(sp(f.shensha).slice(2).join(' '))],
	['shensha_has', { values: ['文昌贵人', '天德贵人', '月德贵人'], pillars: ['time'], matchMode: 'any' }, (f)=>/文昌贵人|天德贵人|月德贵人/.test(sp(f.shensha)[3])],
	['shensha_not', { values: ['劫煞', '桃花', '羊刃'], pillars: ['day', 'time'], mode: 'without' }, (f)=>!/劫煞|桃花|羊刃/.test(sp(f.shensha).slice(2).join(' '))],
	['tai_ming_shen', { who: 'tai', dim: 'ganzhi', values: ['甲', '丙', '戊', '庚', '壬'] }, (f)=>'甲丙戊庚壬'.includes(f.tai.charAt(0))],
];
const ZW = [
	['wuxing_ju', { values: ['2', '3'] }, (f)=>/^[水木]/.test(f.ju)],
	['ming_gong_zhi', { values: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(f.ming)],
	['star_in_zhi', { star: '紫微', values: ['午', '未', '申', '酉', '戌', '亥'] }, (f)=>'午未申酉戌亥'.includes(f.stars.charAt(0))],
	['star_in_zhi', { star: '天府', values: ['子', '丑', '寅', '卯', '辰'] }, (f)=>'子丑寅卯辰'.includes(f.stars.charAt(6))],
	['star_in_gong', { star: '太阳', gongs: ['命宫', '官禄宫', '迁移宫', '财帛宫'] }, (f)=>/^(命|官禄|迁移|财帛)$/.test(sp(f.names).find((s)=>s.charAt(0) === f.stars.charAt(2)).slice(1))],
	['ming_zhu_xing', { mode: 'empty', values: [] }, (f)=>f.stars.indexOf(f.ming) < 0],
	['ming_zhu_xing', { mode: 'has', values: ['贪狼', '七杀', '破军'] }, (f)=>[8, 12, 13].some((i)=>f.stars.charAt(i) === f.ming)],
	['star_tong_gong', { starA: '紫微', starB: '贪狼' }, (f)=>f.stars.charAt(0) === f.stars.charAt(8)],
	['life_master', { values: ['贪狼', '巨门', '禄存'] }, (f)=>['贪狼', '巨门', '禄存'].includes(f.mingZhu)],
	['body_master', { values: ['火星', '天相'] }, (f)=>['火星', '天相'].includes(f.shenZhu)],
	['doujun_zhi', { values: ['子', '丑', '寅', '卯'] }, (f)=>'子丑寅卯'.includes(f.dou)],
	['ming_changsheng', { values: ['长生', '帝旺', '临官', '冠带', '沐浴'] }, (f)=>['长生', '帝旺', '临官', '冠带', '沐浴'].includes(f.phase)],
	['sihua_star', { hua: '禄', values: ['天同', '天机'] }, (f)=>/^(天同|天机)/.test(f.hua)],
	['sihua_in_gong', { hua: '忌', gongs: ['命宫', '迁移宫', '官禄宫', '财帛宫', '夫妻宫'] }, (f)=>/^(命|迁移|官禄|财帛|夫妻)$/.test(sp(f.names).find((s)=>s.charAt(0) === last(sp(f.hua)[3])).slice(1))],
	['star_brightness', { star: '紫微', values: ['庙', '旺'] }, (f)=>['庙', '旺'].includes(sp(f.bright)[0])],
	['geju_hit', { mode: 'with', broken: 'any', values: ['杀破狼', '机月同梁'] }, (f)=>/杀破狼|机月同梁/.test(f.geju)],
	['geju_hit', { mode: 'without', broken: 'any', values: ['禄逢冲破', '日月反背', '火铃照命'] }, (f)=>!/禄逢冲破|日月反背|火铃照命/.test(f.geju)],
	['laiyin_gong', { values: ['命宫', '夫妻', '财帛', '官禄', '福德'] }, (f)=>/^(命|夫妻|财帛|官禄|福德)$/.test(f.lai)],
	['kong_jie_ming', { rel: 'tong' }, (f)=>f.six.charAt(12) === f.ming || f.six.charAt(13) === f.ming],
];
const HL = [
	['yi_has', { values: ['嫁娶'], matchMode: 'any' }, (f)=>f.yi.split('、').includes('嫁娶')],
	['yi_has', { values: ['祭祀', '入宅'], matchMode: 'all' }, (f)=>['祭祀', '入宅'].every((s)=>f.yi.split('、').includes(s))],
	['ji_not', { values: ['动土', '安葬'], mode: 'without' }, (f)=>{ const yi = f.yi.split('、'); const ji = f.ji.split('、'); const none = yi.concat(ji).includes('诸事不宜'); return !['动土', '安葬'].some((s)=>ji.includes(s) || (none && !yi.includes(s))); }],   // 写着「诸事不宜」的日子,宜栏没点名的都算忌
	['jianchu', { values: ['成', '开', '定', '除'], matchMode: 'any' }, (f)=>'成开定除'.includes(f.jianchu)],
	['tianshen_dao', { dao: '黄道', values: [] }, (f)=>f.dao === '黄道'],
	['tianshen_dao', { dao: '', values: ['青龙', '天德', '司命'] }, (f)=>['青龙', '天德', '司命'].includes(f.shen)],
	['zhixiu', { values: ['角', '房', '斗', '室', '娄', '胃', '井', '张'], luck: '' }, (f)=>'角房斗室娄胃井张'.includes(f.xiu)],
	['nayin_wuxing', { values: ['金', '水'] }, (f)=>'金水'.includes(NAYIN5(f.nayin))],
	['liuyao', { values: ['大安', '友引'] }, (f)=>['大安', '友引'].includes(f.liuyao)],
	['sha_fang_pengzu', { dim: 'sha', values: ['煞南', '煞北'] }, (f)=>'南北'.includes(f.sha)],
	['xiongsha_not', { values: ['月破', '劫煞', '灾煞', '月煞'], mode: 'without' }, (f)=>!['月破', '劫煞', '灾煞', '月煞'].some((s)=>f.xiong.split('、').includes(s))],
	['nine_star', { values: ['一', '六', '八', '九'], matchMode: 'any' }, (f)=>'一六八九'.includes(f.star9)],
	['chong_shengxiao', { values: ['马', '鼠', '虎'], mode: 'without' }, (f)=>!'马鼠虎'.includes(f.chong)],
	['good_hour', { zhis: ['辰'], minCount: 1 }, (f)=>/辰吉/.test(f.hours)],
	['jishen_has', { values: ['天德', '月德', '三合', '六合'], matchMode: 'any' }, (f)=>['天德', '月德', '三合', '六合'].some((s)=>f.jishen.split('、').includes(s))],
];
const pick = (list, fam, prefix, types)=>list.filter((c)=>types.includes(c[0])).map(([t, p, see])=>[`${prefix}${t}`, p, (f)=>see(f[fam])]);
const SS3 = [
	...pick(LR, 'lr', 'lr_', ['ke_name', 'chuan_jiang', 'chuan_kong', 'guiren_pos', 'jiang_at']),
	...pick(QM, 'qm', 'qm_', ['door', 'star', 'god', 'palace_flag', 'ju_info', 'zhishi']),
	...pick(TY, 'ty', 'ty_', ['taiyi_gong', 'victory_side', 'suan_parity', 'wenchang_gong']),
];
const JUDGE = { liureng: LR, taiyi: TY, qimen: QM, bazi: BZ, ziwei: ZW, huangli: HL, sanshi: SS3 };
const EXPLAIN = {
	liureng: explainLiurengAt, taiyi: explainTaiyiAt, bazi: explainBaziAt, ziwei: explainZiweiAt, sanshi: explainSanshiAt,
	qimen: (a, c)=>explainQimenAt({ ...a, jieqiYearSeeds: seedsOf(c) }), huangli: ({ tree, t })=>explainHuangliAt({ tree, t }),
};

// 太乙的「三元」有两个:盘面写的是按当前计法(时计)积数推的,条件判的是按年计积年推的(1984—2043 一直是下元)。
// 界面上的条件因此写明「年计」,这里把两者的来历各钉一条。
test('太乙三元:盘面按时计积数推,条件按年计积年推', ()=>{
	const o = optionsOf('taiyi', 'a');
	const tree = compileOf('taiyi')({ kind: 'group', negate: false, joiner: 'all', children: [{ kind: 'leaf', type: 'sanyuan_wuziyuan', params: { dim: 'sanyuan', sy: ['下元'], wz: [] }, negate: false, joiner: 'all' }] });
	MODERN.filter((c)=>c.year >= 1984 && c.year < 2044).forEach((c)=>{
		const pan = computeTaiyiScanPan(c.geo, o, c.date, c.time);
		expect(['上元', '中元', '下元'][Math.floor(((pan.accNum - 1) % 360) / 60) % 3]).toBe(DATA.facts.a.taiyi[c.i].yuan);
		expect(explainTaiyiAt({ geoParams: c.geo, options: o, tree, t: `${c.date} ${c.time.slice(0, 5)}` }).tree.pass).toBe(true);
	});
});

describe('条件:判出来的合与不合,跟直接看主功能那张盘一致', ()=>{
	['a', 'b'].forEach((cal)=>Object.keys(JUDGE).forEach((key)=>{
		if(key === 'huangli' && cal === 'b'){ return; }		// 黄历没有口径可换
		test(`${key} · ${cal === 'a' ? '默认口径' : '另一套口径'}`, ()=>{
			const o = optionsOf(key, cal);
			const conds = JUDGE[key];
			const tree = compileOf(key)({ kind: 'group', negate: false, joiner: 'all', children: conds.map(([type, params])=>({ kind: 'leaf', type, params, negate: false, joiner: 'any' })) });
			const bad = []; const tally = conds.map(()=>[0, 0]);
			MODERN.forEach((c)=>{
				const f = DATA.facts[cal][key][c.i];
				const r = EXPLAIN[key]({ geoParams: c.geo, options: o, tree, t: `${c.date} ${c.time.slice(0, 5)}` }, c);
				expect(r.err).toBeUndefined();
				conds.forEach(([type, params, see], i)=>{
					const node = r.tree.children[i];
					const want = !!see(f);
					tally[i][want ? 0 : 1] += 1;
					if(node.type !== type || node.pass !== want){ bad.push(`${c.id} ${c.at} ${type}${JSON.stringify(params)}: 择日判 ${node.pass}(${node.actual}) / 看盘 ${want}`); }
				});
			});
			expect(bad).toEqual([]);
			const hits = tally.reduce((n, t)=>n + t[0], 0); const misses = tally.reduce((n, t)=>n + t[1], 0);
			expect(hits).toBeGreaterThanOrEqual(20);
			expect(misses).toBeGreaterThanOrEqual(20);
			// 每条条件两边都要遇到过,只碰到一边等于没核对
			expect(conds.filter((_, i)=>!tally[i][0] || !tally[i][1]).map(([t, p])=>`${t}${JSON.stringify(p)}`)).toEqual([]);
		});
	}));
});

test('公元前:本地引擎不硬算,老实说算不了(主功能那边走星历另算)', ()=>{
	const bc = CASES.filter((c)=>c.year <= 0);
	expect(bc.length).toBeGreaterThan(1);
	bc.forEach((c)=>{
		expect(()=>computeLiurengScanPan(c.geo, optionsOf('liureng', 'a'), c.date, c.time)).toThrow(/公元 1~9999 年之外/);
	});
});
