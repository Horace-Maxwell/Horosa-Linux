// 搜索框的找法与排法(纯函数,界面在 components/command/CommandPalette)。
// 一条可找的东西:{ id, group, title, hint, keywords, icon, keys, disabled, run … };命盘 / 事盘 / 典籍另带 userText / book。
import { matchesUserQuery, scriptTextEquals, toDisplayScript, scriptMatchSpan } from '../scriptMode';
import { pinyinSpan, isPinyinQuery } from '../pinyinMatch';
import { COMMAND_GROUP_ORDER } from './registry';
import { paletteUseWeight } from './paletteRecent';

// 范围(Tab 换):全部 / 技法 / 动作 / 命盘 / 事盘 / 典籍
export const PALETTE_SCOPES = Object.freeze([
	{ key: 'all', label: '全部' },
	{ key: 'nav', label: '技法' },
	{ key: 'act', label: '动作' },
	{ key: 'chart', label: '命盘' },
	{ key: 'case', label: '事盘' },
	{ key: 'book', label: '典籍' },
]);
const SCOPE_OF_GROUP = { 前往: 'nav', 命盘: 'chart', 事盘: 'case', 典籍: 'book' };
export const scopeOfItem = (it)=>SCOPE_OF_GROUP[it.group] || 'act';
const GROUP_ORDER = COMMAND_GROUP_ORDER.concat(['命盘', '事盘', '典籍']);
export const GROUP_MAX_IN_ALL = 6;   // 「全部」里每组最多几条,其余收进「查看全部」
const NONE = 99;
const BOOK_BEHIND = 5;              // 「全部」里书名排在技法、动作、档案后面(书有一百多种,同名的多)

// 一个词对一条:0 名字一样 / 1 名字开头 / 2 名字里有 / 3 拼音从头对上 / 4 拼音中间对上 / 5 别名或附注里有;NONE = 不中
function scoreWord(it, w){
	const title = `${it.title || ''}`;
	const shown = it.userText || it.book ? title : toDisplayScript(title);
	if(scriptTextEquals(title, w) || scriptTextEquals(shown, w, { ci: true })){ return 0; }
	const any = it.book ? { anyScript: true } : {};
	if(matchesUserQuery(title, w, { prefix: true, ...any }) || matchesUserQuery(shown, w, { prefix: true })){ return 1; }
	if(matchesUserQuery(title, w, any) || matchesUserQuery(shown, w)){ return 2; }
	if(isPinyinQuery(w) && w.length > 1){
		const span = pinyinSpan(title, w);
		if(span){ return span[0] === 0 ? 3 : 4; }
	}
	if(matchesUserQuery(`${it.keywords || ''} ${it.hint || ''}`, w, any)){ return 5; }
	// 别名也认拼音(「zwds」→ 紫微:名字只有两个字,全名「紫微斗数」在别名里)
	if(isPinyinQuery(w) && w.length > 1 && `${it.keywords || ''}`.split(/\s+/).some((k)=>{ const sp = pinyinSpan(k, w); return sp && sp[0] === 0; })){ return 5; }
	return NONE;
}

/** 整句对一条:先当一个词配;不中再按空格拆开,每个词都要中(「合盘 比较」「李 1990」) */
export function scoreItem(it, query){
	const q = `${query || ''}`.trim();
	if(!q){ return 0; }
	const whole = scoreWord(it, q);
	if(whole < NONE){ return whole; }
	const words = q.split(/\s+/);
	if(words.length < 2){ return -1; }
	const each = words.map((w)=>scoreWord(it, w));
	return each.some((s)=>s === NONE) ? -1 : Math.max(...each) + 1;
}

/** 名字里哪几个字对上了(给界面标金色),回 [起, 止)(字符串下标);对不上名字(中的是别名)回 null */
export function titleHit(title, query){
	const q = `${query || ''}`.trim();
	if(!q){ return null; }
	const m = scriptMatchSpan(`${title || ''}`, q, { anyScript: true });
	if(m && m.index >= 0 && m.length > 0){ return [m.index, m.index + m.length]; }
	const span = isPinyinQuery(q) && q.length > 1 ? pinyinSpan(title, q) : null;
	if(!span){ return null; }
	const at = (n)=>Array.from(`${title}`).slice(0, n).join('').length;   // 第几个字 → 字符串下标(生僻字占两位)
	return [at(span[0]), at(span[1])];
}

/**
 * 按范围与输入排成一组一组。
 *   items:全部可找的;recent:用过的记录;query / scope
 * 回 [{ name, items, more }]:more = 「全部」范围里这一组还有几条没列出来
 */
export function groupResults(items, { query = '', scope = 'all', recent = [], now = Date.now() } = {}){
	const useOf = {};
	recent.forEach((r)=>{ useOf[r.id] = paletteUseWeight(r, now); });
	const q = `${query || ''}`.trim();
	const inScope = scope === 'all' ? items : items.filter((it)=>scopeOfItem(it) === scope);
	const scored = [];
	inScope.forEach((it, i)=>{ const s = scoreItem(it, query); if(s >= 0){ scored.push({ it, i, s: s - (useOf[it.id] || 0) * 0.9 + (scope === 'all' && it.book && q ? BOOK_BEHIND : 0) }); } });
	const groups = GROUP_ORDER.map((name, order)=>{
		const rows = scored.filter((x)=>x.it.group === name).sort((a, b)=>(a.s - b.s) || (a.i - b.i));
		const cap = scope === 'all' ? GROUP_MAX_IN_ALL : rows.length;
		return { name, order, best: rows.length ? rows[0].s : NONE, items: rows.slice(0, cap).map((x)=>x.it), more: Math.max(0, rows.length - cap) };
	}).filter((g)=>g.items.length);
	return q ? groups.sort((a, b)=>(a.best - b.best) || (a.order - b.order)) : groups;
}
