// 皇极轨策 · 导出文档。体用互变的断与四位先出,起卦演数一步一行,十应只列录过的。
import { SIWEI_XIANG } from '../../../../components/guice/core/guiceConst';
import { ZHEN_SHENG_ZHEN_KE, ZHEN_SHENG_ZHEN_KE_ZE, DONG_JING_ZE } from '../../../../components/guice/core/guiceDuanfa';
import { QI_GUA_FA, castFaLabel } from '../../../../components/gua/meihua/qigua';
import { GUA_ELEM } from '../../../../components/gua/meihua/bagua';
import { num, raw, list, join, table, kvs, section, trimTable, strong, inText, isBlankCell } from '../cells';
import { plainHead, lunarRow, guaOf, guaOfLines, moved, guaFigure } from './xiaoshuKit';

const YAO = ['', '初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
const el = (g)=>(GUA_ELEM[g] ? { k: 'text', v: GUA_ELEM[g], el: GUA_ELEM[g] } : '');
const blank = (v)=>(!v || /^（未录/.test(v) ? '' : v);
const fa = (key)=>((QI_GUA_FA || []).find((x)=>x.key === key) || {}).label || castFaLabel(key) || key;

export function buildGuiceDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const top = snap.tableMap('占事直断');
	const m = `${top.本卦 || ''}`.match(/^(\S+)[\s　]+([1-6]) 爻动$/);
	if(!m){ return null; }
	const dong = Number(m[2]);
	const ben = guaOf(m[1]);
	const bian = guaOf(top.变卦) || moved(ben, dong);
	const cast = snap.tableMap('卦变');
	const rowsOf = (title)=>(snap.table(title) || { rows: [] }).rows;

	// ── 卦画:互卦取中四爻;乾坤无互的取变卦的互
	const src = cast.互之所出 ? bian : ben;
	const hu = src ? guaOfLines([1, 2, 3, 2, 3, 4].map((i)=>src.lines[i])) : null;
	const cuo = ben ? guaOfLines(ben.lines.map((v)=>1 - v)) : null;
	const zong = ben ? guaOfLines(ben.lines.slice().reverse()) : null;
	const all = [['本卦', ben, dong], ['互卦', hu], ['变卦', bian], ['错卦', cuo], ['综卦', zong]].filter((x)=>x[1]);
	const figure = guaFigure(all.map(([k, g, move])=>({ head: join([k, g.name], ' '), lines: g.lines, move })));
	const names = kvs(all.map(([k, g, move])=>({ k, v: move ? join([g.name, `${YAO[move]}动`], ' · ') : g.name })).concat(
		ben ? [] : [{ k: '本卦', v: m[1] }, { k: '变卦', v: top.变卦 }], [{ k: '互之所出', v: cast.互之所出 }]));

	// ── 体用互变:一卦一行,各自与体相较
	const judged = rowsOf('断法');
	const line = (ying)=>judged.find((r)=>`${r[0]}`.indexOf(`（${ying}）`) > 0) || [];
	const qi = (k)=>{ const r = judged.find((x)=>x[0] === k); return r && r[2] ? (r[3] ? `${r[2]}（${r[3]}）` : r[2]) : ''; };
	const rel = (who, r, ying, q)=>(r[1] ? [who, r[1], el(r[1]), q || '', strong(r[2]), strong(r[3]), ying] : null);
	const ti = [
		cast.体卦 ? ['体卦', cast.体卦, el(cast.体卦), qi('体卦之气'), '', '', ''] : null,
		cast.体互 ? ['体互', cast.体互, el(cast.体互), '', '', '', ''] : null,
		rel('用卦', line('即应'), '即应', qi('用卦之气')), rel('用互', line('中间之应'), '中间之应'), rel('变出之卦', line('终应'), '终应'),
	].filter(Boolean);
	const last = judged.find((r)=>r[0] === '终应') || [];
	const count = judged.find((r)=>r[0] === '主算／客算') || [];
	const gap = judged.find((r)=>r[0] === '数全空缺') || [];
	const lost = `${gap[3] || ''}`.split('、').map((x)=>x.match(/^(.)\((.+)\)$/)).filter(Boolean);
	const main = section('duan', 'chart', '卦与断', [
		figure, inText(names),
		trimTable(table(['看', '卦', '五行', '卦气', '与体', '断', '应'], ti)),
		kvs([
			{ k: '终应', v: last[3] ? `${last[3]}`.split(/\s*——\s*/).pop() : '' },
			{ k: '主客算', v: count[1] ? join([`主 ${count[1].replace(/\s*／\s*/, '、客 ')}`, count[2]], ' · ') : '' },
			{ k: '四位虚实', v: lost.length ? list(lost.map((x)=>`${x[1]}位空缺（${x[2]}）`)) : gap[2] },
			figure ? { k: '互之所出', v: cast.互之所出 } : null,
		]),
	], { from: ['占事直断', '断法', '卦变'] });

	// ── 四位:千百十零各主什么
	const four = section('siwei', 'chart', '四位', trimTable(table(['位', '数', '卦', '五行', '借', '元会运世', '时', '象', '主', '人'], rowsOf('四位').map((r)=>{
		const x = SIWEI_XIANG.find((s)=>s.wei === r[0]) || {};
		return [`${r[0]}位`, num(r[1]), r[2], el(r[2]), isBlankCell(r[4]) ? '' : r[4], x.yhys, x.shi, x.xiang, x.qu, x.ren];
	}), { aligns: ['', 'right'] })), { from: ['四位'] });

	// ── 时方与十应:录过的才有断
	const fang = snap.tableMap('时方');
	const fy = `${fang.方应 || ''}`.match(/^(.+?)（(.)）对体卦 (.)：(.+?) —— (.+)$/);
	const ying = rowsOf('三要十应');
	const own = ying.filter((r)=>r[1] !== '卦自出' && !/未录/.test(r[2]));
	const none = ying.filter((r)=>/未录/.test(r[2])).map((r)=>r[0]);
	const omens = section('shiying', 'relation', '时方与外应', [
		trimTable(table(['应', '所见', '与体', '断'], [].concat(fy ? [['方应', join([fy[1], fy[2]], ' '), fy[4], fy[5]]] : [], own.map((r)=>[r[0], GUA_ELEM[r[2]] ? r[2] : raw(r[2]), '', r[3]])))),
		kvs([
			{ k: '时方神煞', v: `${fang.时方神煞 || ''}`.replace(/（.+$/, '') },
			full && none.length ? { k: '未录之应', v: list(none), hint: '须据所见所闻而录' } : null,
		]),
	], { from: ['时方', '三要十应'] });

	// ── 岁运
	const shi = snap.tableMap('元会运世');
	const era = `${shi.世卦 || ''}`.match(/^(.+?)（(.+)）$/);
	const month = `${shi.月建辟卦 || ''}`.match(/^(.)月 (.+?)（(.+)）$/);
	const year = `${shi.值年卦 || ''}`.match(/^(-?\d+) 年 (.+)$/);
	const times = section('suiyun', 'timeline', '元会运世', kvs([
		{ k: '值年卦', v: year ? join([`卦名·${year[2]}`, raw(year[1])], ' ') : '' },
		{ k: '世卦', v: era ? join([`卦名·${era[1]}`, raw(era[2])], ' ') : '' },
		{ k: '月建辟卦', v: month ? join([`卦名·${month[2]}`, `${month[1]}月`, month[3]], ' ') : '' },
		full && shi.元会运世 ? { k: '元会运世', v: '一元 12 会，360 运，4320 世，129600 年' } : null,
	]), { from: ['元会运世'] });

	// ── 起卦与演数:一步一行
	const yan = snap.tableMap('演数');
	const kind = `${top.演数 || ''}`.split(' ')[0];
	const how = section('qifa', 'chart', '起法', trimTable(table(['步骤', '算式', '得'], rowsOf('起卦').map((r)=>[r[0], r[1], r[2]]).concat([
		yan.身数 ? ['身数', '上卦原策 + 下卦原策', num(yan.身数)] : null,
		yan.所得 ? [kind, yan.算式, strong(num(yan.所得))] : null,
		yan.除万取四位 ? ['四位', '除万不用', yan.除万取四位] : null,
	].filter(Boolean)))), { from: ['起卦', '演数'] });
	const ding = section('dading', 'chart', '大定起数', table(['步骤', '算式', '得'], rowsOf('大定起数').map((r)=>[r[0], r[1], r[2]])), { from: ['大定起数'] });
	// 断的时候照着看的几条;与盘无关,只进完整档
	const rules = section('duanli', 'detail', '断例', [
		table(['项', '说'], [
			['轻重', '用最紧，互次之，变又次之'], ['变卦', '事之终'], ['错卦', '事之反面'], ['综卦', '对方所见'],
			['静', list(DONG_JING_ZE.jing)], ['动', list(DONG_JING_ZE.dong)],
			...Object.keys(DONG_JING_ZE.yingQi).map((k)=>[`占者${k}`, DONG_JING_ZE.yingQi[k]]),
		]),
		table(['真生真克', '说'], ZHEN_SHENG_ZHEN_KE.map((z)=>[z.ju.replace(' vs ', '与'), z.yi]).concat([['断', ZHEN_SHENG_ZHEN_KE_ZE]])),
	], { level: 'full', from: ['断法'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		lunarRow(snap, '起卦'),
		{ k: '流派', v: top.流派 },
		{ k: '起卦法', v: fa(top.起卦法) },
		{ k: '主客算', v: count[3] },
		{ k: '时方', v: fang.所参之路 },
		full ? { k: '方应', v: /^（未录/.test(fang.方应 || '') ? '未录占者所坐立之方' : '' } : null,
		full ? { k: '时方神煞', v: (`${fang.时方神煞 || ''}`.match(/（(.+)）$/) || [])[1] } : null,
	]), { from: ['占事直断', '时方', '起卦'] });

	return {
		key: 'guice', tech: '皇极轨策', title: '皇极轨策', termNotes: true,
		head: plainHead(snap, '起卦', [{ k: '所问', v: raw(blank(top.占事)) }]),
		sections: [main, four, how, ding, omens, times, rules, basis].filter(Boolean),
	};
}
