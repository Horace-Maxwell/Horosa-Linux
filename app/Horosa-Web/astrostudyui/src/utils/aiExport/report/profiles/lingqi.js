// 灵棋经的报告,一页看完:三位棋势与卦象、繇辞与断诗、四家注与课断。
import { table, kvs, quoteText, section, list, join, strong, raw, isBlankCell } from '../cells';
import { infoHead, restSections } from './kit';
import { lunarText } from './xiaoshuKit';

// 经文与注整段照登,不逐词译
const classic = (v)=>quoteText(v, { plain: true });

const [INFO, SHI, XIANG, YAO, ZHU, KE, DUAN] = ['起盘信息', '棋势', '卦象', '繇辞', '诸家注', '课断', '断诗'];
const CN = '〇一二三四五六七八九';
const ordinal = (s)=>{ const m = `${s || ''}`.match(/^第([一二三四五六七八九十百零〇]+)$/); if(!m){ return 0; } let n = 0; let d = 0; m[1].split('').forEach((c)=>{ if(c === '百'){ n += (d || 1) * 100; d = 0; }else if(c === '十'){ n += (d || 1) * 10; d = 0; }else{ d = Math.max(0, CN.indexOf(c)); } }); return n + d; };

export function buildLingqiDoc(snap){
	const g = (snap.lines(XIANG)[0] || '').match(/^(?:(第.+?) · )?(.+?卦)\((.+?)\)· (.+)$/);
	const yao = (snap.lines(YAO)[0] || '').replace(/^象曰[:：]/, '');
	if(!g || !yao){ return null; }
	const layers = snap.lines(SHI).map((l)=>l.match(/^([上中下])位[:：](\d) 枚\((.+?)\)—— (.)·(.)$/)).filter(Boolean);
	const find = (re)=>{ const l = snap.lines(SHI).find((x)=>re.test(x)); return l ? l.match(re) : null; };
	const rels = snap.lines(SHI).map((l)=>l.match(/^层际[:：](.)(.)为(耦|敌)\((.+?)\)$/)).filter(Boolean);
	const yy = find(/^阴阳[:：]阳数 (\d) 层、阴数 (\d) 层(?:\((.+?)\))?$/);
	const attr = find(/^格局[:：](.+)$/);
	const small = (snap.lines(XIANG)[1] || '').match(/^\(原书小注[:：](.+)\)$/);
	const info = snap.lines(INFO);
	const ask = info.map((l)=>l.match(/^所问[:：](.+)\(问类[:：](.+?)\)$/) || l.match(/^\((未录问事)[;；]问类[:：](.+?)\)$/)).find(Boolean) || [];
	const pillars = (snap.kv(INFO, '四柱').match(/(..)年 (..)月 (..)日 (..)时/) || []).slice(1);
	const no = ordinal(g[1]);
	const head = infoHead({ ...snap, kvs: ()=>snap.kvs(INFO).filter((it)=>it.k === '起卦时间') }, { from: INFO, when: '起卦时间' }).concat([
		{ k: '所问', v: ask[1] && ask[1] !== '未录问事' ? raw(ask[1]) : '' },
		{ k: '问类', v: ask[2] && ask[2] !== '通用' ? ask[2] : '' },
		{ k: '所得之卦', v: join([strong(g[2]), no ? `第 ${no} 卦` : '不入一百二十四卦之数', g[4]], ' · ') },
		{ k: '棋数', v: g[3].replace(/[,，]不入.*$/, '') },
		{ k: '四柱', v: pillars.length ? join(pillars.map((v, i)=>({ k: 'gzu', v, u: '年月日时'.charAt(i) })), ' ') : '' },
		{ k: '农历', v: lunarText(snap.kv(INFO, '农历')) },
		{ k: '占时', v: info.some((l)=>/日干为戊/.test(l)) ? '戊日。经文卷首：六戊日不宜占卜' : '' },
	]).filter((it)=>!isBlankCell(it.v));

	const board = section('qishi', 'chart', '棋势', [
		layers.length ? table(['位', '正面', '阴阳', '所主'], layers.map((m)=>[`${m[1]}位`, `${m[2]} 枚`, m[3], list([m[4], m[5]])])) : null,
		kvs([
			{ k: '层际', v: rels.length ? list(rels.map((m)=>`${m[1]}${m[2]}为${m[3]}，${m[4]}`), '；') : '各层不成耦，也不成敌' },
			{ k: '阴阳', v: yy ? `阳 ${yy[1]} 层，阴 ${yy[2]} 层` : '', hint: yy ? yy[3] : '' },
			{ k: '格局', v: attr ? attr[1] : '' },
		]),
	], { from: [SHI, XIANG] });
	const verses = snap.lines(DUAN).map((l)=>l.match(/^(诗曰|又曰)[:：](.+)$/)).filter(Boolean);
	const oracle = section('yaoci', 'pattern', '繇辞与断诗', [
		kvs([
			{ k: '繇辞', v: classic(yao) },
			...verses.map((m)=>({ k: m[1] === '又曰' ? '又一首' : '断诗', v: classic(m[2].split(/\s*\/\s*/).join('，')) })),
			small ? { k: '原书小注', v: classic(small[1]) } : null,
		].filter(Boolean)),
	], { from: [YAO, DUAN] });
	const ke = (snap.lines(KE)[0] || '').match(/^此课[:：](.+)$/);
	const notes = snap.lines(ZHU).map((l)=>l.match(/^.曰\((.+?)\)[:：](.+)$/)).filter(Boolean);
	const words = section('zhu', 'source', '课断与诸家注', table(['出处', '原文'], [ke ? [strong('课断'), classic(ke[1])] : null].concat(notes.map((m)=>[m[1], /^本卦原书无/.test(m[2]) ? '此卦无注' : classic(m[2])])).filter(Boolean)), { from: [ZHU, KE] });
	return {
		key: 'lingqi', tech: '灵棋经', title: '灵棋经', termNotes: true, head,
		sections: [board, oracle, words, ...restSections(snap, [INFO, SHI, XIANG, YAO, ZHU, KE, DUAN]),
			section('ciyi', 'glossary', '词义', kvs([
				{ k: '三位', v: '上为君为天，中为臣为人，下为民为地。' },
				{ k: '枚数', v: '一为少阳，二为少阴，三为太阳，四为老阴，全覆不计。' },
				{ k: '耦与敌', v: '少阳配少阴为耦，得耦而悦；太阳配老阴为敌，得敌而争。' },
			]), { from: [SHI] })].filter(Boolean),
	};
}
