// 印度占星 · 导出文档。八十多段合成:九曜一表、十二宫一表、分盘位置一表、力量三表、瑜伽、大运、行运、年盘,
// 其余(座运、KP、敏感点、寿命、择时、补充表)归细目。只排不断;快照里没有而能直接换算的两样(分盘落座、各曜八分点)先和快照给的数核对,对不上就不出。
import { raw, list, join, num, zod, strong, table, kvs, bullets, subhead, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { bodyOf, posOf, fullName, signIndex, houseNo, degText } from '../natalFacts';
import { placeCell, whenCell, basisCell } from '../castInfo';
import { parseYmd, fullAge, nowParts, ymdText, isBefore, dayPart } from '../nowInfo';
import { segmentIndex } from '../../../segmentIndex';
import { civilJdnOfYmd } from '../../../civilCalendar';
import { markNow, periodBar, plainSection, restSections } from './kit';
import { SIGN_ZH, NAKSHATRAS, vargaSign, ashtakavargaOf, kpLongitude, drishtiHouses } from './indiachartMath';

const NINE = ['太阳', '月亮', '火星', '水星', '木星', '金星', '土星', '罗睺', '计都'];
const SEVEN = NINE.slice(0, 7);
const LORD = ['火星', '金星', '水星', '月亮', '太阳', '水星', '金星', '火星', '木星', '土星', '土星', '木星'];
const NAME = { 罗: '罗睺', 计: '计都', 北交: '罗睺', 南交: '计都', Sun: '太阳', Moon: '月亮', Mars: '火星', Mercury: '水星', Jupiter: '木星', Venus: '金星', Saturn: '土星', Rahu: '罗睺', Ketu: '计都', 'North Node': '罗睺', 'South Node': '计都', Asc: '上升',
	'天王 Ur': '天王星', '海王 Ne': '海王星', '冥王 Pl': '冥王星' };
const EN_SIGN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const starOf = (v)=>{ const s = `${v || ''}`.trim(); return NAME[s] || fullName(s); };
const sIdx = (v)=>{ const s = `${v || ''}`.trim(); const i = SIGN_ZH.indexOf(s); return i >= 0 ? i : (EN_SIGN.indexOf(s) >= 0 ? EN_SIGN.indexOf(s) : signIndex(s)); };
const sg = (v)=>{ const i = typeof v === 'number' ? v : sIdx(v); return SIGN_ZH[i] || `${v || ''}`; };
const short = (i)=>(SIGN_ZH[i] ? `~${SIGN_ZH[i]}` : '');   // 方阵里英文用三个字母,表格与文字档仍写全名
const stars = (l)=>list(l.map(starOf));
const nakOf = (name)=>NAKSHATRAS.find((n)=>n.name === name);
const nakCell = (name, pada)=>{ const n = nakOf(name); return n ? join([`${n.zh}宿 ${n.name}`, pada ? num(pada) : ''], ' ') : (name ? raw(`${name}${pada ? ` ${pada}` : ''}`) : ''); };
// 「巨蟹 16.0°」→ 星座另译,度数照写
const at = (v)=>{ const m = `${v || ''}`.match(/^(\S+?)\s+([\d.]+)[˚°]/); return m && sIdx(m[1]) >= 0 ? join([sg(m[1]), raw(`${m[2]}°`)], ' ') : (sIdx(v) >= 0 ? sg(v) : degText(v)); };
const houses = (v)=>`${v || ''}`.split(/[^\d]+/).filter(Boolean).map((x)=>num(Number(x)));
const dayOf = dayPart;
const rowsOf = (snap, title)=>(snap.table(title) || { rows: [] }).rows;
// 段里不是表、也不是「键：值」的说明行
const looseLines = (snap, title)=>snap.lines(title).filter((l)=>!/^\|/.test(l) && !/^◆/.test(l));
// 表前面一行就是它的名字(补充表的写法)
function namedTables(snap, title){
	const out = {};
	const tabs = snap.tables(title).slice();
	let last = '';
	let inTable = false;
	snap.lines(title).forEach((l)=>{
		if(/^\|/.test(l)){ if(!inTable && tabs.length){ out[last] = tabs.shift(); } inTable = true; }else{ last = l; inTable = false; }
	});
	return out;
}

// 庙旺态一格:「平·少年·觉梦/情安详·活动眠·态[傲渴]·DhanishtaP4」
function readState(v){
	const st = { dignity: '', age: '', wake: '', mood: '', act: '', shame: [], nak: '', pada: 0 };
	`${v || ''}`.split('·').forEach((x, i)=>{
		const w = x.match(/^觉(.+?)(?:\/情(.+))?$/);
		const s = x.match(/^态\[(.+)\]$/);
		const n = x.match(/^([A-Z][A-Za-z ]+)P(\d)$/);
		if(i === 0){ st.dignity = x; }
		else if(w){ st.wake = w[1]; st.mood = w[2] || ''; }
		else if(/^情/.test(x)){ st.mood = x.slice(1); }
		else if(/^活动/.test(x)){ st.act = x.slice(2); }
		else if(s){ st.shame = s[1].split(''); }
		else if(n){ st.nak = n[1]; st.pada = Number(n[2]); }
		else if(/^(婴儿|少年|青年|老年|死亡)$/.test(x)){ st.age = x; }
	});
	return st;
}

function readBodies(snap){
	const B = {};
	const put = (n, o)=>{ B[n] = { ...(B[n] || { name: n }), ...o }; };
	const place = (snap.tables('星盘信息').find((t)=>t.headers.includes('点位')) || { rows: [] }).rows;
	place.forEach((r)=>{ const b = bodyOf(r[0]); const p = posOf(r[1]); if(p){ put(starOf(b.name), { house: b.house, sign: signIndex(p.sign), pos: zod(sg(signIndex(p.sign)), p.deg, p.min), term: p.term, retro: /逆行/.test(r[2] || '') }); } });
	const star = snap.tables('行星');
	(star.find((t)=>t.headers.includes('当前速度')) || { rows: [] }).rows.forEach((r)=>{ const n = starOf(bodyOf(r[0]).name); const m = `${r[5]}`.match(/^(-?[\d.]+)度/); put(n, { speed: m ? m[1] : '', pace: (`${r[5]}`.match(/(平均|快速|慢速)/) || [])[1] || '' }); });
	(star.find((t)=>t.headers.includes('黄经')) || { rows: [] }).rows.forEach((r)=>{ const n = starOf(bodyOf(r[0]).name); put(n, { lon: parseFloat(r[1]), coord: r.slice(1).map((x)=>degText(x)) }); });
	rowsOf(snap, '星曜状态').forEach((r)=>{ const st = readState(r[2]); const f = `${r[3] || ''}`.split('/'); put(starOf(r[0]), { ...st, combust: f.includes('燃烧'), vargottama: f.includes('Vargottama'), retro: f.includes('逆行') || (B[starOf(r[0])] || {}).retro }); });
	rowsOf(snap, '卡拉卡（8 Chara Karakas）').forEach((r)=>{ const m = `${r[0]}`.match(/^(\S+) (\S+)$/); put(starOf(r[1]), { karaka: m ? m[1] : r[0], effort: `${r[3]}`.replace(/^用度 /, '').replace('˚', '°'), exact: `${r[2]}`.replace(/^\S+ /, '').replace('˚', '°') }); });
	rowsOf(snap, '功能吉凶（Functional Nature）').forEach((r)=>put(starOf(r[0]), { role: r[1], rules: houses(r[2]), tags: `${r[3] || ''}`.split('/').filter(Boolean) }));
	return B;
}

// 座运十几段在段名归一后同叫一个名字,先把各自的名字写进段里
export const readIndia = (text)=>`${text || ''}`.replace(/^[ \t]*\[座运·(.+)\][ \t]*$/gm, '[座运·$1]\n◆ $1');

export function buildIndiaDoc(snap, { now, level = 'curated' }){
	const fullDoc = level === 'full';
	const B = readBodies(snap);
	if(!B['太阳'] || !B['月亮'] || !B['太阳'].pos){ return null; }
	const used = [];
	const from = (...t)=>{ t.forEach((x)=>used.indexOf(x) < 0 && used.push(x)); return t.filter((x)=>snap.has(x)); };
	const L0 = snap.lines('起盘信息');
	const line = (re)=>L0.map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const kv0 = (k)=>snap.kv('起盘信息', k);
	const born = line(/^(-?\d+-\d+-\d+ \d+:\d+:\d+)/)[1] || '';
	const birth = parseYmd(born);
	const zone = line(/^时区：(\S+)\s*[，,]\s*(日生盘|夜生盘)?/);
	const geo = line(/^经度：(\S+?)[，,]\s*纬度：(\S+)/);
	const zodiac = line(/^(恒星黄道|回归黄道)(?:·(.+?))?[，,](.+)$/);
	const school = kv0('流派').match(/^(.+?)（相位范式 (.+?) · 主运取向 (.+?)）$/) || [];
	const fractal = Number(kv0('分盘').replace(/^D/, '')) || 1;
	const isD1 = fractal === 1;

	// ── 十二宫的座:宫头表第一宫的座起数;不是整宫制时各宫照宫头
	const cusps = (snap.tables('星盘信息').find((t)=>t.headers.includes('宫头')) || { rows: [] }).rows.map((r)=>({ no: houseNo(r[0]), pos: posOf(r[1]) })).filter((c)=>c.no && c.pos).sort((a, b)=>a.no - b.no);
	const ascSign = cusps.length ? signIndex(cusps[0].pos.sign) : -1;
	const kpRows = rowsOf(snap, 'KP 六级细分 / 当令星');
	// 快照不带上升度数:由 KP 六级细分反推,同法推出的七曜要与各自黄经相符才采用
	const kpLon = (r, i)=>kpLongitude(r.slice(1).map(starOf), i);
	const kpOk = isD1 && SEVEN.every((n)=>{ const r = kpRows.find((x)=>starOf(x[0]) === n); const v = r && kpLon(r, B[n].sign); return !Number.isFinite(B[n].lon) || (Number.isFinite(v) && Math.abs(v - B[n].lon) < 0.02); });
	const ascRow = kpRows.find((r)=>starOf(r[0]) === '上升');
	const ascLon = kpOk && ascRow && ascSign >= 0 ? kpLon(ascRow, ascSign) : NaN;
	const ascNak = segmentIndex(ascLon, 360 / 27, 27);
	const ascPada = segmentIndex(ascLon, 360 / 108, 108) % 4 + 1;
	const ascPos = Number.isFinite(ascLon) ? zod(sg(ascSign), Math.floor(ascLon % 30), Math.floor((ascLon % 1) * 60)) : (ascSign >= 0 ? sg(ascSign) : '');
	// 「四轴」一行写在起盘信息里(中天那时叫「天顶」),是本命盘的;别的分盘不写
	const mcPos = !isD1 ? '' : (posOf((line(/(?:天顶|中天)\s*(\d+[°˚][^\s；，]+)/) || [])[1]) || {}).cell || '';
	const mainLord = kv0('命主星').match(/^(\S+) 落(第.+宫)（(.+)）$/) || [];
	const lagnaLord = ascSign >= 0 ? LORD[ascSign] : starOf(mainLord[1]);
	const head = [
		{ k: '出生', top: true, v: whenCell(born, zone[1]) },
		{ k: '地点', top: true, v: placeCell(geo[1], geo[2]) },
		{ k: '当前分盘', v: isD1 ? '' : kv0('当前分盘') },
		{ k: '上升', v: ascPos },
		{ k: '中天', v: mcPos },
		{ k: '上升宿', v: Number.isFinite(ascLon) ? nakCell(NAKSHATRAS[ascNak].name, ascPada) : '' },
		{ k: '上升主星', v: lagnaLord ? join([lagnaLord, B[lagnaLord] && B[lagnaLord].house ? { k: 'house', v: B[lagnaLord].house } : '', B[lagnaLord] && B[lagnaLord].sign >= 0 ? sg(B[lagnaLord].sign) : ''], ' · ') : '' },
		{ k: '昼夜', v: zone[2] || '' },
		{ k: '岁差', v: zodiac[1] === '恒星黄道' ? `${zodiac[2] || ''}` : (zodiac[1] || '') },
		{ k: '宫制', v: `${zodiac[3] || ''}`.trim() },
		{ k: '流派', v: school[1] || kv0('流派') },
	];

	// ── 分盘落座:标准算法(各派差异按盘上所选),与快照里给出的各处核对
	const VARGAS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
	const variantRows = rowsOf(snap, '分盘变体对照').map((r)=>{
		const m = `${r[0]}`.match(/^D(\d+) (.+?)（(.+?)）(?:；本盘采用 (.+))?$/);
		if(!m){ return null; }
		const kinds = m[3].split('/');
		const cells = {};
		`${r[1]}`.split('，').forEach((x)=>{ const s = x.slice(1).split('→'); cells[starOf(x.charAt(0))] = s.map(sIdx); });
		return { n: Number(m[1]), name: m[2], kinds, pick: Math.max(0, kinds.indexOf(m[4])), cells };
	}).filter(Boolean);
	const d60 = {};
	rowsOf(snap, 'D60 六十分盘吉凶').forEach((r)=>{ d60[starOf(r[0])] = { seg: `${r[1]}`.replace(/^第/, ''), sign: sIdx(r[2]), good: r[3] }; });
	const signIn = (n, v)=>{
		const lon = n === '上升' ? ascLon : (B[n] || {}).lon;
		const given = variantRows.find((x)=>x.n === v);
		if(given && given.cells[n]){ return given.cells[n][given.pick]; }
		if(v === 60 && d60[n]){ return d60[n].sign; }
		return Number.isFinite(lon) ? vargaSign(lon, v) : -1;
	};
	const vargaOk = isD1 && NINE.every((n)=>B[n] && Number.isFinite(B[n].lon) && (vargaSign(B[n].lon, 9) === B[n].sign) === !!B[n].vargottama)
		&& variantRows.every((v)=>Object.keys(v.cells).every((n)=>!B[n] || vargaSign(B[n].lon, v.n) === v.cells[n][0]));
	const vargaNames = (Number.isFinite(ascLon) ? ['上升'] : []).concat(NINE);
	const vargaTable = (cell)=>table(['星'].concat(VARGAS.map((v)=>raw(`D${v}`))), vargaNames.map((n)=>[n].concat(VARGAS.map((v)=>cell(signIn(n, v))))), { variant: 'matrix', span: '12' });
	const vargas = vargaOk ? section('fenpan', 'chart', '分盘位置', [onPaper(vargaTable(short)), inText(vargaTable((i)=>(i >= 0 ? sg(i) : '')))], { from: from('分盘变体对照', 'D60 六十分盘吉凶', '行星') }) : null;

	// ── 九曜
	const outer = {};
	(snap.tables('副星 Upagraha').find((t)=>t.headers.includes('外行星')) || { rows: [] }).rows.forEach((r)=>{ const m = `${r[3]}`.match(/^(.+?)P(\d)$/); outer[starOf(r[0])] = { nak: m ? m[1] : r[3], pada: m ? Number(m[2]) : 0 }; });
	const nakLord = (name)=>{ const n = nakOf(name); return n ? n.lord : ''; };
	const ROLE = { 瑜伽点: 'Yogakaraka' };
	const planetRow = (n, wide)=>{
		const b = B[n];
		const nk = outer[n] || b;
		return [n, b.pos, num(b.house), nakCell(nk.nak, nk.pada), nakLord(nk.nak), list([b.dignity || '', b.retro ? '逆行' : '', b.combust ? '燃烧' : '', b.vargottama ? 'Vargottama 同座' : '']), b.karaka ? `${wide ? '卡名' : '卡'}·${b.karaka}` : '', list(b.rules || [], ', '), list([ROLE[b.role] || b.role].concat((b.tags || []).filter((t)=>t !== 'Yogakaraka').map((t)=>`${t} 星`))), vargaOk && NINE.includes(n) ? sg(signIn(n, 9)) : ''];
	};
	const ascLine = vargaOk && Number.isFinite(ascLon) ? [['上升', ascPos, num(1), nakCell(NAKSHATRAS[ascNak].name, ascPada), NAKSHATRAS[ascNak].lord, '', '', '', '', sg(signIn('上升', 9))]] : [];
	const outerNames = fullDoc ? ['天王星', '海王星', '冥王星'].filter((n)=>B[n] && B[n].pos) : [];
	const grahaTable = (wide)=>trimTable(table(['星', '位置', '宫', '宿 · 足', '宿主', '尊贵与状态', 'Karaka 星', '主宰宫', '功能吉凶', 'D9 座'], ascLine.concat(NINE.concat(outerNames).filter((n)=>B[n] && B[n].pos).map((n)=>planetRow(n, wide))), { aligns: ['left', 'left', 'right'] }));
	const graha = section('jiuyao', 'chart', isD1 ? '九曜' : '九曜（所绘分盘）', [onPaper(grahaTable(false)), inText(grahaTable(true))], { from: from('星盘信息', '星曜状态', '卡拉卡（8 Chara Karakas）', '功能吉凶（Functional Nature）', '副星 Upagraha') });

	// ── 十二宫
	const bala = {};
	rowsOf(snap, '宫位力（Bhava Bala）').forEach((r)=>{ bala[parseInt(`${r[0]}`.replace(/\D/g, ''), 10)] = { v: `${r[1]}`.replace(/ Rupa$/, ''), rank: r[2] }; });
	const argala = {};
	rowsOf(snap, 'Jaimini Argala 干涉').forEach((r)=>{ const m = `${r[2]}`.match(/干涉(\d+)\/反制(\d+)/); argala[parseInt(`${r[0]}`.replace(/\D/g, ''), 10)] = { net: r[1], a: m ? m[1] : '', v: m ? m[2] : '' }; });
	const csl = {};
	rowsOf(snap, 'KP 宫头次主星 CSL').forEach((r)=>{ csl[parseInt(`${r[0]}`.replace(/\D/g, ''), 10)] = [starOf(r[1]), starOf(r[2])]; });
	const sav = rowsOf(snap, '八分点 SAV').reduce((a, r)=>({ ...a, [sIdx(r[0])]: Number(r[1]) }), {});
	const plainCusp = cusps.every((c)=>c.pos.deg === 0 && c.pos.min === 0);
	const inHouse = (no)=>NINE.concat(fullDoc ? ['天王星', '海王星', '冥王星'] : []).filter((n)=>B[n] && B[n].house === no);
	const aspectedBy = (no)=>NINE.filter((n)=>B[n] && B[n].house && drishtiHouses(n, B[n].house).includes(no));
	const housesSec = cusps.length ? section('gongwei', 'chart', '十二宫', [trimTable(table(['宫', '座', plainCusp ? '' : '宫头', '座主', '主星落宫', '宫内星', '受照于', 'SAV 点', '宫力 Rupa', '宫力名次', 'Argala 干涉/反制'], cusps.map((c)=>{
		const i = signIndex(c.pos.sign);
		const lord = LORD[i];
		const g = argala[c.no];
		return [num(c.no), sg(i), plainCusp ? '' : zod(sg(i), c.pos.deg, c.pos.min), lord, B[lord] ? num(B[lord].house) : '', stars(inHouse(c.no)), stars(aspectedBy(c.no)), sav[i] !== undefined ? num(sav[i]) : '', bala[c.no] ? raw(bala[c.no].v) : '', bala[c.no] ? num(bala[c.no].rank) : '', g ? join([g.net, raw(`${g.a}/${g.v}`)], ' ') : ''];
	}), { aligns: ['right', 'left', 'left', 'left', 'right', 'left', 'left', 'right', 'right', 'right'] })),
	// 宫头的 KP 主与界主另起一表:并进上表列太多,西文会断词
	table(['宫头'].concat(cusps.map((c)=>num(c.no))), [['KP 宿主'].concat(cusps.map((c)=>(csl[c.no] || [])[0] || '')), ['KP 子主'].concat(cusps.map((c)=>(csl[c.no] || [])[1] || '')), fullDoc ? ['宫头界主'].concat(cusps.map((c)=>c.pos.term || '')) : ['']].filter((r)=>r.slice(1).some((x)=>x)), { variant: 'matrix', span: '12' })], { from: from('星盘信息', '宫位力（Bhava Bala）', 'Jaimini Argala 干涉', 'KP 宫头次主星 CSL', '八分点 SAV') }) : null;

	// ── 五要素:生时所在的 Hora 与 Choghadia 一并写
	const PA = 'Panchanga 五要素';
	const pk = (re)=>snap.lines(PA).map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const mins = (v)=>{ const m = `${v || ''}`.match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
	const atBirth = (rows, col)=>{ const t = mins(born.slice(born.indexOf(' ') + 1)); if(!rows.length || !Number.isFinite(t)){ return -1; } const first = mins(rows[0][col]); const day = (x)=>(x - first + 1440) % 1440; return rows.reduce((a, r, i)=>(day(mins(r[col])) <= day(t) ? i : a), -1); };
	const horaRows = rowsOf(snap, 'Hora 行星时').map((r)=>{ const m = `${r[0]}`.match(/^(\d+)\.(.+)$/); return m ? [num(m[1]), starOf(m[2]), raw(r[1])] : null; }).filter(Boolean);
	const choRows = rowsOf(snap, 'Choghadia 民用择时').map((r)=>{ const m = `${r[0]}`.match(/^([昼夜])(\d)\.(.+)$/); return m ? [join([m[1], num(m[2])], ' '), `Choghadia·${m[3]}`, r[1], raw(r[2])] : null; }).filter(Boolean);
	const hi = atBirth(rowsOf(snap, 'Hora 行星时'), 1);
	const ci = atBirth(rowsOf(snap, 'Choghadia 民用择时'), 2);
	const detail = {};
	(pk(/^月宿详情：(.+)$/)[1] || '').split('·').forEach((x)=>{ const m = x.match(/^(司神|象征|族类|瑜尼|三德|人生目标) (.+)$/); if(m){ detail[m[1]] = m[2]; } });
	const vara = pk(/^星期\(Vara\)：(\S+?)（主 (\S+?)(?:；(.+))?）$/);
	const tithi = pk(/^月相\(Tithi\)：(.+?)（第 (\d+) 日）$/);
	const pnak = pk(/^月宿\(Nakshatra\)：([A-Z][A-Za-z ]+)/)[1];
	const panch = snap.tables('择时 Panchaka/Abhijit').length ? [] : snap.lines('择时 Panchaka/Abhijit').map((l)=>l.match(/^(Panchaka|Abhijit)：(.+)$/)).filter(Boolean);
	const panchanga = section('wuyaosu', 'chart', '五要素', kvs([
		{ k: 'Vara 星期', v: vara[1] ? join([vara[1], join(['主星', vara[2]], ' '), vara[3] || ''], ' · ') : '' },
		{ k: 'Tithi 月相日', v: tithi[1] ? join([raw(tithi[1]), num(tithi[2])], ' · ') : '' },
		{ k: 'Nakshatra 月宿', v: pnak ? join([nakCell(pnak.trim(), B['月亮'].nak === pnak.trim() ? B['月亮'].pada : 0), join(['宿主', nakLord(pnak.trim())], ' ')], ' · ') : '' },
		{ k: 'Yoga 日月合度', v: raw(pk(/^瑜伽\(Yoga\)：(.+)$/)[1] || '') }, { k: 'Karana 半日', v: raw(pk(/^半日\(Karana\)：(.+)$/)[1] || '') },
		{ k: 'Gana 族类', v: detail['族类'] ? `族类·${detail['族类']}` : '' }, { k: 'Yoni 兽', v: detail['瑜尼'] ? `瑜尼·${detail['瑜尼']}` : '' },
		{ k: '司神', v: raw(detail['司神'] || '') }, { k: '象征', v: detail['象征'] ? list(detail['象征'].split('/').map((x)=>`象征·${x}`), ' / ') : '' }, { k: '三德', v: detail['三德'] ? list(detail['三德'].split('').map((x)=>({ S: 'Sattva 悦性', R: 'Rajas 激性', T: 'Tamas 惰性' }[x] || x)), ' / ') : '' }, { k: '人生目标', v: detail['人生目标'] ? `人生目标·${detail['人生目标']}` : '' },
		{ k: '生时 Hora', v: hi >= 0 && horaRows[hi] ? horaRows[hi][1] : '' }, { k: '生时 Choghadia', v: ci >= 0 && choRows[ci] ? join([choRows[ci][1], choRows[ci][2]], ' · ') : '' },
		...panch.map((m)=>({ k: `${m[1]} 择时`, v: m[1] === 'Panchaka' ? list([(m[2].match(/^(.+?)（/) || [])[1], (m[2].match(/，(忌|吉)）/) || [])[1], /余\s*\d/.test(m[2]) ? join(['余', num((m[2].match(/余\s*(\d)/) || [])[1])], ' ') : ''], ' · ') : (/大吉/.test(m[2]) ? '第 8 昼须臾，大吉' : '第 8 昼须臾，周三不取') })),
	]), { from: from(PA, 'Hora 行星时', 'Choghadia 民用择时', '择时 Panchaka/Abhijit') });

	// ── 六力、二十分力、八分点
	const ishta = {};
	rowsOf(snap, 'Ishta/Kashta 吉凶果').forEach((r)=>{ ishta[starOf(r[0])] = r.slice(1).map((x)=>`${x}`.replace(/^\D+/, '')); });
	const sbRows = rowsOf(snap, 'Shadbala 六力').map((r)=>{ const n = starOf(r[0]); const m = `${r[3]}`.match(/^([\d.]+)（(.+)）$/) || []; const k = ishta[n] || []; return [n, raw(`${r[1]}`.replace(/ Rupa$/, '')), raw(`${r[2]}`.replace(/ Rupa$/, '')), raw(m[1] || r[3]), m[2] || '', raw(k[0] || ''), raw(k[1] || ''), raw(k[2] || '')]; });
	const sbHead = ['星', '总力 Rupa', '所需', '达标比', '判定', '吉果 Ishta', '凶果 Kashta', 'Uchcha 力'];
	const sbTable = (opts)=>trimTable(table(sbHead, sbRows, { aligns: ['left', 'right', 'right', 'right', 'left', 'right', 'right', 'right'], ...opts }));
	const shadbala = section('liuli', 'chart', '六力（Shadbala）', { ...sbTable(), en: [sbTable({ widths: [14, 13, 11, 10, 16, 12, 12, 12] })] }, { from: from('Shadbala 六力', 'Ishta/Kashta 吉凶果') });
	const amsa = {};
	rowsOf(snap, '分盘吉位 Vaiśeṣikāṁśa').forEach((r)=>{ const o = {}; `${r[1]}`.split(/\s+/).forEach((x)=>{ const m = x.match(/^(六|七|十六|十)(\d+)(?:·(.+))?$/); if(m){ o[m[1]] = m[3] ? raw(`${m[2]} ${m[3]}`) : raw(m[2]); } }); amsa[starOf(`${r[0]}`.replace(/（.*$/, ''))] = o; });
	const vim = {};
	rowsOf(snap, 'Vimśopaka 分盘 20 分力').forEach((r)=>{ vim[starOf(r[0])] = r.slice(1).map((x)=>raw(`${x}`.replace(/^[六七十]+/, ''))); });
	const G4 = ['六', '七', '十', '十六'];
	const vimsopaka = section('ershifen', 'chart', '二十分力（Vimsopaka）与分盘吉位', trimTable(table(['星'].concat(G4.map((g)=>`${g}盘组`), G4.map((g)=>`${g}盘组吉位`)), NINE.filter((n)=>vim[n] || amsa[n]).map((n)=>[n].concat(vim[n] || ['', '', '', ''], G4.map((g)=>(amsa[n] || {})[g] || ''))), { aligns: ['left', 'right', 'right', 'right', 'right'] })), { from: from('Vimśopaka 分盘 20 分力', '分盘吉位 Vaiśeṣikāṁśa') });
	const bav = isD1 && ascSign >= 0 && SEVEN.every((n)=>B[n] && B[n].sign >= 0) ? ashtakavargaOf(SEVEN.reduce((a, n)=>({ ...a, [n]: B[n].sign }), { 上升: ascSign })) : null;
	const bavOk = !!bav && Object.keys(sav).length === 12 && SIGN_ZH.every((_, i)=>SEVEN.reduce((a, n)=>a + bav[n][i], 0) === sav[i]);
	const pinda = {};
	rowsOf(snap, 'Sodhya Pinda 凝量').forEach((r)=>{ const m = `${r[2]}`.match(/座(\d+)\+曜(\d+)/); pinda[starOf(r[0])] = [r[1], m ? m[1] : '', m ? m[2] : '']; });
	const total = (snap.lines('八分点 SAV')[0] || '').match(/^总点数 (\d+)/);
	const avRow = (n, cells, sum, p)=>[n].concat(cells, [sum], p || ['', '', '']);
	const avTable = (sign)=>trimTable(table(['星'].concat(SIGN_ZH.map((_, i)=>sign(i)), ['合计', '凝量', '座凝量', '曜凝量']), [
		...(ascSign >= 0 ? [avRow('宫', SIGN_ZH.map((_, i)=>num(((i - ascSign + 12) % 12) + 1)), '')] : []),
		...(bavOk ? SEVEN.map((n)=>avRow(n, bav[n].map((x)=>num(x)), num(bav[n].reduce((a, x)=>a + x, 0)), (pinda[n] || []).map((x)=>num(x)))) : []),
		avRow(strong(raw('SAV')), SIGN_ZH.map((_, i)=>strong(num(sav[i] === undefined ? '' : sav[i]))), total ? strong(num(total[1])) : ''),
	], { variant: 'matrix', span: '8,12' }));
	const ashtaka = Object.keys(sav).length ? section('bafen', 'chart', '八分点（Ashtakavarga）', [onPaper(avTable(short)), inText(avTable((i)=>sg(i))),
		bavOk || !Object.keys(pinda).length ? null : table(['星', '凝量', '座凝量', '曜凝量'], SEVEN.filter((n)=>pinda[n]).map((n)=>[n].concat(pinda[n].map((x)=>num(x)))), { aligns: ['left', 'right', 'right', 'right'] })], { from: from('八分点 SAV', 'Sodhya Pinda 凝量') }) : null;

	// ── 瑜伽:同名同级的并成一行
	const YG = '瑜伽格局 Yogas';
	const yogas = [];
	rowsOf(snap, YG).forEach((r)=>{ const who = `${r[4]}`.replace(/^涉及\s*/, '').split('、').map(starOf); const hit = yogas.find((y)=>y.name === r[0] && y.kind === r[1] && y.lv === r[2] && y.score === r[3]); if(hit){ if(!hit.who.some((w)=>w.join() === who.join())){ hit.who.push(who); } }else{ yogas.push({ name: r[0], kind: r[1], lv: r[2], score: r[3], who: [who] }); } });
	const whoCell = (l)=>list(l.map((x)=>(x.length === 7 && SEVEN.every((n)=>x.includes(n)) ? '七曜' : list(x, ' – '))), '；');
	const YR = 'Yoga 判定表';
	const ruleHead = (looseLines(snap, YR)[0] || '').match(/^(\d+) 条里成立 (\d+) 条\(经典写法 (\d+) 条\)，(.+)$/) || [];
	const NAT = { 中: '中性' };
	const ruleRows = rowsOf(snap, YR).filter((r)=>fullDoc || r[3] === '成立' || r[4] === '成立').map((r)=>[r[0], `类·${r[1]}`, NAT[r[2]] || r[2], r[3] === '成立' && r[4] === '成立' ? '两种写法' : (r[3] === '成立' ? '改进写法' : (r[4] === '成立' ? '经典写法' : '均不成立'))].concat(fullDoc ? [r[5]] : []));
	const yogaSec = section('yoga', 'pattern', '瑜伽', [
		table(['瑜伽', '类别', '强弱', '分', '涉及'], yogas.map((y)=>[y.name, y.kind === 'Aakriti' ? '形态瑜伽' : y.kind, `强弱·${y.lv}`, num(`${y.score}`.replace('分', '')), whoCell(y.who)]), { aligns: ['left', 'left', 'left', 'right'] }),
		...(ruleRows.length ? [subhead('Yoga 判定表'), table(['组合', '类', '性质', '成立于'].concat(fullDoc ? ['条件'] : []), ruleRows),
			fullDoc && ruleHead[1] ? kvs([{ k: '成立', v: raw(`${ruleHead[2]} / ${ruleHead[1]}`) }, { k: '经典写法成立', v: num(ruleHead[3]) }, { k: '计法', v: ruleHead[4] }]) : null] : []),
	], { from: from(YG, YR) });

	// ── 曜间关系
	const mt = snap.table('敌友（复合五分）');
	const mtNote = looseLines(snap, '敌友（复合五分）').filter((l)=>/^临时友敌/.test(l))[0];
	const nodeD = {};
	rowsOf(snap, '节点主照（Rasi Drishti）').forEach((r)=>{ (nodeD[r[0]] = nodeD[r[0]] || []).push(sg(r[1])); });
	const kart = rowsOf(snap, 'Kartari 夹击格局').map((r)=>{ const m = `${r[2]}`.match(/^(.*?) 夹 (.*)$/) || []; const cut = (v)=>list((`${v || ''}`.match(/太阳|月亮|火星|水星|木星|金星|土星|罗睺|计都/g) || [])); return [r[0], r[1].replace(/ (Shubha|Papa) Kartari$/, ''), cut(m[1]), cut(m[2])]; });
	const war = rowsOf(snap, '星曜战（Graha Yuddha）').map((r)=>{ const m = `${r[0]}`.match(/^(.+?) 胜 (.+)$/) || []; return join([starOf(m[1]), '胜', starOf(m[2]), raw(degText(r[1].replace(/^相距 /, '')))], ' '); });
	const swaps = snap.lines('Nāḍī · 星座交换').map((l)=>{ const m = l.match(/^(.+?)\((.+?)\) ⇄ (.+?)\((.+?)\)/); return m ? join([starOf(m[1]), sg(m[2]), '⇄', starOf(m[3]), sg(m[4])], ' ') : l; });
	const combos = snap.lines('Nāḍī · 行星组合(同座合)').map((l)=>{ const m = l.match(/^(.+?)：(.+?)（\d+ 曜）$/); return m ? join([sg(m[1]), list(m[2].split('+').map(starOf), ' + ')], ' ') : l; });
	const relation = section('guanxi', 'relation', '曜间关系', [
		subhead('敌友（复合五分）'), mt ? table(['本星/对方'].concat(mt.headers.slice(1)), mt.rows, { variant: 'matrix', span: '6,7,8,12' }) : null, mtNote ? kvs([{ k: '临时友敌', v: mtNote }]) : null,
		subhead('同座、夹辅与座照'),
		kvs([{ k: '同座', v: list(combos, '；') }, { k: '互换（Parivartana）', v: list(swaps, '；') }, { k: '星曜战', v: list(war, '；') }].concat(Object.keys(nodeD).map((n)=>({ k: `${n}座照`, v: list(nodeD[n]) })))),
		kart.length ? table(['居中', '夹辅', '前侧', '后侧'], kart) : null,
	], { from: from('敌友（复合五分）', '节点主照（Rasi Drishti）', 'Kartari 夹击格局', '星曜战（Graha Yuddha）', 'Nāḍī · 星座交换', 'Nāḍī · 行星组合(同座合)') });

	// ── 大运
	const DS = '大运Dasha';
	const dt = snap.tables(DS);
	// 星座大运、条件大运、AKKG 的主表只有「主 / 轮 / 年数 / 起 / 讫」
	const other = dt.find((t)=>t.headers[0] === '主' && t.headers.includes('讫'));
	const cellAt = (r, k)=>{ const i = other.headers.indexOf(k); return i >= 0 ? `${r[i] || ''}` : ''; };
	const maha = other ? other.rows.map((r)=>({ lord: starOf(cellAt(r, '主').replace(/（当前）$/, '')), cycle: cellAt(r, '轮'), from: cellAt(r, '起'), to: cellAt(r, '讫'), years: cellAt(r, '年数').replace(/（.+）$/, ''), ages: '', birth: /出生前/.test(cellAt(r, '年数')) })) : (dt.find((t)=>t.headers.includes('年龄段')) || { rows: [] }).rows.map((r)=>({ lord: starOf(r[1]), from: r[2], to: r[3], years: `${r[4]}`.replace(/\s*年$/, ''), ages: `${r[5]}`.replace(/\s*岁$/, '').replace(/^-0(?=–)/, '0'), birth: r[0] === '·' }));
	const antar = (dt.find((t)=>t.headers.includes('小运主星')) || { rows: [] }).rows.map((r)=>({ maha: starOf(r[1]), lord: starOf(r[2]), from: r[3], to: r[4], years: `${r[5]}`.replace(/\s*年$/, '') }));
	const fine = dt.filter((t)=>t.headers.includes('时长')).map((t)=>t.rows.map((r)=>({ lord: starOf(r[1]), from: r[2], to: r[3], span: r[4] })));
	const inside = snap.lines(DS).map((l)=>l.match(/^(?:子运|微运)序列.*?当前(?:小运|子运) (\S+?) 之内/)).filter(Boolean).map((m)=>starOf(m[1]));
	const prana = snap.lines(DS).map((l)=>l.match(/^当下息运\(.+?\)[:：](\S+?)\((.+?) → (.+?)，(.+?)\)$/)).filter(Boolean)[0];
	const pick = (rows)=>markNow(rows, now, { from: (r)=>r.from, to: (r)=>r.to });
	const mi = pick(maha);
	const ai = pick(antar);
	const pi = pick(fine[0] || []);
	const si = pi >= 0 ? pick(fine[1] || []) : -1;
	const dv = (k)=>snap.kv(DS, k);
	const sys = dv('系统');
	// 每个小运归到它的大运:小运表按时间接着排,起日落在哪个大运里就是哪个
	const subsOf = (m)=>antar.filter((a)=>a.maha === m.lord && !isBefore(parseYmd(a.from), parseYmd(m.from)) && isBefore(parseYmd(a.from), parseYmd(m.to)));
	const mahaRows = maha.map((m, i)=>{ const c = [num(i + 1), m.lord, m.cycle ? num(m.cycle) : '', raw(m.from), raw(m.to), raw(m.years), m.ages ? raw(m.ages) : '', i === mi ? '当前' : (m.birth ? '出生时' : '')]; return i === mi ? c.map((v)=>(isBlankCell(v) ? v : strong(v))) : c; });
	const mahaTable = trimTable(table(['序', '大运主星', '轮', '起', '止', '年数', '年龄', '标记'], mahaRows, { aligns: ['right', 'left', 'right', 'left', 'left', 'right', 'right'] }));
	const antarRow = (a)=>{ const c = [a.maha, a.lord, raw(a.from), raw(a.to), raw(a.years)]; return a === antar[ai] ? c.map(strong) : c; };
	const antarHead = ['大运', '小运', '起', '止', '年数'];
	const gridOk = fullDoc && maha.length > 3 && maha.length <= 12 && maha.every((m)=>subsOf(m).length);
	const deep = gridOk ? Math.max(...maha.map((m)=>subsOf(m).length)) : 0;
	const cellsOf = (m, f)=>Array.from({ length: deep }, (_, k)=>{ const a = subsOf(m)[k]; if(!a){ return ''; } const c = f(a); return a === antar[ai] && typeof c === 'string' ? strong(c) : c; });   // 日期加粗会超出一格
	const grid = gridOk ? onPaper(table(['大运'].concat(Array.from({ length: deep }, (_, k)=>raw(`${k + 1}`))), [].concat(...maha.map((m, i)=>{
		const lead = [join([m.lord, num(m.years.replace(/\.0$/, ''), '年')], ' '), raw(m.ages)].map((c)=>(i === mi ? strong(c) : c));
		return [[lead[0]].concat(cellsOf(m, (a)=>a.lord)), [lead[1]].concat(cellsOf(m, (a)=>raw(a.from)))];
	})), { variant: 'dossier', span: '12', breaks: maha.map((_, i)=>i * 2).slice(1) })) : null;
	const nearAntar = mi >= 0 ? subsOf(maha[mi]).concat(maha[mi + 1] ? subsOf(maha[mi + 1]).slice(0, 3) : []) : antar.slice(0, 12);
	const fineTable = (rows, i)=>table(['主星', '起', '止', '时长'], (rows || []).map((r, k)=>{ const c = [r.lord, raw(r.from), raw(r.to), `时长·${r.span}`]; return k === i ? c.map(strong) : c; }));
	const firstRun = dv('首运').match(/^(\S+?)（(已历 .+)）$/);
	const seat = dv('起座').match(/^(\S+?)（(顺推|逆推)）$/);
	const soul = dv('Ātmakāraka').match(/^(\S+?)（座 (\S+?)）$/);
	const dashaKv = kvs([{ k: '体系', v: sys }, { k: '首运', v: firstRun ? join([starOf(firstRun[1]), firstRun[2]], ' · ') : dv('首运') }, { k: '起座', v: seat ? join([sg(seat[1]), seat[2]], ' · ') : dv('起座') }, { k: 'Ātmakāraka', v: soul ? join([starOf(soul[1]), sg(soul[2])], ' · ') : '' }]);
	const truncated = snap.lines(DS).filter((l)=>/^（小运行数超过/.test(l));
	const mainDasha = maha.length ? section('dayun', 'timeline', '大运', [
		periodBar(maha.map((m)=>({ name: m.lord, from: m.from, to: m.to })), now),
		grid ? inText(mahaTable) : mahaTable, grid, dashaKv,
		!antar.length ? null : (grid ? inText(subhead('小运（Antardasha）')) : subhead('小运（Antardasha）')),
		!antar.length ? null : grid ? inText(table(antarHead, antar.map(antarRow), { aligns: ['left', 'left', 'left', 'left', 'right'] })) : table(antarHead, (fullDoc ? antar : nearAntar).map(antarRow), { aligns: ['left', 'left', 'left', 'left', 'right'] }),
		truncated.length ? bullets(truncated) : null,
		...(fine[0] && fine[0].length ? [subhead(`${inside[0] || ''}小运之内的子运`), fineTable(fine[0], pi)] : []),
		...(fullDoc && fine[1] && fine[1].length ? [subhead(`${inside[1] || ''}子运之内的微运`), fineTable(fine[1], si)] : []),
	], { from: from(DS) }) : (snap.has(DS) ? plainSection(snap, from(DS)[0] || DS, { id: 'dayun', part: 'timeline', name: '大运' }) : null);

	// ── 座运:一行一种,每段写年数与起止年龄
	const RD = '座运·X';
	const rdNotes = {};
	let rdAt = '';
	snap.lines(RD).forEach((l)=>{ const m = l.match(/^◆ (.+)$/); if(m){ rdAt = m[1]; rdNotes[rdAt] = []; }else if(!/^\|/.test(l)){ (rdNotes[rdAt] = rdNotes[rdAt] || []).push(l); } });
	const ageYears = birth ? (civilJdnOfYmd(nowParts(now).y, nowParts(now).m, nowParts(now).d) - civilJdnOfYmd(birth.y, birth.m, birth.d)) / 365.25 : NaN;
	const n1 = (v)=>`${Math.round(v * 10) / 10}`;
	const rasi = snap.tables(RD).map((tab)=>{
		const name = tab.sub.replace(/^(.+?)-?(固定|平均|蛙跳|三角|二轮)$/, '$2 $1');
		const loose = !/Kalachakra/.test(name);
		let at0 = 0;
		const cells = tab.rows.map((r)=>{ const y = parseFloat(r[1]); const a = at0; at0 += y; return { sign: sIdx(r[0]), y: `${r[1]}`.replace(/年$/, ''), a, b: at0, god: starOf(r[2] || ''), on: loose && ageYears >= a && ageYears < at0, ages: loose ? `${n1(a)}–${n1(at0)}` : '' }; });
		return { name, cells, notes: rdNotes[tab.sub] || [] };
	});
	const longest = Math.max(0, ...rasi.map((r)=>r.cells.length));
	const rasiHead = ['座运'].concat(Array.from({ length: longest }, (_, i)=>raw(`${i + 1}`)));
	const years = (v)=>num(`${v}`.replace(/\.0$/, ''), '年');
	const rasiRow = (r, f)=>Array.from({ length: longest }, (_, i)=>{ const c = r.cells[i]; const v = c ? f(c) : ''; return c && c.on && !isBlankCell(v) ? strong(v) : v; });
	const rasiPaper = table(rasiHead, [].concat(...rasi.map((r)=>[[r.name].concat(rasiRow(r, (c)=>join([short(c.sign), num(`${c.y}`.replace(/\.0$/, ''))], ' ')))].concat(r.cells.some((c)=>c.ages) ? [['起始年龄'].concat(rasiRow(r, (c)=>raw(c.ages.split('–')[0])))] : []))), { variant: 'dossier', span: '12' });
	const rasiText = table(rasiHead, rasi.map((r)=>[r.name].concat(rasiRow(r, (c)=>join([sg(c.sign), years(c.y), raw(c.ages)], ' ')))));
	const RULE = { bphs: '昼夜起座·古典', reversed: '昼夜起座·反转' };      // 旧存档写的是代号
	const CYCLE = { 进位: 'carry', 循环: 'repeat', 同宿进位: 'same_nak_carry', 归零: 'reset' };
	const noteCells = (l)=>{
		const m = l.match(/^起座：(\S+?)(?:（(.+)）)?$/);
		if(m){ return [join(['起座', sg(m[1])], ' '), m[2] ? RULE[m[2]] || (/^昼夜起座·/.test(m[2]) ? m[2] : raw(m[2])) : '']; }
		return l.split('；').map((x)=>{
			const a = x.match(/^起 (\S+?)（余 ([\d.]+) 年）$/);
			const b = x.match(/^轮终换接 (.+?) 第(\d)pada(?:（param[āa]yus (\d+)）)?$/);
			const c = x.match(/^param[āa]yus (\d+) 年$/);
			const d = x.match(/^换接法 (\S+)$/);
			if(a){ return join(['起座', sg(a[1]), '余', num(`${Math.round(Number(a[2]) * 100) / 100}`, '年')], ' '); }
			if(b){ return join(['轮终换接', nakCell(b[1], b[2]), b[3] ? num(b[3], '年') : ''], ' '); }
			if(c){ return join(['Paramayus 总年', num(c[1], '年')], ' '); }
			return d ? `换接法·${CYCLE[d[1]] || d[1]}` : x;
		});
	};
	const rasiNotes = [];
	rasi.forEach((r)=>{ const gods = r.cells.map((c)=>c.god).filter(Boolean); const l = [].concat(...r.notes.map(noteCells)).concat(gods.length ? [join(['各段之主', list(gods, ' ')], ' ')] : []); if(l.length){ rasiNotes.push({ k: r.name, v: list(l, '；') }); } });
	const rasiSec = rasi.length ? section('zuoyun', 'timeline', '座运（年数与年龄）', [onPaper(rasiPaper), inText(rasiText), kvs(rasiNotes)], { level: 'full', from: from(RD) }) : null;
	const narayana = rasi.find((r)=>r.name === 'Narayana');
	const narNow = narayana ? narayana.cells.find((c)=>c.on) : null;

	// ── 其他大运
	const mula = rowsOf(snap, 'Mūla 大运').map((r)=>[starOf(r[0]), num(`${r[1]}`.replace(/\D/g, '')), num(`${r[2]}`.replace(/年$/, ''))]);
	const nais = rowsOf(snap, 'Naisargika 自然大运');
	const naisNow = markNow(nais.map((r)=>({ from: r[3], to: r[4] })), now, { from: (r)=>r.from, to: (r)=>r.to });
	const cond = rowsOf(snap, '扩展大运（Conditional / Chara）').map((r)=>{ const m = `${r[2]}`.match(/^(条件(?:未)?满足)·(.+?)，首主星 (.+)$/) || []; return [r[0], num(`${r[1]}`.replace(/\D/g, '')), m[1] || r[2], starOf(m[3])]; });
	const charaM = looseLines(snap, '扩展大运（Conditional / Chara）').map((l)=>l.match(/^Chara（Jaimini · (\S+?) 起·(逆|顺)行）：首运 (\S+?)（([\d.]+) 年）$/)).filter(Boolean)[0];
	const sud = rowsOf(snap, 'Sudarśana Chakra 大运').map((r)=>({ y: `${r[0]}`.replace(/\D/g, ''), on: /◀/.test(r[0]), c: r.slice(1).map((x)=>sg(`${x}`.slice(1))) }));
	const sudNow = sud.find((r)=>r.on);
	const otherDasha = section('qitadayun', 'timeline', '其他大运', [
		subhead('自然大运（Naisargika）'), nais.length ? table(['星', '年数', '年龄', '起', '止'], nais.map((r, i)=>{ const c = [starOf(r[0]), num(`${r[1]}`.replace(/年$/, '')), raw(`${r[2]}`.replace(/岁$/, '')), raw(r[3]), raw(r[4])]; return i === naisNow ? c.map(strong) : c; }), { aligns: ['left', 'right', 'right'] }) : null,
		subhead('Mūla 大运'), mula.length ? table(['星', '宫', '年数'], mula, { aligns: ['left', 'right', 'right'] }) : null,
		subhead('条件大运与 Chara'), cond.length ? table(['体系', '年数', '适用条件', '首运主星'], cond, { aligns: ['left', 'right'] }) : null,
		charaM ? kvs([{ k: 'Chara 大运', v: join([charaM[2] === '逆' ? '逆行' : '顺行', join(['首运', sg(charaM[3]), num(charaM[4], '年')], ' ')], ' · ') }]) : null,
		subhead('Sudarshana 三轮'), sud.length ? table(['年次', '日轮', '月轮', '上升轮'], sud.map((r)=>{ const c = [num(r.y)].concat(r.c); return r.on ? c.map(strong) : c; }), { aligns: ['right'] }) : null,
	], { level: 'full', from: from('Naisargika 自然大运', 'Mūla 大运', '扩展大运（Conditional / Chara）', 'Sudarśana Chakra 大运') });

	// ── 行运:从月、从上升、从太阳合一表
	const GM = '行运 Gochara（从月·八分点）';
	const go = {};
	rowsOf(snap, GM).forEach((r)=>{ const n = starOf(r[0]); const m = `${r[1]}`.match(/^(\S+) 从月第(\d+)宫$/) || []; const v = `${r[3]}`.match(/SAV(\d+)(?:\/BAV(\d+))?/) || []; go[n] = { sign: sIdx(m[1]), moon: [m[2], r[2]], sav: v[1], bav: v[2] }; });
	[['行运 Gochara（从命）', 'asc'], ['行运 Gochara（从日）', 'sun']].forEach(([t, k])=>rowsOf(snap, t).forEach((r)=>{ const n = starOf(r[0]); go[n] = { ...(go[n] || { sign: -1 }), [k]: [`${r[1]}`.replace(/\D/g, ''), r[2]] }; }));
	const goCell = (x)=>{ if(!x || !x[0]){ return ''; } const m = `${x[1]}`.match(/^(吉|凶)位?(?:\(被(.+?)Vedha遮\))?/) || []; return join([join([{ k: 'house', v: Number(x[0]) }, m[1] || ''], ' '), m[2] ? join([starOf(m[2]), 'Vedha 遮'], ' ') : ''], ' · '); };
	const sade = (looseLines(snap, GM)[0] || '').match(/^Sade Sati 进行中（(.+)）$/);
	const LK = '过运×大运联动';
	const lk = (k)=>snap.lines(LK).map((l)=>l.match(new RegExp(`^${k}：(\\S+?)（从月第(\\d+)宫·(吉位|凶位)(?:·被(.+?)Vedha遮)?）$`))).filter(Boolean)[0];
	const lkCell = (m)=>(m ? join([starOf(m[1]), join(['从月', { k: 'house', v: Number(m[2]) }, m[3].charAt(0)], ' '), m[4] ? join([starOf(m[4]), 'Vedha 遮'], ' ') : ''], ' · ') : '');
	const tDate = (snap.lines(LK)[0] || '').match(/过运日 (\S+)/);
	const transit = section('xingyun', 'timeline', '行运（Gochara）', [
		Object.keys(go).length ? trimTable(table(['星', '现在座', '从月亮起', '从上升起', '从太阳起', 'SAV 点', 'BAV 点'], NINE.filter((n)=>go[n]).map((n)=>[n, go[n].sign >= 0 ? sg(go[n].sign) : '', goCell(go[n].moon), goCell(go[n].asc), goCell(go[n].sun), go[n].sav ? num(go[n].sav) : '', go[n].bav ? num(go[n].bav) : '']), { aligns: ['left', 'left', 'left', 'left', 'left', 'right', 'right'] })) : null,
		kvs([{ k: '过运日', v: raw(tDate ? tDate[1] : '') }, { k: 'Sade Sati 土星七年半', v: sade ? `进行中·${sade[1].replace(/\(.+\)$/, '')}` : (snap.has(GM) ? '不在其中' : ''), hint: sade ? (sade[1].match(/\((.+)\)/) || [])[1] : '' }, { k: '大运主星过运', v: lkCell(lk('大运主')) }, { k: '小运主星过运', v: lkCell(lk('中运主')) }]),
	], { from: from(GM, '行运 Gochara（从命）', '行运 Gochara（从日）', LK) });
	const EV = '穿界时刻';
	const evRows = rowsOf(snap, EV).map((r)=>{ const m = `${r[2]}`.match(/^(.+?)(\(逆\))?$/); const s = sIdx(m[1]); return { star: starOf(r[1]), row: [raw(r[0]), starOf(r[1]), join([s >= 0 ? sg(s) : m[1], m[2] ? '逆行' : ''], ' '), r[3] ? `座主·${r[3]}` : ''] }; });
	const evHead = (looseLines(snap, EV)[0] || '').match(/^起始 (\S+?)，范围 (.+?)，星 (.+?)，事件 (.+?)；共 (\d+) 条/) || [];
	const evShown = fullDoc ? evRows : evRows.filter((r)=>r.star !== '月亮').slice(0, 24);
	const ingress = section('chuanjie', 'timeline', fullDoc ? '行星入座时刻' : '行星入座时刻（不含月亮）', [
		table(['时刻', '星', '进入', '与座主'], evShown.map((r)=>r.row)),
		fullDoc ? kvs([{ k: '起始', v: raw(`${evHead[1] || ''}`.replace(/\//g, '-')) }, { k: '范围', v: evHead[2] || '' }, { k: '事件', v: evHead[4] || '' }, { k: '条数', v: evHead[5] ? num(evHead[5]) : '' }]) : null,
		bullets(looseLines(snap, EV).filter((l)=>/^(只列前|这段时间)/.test(l))),
	], { from: from(EV) });

	// ── 年盘
	const TJ = ['Tajika 年主', 'Tajika Harsha Bala', 'Tajika Pancha-Vargeeya', 'Tajika Mudda 年运', 'Tajika 年 Yoginī', 'Tajika Patyāyinī 年运', 'Tripataki 宿距三旗', 'Tripataki 三旗盘逐月净分'];
	const yl = (snap.lines(TJ[0])[0] || '').match(/^年主：(\S+?)（取用 (.+?)；五分力 (.+?)）$/) || [];
	const harsha = rowsOf(snap, TJ[1]).reduce((a, r)=>({ ...a, [starOf(r[0])]: r[1] }), {});
	const pvb = rowsOf(snap, TJ[2]).reduce((a, r)=>({ ...a, [starOf(r[0])]: r[1] }), {});
	const tri = rowsOf(snap, TJ[6]).reduce((a, r)=>({ ...a, [starOf(r[0])]: r }), {});
	const mudda = rowsOf(snap, TJ[3]);
	const yogini = rowsOf(snap, TJ[4]);
	const paty = rowsOf(snap, TJ[5]);
	const days = (v)=>raw(`${v || ''}`.replace(/天$/, ''));
	const annual = section('nianpan', 'timeline', '年盘（Tajika）', [
		kvs([{ k: '年主星', v: yl[1] ? join([starOf(yl[1]), yl[2]], ' · ') : '' }]),
		trimTable(table(['星', 'Harsha 力', '五分力', '宿距', '三旗', 'Tara', '断'], NINE.filter((n)=>harsha[n] !== undefined || pvb[n] !== undefined || tri[n]).map((n)=>{ const t = tri[n] || []; return [n, raw(harsha[n]), raw(pvb[n]), num(t[1] || ''), num(t[2] || ''), t[3] ? `Tara·${t[3]}` : '', t[4] === '平' ? '中性' : t[4]]; }), { aligns: ['left', 'right', 'right', 'right', 'right'] })),
		subhead('年内大运'), trimTable(table(['序', 'Mudda 主星', 'Mudda 天数', 'Yogini 名', 'Yogini 主星', 'Yogini 天数', 'Yogini 余', 'Patyayini 主星', 'Patyayini 天数', 'Patyamsa 值'], Array.from({ length: Math.max(mudda.length, yogini.length, paty.length) }, (_, i)=>{
			const m = mudda[i] || []; const y = yogini[i] || []; const p = paty[i] || [];
			return [num(i + 1), starOf(m[0]), days(m[1]), raw(y[0]), starOf(y[1]), days(y[2]), raw(y[3]), p[0] === '年命' ? '上升' : starOf(p[0]), days(p[1]), raw(p[2])];
		}), { aligns: ['right', 'left', 'right', 'left', 'left', 'right', 'right', 'left', 'right', 'right'] })),
		kvs([{ k: 'Yogini 起运', v: raw((looseLines(snap, TJ[4])[0] || '').replace(/^起 (\S+?)；年基 ([\d.]+) 日$/, '$1 · $2 d')) }, { k: 'Patyayini 全年天数', v: raw(((looseLines(snap, TJ[5])[0] || '').match(/[\d.]+/) || [])[0] || '') }]),
		...(snap.has(TJ[7]) ? [subhead('三旗盘逐月净分'), table(['中心', '座'].concat(Array.from({ length: 12 }, (_, i)=>num(i + 1))), rowsOf(snap, TJ[7]).map((r)=>{ const net = `${r[2] || ''}`.split(/\s+/).map((x)=>x.replace(/^[^:]*:/, '')); return [r[0], sg(r[1])].concat(Array.from({ length: 12 }, (_, i)=>num(net[i] || ''))); }), { aligns: ['left', 'left'].concat(Array(12).fill('right')) })] : []),
	], { level: 'full', from: from(...TJ) });

	// ── 九曜细目:三起宫、状态、D60、D150
	const three = rowsOf(snap, 'Sudarshana 三盘（命/日/月起）').reduce((a, r)=>({ ...a, [starOf(r[0])]: r.slice(1).map((x)=>num(`${x}`.replace(/\D/g, ''))) }), {});
	const d150 = rowsOf(snap, 'Nāḍī · D150 纳地盘').reduce((a, r)=>({ ...a, [starOf(r[0])]: `${r[1]}`.replace(/^第/, '') }), {});
	const stateRows = [['从上升', (b, t)=>t[0]], ['从太阳', (b, t)=>t[1]], ['从月亮', (b, t)=>t[2]], ['年龄态', (b)=>(b.age ? `态·${b.age}` : '')], ['觉醒态', (b)=>(b.wake ? `觉·${b.wake}` : '')], ['情态', (b)=>(b.mood ? `情·${b.mood}` : '')], ['活动态', (b)=>(b.act ? `行·${b.act}` : '')], ['羞喜态', (b)=>list((b.shame || []).map((x)=>`羞·${x}`))],
		['D60 段', (b)=>raw((d60[b.name] || {}).seg)], ['D60 吉凶', (b)=>(/^[吉凶]$/.test((d60[b.name] || {}).good) ? `段·${d60[b.name].good}` : (d60[b.name] || {}).good)], ['D150 段', (b)=>raw(d150[b.name])], ['Karaka 用度', (b)=>raw(b.effort)]];
	const stateNames = NINE.filter((n)=>B[n]);
	const states = section('xijie', 'detail', '九曜细目', table(['项'].concat(stateNames), stateRows.map(([k, f])=>[k].concat(stateNames.map((n)=>f(B[n], three[n] || [])))).filter((r)=>r.slice(1).some((c)=>!isBlankCell(c))), { variant: 'dossier', span: '12' }), { level: 'full', from: from('星曜状态', 'Sudarshana 三盘（命/日/月起）', 'D60 六十分盘吉凶', 'Nāḍī · D150 纳地盘', '卡拉卡（8 Chara Karakas）') });
	// 流派差异:一行一种流派,一列一曜;各派相同的留空
	const varRows = [];
	variantRows.forEach((v)=>v.kinds.forEach((k, i)=>varRows.push([i ? '' : join([raw(`D${v.n}`), v.name.replace(/^\S+ /, '')], ' '), join([`流派·${k}`, i === v.pick && v.pick ? '本盘采用' : ''], ' · ')].concat(NINE.map((n)=>(v.cells[n] ? sg(v.cells[n][i]) : ''))))));
	const variants = varRows.length ? section('fenpanliupai', 'detail', '分盘流派对照', table(['分盘', '流派算法'].concat(NINE), varRows, { breaks: varRows.map((r, i)=>(i && r[0] ? i : -1)).filter((i)=>i > 0) }), { level: 'full', from: from('分盘变体对照') }) : null;

	// ── KP
	const KS = 'KP 意义者 Significators';
	const sig = rowsOf(snap, KS).reduce((a, r)=>({ ...a, [starOf(r[0])]: r }), {});
	const isKp = /KP/.test(kv0('流派'));
	const kpNames = NINE.concat(['上升']).filter((n)=>sig[n] || kpRows.some((r)=>starOf(r[0]) === n));
	const ruling = (looseLines(snap, 'KP 六级细分 / 当令星')[0] || '').match(/^当令星 Ruling Planets：(.+)$/);
	const kp = section('kp', 'detail', 'KP 体系', [
		trimTable(table(['星', 'KP 宿主', 'KP 子主', 'KP 三级', 'KP 四级', 'KP 五级', 'KP 六级', '司宫', 'A 宿主所占', 'B 自占', 'C 宿主所主', 'D 自主'], kpNames.map((n)=>{
			const lv = kpRows.find((r)=>starOf(r[0]) === n) || [];
			const s = sig[n] || [];
			const hs = (v)=>list(houses(v), ', ');
			return [n].concat([1, 2, 3, 4, 5, 6].map((i)=>starOf(lv[i])), [hs(s[1]), hs(s[2]), hs(s[3]), hs(s[4]), hs(s[5])]);
		}))),
		kvs([{ k: '当令星', v: ruling ? stars(ruling[1].split('、')) : '' }].concat(looseLines(snap, KS).filter((l)=>/^取盘：/.test(l)).map((l)=>({ k: '取盘', v: l.replace(/^取盘：/, '') })))),
	], { ...(isKp ? {} : { level: 'full' }), from: from(KS, 'KP 六级细分 / 当令星') });

	// ── 上升与敏感点
	const lagnas = rowsOf(snap, '特殊上升 Special Lagnas').map((r)=>[r[0].replace(/·日出太阳\(BPHS\)/, ' 日出太阳').replace(/·出生太阳\(现代变体\)/, ' 出生太阳'), at(r[1]), '']).concat(rowsOf(snap, '补充上升（Supplementary Lagnas）').map((r)=>{ const m = `${r[2] || ''}`.match(/^Kala和 (\d+)·第(\d+)座$/); return [r[0], at(r[1]), m ? join([raw(`Kala ${m[1]}`), { k: 'nth', v: m[2], u: '座' }], ' · ') : raw((r[2] || '').replace('·', ' · '))]; }));
	const bb = (snap.lines('Nāḍī · Bhrigu Bindu 福点')[0] || '').match(/^(\S+?)(?:·([A-Z][A-Za-z ]+?)P(\d))?（黄经 ([\d.]+)[˚°]）$/);
	const ex = namedTables(snap, '印占补充表');
	const upa = snap.tables('副星 Upagraha').filter((t)=>t.headers[0] === '副星');
	const points = (bb ? [[`Bhrigu Bindu 福德点`, join([sg(bb[1]), raw(`${(Number(bb[4]) % 30).toFixed(2)}°`)], ' '), nakCell(bb[2], bb[3])]] : [])
		.concat(...upa.map((t)=>t.rows.map((r)=>{ const m = `${r[1]}`.match(/^(.+?°|.+?˚)（(.+)）$/) || []; return [`副星·${r[0]}`, at(m[1] || r[1]), m[2] ? `注·${m[2]}` : '']; })))
		.concat(((ex.Sphuta || {}).rows || []).map((r)=>[r[0], at(r[1]), '']));
	const lagnaSec = section('shangsheng', 'detail', '特殊上升', trimTable(table(['名', '位置', '附注'], lagnas)), { from: from('特殊上升 Special Lagnas', '补充上升（Supplementary Lagnas）') });
	const SP = '敏感点 Sphuta';
	const spk = snap.lines(SP).map((l)=>{
		const a = l.match(/^(Beeja|Kshetra) (生育点)\((.+?)\)：(\S+?)（D9 (\S+?)）· (.+)$/);
		if(a){ return { k: `${a[1]} ${a[2]}`, v: join([sg(a[4]), join([raw('D9'), sg(a[5])], ' '), a[6]], ' · ') }; }
		const b = l.match(/^22nd Drekkana 主\(自 Lagna\)：(\S+?)；64th Navamsa 主：自 (?:Moon|月亮) (\S+?) \/ 自 Lagna (\S+?)（/);
		if(b){ return { k: '第 22 Drekkana 主星', v: starOf(b[1]), more: { k: '第 64 Navamsa 主星', v: list([join(['从月亮', starOf(b[2])], ' '), join(['从上升', starOf(b[3])], ' ')], '；') } }; }
		const c = l.match(/^(\S+?)：(.*(?:Gandanta|Sandhi).*)$/);
		return c ? { k: (c[1] === 'Lagna' || starOf(c[1]) === '上升') ? '上升近界' : `${starOf(c[1])}近界`, v: c[2] } : { k: '', v: '', line: l };
	});
	const pointSec = section('mingandian', 'detail', '副星与敏感点', [
		points.length ? trimTable(table(['名', '位置', '附注'], points)) : null,
		kvs([].concat(...spk.map((x)=>[x, x.more]))), bullets(spk.filter((x)=>x.line).map((x)=>x.line)),
	], { level: 'full', from: from('Nāḍī · Bhrigu Bindu 福点', '副星 Upagraha', '印占补充表', SP) });

	// ── 寿命
	const LF = '寿命判读';
	const lf = (re)=>snap.lines(LF).map((l)=>l.match(re)).filter(Boolean)[0];
	const TP = 'Jaimini 三对法寿命';
	const tp = snap.lines(TP).map((l)=>l.match(/^(.+? × .+?|三票多数)：(.+?) (Alpa|Madhya|P[uū]r[nṇ]a)\((.+)\)$/)).filter(Boolean);
	const signsEn = (v)=>list(`${v || ''}`.split('/').map((x)=>sg(x)));
	const meth = lf(/^选定方法：(\S+?)（(自动|手动指定)/);
	const sum = lf(/^并入减算总值：([\d.]+) 太阳年（([\d.]+) Savana）/);
	const cls = lf(/^寿命档：(.+?) (Alpa|Madhya|P[uū]r[nṇ]a)\((.+)\)$/);
	const mar = lf(/^Maraka 因子：(.+?)(?:（落宫 (.+)）)?$/);
	const d22 = lf(/^22nd Drekkana：(\S+) · 主 (\S+)$/);
	const n64 = lf(/^64th Navamsa：(\S+) · 主 (\S+)$/);
	const proj = lf(/^寿龄投影：(\S+) 大运(（maraka 命中）)?(?: \/ (\S+) 中运)?$/);
	const vote = lf(/^三对法离散寿数：([\d.]+) 年（长(\d+)\/中(\d+)\/短(\d+)）$/);
	const three3 = lf(/^三法总值\(太阳年\)：(.+)$/);
	const AY = 'Āyurdāya 寿命基础';
	const ay = snap.lines(AY);
	const ayl = (re)=>ay.map((l)=>l.match(re)).filter(Boolean)[0];
	const pyr = {};
	ay.forEach((l)=>{ const m = l.match(/^(.)：满([\d.]+) → ([\d.]+) 年$/); if(m){ pyr[starOf(m[1])] = [m[2], m[3]]; } });
	const each = (s)=>`${s || ''}`.split(/\s+/).reduce((a, x)=>{ const m = x.match(/^(.)([\d.]+)(?:×(\d+))?$/); return m ? { ...a, [starOf(m[1])]: [m[2], m[3] || ''] } : a; }, {});
	const nis = each((ayl(/^Nisargāyu 自然寿表 120 年（(.+)）$/) || [])[1]);
	const amsM = ayl(/^Aṁśāyu（.+?）基础 ([\d.]+) 年（(.+)）$/) || [];
	const ams = each(amsM[2]);
	const cutRows = {};
	ay.forEach((l)=>{ const m = l.match(/^(Nisargāyu )?haraṇa·(.+)：([\d.]+) 太阳年$/); if(m){ (cutRows[m[2]] = cutRows[m[2]] || ['', ''])[m[1] ? 1 : 0] = m[3]; } });
	const bh = (ayl(/^Aṁśāyu Bharaṇa 流派：(.+)$/) || [])[1];
	const krur = ay.filter((l)=>/^Krurodaya/.test(l));
	const life = section('shouming', 'detail', '寿命推算', [
		kvs([
			{ k: '寿命档', v: cls ? join([cls[1], raw(cls[3])], ' ') : '' }, { k: '取用方法', v: meth ? join([raw(meth[1]), meth[2] === '自动' ? '自动取最强' : '手动指定'], ' · ') : '' }, { k: '减算后总值', v: sum ? num(sum[1], '年') : '', hint: sum ? raw(`Savana ${sum[2]}`) : '' },
			{ k: '三对法', v: vote ? num(vote[1], '年') : '', hint: vote ? list([join(['长寿', num(vote[2])], ' '), join(['中寿', num(vote[3])], ' '), join(['短寿', num(vote[4])], ' ')]) : '' }, { k: 'Maraka 星', v: mar ? stars(mar[1].split('/')) : '' }, { k: 'Maraka 宫内星', v: mar && mar[2] ? stars(mar[2].split('/')) : '' },
			{ k: '寿龄所在大运', v: proj ? list([starOf(proj[1]), proj[3] ? join(['小运', starOf(proj[3])], ' ') : '', proj[2] ? '正是 Maraka 星' : ''], ' · ') : '' },
			...(fullDoc ? [{ k: '第 22 Drekkana', v: d22 ? join([sg(d22[1]), join(['主星', starOf(d22[2])], ' ')], ' · ') : '' }, { k: '第 64 Navamsa', v: n64 ? join([sg(n64[1]), join(['主星', starOf(n64[2])], ' ')], ' · ') : '' }, { k: 'Trishula 座', v: signsEn((lf(/^Trishula 座：(.+)$/) || [])[1]) }] : []),
		]),
		...(fullDoc ? [
			tp.length ? table(['对', '寿档', '年数'], tp.map((m)=>[/×/.test(m[1]) ? list(m[1].split(' × ').map((x)=>({ Lagna: '上升', Moon: '月亮', Saturn: '土星', 'Hora Lagna': 'Hora 上升' }[x] || x)), ' × ') : m[1], m[2], raw(m[4].replace('约', ''))])) : null,
			subhead('寿命基础（Ayurdaya）'),
			trimTable(table(['星', 'Pindayu 满年', 'Pindayu 得年', 'Nisargayu 年', 'Amsayu 年', 'Amsayu 倍数'], SEVEN.filter((n)=>pyr[n] || nis[n] || ams[n]).map((n)=>[n, raw((pyr[n] || [])[0]), raw((pyr[n] || [])[1]), raw((nis[n] || [])[0]), raw((ams[n] || [])[0]), (ams[n] || [])[1] ? raw(`×${ams[n][1]}`) : '']).concat([['合计', '', raw((ayl(/^基础 Piṇḍāyu：([\d.]+) 年/) || [])[1]), nis['太阳'] ? raw('120') : '', raw(amsM[1]), '']]), { aligns: ['left', 'right', 'right', 'right', 'right', 'right'] })),
			Object.keys(cutRows).length ? table(['减算口径', 'Pindayu 总年', 'Nisargayu 总年'], Object.keys(cutRows).map((k)=>[`减·${k}`, raw(cutRows[k][0]), raw(cutRows[k][1])]), { aligns: ['left', 'right', 'right'] }) : null,
			kvs([{ k: '三法减算后', v: three3 ? list(three3[1].split(' / ').map((x)=>raw(x.replace(/（/, ' (').replace(/）/, ')'))), '；') : '' }, { k: '三对法取法', v: snap.lines(TP).some((l)=>/同质=本档/.test(l)) ? '两座同质取本档（活动座长、固定座短、双体座中），相混取第三档' : '' }]),
			bh ? table(['Amsayu 流派', '总年', '倍数规则'], bh.split(/ · (?=[^ ·(]+.*?\)[\d.]+)/).map((x)=>{ const m = x.match(/^(.+?)\s*\((.+)\)([\d.]+)$/); return m ? [`派·${m[1]}`, raw(m[3]), `倍·${m[2]}`] : [x, '', '']; }), { aligns: ['left', 'right'] }) : null,
			bullets(krur),
		] : []),
	], { from: from(LF, TP, AY) });

	// ── 补充表、推进、择时、化解
	const samaya = ((ex['Graha Samaya(0–26，经验式)'] || {}).rows || []).reduce((a, r)=>({ ...a, [starOf(r[0])]: r[1] }), {});
	const db = ex['Dirah Bala'];
	const dbc = ((ex['Dirah Bala 合计(经典口径)'] || {}).rows || []).reduce((a, r)=>({ ...a, [starOf(r[0])]: r[1] }), {});
	const dw = Object.keys(ex).filter((k)=>/^Dirah 西占版/.test(k));
	const same = looseLines(snap, '印占补充表').some((l)=>/^Dirah 西占版\(经典口径\)：与上表逐项相同/.test(l));
	const sameTotal = !!db && db.rows.every((r)=>dbc[starOf(r[0])] === r[r.length - 1]);
	const extra = section('buchong', 'detail', '补充力量表', [
		db ? subhead(sameTotal ? 'Dirah Bala（经典口径合计相同）' : 'Dirah Bala 方位力表') : null,
		db ? trimTable(table(['星'].concat(db.headers.slice(1).map((h)=>(h === '合计' ? '合计' : `力·${h}`)), [sameTotal ? '' : '经典口径合计', 'Graha Samaya 值']), db.rows.map((r)=>{ const n = starOf(r[0]); return [n].concat(r.slice(1).map((x)=>raw(x)), [sameTotal ? '' : raw(dbc[n]), raw(samaya[n])]); }), { aligns: ['left'].concat(db.headers.map(()=>'right'), ['right', 'right']) })) : null,
		...[].concat(...dw.map((k)=>{
			const t = trimTable(table(['星'].concat(ex[k].headers.slice(1).map((h)=>`力·${h}`)), ex[k].rows.map((r)=>[starOf(r[0])].concat(r.slice(1).map((x)=>raw(x)))), { aligns: ['left'].concat(ex[k].headers.map(()=>'right')) }));
			// 经典口径只列与上表不同的星;差别是少了一项分,整行空白就写成一句
			if(t.headers.length < 2){ return [kvs([{ k: '经典口径不计本座分的星', v: list(ex[k].rows.map((r)=>starOf(r[0]))) }])]; }
			return [subhead(k === 'Dirah 西占版' ? `Dirah 西占版${same ? '（经典口径相同）' : ''}` : 'Dirah 西占版（经典口径，只列不同的星）'), t];
		})),
		bullets(looseLines(snap, '印占补充表').filter((l)=>/^本盘在极圈内/.test(l))),
	], { level: 'full', from: from('印占补充表') });
	const JP = 'Nāḍī · 木星推进时间轴';
	const jup = snap.lines(JP).map((l)=>l.match(/^(\d+-\d+)岁 (\S+?)(?:（(.+)）)?$/)).filter(Boolean);
	const jupiter = section('muxing', 'detail', '木星推进（Nadi）', [table(['年龄', '座', '本命星'], jup.map((m)=>[raw(m[1].replace('-', '–')), sg(m[2]), stars((m[3] || '').split('、').filter(Boolean))])), jup.length ? kvs([{ k: '推进规则', v: snap.kv(JP, '推进规则').replace(/\(.*$/, '') }]) : null], { level: 'full', from: from(JP) });
	const muhurta = section('zeshi', 'detail', '出生日的行星时与 Choghadia', [
		horaRows.length ? table(['序', 'Hora 主星', '起'], horaRows.map((r, i)=>(i === hi ? r.map(strong) : r)), { aligns: ['right'] }) : null,
		subhead('Choghadia 时段'), choRows.length ? table(['昼夜段', '名', '吉凶', '起'], choRows.map((r, i)=>(i === ci ? r.map(strong) : r))) : null,
	], { level: 'full', from: from('Hora 行星时', 'Choghadia 民用择时') });
	const RM = '化解（信息·非处方）';
	const remedy = section('huajie', 'detail', '化解', table(['星', '宝石', '金属', '持诵次数', '守护神'], rowsOf(snap, RM).map((r)=>{ const m = `${r[3]}`.match(/^(?:诵(\d+))?(?:·?守护(.+))?$/) || []; return [starOf(r[0]), r[1], r[2], num(m[1] || ''), list(`${m[2] || ''}`.split(/\/(?=[一-鿿])/).filter(Boolean).map((x)=>`神·${x}`), ' / ')]; }), { aligns: ['left', 'left', 'left', 'right'] }), { level: 'full', from: from(RM) });

	// ── 坐标、阿拉伯点
	const coordNames = Object.keys(B).filter((n)=>B[n].coord);
	const coords = section('zuobiao', 'detail', '坐标与速度', table(['星', '黄经', '黄纬', '赤经', '赤纬', '真高度', '视高度', '方位', '日速', '快慢', '界主', '宫'], coordNames.map((n)=>{ const b = B[n]; return [n].concat(b.coord.slice(0, 7).map((x)=>raw(x)), [raw(b.speed ? `${b.speed}°` : ''), b.pace, b.term, num(b.house)]); }), { aligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'left', 'left', 'right'] }), { level: 'full', from: from('行星', '星盘信息') });
	const lots = section('dian', 'detail', '阿拉伯点', table(['点', '位置', '界主', '宫'], rowsOf(snap, '希腊点').map((r)=>{ const b = bodyOf(r[0]); const p = posOf(r[1]); return p ? [b.name, zod(sg(signIndex(p.sign)), p.deg, p.min), p.term, num(b.house)] : null; }).filter(Boolean), { aligns: ['left', 'left', 'left', 'right'] }), { level: 'full', from: from('希腊点') });

	// ── 此刻
	const age = fullAge(birth, now);
	const cur = maha[mi];
	const curA = antar[ai];
	const span = (x)=>(x ? raw(`${dayOf(x.from)} – ${dayOf(x.to)}`) : '');
	const next = antar[ai + 1];
	const t = nowParts(now);
	// 息运只有一两天,快照记的是导出当时那一段:隔了日子再看就不出
	const near = (v, d)=>{ const p = parseYmd(v); return p ? Math.abs(civilJdnOfYmd(p.y, p.m, p.d) - civilJdnOfYmd(t.y, t.m, t.d)) <= d : false; };
	const pranaOn = fullDoc && si >= 0 && !!prana && near(prana[2], 3) && near(prana[3], 3);
	const nowSec = section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(t)) }, { k: '周岁', v: age === null ? '' : num(age) },
		{ k: '大运', v: cur ? cur.lord : '', hint: span(cur) }, { k: '小运', v: curA ? curA.lord : '', hint: span(curA) },
		{ k: '子运', v: pi >= 0 ? fine[0][pi].lord : '', hint: pi >= 0 ? span(fine[0][pi]) : '' }, { k: '微运', v: si >= 0 ? fine[1][si].lord : '', hint: si >= 0 ? span(fine[1][si]) : '' },
		{ k: '息运', v: pranaOn ? starOf(prana[1]) : '', hint: pranaOn ? raw(`${prana[2]} – ${prana[3]}`) : '' },
		{ k: '下一小运', v: next ? list([next.maha, next.lord], ' / ') : '', hint: next ? raw(next.from) : '' },
		{ k: 'Sade Sati 土星七年半', v: sade ? `进行中·${sade[1].replace(/\(.+\)$/, '')}` : '' },
		{ k: 'Narayana 座运', v: narNow ? sg(narNow.sign) : '', hint: narNow ? raw(narNow.ages) : '' },
		{ k: 'Sudarshana 三轮', v: sudNow ? list(sudNow.c.map((x, i)=>join([['日轮', '月轮', '上升轮'][i], x], ' '))) : '' },
	], { variant: 'now' }), { from: from(DS, GM, 'Sudarśana Chakra 大运', RD) });

	// ── 口径
	const caliber = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '相位范式', v: school[2] ? `范式·${school[2]}` : '' }, { k: '主运取向', v: school[3] || '' }, { k: 'Karaka 方案', v: snap.kv('卡拉卡（8 Chara Karakas）', '方案').replace(/，共 \d+ 行$/, '') },
		{ k: '大运流派开关', v: list(kv0('大运流派开关').replace(/^已自定义 \d+ 项（(.+)）$/, '$1').split(/、(?=[^、=]+=)/).filter(Boolean)) },
		{ k: '时间基准', v: basisCell(kv0('时间基准')) },
	]), { from: from('起盘信息') });

	// 没有内容的几段不出:相位只有空小标题、可能性「无数据」、[信息] 是起盘信息的重复(黄道与宫制还是西占那套的说法)、全吉盘环锚未录入时只有一句占位
	used.push('信息', '相位', '可能性');
	const sbc = snap.lines('全吉盘 SBC');
	if(sbc.length && /没有可核的典籍图式/.test(sbc[0])){ used.push('全吉盘 SBC'); }
	if(!vargaOk){ ['分盘变体对照', 'D60 六十分盘吉凶'].forEach((x)=>used.push(x)); }
	const rest = restSections(snap, used);

	return {
		key: 'indiachart', tech: '印度占星', title: '印度占星命盘',
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, graha, housesSec, vargas, panchanga, shadbala, ashtaka, vimsopaka, relation, yogaSec, mainDasha, transit, ingress, annual, otherDasha, rasiSec, lagnaSec, life, kp, states, pointSec, variants, extra, jupiter, muhurta, remedy, coords, lots].concat(rest, [caliber]).filter(Boolean),
	};
}
