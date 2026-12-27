// 八卦类象页的数据:先天 / 后天两种方位、六十四卦的取数(一次取全,之后换卦不用再等)、存取上次看的卦、按类象反查是哪一卦。
import { wordsOf } from '../../gua/meihua/words';
import request from '../../../utils/request';
import * as Constants from '../../../utils/constants';
import { matchesUserQuery, toDisplayScript } from '../../../utils/scriptMode';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../../utils/safeStorage';
import { registerProcessCache } from '../../../utils/processCacheRegistry';
import { swapHalves, TRIGRAMS, triOf, triOfCode, VARIANT_KEYS, variantsOf } from '../../commtools/calc/guaXiang';
import { Gua64 } from '../../gua/GuaConst';

// 从正南起顺时针:南 西南 西 西北 北 东北 东 东南
export const DIRS = ['南', '西南', '西', '西北', '北', '东北', '东', '东南'];
export const RINGS = {
	xiantian: ['乾', '巽', '坎', '艮', '坤', '震', '离', '兑'],
	houtian: ['离', '坤', '兑', '乾', '坎', '艮', '震', '巽'],
};
export const dirOf = (name, ring)=>DIRS[RINGS[ring].indexOf(name)];
// 转到这个卦所在方位的角度;换先天 / 后天时挑近的那边转,不绕大圈
const XIAN_ANGLE = RINGS.xiantian.reduce((m, g, i)=>{ m[g] = i * 45; return m; }, {});
export function angleOf(name, ring){
	const a = RINGS[ring].indexOf(name) * 45;
	const d = ((a - XIAN_ANGLE[name] + 540) % 360) - 180;
	return XIAN_ANGLE[name] + d;
}
// 先天方图的次序:左上坤、右下乾
export const SQUARE = ['坤', '艮', '坎', '巽', '震', '离', '兑', '乾'].map(triOf);
export const NAME_OF = Gua64.reduce((m, g)=>{ m[g.value.join('')] = g.name; return m; }, {});
// 六爻码 → 上下两卦
export const halvesOf = (code)=>({ down: triOfCode(code.slice(0, 3)), up: triOfCode(code.slice(3)) });

// 别书所载的类象(说卦、荀九家、虞翻、心易发微……):与卦的资料一起取,只取一次;取不到时照旧,只少这一份
let bu = null;
export function buTable(){ return bu; }
async function loadBu(){
	if(!bu){ bu = await import('../../gua/meihua/data/leixiangBu').catch(()=>null); }
	return bu;
}

const STORE_KEY = 'guaData';
let saved = null;     // 取到的全部:{ desc: {六爻码: 卦}, meiyi: {三爻码: 卦} }
registerProcessCache('guasym', ()=>{ saved = null; });
async function ask(kind, codes){
	const data = await request(`${Constants.ServerRoot}/gua/${kind}`, { body: JSON.stringify({ name: codes }) });
	const res = data && data[Constants.ResultKey];
	return res && codes.every((c)=>res[c]) ? res : null;
}
export async function loadAllGua(){
	if(saved){ return saved; }
	const [desc, meiyi] = await Promise.all([ask('desc', Object.keys(NAME_OF)), ask('meiyi', TRIGRAMS.map((t)=>t.code)), loadBu()]);
	if(!desc || !meiyi){ return null; }
	saved = { desc, meiyi };
	return saved;
}

// 上次看的卦。与小工具里的八卦类象同一把键、同一形状,两边互通;坏值当没有
export function readSaved(){
	let o = null;
	try{ o = JSON.parse(safeLocalStorageGet(STORE_KEY) || 'null'); }catch(e){ o = null; }
	const s = o && typeof o === 'object' ? o : {};
	const name = (x)=>(x && triOf(x.name) ? x.name : '');
	return { up: name(s.upChanged) || '坤', down: name(s.downChanged) || '乾', type: VARIANT_KEYS[s.guaType] ? Number(s.guaType) : 0 };
}
export function saveSel({ up, down, type }, all){
	const codes = variantsOf(triOf(up).code, triOf(down).code);
	const out = { upChanged: all.meiyi[triOf(up).code], downChanged: all.meiyi[triOf(down).code], huGuaUp: all.meiyi[codes.huGua.slice(3)], huGuaDown: all.meiyi[codes.huGua.slice(0, 3)], guaType: type };
	VARIANT_KEYS.forEach((k)=>{ out[k] = all.desc[codes[k]]; out[`${k}Inverse`] = all.desc[swapHalves(codes[k])]; });
	safeLocalStorageSet(STORE_KEY, JSON.stringify(out));
}

