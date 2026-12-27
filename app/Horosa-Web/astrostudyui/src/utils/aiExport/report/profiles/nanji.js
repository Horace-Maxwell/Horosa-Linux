// 南极神数 · 导出文档:四柱定宫部,本宫部的条文与评语并排;大运标当前一步;星图、密码与查询在完整档。
import { PLAIN_KIN } from '../craftTerms';
import { kvs, table, section, trimTable, quoteText } from '../cells';
import { restSections } from './kit';
import { P, verse, verseTable, pillarsFrom, pillarTable, lifeOf, nowSection, yearSpan, span, luckBar, markRow, kinHead, dayRule, raw, gz, num, join } from './shusuanKit';

// 「执井 · 午部：正文｜评：此乃丧妻之命。」
const entries = (snap, title)=>snap.kvs(title).map((it)=>{ const m = it.k.match(/^(\S+)\s*·\s*(.部)$/); if(!m){ return null; } const i = it.v.lastIndexOf('｜'); return { code: m[1], part: m[2], text: i < 0 ? it.v : it.v.slice(0, i), note: i < 0 ? '' : P(it.v.slice(i + 1)).replace(/^评：/, '') }; }).filter(Boolean);
// 有几条把小题当成了密码(「定兄弟宫」),真正的密码在正文开头
const settle = (x)=>{ const m = x.code.length > 2 && x.text.match(/^([一-鿿]{2})\s+([\s\S]+)$/); return m ? { ...x, code: m[1], text: m[2], about: `${P(x.code)}。` } : x; };
const verses = (l0)=>{ const l = l0.map(settle); return verseTable(['密码', '条文', '评'], l.map((x)=>[quoteText(x.code), verse(x.text), x.about ? join([x.about, x.note], '') : x.note]), 2, l.map((x)=>x.text), { span: '12', widths: [9, 59, 32] }); };

export function buildNanjiDoc(snap, { now, level = 'curated' } = {}){
	const at = (t, k)=>snap.kv(t, k);
	const part = at('宫部条文', '宫部') || at('起盘', '宫部');
	const list0 = entries(snap, '宫部条文');
	if(!part){ return null; }
	const fullDoc = level === 'full';
	const pillars = pillarsFrom(snap);
	const byHand = at('起盘', '起盘方式') === '手动古法';
	const life = lifeOf(now, { birthText: byHand ? '' : at('起盘', '起盘时间'), yearGz: pillars.length ? pillars[0].gz : '' });

	const steps = section('qishu', 'chart', '起数', [
		pillars.length ? pillarTable(pillars) : null,
		kvs([
			{ k: '宫部', v: part },
			{ k: '年干阴阳', v: at('起盘', '年干阴阳') },
			{ k: '条文数', v: num(at('宫部条文', '条文数')) },
			{ k: '未列的坤造条文', v: num(at('宫部条文', '未列的坤造条文')) },
			{ k: '日柱说明', v: at('四柱', '日柱说明') },
		]),
	], { from: ['四柱', '起盘'] });
	const gong = list0.length ? section('gongbu', 'chart', '宫部条文', verses(list0), { from: ['宫部条文'] }) : null;

	const luck = snap.kvs('大运').map((it)=>{ const m = it.k.match(/^第(\d+)运\s+(\d+)-(\d+)岁$/); return m ? { step: Number(m[1]), a: Number(m[2]), b: Number(m[3]), gz: it.v } : null; }).filter(Boolean);
	const cur = life.nominal ? luck.findIndex((r)=>life.nominal >= r.a && life.nominal <= r.b) : -1;
	const hit = luck[cur];
	const next = cur >= 0 ? luck[cur + 1] : null;
	const cike = nowSection(life, [
		{ k: '大运', v: hit ? gz(hit.gz) : '', hint: hit ? yearSpan(life, hit.a, hit.b) : '' },
		{ k: '下一步大运', v: next ? gz(next.gz) : '', hint: next ? yearSpan(life, next.a, next.b) : '' },
	], ['大运']);
	const dayun = section('dayun', 'timeline', '大运', [
		luckBar(life, luck.map((r)=>({ name: r.gz, a: r.a, b: r.b })), now),
		trimTable(table(['步', '大运', '虚岁', '公历'], luck.map((r)=>markRow([num(r.step), gz(r.gz), span(r.a, r.b), yearSpan(life, r.a, r.b)], r === hit)), { current: cur })),
	], { from: ['大运'] });

	const found = entries(snap, '条文查询');
	const find = section('chaxun', 'detail', '条文查询', [
		kvs([{ k: '宫部', v: at('条文查询', '宫部') }, { k: '密码', v: quoteText(at('条文查询', '密码')) }, { k: '查到', v: num(at('条文查询', '命中数')) }]),
		found.length ? verses(found) : null,
	], { level: 'full', from: ['条文查询'] });
	const code = at('密码', '密码');
	const starCode = at('星图推演', '密码');
	const star = section('xingtu', 'detail', '星图与密码', kvs([
		{ k: '星图', v: at('星图推演', '星图') ? `第${at('星图推演', '星图')}图` : '' },
		{ k: '宫位', v: gz(at('星图推演', '宫位')) },
		{ k: '宿度', v: raw(at('星图推演', '宿度')) },
		{ k: '密码', v: quoteText(P(code)) },
		{ k: '解义', v: P(at('密码', '解义')) },
		{ k: '星图密码', v: starCode && starCode !== code ? quoteText(P(starCode)) : '' },
		{ k: '星图密码的解义', v: starCode && starCode !== code ? P(at('星图推演', '密码解')) : '' },
		{ k: '断语', v: P(at('星图推演', '断语')).replace(/[。]\s+/g, '。').replace(/^【[^】]*】$/, '') },
	]), { level: 'full', from: ['密码', '星图推演'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([dayRule(snap), { k: '起盘方式', v: at('起盘', '起盘方式') }, { k: '大运', v: '每十年一步，按虚岁' }]), { level: 'full', from: ['起盘'] });
	const used = ['起盘', '四柱', '宫部条文', '条文查询', '大运', '密码', '星图推演'];
	return {
		key: 'nanji', tech: '南极神数', title: '南极神数', termNotes: PLAIN_KIN,
		head: kinHead(snap, { skip: ['起盘方式', '宫部', '年干阴阳'] }),
		sections: [cike, steps, gong, dayun, find, star, fullDoc ? basis : null].concat(restSections(snap, used)).filter(Boolean),
	};
}
