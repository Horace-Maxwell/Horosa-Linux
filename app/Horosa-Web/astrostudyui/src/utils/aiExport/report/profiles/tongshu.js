// 通书择日 · 导出文档。五派各有各的版式:董公(断语 + 本月逐日)、奇门叠数(十二时)、三垣列宿(十六吉曜)、天元乌兔(值星)、玄空大卦(日课四柱)。
import { raw, num, list, join, strong, table, kvs, quoteText, section, trimTable, isBlankCell } from '../cells';
import { GZ_RE, items, luckCell, gzCell, dayNo, some, word } from './almanacKit';

const [MAIN, MONTH, FANGFA] = ['通书择日', '本月逐日表', '方法说明'];
const SCHOOLS = [[/^董公/, 'donggong'], [/^奇门叠数/, 'qimen'], [/^三垣/, 'liexiu'], [/^天元乌兔/, 'wutu'], [/^三元玄空/, 'xuankong']];
const FLAG = { 宜: '宜', 忌: '忌', 冲: '宜忌相冲', '—': '' };
const hit = (lines, re)=>lines.map((l)=>l.match(re)).find(Boolean) || [];
const hours = (v)=>`${v || ''}`.split('、').map((x)=>x.match(/^(.)时\((.+?)\)$/)).filter(Boolean);

export function readTongshu(s){
	const school = s.kv(MAIN, '流派');
	const ymd = s.kv(MAIN, '用事日期');
	const kind = (SCHOOLS.find(([re])=>re.test(school)) || [])[1];
	if(!ymd || !kind){ return null; }
	const lines = s.lines(MAIN);
	const month = s.lines(MONTH);
	const title = (month[0] || '').match(/(-?\d+)年(\d+)月/);
	return {
		school, kind, ymd, lines, use: s.kv(MAIN, '用事'),
		day: hit(lines, new RegExp(`^日干支：(${GZ_RE})(.*)$`)),
		month: title ? `${title[1]}-${title[2].padStart(2, '0')}` : '',
		rows: month.slice(1).map((l)=>{
			// 「25日 癸酉 收酉·金神七煞·直星·用事忌」
			const m = l.match(new RegExp(`^(\\d{1,2})日 (${GZ_RE}) (.).((?:·.+)?)$`));
			if(m){
				const t = m[4].split('·').filter(Boolean);
				const use = t.find((x)=>/^用事/.test(x));
				return { d: Number(m[1]), gz: m[2], jian: `${m[3]}日`, bad: t.indexOf('金神七煞') >= 0, star: t.find((x)=>/^(煞贡|直星|人专)$/.test(x)) || '', use: use ? FLAG[use.slice(2)] : '' };
			}
			const w = l.match(new RegExp(`^(-?\\d+-\\d+-\\d+) (${GZ_RE}) (.+?)（(.)(?:·(.+?))?）$`));
			return w ? { ymd: w[1], gz: w[2], sky: w[3], luck: w[4], note: w[5] || '' } : null;
		}).filter(Boolean),
		note: s.lines(FANGFA)[0] || '',
	};
}

// 整月表。moon:同一个月的农历月历(没有就只出通书自己的几列)
export function monthTable(t, moon){
	const byDay = {};
	(moon || []).forEach((r)=>{ byDay[r.d] = r; });
	const dong = t && t.rows.length && t.rows[0].d ? t.rows : [];
	const sel = t ? dayNo(t.ymd) : 0;
	const list0 = dong.length ? dong : (moon || []);
	const use = t && t.use ? t.use : '用事';
	return trimTable(table(['日', '星期', '农历', '干支', '建除', '值星', use, '节气与月相'], list0.map((r)=>{
		const m = byDay[r.d] || {};
		const row = [num(r.d), word(m.week || ''), word(m.lunar || ''), gzCell(r.gz), r.jian || '', list([r.bad ? '金神七煞' : '', r.star]), r.use === '宜' ? strong(word('宜')) : word(r.use || ''), m.notes ? list(m.notes) : ''];
		return dong.length && r.d === sel ? row.map((x)=>(isBlankCell(x) ? x : strong(x))) : row;
	}), { aligns: ['right'] }));
}
// 精选档不带整月表,只列本月宜用事的那几天;逢金神七煞的放在后面
export function goodDays(t){
	const yes = t.rows.filter((r)=>r.use === '宜');
	return trimTable(table(['日期', '干支', '建除', '值星'], yes.filter((r)=>!r.bad).concat(yes.filter((r)=>r.bad)).map((r)=>[raw(`${t.month}-${`${r.d}`.padStart(2, '0')}`), gzCell(r.gz), r.jian, list([r.bad ? '金神七煞' : '', r.star])])));
}

