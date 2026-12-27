// 北极神数 · 导出文档:年、时与刻定列号,家亲与财官性情九问各得一条;大运条文标出当前一步。
import { PLAIN_KIN } from '../craftTerms';
import { kvs, section } from '../cells';
import { restSections } from './kit';
import { P, verse, verseTable, lifeOf, nowSection, yearSpan, span, luckBar, markRow, dots, kinHead, dayRule, keSection, raw, gz, num } from './shusuanKit';

const parse = (v)=>{ const m = `${v || ''}`.match(/^第(\d+)运\s+(\d+)-(\d+)岁$/); return m ? { step: Number(m[1]), a: Number(m[2]), b: Number(m[3]) } : null; };
// 「乾宫 · 码 1162 · 姓 卞」
const pick = (l, head)=>{ const x = l.find((s)=>s.indexOf(`${head} `) === 0); return x ? x.slice(head.length + 1) : ''; };

function asks(snap, title){
	return snap.kvs(title).filter((it)=>!/断语$/.test(it.k)).map((it)=>{ const l = dots(it.v); return { ask: it.k, gong: l[0], code: pick(l, '码'), name: pick(l, '姓'), text: snap.kv(title, `${it.k}断语`) }; });
}

export function buildBeijiDoc(snap, { now, level = 'curated' } = {}){
	const at = (t, k)=>snap.kv(t, k);
	const groups = ['家亲', '财官性情'].map((t)=>({ t, l: asks(snap, t) })).filter((g)=>g.l.length);
	const col = at('条文索引', '列号');
	if(!groups.length || !col){ return null; }
	const fullDoc = level === 'full';
	const yearGz = `${at('年时', '年干')}${at('年时', '年支')}`;
	const life = lifeOf(now, { birthText: at('起盘', '起盘时间'), yearGz });

	const steps = section('qishu', 'chart', '起数', kvs([
		{ k: '年柱', v: gz(yearGz) },
		{ k: '生肖', v: at('年时', '生肖') },
		{ k: '时辰', v: at('年时', '时辰') },
		{ k: '刻', v: at('起盘', '刻').replace(/^\d+（(.+)）$/, '$1') },
		{ k: '自动刻', v: at('起盘', '自动刻') },
		{ k: '列号', v: num(col) },
	], { span: '12' }), { from: ['年时', '起盘', '条文索引'] });

	const all = groups.reduce((l, g)=>l.concat(g.l), []);
	const rows = all.map((x)=>[x.ask, x.gong, raw(x.code), verse(x.text), x.name ? `${x.name}姓` : '']);
	const ask = section('jiuwen', 'chart', '本命条文', verseTable(['所问', '宫', '码', '条文', '姓氏'], rows, 4, all.map((x)=>x.text), { span: '12' }), { from: groups.map((g)=>g.t).concat(['完整条文']) });

	// ── 大运:虚岁起讫
	const luck = snap.kvs('大运').map((it)=>{ const p = parse(it.k); if(!p){ return null; } const l = dots(it.v); const code = l.findIndex((x)=>/^码 /.test(x)); return { ...p, gz: l[0], dir: l[1] && code !== 1 ? l[1] : '', code: code >= 0 ? l[code].slice(2) : '', text: code >= 0 ? l.slice(code + 1).join(' · ') : '' }; }).filter(Boolean);
	const cur = life.nominal ? luck.findIndex((r)=>life.nominal >= r.a && life.nominal <= r.b) : -1;
	const hit = luck[cur];
	const cike = nowSection(life, hit ? [
		{ k: '大运', v: gz(hit.gz), hint: yearSpan(life, hit.a, hit.b) },
		{ k: '码', v: raw(hit.code) },
		{ k: '条文', v: verse(hit.text) },
	] : [], ['大运']);
	const shown = fullDoc || cur < 0 ? luck : luck.filter((r, i)=>Math.abs(i - cur) <= 1);
	const dayun = section('dayun', 'timeline', '大运条文', [
		luckBar(life, luck.map((r)=>({ name: r.gz, a: r.a, b: r.b })), now),
		verseTable(['步', '大运', '虚岁', '公历', '码', '条文'], shown.map((r)=>markRow([num(r.step), gz(r.gz), span(r.a, r.b), yearSpan(life, r.a, r.b), raw(r.code), verse(r.text)], r === hit)), 6, shown.map((r)=>r.text), { current: hit ? shown.indexOf(hit) : -1, span: '12' }),
	], { from: ['大运'] });

	const find = snap.has('条文检索') ? section('jiansuo', 'detail', '条文检索', (()=>{
		const l = snap.kvs('条文检索');
		const v = l.filter((it)=>/^码\s*\d+/.test(it.k));
		return [
			kvs(l.filter((it)=>v.indexOf(it) < 0).map((it)=>({ k: it.k === '命中数' ? '查到' : P(it.k), v: /^代[码碼]/.test(it.k) ? verse(it.v) : (/^\d+$/.test(it.v) ? num(it.v) : it.v) }))),
			v.length ? verseTable(['码', '条文'], v.map((it)=>[raw(it.k.replace(/^码\s*/, '')), verse(it.v)]), 2, v.map((it)=>it.v)) : null,
		];
	})(), { level: 'full', from: ['条文检索'] }) : null;
	const dir = (luck.find((r)=>r.dir) || {}).dir || '';
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		dayRule(snap),
		{ k: '刻法', v: at('起盘', '刻法') },
		{ k: '大运', v: dir },
		{ k: '大运起法', v: at('条文索引', '大运起法') },
		{ k: '条文库', v: num(at('条文索引', '条文库')) },
		{ k: '查询数', v: num(at('条文索引', '查询数')) },
		{ k: '大运数', v: num(at('条文索引', '大运数')) },
	]), { level: 'full', from: ['起盘', '条文索引'] });

	// 「完整条文」与上面两组相同就不再列;多出来的照列
	const known = new Set(all.map((x)=>x.ask));
	const rest = asks(snap, '完整条文').filter((x)=>!known.has(x.ask));
	const moreAsk = rest.length ? section('wanzheng', 'detail', '其余条文', verseTable(['所问', '宫', '码', '条文'], rest.map((x)=>[x.ask, x.gong, raw(x.code), verse(x.text)]), 4, rest.map((x)=>x.text)), { level: 'full', from: ['完整条文'] }) : null;
	const used = ['起盘', '年时', '条文索引', '家亲', '财官性情', '大运', '完整条文', '条文检索', '考刻'];
	return {
		key: 'beiji', tech: '北极神数', title: '北极神数', termNotes: PLAIN_KIN,
		head: kinHead(snap, { skip: ['刻法', '刻', '自动刻'] }),
		sections: [cike, steps, ask, keSection(snap), dayun, moreAsk, find, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
