// 飞宫小奇门 · 导出文档。主客两宫的门与断、应期先出;十二支一张总表(宫、天干、八门、原神、天星、流年);门神星的断语进完整档。
import { MEN_DUAN, SHEN_DUAN, XING_DUAN, BA_MEN_JI_XIONG, YUAN_SHEN_JI_XIONG, GONG_GUA } from '../../../../components/feigong/core/feigongConst';
import { gz, num, raw, list, join, table, kvs, section, trimTable, strong } from '../cells';
import { artHead, pillarsOf, pillarsCell, askedOf } from './xiaoshuKit';

const HAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const palace = (n)=>(GONG_GUA[n] ? `${GONG_GUA[n]}${HAN[n]}宫` : (n === '中' ? '中宫' : ''));
// 收、开两星的别名有两说,快照只写了日支那一颗用的哪一说;其余只取两说都有的话
const STAR_COMMON = { 收: '有人助。', 开: '宜叙婚姻，行宴乐。' };

function readPalaces(lines){
	const out = [];
	lines.forEach((l)=>{
		const m = l.match(/^(\d).宫 门(\S+) 干(\S+) \| (.+)$/);
		if(!m){ return; }
		m[4].split(' ').map((x)=>x.split('·')).filter((x)=>x.length === 3).forEach(([zhi, shen, xing])=>{
			out.push({ gong: m[1], men: m[2] === '—' ? '' : m[2], gan: m[3] === '—' ? '' : m[3], zhi, shen, xing });
		});
	});
	return out;
}
const pick = (lines, re)=>{ for(let i = 0; i < lines.length; i += 1){ const m = lines[i].match(re); if(m){ return m; } } return null; };

