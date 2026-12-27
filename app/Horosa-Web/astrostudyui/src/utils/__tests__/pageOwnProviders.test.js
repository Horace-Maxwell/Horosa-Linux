// 典籍一卷、参考三页:取数函数给出的文档结构完整,原文照登、段号对得上、没有内容时不出文档
import { cells as c, pageDoc, pageText } from '../aiExport/report/pageKit';
import { localizeDoc } from '../aiExport/report/localizeDoc';
import { chapterExport } from '../../components/dianji/reader/chapterExport';
import { gong12Doc, guaXiangDoc, pithyDoc } from '../../components/commtools/sheetExport';
import { pithySections } from '../../components/commtools/calc/pithy';

const text = (key, got)=>pageText(pageDoc(key, got));

describe('典籍', ()=>{
	const blocks = [{ k: 'h', t: '卷一' }, { k: 'by', t: '某 撰' }, { k: 'h', t: '论月令' }, { k: 'p', t: '八字用神，专求月令。' }, { k: 'p', t: '取用之法不一。' }];
	const base = { book: { title: '子平真诠', author: '沈孝瞻', dynasty: '清', edition: '通行本', source: { name: '公版', license: '公有领域' } }, mine: false, chapterTitle: '卷一', idx: 0, blocks, nums: [0, 0, 0, 1, 2], notes: [], paraNoOf: (n)=>n.p };
	test('出处、篇名、带段号的正文、本卷批注都在;别卷的批注不混进来', ()=>{
		const t = text('page_dianji', chapterExport(c, { ...base, notes: [{ chapter: 0, p: 1, note: '月令为先', tags: ['用神'], anchor: { exact: '专求月令', para: 1 } }, { chapter: 3, p: 9, note: '别卷', anchor: { exact: 'x' } }] }));
		expect(t).toContain('◆ 论月令');
		expect(t).toMatch(/1　八字用神，专求月令。/);
		expect(t).toMatch(/2　取用之法不一。/);
		expect(t).toContain('专求月令 | 月令为先 | 用神');
		expect(t).not.toContain('别卷');
		expect(t.split('[原文]')[0]).toMatch(/沈孝瞻[\s\S]*通行本|通行本[\s\S]*沈孝瞻/);
	});
	test('没有正文不出文档;切了字形就照眼前的字形', ()=>{
		expect(chapterExport(c, { ...base, blocks: [] })).toBe(null);
		const doc = pageDoc('page_dianji', chapterExport(c, { ...base, view: (s)=>s.replace(/专/g, '專') }));
		expect(pageText(doc)).toContain('專求月令');
		expect(localizeDoc(doc, { lang: 'en', tr: (s)=>s, classic: (s)=>s }).title).toBe('《子平真诠》卷一');
	});
});

describe('参考三页', ()=>{
	test('八卦类象:卦辞、六爻自上而下、两卦类象对着列', ()=>{
		const t = text('page_cntradition', guaXiangDoc(c, {
			rec: { 卦辞: '元亨利贞。', 彖: '大哉乾元。', 爻辞: ['初九：潜龙勿用。', '九二：见龙在田。', '三', '四', '五', '上九：亢龙有悔。'], 爻象: ['阳在下也。'], symbolize: ['为天'] },
			code: '111000', tag: '本卦', name: '否', cols: [{ name: '坤' }, { name: '乾' }], variants: [{ label: '本卦', name: '否', other: '泰' }, { label: '互卦', name: '渐', other: '渐' }],
			modern: [{ kind: '人物', cells: [['母'], ['父', '君']] }, { kind: '空', cells: [[], []] }], taken: [{ name: '坤', list: ['为地'] }], mei: [{ kind: '天时', cells: ['云', '天'] }], books: [{ kind: '兽', cells: [[], [{ book: '〔说卦〕', text: '马' }]] }],
		}));
		expect(t.indexOf('亢龙有悔')).toBeLessThan(t.indexOf('潜龙勿用'));
		expect(t).toContain('| 人物 | 母 | 父；君 |');
		expect(t).toContain('〔说卦〕 马');
		expect(t).toMatch(/本卦：否 \/ 泰/);
		expect(t).toMatch(/互卦：渐(\n|$)/);
	});
	test('十二串宫:十二星十二行,命盘四柱标在落宫那一行', ()=>{
		const star = (n)=>({ name: n, event: `${n}说（解：${n}注）`, mind: '' });
		const doc = pageDoc('page_cntradition', gong12Doc(c, { base: '子', data: { starSu: Array.from({ length: 12 }, (_, i)=>star(`甲${i}`)), stars: Array.from({ length: 12 }, (_, i)=>star(`乙${i}`)), starTypeSu: { 求财: '看甲1' } }, pillars: { year: '甲子', month: '乙丑', day: '丙寅', time: '丁卯' } }));
		const ring = doc.sections[0].blocks[0];
		expect(ring.rows).toHaveLength(12);
		expect(pageText(doc)).toContain('解：甲3注');
		expect(pageText(doc)).toContain('- 求财：看甲1');
	});
	test('八字规则:用得上的单列一节,其余按类分节', ()=>{
		const sections = pithySections({ 三字诀: { 甲: '三甲天上贵' }, 婚姻: ['一句。', '两句。'] });
		const t = text('page_cntradition', pithyDoc(c, { sections, columns: [['年', '甲子']], mine: [{ head: '甲', text: '三甲天上贵' }] }));
		expect(t).toContain('[用得上的口诀]');
		expect(t).toContain('◆ 婚姻');
		expect(t).toContain('一句。');
	});
});
