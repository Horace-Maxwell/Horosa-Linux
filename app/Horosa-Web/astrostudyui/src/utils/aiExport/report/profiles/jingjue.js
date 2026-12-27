// 荆诀 · 导出文档。所得一卦的吉凶、要语、卦辞先出,三分的算数在旁;十六卦总表进完整档。
import { raw, num, table, kvs, section, strong, quoteText } from '../cells';
import { plainHead, lunarRow, seedRow, simp } from './xiaoshuKit';

const PARTS = ['上分', '中分', '下分'];
// 余数画作几横,三分自上而下
const BAR = '━━';

export function buildJingJueDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const T = '卦辞';
	const name = `${snap.kv(T, '干卦')}`.trim();
	const text = snap.kv(T, '卦义');
	if(!/^[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]$/.test(name) || !text){ return null; }
	const parts = PARTS.map((p)=>{ const m = `${snap.kv('三分', p)}`.match(/(\d+)算，余([一二三四])/); return m ? { p, n: Number(m[1]), r: '一二三四'.indexOf(m[2]) + 1 } : null; }).filter(Boolean);
	const ghost = simp(snap.kv(T, '祟提示'));
	const main = section('duan', 'chart', '卦与断', [
		kvs([
			{ k: '得卦', v: strong(`${name}卦`), hint: raw(snap.kv('起课', '卦键')) },
			{ k: '吉凶', v: strong(simp(snap.kv(T, '吉凶'))) },
			{ k: '要语', v: strong(simp(snap.kv(T, '关键词'))) },
			{ k: '卦辞', v: quoteText(text, { plain: true }) },
			{ k: '祟', v: ghost === '—' ? '' : quoteText(`${snap.kv(T, '祟提示')}`.replace(/^[吉凶][，,]/, '').replace(/^祟(?=.)/, '')) },
		]),
	], { from: ['卦辞', '起课'] });
	const sum = parts.reduce((a, x)=>a + x.n, 0);
	const how = section('qifa', 'chart', '起法', [
		table(['分', '算数', '除四余', '画'], parts.map((x)=>[x.p, num(x.n), num(x.r), bars(x.r)]), { aligns: ['', 'right', 'right'], widths: [24, 16, 24, 36] }),
		kvs([
			{ k: '法', v: simp(snap.kv('起课', '起课方式')) },
			sum === 30 ? { k: '合计', v: num(sum, '算') } : null,
		]),
	], { from: ['三分', '起课'] });
	const rows = snap.kvs('十六卦').map((x)=>({ k: x.k, c: `${x.v}`.split('｜') })).filter((x)=>x.c.length === 3);
	const all = section('shiliugua', 'detail', '十六卦', table(['卦', '数', '吉凶', '要语'], rows.map((x)=>[`${x.k}卦`, raw(x.c[0]), simp(x.c[1]), simp(x.c[2])].map((c)=>(x.k === name ? strong(c) : c))), { widths: [14, 14, 18, 54], span: '7,8,12' }), { level: 'full', from: ['十六卦'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		lunarRow(snap, '起课'),
		...(full ? [{ k: '第一次分界', v: num(snap.kv('起课', '第一次分界')) }, { k: '下分截数', v: num(snap.kv('起课', '下分截数')) }, seedRow(snap, '起课')] : []),
	]), { from: ['起课'] });
	return {
		key: 'jingjue', tech: '荆诀', title: '荆诀', termNotes: true, ownChart: true,
		head: plainHead(snap, '起课'),
		sections: [main, how, all, basis].filter(Boolean),
	};
}
// 余几画几条
function bars(n){ return raw(Array.from({ length: n }, ()=>BAR).join(' ')); }
