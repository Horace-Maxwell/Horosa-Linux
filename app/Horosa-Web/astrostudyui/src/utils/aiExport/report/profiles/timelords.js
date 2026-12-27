// 时主轮转 · 导出文档。十二法共用:期表类排当前时段、子段与后续;事件类排最近一件与后续;月亮日排三个时刻。
import { raw, num, join, list, section, table } from '../cells';
import { periodBar } from './kit';
import { fullName, canonSign, signIndex } from '../natalFacts';
import { birthOf, currentIndex, natalOf, natalHint, periodTable, nowSection, span, methodItems, ruleSection } from './timelordKit';
import { minutePart } from '../nowInfo';

const BASE = ['起盘信息'];
const SEG = '时主轮转';
const D = '-?\\d{1,6}-\\d{1,2}-\\d{1,2}';
const PERIOD = new RegExp(`^(.+?)，([\\d.-]+) 至 ([\\d.-]+) 岁，(${D}) 至 (${D})$`);
const NEXT = new RegExp(`^(.+?)：(${D}) 起，([\\d.-]+) 岁$`);
const EVENT = new RegExp(`^(.+?)：([\\d.-]+) 岁，(${D})$`);
const LAST = new RegExp(`^最近一件：(.+?) ([\\d.-]+) 岁，(${D})$`);

// 段主有三种写法:「木」「巨蟹(月)」「火 / 土」
export function lordOf(v){
	const s = `${v || ''}`.trim();
	const sign = s.match(/^(\S+?)\((\S+?)\)$/);
	if(sign){ return { cell: join([canonSign(sign[1]), fullName(sign[2])], ' · '), short: canonSign(sign[1]), star: fullName(sign[2]) }; }
	const pair = s.split(/\s*\/\s*/);
	if(pair.length === 2){ return { cell: join(pair.map(fullName), ' / '), short: fullName(pair[0]), star: fullName(pair[0]) }; }
	return { cell: fullName(s), short: fullName(s), star: fullName(s) };
}
// 「日 刑(右)」「冥」「双鱼头」「第 8 宫头 合」→ 点、相位
function eventOf(v){
	const m = `${v || ''}`.trim().match(/^(.+?)(?:\s+(合|六合|刑|拱|冲|\d+°?)(?:\((左|右)\))?)?$/);
	const cusp = m[1].match(/^第\s*(\d+)\s*宫头$/);
	const head = m[1].match(/^(\S+?)头$/);
	const point = cusp ? { k: 'cusp', v: Number(cusp[1]) } : (head && signIndex(canonSign(head[1])) >= 0 ? `${canonSign(head[1])}座首` : fullName(m[1] === '天顶' ? '中天' : m[1]));
	return [point, m[2] ? (m[3] ? `${m[2]}·${m[3]}` : m[2]) : ''];
}

// 轮主一年一位、七位一轮:列出的各段满一轮且首尾接得上,就把一生各岁归到各主名下,往年也查得到
export function turnAges(all){
	const ring = all.slice(0, 7);
	const ok = all.length > 7 && all.every((x, i)=>x.age === all[0].age + i && x.star === all[i % 7].star) && new Set(ring.map((x)=>x.star)).size === 7;
	if(!ok){ return null; }
	return ring.map((x, i)=>{ const first = (x.age % 7 + 7) % 7; const ages = []; for(let a = first; a < 100; a += 7){ ages.push(a); } return { name: x.star, ages, now: i === 0, first }; }).sort((a, b)=>a.first - b.first);
}