export function buildFeiGongDoc(snap, { level = 'curated' } = {}){
	const rows = readPalaces(snap.lines('宫位'));
	if(rows.length !== 12){ return null; }
	const luck = snap.lines('运气');
	const time = snap.lines('应期');
	const zk = pick(snap.lines('宫位'), /^主\(日干(.)\)落 (\S+) 宫；客\(日支(.)\)落 (\S+) 宫$/) || [];
	const [, dayGan, zhu, dayZhi, ke] = zk;
	const gate = (n)=>(rows.find((r)=>r.gong === n) || {}).men || '';
	const said = (who)=>pick(luck, new RegExp(`^${who}宫\\S+ 得(.)门\\((.*?(?:\\([^)]*\\))?)\\)：(.+)$`)) || [];
	const set = pick(snap.lines('起局'), /^起支：(.)；建星起于(.)；青龙\(甲\)落 (\d) 宫$/) || [];
	const mid = pick(snap.lines('干支'), /^中宫双干：(..)/) || [];

	// ── 断:主客两宫、日支神星、中宫应期并在一张表里
	const god = pick(time, /^日支. 原神(..)\((.+?)\)：(.+)$/) || [];
	const star = pick(time, /^日支. 临 (.)(?:\((.+)\))?：(.+)$/) || [];
	const due = pick(time, /^中宫(..) → (\S+?)(?:\((.+?)\))?；([^；]+)(?:；(.+))?$/) || [];
	const dueSay = pick([due[5] || ''], /^日支(.)，冲位(.)\((.+?)\)、合位(.)\((.+?)\)$/) || [];
	const topic = pick(time, /^事项[:：](.+)$/) || [];
	const side = (who, from, v, n)=>[who, join([from, gz(v)], ' '), palace(n), said(who)[1] ? `${said(who)[1]}门` : (gate(n) ? `${gate(n)}门` : ''), said(who)[2] || '', said(who)[3] || (n === '中' ? '日干入中宫，无门' : '')];
	const main = section('duan', 'chart', '主客与断', [
		zk.length ? trimTable(table(['项', '取', '落宫', '所得', '吉凶', '断'], [
			side('主', '日干', dayGan, zhu), side('客', '日支', dayZhi, ke),
			god[1] ? ['原神', join(['日支', gz(dayZhi)], ' '), palace(ke), god[1], god[2], god[3]] : null,
			star[1] ? ['天星', join(['日支', gz(dayZhi)], ' '), palace(ke), star[2] ? `${star[1]}（${star[2].replace(/\((.+)\)/, '、$1')}）` : star[1], (`${star[3]}`.match(/(?:，|南斗)(吉|凶|大凶)[，。星]/) || [])[1] || '', star[3]] : null,
		].filter(Boolean), { span: '6,7,8,12', widths: [8, 13, 14, 17, 12, 36] })) : null,
		kvs([{ k: '事项', v: topic[1] }]),
	], { from: ['宫位', '运气', '应期'] });
	// ── 命宫与运气
	const age = pick(snap.lines('命宫'), /^年龄 (\d+)\((.)\)：调整数 (\d+)，命宫 (\S+?)\((.)\)(?:，值五宫看(.+))?$/) || [];
	const noPalace = pick(snap.lines('命宫'), /^年龄 (\d+)：(.+)$/) || [];
	const notes = snap.lines('命宫').filter((l)=>/^注[:：]/.test(l)).map((l)=>l.replace(/^注[:：]/, ''));
	const month = pick(luck, /^流月\((..?)月建(.)\)：\S+?(?:；月对命宫：(..)(?:\((.+)\))?)?$/) || [];
	const at = (z)=>rows.find((r)=>r.zhi === z) || {};
	const monthly = { k: '流月', v: month[1] ? join([join([`${month[1]}月`, gz(month[2])], ' '), palace(at(month[2]).gong), at(month[2]).men ? `${at(month[2]).men}门` : '', at(month[2]).shen, at(month[2]).xing ? `${at(month[2]).xing}星` : ''], ' · ') : '' };
	// 没填年龄就没有命宫,流月跟应期放在一起
	const alone = !age[1] && !noPalace[1] && !notes.length;
	const life = section('yunqi', 'relation', '命宫与流月', kvs([
		{ k: '年龄', v: age[1] ? join([num(age[1]), age[2]], ' ') : (noPalace[1] ? num(noPalace[1]) : '') },
		{ k: '调整数', v: age[3] ? num(age[3]) : '' },
		{ k: '命宫', v: age[4] ? join([palace(age[4]), gate(age[4]) ? `${gate(age[4])}门` : ''], ' ') : (noPalace[2] || '') },
		{ k: '值五宫看', v: age[6] ? raw(age[6].split('转').join(' → ')) : '' },
		...notes.map((v)=>({ k: '注', v })),
		alone ? null : monthly,
		{ k: '月对命宫', v: month[3] ? join([month[3], month[4]], ' · ') : '' },
	].filter(Boolean)), { from: ['命宫', '运气'] });
	const when = section('yingqi', 'relation', '应期', kvs([
		{ k: '中宫双干', v: due[1] ? join([gz(due[1]), due[4].replace(/^中宫(?:二干余合化对|戊癸|丁壬)，?/, '')], ' · ') : '' },
		{ k: '合位', v: dueSay[4] ? join([gz(dueSay[4]), dueSay[5]], ' · ') : '' },
		{ k: '冲位', v: dueSay[2] ? join([gz(dueSay[2]), dueSay[3]], ' · ') : '' },
		alone ? monthly : null,
	].filter(Boolean)), { from: ['应期', '运气'] });

	// ── 十二支总表。流年自日支起,一支一岁,十二岁一轮
	const years = {};
	const yl = pick(luck, /^流年\(日支.起·(..)\)：(.+)$/) || [];
	`${yl[2] || ''}`.replace(/(\d+)岁(.)\(/g, (a, n, z)=>{ years[z] = n; return a; });
	const marks = (r)=>[r.zhi === dayZhi && '日支', r.gong === zhu && '日干宫', r.gong === age[4] && '命宫', r.zhi === set[1] && '起支', r.zhi === set[2] && '建星起处', r.zhi === month[2] && '流月'].filter(Boolean);
	const all = trimTable(table(['支', '宫', '天干', '八门', '原神', '天星', yl[1] === '女逆' ? '流年（女逆）' : '流年（男顺）', '标记'], rows.map((r)=>[
		gz(r.zhi), palace(r.gong), r.gan ? gz(r.gan) : '', r.men ? `${r.men}门` : '', r.shen, `${r.xing}星`, years[r.zhi] ? { k: 'age', v: years[r.zhi] } : '', list(marks(r)),
	].map((c, i)=>(i === 0 && marks(r).indexOf('日支') >= 0 ? strong(c) : c)))));
	const plate = section('zhigong', 'chart', '十二支', [all, kvs([{ k: '中宫双干', v: mid[1] && !due[1] ? gz(mid[1]) : '' }])], { from: ['宫位', '干支', '运气'] });

	// ── 起法
	const how = section('qifa', 'chart', '起法', kvs([
		{ k: '起支', v: set[1] ? gz(set[1]) : '' },
		{ k: '青龙', v: set[3] ? join([palace(set[3]), '甲同宫，九干依次飞布'], ' · ') : '' },
		{ k: '建星所起', v: set[2] ? join([gz(set[2]), '建除十二神随支顺布'], ' · ') : '' },
		{ k: '休门', v: (()=>{ const m = pick(snap.lines('干支'), /^八门：休门起 (\d) 宫/); return m ? join([palace(m[1]), '八门依方位环布'], ' · ') : ''; })() },
	]), { level: 'full', from: ['起局', '干支', '应期'] });

	// ── 类象:照盘上所临的支列出十二神、十二星,八门照落宫列
	const has = (key, v)=>rows.filter((r)=>r[key] === v);
	const gates = section('bamen', 'detail', '八门断', table(['门', '落宫', '吉凶', '断'], ['休', '生', '伤', '杜', '景', '死', '惊', '开'].filter((m)=>has('men', m).length).map((m)=>[`${m}门`, palace(has('men', m)[0].gong), BA_MEN_JI_XIONG[m], MEN_DUAN[m].ti])), { level: 'full', from: ['干支'] });
	const starSay = (x)=>(x === star[1] ? star[3] : STAR_COMMON[x] || XING_DUAN[x]);
	const gods = section('shenxing', 'detail', '原神与天星断', table(['支', '原神', '吉凶', '断', '天星', '断'], rows.map((r)=>[gz(r.zhi), r.shen, YUAN_SHEN_JI_XIONG[r.shen], SHEN_DUAN[r.shen], `${r.xing}星`, starSay(r.xing)]), { widths: [9, 9, 12, 36, 9, 25] }), { level: 'full', from: ['宫位'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		zk.length ? { k: '主客', v: '日干之宫为主，日支之宫为客' } : null,
		{ k: '流年', v: Object.keys(years).length ? '自日支起，一支一岁，十二岁一轮' : '' },
	]), { from: ['宫位', '运气'] });

	return {
		key: 'feigong', tech: '飞宫小奇门', title: '飞宫小奇门', termNotes: true,
		head: artHead(snap, '起局', [
			{ k: '所问', v: askedOf(snap, '问事') },
			{ k: '四柱', v: pillarsCell(pillarsOf(snap, '起局')) },
		]),
		sections: [main, when, life, plate, how, gates, gods, basis].filter(Boolean),
	};
}