function donggong(t, full){
	const m = `${t.day[2] || ''}`.trim().match(/^(..?月)·(.)(.)日$/) || [];
	const use = hit(t.lines, /^用事「(.+?)」：(.+)$/);
	const verdict = hit(t.lines, /^综断：(.+)$/)[1] || '';
	const star = hit(t.lines, /^⚠ 金神七煞：(.+?)值日/)[1];
	const good = hit(t.lines, /^三吉星：(.+?)值日/)[1];
	const san = hit(t.lines, /^三煞方：(.+?)（(.+?)·(.+?)）/);
	// 「大雪：冬至前一日为四离。；冬至：大雪后三煞在南，巳、午、未方忌修造、动土。」三煞并进三煞方一项
	const tips = hit(t.lines, /^节气：(.+)$/)[1] || '';
	const notes = tips.split(/(?:。；|；(?=[^；]{2}：))/).map((x)=>x.replace(/。$/, '').match(/^(..)：(.+)$/)).filter((x)=>x && !/三煞在|方，?忌修造/.test(x[2]));
	const since = (tips.match(/(..)后，?三煞在/) || [])[1];
	// 「通书宜（宜 嫁娶）」
	const say = (use[2] || '').match(/^(通书宜忌相冲|通书宜|通书忌)（(?:宜|忌|命中) (.+?)）(.*)$/);
	return [
		section('duan', 'chart', join([t.use, '断'], ' · '), kvs([
			{ k: '综断', v: strong(verdict) },
			{ k: '用事', v: say ? join([strong(say[1]), list(items(say[2])), say[3].replace(/^——/, '')], ' · ') : use[2] },
			{ k: '月令建除', v: m[1] ? join([m[1], `${m[2]}日`], ' ') : '' },
			{ k: '金神七煞', v: star ? join([star, '三吉星亦不能解'], ' · ') : '' },
			{ k: '三吉星', v: good ? join([good, '能解凶星'], ' · ') : '' },
			{ k: '三煞方', v: san[1] ? join([san[1], list(san[2].split('').map(gzCell)), san[3], since ? `${since}后忌修造动土` : '忌修造动土'], ' · ') : '' },
			{ k: '四离四绝', v: list(notes.map((x)=>x[2])) },
			{ k: '董公断语', v: quoteText(hit(t.lines, /^董公断语：(.+)$/)[1], { plain: true, ink: true }) },
		]), { from: [MAIN], lead: true }),
		full || !t.rows.length ? null : section('yueri', 'timeline', join(['本月宜', t.use], ' · '), goodDays(t), { from: [MONTH] }),
	];
}

function qimen(t){
	const rows = t.lines.map((l)=>l.match(/^(.)时\((\d+-\d+)\)：叠数(\d+)·(.)(?:　(.+?))?(?:　解：(.+))?$/)).filter(Boolean);
	return [section('dieshu', 'chart', '十二时叠数', table(['时', '时段', '叠数', '吉凶', '所见', '断'], rows.map((m)=>[gzCell(m[1]), raw(m[2].replace('-', '–')), num(m[3]), luckCell(m[4]), m[5], m[6]]), { aligns: ['left', 'left', 'right'], widths: [6, 8, 7, 7, 36, 36] }), { from: [MAIN], lead: true })];
}