// 录入时的几种毛病(半角括号、时刻里的空格、叠了的顿号、句末多的逗号)显示前顺一下,不改原意
export const tidy = (x)=>`${x}`.replace(/\(([^()]*)\)/g, '（$1）').replace(/(\d)\s*：\s*(\d\d)/g, '$1:$2').replace(/、{2,}/g, '、').replace(/[，．]\s*(?=。)/g, '').replace(/\s+/g, ' ').replace(/([\u4e00-\u9fff）]) (?=\S)/g, '$1').replace(/，\s*$/, '').trim();
// 一卦的类象分组;方位按先天 / 后天两图写(与左边的盘同一份)。asIs = 照录入原样给:英文、日文界面按原句查译文,顺过标点就查不到了
export function symbolGroups(tri, rec, asIs){
	const m = (rec && rec['梅易']) || {};
	return Object.keys(m).filter((k)=>Array.isArray(m[k])).map((k)=>({ kind: k, list: k === '方位' ? [`后天正${dirOf(tri.name, 'houtian')}`.replace(/正(.{2})$/, '$1'), `先天正${dirOf(tri.name, 'xiantian')}`.replace(/正(.{2})$/, '$1')] : (asIs ? m[k] : m[k].map(tidy)) }));
}

// 有「马」「南方」的是哪一卦:八卦类象(现代的一份、《梅花易数》原文、别书所载各找一遍)+ 六十四卦的卦名
export function searchGua(query, all, mei, asIs, other = bu){
	const q = `${query || ''}`.trim();
	if(!q || !all){ return { tris: [], guas: [] }; }
	// 英文、日文界面上看到的是译文,照译文也要搜得到(horse / 馬);拉丁字母按词头对,搜 ear 不会带出 clear、heard
	const latin = /^[\x20-\x7e\u00c0-\u024f]+$/.test(q);
	const words = (x)=>` ${x.replace(/[^0-9a-z\u00c0-\u024f]+/gi, ' ')}`;
	const shownHit = (x)=>{ const t = `${toDisplayScript(x, 'guasym cntradition')}`; return latin ? matchesUserQuery(words(t), ` ${q}`) : matchesUserQuery(t, q); };
	const hit = (x)=>!!x && (matchesUserQuery(x, q) || (!!asIs && shownHit(`${x}`)));
	const tris = TRIGRAMS.map((t)=>{
		const rec = all.meiyi[t.code];
		const lines = [];
		if(hit(t.name) || hit(t.nature)){ lines.push({ kind: '卦名', text: `${t.name}代表${t.nature}` }); }
		symbolGroups(t, rec, asIs).forEach((g)=>g.list.filter((x)=>hit(g.kind === '方位' ? `${x}方` : x) || hit(g.kind)).forEach((x)=>lines.push({ kind: g.kind, text: x })));
		(rec.symbolize || []).filter(hit).forEach((x)=>lines.push({ kind: '取象', text: x }));
		if(mei){ mei.LEIXIANG_ORDER.filter((k)=>hit(mei.LEIXIANG[t.name][k])).forEach((k)=>lines.push({ kind: k, text: mei.LEIXIANG[t.name][k], mei: true })); }
		if(other){ other.BU_BOOKS.forEach((b)=>{ const o = other.BU[b.key][t.name]; if(o){ other.BU_ORDER.filter((k)=>o[k]).forEach((k)=>{ const w = wordsOf(o[k]).filter((x)=>matchesUserQuery(x, q)); if(w.length){ lines.push({ kind: k, text: w.join('、'), src: b.name }); } }); } }); }
		return { tri: t, lines };
	}).filter((x)=>x.lines.length);
	const guas = Object.keys(NAME_OF).filter((c)=>hit(all.desc[c].desc) || hit(NAME_OF[c])).map((c)=>({ code: c, name: NAME_OF[c] }));
	return { tris, guas };
}