export function buildTimelordsDoc(snap, { now, level = 'curated', extra = {} }){
	const set = {};
	snap.kvs(SEG).forEach((it)=>{ set[it.k] = it.v; });
	const method = `${set['方法'] || ''}`.match(/^([^(（]+?)\((.*)\)$/) || [null, set['方法'] || '', ''];
	if(!method[1]){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const at = natalOf(extra);
	const FROM = [SEG, '当前时段', '后续', '当前时点'];
	const cur = snap.has('当前时段') ? snap.lines('当前时段') : [];
	const next = snap.has('后续') ? snap.lines('后续') : [];
	const live = cur.map((l)=>l.match(PERIOD)).find(Boolean);
	const sections = [];

	if(live){
		const L = lordOf(live[1]);
		const subs = (cur.find((l)=>/^子段：/.test(l)) || '').replace(/^子段：/, '').split('；').map((x)=>x.match(new RegExp(`^(.+?) (${D}) 起$`))).filter(Boolean).map((m, i, a)=>({ ...lordOf(m[1]), from: m[2], to: a[i + 1] ? a[i + 1][2] : live[5] }));
		const c = currentIndex(subs, now);
		const S = subs[c];
		const later = next.map((l)=>l.match(NEXT)).filter(Boolean).map((m)=>({ ...lordOf(m[1]), from: m[2], age: Number(m[3]) }));
		const all = [{ ...L, from: live[4], to: live[5], age: Number(live[2]) }].concat(later).map((x, i, a)=>({ ...x, to: x.to || (a[i + 1] ? a[i + 1].from : '') }));
		const who = (x)=>{ const h = natalHint(x.star, at(x.star)); return h ? join([x.cell, h], ' · ') : x.cell; };
		sections.push(nowSection([
			{ k: '当前段主', v: who(L) }, { k: '年龄', v: num(`${Number(live[2])}–${Number(live[3])}`) }, { k: '起止', v: span(live[4], live[5]) },
			S ? { k: '当前子段', v: join([who(S), span(S.from, S.to)], ' · ') } : null, subs[c + 1] && c >= 0 ? { k: '下一子段', v: join([subs[c + 1].cell, raw(subs[c + 1].from)], ' · ') } : null,
			later[0] ? { k: '下一段主', v: join([later[0].cell, raw(later[0].from)], ' · ') } : null,
		].map((x)=>[x]), FROM));
		sections.push(section('duanbiao', 'now', '当前与后续各段', [
			periodBar(all.map((x)=>({ name: x.short, from: x.from, to: x.to })), now),
			periodTable(['段主', '起始岁', '起', '止'], all.map((x)=>[x.cell, num(x.age), raw(x.from), raw(x.to)]), 0, { aligns: ['left', 'right'] }),
		], { from: FROM }));
		sections.push(subs.length ? section('ziduan', 'now', '当前段的子段', periodTable(['子段', '起', '止'], subs.map((x)=>[x.cell, raw(x.from), raw(x.to)]), c), { from: FROM }) : null);
		const wheel = full && method[1] === '轮主' ? turnAges(all) : null;
		sections.push(wheel ? section('nianling', 'timeline', '各主所管年岁', periodTable(['段主', '周岁'], wheel.map((x)=>[x.name, list(x.ages.map((n)=>num(n)), ', ')]), wheel.findIndex((x)=>x.now)), { level: 'full', from: FROM }) : null);
	}else if(next.some((l)=>NEXT.test(l))){
		// 目标时刻早于第一段(看的是出生之前):没有当前段,后续各段照列
		const later = next.map((l)=>l.match(NEXT)).filter(Boolean).map((m)=>({ ...lordOf(m[1]), from: m[2], age: Number(m[3]) }));
		sections.push(nowSection([{ k: '当前段主', v: '目标时刻不在列表范围内' }, { k: '下一段主', v: join([later[0].cell, raw(later[0].from)], ' · ') }].map((x)=>[x]), FROM));
		sections.push(section('duanbiao', 'now', '后续各段', [
			periodBar(later.map((x)=>({ name: x.short, from: x.from })), now),
			periodTable(['段主', '起始岁', '起'], later.map((x)=>[x.cell, num(x.age), raw(x.from)]), -1, { aligns: ['left', 'right'] }),
		], { from: FROM }));
	}else if(snap.lines(SEG).some((l)=>/^第 \d+ 日：/.test(l))){
		const days = snap.lines(SEG).map((l)=>l.match(/^第 (\d+) 日：月亮到本命月加 (\d+)[°˚]，生后 ([\d.]+) 天，(\S+)$/)).filter(Boolean);
		sections.push(section('yueri', 'now', '三个时刻', table(['日', '月亮离本命月', '生后天数', '日期'], days.map((m)=>[num(m[1]), raw(`+${m[2]}°`), num(m[3]), raw(m[4])]), { aligns: ['left', 'right', 'right', 'left'] }), { from: [SEG] }));
	}else{
		const past = cur.map((l)=>l.match(LAST)).find(Boolean);
		const list0 = (past ? [{ v: past[1], age: past[2], date: past[3], past: true }] : []).concat(next.map((l)=>l.match(EVENT)).filter(Boolean).map((m)=>({ v: m[1], age: m[2], date: m[3] })));
		const word = (x)=>{ const e = eventOf(x.v); return join(e[1] ? [e[0], e[1]] : [e[0]], ' '); };
		const coming = list0.find((x)=>!x.past);
		sections.push(list0.length ? nowSection([
			past ? { k: '最近一件', v: join([word(list0[0]), { k: 'age', v: Number(past[2]) }, raw(past[3])], ' · ') } : { k: '最近一件', v: '此前没有' },
			coming ? { k: '下一件', v: join([word(coming), { k: 'age', v: Number(coming.age) }, raw(coming.date)], ' · ') } : null,
		].map((x)=>[x]), FROM) : null);
		sections.push(list0.length ? section('shijian', 'now', '最近与后续各件', periodTable(['点', '相位', '年龄', '日期'], list0.map((x)=>eventOf(x.v).concat(num(Number(x.age)), raw(x.date))), -1, { aligns: ['left', 'left', 'right', 'left'] }), { from: FROM }) : null);
	}
	if(!sections.filter(Boolean).length){ return null; }

	const shown = ['方法', '目标时刻', '三个时刻'];
	const stars = ['起始星', '出生行星时主(不等时)', '释放星'];
	const extraLines = snap.lines(SEG).filter((l)=>/^极圈内/.test(l));
	const methodRows = methodItems(snap, { names: { 1: '段起点' }, edit: (l)=>l.replace(/^段起点\s*=\s*/, '') }).filter((it)=>full || it.k === '读法');
	const rules = ruleSection([
		{ k: '走法说明', v: method[2] }, { k: '目标时刻', v: set['目标时刻'] ? raw(minutePart(set['目标时刻'])) : '' },
	].concat(Object.keys(set).filter((k)=>!shown.includes(k) && !/^第 \d+ 日$/.test(k)).map((k)=>({ k: k === '出生行星时主(不等时)' ? '出生行星时主' : k, v: stars.includes(k) ? fullName(set[k]) : set[k] })), extraLines.map((l)=>({ k: '说明', v: l }))), methodRows, birth, [SEG, '方法说明'].concat(BASE), { full: true });

	return {
		key: 'timelords', tech: '时主轮转', title: '时主轮转',
		head: [{ k: '方法', v: method[1] }].concat(birth.head, birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: sections.filter(Boolean).concat(rules),
		from: BASE,
	};
}
