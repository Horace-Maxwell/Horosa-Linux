// 节气盘 · 导出文档。一年二十四节气一张表;二分二至看过的盘,每张照本命盘的次序排在后面,盘名写在每个节名前头。
import { raw, num, join, strong, table, kvs, section, trimTable, isBlankCell } from '../cells';
import { placeCell, zoneText } from '../castInfo';
import { nowParts, parseYmd } from '../nowInfo';
import { fullName } from '../natalFacts';
import { readSnapshot } from '../snapshotDoc';
import { innerText, natalSections } from './auxKit';
import { buildNatalDoc } from './natal';
import { restSections } from './kit';
import { gzCell } from './almanacKit';

const [PARAM, TERMS] = ['节气盘参数', '二十四节气'];
const FOUR = ['春分', '夏至', '秋分', '冬至'];
// 二十四节气按太阳黄经每十五度一个,小寒起 285°
const lonOfTerm = (i)=>(285 + i * 15) % 360;
// 本命盘里靠生年推的几节(此刻的小限、法达)对节气盘没有意义
const NOT_HERE = ['cike', 'ciyi', 'koujing'];
// 断盘先看的几节;其余细目只进完整档
const CORE = ['liangguang', 'xingyao', 'xiangwei', 'gongwei', 'geju'];

const stamp = (t)=>(t.y * 10000 + t.m * 100 + t.d) * 10000 + (t.h || 0) * 100 + (t.mi || 0);
function readTerms(snap){
	const t = snap.table(TERMS);
	return (t ? t.rows : []).map((r, i)=>({ name: r[0], at: r[1], pillars: r.slice(2, 6), i, day: parseYmd(r[1]), hm: (`${r[1]}`.match(/ (\d+):(\d+)/) || []).slice(1).map(Number) }));
}
// 「月 (3th; 5R) 5˚毕3分」
const IN_XIU = /^(\S+?) \((?:(\d+)th)?;? ?([^)]*)\) (\d+)˚(.+?)(\d+)分$/;
function xiuTable(lines){
	const rows = [];
	let palace = [];
	let xiu = '';
	lines.forEach((l)=>{
		const g = l.match(/^宫位：(.)—(.+?)—(.+?)座?—第(\d+)宫$/);
		if(g){ palace = [gzCell(g[1]), g[2], g[3], num(g[4])]; return; }
		const x = l.match(/^二十八宿：(.+)$/);
		if(x){ xiu = x[1] === '无' ? '' : `${x[1]}宿`; return; }
		const s = l.match(/^星曜：(.+)$/);
		const m = s && s[1].match(IN_XIU);
		if(m){ rows.push(palace.concat([xiu, { k: 'text', v: fullName(m[1]) }, raw(`${m[4]}°${m[6].padStart(2, '0')}′`)])); }
	});
	return rows.length ? trimTable(table(['宫位', '星次', '星座', '宫', '二十八宿', '星曜', '入宿度'], rows, { aligns: ['', '', '', 'right', '', '', 'right'] })) : null;
}

export function buildJieqiDoc(snap, { now, level = 'curated' } = {}){
	const terms = readTerms(snap);
	if(!terms.length){ return null; }
	const kv = (k)=>snap.kv(PARAM, k);
	const at = kv('经纬度').split(/\s+/);
	const year = Number(kv('年份'));
	const used = [PARAM, TERMS];

	// 看的正是今年:标出现在走到哪个节气
	const t = now ? nowParts(now) : null;
	const cur = t && t.y === year ? terms.filter((x)=>x.day && stamp({ ...x.day, h: x.hm[0], mi: x.hm[1] }) <= stamp(t)).pop() : null;
	const next = cur ? terms[cur.i + 1] : null;
	const nowSec = cur ? section('cike', 'now', '此刻', kvs([
		{ k: '当令节气', v: join([cur.name, raw(cur.at)], ' ') }, { k: '下一节气', v: next ? join([next.name, raw(next.at)], ' ') : '' },
	], { variant: 'now' }), { from: [TERMS] }) : null;
	const main = section('jieqi', 'chart', '二十四节气', table(['节气', '太阳黄经', '交节时刻', '年柱', '月柱', '日柱', '时柱'], terms.map((x)=>{
		const row = [FOUR.includes(x.name) ? strong(x.name) : x.name, raw(`${lonOfTerm(x.i)}°`), raw(x.at)].concat(x.pillars.map(gzCell));
		return cur && cur.i === x.i ? row.map((c)=>strong(c)) : row;
	}), { aligns: ['', 'right'] }), { from: [TERMS], lead: true });

	const charts = [];
	FOUR.forEach((name)=>{
		const seg = `${name}星盘`;
		const xiu = `${name}宿盘`;
		used.push(seg, xiu, `${name}3D盘`);
		if(snap.has(seg)){
			const text = innerText(snap, seg);
			const got = natalSections(text, { now, level, from: [seg], tag: name, idp: `${name}-` });
			const whole = buildNatalDoc(readSnapshot(text), { now, level });
			const facts = whole ? whole.head.filter((it)=>it.k !== '地点').map((it)=>(it.k === '出生' ? { k: '交节', v: it.v } : it)) : [];
			if(facts.length){ charts.push(section(`${name}-qipan`, 'chart', `${name}盘`, kvs(facts), { from: [seg], pages: 'astrochart' })); }
			// 口径各盘相同,只在第一张后面写一次
			Object.keys(got).filter((id)=>!NOT_HERE.includes(id) || (id === 'koujing' && !charts.some((s)=>/-koujing$/.test(s.id)))).forEach((id)=>charts.push({ ...got[id], pages: 'astrochart', ...(CORE.includes(id) ? {} : { level: 'full' }) }));
		}
		const x = snap.has(xiu) ? xiuTable(snap.lines(xiu)) : null;
		if(x){ charts.push(section(`${name}-xiu`, 'detail', `${name}宿盘`, x, { from: [xiu], level: 'full' })); }
	});
	const rest = restSections(snap, used);
	return {
		key: 'jieqi', tech: '节气盘', title: '节气盘', termNotes: !charts.length,
		head: [
			{ k: '年份', top: true, v: raw(kv('年份')) }, { k: '地点', top: true, v: at.length > 1 ? placeCell(...at) : '' }, { k: '时区', top: true, v: raw(zoneText(kv('时区'))) },
		].filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, main].concat(charts, rest).filter(Boolean),
	};
}
