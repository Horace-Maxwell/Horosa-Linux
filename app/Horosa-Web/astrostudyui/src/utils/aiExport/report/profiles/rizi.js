// 日子馆 · 导出文档:当事人八字 → 吉日榜(通书分与各人本命分并列)→ 所选吉日的整份日课。
import { raw, num, list, join, strong, mute, table, kvs, section, trimTable } from '../cells';
import { GZ_RE, items, gzCell, nestedDay, some, word } from './almanacKit';
import { readDay, dayDigest } from './huangli';

const [MAIN, WHO, BANG, DAY, FANGFA] = ['日子馆·个性化择日', '当事人八字', '个性化吉日榜', '所选吉日·完整日课', '方法说明'];
const ROW = new RegExp(`^(\\d+)\\. (-?\\d+-\\d+-\\d+) 星期(.) (\\S+) (${GZ_RE})日 (.)·(黄道|黑道)（综分(-?\\d+)）$`);

// 「宜嫁娶、纳采、开日、司命·黄道、斗宿吉、吉神：天德合、三合、凶煞：死气」→ 分项
function readReasons(v){
	const out = { yi: [], shen: '', xiu: '', good: [], bad: [] };
	let to = out.yi;
	items(v).forEach((x, i)=>{
		let m;
		if(!i && /^宜/.test(x)){ out.yi.push(x.slice(1)); }
		else if(/^.日$/.test(x)){ to = []; }
		else if((m = x.match(/^(.+)·[黄黑]道$/))){ out.shen = m[1]; }
		else if(/^.宿[吉凶]$/.test(x)){ out.xiu = x; }
		else if((m = x.match(/^(吉神|凶煞)：(.+)$/))){ to = m[1] === '吉神' ? out.good : out.bad; to.push(m[2]); }
		else{ to.push(x); }
	});
	return out;
}
// 「日火生扶用神」「日未六合新郎本命·嫁娶重女命」→ 火喜、未六合(怎么读写在计算口径里)
const short = (x)=>x.replace(/·嫁娶重女命$/, '').replace(/^日(.)生扶用神$/, '$1喜').replace(/^日(.)属忌神$/, '$1忌').replace(/^日(.)(三合|六合)(?:..)?本命$/, '$1$2').replace(/^日刑(?:..)?本命$/, '刑本命').replace(/^日支冲日柱$/, '冲日柱').replace(/^值(?:..)?本命年\(太岁\)$/, '值太岁');
// 英文版一格里要放几条缘由,写成记号,也不再逐条附原文
const sign = (x)=>x.replace(/^(.)喜$/, '+$1').replace(/^(.)忌$/, '-$1').replace(/^.(三合|六合)$/, ':$1').replace(/^(刑本命|冲日柱|值太岁)$/, ':$1');
export function readRizi(s){
	const event = s.kv(MAIN, '事项');
	if(!event){ return null; }
	const rows = [];
	s.lines(BANG).forEach((l)=>{
		const m = l.match(ROW);
		if(m){ rows.push({ no: Number(m[1]), ymd: m[2], week: `周${m[3]}`, lunar: m[4], gz: m[5], jian: `${m[6]}日`, dao: m[7], score: Number(m[8]), why: readReasons(''), who: [] }); return; }
		const last = rows[rows.length - 1];
		if(!last){ return; }
		const t = l.match(/^通书：(.+)$/);
		if(t){ last.why = readReasons(t[1]); return; }
		const p = l.match(/^(本人|配偶|家人)(?:\((.+?)\))?(?: 属(.))?(?: 得分(-?\d+))?：(.+)$/);
		if(p){ last.who.push({ role: p[1], name: p[2] || '', score: p[4] === undefined ? null : Number(p[4]), why: p[5] === '本命平和·无冲无扶' ? [] : items(p[5]).map(short) }); }
	});
	const people = s.lines(WHO).map((l)=>l.match(/^(本人|配偶|家人)(?:（(.+?)）)?：(..)年 属(.)｜日主(.)(.)（(.*?)）｜喜用(.*?)｜忌(.*?)｜年纳音(.+)$/)).filter(Boolean);
	return { event, year: s.kv(MAIN, '年份'), rows, people, match: s.kv(WHO, '合婚'), top: s.kv(BANG, '入榜'), all: s.kv(BANG, '候选') };
}

