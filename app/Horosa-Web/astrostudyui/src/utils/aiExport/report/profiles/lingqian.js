// 灵签的报告,一页看完:签诗、解签各家、分类断(所问的那一类在前)与典故;签文照原书字形。
import { table, kvs, para, quote, quoteText, section, join, list, strong, raw, isBlankCell } from '../cells';
import { infoHead, restSections } from './kit';
import { lunarText } from './xiaoshuKit';

// 签文与注解整段照登,不逐词译
const classic = (v)=>quoteText(v, { plain: true });
const WHAT = { 圣意: '圣意断诸事', 东坡解: '东坡解说签意', 碧仙注: '碧仙注说签意', 解曰: '解曰合断', 释义: '释义逐句解诗', 占验: '占验记前人求得此签的应验' };

const [INFO, CAST, TITLE, VERSE, JIE, LEI, STORY] = ['起盘信息', '求签', '签题', '签诗', '解签', '分类断', '典故'];
export function ordinalOf(s){
	const m = `${s || ''}`.match(/^第([〇零一二三四五六七八九十百]+)签/);
	if(!m){ return 0; }
	let n = 0;
	let d = 0;
	m[1].split('').forEach((c)=>{
		if(c === '百'){ n += (d || 1) * 100; d = 0; }else if(c === '十'){ n += (d || 1) * 10; d = 0; }else{ d = '〇一二三四五六七八九'.indexOf(c); if(d < 0){ d = 0; } }
	});
	return n + d;
}
const off = (l)=>/^\(.+\)$/.test(l || '');
const breaks = (s)=>`${s || ''}`.replace(/\s+\/\s+/g, '').trim();
const phrases = (s)=>`${s || ''}`.trim().split(/\s+/).join('，');

