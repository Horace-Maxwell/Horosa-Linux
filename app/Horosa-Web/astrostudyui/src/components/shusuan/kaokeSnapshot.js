// 考刻的条文与它在 AI 快照里的那一段。页面(对照表)与 AI 无头重算同一份,这里不碰界面。
import { getLocalChart } from '../../utils/localcharts';
import { normBinaryGender, parseFieldsDateTime } from '../../utils/kinAstroFieldsSync';
import { loadSource } from './verseLibrary';
import { BRANCHES, KE_COUNT, KE_LABELS, chosenKe, keAnchor, keClock, keLabel, markCounts, markKey, normalizeShusuanRecord, recordForAnchor, verseRowsByKe } from './kaoke';

const MISSING_RE = /未找到代[码碼]|待[补補]充/;
export const clean = (t)=>(t !== undefined && t !== null && `${t}` !== '' && t !== '—' && !MISSING_RE.test(t) ? t : '');

const LIU_QIN_PALACES = [['父母宮', '父母'], ['兄弟宮', '兄弟'], ['夫妻宮', '夫妻'], ['子女宮', '子女']];
// 铁板:这一刻的父母、兄弟、夫妻、子女四宫条文与坤集条文
export function tiebanCells(p){
	const kj = (p.tieban || {}).kunji || {};
	const v = kj.palace_verses || {};
	return LIU_QIN_PALACES.filter(([k])=>v[k] && clean(v[k].verse)).map(([k, topic])=>({ id: k, topic, no: v[k].number, text: v[k].verse }))
		.concat(kj.tiaowen_data && clean(kj.tiaowen_data.text) ? [{ id: 'main', topic: '本命', no: kj.tiaowen_number, text: kj.tiaowen_data.text }] : []);
}

export const BEIJI_SHORT = { parents: '父母', siblings: '兄弟', first_wife_surname: '元配', remarriage_wife_surname: '再婚', children: '子息', character: '性格', wealth: '财运', career: '官运', health: '健康' };
export const beijiRaw = (b)=>((b.raw || {}).queries || []).reduce((m, q)=>({ ...m, [q.query_type]: q.verse }), {});
// 北极:这一刻的父母、兄弟、元配、子息
export function beijiCells(p){
	const b = p.beiji || {};
	const raw = beijiRaw(b);
	return ['parents', 'siblings', 'first_wife_surname', 'children'].map((type)=>{
		const q = (b.queries || []).find((x)=>x.type === type);
		const text = q ? clean(raw[type] || q.verse) : '';
		return text ? { id: type, topic: BEIJI_SHORT[type], extra: q.surname ? `· 姓${q.surname}` : '', no: q.code, text, orig: false } : null;
	}).filter(Boolean);
}

// 考刻看哪个时辰:手动覆写了时柱就按它,否则按出生钟点
export function branchOfPan(pan, own){
	const hour = pan && pan.pillarOverride && (pan.pillars || []).find((p)=>p.key === 'hour');
	const z = hour ? `${hour.ganzhi || ''}`.slice(-1) : '';
	return BRANCHES.indexOf(z) >= 0 ? z : own.branch;
}

// AI 快照「考刻」一段的各行:没定刻也没勾过 → 空
export async function keSectionLines({ school, pan, rec, chosen, branch, gender }){
	const marked = Object.keys(rec.marks || {}).some((k)=>k.indexOf(`${school}|`) === 0);
	if(chosen < 0 && !marked){ return []; }
	const lines = [];
	if(chosen >= 0){ lines.push(`定的刻：${branch}时${keLabel(school, chosen)}（${keClock(branch, chosen)}）`); }
	for(let idx = 0; idx < KE_COUNT; idx += 1){
		const c = markCounts(rec.marks, school, idx);
		if(c.yes || c.no){ lines.push(`${keLabel(school, idx)}：对得上${c.yes}条，对不上${c.no}条`); }
	}
	if(chosen < 0){ return lines; }
	const fromBook = school === 'shaozi' || school === 'chunzi';
	const cells = fromBook ? verseRowsByKe(await loadSource(school), branch, gender)[chosen].cells : (school === 'beiji' ? beijiCells(pan) : tiebanCells(pan));
	cells.forEach((c)=>{
		const v = (rec.marks || {})[markKey(school, chosen, c.id)];
		lines.push(`${[c.topic, c.no].filter(Boolean).join(' ')}：${c.text}${v ? (v > 0 ? '（用户说对）' : '（用户说不对）') : ''}`);
	});
	return lines;
}

// 无头重算用:这张存档在考刻里定了哪一刻、勾过哪些(没存档 / 没考过 / 生辰改过 → null)
export function savedKeOf(fields, school){
	const cid = fields && fields.cid && fields.cid.value ? `${fields.cid.value}` : '';
	const payload = KE_LABELS[school] && cid ? parseFieldsDateTime(fields) : null;
	if(!payload){ return null; }
	let saved = null;
	try{ saved = (getLocalChart(cid) || {}).shusuan; }catch(e){ saved = null; }
	const own = keAnchor(payload);
	const rec = recordForAnchor(normalizeShusuanRecord(saved), own);
	return rec.day ? { rec, own, chosen: chosenKe(rec, school), gender: normBinaryGender(payload.gender) } : null;
}
export async function savedKeSection(ke, school, pan){
	const lines = await keSectionLines({ school, pan, rec: ke.rec, chosen: ke.chosen, branch: branchOfPan(pan, ke.own), gender: ke.gender });
	return lines.length ? `[考刻]\n${lines.join('\n')}` : '';
}
