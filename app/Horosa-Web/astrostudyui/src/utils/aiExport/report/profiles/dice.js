// 占星骰子的报告:掷出的星、座、宫是答案;其后是两张盘(骰子盘把所掷之星放进所掷之座,天象盘是掷骰时的天空)合成的一张表与相位。
import { table, kvs, section, list, join, strong, raw, zod, trimTable, isBlankCell } from '../cells';
import { infoHead, restSections } from './kit';
import { fullName, signIndex, canonSign, SIGN_LORD, houseNo, aspectName, orbText, SEVEN, MAIN } from '../natalFacts';

const [INFO, CAST, DICE, SKY, DICE_ASP, SKY_ASP] = ['起盘信息', '骰子结果', '骰子盘宫位与星体', '天象盘宫位与星体', '骰子盘相位', '天象盘相位'];
const TOPIC = ['', '自己、身体、起头', '钱财、动产、收入', '兄弟、近邻、书信、短途', '家宅、田产、父母、结局', '子女、恋爱、娱乐', '疾病、劳作、下属', '婚姻、合伙、对手', '死亡、遗产、他人之财', '远行、信仰、学问', '事业、名声、上司', '朋友、助力、希望', '隐患、囚禁、暗中的敌人'];
const EXALT = { 太阳: '牡羊', 月亮: '金牛', 水星: '室女', 金星: '双鱼', 火星: '摩羯', 木星: '巨蟹', 土星: '天秤' };
const ANGLES = ['上升', '下降', '中天', '天底'];
const POINT = /中点$|朔望点$|近地点$|远地点$/;
const place = (d, s, m)=>(signIndex(s) >= 0 ? zod(canonSign(s), d, m) : '');

function dignity(star, sign){
	if(!SEVEN.includes(star)){ return ''; }
	const i = signIndex(sign);
	const j = signIndex(EXALT[star]);
	if(i < 0){ return ''; }
	if(SIGN_LORD[i] === star){ return '本垣'; }
	if(i === j){ return '擢升'; }
	if(SIGN_LORD[(i + 6) % 12] === star){ return '落陷'; }
	return i === (j + 6) % 12 ? '落降' : '';
}
function bodies(snap, title){
	const t = snap.table(title);
	const out = [];
	let house = 0;
	((t && t.rows) || []).forEach((r)=>{
		house = houseNo(r[0]) || house;
		if(isBlankCell(r[1])){ return; }
		out.push({ name: fullName(r[1]), house, sign: canonSign(r[3]), cell: place(r[2], r[3], r[4]), retro: r[5] === '逆' });
	});
	return out;
}
// 同一相位正反各记一行,只留一条;按误差由紧到松
function aspects(snap, title){
	const t = snap.table(title);
	const seen = {};
	((t && t.rows) || []).forEach((r)=>{
		const key = [r[0], r[2]].sort().concat(r[1]).join('|');
		const cur = seen[key];
		if(!cur || (isBlankCell(cur.phase) && !isBlankCell(r[3]))){ seen[key] = { a: fullName(r[0]), b: fullName(r[2]), name: aspectName(r[1]) || r[1], phase: r[3], orb: Number(r[4]) }; }
	});
	return Object.keys(seen).map((k)=>seen[k]).sort((x, y)=>x.orb - y.orb);
}

