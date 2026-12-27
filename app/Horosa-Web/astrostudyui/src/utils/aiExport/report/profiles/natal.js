// 本命星盘 · 导出文档。以古典占星为主:先看两光,再看七政的尊贵、接纳、围攻、优势位置,后看宫位与格局;
// 主页面右栏八个页签(信息 / 相位 / 行星 / 古典 / 可能性 / 格局 / 埃及 / 细节)的内容都在内。
import { list, alias, join, num, raw, table, kvs, bullets, quote, subhead, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { splitItems } from '../snapshotDoc';
import { placeCell, whenCell, solarCell, basisCell } from '../castInfo';
import { detailBlocks } from './natalDetails';
import { motionItems, markItems, sunMarks, oneSystem, starRows as withPlainStars } from './natalMarks';
import { parseYmd, nowParts, ymdText } from '../nowInfo';
import { firdariaNow, profectionNow } from '../westernNow';
import { PLANET_FULL, readNatal, bodyOf, posOf, fullName, SEVEN, MAIN, SIGN_LORD, signIndex, degText, degCell, orbText, aspectName, groupLines, houseNo, canonSign, SIGNS } from '../natalFacts';

const BAD = new Set(['火星', '土星']);
const GOOD = new Set(['金星', '木星']);
const WEAK_HOUSES = [6, 8, 12];
const MOTION = { 平均: '', 快速: '快', 慢速: '慢' };
const names = (v)=>splitItems(v).map(fullName);
const natureOf = (a, b)=>{
	if(BAD.has(a) && BAD.has(b)){ return '两凶'; }
	if(GOOD.has(a) && GOOD.has(b)){ return '两吉'; }
	return (BAD.has(a) && GOOD.has(b)) || (GOOD.has(a) && BAD.has(b)) ? '一吉一凶' : '';
};

// ── [信息] 段:映点、接纳、互容、光线围攻、夹宫、夹星、纬照
const INFO_HEADS = ['映点/反映点', '接纳', '正接纳', '邪接纳', '互容', '正互容', '邪互容', '光线围攻', '夹宫', '夹星', '纬照'];
const LABEL = '(\\S+?(?:（.+?）)?)(?: \\(\\d+th; [^)]*\\))?';
function readInfo(snap){
	const g = groupLines(snap.lines('信息'), INFO_HEADS);
	const at = (k)=>g[k] || [];
	const antis = at('映点/反映点').map((l)=>l.match(/^(.+?) 与 (.+?) 成(映点|反映点) 误差([\d.]+)$/)).filter(Boolean).map((m)=>({ a: fullName(m[1]), b: fullName(m[2]), kind: m[3], orb: Number(m[4]) }));
	const recv = [];
	[['正接纳', '接纳'], ['邪接纳', '邪接纳']].forEach(([k, kind])=>at(k).forEach((l)=>{
		const m = l.match(new RegExp(`^${LABEL}(?: \\((.+?)\\))? 被 ${LABEL} 接纳 \\((.+?)\\)(（拒绝）)?`));
		if(m){ recv.push({ kind, a: fullName(m[1]), own: m[2] ? m[2].split('+') : [], b: fullName(m[3]), why: m[4].split('+'), refuse: !!m[5] }); }
	}));
	const mutual = [];
	[['正互容', '互容'], ['邪互容', '邪互容']].forEach(([k, kind])=>at(k).forEach((l)=>{
		const m = l.match(new RegExp(`^${LABEL} \\((.+?)\\) 与 ${LABEL} \\((.+?)\\) 互容`));
		if(m){ mutual.push({ kind, a: fullName(m[1]), whyA: m[2].split('+'), b: fullName(m[3]), whyB: m[4].split('+') }); }
	}));
	const rays = at('光线围攻').map((l)=>l.match(new RegExp(`^${LABEL} 被 ${LABEL} \\(通过(-?\\d+)˚相位\\) 与 ${LABEL} \\(通过(-?\\d+)˚相位\\) 围攻`))).filter(Boolean)
		.map((m)=>({ mid: fullName(m[1]), a: fullName(m[2]), da: Math.abs(Number(m[3])), b: fullName(m[4]), db: Math.abs(Number(m[5])) }));
	const press = at('夹宫').map((l)=>l.match(new RegExp(`^${LABEL} 与 ${LABEL} 夹 (第.+宫)`))).filter(Boolean).map((m)=>({ a: fullName(m[1]), b: fullName(m[2]), house: houseNo(m[3]) }));
	const flank = at('夹星').map((l)=>l.match(new RegExp(`^${LABEL} 与 ${LABEL} 夹 ${LABEL}$`))).filter(Boolean).map((m)=>({ a: fullName(m[1]), b: fullName(m[2]), mid: fullName(m[3]) }));
	const para = at('纬照').map((l)=>l.match(/^平行星体\d+：(.+)$/)).filter(Boolean).map((m)=>names(m[1]));
	const contra = at('纬照').map((l)=>l.match(/^相对 (.+?) 星体：(.+)$/)).filter(Boolean).map((m)=>({ a: fullName(m[1]), b: names(m[2]) }));
	return { antis, recv, mutual, rays, press, flank, para, contra };
}

// 反纬两边都写着对方:一对只写一次,按「对」去重(甲对乙丙、乙对甲丁 → 乙那行还剩丁)
function contraOnce(rows){
	const seen = new Set();
	return rows.map((c)=>({ a: c.a, b: c.b.filter((x)=>{ const k = [c.a, x].sort().join('|'); if(seen.has(k)){ return false; } seen.add(k); return true; }) })).filter((c)=>c.b.length);
}

// ── [古典] 段
function readClassical(snap){
	const g = groupLines(snap.lines('古典'), ['逐曜古典状态', '上升宿', '围攻详断', '围绕', '古典格局', '身体部位(Melothesia)']);
	const states = {};
	(g['逐曜古典状态'] || []).forEach((l)=>{
		const m = l.match(/^(.)：(.+)$/);
		if(!m){ return; }
		const st = { flags: [], degree: [] };
		m[2].split('；').forEach((p)=>{
			if(/^(同宗|异宗)$/.test(p)){ st.sect = p; }
			else if(/^(自由光|核心|焦伤|日光束下)/.test(p)){ st.sun = degText(p); }
			else if(/^月站/.test(p)){ st.mansion = p.replace(/^月站/, ''); }
			else if(/^[升降]·/.test(p)){ st.apsis = p; }
			else if(/^(单度主星|九分|面主|Darijan)/.test(p)){ st.lords = p.split('·').map((x)=>x.match(/^(单度主星|九分|面主|Darijan)(.*)$/)).filter(Boolean).map((x)=>[x[1], x[2]]); }
			else if(/度(·|$)/.test(p)){ st.degree.push(...p.split('·')); }
			else{ st.flags.push(degText(p)); }
		});
		states[fullName(m[1])] = st;
	});
	return { g, states };
}

// [古典·古典格局]:逐项拆成带类型的格
const SIGN_MODE = /^(转宫|定宫|二体宫)$/;
const DIGN = { 庙: '本垣', 旺: '擢升' };
const LINK = { 互容: (a, b)=>`${a}与${b}互容`, 接纳: (a, b)=>`${a}接纳${b}`, 主宰环: (a, b)=>`${a}与${b}同在主宰环`, 合相: (a, b)=>`${a}与${b}合相`, 映点: (a, b)=>`${a}与${b}成映点` };
function readOverview(lines){
	const items = [];
	const none = [];
	const pure = {};
	const stars = (s)=>`${s}`.split('').map(fullName);
	lines.forEach((l)=>{
		const m = l.match(/^([^：]{1,20})：(.+)$/);
		if(!m){ return; }
		const [, k, v] = m;
		if(k === '有情无情'){
			v.split('、').forEach((x)=>{ const y = x.match(/^(.)(?:与(.)互容|接纳(.)) (.+)$/); if(y){ pure[`${fullName(y[1])}|${fullName(y[2] || y[3])}`] = y[4]; } });
			return;
		}
		if(k === '未见'){ none.push(...v.split('、')); return; }
		if(k === '主宰循环'){
			items.push({ k, v: list(v.split('；').map((x)=>{
				const y = x.match(/^(终极|环) (\S+)(?: (.+))?$/);
				return y ? join([y[1], list(stars(y[2]), y[1] === '环' ? ' → ' : ''), y[3] ? list(y[3].split('·'), ' · ') : ''], ' ') : x;
			}), '；') });
			return;
		}
		if(k === '先验权力'){
			const night = /·夜生·八杀朝天大贵$/.test(v);
			const links = v.replace(/·(昼生·非八杀朝天|夜生·八杀朝天大贵)$/, '').split('、').map((x)=>x.match(/^(.)(互容|接纳|主宰环|合相|映点)(.)\((.+?)\)$/)).filter(Boolean)
				.map((y)=>`${LINK[y[2]](fullName(y[1]), fullName(y[3]))}（${y[4]}）`);
			items.push({ k, v: list(links.concat([night ? '夜生，八杀朝天大贵' : '昼生，非八杀朝天']), '；') });
			return;
		}
		if(/^(心性|智识)\(/.test(k)){
			const p = v.split('·');
			const lord = (p.find((x)=>/^主./.test(x)) || '').match(/^主(.)(.*)$/);
			const mode = p.find((x)=>SIGN_MODE.test(x));
			const flags = p.slice(1).filter((x)=>x !== mode && !/^主./.test(x)).join('').match(/逆|野逸|陷|落/g) || [];
			items.push({ k: k.replace('(', '（').replace(')', '）'), v: join([p[0], mode || '', lord ? join(['主星', fullName(lord[1]), DIGN[lord[2]] || lord[2]], ' ') : '', list(flags.map((x)=>(x === '逆' ? '逆行' : x)))], ' · ') });
			return;
		}
		if(/^(职业|行事)\(/.test(k)){
			const y = v.match(/^(.) (..)(?:·(\d+)宫)?$/);
			items.push({ k: k.replace('(', '（').replace(')', '）'), v: y ? join([fullName(y[1]), y[2], y[3] ? { k: 'house', v: y[3] } : ''], ' · ') : v });
			return;
		}
		if(k === '后天凶星'){ items.push({ k, v: list(v.split('、').map(fullName)) }); return; }
		items.push({ k, v: degText(v) });
	});
	return { items, pure, none };
}

// 「名：值」逐行;没有名的行归到 other 名下
const kvLines = (lines, other)=>lines.map((l)=>{ const m = l.match(/^([^：(（]{1,20})：(.+)$/); return m ? { k: m[1], v: degText(m[2]) } : (other ? { k: other, v: degText(l) } : null); }).filter(Boolean);
// 快照里留着的英文代号 → 界面上的说法
const CODE_WORD = { ptolemy: '托勒密', dorotheus: '多罗修斯', valens: '瓦伦斯', lilly: '利利', paulus: '保罗', bonatti: '博纳提', exaltation: '擢升', domicile: '本垣', rulership: '本垣', triplicity: '三分', term: '界', bound: '界', face: '面', decan: '面', benefic: '吉星', malefic: '凶星', 'T-Square': 'T 三角', 'Sign Stellium': '同座群星', Stellium: '群星', 'Grand Trine': '大三角', 'Grand Cross': '大十字', Yod: '上帝之指', Kite: '风筝' };
const plain = (v)=>`${v || ''}`.replace(/T-Square|Sign Stellium|Stellium|Grand Trine|Grand Cross|Yod|Kite|\b(?:ptolemy|dorotheus|valens|lilly|paulus|bonatti|benefic|malefic)\b|(?:exaltation|domicile|rulership|triplicity|bound|decan|face|term)(?![a-z])/g, (w)=>CODE_WORD[w] || w);
// 单字星名写全(只用在确知是星名的几项)
const bodyWords = (v)=>`${v || ''}`.split(/([；、：→\s()（）·+/])/).map((x)=>(/^[日月水金火木土天海冥]$/.test(x) ? PLANET_FULL[x] : x)).join('');

export function buildNatalDoc(snap, { now, extra = {}, level = 'curated' }){
	const fullDoc = level === 'full';
	const f = readNatal(snap);
	if(!f.order.length){ return null; }
	const B = f.bodies;
	const info = readInfo(snap);
	const cls = readClassical(snap);
	const L0 = snap.lines('起盘信息');
	const line = (re)=>L0.map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const birthM = line(/^(-?\d+-\d+-\d+ \d+:\d+:\d+)(?: (周.))?/);
	const birth = parseYmd(birthM[1]);
	const zoneM = line(/^时区：(\S+)\s*[，,]\s*(日生盘|夜生盘)/);
	const isDay = zoneM[2] !== '夜生盘';
	const geo = line(/^经度：(\S+?)[，,]\s*纬度：(\S+)/);
	const zodiacLine = L0.find((l)=>/黄道/.test(l) && !/：/.test(l)) || '';
	const [zodiacName, houseSys] = zodiacLine.split(/[，,]/).map((x)=>x.trim());
	const kv0 = (k)=>snap.kv('起盘信息', k);
	const head = [
		{ k: '出生', top: true, v: whenCell(birthM[1], zoneM[1]) },
		{ k: '地点', top: true, v: placeCell(geo[1], geo[2]) },
		{ k: '真太阳时', v: solarCell(kv0('真太阳时'), birthM[1]) },
		{ k: '昼夜', v: zoneM[2] || '' },
		{ k: '黄道', v: zodiacName },
		{ k: '宫制', v: houseSys },
		{ k: '上升', v: f.asc ? f.asc.cell : '' },
		{ k: '中天', v: f.mc ? f.mc.cell : '' },
		{ k: '命主星', v: fullName(kv0('命主星').split(/\s/)[0]) },
		{ k: '日主星', v: fullName(kv0('日主星')) },
		{ k: '时主星', v: fullName(kv0('时主星')) },
	];

	// ── 此刻
	const ascIdx = f.asc ? signIndex(f.asc.sign) : -1;
	const pf = birth ? profectionNow(birth, ascIdx, now) : null;
	const fd = birth ? firdariaNow(birth, isDay, now) : null;
	const nowSec = pf ? section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(nowParts(now))) },
		{ k: '周岁', v: num(pf.age) },
		{ k: '年小限', v: join([{ k: 'house', v: pf.house }, pf.sign], ' · '), hint: raw(`${pf.from} – ${pf.to}`) },
		{ k: '小限主星', v: pf.lord, hint: B[pf.lord] && B[pf.lord].pos ? join([B[pf.lord].pos.cell, B[pf.lord].house ? { k: 'house', v: B[pf.lord].house } : ''], ' · ') : '' },
		{ k: '法达主期', v: fd ? fd.lord : '', hint: fd ? raw(`${fd.from} – ${fd.to}`) : '' },
		{ k: '法达小期', v: fd && fd.sub ? fd.sub : '', hint: fd && fd.sub ? raw(`${fd.subFrom} – ${fd.subTo}`) : '' },
		{ k: '下一小期', v: fd ? fd.next : '', hint: fd ? raw(fd.subTo || fd.to) : '' },
	], { variant: 'now' })) : null;

	// ── 两光
	const sun = B['太阳'];
	const moon = B['月亮'];
	const over = snap.lines('古典格局').map((l)=>l.match(/^优势相位：(.+)$/)).filter(Boolean)[0];
	const overs = over ? over[1].split('；').map((x)=>x.match(/^(.+?)\((.+?)\) 凌驾 (.+?)\((.+?)\)·(.+)$/)).filter(Boolean).map((m)=>({ a: fullName(m[1]), as: m[2], b: fullName(m[3]), bs: m[4], asp: m[5], rule: m[5] === '四分' })) : [];
	const lum = [];
	if(sun && moon && sun.pos && moon.pos && sun.pos.lon !== null && moon.pos.lon !== null){
		const el = (moon.pos.lon - sun.pos.lon + 360) % 360;
		const phase = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'][Math.floor(el / 45)];
		const near = Math.min(el, 360 - el) <= 12 ? '近朔，月相最凶' : (Math.abs(el - 180) <= 12 ? '近望，月相最吉' : (el < 180 ? '朔后渐盈，月相论吉' : '望后渐亏，月相论凶'));
		lum.push({ k: '月相', v: phase, hint: raw(orbText(el)) }, { k: '月相吉凶', v: near }, { k: '月限', v: fullDoc ? moon.moonPhase || '' : '' });
		const hurt = [];
		if(['摩羯', '天蝎'].includes(moon.pos.sign)){ hurt.push(moon.pos.sign === '摩羯' ? '落陷宫' : '落降宫'); }
		if(WEAK_HOUSES.includes(moon.house)){ hurt.push('在六、八、十二宫'); }
		if((moon.rules || []).some((h)=>WEAK_HOUSES.includes(h))){ hurt.push('主六、八、十二宫'); }
		info.rays.filter((r)=>r.mid === '月亮' && BAD.has(r.a) && BAD.has(r.b)).forEach(()=>hurt.push('受火星、土星光线围攻'));
		overs.filter((o)=>o.b === '月亮' && o.rule && BAD.has(o.a)).forEach((o)=>hurt.push(o.a === '火星' ? '受火星宰制' : '受土星宰制'));
		f.aspects.filter((a)=>[a.a, a.b].includes('月亮') && [0, 90, 180].includes(parseInt(a.deg, 10))).forEach((a)=>{ const o = a.a === '月亮' ? a.b : a.a; if(BAD.has(o)){ hurt.push(`与${o}${{ 0: '相合', 90: '相刑', 180: '相冲' }[parseInt(a.deg, 10)]}`); } });
		lum.push({ k: '月亮受损', v: hurt.length ? list(hurt) : '未见' });
	}
	if(B['水星']){
		const links = [];
		info.mutual.concat(info.recv).forEach((r)=>{ if([r.a, r.b].includes('水星')){ links.push(r.a === '水星' ? r.b : r.a); } });
		f.aspects.filter((a)=>[a.a, a.b].includes('水星') && [0, 60, 90, 120, 180].includes(parseInt(a.deg, 10))).forEach((a)=>links.push(a.a === '水星' ? a.b : a.a));
		const good = links.some((x)=>GOOD.has(x));
		const bad = links.some((x)=>BAD.has(x));
		lum.push({ k: '水星随伴', v: good && bad ? '吉凶星皆有联系' : (good ? '近吉星，随之为吉' : (bad ? '近凶星，随之为凶' : '无吉凶星联系，取中性')) });
	}
	const lights = section('liangguang', 'chart', '两光与月相', kvs([
		{ k: '太阳', v: sun ? join([sun.pos.cell, { k: 'house', v: sun.house }, (cls.states['太阳'] || {}).sect], ' · ') : '' },
		{ k: '月亮', v: moon ? join([moon.pos.cell, { k: 'house', v: moon.house }, (cls.states['月亮'] || {}).sect], ' · ') : '' },
		...lum,
	]));

	// ── 行星
	const dignity = (b)=>(b.dignity ? list(splitItems(b.dignity)) : '');
	const planetRows = MAIN.filter((n)=>B[n] && B[n].pos).map((n)=>{
		const b = B[n];
		return [n, b.pos.cell, num(b.house || ''), b.rules ? list(b.rules.map((x)=>num(x)), ', ') : '', dignity(b), b.score !== undefined ? num(b.score) : '', list([b.retro ? '逆行' : (b.speed !== undefined ? '顺行' : ''), MOTION[b.pace] || '', b.critical ? '歧度' : ''])];
	});
	// 「星曜宫位 / 主宰宫」关掉的,这两列不出
	const cols = [['星', 'left'], ['位置', 'left'], ['宫', 'right', extra.showHouse !== 0], ['主宰宫（整宫）', 'left', extra.showRuler !== 0], ['本质尊贵', 'left'], ['得分', 'right'], ['运动', 'left']];
	const on = (row)=>row.filter((_, i)=>cols[i][2] !== false);
	const planets = section('xingyao', 'chart', '行星', table(on(cols.map((c)=>c[0])), planetRows.map(on), { aligns: on(cols.map((c)=>c[1])) }));

	const hy = groupLines(snap.lines('寿命格局'), ['生命主候选', '行星状态盘']);
	// 行星状态盘:「火：失位·西入·顺行·异宗派·第11宫」
	const phase = {};
	(hy['行星状态盘'] || []).forEach((l)=>{ const m = l.match(/^(.)：(.+)$/); if(m){ const x = m[2].split('·'); phase[fullName(m[1])] = { rise: x.find((v)=>/^(东出|西入)$/.test(v)) || '', sun: x.find((v)=>/^(核心|焦伤|日光束下)$/.test(v)) || '', off: x.includes('失位') }; } });
	// 「尊贵与主宰」按统一的容许度标灼伤、日光蔽匿,「古典」按各星自己的光圈判:两处不同时都写,后者注明口径
	const wide = sunMarks(snap);
	const stateRows = SEVEN.filter((n)=>cls.states[n]).map((n)=>{
		const s = cls.states[n];
		const ph = phase[n] || {};
		return [n, list([s.sect].concat(s.flags, ph.off ? ['失位'] : [])), list([s.sun || ph.sun, wide[n] && !`${s.sun || ph.sun || ''}`.startsWith(wide[n]) ? `${wide[n]}（统一容许度）` : '', ph.rise].filter(Boolean)), list(s.degree), s.mansion || '', s.apsis ? list(s.apsis.split('·')) : ''];
	});
	const states = section('zhuangtai', 'chart', '七政状态', table(['星', '宗派', '与太阳', '度数性质', '月站', '远近与迟疾'], stateRows), { on: 'text' });
	const lordRows = SEVEN.concat(['上升']).filter((n)=>n === '上升' ? f.asc : B[n]).map((n)=>{
		const s = cls.states[n] || {};
		const by = {};
		(s.lords || []).forEach(([k, v])=>{ by[k] = v; });
		const p = n === '上升' ? f.asc : B[n].pos;
		return [n, p.sign ? SIGN_LORD[signIndex(p.sign)] : '', p.term, fullName(by['面主']) || (snap.lines('埃及历').map((l)=>l.match(new RegExp(`^${n}：.*·面主(.)·`))).filter(Boolean).map((m)=>fullName(m[1]))[0] || ''), fullName(by['单度主星']), by['九分'] || '', fullName(by.Darijan)];
	});
	const lords = section('duzhu', 'chart', '各度主星', table(['星', '本垣主', '界主', '面主', '单度主', '九分座', 'Darijan'], lordRows), { on: 'text' });

	// ── 吉凶与力量
	const an = groupLines(snap.lines('古典格局'), ['古典格局', '优势相位', '相位动态', '传光', '不合意', '逐题主星', '偶然尊贵', '恒星触发', '行星时', '行星时制式', '昼时', '夜时', '埃及历', '巴比伦参照星', '相位格局', '分布权重', '气质评估', 'Almuten 总主', 'Almuten 逐星得分', '吉化/凶化', '阿拉伯点(扩展)', '护卫', '禁阻', '集光', '割光', '夺光']);
	const A = (k)=>an[k] || [];
	const acc = {};
	A('偶然尊贵').forEach((l)=>{ const m = l.match(/^(\S+) (-?\d+)（(.+)）$/); if(m){ acc[fullName(m[1])] = { n: Number(m[2]), why: m[3].split('·') }; } });
	const alm = {};
	A('Almuten 逐星得分').forEach((l)=>{ const m = l.match(/^(\S+) (-?\d+)$/); if(m){ alm[fullName(m[1])] = Number(m[2]); } });
	const bon = {};
	A('吉化/凶化').forEach((l)=>{
		const m = l.match(/^(\S+?)：(.+)$/);
		if(!m){ return; }
		const o = {};
		m[2].split('；').forEach((x)=>{ const y = x.match(/^(受惠|受厄)\[(.+)\]$/); if(y){ o[y[1]] = y[2].split('、').map((z)=>{ const w = z.match(/^(.)·(.+)$/); return w ? join([fullName(w[1]), w[2]], ' ') : z; }); } });
		bon[fullName(m[1])] = o;
	});
	const power = section('liliang', 'chart', '力量与吉凶', table(['星', '偶然尊贵', '构成', '受惠', '受厄', '胜主得分'], SEVEN.filter((n)=>acc[n] || bon[n]).map((n)=>[n, acc[n] ? num(acc[n].n) : '', acc[n] ? list(acc[n].why) : '', list((bon[n] || {})['受惠'] || []), list((bon[n] || {})['受厄'] || []), alm[n] !== undefined ? num(alm[n]) : '']), { aligns: ['left', 'right', 'left', 'left', 'left', 'right'] }), { on: 'text' });

	// ── 接纳互容、围攻、优势位置
	const ov = readOverview(cls.g['古典格局'] || []);
	const pureCell = (a, b)=>{ const v = ov.pure[`${a}|${b}`]; return v ? list(v.split('·'), ' · ') : ''; };
	const recRows = info.mutual.map((m)=>[m.kind, m.a, list(m.whyA), m.b, list(m.whyB), pureCell(m.a, m.b) || pureCell(m.b, m.a)]).concat(info.recv.map((r)=>[r.refuse ? '接纳（拒绝）' : r.kind, r.b, list(r.why), r.a, list(r.own), pureCell(r.b, r.a)]));
	const reception = section('jiena', 'relation', '接纳与互容', [
		trimTable(table(['关系', '两方', '凭据', '有情无情'], recRows.map((r)=>[r[0], /互容/.test(r[0]) ? join([r[1], '与', r[3]], ' ') : `${r[1]} 纳 ${r[3]}`, isBlankCell(r[4]) ? r[2] : join([r[2], r[4]], ' ／ '), r[5]]))),
		snap.lines('古典格局').length ? kvs([{ k: '不合意', v: list((A('不合意')[0] || '').split('；').map((x)=>x.match(/^(.+?) 与 (.+?) 不合意$/)).filter(Boolean).map((m)=>join([fullName(m[1]), fullName(m[2])], ' – '))) }]) : null,
	]);
	const sg = [];
	const SG_KIND = /^(.+?)(（逆行）)? 被 (.+) (围攻|围荣|围耀)（(.+?)）(.*)$/;
	let last = null;
	(cls.g['围攻详断'] || []).forEach((l)=>{
		const m = l.match(SG_KIND);
		if(m){
			const two = m[3].split(' 与 ').map((x)=>x.match(/^(.+?)（(.+)）$/)).filter(Boolean);
			// 一颗星只写一次名字:「土星 秋·受制·围魏救赵」
			last = { row: [m[4], m[5], list(two.map((x)=>fullName(x[1])), ' – '), fullName(m[1]), list(two.map((x)=>join([fullName(x[1]), list(x[2].split('·'), ' · ')], ' ')).concat(m[6] ? [m[6].replace(/^·/, '')] : []), '；'), '', ''] };
			sg.push(last.row);
			return;
		}
		const e = l.match(/^(协防|断语)：(.+)$/);
		if(e && last){ last.row[e[1] === '协防' ? 5 : 6] = degText(e[2]); }
	});
	const rays = [];
	info.rays.forEach((r)=>{ const row = [r.mid, list([join([r.a, raw(`${r.da}°`)], ' '), join([r.b, raw(`${r.db}°`)], ' ')], ' – '), natureOf(r.a, r.b)]; const id = JSON.stringify(row); if(!rays.some((x)=>x.id === id)){ rays.push({ id, row }); } });
	const flanks = [];
	info.press.forEach((r)=>flanks.push(['胁迫（夹宫）', list([r.a, r.b], ' – '), { k: 'house', v: r.house }, natureOf(r.a, r.b), '']));
	info.flank.forEach((r)=>flanks.push(['夹星', list([r.a, r.b], ' – '), r.mid, natureOf(r.a, r.b), '']));
	(cls.g['围绕'] || []).forEach((l)=>{ const m = l.match(/^(.+?) 与 (.+?) 围绕 (.+?)（跨([\d.]+)˚）$/); if(m){ flanks.push(['围绕', list([fullName(m[1]), fullName(m[2])], ' – '), fullName(m[3]), natureOf(fullName(m[1]), fullName(m[2])), raw(`${m[4]}°`)]); } });
	const siege = section('weigong', 'relation', '围攻与夹辅', [
		trimTable(table(['形式', '性质', '两侧', '居中', '两侧状态', '协防', '断语'], sg)),
		subhead('光线围攻'), trimTable(table(['居中', '两侧', '两侧性质'], rays.map((x)=>x.row))),
		subhead('夹宫、夹星与围绕'), trimTable(table(['形式', '两侧', '居中', '两侧性质', '跨度'], flanks, { aligns: ['left', 'left', 'left', 'left', 'right'] })),
	]);
	const overSec = section('youshi', 'relation', '优势位置与宰制', table(['在上', '所在', '在下', '所在', '相位', '宰制'], overs.slice().sort((x, y)=>Number(y.rule) - Number(x.rule)).map((o)=>[o.a, o.as, o.b, o.bs, o.asp, o.rule ? '宰制' : ''])), { on: 'text' });

	// ── 相位
	const signAspRows = [];
	const signSeen = new Set();
	((snap.tables('相位').find((x)=>!x.headers.includes('误差')) || { rows: [] }).rows).forEach((r)=>{ const a = bodyOf(r[0]).name; const b = bodyOf(r[2]).name; const key = [a, b].sort().join('|'); if(!signSeen.has(key)){ signSeen.add(key); signAspRows.push([a, aspectName(r[1]), b]); } });
	const aspTable = (rows)=>table(['星', '相位', '角度', '星', '入离', '误差'], rows.map((a)=>[a.a, aspectName(a.deg), raw(a.deg), a.b, a.phase, raw(orbText(a.orb))]), { aligns: ['left', 'left', 'right', 'left', 'left', 'right'] });
	// 方阵:左下是度数相位,右上是星座相位;居上一方与宰制标在右上
	const mainNames = MAIN.concat(['上升', '中天']).filter((n)=>f.aspects.some((a)=>a.a === n || a.b === n) || SEVEN.includes(n)).filter((n)=>!['上升', '中天'].includes(n));
	const cells = {};
	const at = (n)=>mainNames.indexOf(n);
	f.aspects.forEach((a)=>{ const i = at(a.a); const j = at(a.b); if(i >= 0 && j >= 0){ cells[`${Math.max(i, j)}|${Math.min(i, j)}`] = { deg: parseInt(a.deg, 10), phase: `${a.phase || ''}`.charAt(0), orb: raw(orbText(a.orb)) }; } });
	const DEG_OF = { 合相: 0, 六合: 60, 刑: 90, 拱: 120, 冲: 180 };
	signAspRows.forEach(([a, k, b])=>{ const i = at(a); const j = at(b); if(i >= 0 && j >= 0 && DEG_OF[k] !== undefined){ cells[`${Math.min(i, j)}|${Math.max(i, j)}`] = { deg: DEG_OF[k], phase: '', orb: '' }; } });
	overs.forEach((o)=>{ const i = at(o.a); const j = at(o.b); const c = cells[`${Math.min(i, j)}|${Math.max(i, j)}`]; if(c){ c.over = i < j ? 'row' : 'col'; c.rule = o.rule; } });
	const grid = mainNames.length > 2 ? { type: 'aspectgrid', on: 'paper', span: '6,7,8', names: mainNames, cells, legend: '左下：度数相位，入相、离相与误差。右上：星座相位，◂ 行上的星居上方，▴ 列上的星居上方，红框为宰制。' } : null;
	const minorAsp = aspTable(f.aspects.filter((a)=>!(MAIN.includes(a.a) && MAIN.includes(a.b))));
	const mainAsp = aspTable(f.aspects.filter((a)=>MAIN.includes(a.a) && MAIN.includes(a.b)));
	const aspects = section('xiangwei', 'relation', '相位', [
		grid, grid ? inText(mainAsp) : mainAsp,
		...(grid ? [onPaper(subhead('传光、同纬与映点'))] : []),
		kvs([
			{ k: '传光', v: list((A('传光')[0] || '').split('；').map((x)=>x.match(/^(.+?) 自 (.+?) 日? ?传光予 (.+)$/) || x.match(/^(.+?) 自 (.+?) 传光予 (.+)$/)).filter(Boolean).map((m)=>join([fullName(m[2]), fullName(m[1]), fullName(m[3])], ' → '))) },
			...motionItems(snap),
			...['集光', '禁阻', '割光', '夺光'].map((k)=>({ k, v: A(k).join('；') })),
			{ k: '护卫', v: list(A('护卫').join('；').split('；').filter(Boolean).map((x)=>{ const m = x.match(/^(.+?) 护卫 (.+?)（距-?([\d.]+)[°˚]）$/); return m ? `${fullName(m[1])} 护卫 ${fullName(m[2])}（${m[3]}°）` : x; }), '；') },
			{ k: '同纬', v: list(info.para.map((g)=>list(g, ' – ')), '；') },
			{ k: '反纬', v: list(contraOnce(info.contra).map((c)=>join([c.a, list(c.b)], ' – ')), '；') },
			{ k: '映点接触', v: list(info.antis.map((x)=>join([x.a, x.b, x.kind, raw(orbText(x.orb))], ' ')), '；') },
		]),
		...(minorAsp ? [subhead('虚点与小行星'), minorAsp] : []),
	]);

	// ── 宫位
	const topics = {};
	(snap.table('古典·派生宫转宫') || { rows: [] }).rows.forEach((r)=>{ const m = `${r[0]}`.match(/^(\d+)·(.+)$/); if(m){ topics[m[1]] = m[2].split('·'); } });
	const whole = (snap.table('主宰星链') || { rows: [] }).rows.map((r)=>({ no: parseInt(r[0], 10), sign: canonSign(r[1]), lord: fullName(r[2]), at: houseNo(r[3]), in: canonSign(r[4]) }));
	const quad = (snap.table('分宫制宫神星表') || { rows: [] }).rows.map((r)=>({ no: parseInt(r[0], 10), sign: canonSign(r[1]), lord: fullName(r[2]), at: houseNo(r[3]), in: canonSign(r[4]) }));
	const twoWay = fullDoc && quad.length > 0;
	const houses = section('gongwei', 'chart', '十二宫', twoWay ? oneSystem(table(['宫', '主事', '宫头', '界主', '宫内星', '宫主', '落宫', '落座', '座', '宫主', '落宫', '落座'], f.cusps.map((c)=>{
		const w = whole.find((x)=>x.no === c.no) || {};
		const q = quad.find((x)=>x.no === c.no) || {};
		return [num(c.no), list(topics[c.no] || []), c.pos ? c.pos.cell : '', c.pos ? c.pos.term : '', list(f.order.filter((n)=>MAIN.includes(n) && B[n].house === c.no)), q.lord, num(q.at || ''), q.in, w.sign, w.lord, num(w.at || ''), w.in];
	}), { aligns: ['right', 'left', 'left', 'left', 'left', 'left', 'right', 'left', 'left', 'left', 'right'], groups: [{ n: 5, t: '' }, { n: 3, t: houseSys || '分宫制' }, { n: 4, t: '整宫制' }] })) : table(['宫', '主事', '宫头', '界主', '整宫座', '宫主', '宫内星'], f.cusps.map((c)=>{
		const w = whole.find((x)=>x.no === c.no) || { sign: f.asc ? SIGNS[(ascIdx + c.no - 1) % 12] : '', lord: f.asc ? SIGN_LORD[(ascIdx + c.no - 1) % 12] : '' };
		const inside = f.order.filter((n)=>MAIN.includes(n) && B[n].house === c.no);
		return [num(c.no), list(topics[c.no] || []), c.pos ? c.pos.cell : '', c.pos ? c.pos.term : '', w.sign, w.lord ? join([w.lord, B[w.lord] ? { k: 'house', v: B[w.lord].house } : ''], ' · ') : '', list(inside)];
	}), { aligns: ['right'] }));
	const lordsAll = twoWay ? null : section('gongzhu2', 'detail', '宫主：整宫制与分宫制', [
		subhead('整宫制'), table(['宫', '星座', '宫主', '落宫', '落座'], whole.map((r)=>[num(r.no), r.sign, r.lord, num(r.at), r.in]), { aligns: ['right', 'left', 'left', 'right'] }),
		...(quad.length ? [subhead(houseSys || '分宫制'), table(['宫', '宫头座', '宫主', '落宫', '落座'], quad.map((r)=>[num(r.no), r.sign, r.lord, num(r.at), r.in]), { aligns: ['right', 'left', 'left', 'right'] })] : []),
	], { level: 'full' });

	// ── 古典格局
	const patt = section('gudiange', 'pattern', '古典格局', kvs([
		...ov.items,
		{ k: '上升宿', v: (cls.g['上升宿'] || [])[0] },
		{ k: '相位格局', v: plain(A('相位格局').join('；')).replace(/,/g, '，') },
		...markItems(snap),
		{ k: '未见', v: list(ov.none) },
	]));
	const subj = section('zhutizhu', 'pattern', '各事主星', table(['事', '宫', '自然主星', '主星'], (A('逐题主星')[0] || '').split('；').map((x)=>x.match(/^(.+?)（(\d+)宫·自然象征(.)）主星(.+)$/)).filter(Boolean).map((m)=>[m[1], num(m[2]), fullName(m[3]), fullName(m[4])]), { aligns: ['left', 'right'] }));

	const fixes = snap.lines('寿命格局').map((l)=>l.match(/^修正：(.)·(.+?)\(Δ(-?[\d.]+)\)·(吉星|凶星|焦伤|benefic|malefic|combust)$/)).filter(Boolean);
	const hyLines = snap.lines('寿命格局').filter((l)=>!fixes.some((m)=>m[0] === l)).filter((l)=>/^(区分|生命主\(Hyleg\)|寿主星\(Alcocoden\)|与生命主相照|预测寿数|盘主体系|取主法|朔\/望月|寿主星细节|修正|医疗危机|生命主受克|生命主部位)/.test(l)).filter((l)=>!/^区分/.test(l));
	const life = section('shouming', 'pattern', '寿命格局', [
		kvs(hyLines.map((l)=>{ const m = l.match(/^([^：≈]+?)\s*(?:：|≈)\s*(.+)$/); if(!m){ return null; } const p = m[2].match(/^(\S) (.+?)（第(\d+)宫）$/); const pp = p ? posOf(p[2]) : null; return { k: m[1].trim(), v: pp ? join([fullName(p[1]), pp.cell, { k: 'house', v: Number(p[3]) }], ' · ') : (m[1].trim() === '与生命主相照' && m[2] === '合' ? '合相' : /^.$/.test(m[2]) ? fullName(m[2]) : (m[1].trim() === '生命主部位' ? list(m[2].split(/[·、]/)) : bodyWords(plain(degText(m[2]))))) }; }).filter(Boolean)),
		table(['寿数修正', '相位', '性质', '年数'], fixes.map((m)=>[fullName(m[1]), m[2], { benefic: '吉星', malefic: '凶星', 吉星: '吉星', 凶星: '凶星' }[m[4]] || '', num(`${Number(m[3]) > 0 ? '+' : ''}${m[3]}`)]), { aligns: ['left', 'left', 'left', 'right'] }),
		table(['生命主候选', '宫', '状态'], (hy['生命主候选'] || []).map((l)=>l.match(/^(.+?) 第(\d+)宫·(.+)$/)).filter(Boolean).map((m)=>[fullName(m[1]), num(m[2]), list(m[3].split('·').filter((x)=>!/^(?:rank=|权重)/.test(x)))]), { aligns: ['left', 'right'] }),
	]);
	const emT = snap.table('古典·显赫计分');
	const emL = snap.lines('古典·显赫计分');
	const emSum = emL.map((l)=>l.match(/^总分 (.+?) → (.+?)（/)).filter(Boolean)[0];
	const emLord = emL.map((l)=>l.match(/^主宰光体\(predominator\)：(.+?)\(日 (\S+) 分 \/ 月 (\S+) 分；(.+)\)。庙主=(\S+?)，界主=(\S+?)；.*主宰主星 ([^\s。]+)/)).filter(Boolean)[0];
	const em = section('xianhe', 'pattern', '显赫程度', [
		emT ? table(['指标', '满足要素', '小分'], emT.rows.map((r)=>[r[0].replace(/\((.)\)$/, (a, c)=>`（${fullName(c)}）`), r[1], num(r[2])]), { aligns: ['left', 'left', 'right'] }) : null,
		kvs([
			{ k: '总分', v: emSum ? join([raw(emSum[1]), emSum[2]], ' · ') : '' },
			{ k: '主宰光体', v: emLord ? fullName(emLord[1]) : '' },
			{ k: '主宰主星', v: emLord ? fullName(emLord[7]) : '' },
			{ k: '日月同座', v: emL.some((l)=>/^日月同座\(近朔\)/.test(l)) ? '近朔，两光合一，显赫判读宜降级看待' : '' },
		]),
	]);
	const temper = section('qizhi', 'pattern', '气质与分布', kvs([
		{ k: '胜主', v: fullName(A('Almuten 总主')[0]) },
		...A('气质评估').join('').replace(/^气质 /, '').split('；').map((x, i)=>({ k: i ? '性质' : '气质', v: i ? x.replace(/^性质 /, '') : list(x.split(/\s+/).map((y)=>{ const m = y.match(/^(.+?)\((.+?)\)(\d+)$/); return m ? join([`${m[1]}（${m[2]}）`, num(m[3])], ' ') : y; })) })),
		...A('分布权重').join('').split('；').map((x)=>x.trim().match(/^(\S+) (.+)$/)).filter(Boolean).map((m)=>({ k: m[1], v: m[1] === '元素' ? list(m[2].split(/\s+/).map((y)=>{ const q = y.match(/^([火土风水])(\d+)$/); return q ? join([`${q[1]}象`, num(q[2])], ' ') : y; })) : m[2] })),
	]));

	// ── 希腊点、十二分度、映点、主宰星链
	const lotT = (snap.table('希腊点') || { rows: [] }).rows;
	const ext = A('阿拉伯点(扩展)').map((l)=>l.match(/^(.+?)（([^（）]+)）：(.+)$/)).filter(Boolean);
	const lotNames = new Set();
	const lotRows = lotT.map((r)=>{ const b = bodyOf(r[0]); const p = posOf(r[1]); lotNames.add(b.name); return p ? [b.name, p.cell, num(b.house || houseNo(r[2]) || ''), p.term, SIGN_LORD[signIndex(p.sign)]] : null; }).filter(Boolean);
	['福点'].filter((n)=>B[n] && !lotNames.has(n)).forEach((n)=>lotRows.unshift([n, B[n].pos.cell, num(B[n].house || ''), B[n].pos.term, SIGN_LORD[signIndex(B[n].pos.sign)]]));
	const lotMerged = [];
	lotRows.forEach((r)=>{
		const same = lotMerged.find((x)=>x.key === `${r[1].s}|${r[1].d}|${r[1].m}`);
		if(same){ same.names.push(r[0]); }else{ lotMerged.push({ key: `${r[1].s}|${r[1].d}|${r[1].m}`, names: [r[0]], row: r }); }
	});
	const lots = section('xiladian', 'chart', '希腊点', table(['点', '位置', '宫', '界主', '本垣主'], lotMerged.map((x)=>[alias(x.names)].concat(x.row.slice(1))), { aligns: ['left', 'left', 'right'] }));
	const chain = {};
	snap.lines('主宰星链').forEach((l)=>{ const m = l.match(/^(.)：(.+)$/); if(m && /→|^.$/.test(m[2])){ chain[fullName(m[1])] = m[2].split(' → ').map(fullName); } });
	const dod = {};
	(snap.table('12分度') || { rows: [] }).rows.forEach((r)=>{ dod[bodyOf(r[0]).name] = posOf(r[2]); });
	const sub = section('fenyingdian', 'chart', '十二分度、映点与主宰链', trimTable(table(['星', '十二分度', '映点', '反映点', '主宰链'], MAIN.filter((n)=>B[n]).map((n)=>[n, dod[n] ? dod[n].cell : '', B[n].antiscia ? B[n].antiscia.cell : '', B[n].contra ? B[n].contra.cell : '', chain[n] ? list(chain[n], ' → ') : '']))), { on: 'text' });

	// ── 恒星
	const detail = {};
	snap.kvs('盘面细节').forEach((it)=>{ detail[it.k] = it.v; });
	const stars = [];
	const starText = A('恒星触发').join('；');
	starText.replace(/([^；\s]+) (合|冲|刑|拱|六合) ([^；\s]+?)·(\d+˚\S+?分)；位于 . 界·容许([\d.]+)˚·([^；]+)/g, (all, a, asp, st, pos, orb, by)=>{ if(!stars.some((r)=>r[0] === fullName(a) && r[2] === st)){ stars.push([fullName(a), asp, st, raw(orbText(orb)), by]); } return all; });
	`${detail['恒星相位'] || ''}`.split('、').forEach((x)=>{ const m = x.match(/^(日|月|水|金|火|木|土|天|海|冥|北交|南交|上升|天顶|福点)(六合|合|冲|刑|拱)(.+?)\(([\d.]+)˚\)$/); if(m && !stars.some((r)=>r[0] === fullName(m[1]) && r[2] === m[3])){ stars.push([fullName(m[1]), m[2], m[3], raw(orbText(m[4])), '']); } });
	// 汇合恒星:一行星名、下面几行是与它同度的恒星;误差由两边度数相减
	const starPos = {};
	let starAt = '';
	const withStars = snap.lines('行星');
	withStars.slice(withStars.indexOf('◆ 汇合恒星') + 1 || withStars.length).forEach((l)=>{
		const m = l.match(/^([^：|]+)：(-?\d+˚.+)$/);
		if(!m){ const b = bodyOf(l); starAt = b.house ? b.name : ''; return; }
		const at = posOf(m[2]);
		if(!at || !starAt){ return; }
		starPos[m[1]] = at.cell;
		if(stars.some((r)=>r[0] === starAt && r[2] === m[1])){ return; }
		const own = B[starAt] && B[starAt].pos;
		const off = own && own.lon !== null && at.lon !== null ? Math.abs(((own.lon - at.lon + 540) % 360) - 180) : null;
		stars.push([starAt, '合', m[1], off === null ? '' : raw(orbText(off)), '']);
	});
	const starOrder = (n)=>{ const i = f.order.indexOf(n); return i < 0 ? 999 : i; };
	const starRows = stars.map((r, i)=>[r, i]).sort((x, y)=>starOrder(x[0][0]) - starOrder(y[0][0]) || x[1] - y[1]).map(([r])=>[r[0], r[1], r[2], starPos[r[2]] || '', r[3], r[4]]);
	const starSec = section('hengxing', 'relation', '恒星', trimTable(withPlainStars(snap, table(['星', '相位', '恒星', '恒星位置', '误差'], starRows.map((r)=>[r[0], r[1], isBlankCell(r[5]) ? r[2] : join([r[2], r[5]], ' · '), r[3], r[4]]), { aligns: ['left', 'left', 'left', 'left', 'right'] }))));

	// ── 行星时、旬、巴比伦、气候带
	const hours = snap.lines('古典格局').find((l)=>/^行星时：/.test(l)) || '';
	const hm = hours.match(/值日星 (.)（日出 (.+?) \/ 日落 (.+?)）/) || [];
	const curHour = (A('昼时').concat(A('夜时')).join(' / ').match(/(\d+)\.(.)←当前/) || []);
	const klim = snap.lines('古典·气候带')[0] || '';
	const kM = klim.match(/归入第 (\d+) 气候带（(.+?)）/);
	const bab = (A('巴比伦参照星')[0] || '').split('；').map((x)=>x.match(/^(\S+) (合|近)参照星 (.+?)\((.+?)\)·距([\d.]+)˚$/)).filter(Boolean).map((m)=>[fullName(m[1]), m[2], m[3], m[4], raw(orbText(m[5]))]);
	const decans = snap.lines('埃及历').map((l)=>l.match(/^(\S+?)：第(\d+)旬 (\S+?)(\d)\((.+?)˚\)·埃及名 (.+?)·面主(.)·塔罗(\S+?)「(.+?)」$/)).filter(Boolean).map((m)=>[fullName(m[1]), join([canonSign(m[3]), raw(m[4])], ' '), raw(m[6]), fullName(m[7]), join([m[8], m[9]], ' ')]);
	const eg = groupLines(snap.lines('埃及历'), ['◆ 各行星落旬', '◆ 上升旬详情', '◆ 埃及民用历']);
	const egypt = section('xun', 'chart', '旬与埃及历', [
		inText(table(['星', '旬', '埃及名', '面主', '塔罗'], decans)),
		onPaper(table(['点', '旬', '埃及名', '面主', '塔罗'], decans.filter((r)=>!SEVEN.includes(r[0])))),
		kvs(kvLines(eg['◆ 上升旬详情'] || []).concat(kvLines(eg['◆ 埃及民用历'] || [], '埃及民用历'))),
	]);
	const timeSec = section('xingxingshi', 'chart', '行星时、气候带与参照星', [
		kvs([
			{ k: '值日星', v: fullName(hm[1]) }, { k: '行星时', v: curHour[2] ? join([{ k: 'nth', v: Number(curHour[1]), u: '时' }, fullName(curHour[2])], ' · ') : '' },
			{ k: '日出', v: raw(hm[2]) }, { k: '日落', v: raw(hm[3]) },
			{ k: '气候带', v: kM ? join([{ k: 'nth', v: Number(kM[1]), u: '带' }, list(kM[2].split('·'))], ' · ') : '' },
			{ k: '天狼偕日升', v: raw(((A('埃及历')[0] || '').match(/天狼偕日升 (\S+?)；/) || [])[1] || '') },
		]),
		inText(table(['星', '距离', '巴比伦参照星', '方位', '误差'], bab, { aligns: ['left', 'left', 'left', 'left', 'right'] })),
	]);

	// ── 盘面细节:古典判断要用的
	const det = detailBlocks(snap);
	const detailSec = section('xijie', 'pattern', '盘面细节', det.curated);
	const body = section('shenti', 'chart', '身体部位', kvs((cls.g['身体部位(Melothesia)'] || []).map((l)=>l.match(/^(.)：(.+)$/)).filter(Boolean).map((m)=>({ k: fullName(m[1]), v: list(m[2].split(/[·、]/)) }))), { on: 'text' });

	// ── 落座描述(原文)
	const possBy = {};
	let possAt = '';
	snap.lines('可能性').forEach((l)=>{ if(/^.$/.test(l)){ possAt = fullName(l); possBy[possAt] = possBy[possAt] || []; }else if(possAt){ possBy[possAt].push(l); } });
	const poss = [].concat(...MAIN.filter((n)=>possBy[n] && possBy[n].length).map((n)=>[subhead(n), quote(possBy[n])]));
	const possSec = section('luozuo', 'source', '行星落座描述', poss);

	// ── 其余虚点与小行星
	const others = f.order.filter((n)=>!MAIN.includes(n) && !lotNames.has(n) && B[n].pos);
	const otherSec = section('xudian', 'chart', '其他虚点与小行星', table(['点', '位置', '宫', '界主', '运动'], others.map((n)=>[n, B[n].pos.cell, num(B[n].house || ''), B[n].pos.term, B[n].retro ? '逆行' : '']), { aligns: ['left', 'left', 'right'] }), { on: 'text' });
	const outer = f.order.filter((n)=>B[n].pos && !SEVEN.includes(n) && (!lotNames.has(n) || n === '福点') && !['上升', '中天', '天顶', '下降', '天底'].includes(n));
	const outerSec = section('waiwai', 'chart', '三王星、交点与虚点', trimTable(table(['点', '位置', '宫', '界主', '十二分度', '映点', '反映点', '度数性质', '运动'], outer.map((n)=>[n, B[n].pos.cell, num(B[n].house || ''), B[n].pos.term, dod[n] ? dod[n].cell : '', B[n].antiscia ? B[n].antiscia.cell : '', B[n].contra ? B[n].contra.cell : '', (det.by[n] || {}).deg || '', join([B[n].retro ? '逆行' : '', (det.by[n] || {}).pace !== undefined ? raw(`${det.by[n].pace}%`) : '', (det.by[n] || {}).acce || ''], ' ')]), { aligns: ['left', 'left', 'right'] })), { on: 'paper' });

	// ── 完整档
	const coordRows = f.order.filter((n)=>B[n].coord || B[n].speed !== undefined).map((n)=>{ const c = B[n].coord || []; return [n].concat([0, 1, 2, 3, 4, 5, 6].map((i)=>degCell(c[i])), [B[n].speed !== undefined ? raw(`${B[n].speed}°`) : '', Number(B[n].mean) ? raw(`${B[n].mean}°`) : '', B[n].pace || '']); });
	const coord = section('zuobiao', 'detail', '天文坐标与速度', trimTable(table(['星', '黄经', '黄纬', '赤经', '赤纬', '地平高度', '视高度', '地平方位', '日速', '平均日速', '快慢'], coordRows, { aligns: ['left'].concat(Array(9).fill('right')) })), { level: 'full' });
	const signAsp = section('xingzuoxiangwei', 'detail', '星座相位', table(['星', '相位', '星'], signAspRows), { level: 'full', on: 'text' });
	const klT = snap.table('古典·气候带');
	const climate = section('qihoudai', 'detail', '各星座上升时度', klT ? table(klT.headers, klT.rows.map((r)=>[canonSign(r[0]), degCell(r[1]), raw(r[2])]), { aligns: ['left', 'right', 'right'] }) : null, { level: 'full' });
	const antisAll = section('yingdian2', 'detail', '虚点与小行星的十二分度、映点', table(['点', '十二分度', '映点', '反映点'], f.order.filter((n)=>!MAIN.includes(n) && (B[n].antiscia || dod[n])).map((n)=>[n, dod[n] ? dod[n].cell : '', B[n].antiscia ? B[n].antiscia.cell : '', B[n].contra ? B[n].contra.cell : ''])), { level: 'full', on: 'text' });
	const extSec = section('alabodian', 'detail', '阿拉伯点（扩展）', table(['点', '类', '位置', '界主'], ext.map((m)=>{ const p = posOf(m[3]); return p ? [m[1], m[2] === '核心' ? '类·核心' : m[2], p.cell, p.term] : null; }).filter(Boolean)), { level: 'full' });
	const scheme = section('fanshi', 'detail', '世界范式盘', bullets(snap.lines('古典·世界范式盘').map((l)=>degText(l.replace(/^· /, '')))), { level: 'full' });
	const detail2 = section('xijie2', 'detail', '盘面细节（续）', det.extra, { level: 'full' });
	const hourRows = [['昼', A('昼时')], ['夜', A('夜时')]].map(([k, v])=>[k, list(v.join(' / ').split(' / ').map((x)=>x.replace(/^\d+\./, '').replace(/←当前/, '')).filter(Boolean).map(fullName), ' → ')]).filter((r)=>r[1].v.length);
	const hoursAll = section('xingshibiao', 'detail', '全日行星时', table(['昼夜', '次序'], hourRows), { level: 'full' });
	const orient = section('dongchuxiru', 'detail', '东出与西入', table(['星', '东出星', '西入星'], f.order.filter((n)=>[B[n].east, B[n].west].some((x)=>x && x !== '—')).map((n)=>[n, list(names(B[n].east === '—' ? '' : B[n].east)), list(names(B[n].west === '—' ? '' : B[n].west))])), { level: 'full', on: 'text' });
	const noteOf = (title, re)=>(snap.lines(title).map((l)=>l.match(re)).filter(Boolean)[0] || [])[1] || '';
	const rule = (kv0('排盘规则').match(/【(.+?)】/g) || []).map((x)=>x.slice(1, -1));
	const more = section('koujing', 'detail', '计算口径', kvs([
		{ k: '时间基准', v: basisCell(kv0('时间基准')) }, { k: '四柱日界', v: list(rule, '；') }, { k: '细节口径', v: det.calibre },
		{ k: '显赫计分', v: noteOf('古典·显赫计分', /^.+?。(五指标.+?)。?$/) },
		{ k: '显赫分档', v: noteOf('古典·显赫计分', /^总分 .+?（(≥.+?)）/) },
		{ k: '主宰光体', v: emLord ? list([join(['太阳', raw(emLord[2])], ' '), join(['月亮', raw(emLord[3])], ' ')].concat(emLord[4].split('·').map((x)=>{ const m = x.match(/^(.+?)\((\d+)\)$/); return m ? join([m[1], raw(`(${m[2]})`)], ' ') : x; })).concat([join(['庙主', fullName(emLord[5])], ' '), join(['界主', fullName(emLord[6])], ' ')])) : '' },
		{ k: '主宰主星取法', v: noteOf('古典·显赫计分', /当前判法=(.+?) →/) },
		{ k: '上升时度', v: degText(noteOf('古典·气候带', /^(斜升时度.+?)。?$/)) },
		{ k: '旬的原位', v: noteOf('埃及历', /原位\(古代恒星序\)(第\d+旬(?:·星认定 (?!待核).+)?)/) },
		{ k: '转宫法', v: noteOf('古典·派生宫转宫', /^转宫法：(.+?)。下表/) },
		{ k: '寿命格局', v: noteOf('寿命格局', /^备注：(.+?)。?$/).replace(/ v\d+：/, '：') },
	]), { level: 'full' });

	// ── 七政档案(版面):七颗星作列,各项作行,一颗星从上看到底
	const S7 = SEVEN.filter((n)=>B[n] && B[n].pos);
	const lordOf = {}; lordRows.forEach((r)=>{ lordOf[r[0]] = r; });
	const stOf = {}; stateRows.forEach((r)=>{ stOf[r[0]] = r; });
	const decOf = {}; decans.forEach((r)=>{ decOf[r[0]] = r; });
	const babOf = {}; bab.forEach((r)=>{ babOf[r[0]] = r; });
	const partOf = {}; (cls.g['身体部位(Melothesia)'] || []).forEach((l)=>{ const m = l.match(/^(.)：(.+)$/); if(m){ partOf[fullName(m[1])] = list(m[2].split(/[·、]/)); } });
	const D = (n, k)=>(det.by[n] || {})[k];
	const signed = (v)=>(v === undefined || v === '' ? '' : raw(v));
	const groups = [
		[['宗派', (n)=>(stOf[n] || [])[1]], ['与太阳', (n)=>(stOf[n] || [])[2]], ['与日相位', (n)=>D(n, 'sun')], ['东出星', (n)=>list(names(!B[n].east || B[n].east === '—' ? '' : B[n].east)), 1], ['西入星', (n)=>list(names(!B[n].west || B[n].west === '—' ? '' : B[n].west)), 1]],
		[['度数性质', (n)=>{ const a = (stOf[n] || [])[3]; return a && !isBlankCell(a) ? a : D(n, 'deg'); }], ['月站', (n)=>(stOf[n] || [])[4]], ['远近与迟疾', (n)=>(stOf[n] || [])[5]]],
		[['本垣主', (n)=>(lordOf[n] || [])[1]], ['界主', (n)=>(lordOf[n] || [])[2]], ['面主', (n)=>(lordOf[n] || [])[3]], ['单度主', (n)=>(lordOf[n] || [])[4]], ['九分座', (n)=>(lordOf[n] || [])[5]], ['Darijan', (n)=>(lordOf[n] || [])[6]], ['十二分度', (n)=>(dod[n] ? dod[n].cell : '')], ['映点', (n)=>(B[n].antiscia ? B[n].antiscia.cell : '')], ['反映点', (n)=>(B[n].contra ? B[n].contra.cell : '')], ['主宰链', (n)=>(chain[n] ? list(chain[n].slice(1), ' → ') : '')]],
		[['偶然尊贵', (n)=>(acc[n] ? join([num(acc[n].n), list(acc[n].why)], ' · ') : '')], ['受惠', (n)=>list((bon[n] || {})['受惠'] || [])], ['受厄', (n)=>list((bon[n] || {})['受厄'] || [])], ['胜主得分', (n)=>(alm[n] !== undefined ? num(alm[n]) : '')], ['偶然尊贵总分', (n)=>signed(D(n, 'acc'))], ['波斯尊贵总分', (n)=>signed(D(n, 'per'))], ['AstroDynes 力量', (n)=>(D(n, 'dyn') ? join([raw(D(n, 'dyn')), raw(D(n, 'dynp'))], ' · ') : '')], ['和谐', (n)=>signed(D(n, 'har'))]],
		[['高度', (n)=>(D(n, 'alt') !== undefined ? raw(`${D(n, 'alt')}°`) : '')], ['速度占均值', (n)=>(D(n, 'pace') !== undefined ? join([raw(`${D(n, 'pace')}%`), D(n, 'acce') || ''], ' ') : '')]],
		[['旬', (n)=>(decOf[n] || [])[1]], ['埃及名', (n)=>(decOf[n] || [])[2]], ['塔罗', (n)=>(decOf[n] || [])[4]], ['巴比伦参照星', (n)=>(babOf[n] ? join([babOf[n][2], babOf[n][3], babOf[n][4]], ' ') : '')], ['身体部位', (n)=>partOf[n]]],
	];
	const dosRows = [];
	const breaks = [];
	groups.forEach((g)=>{ const l = g.filter((x)=>!x[2] || fullDoc).map(([k, fn])=>[k].concat(S7.map((n)=>fn(n) || ''))).filter((r)=>r.slice(1).some((c)=>!isBlankCell(c))); if(l.length && dosRows.length){ breaks.push(dosRows.length); } dosRows.push(...l); });
	const dossier = section('dangan', 'chart', '七政档案', table([''].concat(S7), dosRows, { variant: 'dossier', breaks }), { on: 'paper' });

	const glossary = section('ciyi', 'glossary', '词义', kvs([
		{ k: '宗派', v: '昼生以太阳、木星、土星为同宗，夜生以月亮、金星、火星为同宗。' },
		{ k: '接纳', v: '甲星落在乙星有尊贵的位置，乙星接纳甲星。' },
		{ k: '优势位置', v: '同一相位里黄道次序在前的一方居上，合相与对冲不分上下。宰制：居上一方正在对方起算的第十座。' },
		{ k: '胁迫', v: '两星分居一宫的前后两宫。围攻：两星的星体或光线夹住同一颗星。' },
		{ k: '宫主', v: '按整宫制取：自上升所在星座起，一座一宫。星体所在的宫按本盘宫制。' },
		{ k: '误差', v: '离正相位的度数，越小越紧。' },
	]));

	return {
		key: 'astrochart', tech: '星盘', title: '本命星盘',
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, lights, planets, aspects, houses, dossier, states, lords, power, reception, siege, overSec, patt, subj, life, em, temper, lots, sub, starSec, egypt, timeSec, body, detailSec, outerSec, otherSec, possSec, coord, signAsp, antisAll, extSec, climate, lordsAll, hoursAll, orient, scheme, detail2, more, glossary].filter(Boolean),
	};
}