export function buildLingqianDoc(snap, { level = 'curated' } = {}){
	const parts = (snap.lines(TITLE)[0] || '').split(' · ');
	const no = ordinalOf(parts[0]);
	const book = snap.kv(CAST, '签谱').match(/^(.+?)\((.+?)[,，]共 (\d+) 签\)$/) || [];
	if(!no || !book[1]){ return null; }
	const info = snap.lines(INFO);
	const ask = info.map((l)=>l.match(/^所问[:：](.+)\(问类[:：](.+?)\)$/) || l.match(/^\((未录问事)[;；]问类[:：](.+?)\)$/)).find(Boolean) || [];
	const pillars = (snap.kv(INFO, '四柱').match(/(..)年 (..)月 (..)日 (..)时/) || []).slice(1);
	const grade = parts.slice(1).find((x)=>!/^[甲乙丙丁戊己庚辛壬癸]{2}$/.test(x));
	const stems = parts.slice(1).find((x)=>/^[甲乙丙丁戊己庚辛壬癸]{2}$/.test(x));
	const went = snap.kv(CAST, '经过');
	const round = (went.match(/^第 (\d+) 轮得/) || [])[1];
	const hand = /^手动查签/.test(snap.kv(CAST, '方式'));
	const head = infoHead({ ...snap, kvs: ()=>snap.kvs(INFO).filter((it)=>it.k === '起卦时间') }, { from: INFO, when: '起卦时间' }).concat([
		{ k: '所问', v: ask[1] && ask[1] !== '未录问事' ? raw(ask[1]) : '' },
		{ k: '问类', v: ask[2] && ask[2] !== '通用' ? ask[2] : '' },
		{ k: '得签', v: join([strong(`第 ${no} 签`), grade ? strong(grade) : ''].filter(Boolean), ' · ') },
		{ k: '签谱', v: join([book[1], `共 ${book[3]} 签`], ' · ') },
		{ k: '求签', v: hand ? '按已求得的签号查得' : join([snap.kv(CAST, '确认'), round ? `第 ${round} 轮得签` : ''].filter(Boolean), ' · ') },
		{ k: '四柱', v: pillars.length ? join(pillars.map((v, i)=>({ k: 'gzu', v, u: '年月日时'.charAt(i) })), ' ') : '' },
		{ k: '农历', v: lunarText(snap.kv(INFO, '农历')) },
	]).filter((it)=>!isBlankCell(it.v));

	const story = snap.kv(TITLE, '典故题');
	const poem = off(snap.lines(VERSE)[0]) ? [] : (snap.lines(VERSE)[0] || '').split(/\s*\/\s*/).filter(Boolean);
	const verse = section('qianshi', 'chart', '签诗', [
		poem.length ? quote(poem, { plain: true }) : para('原书无签诗'),
		kvs([{ k: '典故', v: story ? classic(story.split(/\s*\/\s*/).join('、')) : '' }, { k: '签次', v: stems || '' }]),
	], { from: [VERSE, TITLE] });

	const jie = snap.lines(JIE).map((l)=>l.match(/^(圣意|东坡解|碧仙注|解曰|释义|占验)[:：](.+)$/)).filter(Boolean);
	const explain = section('jieqian', 'pattern', '解签', jie.length ? table(['出处', '原文'], jie.map((m)=>[strong(m[1]), classic(breaks(m[2]))])) : (/原书只有签诗/.test(snap.lines(JIE)[0] || '') ? para('此谱原书只有签诗，没有解签文字。') : null), { from: [JIE] });

	const lei = snap.lines(LEI).map((l)=>l.match(/^(【所问】)?(.{2,3}?)[:：](.+)$/)).filter((m)=>m && !off(m[0]));
	const topics = section('fenlei', 'detail', '分类断', lei.length ? table(['事', '断'], lei.map((m)=>(m[1] ? [strong(m[2]), strong(classic(phrases(m[3])))] : [m[2], classic(phrases(m[3]))]))) : null, { from: [LEI] });

	const tale = snap.lines(STORY).filter((l)=>!off(l)).join('');
	const tales = [];
	tale.split(/【(.+?)】/).slice(1).forEach((x, i, a)=>{ if(i % 2 === 0){ tales.push({ t: x, body: (a[i + 1] || '').replace(/\s+/g, '') }); } });
	const told = section('diangu', 'source', '典故', tales.length ? table(['题', '原文'], (level === 'full' ? tales : tales.slice(0, 1)).map((x, i)=>[i && tales[i - 1].t === x.t ? '又一说' : classic(x.t), classic(x.body)])) : (tale ? quote([tale], { plain: true }) : null), { from: [STORY] });

	const edition = snap.kv(CAST, '底本');
	// 录本的异文:「签诗 道 / 識；碧仙注 自宜 / 允相宜」
	const notes = snap.kv(VERSE, '校记').split('；').filter(Boolean).map((x)=>{ const m = x.match(/^(\S+) (.+)$/); return m ? join([m[1], classic(m[2])], ' ') : classic(x); });
	return {
		key: 'lingqian', tech: '灵签', title: '灵签', termNotes: true, head,
		sections: [verse, explain, topics, told, ...restSections(snap, [INFO, CAST, TITLE, VERSE, JIE, LEI, STORY]),
			section('diben', 'glossary', '签谱与底本', kvs([
				{ k: '原书', v: classic(book[2]) },
				{ k: '底本', v: join(edition.replace(/^HFL · /, '').replace(/\(修订号.*?\)$/, '').split(' · ').filter((x)=>x !== book[2]).map((x)=>(/^(維基|维基|正統道藏|涵芬樓)/.test(x) ? x : classic(x))), ' · ') },
				{ k: '签文', v: '照原书字形录入。' },
				{ k: '校记', v: notes.length ? list(notes, '；') : '' },
				jie.length > 1 ? { k: '解签各家', v: list(jie.map((m)=>WHAT[m[1]]).filter(Boolean), '；') } : null,
			].filter(Boolean)), { from: [CAST] })].filter(Boolean),
	};
}
