// 八字格局笔记:一副四柱 + 性别一条,存在本机。键与旧版一字不差,旧笔记照读。
import { getLocalStorageSafe, safeLocalStorageGet, safeLocalStorageRemove, safeLocalStorageSet } from '../../utils/safeStorage';
import { isGanzhi, PILLAR_KEYS } from './calc/pillars';

export const DRAFT_KEY = 'baziPattern';
const PREFIX = 'baziPattern_local::';

export const PATTERN_CODES = [[-1, '未知'], [0, '官格'], [1, '煞格'], [2, '印格'], [3, '财格'], [4, '食神格'], [5, '伤官格'], [6, '比劫格'], [7, '阳刃格'], [8, '从旺'], [9, '从弱'], [10, '杂格']];
export const PATTERN_DONE = [[-1, '未知'], [0, '破格'], [1, '格局成立']];
export const PATTERN_LEVEL = [[-1, '未知'], [0, '贫困户'], [1, '低保户'], [2, '普通人'], [3, '小福贵'], [4, '中福贵'], [5, '大福贵'], [6, '金字塔尖']];
const HOW_MANY = [[-1, '未知'], [0, '没有'], [1, '一位'], [2, '多位']];
const YES_NO = [[-1, '未知'], [0, '否'], [1, '是']];
export const PATTERN_ATTRS = [['配偶数', HOW_MANY], ['有孩子', HOW_MANY], ['有儿子', HOW_MANY], ['易受伤', YES_NO], ['易生病', YES_NO], ['易牢狱', YES_NO]];
export const RECORD_KEYS = ['格局码', '格局', '格局成立', '格局级别'].concat(PATTERN_ATTRS.map((a)=>a[0]), ['描述']);

export function blankRecord(){
	const r = { 格局码: -1, 格局: '', 格局成立: -1, 格局级别: -1, 描述: '' };
	PATTERN_ATTRS.forEach(([k])=>{ r[k] = -1; });
	return r;
}
const plainHtml = (html)=>(`${html || ''}`.replace(/<[^>]*>/g, '').replace(/&nbsp;|\s/g, '') || /<img/i.test(`${html || ''}`) ? `${html}` : '');
// 旧记录里没填的格可能是 undefined / null / '',一律当「未知」
export function normalizeRecord(raw){
	const b = blankRecord();
	if(!raw || typeof raw !== 'object'){ return b; }
	RECORD_KEYS.forEach((k)=>{
		const v = raw[k];
		if(k === '格局'){ b[k] = v ? `${v}` : ''; }else if(k === '描述'){ b[k] = plainHtml(v); }else{ b[k] = v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? -1 : Number(v); }
	});
	return b;
}
export function sameRecord(a, b){ const x = normalizeRecord(a), y = normalizeRecord(b); return RECORD_KEYS.every((k)=>x[k] === y[k]); }
export function isBlank(r){ return sameRecord(r, blankRecord()); }

export function patternKey(p, gender){ return `${PREFIX}${p.year}_${p.month}_${p.day}_${p.time}::g${gender}`; }
function readOne(p, g){
	const raw = safeLocalStorageGet(patternKey(p, g));
	if(!raw){ return null; }
	try{ const o = JSON.parse(raw); return o && typeof o === 'object' ? o : null; }catch(e){ return null; }
}
// 读一条:gender -1 = 不区分(先读男的,没有再读女的);split = 男女两份记得不一样
export function loadPattern(p, gender){
	if(gender !== -1){ const o = readOne(p, gender); return { rec: o ? normalizeRecord(o) : null, split: false }; }
	const m = readOne(p, 1), f = readOne(p, 0);
	return { rec: m || f ? normalizeRecord(m || f) : null, split: !!m && !!f && !sameRecord(m, f) };
}
// 存一条;不区分 = 男女各写一份。only = 两份不一样时只改正在看的那份
export function savePattern(p, gender, rec, only){
	const genders = gender === -1 ? (only ? [1] : [0, 1]) : [gender];
	const json = JSON.stringify(rec);
	return genders.map((g)=>safeLocalStorageSet(patternKey(p, g), json)).every(Boolean);
}
export function removePattern(p, gender){ (gender === -1 ? [0, 1] : [gender]).forEach((g)=>safeLocalStorageRemove(patternKey(p, g))); }

// 记过的全部:男女两份一样的并成一条
export function listPatterns(){
	const ls = getLocalStorageSafe();
	const map = {};
	for(let i = 0; ls && i < ls.length; i += 1){
		const m = /^baziPattern_local::([^_]+)_([^_]+)_([^_]+)_([^:]+)::g([01])$/.exec(ls.key(i) || '');
		if(!m || !m.slice(1, 5).every(isGanzhi)){ continue; }
		const pillars = { year: m[1], month: m[2], day: m[3], time: m[4] };
		const rec = readOne(pillars, Number(m[5]));
		if(rec && !isBlank(rec)){ const id = PILLAR_KEYS.map((k)=>pillars[k]).join(' '); (map[id] = map[id] || { id, pillars })[Number(m[5]) ? 'm' : 'f'] = normalizeRecord(rec); }
	}
	const rows = [];
	Object.values(map).forEach((x)=>{
		if(x.m && x.f && sameRecord(x.m, x.f)){ rows.push({ id: `${x.id} -1`, pillars: x.pillars, gender: -1, rec: x.m }); return; }
		if(x.m){ rows.push({ id: `${x.id} 1`, pillars: x.pillars, gender: 1, rec: x.m }); }
		if(x.f){ rows.push({ id: `${x.id} 0`, pillars: x.pillars, gender: 0, rec: x.f }); }
	});
	return rows.sort((a, b)=>a.id.localeCompare(b.id, 'zh'));
}

// 正在填的那份(没存下来的也留着):形状与旧版一致
export function readDraft(){
	let o = null;
	try{ o = JSON.parse(safeLocalStorageGet(DRAFT_KEY) || 'null'); }catch(e){ o = null; }
	const s = o && typeof o === 'object' ? o : {};
	return { pillars: { year: s.year || null, month: s.month || null, day: s.date || null, time: s.time || null }, gender: s.gender === 0 || s.gender === 1 ? s.gender : -1, rec: normalizeRecord(s) };
}
export function writeDraft(pillars, gender, rec){
	safeLocalStorageSet(DRAFT_KEY, JSON.stringify({ year: pillars.year, month: pillars.month, date: pillars.day, time: pillars.time, gender, ...rec }));
}
