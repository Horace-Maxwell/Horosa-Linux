// 星运里按时期论的各门(法达、十年大运、黄道星释、129 年、Balbillus、行星年龄、三分主星、界推运……)共用的骨架:
// 题头 → 此刻在哪一期 → 全部主期一条横轴加一张表 → 当前主期的子期 → 其余子期 → 口径。只排不断。
import { raw, num, list, join, zod, strong, table, kvs, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { infoHead, markNow } from './kit';
import { nowBlocks, SPARE } from './ziweiKit';
import { parseYmd, nowParts, ymdText, fullAge } from '../nowInfo';
import { SIGNS, SIGN_LORD, signIndex, fullName } from '../natalFacts';
import { civilWallMsOfStr, civilDateStrOfMs, civilDayDiffOfStr } from '../../../dateStrSafe';
import { zoneOffsetMinutesOf } from '../../../civilMoment';

const DAY = 86400000;
const YEAR = 365.2422;
const ZODIAC = { Tropical: '回归黄道', Sidereal: '恒星黄道' };

// ── 题头:出生、地点、真太阳时、昼夜、黄道、宫制。星盘参数有的门另起一段,一起读
export function birthOf(snap, segs, { now, extra = {} } = {}){
	const all = [].concat(...segs.map((s)=>snap.kvs(s)));
	const get = (k)=>(all.find((it)=>it.k === k) || {}).v || '';
	const own = extra.birth || {};
	const text = (get('出生时间') || (own.date ? `${own.date} ${own.time || ''}` : '')).replace(/\s*周.\s*$/, '').trim();
	const date = parseYmd(text);
	const zone = get('时区') || own.zone || '';
	// 极区的说明是一整句,放到最后的口径里
	const long = all.filter((it)=>it.v.length > 40);
	const items = all.filter((it)=>long.indexOf(it) < 0).map((it)=>(it.k === '出生时间' ? { k: it.k, v: text } : it));
	if(!get('出生时间') && text){ items.unshift({ k: '出生时间', v: text }); }
	const head = infoHead({ kvs: ()=>items }, {
		when: '出生时间', whenLabel: '出生', rename: { 盘型: '昼夜' }, order: ['盘型', '黄道', '宫制'], skip: get('起盘时间') === text ? ['起盘时间'] : [],
		value: { 黄道: (v)=>ZODIAC[v] || v, 历法: (v)=>(/^(1|true)$/i.test(v) ? '' : v), 经纬度: ()=>'' },
	});
	// 精确年龄:出生钟面按出生地时区换成真实时刻,再与此刻相减
	const off = zoneOffsetMinutesOf(zone);
	const at = civilWallMsOfStr(text);
	const age = date && Number.isFinite(at) && now ? (now.getTime() - at + (off === null ? now.getTimezoneOffset() * -1 : off) * 60000) / (365.2425 * DAY) : null;
	return { text, date, ymd: date ? text.split(' ')[0] : '', isDay: get('盘型') !== '夜生盘', head, age: age !== null && age >= 0 && age < 200 ? age : null, full: fullAge(date, now), notes: long };
}
export const ageText = (v)=>(Number.isFinite(v) ? `${Math.round(v * 10) / 10}` : '');
// 一期走过的岁数:0–10
export const ageSpan = (a, b)=>(Number.isFinite(a) ? num(Number.isFinite(b) ? `${ageText(Math.max(0, a))}–${ageText(b)}` : ageText(Math.max(0, a))) : '');
export const ageCell = (v)=>(Number.isFinite(v) ? num(ageText(Math.max(0, v))) : '');

// ── 日期:在民用历的轴上加减(1582 年以前儒略历、公元前都对)
export const shiftDays = (ymd, days)=>civilDateStrOfMs(civilWallMsOfStr(ymd) + Math.round(days * DAY));
export const yearsBetween = (a, b)=>civilDayDiffOfStr(a, b) / YEAR;
export const sinceBirth = (birth, ymd)=>(birth && birth.ymd && ymd ? yearsBetween(birth.ymd, ymd) : null);
const ymdOf = (v)=>{ const m = `${v || ''}`.match(/-?\d{1,6}-\d{1,2}-\d{1,2}/); return m ? m[0] : ''; };
export { ymdOf };
export const span = (from, to)=>(from ? raw(to ? `${from} – ${to}` : from) : '');
export const today = (now)=>ymdText(nowParts(now));

// 没写止日的一期:到下一期起日为止;末一期用给定的止日
export function withEnds(rows, last = ''){
	return rows.map((r, i)=>({ ...r, to: r.to || (rows[i + 1] ? rows[i + 1].from : last) }));
}
export const currentIndex = (rows, now)=>markNow(rows, now, { from: (r)=>r.from, to: (r)=>r.to });

// ── 一颗星在本命的状况。快照写了宫、座的用快照的;没写的,看导出时有没有带上本命七政
const EXALT = { 太阳: '牡羊', 月亮: '金牛', 水星: '室女', 金星: '双鱼', 火星: '摩羯', 木星: '巨蟹', 土星: '天秤' };
export function dignityOf(name, sign){
	const i = signIndex(sign);
	if(i < 0 || !EXALT[name]){ return []; }
	const ex = signIndex(EXALT[name]);
	const out = [];
	if(SIGN_LORD[i] === name){ out.push('本垣'); }
	if(ex === i){ out.push('擢升'); }
	if(SIGN_LORD[(i + 6) % 12] === name){ out.push('陷'); }
	if((ex + 6) % 12 === i){ out.push('落'); }
	return out;
}
export const signOfLon = (lon)=>SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
export function lonCell(lon){
	let min = Math.round((((lon % 360) + 360) % 360) * 60);
	if(min >= 21600){ min -= 21600; }
	return zod(SIGNS[Math.floor(min / 1800)], Math.floor((min % 1800) / 60), min % 60);
}
// extra.natal = { 太阳: { sign, deg, min, house, rules, retro } }
export function natalOf(extra, own = {}){
	const given = (extra && extra.natal) || {};
	return (name)=>{
		const g = given[name] || {};
		const o = own[name] || {};
		// 快照里的本命度数只有一两位小数:同一座就用命盘上准确的度分
		const b = g.sign && (!o.sign || o.sign === g.sign) ? { ...o, ...g } : { ...g, ...o };
		return Object.keys(b).length ? b : null;
	};
}
const placeOf = (b)=>(!b || !b.sign ? '' : (Number.isFinite(b.min) ? zod(b.sign, b.deg, b.min) : (Number.isFinite(b.deg) ? join([b.sign, raw(`${b.deg}°`)], ' ') : b.sign)));
export const NATAL_HEADS = ['本命位置', '宫', '主宰宫', '本命状态'];
export const NATAL_ALIGNS = ['left', 'right', 'left', 'left'];
export const natalCells = (name, b)=>(b ? [placeOf(b), b.house ? num(b.house) : '', b.rules && b.rules.length ? list(b.rules.map((x)=>num(x)), ', ') : '', list((b.states || dignityOf(name, b.sign)).concat(b.retro ? ['逆行'] : []))] : ['', '', '', '']);
// 「此刻」里主星名后面跟的一句:座、宫、主宰宫、状态。主宰宫写成一整句,版面上不从中间断开
export const natalHint = (name, b)=>{
	if(!b){ return ''; }
	const c = natalCells(name, b);
	const all = [c[0], b.house ? { k: 'house', v: b.house } : '', isBlankCell(c[2]) ? '' : `主宰宫 ${b.rules.join(', ')}`, c[3]].filter((x)=>!isBlankCell(x));
	return all.length ? join(all, ' · ') : '';
};

// ── 表:当前一行标出;空列去掉
export function periodTable(headers, rows, cur = -1, opts = {}){
	const t = trimTable(table(headers, rows.map((r, i)=>(i === cur ? r.map((c)=>(isBlankCell(c) ? '' : strong(c))) : r)), opts));
	return cur >= 0 ? { ...t, current: cur } : t;
}
// 整行着重的那一行记成当前行:Word 按它着色(版面自己认得出整行着重)
export const lit = (t)=>{ const i = t.rows.findIndex((r)=>r.some((c)=>c && c.strong) && r.every((c)=>isBlankCell(c) || c.strong)); return i < 0 ? t : { ...t, current: i }; };
// 「主星 · 座 · 宫 · 主宰宫 · 状态」拆成平铺的几项:要折行时只在两项之间折,「主宰宫 3, 6」不会断在中间
const DOT = ' · ';
const flat = (v)=>(v && v.k === 'join' && v.sep === DOT ? [].concat(...v.v.map(flat)) : [v]);
// 一项里头的空格与逗号后面都换成不断行空格:主宰的两个宫不会一个在行尾、一个在下一行
const tight = (v)=>(v && (v.k === 'join' || v.k === 'list') ? { ...v, v: v.v.map(tight), sep: `${v.sep || ''}`.replace(/ /g, '\u00a0') } : v);
// 行尾的余地挂在最后一项上;那一项前面垫一个零宽字,英文就不会当成句首去大写
const spared = (v)=>{ const l = flat(v).filter((x)=>!isBlankCell(x)).map(tight); return l.length > 1 ? join(l.slice(0, -1).concat(join([raw('\u200b'), l[l.length - 1], raw(SPARE)], '')), DOT) : join([v, raw(SPARE)], ''); };
// 此刻。空项自动不出;文字档不垫那些空字
export const nowSection = (items, from, title = '此刻')=>{
	const list0 = [].concat(...items).filter((it)=>it && !isBlankCell(it.v));
	return section('cike', 'now', title, [nowBlocks(list0.map((it)=>({ ...it, v: spared(it.v) })))[0], inText(kvs(list0, { variant: 'now' }))], { from, lead: true });
};
// 「此刻」里的一期:主星连同它在本命的宫与主宰,起止另起一行
export const phase = (label, name, b, from, to)=>[{ k: label, v: b ? join([name, natalHint(name, b)], ' · ') : name }, from ? { k: `${label}起止`, v: span(from, to) } : null];

// 其余主期的子期:版面上一列一个主期(每排最多 per 列),文字档一行一期。
// groups:[{ name, rows:[{ cell(版面上的一格), text:[文字档的几格] }] }]
// brief:文字档一期一行,子期并在同一格里
export function subGrid(groups, textHeads, { per = 7, aligns, order = false, unit = '', brief = false } = {}){
	const ok = groups.filter((g)=>g.rows.length);
	if(!ok.length){ return []; }
	const out = [];
	// 各排列数取匀:13 个主期排成 5、5、3,不排成 6、6、1
	const wide = Math.ceil(ok.length / Math.ceil(ok.length / per));
	for(let i = 0; i < ok.length; i += wide){
		const part = ok.slice(i, i + wide);
		const n = Math.max(...part.map((g)=>g.rows.length));
		const rows = Array.from({ length: n }, (_, k)=>(order ? [num(k + 1)] : []).concat(part.map((g)=>(g.rows[k] ? g.rows[k].cell : ''))));
		// 序号一列只占一点宽,其余均分;上下几排的列宽取齐
		const first = order ? 3 : 0;
		const one = (100 - first) / wide;
		const spare = Array(wide - part.length).fill('');
		out.push(onPaper(table((order ? [unit] : []).concat(part.map((g)=>g.name), spare), rows.map((r)=>r.concat(spare)), { widths: (order ? [first] : []).concat(Array(wide).fill(one)), span: '12' })));
	}
	out.push(inText(brief ? trimTable(table(textHeads, ok.map((g)=>(g.text || [g.name]).concat(list(g.rows.map((r)=>r.cell), '；'))))) : trimTable(table(textHeads, [].concat(...ok.map((g)=>g.rows.map((r)=>r.text))), { aligns }))));
	return out;
}
// 「发放点=上升、时间算法=…（甲、乙）、年长=…。」→ { 发放点, 时间算法, 年长 };只认给定的几个名,值里有顿号也不会断错
export function pairsOf(line, keys){
	const any = keys.join('|');
	const out = {};
	(`${line || ''}`.match(new RegExp(`(?:${any})=.+?(?=、(?:${any})=|。|$)`, 'g')) || []).forEach((x)=>{ const i = x.indexOf('='); out[x.slice(0, i)] = x.slice(i + 1).trim(); });
	return out;
}
// 快照里用半角标点写的中文句子,换成全角再查译文
export const punct = (s)=>`${s || ''}`.replace(/([^\d\s])\s*,\s*|(\d),(?=[\u4e00-\u9fff])/g, (a, b, c)=>`${b || c}，`).replace(/;\s*/g, '；').replace(/([\u4e00-\u9fff）)]):/g, '$1：').replace(/"([^"\s]+)"/g, '「$1」').trim();
// [方法说明] 每行「名：正文」。第一行的名是技法自己,写成「规则」
export function methodItems(snap, { names = {}, title = '方法说明', edit = (x)=>x } = {}){
	return snap.lines(title).map(edit).map((l, i)=>{
		const m = l.match(/^([^：，,]{2,24})：(.+)$/);
		const k = m ? m[1].trim() : '';
		return m ? { k: names[k] || (i === 0 ? '规则' : k), v: punct(m[2]) } : { k: names[i] || '规则', v: punct(l) };
	});
}
// 计算口径 + 规则与读法。精选只留口径与规则,读法进完整档
export function ruleSection(items, method, birth, from, { full = false } = {}){
	const rest = full ? method : method.filter((it)=>it.k !== '读法');
	return section('koujing', 'glossary', '计算口径', kvs(items.concat(rest, (birth.notes || []).map((it)=>({ k: it.k, v: it.v })))), { from });
}
export { fullName, onPaper, inText };
