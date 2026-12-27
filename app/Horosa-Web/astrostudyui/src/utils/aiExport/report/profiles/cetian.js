// 策天飞星 · 导出文档。十二宫一宫一行(正副曜、杂曜、限名步位、流年星),星曜一星一行;断诀按宫归拢;大限标出此刻。
// 快照的段名、星名多是繁体,登记处先整份折成简体再读;节的 from 仍写原段名,自定义档按它取舍。
import { ziweiFlowYearOfDate } from '../../../../components/ziwei/ZiWeiHelper';
import { enT2s } from '../../../scriptConvert/enT2s';
import { raw, gz, num, list, join, strong, table, kvs, subhead, quote, quoteText, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { ZHI, yearGanzhi } from '../ganzhi';
import { nowParts, ymdText } from '../nowInfo';
import { degText } from '../natalFacts';
import { infoHead, periodBar, restSections } from './kit';
import { SPARE, nowBlocks, seatOf, enSeat } from './ziweiKit';

// 经纬度在快照里是十进制度数,换成「118e27」的写法,与别门用同一套换算
const degMin = (v, pos, neg)=>{ const n = Math.round(Math.abs(Number(v)) * 60); return `${Math.floor(n / 60)}${Number(v) < 0 ? neg : pos}${`${n % 60}`.padStart(2, '0')}`; };
export const readCetian = (text)=>enT2s(`${text || ''}`)
	.replace(/^经度：(-?\d+(?:\.\d+)?)\s*$/m, (a, v)=>`经度：${degMin(v, 'e', 'w')}`).replace(/^纬度：(-?\d+(?:\.\d+)?)\s*$/m, (a, v)=>`纬度：${degMin(v, 'n', 's')}`);
// 宫段的原段名:书法、原法、僧道三套宫名都收
const HOUSE_TITLES = '命宮 財帛宮 兄弟宮 田宅宮 男女宮 奴僕宮 妻妾宮 疾厄宮 遷移宮 官祿宮 福德宮 相貌宮 夫妻宮 子女宮 交友宮 父母宮 衣鉢宮 徒弟宮 本師宮 小師宮 人刀宮 僧道宮 遊行宮 師號宮 相品宮'.split(' ');
const MAIN = '紫微 天虚 天贵 天印 天寿 天空 红鸾 天库 天贯 文昌 天福 天禄'.split(' ');
const AUX = '天杖 天异 毛头 天刃 天刑 天姚 天哭'.split(' ');
const YAO = { 气: '紫气', 孛: '月孛', 罗: '罗睺', 计: '计都', 阴: '太阴', 月: '太阴', 阳: '太阳', 日: '太阳', 金: '金星', 木: '木星', 水: '水星', 火: '火星', 土: '土星' };
const HUA = ['禄', '权', '科', '忌'];
// 杂曜按什么起:这两组之外的按生月、生日、生时
const BY_BRANCH = '天解 天德 月德 驿马 退方 攀鞍'.split(' ');
const BY_STEM = '禄存 文昌贵 天乙贵人 玉堂 天官贵人 天福贵人 天厨 羊刃 飞刃 红艳 流霞 唐符 国印'.split(' ');
const DOT = '\u00a0·\u00a0';
const split = (s, re = /、/)=>`${s || ''}`.split(re).map((x)=>x.trim()).filter((x)=>x && x !== '—' && x !== '无');
const zhiIn = (s)=>(ZHI.indexOf(`${s || ''}`.charAt(0)) >= 0 ? `${s}`.charAt(0) : '');
// 原文用半角标点,中文里换成全角;数字之间的不动
const plain = (s)=>`${s || ''}`.replace(/,/g, '，').replace(/;/g, '；').replace(/([^\d]):/g, '$1：').replace(/\(/g, '（').replace(/\)/g, '）').trim();
// 「天刑(午)：断语」一行:名、支、话
const starLine = (l)=>{ const m = l.match(/^(.+?)\((.)\)：(.*)$/); return m && ZHI.indexOf(m[2]) >= 0 ? { name: m[1], zhi: m[2], text: m[3].trim() } : null; };
// 「天库:未  天贯:午」
const pairs = (s)=>split(s, /\s+/).map((x)=>x.match(/^(.+?):(.)$/)).filter((m)=>m && ZHI.indexOf(m[2]) >= 0).map((m)=>({ name: m[1], zhi: m[2] }));

// 断诀的题:「太元赋·天库·午宫得宜」「所临星论·田宅·天虚」「诸星格·会合·天贯会天哭·午宫」…… → 星、所在(支或宫名)、出处
function verdictOf(l){
	const m = l.match(/^([^：]+)：(.+?)(?:〔(.+?)〕)?$/);
	if(!m){ return null; }
	const [group, ...rest] = m[1].split('·');
	const out = { stars: [], zhi: '', where: '', text: m[2].trim(), src: `${m[3] || group}`.split('·')[0] };
	const stars = (s)=>split(s, /[/会]/);
	if(group === '所临星论'){ out.where = rest[0]; out.stars = stars(rest[1]); }
	else if(group === '宫坐星断'){ const p = `${rest[0]}`.match(/^(.+?)在(.)$/) || []; out.zhi = p[2] || ''; out.where = p[1] || ''; out.stars = stars(rest[1]); }
	else if(group === '身宫吉凶论'){ out.where = `${rest[0]}`.replace(/^身入/, ''); out.stars = ['身宫']; }
	else if(group === '关煞'){ out.where = '命宫'; out.stars = [rest.join('·')]; }
	else if(rest[0] === '会合'){ out.stars = stars(rest[1]); out.zhi = zhiIn(rest[2]); out.meet = true; }
	else if(rest.length >= 2){ out.stars = stars(rest[0]); out.zhi = zhiIn(rest[1]); }
	else{ out.stars = [rest.join('·') || group]; }
	return out;
}

export function buildCetianDoc(snap, { now, level = 'curated' } = {}){
	const fullDoc = level === 'full';
	// ── 十二宫:每宫一段
	const titles = snap.titles.filter((t)=>snap.kv(t, '宫名'));
	const houses = titles.map((t)=>{
		const v = (k)=>{ const x = snap.kv(t, k); return x === '—' ? '' : x; };
		const pillar = v('地支') || v('干支');
		const light = {};
		split(v('亮度'), /；/).forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); if(m){ light[m[1]] = m[2]; } });
		const limit = v('大限').split('·');
		const span = `${limit[0] || ''}`.match(/(\d+)\s*[~～-]\s*(\d+)/);
		return {
			title: t, name: v('宫名'), pillar, zhi: pillar.slice(-1), main: split(v('正曜')), aux: split(v('副曜')), light, minor: split(v('杂曜')),
			from: span ? Number(span[1]) : null, to: span ? Number(span[2]) : null, kind: limit.find((x)=>/限$/.test(x) && x !== '忌限') || '', step: (v('大限').match(/步位([^·]+)/) || [])[1] || '', taboo: limit.indexOf('忌限') >= 0,
			flow: split(v('流年')), meet: split(v('会照')), hua: split(v('四化'), /；/), pats: split(v('格局')),
		};
	});
	if(houses.length !== 12 || ZHI.some((z)=>!houses.find((h)=>h.zhi === z))){ return null; }
	const at = (z)=>houses.find((h)=>h.zhi === z) || null;
	const first = houses.findIndex((h)=>h.name === '命宫');
	if(first > 0){ houses.push(...houses.splice(0, first)); }   // 从命宫起列
	const [cast, born] = [(k)=>snap.kv('起盘', k), (k)=>snap.kv('农历与命身', k)];
	const life = zhiIn(born('命宫')) || houses[0].zhi;
	const body = zhiIn(born('身宫'));
	const short = (n)=>(n === '命宫' ? n : n.replace(/宫$/, ''));
	const seat = (z)=>{ const h = at(z); return h ? seatOf(short(h.name), h.pillar) : ''; };
	const homeOf = (star)=>(houses.find((h)=>h.main.indexOf(star) >= 0 || h.aux.indexOf(star) >= 0) || {}).zhi || '';
	const lit = (h, sep = '·')=>(n)=>(h.light[n] ? join([n, h.light[n]], sep) : n);
	const orig = snap.has('四化') || snap.has('飞星') || /原法/.test(cast('算法'));   // 原法(按标准紫微起)另有宫干、四化、飞化

	// ── 运限:书法的宫名与僧道宫名可能不同,以支为准
	const lineOf = {};
	snap.lines('运限').forEach((l)=>{ const m = l.match(/^(\d+)~(\d+)：(.+?)\((.)\)/); if(m){ lineOf[m[3]] = m[4]; } });
	const zhiOfName = (n)=>lineOf[n] || lineOf[`${n}宫`] || (n === '命宫' ? life : '') || (n === '身宫' ? body : '') || (houses.find((h)=>h.name === n || h.name === `${n}宫`) || {}).zhi || '';
	const limits = houses.filter((h)=>h.from !== null).sort((a, b)=>a.from - b.from);
	const lunar = born('农历').match(/^(-?\d+)年(..)年\s*(.+)$/);
	const birthYear = lunar ? Number(lunar[1]) : null;
	const yearRow = snap.kv('流年飞星', '流年').match(/^(-?\d+)年·太岁(.)·虚岁(-?\d+)$/);
	const lunarNow = (()=>{ try{ return ziweiFlowYearOfDate(now, 'lunar_1_1'); }catch(e){ return nowParts(now).y; } })();
	// 流年可在页面另选;没选别的年才叫「此刻」
	const year = yearRow ? Number(yearRow[1]) : lunarNow;
	const live = year === lunarNow;
	const age = yearRow ? Number(yearRow[3]) : (birthYear !== null && birthYear > 0 ? year - birthYear + 1 : null);
	const alive = age !== null && age >= 1 && age <= 130;
	const cur = alive ? limits.findIndex((h)=>age >= h.from && age <= h.to) : -1;
	const curHouse = cur >= 0 ? limits[cur] : null;
	const span = (h)=>`${h.from}~${h.to}`;
	const yearSpan = (h)=>(birthYear !== null && birthYear > 0 ? `${birthYear + h.from - 1}~${birthYear + h.to - 1}` : '');
	const hint = (h)=>raw([span(h), yearSpan(h)].filter(Boolean).join(' · '));
	const taiSui = yearRow ? yearRow[2] : yearGanzhi(year).charAt(1);

	// ── 童限、凶限
	const child = `${snap.kv('童限', '童限十五岁')}`.match(/\d+岁[^\s(]+\(.\)/g) || [];
	const childRows = child.map((x)=>x.match(/^(\d+)岁(.+)\((.)\)$/)).map((m)=>({ age: Number(m[1]), zhi: m[3] }));
	const childNow = childRows.find((x)=>x.age === age);
	const perils = snap.lines('凶限提示').map((l)=>l.match(/^([^：(]+)\((.+?)岁\)：(.+?)(?:〔(.+?)〕)?$/)).filter(Boolean).map((m)=>({ stars: split(m[1], /\//), ages: split(m[2], /\//), text: m[3], hit: `${m[4] || ''}`.replace('条件星未会命(参考)', '未会命（参考）') }));
	const perilNow = perils.find((p)=>p.ages.indexOf(`${age}`) >= 0);
	const tabooHouses = limits.filter((h)=>h.taboo);

	// ── 流年各星
	const flowPairs = pairs(snap.kv('流年飞星', '主序十二星')).concat(pairs(snap.kv('流年七煞', '七煞')));
	const flowAt = {};
	flowPairs.forEach((p)=>{ flowAt[p.name] = p.zhi; });
	const two = (s)=>`${s || ''}`.split(/\s+/).map((x)=>x.match(/^(.+)(.)$/)).filter((m)=>m && ZHI.indexOf(m[2]) >= 0).map((m)=>({ name: m[1], zhi: m[2] }));
	const yearSpirits = [
		{ name: '飞哭', zhi: zhiIn(snap.kv('流年飞星', '飞哭')) }, { name: '小哭', zhi: zhiIn(snap.kv('流年飞星', '小哭')) },
	].concat(two(snap.kv('流年飞星', '红鸾天喜')), two(snap.kv('流年七煞', '三台八座'))).filter((x)=>x.zhi);

	// ── 题头
	const nayin = born('纳音').split('·');
	const hour = born('时辰').match(/^(.时)\((\d+)-(\d+)\)$/);
	const head = infoHead(snap, { from: '起盘', when: ['起盘时间'], skip: ['性别', '阴阳', '算法'] }).concat([
		{ k: '性别', v: ['男', '女'].indexOf(cast('性别')) >= 0 && /^[阴阳]$/.test(cast('阴阳')) ? `${cast('阴阳')}${cast('性别')}` : cast('性别') },
		{ k: '农历', v: lunar ? join([gz(lunar[2]), lunar[3]], ' ') : born('农历') },
		{ k: '时辰', v: hour ? join([gz(hour[1].charAt(0)), raw(`${hour[2]}:00~${hour[3]}:00`)], ' ') : born('时辰') },
		{ k: '纳音', v: nayin[1] || '' },
		{ k: '命宫', v: gz((at(life) || {}).pillar || life) },
		{ k: '身宫', v: body ? seat(body) : '' },
		{ k: '五行局', v: born('五行局') },
		{ k: '紫微', v: zhiIn(born('紫微')) ? seat(zhiIn(born('紫微'))) : '' },
		{ k: '节气', v: born('节气').split('：')[0] },
	]).filter((it)=>!isBlankCell(it.v) && it.v !== '—');

	// ── 此刻
	const next = limits[cur + 1];
	const starsOf = (h)=>list(h.main.concat(h.aux).map((n)=>(h.light[n] ? `${n}·${h.light[n]}` : n)));
	const nowSec = !alive ? null : section('cike', 'now', live ? '此刻' : '所选流年', nowBlocks([
		{ k: '日期', v: live ? raw(ymdText(nowParts(now))) : '', hint: `虚岁 ${age}${SPARE}` },
		{ k: '虚岁', v: live ? '' : num(age) },
		{ k: '大限', v: curHouse ? seat(curHouse.zhi) : '', hint: curHouse ? hint(curHouse) : '' },
		{ k: '限名', v: curHouse ? list([curHouse.kind, curHouse.taboo ? '忌限' : '']) : '' }, { k: '步位', v: curHouse ? curHouse.step : '' },
		{ k: '本限星曜', v: curHouse ? starsOf(curHouse) : '' },
		{ k: '流年入本限', v: curHouse ? list(curHouse.flow) : '' },
		{ k: '流年', v: join([gz(yearGanzhi(year)), short((at(taiSui) || {}).name || '')], ' '), hint: raw(`${year}`) },
		{ k: '童限', v: childNow ? seat(childNow.zhi) : '' },
		{ k: '凶限', v: perilNow ? join([list(perilNow.stars), perilNow.hit], ' · ') : '' },
		{ k: '下一大限', v: next && cur >= 0 ? seat(next.zhi) : '', hint: next && cur >= 0 ? hint(next) : '' },
	]), { from: ['运限', '流年飞星'] });

	// ── 十二宫
	const hi = (z, r)=>(curHouse && z === curHouse.zhi ? r.map(strong) : r);
	const relation = (h)=>list(h.meet.length ? h.meet.map((x)=>x.replace(/命宫(?=\()/, '').replace(/^四正拱照命宫$/, '四正拱照').replace(/^命宫本位$/, '本位').replace(/^身宫所在$/, '身宫')).map(plain) : (h.zhi === body ? ['身宫'] : []));
	const cols = [['大限', (h)=>(h.from === null ? '' : raw(span(h)))], ['限名', (h)=>list([h.kind, h.taboo ? '忌限' : ''])], ['步位', (h)=>h.step], ['流年星', (h)=>list(h.flow)], [houses.some((h)=>h.meet.length) ? '会照' : '标记', relation]];
	const palaceHead = ['宫位', '正曜', '副曜', '杂曜'];
	const palaceRow = (h, sep)=>[seat(h.zhi), list(h.main.map(lit(h, sep))), list(h.aux.map(lit(h, sep))), list(h.minor)];
	const more = (h)=>cols.map((c)=>c[1](h));
	const palace = section('shiergong', 'chart', '十二宫', {
		...trimTable(table(palaceHead.concat(cols.map((c)=>c[0])), houses.map((h)=>hi(h.zhi, palaceRow(h).concat(more(h)))))),
		// 英文九列放不下:星一张,限与流年一张
		en: [trimTable(table(palaceHead, houses.map((h)=>hi(h.zhi, palaceRow(h, DOT))))), subhead('限与流年星'), enSeat(trimTable(table(['宫位'].concat(cols.map((c)=>c[0])), houses.map((h)=>hi(h.zhi, [seat(h.zhi)].concat(more(h))))))).en[0]],
	}, { from: HOUSE_TITLES.concat('会照') });

	// ── 星曜:一星一行
	const suit = {};
	snap.lines('阴阳宫').forEach((l)=>{ const m = l.match(/^(.+?)\((.)星·(.)(.)宫\)：(.+)$/); if(m){ suit[m[1]] = { yy: m[2], ok: m[2] === m[4], verdict: m[5] }; } });
	const nature = {};
	snap.kvs('星曜属性').forEach((x)=>{ const [el, kind] = x.v.split(/\s*·\s*/); nature[x.k] = { el, kind }; });
	const lore = {};
	snap.kvs('星曜别名').forEach((x)=>{
		const m = x.v.match(/^([阴阳])·别名(.*?)·得地([子丑寅卯辰巳午未申酉戌亥]*)(?:·失地为(.+))?$/);
		if(m){ lore[x.k] = { yy: m[1], alias: split(m[2], /\//).map(plain), good: m[3].split(''), bad: split(m[4], /[·、]/) }; }
	});
	const flight = {};
	snap.kvs('飞星').forEach((x)=>{ const m = x.v.match(/^(.) → (.)；(.+)$/); if(m){ flight[x.k] = { from: m[1], to: m[2], say: m[3] }; } });
	const huaOf = {};
	snap.kvs('四化').forEach((x)=>{ if(HUA.indexOf(x.v) >= 0){ huaOf[x.k] = x.v; } });
	const stars = MAIN.concat(AUX).filter((n)=>homeOf(n));
	const starRow = (n)=>{
		const h = at(homeOf(n));
		return [n, MAIN.indexOf(n) >= 0 ? '正曜' : '副曜', (suit[n] || lore[n] || {}).yy || '', (nature[n] || {}).el || '', seat(h.zhi), h.light[n] || '', huaOf[n] ? `化${huaOf[n]}` : '',
			lore[n] && lore[n].good.length ? (lore[n].good.indexOf(h.zhi) >= 0 ? '得地' : '') : '', (suit[n] || {}).verdict || '', flowAt[n] ? seat(flowAt[n]) : ''];
	};
	const starSec = section('xingyao', 'chart', '星曜', enSeat(trimTable(table(['星曜', '类别', '阴阳', '五行', '宫位', '亮度', '四化', '得地', '星宫阴阳', '流年宫位'], stars.map((n)=>(curHouse && homeOf(n) === curHouse.zhi ? starRow(n).map(strong) : starRow(n)))))), { from: ['正曜副曜', '星曜属性', '阴阳宫', '流年飞星', '流年七煞', '四化', '星曜别名'] });
	const book = section('xingyaozhi', 'detail', '星曜属性与别名', trimTable(table(['星曜', '属性', '得地宫', '失地所化', '别名'], MAIN.concat(AUX).filter((n)=>lore[n] || nature[n]).map((n)=>[n, (nature[n] || {}).kind || '', list(((lore[n] || {}).good || []).map((z)=>gz(z)), ' '), list((lore[n] || {}).bad), list((lore[n] || {}).alias)]), { widths: [10, 9, 29, 21, 31] })), { level: 'full', from: ['星曜别名', '星曜属性'] });

	// ── 原法:四化、飞化、格局
	const huaSec = section('sihua', 'chart', '四化', Object.keys(huaOf).length ? table(HUA.map((x)=>`化${x}`), [HUA.map((x)=>{ const n = Object.keys(huaOf).find((k)=>huaOf[k] === x); return n ? join([n, seat(homeOf(n))], ' → ') : ''; })]) : null, { from: ['四化'] });
	const rule = {};
	snap.kvs('飞化规则').forEach((x)=>{ const m = x.v.match(/(?:fly_to_offset|顺数宫位)：(\d+)/); if(m){ rule[x.k] = Number(m[1]); } });
	const flySec = section('feihua', 'relation', '飞化', trimTable(table(['星曜', '所在宫', '飞入宫', '顺数宫位', '所主'], stars.filter((n)=>flight[n]).map((n)=>[n, seat(flight[n].from), seat(flight[n].to), fullDoc && rule[n] !== undefined ? num(rule[n]) : '', flight[n].say]))), { from: ['飞星', '飞化规则'] });
	const pats = snap.kvs('格局').map((x)=>{ const [s, say, where] = x.v.split('；'); return [x.k, list((s.match(/'[^']+'/g) || split(s)).map((y)=>y.replace(/'/g, ''))), zhiIn(where) ? seat(zhiIn(where)) : '', say || '']; });
	const patSec = section('geju', 'pattern', '格局', orig && snap.has('格局') ? table(['格局', '星曜', '宫位', '断语'], pats) : null, { from: ['格局'] });
	const lawPats = section('gejuguize', 'detail', '格局成立条件', trimTable(table(['格局', '星曜', '条件', '断语'], snap.kvs('古法格局规则').map((x)=>{ const f = (k)=>(x.v.match(new RegExp(`(?:^|；)(?:${k})：([^；]*)`)) || [])[1] || ''; return [x.k, list(split(f('stars|星曜'))), f('condition|条件'), f('meaning|断语')]; }))), { level: 'full', from: ['古法格局规则'] });
	const stemHua = section('gongganhua', 'detail', '十干四化', trimTable(table(['天干'].concat(HUA.map((x)=>`化${x}`)), snap.kvs('宫干四化表').map((x)=>[gz(x.k)].concat(HUA.map((k)=>(x.v.match(new RegExp(`${k}：([^；]+)`)) || [])[1] || ''))))), { level: 'full', from: ['宫干四化表'] });

	// ── 断诀:按宫归拢,从命宫起
	const verdicts = snap.lines('断诀').map(verdictOf).filter(Boolean).map((v)=>({ ...v, zhi: v.zhi || (v.where === '身命宫' ? homeOf(v.stars[0]) : '') || zhiOfName(v.where) }));   // 「身命宫」一章:星坐命或坐身都照这一条
	const rank = (z)=>{ const i = houses.findIndex((h)=>h.zhi === z); return i < 0 ? 99 : i; };
	const near = (z)=>(at(z) || { meet: [] }).meet.length > 0;
	const verdictTable = (l)=>(l.length ? enSeat(trimTable(table(['宫位', '星曜', '断语', '出处'], l.map((v)=>[v.zhi ? seat(v.zhi) : v.where, list(v.stars, v.meet ? ' + ' : ''), quoteText(plain(v.text)), v.src])))) : null);
	const sorted = verdicts.map((v, i)=>({ v, i })).sort((x, y)=>rank(x.v.zhi) - rank(y.v.zhi) || x.i - y.i).map((x)=>x.v);
	// 四十来条一张表太长:命宫与会照到命宫的几宫在前,其余六宫在后
	const [core, others] = [sorted.filter((v)=>near(v.zhi)), sorted.filter((v)=>!near(v.zhi))];
	const both = core.length && others.length;
	const duan = section('duanjue', 'pattern', both ? '断诀 · 命宫与会照各宫' : '断诀', verdictTable(both ? core : sorted), { from: ['断诀'] });
	const duan2 = both ? section('duanjue2', 'detail', '断诀 · 其余各宫', verdictTable(others), { from: ['断诀'] }) : null;

	// ── 流年
	const seventeen = snap.lines('十七飞星').map(starLine).filter(Boolean);
	const flowSec = section('liunian', 'timeline', '流年飞星', kvs(yearSpirits.map((x)=>({ k: x.name, v: seat(x.zhi) }))), { from: ['流年飞星', '流年七煞'] });
	const wheel = section('shiqi', 'timeline', '十七飞星', seventeen.length ? enSeat(table(['星曜', '宫位', '断语'], seventeen.map((x)=>[x.name, seat(x.zhi), quoteText(plain(x.text))]), { span: '5,6,12' })) : null, { from: ['十七飞星'] });

	// ── 大限、童限、凶限
	const barOf = (name)=>periodBar(limits.map((h)=>({ name: name(h), from: `${birthYear + h.from - 1}-02-01`, to: `${birthYear + h.to}-02-01`, label: span(h) })), now);
	const plainBar = limits.length && birthYear > 0 ? barOf((h)=>h.kind || short(h.name)) : null;
	const bar = plainBar ? { ...plainBar, en: [barOf((h)=>(h.kind ? h.kind.replace(/限$/, '') : short(h.name)))] } : null;   // 英文「某限」两个词,窄格写不下
	const limitHead = ['虚岁', '起止年', '宫位', '限名', '步位', '本限星曜', '标记'];
	const mark = (i)=>(i === cur ? (live ? '此刻' : '所选') : '');
	const limitRow = ({ h, i })=>{ const r = [raw(span(h)), raw(yearSpan(h)), seat(h.zhi), list([h.kind, h.taboo ? '忌限' : '']), h.step, starsOf(h), mark(i)]; return i === cur ? r.map(strong) : r; };
	const limitRows = limits.map((h, i)=>({ h, i })).filter(({ i })=>fullDoc || (cur < 0 ? i < 5 : i >= cur - 1 && i <= cur + 3)).map(limitRow);
	const timeline = section('daxian', 'timeline', '大限', limitRows.length ? [bar, onPaper(enSeat(trimTable(table(limitHead.slice(0, 6), limitRows.map((r)=>r.slice(0, 6)))))), inText(enSeat(trimTable(table(limitHead, limitRows))))] : null, { from: ['运限'] });
	const peril = section('xiongxian', 'timeline', '凶限与忌限', [
		perils.length ? table(['条件星', '虚岁', '歌诀', '会命'], perils.map((p)=>[list(p.stars), list(p.ages), quoteText(plain(p.text)), p.hit]), { span: '5,6,7,12' }) : null,
		tabooHouses.length ? kvs([{ k: '忌限', v: list(tabooHouses.map((h)=>join([seat(h.zhi), raw(span(h))], ' '))) }]) : null,
	], { from: ['凶限提示'] });
	const kidCells = childRows.map((x)=>[num(x.age), seat(x.zhi)]);
	const third = Math.ceil(kidCells.length / 3);
	const kid = section('tongxian', alive && age <= 15 ? 'timeline' : 'detail', '童限', childRows.length ? [
		onPaper(enSeat(table(['虚岁', '宫位', '虚岁', '宫位', '虚岁', '宫位'], Array.from({ length: third }, (_, i)=>[0, 1, 2].reduce((a, k)=>a.concat(kidCells[i + k * third] || ['', '']), [])), { aligns: ['left', 'left', 'left', 'left', 'left', 'left'] }))),
		inText(enSeat(table(['虚岁', '宫位'], kidCells))),
	] : null, { from: ['童限'], ...(alive && age <= 15 ? {} : { level: 'full' }) });

	// ── 神煞:按宫一张;断语、起法另一张(精选只留落在命、身、大限三宫的)
	const front = snap.lines('神煞·岁前').map(starLine).filter(Boolean);
	const monthly = snap.lines('神煞·月煞').map(starLine).filter(Boolean);
	const rear = snap.kvs('神煞·岁后').map((x)=>({ name: x.k, zhi: zhiIn(x.v), text: (x.v.match(/^.\((.+)\)$/) || [])[1] || '' }));
	const stem = snap.kvs('神煞·年干').map((x)=>({ name: x.k.split('·')[1], era: x.k.split('·')[0], zhi: zhiIn(x.v) }));
	const inHouse = (l, z)=>list(l.filter((x)=>x.zhi === z).map((x)=>x.name));
	const annual = stem.filter((x)=>x.era === '流年');
	const spirits = section('shensha', 'detail', '神煞按宫', enSeat(trimTable(table(['宫位', '岁前', '岁后', '月煞', '流年年干神煞'], houses.map((h)=>hi(h.zhi, [seat(h.zhi), inHouse(front, h.zhi), inHouse(rear, h.zhi), inHouse(monthly, h.zhi), inHouse(annual, h.zhi)]))))), { from: ['神煞·岁前', '神煞·岁后', '神煞·年干', '神煞·月煞'] });
	const key = [life, body, curHouse ? curHouse.zhi : ''];
	const said = front.map((x)=>({ ...x, set: '岁前' })).concat(monthly.map((x)=>({ ...x, set: '月煞' }))).filter((x)=>fullDoc || key.indexOf(x.zhi) >= 0);
	const spiritSay = section('shensha2', 'detail', fullDoc ? '岁前与月煞断语' : '命、身、大限所值神煞', said.length ? enSeat(table(['神煞', '类别', '宫位', '断语'], said.map((x)=>[x.name, x.set, seat(x.zhi), quoteText(plain(x.text))]))) : null, { from: ['神煞·岁前', '神煞·月煞'] });
	const minorNotes = snap.lines('杂曜').map((l)=>l.match(/^(.+?)\((.)\)：(.*)$/)).filter(Boolean).map((m)=>({ name: m[1], zhi: m[2], text: m[3], set: '杂曜' }));
	const methods = minorNotes.concat(rear.filter((x)=>x.text));
	const groupOf = (x)=>(x.set !== '杂曜' ? 3 : (BY_BRANCH.indexOf(x.name) >= 0 ? 1 : (BY_STEM.indexOf(x.name) >= 0 ? 2 : 0)));
	const howTo = section('qifa', 'detail', '杂曜起法', methods.length ? [].concat(...['按生月、生日、生时', '按生年支', '按生年干', '岁后诸神（按流年支）'].map((name, g)=>{
		const l = methods.filter((x)=>groupOf(x) === g);
		return l.length ? [subhead(name), enSeat(table(['神煞', '宫位', '起法'], l.map((x)=>[x.name, seat(x.zhi), plain(x.text)])))] : [];
	})) : null, { level: 'full', from: ['杂曜', '神煞·岁后'] });

	// ── 十干变曜、官星
	const change = {};
	const order = [];
	snap.kvs('十干变曜').forEach((x)=>{ const m = x.k.match(/^(本命|流年)·(.)\((.+)\)$/); if(!m){ return; } if(!change[m[2]]){ change[m[2]] = { gong: m[3] }; order.push(m[2]); } const [y, bad] = x.v.split('·'); change[m[2]][m[1]] = YAO[y] || y; if(bad){ change[m[2]].bad = true; } });
	const domain = (s)=>(s === '财福迁' ? list(['财帛', '福德', '迁移']) : short(s));
	const offices = snap.kvs('十干变曜').map((x)=>{ const m = x.k.match(/^(天官|生官|伤官|禄官|仁元|文星|魁星|官星|印星|催官|禄神|科名)主(.+)$/); const v = x.v.match(/^([^(]+)(?:\((.+)\))?$/); return m && v ? { name: m[1], say: m[2], yao: YAO[v[1]] || v[1], more: v[2] || '' } : null; }).filter(Boolean);
	const changes = section('bianyao', 'detail', '十干变曜', order.length ? table(['变曜', '所主宫', '吉凶', '本命', '流年'], order.map((k)=>[k, domain(change[k].gong), change[k].bad ? '凶' : '吉', change[k]['本命'] || '', change[k]['流年'] || ''])) : null, { from: ['十干变曜'] });
	const posts = section('guanxing', 'detail', '官星', offices.length ? table(['官星', '所主', '曜'], offices.map((o)=>[o.name, o.say, o.yao])) : null, { level: 'full', from: ['十干变曜'] });

	// ── 三日宫与分野
	const sun = snap.kv('三日宫', '太阳躔宿').match(/^(.+?)\(黄经(.+?)\)$/);
	const three = (k)=>{ const m = snap.kv('三日宫', k).match(/^(.)宫·(.+?)\((.+)\)$/); return m ? { v: join([seat(m[1]), m[2]], ' · '), hint: m[3] } : { v: '' }; };
	const field = (k)=>{ const m = snap.kv('廿八宿分野', k).match(/^(.)·(.+?)\((.+)\)$/); return m ? join([gz(m[1]), `${m[2]}座`, m[3]], ' · ') : ''; };
	const sanri = section('sanri', 'detail', '三日宫与分野', kvs([
		{ k: '太阳躔宿', v: sun ? sun[1] : snap.kv('三日宫', '太阳躔宿'), hint: sun ? raw(degText(sun[2])) : '' },
		{ k: '前三日宫', ...three('前三日宫') }, { k: '后三日宫', ...three('后三日宫') },
		{ k: '命宫分野', v: field('命宫分野') }, { k: '身宫分野', v: field('身宫分野') },
	]), { from: ['三日宫', '廿八宿分野'] });
	const fields = snap.kvs('廿八宿分野').map((x)=>{ const a = x.k.match(/^(.)·(.)$/); const v = x.v.match(/^(.+?)·(.+?)·([^·]+)·(.+)$/) || x.v.match(/^(.+?)·(.+?)·([^·]+)$/); return a && v ? [gz(a[1]), a[2], `${v[1]}座`, v[2], list(v[3].split(/\s+/).map((y)=>y.replace(/([\d.]+)$/, ' $1'))), quoteText(plain(v[4] || ''))] : null; }).filter(Boolean);
	const fieldSec = section('fenye', 'detail', '廿八宿分野', fields.length ? table(['地支', '国', '星座', '星次', '宿度', '州域'], fields) : null, { level: 'full', from: ['廿八宿分野'] });

	// ── 原文:星解与运限歌、口诀
	const songs = [];
	snap.lines('星解与运限歌').forEach((l)=>{ const m = l.match(/^(.+?)·(?:.宫·)?(星解|运限歌)：(.+)$/); if(!m){ return; } const last = songs[songs.length - 1]; const it = last && last.star === m[1] ? last : { star: m[1], lines: [] }; if(it !== last){ songs.push(it); } it.lines.push(`${m[2]}：${plain(m[3])}`); });
	const songSec = section('xingjie', 'source', '星解与运限歌', [].concat(...songs.map((s)=>[subhead(s.star), quote(s.lines)])), { level: 'full', from: ['星解与运限歌'] });
	const said1 = (name, v)=>(v && v !== '—' ? [subhead(name), quote([plain(`${v}`.replace(/^(?:三日宫|将星节异说|解曰|五行步位)[:：]/, ''))])] : []);
	const maxims = section('koujue', 'source', '口诀与旧说', [].concat(
		said1('福分诀', snap.kv('会照', '福分诀')), said1('步位诀', snap.kv('运限', '步位诀')), said1('起童限诀', snap.kv('童限', '起童限诀')),
		said1('三日宫', snap.kv('三日宫', '说明')), said1('十干变曜', snap.kv('十干变曜', '解曰')), said1('岁前异说', snap.kv('神煞·岁前', '异说').replace(/一云(?=从)/, '一云：')),   // 「云」后面没有冒号,繁体、日文会转成雲
	), { level: 'full', from: ['会照', '运限', '童限', '三日宫', '十干变曜', '神煞·岁前'] });

	const trines = snap.kvs('三合组').map((x)=>x.v.split('、')).filter((x)=>x.length === 3);
	const officeNote = offices.find((o)=>o.more);
	const koujing = section('koujing', 'glossary', '计算口径', [kvs([
		{ k: '算法', v: cast('算法') },
		{ k: '庙旺', v: cast('庙旺取法') }, { k: '身宫', v: cast('身宫取法') }, { k: '大限', v: cast('大限取法') }, { k: '罗网', v: cast('罗网取法') },
		{ k: '农历', v: cast('农历取法') }, { k: '正曜', v: cast('正曜布法') },
		{ k: '流年七煞起法', v: plain(snap.kv('流年七煞', '起法')) },
		{ k: '三合', v: fullDoc ? list(trines.map((x)=>join(x.map((z)=>gz(z)), ' '))) : '' },
		{ k: '天官', v: fullDoc && officeNote ? plain(officeNote.more) : '' },
		{ k: '小哭', v: fullDoc && /太岁六合/.test(snap.kv('流年飞星', '小哭')) ? '太岁六合之宫' : '' },
		{ k: '节气', v: fullDoc ? (born('节气').split('：')[1] || '') : '' },
	])], { from: ['起盘', '流年七煞', '三合组'] });
	const words = section('ciyi', 'glossary', '词义', kvs([
		{ k: '星宫阴阳', v: Object.keys(suit).length ? '阳星宜居阳宫（卯至申），阴星宜居阴宫（酉至寅）；相合福重灾轻，相违福轻灾重。与庙旺乐各为一路。' : '' },
		{ k: '限名', v: limits.some((h)=>h.kind) ? '大限以所到之宫的正曜命名。' : '' },
		{ k: '会照', v: houses.some((h)=>h.meet.length) ? '十二宫对命宫的关系。' : '' },
		{ k: '得地', v: stars.some((n)=>lore[n]) ? '所在之支在该星得地宫之内。' : '' },
		{ k: '岁数', v: '一律虚岁。' },
	]), { from: ['阴阳宫', '运限'] });

	const used = ['起盘', '农历与命身', '四化', '飞星', '格局', '运限', '童限', '凶限提示', '会照', '阴阳宫', '星解与运限歌', '流年飞星', '流年七煞', '十七飞星', '神煞·岁前', '神煞·岁后', '神煞·年干', '神煞·月煞', '三日宫', '廿八宿分野', '十干变曜', '杂曜', '断诀', '星曜别名', '星曜属性', '正曜副曜', '宫干四化表', '飞化规则', '古法格局规则', '三合组'].concat(titles);
	return {
		key: 'cetian', tech: '策天飞星', title: '策天飞星', termNotes: true,
		head,
		sections: [nowSec, palace, huaSec, starSec, flySec, patSec, duan, timeline, peril, kid, flowSec, wheel, spirits, duan2, changes, spiritSay, posts, sanri, book, howTo, lawPats, stemHua, fieldSec, songSec, maxims, koujing, words].concat(restSections(snap, used)).filter(Boolean),
	};
}
