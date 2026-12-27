// 邵子参评数 · 导出文档:年纳音定部,日宫支与时支起出顺逆两数,各得一条;大运与流年照同一算法各取顺逆,标出当前。
// 流年两条的正文按号从条文表查出(页面也逐年列着),库里没有字的写「空条」。
import TIAOWEN from '../../../data/canpingTiaowen.json';
import { kvs, table, section, trimTable, mute } from '../cells';
import { restSections } from './kit';
import { P, verse, verseHead, verseBlock, pillarTable, lifeOf, birthHead, nowSection, luckBar, yearSpan, yearAt, markRow, span, raw, gz, num, join } from './shusuanKit';

const EL = /^([金木水火土])/;
const BLANK = mute('空条');
const digits = (s)=>(`${s || ''}`.match(/\d+/) || [''])[0];
const luckText = (el, no)=>{ const e = ((TIAOWEN.parts || {})[el] || {})[no]; return e ? e.luck || '' : (((TIAOWEN.special || {})[no] || {}).text || ''); };
const cell = (t)=>(t ? verse(t) : BLANK);

export function buildCanpingDoc(snap, { now, level = 'curated', extra } = {}){
	const top = snap.rawLines('起盘').join('  ');
	const one = (k)=>((top.match(new RegExp(`${k}：([^\\s　]+)`)) || [])[1] || '');
	const el = (one('年纳音').match(EL) || [])[1];
	const four = top.match(/四柱：年柱(\S+)　月支(\S+)　日支(\S+)　时支(\S+)/) || [];
	const natal = snap.rawLines('本命').join('\n');
	const pick = (k)=>natal.match(new RegExp(`^${k} (\\d+)：(.*)$`, 'm'));
	const shun = pick('顺');
	const ni = pick('逆');
	if(!el || !shun || !ni){ return null; }
	const fullDoc = level === 'full';
	const cast = natal.match(/起数：顺数 (\d+)　逆数 (\d+)　子上轮 (\d+)/) || [];

	// ── 大运、流年两张表
	const rowsOf = (t)=>snap.tables(t).reduce((l, x)=>l.concat((x.rows || []).map((r)=>{ const m = {}; (x.headers || []).forEach((h, i)=>{ m[P(h)] = `${r[i] || ''}`.trim(); }); return m; })), []);
	const luck = rowsOf('大运·歲運').map((r)=>{ const m = `${r['岁段'] || ''}`.match(/^(\d+)-(\d+)岁$/); return m ? { a: Number(m[1]), b: Number(m[2]), gz: r['大运支'] || r['大运'] || '', years: (r['公历年'] || '').replace(/^—$/, '').split('-').filter(Boolean), no1: digits(r['顺']), t1: r['顺辞'], no2: digits(r['逆']), t2: r['逆辞'] } : null; }).filter(Boolean);
	const years = rowsOf('流年·歲運').map((r)=>{ const m = `${r['年·干支'] || ''}`.match(/^(-?\d+)·(..)$/); return m ? { age: Number(digits(r['岁'])), year: Number(m[1]), gz: m[2], luck: `${r['大运'] || ''}`.replace('大运', ''), no1: digits(r['顺']), no2: digits(r['逆']) } : null; }).filter(Boolean);
	years.forEach((r)=>{ r.t1 = luckText(el, r.no1); r.t2 = luckText(el, r.no2); });
	const life = lifeOf(now, { base: years.length && years[0].age === 1 ? years[0].year : 0, birthText: (extra && extra.birth && extra.birth.date) || '' });
	const yearsOf = (r)=>(r.years.length === 2 ? span(r.years[0], r.years[1]) : yearSpan(life, r.a, r.b));
	const curL = life.nominal ? luck.findIndex((r)=>life.nominal >= r.a && life.nominal <= r.b) : -1;
	const curY = life.nominal ? years.findIndex((r)=>r.age === life.nominal) : -1;
	const both = (name, r)=>(r ? [
		{ k: `${name}顺`, v: cell(r.t1), hint: raw(r.no1) },
		{ k: `${name}逆`, v: cell(r.t2), hint: raw(r.no2) },
	] : []);
	const cike = nowSection(life, (luck[curL] ? [{ k: '大运', v: gz(luck[curL].gz), hint: yearsOf(luck[curL]) }] : []).concat(both('大运', luck[curL]), both('流年', years[curY])), ['大运·歲運', '流年·歲運']);

	const pillars = four[1] ? [{ name: '年柱', gz: four[1] }, { name: '月支', gz: ` ${four[2]}` }, { name: '日支', gz: ` ${four[3]}` }, { name: '时支', gz: ` ${four[4]}` }] : [];
	const steps = section('qishu', 'chart', '起数', [
		pillars.length ? pillarTable(pillars) : null,
		kvs([
			{ k: '年纳音', v: `${el}部` },
			{ k: '日宫支', v: gz(one('日宫支')) },
			{ k: '命宫', v: gz(one('命宫')) },
			{ k: '子上轮', v: num(cast[3]) },
			{ k: '顺数', v: num(cast[1]) },
			{ k: '逆数', v: num(cast[2]) },
		]),
	], { from: ['起盘', '本命'] });
	const show = (name, m)=>[verseHead(name, raw(m[1])), m[2].trim() ? verseBlock(m[2]) : kvs([{ k: '条文', v: '空条' }])];
	const verses = section('benming', 'chart', '本命条文', show('顺', shun).concat(show('逆', ni)), { from: ['本命'] });

	const heads = ['顺', '顺辞', '逆', '逆辞'];
	const pair = (r)=>[raw(r.no1), cell(r.t1), raw(r.no2), cell(r.t2)];
	const near = (l, i, a, b)=>(fullDoc || i < 0 ? l : l.slice(Math.max(0, i - a), i + b + 1));
	const lShown = near(luck, curL, 1, 1);
	const dayun = section('dayun', 'timeline', '大运条文', [
		luckBar(life, luck.map((r)=>({ name: r.gz, a: r.a, b: r.b })), now),
		trimTable(table(['大运', '虚岁', '公历'].concat(heads), lShown.map((r)=>markRow([gz(r.gz), span(r.a, r.b), yearsOf(r), ...pair(r)], r === luck[curL])), { span: '12', current: lShown.indexOf(luck[curL]) })),
	], { from: ['大运·歲運'] });
	const yShown = near(years, curY, 1, 6);
	const start = new Set(luck.map((r)=>r.a));
	const liunian = section('liunian', 'timeline', '流年条文', trimTable(table(['虚岁', '公历', '干支', '大运'].concat(heads), yShown.map((r)=>markRow([num(r.age), raw(`${r.year}`), gz(r.gz), gz(r.luck), ...pair(r)], r === years[curY])), { span: '12', current: yShown.indexOf(years[curY]), breaks: yShown.map((r, i)=>(i && start.has(r.age) ? i : -1)).filter((i)=>i > 0) })), { from: ['流年·歲運'] });

	const rule = (snap.rawLines('大运·歲運').find((l)=>/^排法：/.test(l)) || '').replace(/^排法：/, '').split(/\s{2,}/);
	const hasBlank = [shun[2], ni[2]].concat(luck.map((r)=>r.t1), luck.map((r)=>r.t2)).some((t)=>!`${t || ''}`.trim());
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '取法', v: one('取法') },
		{ k: '取哪一层', v: one('性别取层') },
		{ k: '大运排法', v: rule[0] || '' },
		{ k: '起运', v: `${rule[1] || ''}`.replace(/^起运\s*/, '') },
		{ k: '流年', v: '太岁替日支，大运替时支，照本命再起一次' },
		{ k: '空条', v: hasBlank ? '这一号没有字，主贫贱夭折、灾咎' : '' },
	]), { from: ['起盘', '大运·歲運'] });

	const used = ['起盘', '本命', '大运·歲運'].concat(liunian ? ['流年·歲運'] : []);
	const sex = /^女/.test(one('性别取层')) ? '女' : (one('性别取层') ? '男' : '');
	return {
		key: 'canping', tech: '邵子参评数', title: '邵子参评数', termNotes: true,
		head: [
			birthHead(life, extra),
			{ k: '生年', top: true, v: life.birth ? '' : life.base ? join([raw(`${yearAt(life, 1)}`), gz(four[1])], ' ') : gz(four[1]) },
			{ k: '性别', top: true, v: sex },
		].filter((h)=>h.v && h.v.v !== ''),
		sections: [cike, steps, verses, dayun, liunian, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
