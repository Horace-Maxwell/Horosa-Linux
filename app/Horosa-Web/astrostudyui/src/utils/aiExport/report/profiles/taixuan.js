// 太玄筮法 · 导出文档。首名、首辞与始中终三表先出,起法与其余六赞在后;经文照登原字。
import { raw, num, list, table, kvs, section, strong, onPaper, quoteText } from '../cells';
import { plainHead, lunarRow, seedRow, simp } from './xiaoshuKit';

// 经文照登,不逐词译
const classic = (v)=>quoteText(v, { plain: true });

const PLACES = ['方', '州', '部', '家'];
// 一、二、三的画法:一整条、断一处、断两处
const STROKE = { 一: '━━━━━━', 二: '━━━　━━━', 三: '━━　━━　━━' };
const NOTE = { 休: '休', 咎: '咎' };

// 「昆侖旁薄，幽。測曰，「昆侖旁薄」、思諸貞也。」→ 赞辞、测
const splitZan = (v)=>{ const at = `${v || ''}`.indexOf('測曰'); return at < 0 ? [v || '', ''] : [v.slice(0, at), v.slice(at).replace(/^測曰[，,：:]?/, '')]; };

export function buildTaiXuanDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const T = '玄首';
	const name = simp(snap.kv(T, '首'));
	const head = `${snap.kv(T, '方州部家')}`.match(/^(.)方(.)州(.)部(.)家$/);
	if(!name || !head){ return null; }
	const lines = {};
	snap.lines('太玄经全文').concat(snap.lines('表')).forEach((l)=>{ const m = l.replace(/^◆\s*/, '').match(/^(初一|次.|上九)[：:]\s*(.+)$/); if(m){ lines[m[1]] = m[2]; } });
	const used = snap.kvs('表').map((x)=>x.k).filter((k)=>lines[k]);

	// ── 首:四位画出来,首辞、休咎
	const four = PLACES.map((p, i)=>[p, STROKE[head[i + 1]] || '', `${head[i + 1]}${p}`]);
	const order = `${snap.kv(T, '休咎序')}`.match(/^一(.)二(.)三(.)$/) || [];
	const luck = `${snap.kv(T, '休咎')}`;
	const main = section('duan', 'chart', '首与断', [
		onPaper(table(['位', `${name}首`, '数'], four.map((r)=>[r[0], raw(r[1]), r[2]]), { variant: 'matrix' })),
		kvs([
			{ k: '首', v: strong(`${name}首`), hint: list([`${snap.kv(T, '玄首')}`.split('，')[0] ? `第 ${`${snap.kv(T, '玄首')}`.split('，')[0]} 首` : '', simp(snap.kv(T, '阴阳')) ? `${simp(snap.kv(T, '阴阳'))}首` : '']) },
			{ k: '方州部家', v: `${snap.kv(T, '方州部家')}` },
			{ k: '首辞', v: classic(snap.kv(T, '首辞')) },
			{ k: '休咎', v: strong(luck) },
		]),
		table(['表', '赞', '从违', '休咎', '辞', '测'], used.map((k, i)=>{
			const z = splitZan(lines[k]);
			const o = order[i + 1] || '';
			return [strong(['始', '中', '终'][i] || ''), k, o, o === '从' ? NOTE.休 : (o === '违' ? NOTE.咎 : ''), classic(z[0]), classic(z[1])];
		})),
	], { from: ['玄首', '方州部家', '表'] });

	// ── 起法
	const days = `${snap.kv('起盘', '距冬至日')}`.replace(/日$/, '');
	const how = section('qifa', 'chart', '起法', kvs([
		{ k: '筮数', v: list(`${snap.kv('方州部家', '筮数') || snap.kv(T, '筮得')}`.split(/、|/).map((x)=>num(x))) },
		{ k: '起筮时段', v: snap.kv('起盘', '起筮时段') },
		{ k: '筮法', v: snap.kv(T, '起筮法') },
		{ k: '取表', v: used.length ? list(used) : '' },
		{ k: '冬至起算', v: raw(snap.kv('起盘', '冬至起算')) },
		{ k: '距冬至', v: days ? num(days, '日') : '' },
		{ k: '星宿', v: simp(snap.kv(T, '星宿')) },
		...(full ? [['占位', '占数'], ['赞基'], ['表基'], ['玄赞']].map(([k, t])=>({ k: t || k, v: num(snap.kv(T, k)) })) : []),
	]), { from: ['起盘', '玄首', '方州部家'] });

	const rest = ['初一', '次二', '次三', '次四', '次五', '次六', '次七', '次八', '上九'].filter((k)=>lines[k] && used.indexOf(k) < 0);
	const others = section('jingwen', 'source', '本首其余各赞', table(['赞', '辞', '测'], rest.map((k)=>[k].concat(splitZan(lines[k]).map(classic))), { widths: [14, 43, 43] }), { level: 'full', from: ['太玄经全文'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		lunarRow(snap, '起盘'),
		full ? seedRow(snap, '起盘') : null,
		{ k: '四柱口径', v: snap.kv('起盘', '四柱口径') },
	]), { from: ['起盘'] });
	return {
		key: 'taixuan', tech: '太玄筮法', title: '太玄筮法', termNotes: true, ownChart: true,
		head: plainHead(snap, '起盘'),
		sections: [main, how, others, basis].filter(Boolean),
	};
}
