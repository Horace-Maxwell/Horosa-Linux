// 「参考」三页(八卦类象、十二串宫、八字规则)→ 导出文档。c = 报告的单元格与块(utils/pageOwnExport)。
import { GAN10, GAN_TONG_ZHI, starIndex, ZHI12 } from './calc/gong12';
import { elementOf, PILLAR_KEYS, PILLAR_NAMES } from './calc/pillars';
import { splitEvent } from './calc/punct';
import { cnPunct } from '../../utils/cnPunct';

const PAGES = { pages: 'commtools cntradition' };   // 译文先查这两页的
const gz = (c, v)=>c.gz(v, elementOf(v));

export function gong12Doc(c, { base, data, pillars }){
	const at = (x)=>starIndex(base, x);
	const say = (s)=>{ const { say: t, note } = splitEvent(s.event); return c.join([t, note ? `解：${note}` : '', s.mind ? `性情：${s.mind}` : ''], ' '); };
	const marks = (x)=>(pillars ? PILLAR_KEYS.filter((k)=>`${pillars[k]}`.indexOf(x) >= 0).map((k)=>PILLAR_NAMES[k]) : []);
	const types = data.starTypeSu || {};
	return {
		title: '十二串宫',
		pages: 'commtools cntradition',
		head: [{ k: '太岁在', v: gz(c, base), top: true }, { k: '四柱', v: pillars ? c.list(PILLAR_KEYS.map((k)=>gz(c, pillars[k])), ' ') : '', top: true }, { k: '天干通支', v: GAN_TONG_ZHI[base] ? gz(c, GAN_TONG_ZHI[base]) : '' }],
		sections: [
			c.section('ring', 'chart', '十二星落宫', [c.trimTable(c.table(['落在', '苏国圣', '断语', '金镖门', '断语', '命盘'], data.starSu.map((s, i)=>{
				const on = ZHI12.concat(GAN10).filter((x)=>at(x) === i);
				return [c.list(on.map((x)=>gz(c, x)), ' '), s.name, say(s), data.stars[i].name, say(data.stars[i]), c.list([].concat(...on.map((x)=>marks(x).map((m)=>c.join([gz(c, x), m], ' ')))))];
			}), { widths: [9, 8, 34, 8, 33, 8] }))], PAGES),
			c.section('types', 'detail', '看什么事，找哪颗星', [c.kvs(Object.keys(types).map((k)=>({ k, v: cnPunct(types[k]) })))], PAGES),
		],
	};
}

export function pithyDoc(c, { sections, columns, mine }){
	const groups = Array.from(new Set(sections.map((s)=>s.group)));
	const lines = (s)=>[].concat(...s.items.map((x)=>(s.kind === 'flip' ? x.cells : [x.head ? `${x.head}：${x.text}` : x.text])));
	return {
		title: '八字规则',
		pages: 'commtools cntradition',
		head: columns.map(([k, v])=>({ k, v: c.gz(v), top: true })),
		sections: [
			c.section('mine', 'chart', '用得上的口诀', [c.kvs(mine.map((x)=>({ k: gz(c, x.head), v: x.text })))], PAGES),
			...groups.map((g)=>c.section(`g_${g}`, 'detail', g, [].concat(...sections.filter((s)=>s.group === g).map((s)=>[
				c.subhead(s.sub ? `${s.title}（${s.sub}）` : s.title),
				c.quote(lines(s)),
			])), PAGES)),
		],
	};
}

const LINES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
// variants:[{ label, name, other }](other = 上下对调的那一卦);cols:上下两卦(同一卦只一份);modern:[{ kind, cells }];mei / books:《梅花易数》原文与别书所载
export function guaXiangDoc(c, { rec, code, tag, name, variants, cols, modern, taken, mei, books, wheel }){
	const pages = { pages: 'guasym cntradition commtools' };
	const heads = cols.map((t, i)=>c.join([t.name, cols.length === 1 ? '' : (i ? '下卦' : '上卦')], ' '));
	return {
		title: '八卦类象',
		figure: wheel ? ()=>c.figureOf(wheel) : null,
		pages: 'guasym cntradition commtools',
		head: (variants.some((v)=>v.label === tag) ? [] : [{ k: tag, v: name }]).concat(variants.map((v)=>({ k: v.label, v: v.other && v.other !== v.name ? c.join([v.name, c.mute(v.other)], ' / ') : v.name, top: v.label === tag }))),
		sections: [
			c.section('text', 'chart', '卦辞与爻辞', [
				c.kvs([{ k: '卦辞', v: c.quoteText(rec['卦辞']) }, { k: '彖', v: c.quoteText(rec['彖']) }, { k: '象', v: c.quoteText(rec['象']) }, { k: '文言', v: c.quoteText(rec['文言']) }]),
				c.trimTable(c.table(['爻', '画', '爻辞', '小象'], (rec['爻辞'] || []).map((y, i)=>[LINES[i] || '', i < 6 ? c.yao(`${code}`.charAt(i) === '1') : '', c.quoteText(y), c.quoteText((rec['爻象'] || [])[i])]).reverse())),
			], pages),
			c.section('sym', 'relation', '这一卦的类象', [c.bullets(rec.symbolize || [])], pages),
			c.section('tri', 'relation', '上下两卦的类象', [c.trimTable(c.table(['分类'].concat(heads), modern.map((r)=>[r.kind].concat(r.cells.map((l)=>c.list(l, '；'))))))], pages),
			c.section('taken', 'detail', '两卦取的象', [].concat(...taken.map((t)=>[c.subhead(t.name), c.para(c.list(t.list, '；'))])), pages),
			c.section('mei', 'source', '《梅花易数》原文', [c.trimTable(c.table(['分类'].concat(heads), (mei || []).map((r)=>[r.kind].concat(r.cells.map((t)=>c.quoteText(t))))))], pages),
			c.section('books', 'source', '别书所载', [c.trimTable(c.table(['分类'].concat(heads), (books || []).map((r)=>[r.kind].concat(r.cells.map((l)=>c.join(l.map((x)=>c.join([c.quoteText(x.book), c.quoteText(x.text)], ' ')), '；'))))))], pages),
		],
	};
}
