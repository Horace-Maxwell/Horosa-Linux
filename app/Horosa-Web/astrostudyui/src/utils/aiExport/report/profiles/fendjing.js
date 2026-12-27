// 鬼谷分定经 · 导出文档:四柱取年干时干为两头钳,钳出一格;格文、判断与六段断语。
import { PLAIN_KIN } from '../craftTerms';
import { kvs, table, section, subhead } from '../cells';
import { restSections } from './kit';
import { P, hasVerse, verse, verseRows, pillarsFrom, pillarTable, kinHead, dayRule, num, gz, join } from './shusuanKit';

const SIX = ['基业', '兄弟', '行藏', '婚姻', '子息', '收成'];

export function buildFendjingDoc(snap, { level = 'curated' } = {}){
	const pillars = pillarsFrom(snap);
	const at = (t, k)=>snap.kv(t, k);
	const name = at('命格', '格名');
	if(!name && !hasVerse(at('判断', '判断'))){ return null; }
	const fullDoc = level === 'full';
	const pincer = `${at('两头钳', '年干')}${at('两头钳', '时干')}` || at('两头钳', '两头钳');
	const steps = section('qishu', 'chart', '两头钳', [
		pillars.length === 4 ? pillarTable(pillars) : null,
		kvs([
			{ k: '两头钳', v: pincer.length === 2 ? join([gz(pincer[0]), gz(pincer[1])], ' ') : pincer },
			{ k: '取法', v: at('起盘', '两头钳来源').replace(/自动换算$/, '') || '年干与时干' },
			{ k: '全书格数', v: fullDoc ? num(at('两头钳', '组合库')) : '' },
		]),
	], { from: ['四柱', '两头钳'] });
	const ge = section('mingge', 'chart', '命格', [
		subhead(P(name)),
		...verseRows('格文', at('命格', '格文')),
	], { from: ['命格'] });
	const pan = section('panduan', 'chart', '判断', verseRows('断语', at('判断', '判断')), { from: ['判断'] });
	const rows = SIX.map((k)=>[k, verse(at('六段断语', k))]).filter((r)=>r[1]);
	const more = snap.kvs('六段断语').filter((it)=>SIX.indexOf(it.k) < 0).map((it)=>[it.k, verse(it.v)]);
	const all = rows.concat(more);
	const six = all.length ? section('liuduan', 'pattern', '六段断语', { ...table(['事', '断语'], all, { widths: [12, 88], span: '12', one: true }) }, { from: ['六段断语'] }) : null;
	const other = snap.kvs('判断').filter((it)=>it.k !== '判断');
	const basis = section('koujing', 'glossary', '计算口径', kvs([dayRule(snap)]), { level: 'full', from: ['起盘'] });
	const extra = other.length ? section('panduan2', 'pattern', '判断', table(['事', '断语'], other.map((it)=>[it.k, verse(it.v)])), { from: ['判断'] }) : null;
	const used = ['起盘', '四柱', '两头钳', '命格', '判断', '六段断语', '考刻'];
	return {
		key: 'fendjing', tech: '鬼谷分定经', title: '鬼谷分定经', termNotes: PLAIN_KIN,
		head: kinHead(snap, { skip: ['两头钳来源'] }),
		sections: [steps, ge, pan, extra, six, fullDoc ? basis : null].concat(restSections(snap, used)).filter(Boolean),
	};
}