const USES = ['建宅', '安葬', '修造', '造命'];
function liexiu(t){
	const on = hit(t.lines, /^⭐ 天帝加临（(.+?)）/)[1];
	const near = hit(t.lines, /^最近天帝加临：(\S+?)（(.+?)，(.+?)）$/);
	const all = hit(t.lines, /^(-?\d+) 年天帝加临日：(.+)$/);
	const use = hit(t.lines, /^用事类：(.+?) ——/)[1] || '';
	const cut = t.lines.findIndex((l)=>/^用事类：/.test(l));
	const pairOf = (l)=>l.match(/^([^：]{2,5})：(.+)$/);
	const said = t.lines.slice(0, cut < 0 ? undefined : cut).map(pairOf).filter((m)=>m && USES.indexOf(m[1]) >= 0);
	const stars = cut < 0 ? [] : t.lines.slice(cut + 1).map(pairOf).filter(Boolean);
	const dates = (all[2] || '').split('、').map((x)=>x.match(/^(\S+?)（(.+?)）$/)).filter(Boolean);
	return [
		section('tiandi', 'chart', '天帝加临', [
			kvs([
				{ k: '当日', v: on ? join([strong('天帝加临'), on, '制煞解厄，百事吉'], ' · ') : '非天帝加临之日' },
				{ k: '最近', v: near[1] ? join([raw(near[1]), near[2], near[3]], ' · ') : '' },
				{ k: '当年', v: list(dates.map((m)=>join([raw(m[1]), m[2]], ' '))) },
			]),
			said.length ? table(['用事', '断'], said.map((m)=>[m[1], m[2]])) : null,
		], { from: [MAIN], lead: true }),
		section('jiyao', 'chart', join(['十六吉曜', use], ' · '), table(['吉曜', '断'], stars.map((m)=>[m[1], m[2]])), { from: [MAIN] }),
	];
}

function wutu(t){
	const star = hit(t.lines, /^乌兔值星：(.+?)（(.)）(?:·(.+))?$/);
	const get = (k)=>hit(t.lines, new RegExp(`^${k}：(.+)$`))[1] || '';
	const row = (r)=>[raw(r.ymd), gzCell(r.gz), r.sky, luckCell(r.luck), r.note].map((x)=>(r.ymd === t.ymd && !isBlankCell(x) ? strong(x) : x));
	return [
		section('wutu', 'chart', '乌兔值星', kvs([
			{ k: '值星', v: star[1] ? join([strong(star[1]), star[2], star[3]], ' · ') : '' },
			{ k: '月朔', v: (get('月朔').match(new RegExp(GZ_RE)) || [])[0] ? gzCell(get('月朔').slice(0, 2)) : '' },
			{ k: '本月太阳日', v: list(items(get('本月太阳日')).map(gzCell)) },
			{ k: '本月太阴日', v: list(items(get('本月太阴日')).map(gzCell)) },
		]), { from: [MAIN], lead: true }),
		section('zhixing', 'timeline', '逐日值星', trimTable(table(['日期', '干支', '值星', '吉凶', '备注'], t.rows.map(row))), { from: [MONTH], level: 'full' }),
	];
}

