// 蠢子数 · 导出文档:时辰与农历月日各取代码,候选条文合成一张表;从条文里读出的六亲事业;各种检索在完整档。
import { PLAIN_KIN } from '../craftTerms';
import { kvs, section, quoteText } from '../cells';
import { splitItems } from '../snapshotDoc';
import { restSections } from './kit';
import { MANSION } from './shusuanTerms';
import { P, verse, verseTable, pillarsFrom, pillarTable, kinHead, dayRule, keSection, gz, num, list } from './shusuanKit';

// 「井阳12午：井 · 阳 · 12度 · 午｜正文」
const rowsOf = (snap, title)=>snap.kvs(title).map((it)=>{
	const m = it.v.match(/^(\S+)\s*·\s*(\S+)\s*·\s*(\d+)度\s*·\s*([子丑寅卯辰巳午未申酉戌亥])｜([\s\S]*)$/);
	return m ? { code: it.k, xiu: m[1], star: m[2], deg: m[3], zhi: m[4], text: m[5] } : null;
}).filter(Boolean);
const TOOLS = ['代码查询', '批量代码查询', '关键词检索', '多标签检索', '宿名检索', '时辰检索'];
// 条文库把昴写成昂、觜写成嘴,英文拼音按原宿
const ALIAS = { 昂: '昴', 嘴: '觜' };
const FROM = { 时辰: '生时', 月日: '生日' };

export function buildChunziDoc(snap, { level = 'curated' } = {}){
	const at = (t, k)=>snap.kv(t, k);
	const pillars = pillarsFrom(snap);
	const main = rowsOf(snap, '候选条文');
	if(!main.length && pillars.length !== 4){ return null; }
	const nHour = Number(at('代码来源', '时辰候选')) || 0;
	const nDay = Number(at('代码来源', '月日候选')) || 0;
	// 代码先按时辰、再按月日排;条数对得上才分得清是哪一路来的
	const source = nHour + nDay === main.length ? main.map((r, i)=>(i < nHour ? FROM.时辰 : FROM.月日)) : null;

	const steps = section('qishu', 'chart', '起数', [
		pillars.length === 4 ? pillarTable(pillars) : null,
		kvs([
			{ k: '刻', v: at('起盘', '刻') },
			{ k: '生日', v: !at('起盘', '农历月日') ? '' : (at('起盘', '农历月日') === '不取' ? '不用农历月日' : `农历${at('起盘', '农历月日')}`) },
			{ k: '按生时取', v: nHour ? `${nHour}条` : '' },
			{ k: '按生日取', v: nDay ? `${nDay}条` : '' },
		]),
	], { from: ['四柱', '起盘', '代码来源'] });
	const head = ['取自', '宿', '星', '度', '支', '条文'];
	const rowOf = (r, i, src, en)=>[src ? src[i] : '', en ? quoteText(`${ALIAS[r.xiu] || r.xiu} ${MANSION[ALIAS[r.xiu] || r.xiu] || ''}`.trim()) : quoteText(`${ALIAS[r.xiu] || r.xiu}宿`), quoteText(r.star), num(r.deg), gz(r.zhi), verse(r.text)];
	const verses = main.length ? section('houxuan', 'chart', '候选条文', verseTable(head, main.map((r, i)=>rowOf(r, i, source)), 6, main.map((r)=>r.text), { span: '12' }, main.map((r, i)=>rowOf(r, i, source, true))), { from: ['候选条文', '代码来源'] }) : null;
	const found = snap.kvs('结构解析').map((it)=>({ k: it.k, v: list(splitItems(it.v).map((x)=>P(x).replace(/：是$/, ''))) }));
	const said = found.filter((it)=>it.v.v.length && it.v.v[0] !== '—');
	const parse = section('jiexi', 'chart', '条文里说到的', kvs(said.concat(level === 'full' ? [{ k: '没说到', v: list(found.filter((it)=>said.indexOf(it) < 0).map((it)=>it.k)) }] : [])), { from: ['结构解析'] });

	const seen = new Set(main.map((r)=>r.code));
	const tools = TOOLS.filter((t)=>snap.has(t)).map((t, i)=>{
		const l = rowsOf(snap, t);
		const fresh = l.filter((r)=>!seen.has(r.code));
		const codes = new Set(l.map((r)=>r.code));
		const info = snap.kvs(t).filter((it)=>!codes.has(it.k)).map((it)=>({ k: it.k === '命中数' ? '查到' : it.k, v: /^\d+$/.test(it.v) ? num(it.v) : (/宿名|代码/.test(it.k) ? quoteText(it.v) : it.v) }));
		if(l.length && !fresh.length){ info.push({ k: '条文', v: '都在候选条文里' }); }
		return section(`jiansuo${i}`, 'detail', t, [kvs(info), fresh.length ? verseTable(head, fresh.map((r)=>rowOf(r, 0, null)), 6, fresh.map((r)=>r.text), { span: '12' }, fresh.map((r)=>rowOf(r, 0, null, true))) : null], { level: 'full', from: [t] });
	});
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		dayRule(snap),
		{ k: '刻法', v: at('起盘', '刻法') },
		{ k: '月日匹配', v: at('起盘', '月日匹配') },
		{ k: '显示数量', v: at('起盘', '显示数量') },
		{ k: '条文库', v: num(at('代码来源', '条文库')) },
	]), { level: 'full', from: ['起盘', '代码来源'] });
	const used = ['起盘', '四柱', '代码来源', '结构解析', '候选条文', '考刻'].concat(TOOLS);
	return {
		key: 'chunzi', tech: '蠢子数', title: '蠢子数', termNotes: PLAIN_KIN,
		head: kinHead(snap, { skip: ['刻法', '刻', '月日匹配', '农历月日', '显示数量'] }),
		sections: [steps, parse, verses, keSection(snap), ...tools, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