export function buildDiceDoc(snap, { level = 'curated' } = {}){
	const star = fullName(snap.kv(CAST, '行星'));
	const sign = canonSign(snap.kv(CAST, '星座'));
	const no = houseNo(snap.kv(CAST, '宫位'));
	if(!star || !sign || !no){ return null; }
	const dice = bodies(snap, DICE);
	const sky = bodies(snap, SKY);
	const at = (l, n)=>l.find((b)=>b.name === n);
	const ask = snap.kv(INFO, '问题');
	const head = [ask && ask !== '未填写' ? { k: '所问', v: raw(ask) } : null].concat(infoHead(snap, { from: INFO, when: '日期', zone: '时区', lonlat: '经纬度', skip: ['掷星星池', '问题'] })).filter(Boolean);

	const lord = SIGN_LORD[signIndex(sign)] || '';
	const lordAt = at(dice, lord);
	const lordSky = at(sky, lord);
	const where = (b)=>join([b.cell, { k: 'house', v: b.house }, b.retro ? '逆行' : ''].filter(Boolean), ' · ');
	const real = at(sky, star);
	// 快照只有四轴的度数,别的宫头不在里面
	const cusp = (at(dice, { 1: '上升', 4: '天底', 7: '下降', 10: '中天' }[no]) || {}).sign || '';
	const cast = section('suozhi', 'chart', '所掷', kvs([
		{ k: '所掷', v: strong(join([star, sign, { k: 'house', v: no }], ' · ')) },
		{ k: '此宫所主', v: list(TOPIC[no].split('、')) },
		{ k: '尊贵', v: dignity(star, sign) || (SEVEN.includes(star) ? '不在本垣、擢升、落陷、落降' : '') },
		{ k: '所掷之座的主星', v: lord === star ? '即所掷之星' : lord, hint: lord === star ? '' : (lordAt ? where(lordAt) : (lordSky ? join(['天象盘', where(lordSky)], ' ') : '')) },
		{ k: '此宫宫头', v: cusp, hint: cusp ? join(['主星', SIGN_LORD[signIndex(cusp)]], ' ') : '' },
		{ k: '同宫之星', v: list(dice.filter((b)=>b.house === no && b.name !== star && !ANGLES.includes(b.name) && !POINT.test(b.name)).map((b)=>b.name)) },
		{ k: '此星当时在天', v: real ? where(real) : '' },
	]), { from: [CAST, DICE, SKY] });

	const names = dice.concat(sky).map((b)=>b.name).filter((n, i, a)=>a.indexOf(n) === i && (level === 'full' || at(dice, n) || MAIN.includes(n) || ANGLES.includes(n)) && (level === 'full' || !POINT.test(n)));
	const rank = (n)=>{ const l = ANGLES.concat(MAIN); const i = l.indexOf(n); return i < 0 ? (POINT.test(n) ? 200 : 100) : i; };
	const rows = names.map((n, i)=>({ n, i })).sort((x, y)=>rank(x.n) - rank(y.n) || x.i - y.i).map(({ n })=>{
		const d = at(dice, n);
		const s = at(sky, n);
		const cells = [n, d ? d.cell : '', d ? { k: 'house', v: d.house } : '', s ? s.cell : '', s ? { k: 'house', v: s.house } : '', (d || s).retro ? '逆行' : ''];
		return n === star ? cells.map(strong) : cells;
	});
	const stars = section('xing', 'chart', '两盘星体', names.length ? trimTable(table(['星', '骰子盘位置', '骰子盘宫', '天象盘位置', '天象盘宫', '逆行'], rows)) : null, { from: [DICE, SKY] });

	const aspTable = (l)=>(l.length ? trimTable(table(['星', '相位', '星', '入离相', '误差'], l.map((x)=>{ const c = [x.a, x.name, x.b, isBlankCell(x.phase) ? '' : x.phase, Number.isFinite(x.orb) ? raw(orbText(x.orb)) : '']; return x.a === star || x.b === star ? c.map(strong) : c; }), { aligns: ['left', 'left', 'left', 'left', 'right'] })) : null);
	const diceAsp = section('xiangwei', 'relation', '骰子盘相位', aspTable(aspects(snap, DICE_ASP)), { from: [DICE_ASP] });
	const skyAsp = section('tianxiang', 'detail', '天象盘相位', aspTable(aspects(snap, SKY_ASP)), { level: 'full', from: [SKY_ASP] });
	const pool = snap.kv(INFO, '掷星星池');
	return {
		key: 'otherbu', tech: '占星骰子', title: '占星骰子', head,
		sections: [cast, stars, diceAsp, skyAsp, ...restSections(snap, [INFO, CAST, DICE, SKY, DICE_ASP, SKY_ASP]),
			section('koujing', 'glossary', '两张盘与口径', kvs([
				{ k: '骰子盘', v: '把所掷之星放进所掷之座，再转动宫位，使它落在所掷之宫；盘里只留当时与它成相位的星。' },
				{ k: '天象盘', v: '掷骰那一刻、当地的天空。' },
				{ k: '所用之星', v: /^传统/.test(pool) ? '七政与交点、虚点，不含三王星' : (pool ? '含三王星' : '') },
			]), { from: [INFO] })].filter(Boolean),
	};
}