function xuankong(t){
	const four = hit(t.lines, /^日课四柱：(.+)$/)[1] || '';
	const parts = four.split(/\s+/).map((x)=>x.match(new RegExp(`^([年月日])(${GZ_RE})\\((.+?)\\)$`))).filter(Boolean);
	const ming = hit(t.lines, new RegExp(`^主事仙命：(${GZ_RE})（(.+?)·(\\d)）$`));
	const best = hours(hit(t.lines, /^宜用时辰（上吉\+）：(.+)$/)[1]);
	const pick = hit(t.lines, /^所选时辰日课（(.)时）：(.+?)（(.+?)）(?:·(.+))?$/);
	const geju = hit(t.lines, /^格局注：(.+)$/)[1];
	const toMing = hit(t.lines, /^日对仙命：(.+)$/)[1];
	const rel = {};
	(pick[3] || '').split('/').forEach((x)=>{ const m = x.match(/^(.)对日(.+)$/); if(m){ rel[m[1]] = m[2] === '—' ? '' : m[2]; } });
	const grade = {};
	best.forEach((m)=>{ grade[m[2]] = (grade[m[2]] || []).concat([gzCell(m[1])]); });
	const row = (u, v, gua, r)=>{ const g = gua.split('·'); return [u, v ? gzCell(v) : '', g[0] || '', /^\d$/.test(g[1] || '') ? num(g[1]) : '', (g[2] || '').replace(/运$/, '') ? num(g[2].replace(/运$/, '')) : '', r]; };
	return [
		section('rike', 'chart', '日课配卦', [
			trimTable(table(['柱', '干支', '卦', '卦数', '卦运', '对日'], parts.map((m)=>row(`${m[1]}柱`, m[2], m[3], m[1] === '日' ? '' : rel[m[1]] || '')).concat(ming[1] ? [row('仙命', ming[1], `${ming[2]}·${ming[3]}`, toMing ? join(['日对仙命', toMing], ' ') : '')] : []), { aligns: ['', '', '', 'right', 'right'] })),
			kvs([
				{ k: '所选时辰', v: pick[1] ? join([gzCell(pick[1]), strong(pick[2]), rel['时'] ? join(['时对日', rel['时']], ' ') : '', pick[4]], ' · ') : '' },
				{ k: '格局', v: geju },
				...Object.keys(grade).map((k)=>({ k, v: list(grade[k]) })),
				best.length ? null : { k: '宜用时辰', v: '本日无上吉时' },
			].filter(Boolean)),
		], { from: [MAIN], lead: true }),
	];
}

const KIND = { donggong, qimen, liexiu, wutu, xuankong };
// 通书的几节。moon 给了就把农历并进整月表
export function tongshuSections(t, { moon, bare, name, level } = {}){
	const own = KIND[t.kind](t, level === 'full').filter(Boolean).map((s, i)=>(i || !name ? s : { ...s, title: name }));
	const rows = t.kind === 'donggong' && !bare ? section('zhengyue', 'timeline', '整月', monthTable(t, moon), { from: [MONTH], level: 'full' }) : null;
	return own.concat([rows]).filter(Boolean);
}
export const tongshuNotes = (t)=>{
	const q = t.kind === 'qimen' ? hours(hit(t.lines, /^出行吉时：(.+)$/)[1]) : [];
	return {
		head: [{ k: '出行吉时', v: q.length ? list(q.map((m)=>gzCell(m[1]))) : (t.kind === 'qimen' ? '本日无吉时，宜静守' : '') }],
		notes: [
			{ k: '依据', v: t.note.replace(/（坐向须天圆图）|（约略版·精确须星历）/g, '') },
			t.kind === 'liexiu' ? { k: '加临', v: '古法只有天帝以节气定日：芒种后四日、大雪后三日；其余十五曜须按七政星历另算' } : null,
			t.kind === 'xuankong' ? { k: '坐向', v: '坐向之卦须查六十四卦天圆图，此处不计' } : null,
			{ k: '合参', v: '须与老黄历日课、坐向、主事年命合参' },
		].filter(Boolean),
	};
};

export function buildTongshuDoc(snap, { level = 'curated' } = {}){
	const t = readTongshu(snap);
	if(!t){ return null; }
	const more = tongshuNotes(t);
	return {
		key: 'tongshu', tech: '通书', title: '通书择日', termNotes: true,
		head: some([
			{ k: '用事日期', top: true, v: raw(t.ymd) }, { k: '流派', top: true, v: t.school },
			{ k: '用事', v: t.use }, { k: '日柱', v: t.day[1] ? gzCell(t.day[1]) : '' },
			...more.head,
		]),
		sections: tongshuSections(t, { level }).concat([section('koujing', 'glossary', '计算口径', kvs(more.notes), { from: [FANGFA, MAIN] })]).filter(Boolean),
	};
}
