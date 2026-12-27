// 东亚诸术 · 导出文档:藏历藏占、蒙古、算命学、九星气学、洛书流年、五运六气、易卦星盘,每门一块,逐年逐运的标出此刻。
import { raw, gz, list, join, num, strong, table, kvs, section, trimTable, isBlankCell, subhead } from '../cells';
import { nowParts, ymdText } from '../nowInfo';
import { gzOfIndex } from '../ganzhi';
import { birthCell, restSections } from './eastKit';
import { gregorianToJdn } from '../../../zhufangArts';

const one = (snap, t, re)=>snap.lines(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];
// 「甲 乙 · 丙 丁」按中点拆成「名 值」
const dots = (v, sep = /\s*·\s*/)=>`${v || ''}`.split(sep).map((x)=>x.trim().match(/^(\S+)\s+(.+)$/)).filter(Boolean).map((m)=>[m[1], m[2]]);
const EL = { 角: '木', 徵: '火', 宫: '土', 商: '金', 羽: '水' };
const yun = (v)=>{ const x = `${v || ''}`.trim(); return x ? join([`运·${x}`, EL[x.slice(-1)] ? `行·${EL[x.slice(-1)]}` : ''], ' ') : ''; };

export function buildDongyaDoc(snap, { now, extra }){
	if(!['藏占', '算命学', '五运六气', '易卦星盘', '洛书流年', '九星气学'].some((t)=>snap.has(t))){ return null; }
	const used = [];
	const from = (...t)=>{ t.forEach((x)=>used.push(x)); return t.filter((x)=>snap.has(x)); };
	const t0 = nowParts(now);

	// ── 藏历、藏占
	const tib = one(snap, '藏历', /^出生藏历[:：]\s*(\d+) 年 (闰?\d+) 月 (闰?\d+) 日[,，]?(.曜日)?/);
	const ty = one(snap, '藏历', /^年[:：](.+?)年[,，]第 (\d+) 胜生周第 (\d+) 年(?:[;；]真太阳 ([\d.]+)˚)?/);
	const ZZ = '藏占';
	const za = one(snap, ZZ, /^(\d+) 年 (\d+) 岁\((.)命\)[:：]流年八卦 (.)\((.+?)\)[;；]出生日八卦 (.)\((.+)\)$/);
	const parkha = (g, d)=>{ if(!g){ return ''; } const p = `${d || ''}`.replace(/\(土\)/, '（土）').split(','); return join([`卦·${g}`, list([raw(p[0]), p[1] ? `方·${p[1]}` : '', p[2] ? `蕃行·${p[2]}` : ''])], ' '); };
	const squares = dots((one(snap, ZZ, /^九宫[:：](.+)$/)[1]) || '');
	const souls = (one(snap, ZZ, /^魂命煞\(.年\)[:：](.+)$/)[1] || '').split(/[;；]/).map((x)=>x.trim().match(/^(.)(曜|宿) (.+)$/)).filter(Boolean);
	const cellSoul = (k, kind)=>{ const m = souls.find((x)=>x[1] === k && x[2] === kind); if(!m){ return ''; } if(kind === '曜'){ return m[3].replace(/\(.+\)$/, ''); } const p = m[3].split(' '); return join([`宿·${p[0]}`, raw(p.slice(1).join(' '))], ' '); };
	const tibet = section('zang', 'chart', '藏历与藏占', [
		kvs([
			{ k: '出生藏历', v: tib[1] ? raw(`${tib[1]}-${tib[2]}-${tib[3]}`) : '', hint: tib[4] || '' }, { k: '年', v: ty[1] ? `藏年·${ty[1]}` : '', hint: ty[2] ? `第 ${ty[2]} 胜生周第 ${ty[3]} 年` : '' }, { k: '真太阳', v: ty[4] ? raw(`${ty[4]}°`) : '' },
			{ k: '出生日八卦', v: parkha(za[6], za[7]) }, { k: '流年八卦', v: parkha(za[4], za[5]), hint: za[1] ? raw(za[1]) : '' },
		]),
		squares.length ? table(['九宫'].concat(squares.map(([k])=>`九宫·${k}`)), [['数'].concat(squares.map(([, v])=>`星数·${v}`))], { variant: 'matrix', span: '12' }) : null,
		souls.length ? table(['魂命煞', '魂', '命', '力', '凶', '魔', '煞'].map((x, i)=>(i ? `魂命·${x}` : x)), [['曜'].concat(['魂', '命', '力', '凶', '魔', '煞'].map((k)=>cellSoul(k, '曜'))), ['宿'].concat(['魂', '命', '力', '凶', '魔', '煞'].map((k)=>cellSoul(k, '宿')))], { variant: 'matrix', span: '12' }) : null,
	], { from: from('藏历', ZZ) });

	// ── 算命学 + 蒙古
	const SM = '算命学';
	const pil = dots((one(snap, SM, /^三柱[:：](.+?)[;；]节入/)[1]) || '').reduce((a, [k, v])=>({ ...a, [k]: v }), {});
	const node = one(snap, SM, /节入 (\S+) 后 ([\d.]+) 日/);
	const cang = {};
	(one(snap, SM, /^藏干\(.+?\)[:：](.+)$/)[1] || '').split(/[;；]/).forEach((x)=>{ const m = x.trim().match(/^([年月日])支 . → (.)\((.+?)\)$/); if(m){ cang[`${m[1]}柱`] = [m[2], m[3]]; } });
	const voids = one(snap, SM, /^天中杀[:：](..)(?:[;；]近年 (.+))?$/);
	const PIL = ['年柱', '月柱', '日柱'].filter((k)=>pil[k]);
	const ties = (one(snap, SM, /^三支关系[:：](.+)$/)[1] || '').split(/[;；]/).map((x)=>x.trim().match(/^(\S+)\s+(\S+)\s+(.+)$/)).filter(Boolean);
	const MG = '蒙古 Zurkhai';
	const mg = snap.lines(MG).join('').match(/^年支 (.) · 月支 (.) · 相位 (\d+)\((.+)\)$/) || [];
	const sanming = section('suanming', 'chart', '算命学与蒙古占星', [
		PIL.length ? trimTable(table(['柱', '干支', '藏干', '藏干取'], PIL.map((k)=>[k, gz(pil[k]), cang[k] ? gz(cang[k][0]) : '', cang[k] ? `藏·${cang[k][1]}` : '']))) : null,
		kvs([
			{ k: '节入', v: node[1] ? `节后·${node[1]}·${node[2]}` : '' }, { k: '天中杀', v: voids[1] ? list(voids[1].split('').map((x)=>gz(x))) : '', hint: voids[2] ? list(voids[2].split('、').map((x)=>raw(x.replace(/\(.\)/, '')))) : '' },
			{ k: '三支关系', v: list(ties.map((m)=>join([`支位·${m[1]}`, `合会·${m[2]}`, `化·${m[3]}`], ' ')), '；') },
			{ k: '蒙古年月支', v: mg[1] ? join([gz(mg[1]), gz(mg[2])], ' · ') : '', hint: mg[3] ? join(['相位', num(mg[3]), `隔·${mg[4]}`], ' ') : '' },
		]),
	], { from: from(SM, MG) });

	// ── 九星气学、洛书流年
	const JX = '九星气学';
	const nine = one(snap, JX, /^(.+?)(?:\(立春年 (-?\d+)\))?$/);
	const stars = dots(nine[1] || '');
	const LS = '洛书流年';
	const lo = one(snap, LS, /^(\d+) 年 ?\((\d+) 岁\)[:：]中宫 (\d)[,，]当年数 (\d)[;；](.+)$/);
	const body = (lo[5] || '').split(/\s+/).join(' ').match(/(\S+?) (\d)(★)?/g) || [];
	const parts = body.map((x)=>x.match(/^(\S+?) (\d)(★)?$/)).filter(Boolean);
	const later = (one(snap, LS, /^其后八年当年数[:：](.+)$/)[1] || '').split('、').map((x)=>x.trim().split(' ')).filter((x)=>x[1]);
	const yearsRow = (lo[1] ? [[lo[1], lo[4]]] : []).concat(later);
	const luoshu = section('jiuxing', 'chart', '九星气学与洛书流年', [
		kvs(stars.map(([k, v])=>{ const m = v.match(/^(..)(?:\((.+)\))?$/) || [0, v]; return { k, v: `九星·${m[1]}`, hint: m[2] ? `遁·${m[2]}` : '' }; }).concat([{ k: '立春年', v: raw(nine[2] || '') }, { k: '洛书中宫', v: num(lo[3]), hint: lo[1] ? raw(lo[1]) : '' }])),
		parts.length ? table(['洛书身位'].concat(parts.map((m)=>`身·${m[1]}`)), [['数'].concat(parts.map((m)=>(m[3] ? strong(num(m[2])) : num(m[2]))))], { variant: 'matrix', span: '12' }) : null,
		yearsRow.length ? table(['年'].concat(yearsRow.map(([y])=>(Number(y) === t0.y ? strong(raw(y)) : raw(y)))), [['当年数'].concat(yearsRow.map(([y, n])=>(Number(y) === t0.y ? strong(num(n)) : num(n))))], { variant: 'matrix', span: '12' }) : null,
	], { from: from(JX, LS) });

	// ── 五运六气
	const YQ = '五运六气';
	const born = one(snap, YQ, /^出生运气年[:：](..) 年\((.+?) 大寒起\)[;；]中运 (..)\((.+?)\)[;；]司天 (\S+) · 在泉 (\S+?)[;；]运气 (.+?)\((.+?)\)(?:[;；]同化[:：](.+?))?[;；](.+)$/);
	const yearly = one(snap, YQ, /^流年 (\d+) 年运气\((..)[,，](.+?) 大寒起至 (.+?)\)[:：]中运 (..)\((.+?)\)[;；]司天 (\S+) · 在泉 (\S+?)[;；]运气 (.+?)\((.+?)\)(?:[;；]同化[:：](.+?))?[;；](.+)$/);
	const at = (re)=>one(snap, YQ, re);
	const b0 = at(/^出生落在[:：](..)\(主运 (\S+) \/ 客运 (\S+)\)· ?(..?.)\(主气 (\S+) \/ 客气 (.+?)[,，](.+)\)$/);
	const n0 = at(/^今日所在[:：](..)\(客运 (\S+)\)· ?(..?.)\(客气 (.+?)[,，](.+)\)$/);
	const RUN = ['初运', '二运', '三运', '四运', '终运'];
	const runs = (re)=>dots(at(re)[1]).reduce((a, [k, v])=>({ ...a, [k]: v }), {});
	const host = runs(/^主运[:：](.+)$/);
	const guest = runs(/^客运[:：](.+)$/);
	const meetOf = (v)=>list(`${v || ''}`.split('·').map((x)=>`临·${x.trim()}`), ' · ');
	const qi = (at(/^六气\(.+?\)[:：](.+)$/)[1] || '').split(/[;；]/).map((x)=>x.trim().match(/^(.之气)\((.+?) 起\)主 (\S+) \/ 客 (\S+) · (.+)$/)).filter(Boolean);
	const isNowYear = yearly[1] && Number(yearly[1]) === t0.y;
	const yearRow = (label, m, o)=>(m[o.gz] ? [label, gz(m[o.gz]), join([yun(m[o.yun]), `太过·${m[o.why]}`], ' '), `六气·${m[o.si]}`, `六气·${m[o.quan]}`, join([`同化·${m[o.rel]}`, `关·${m[o.relWhy]}`], ' '), list([...`${m[o.hua] || ''}`.split('、').filter(Boolean).map((x)=>`同化·${x}`), `平·${m[o.ping]}`])] : null);
	const yunqi = section('yunqi', 'chart', '五运六气', [
		trimTable(table(['年', '干支', '中运', '司天', '在泉', '运与气', '同化与平气'], [yearRow('出生年', born, { gz: 1, yun: 3, why: 4, si: 5, quan: 6, rel: 7, relWhy: 8, hua: 9, ping: 10 }), yearRow(yearly[1] ? raw(yearly[1]) : '', yearly, { gz: 2, yun: 5, why: 6, si: 7, quan: 8, rel: 9, relWhy: 10, hua: 11, ping: 12 })].filter(Boolean))),
		qi.length || host['初运'] ? subhead('出生年的运与气') : null,
		host['初运'] || guest['初运'] ? table(['五运'].concat(RUN.map((r)=>(r === b0[1] ? strong(r) : r))), [['主运'].concat(RUN.map((r)=>yun(host[r]))), ['客运'].concat(RUN.map((r)=>yun(guest[r])))].map((r)=>r.map((c, i)=>(i && RUN[i - 1] === b0[1] && !isBlankCell(c) ? strong(c) : c))), { variant: 'matrix', span: '12' }) : null,
		qi.length ? table(['六气', '起', '主气', '客气', '客主加临'], qi.map((m)=>{ const c = [m[1], raw(m[2]), `六气·${m[3]}`, `六气·${m[4]}`, meetOf(m[5])]; return m[1] === b0[4] ? c.map(strong) : c; })) : null,
		kvs([
			{ k: '出生落在', v: b0[1] ? join([b0[1], b0[4]], ' · ') : '' },
			{ k: '出生年起', v: raw(born[2] || ''), hint: born[2] ? '大寒' : '' }, { k: '流年起止', v: yearly[3] ? raw(`${yearly[3]} – ${yearly[4]}`) : '', hint: yearly[3] ? '大寒' : '' },
		]),
	], { from: from(YQ) });

	// ── 易卦星盘:每星三卦,各有本卦与变卦
	const YG = '易卦星盘';
	const hexOf = (v)=>{ const m = `${v || ''}`.match(/(\d+) (\S+?) → (\d+) (\S+)$/); return m ? join([num(m[1]), `卦名·${m[2]}`, '→', num(m[3]), `卦名·${m[4]}`], ' ') : ''; };
	const planets = snap.lines(YG).map((l)=>l.match(/^(..)\((.)\)[:：]度卦 (.+?)[;；]座卦 (.+?)[;；]宫卦 (.+)$/)).filter(Boolean);
	const ring = one(snap, YG, /^易卦推运[:：]今日环位 (\d+)[,，](\d+) (.+)$/);
	const gua = section('yigua', 'chart', '易卦星盘', [
		planets.length ? table(['星', '卦', '度卦', '座卦', '宫卦'], planets.map((m)=>[m[1], `卦·${m[2]}`, hexOf(m[3]), hexOf(m[4]), hexOf(m[5])])) : null,
		kvs([{ k: '合卦规则', v: snap.kv(YG, '合卦规则') }]),
	], { from: from(YG) });

	const next = (voids[2] || '').split('、').map((x)=>x.match(/^(\d+)\((.)\)$/)).filter(Boolean).find((m)=>Number(m[1]) >= t0.y);
	const nowSec = section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(t0)) },
		{ k: '虚岁', v: za[1] && Number(za[1]) === t0.y ? num(za[2]) : '', hint: lo[1] && Number(lo[1]) === t0.y ? join(['周岁', num(lo[2])], ' ') : '' },
		{ k: '藏占流年', v: Number(za[1]) === t0.y ? parkha(za[4], za[5]) : '' },
		{ k: '洛书当年数', v: (yearsRow.find(([y])=>Number(y) === t0.y) || [])[1] || '' },
		{ k: '流年运气', v: isNowYear ? list([yun(yearly[5]), join(['司天', `六气·${yearly[7]}`], ' '), join(['在泉', `六气·${yearly[8]}`], ' ')], '；') : '' },
		{ k: '现行运气', v: isNowYear && n0[1] ? list([join([n0[1], '客运', yun(n0[2])], ' '), join([n0[3], '客气', `六气·${n0[4]}`], ' '), meetOf(n0[5])], '；') : '' },
		{ k: '天中杀', v: next ? join([raw(next[1]), gz(next[2])], ' ') : '' },
		{ k: '易卦推运', v: ring[1] ? join([num(ring[2]), `卦名·${ring[3]}`], ' ') : '', hint: ring[1] ? join(['环位', num(ring[1])], ' ') : '' },
	], { variant: 'now' }), { from: from(ZZ, LS) });

	// 日柱按 0 点换日,拿它认出生日
	const bornAt = birthCell(extra, (t)=>gzOfIndex(gregorianToJdn(t.y, t.m, t.d) + 49) === pil['日柱']);
	const head = [{ k: '出生', top: true, v: bornAt }, { k: '性别', top: true, v: za[3] ? `${za[3]}命` : '' }, { k: '干支', top: true, v: PIL.length ? join(PIL.map((k)=>gz(pil[k])), ' ') : '' }];
	const caliber = section('koujing', 'glossary', '计算口径', kvs([{ k: '换日', v: (one(snap, SM, /[;；]日柱按 (\d+) 点换日/)[1] === '0') ? '零点换日' : '' }, { k: '藏干取法', v: Object.keys(cang).length ? '按节入后的日数' : '' }]), { from: from(SM) });
	return {
		key: 'dongya', tech: '东亚诸术', title: '东亚诸术', termNotes: true, head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, sanming, tibet, luoshu, yunqi, gua].concat(restSections(snap, used), [caliber]).filter(Boolean),
	};
}