// 默认的「甲方」「乙方」要译,自己起的名字照写
const who = (role, name)=>(name ? join([word(role), /^[甲乙]方$/.test(name) ? word(name) : raw(name)], ' ') : word(role));
// 「忌—」是日主中和、没有要避的;旧存档这里是空的
const elements = (t)=>list(t.split('').filter((x)=>x !== '—').map(word));
export function riziSections(r, { level, alone } = {}){
	const full = level === 'full';
	const merged = (r.rows[0] || { who: [] }).who.length > 3;
	const seats = r.rows.length ? r.rows[0].who : [];
	const reason = (p, f)=>join([p.score === null ? '' : num(p.score), p.why.length ? list((f === true ? p.why.map(sign) : p.why).map(word)) : word('无冲无扶')], ' · ');
	const shown = full ? r.rows : r.rows.slice(0, 20);
	const heads = merged ? ['命主得分与缘由'] : seats.map((p)=>who(p.role, p.name));
	const people = trimTable(table(['当事人', '年命', '生肖', '日主', '旺衰', '喜用', '忌', '年纳音'], r.people.map((m)=>[who(m[1], m[2]), gzCell(m[3]), word(m[4]), join([gzCell(m[5]), word(m[6])], ' '), m[7], elements(m[8]), elements(m[9]), m[10]])));
	if(people && alone){ people.span = '12'; }   // 单独一页时先人、后榜、再日课
	const hh = `${r.match || ''}`.match(/^本人×配偶 年命(.+?)（纳音 (.+?)／(.+?)）$/) || [];
	const wideTable = trimTable(table(['次', '日期', '星期', '农历', '日柱', '建除', '值神', '宿', '综分'].concat(heads, ['宜', '吉神', '凶煞']), shown.map((x)=>[
		num(x.no), raw(x.ymd), word(x.week), word(x.lunar), gzCell(x.gz), x.jian, join([x.why.shen, word(x.dao)], ' · '), word(x.why.xiu), strong(num(x.score)),
		...(merged ? [list(x.who.map((p)=>join([who(p.role, p.name), reason(p)], ' ')), '；')] : x.who.map((p)=>reason(p))),
		list(x.why.yi), list(x.why.good), list(x.why.bad),
	]), { aligns: ['right', '', '', '', '', '', '', '', 'right'] }));
	// 英文字长,十几列排不下:日期一格、值日一格、神煞一格
	const many = seats.length > 2;
	const slim = trimTable(table(['次', '日期', '日柱', '值日诸神', '综分'].concat(many ? ['命主得分与缘由'] : heads, ['宜', '神煞']), shown.map((x)=>[
		num(x.no), join([raw(x.ymd), word(x.week), many ? gzCell(x.gz) : '', word(x.lunar)], ' '), many ? '' : gzCell(x.gz), list([x.jian, join([x.why.shen, word(x.dao)], ' '), word(x.why.xiu)]), strong(num(x.score)),
		...(many ? [list(x.who.map((p)=>join([who(p.role, p.name), reason(p, true)], ' ')), '；')] : x.who.map((p)=>reason(p, true))),
		list(x.why.yi), list(x.why.good.concat(x.why.bad.map((b)=>mute(b)))),
	]), { aligns: ['right', '', '', '', 'right'] }));
	return [
		section('dangshiren', 'chart', '当事人八字', [people, kvs([{ k: '全年候选', v: r.all ? join([num(r.all), r.top ? join(['取前', num(r.top)], ' ') : ''], ' · ') : '' }, { k: '合婚', v: hh[1] ? join([strong(hh[1]), list([hh[2], hh[3]], ' × ')], ' · ') : r.match }])], { from: [WHO, BANG] }),
		section('jiribang', 'chart', join([r.event, '吉日榜'], ' '), { ...wideTable, en: [slim] }, { from: [BANG, MAIN], lead: true }),
	];
}
// 所选吉日的整份日课:与「老黄历」页看的是同一天就不再重复
export function pickedDay(s, { now, skip } = {}){
	if(!s.has(DAY)){ return null; }
	const d = readDay(nestedDay(s, DAY));
	if(!d || d.date.ymd === skip){ return null; }
	return section('suoxuan', 'detail', join(['所选吉日', raw(d.date.ymd), d.date.week], ' '), dayDigest(d, now), { from: [DAY], level: 'full' });
}
export const riziNotes = (s)=>[
	{ k: '综分', v: s.lines(FANGFA).length ? '通书分（事项宜日、建除吉位、黄道，减关键凶煞）加各命主本命分' : '' },
	{ k: '得分缘由', v: s.has(BANG) && s.lines(WHO).some((l)=>/日主/.test(l)) ? '喜为日柱五行生扶用神，忌为日柱五行属忌神，三合、六合指日支与本命年支' : '' },
	{ k: '本命分', v: s.lines(FANGFA).length ? '冲本命年支者淘汰；日柱五行生扶用神加分，属忌神减分；多命主取交集；婚嫁以女命为重' : '' },
];
export const riziHead = (r)=>some([{ k: '事项', top: true, v: r.event }, { k: '年份', top: true, v: raw(r.year) }]);
