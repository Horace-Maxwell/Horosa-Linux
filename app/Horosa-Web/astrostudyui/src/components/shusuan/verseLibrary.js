// 条文库:各门的全部条文,点开右栏那一刻才载入(独立分包)。统一成一条 { id, no, text, sub, cats, ke }:
//   no 条文号 / 代码 / 卦名;text 原文;sub 附注(subOrig = 附注也是原书的字,如南极的评语);cats 归在哪几类;ke 讲第几刻(没讲 = -1)。
import { loadTiebanVerses } from '../../utils/zhengchuanTiebanLocal';
import { loadShaoziVerses } from '../../utils/zhengchuanShaoziLocal';
import { VERSE_CATS, catsOf } from './verseText';
import { keOf } from './kaoke';

const plain = (m)=>(m && m.default) || m;
const byKeyword = { cats: VERSE_CATS.map(({ key, label })=>({ key, label })), byWord: true };

// 按条文里的字归类的门:归类在第一次按类翻时才算(几千条的正则别压在载入那一下)
function wordEntry(id, no, text, sub){
	let cats = null; let ke = null;
	return {
		id, no, text, sub: sub || '', subOrig: true,
		get cats(){ if(cats === null){ cats = catsOf(`${text} ${sub || ''}`); } return cats; },
		get ke(){ if(ke === null){ ke = keOf(text); } return ke; },
	};
}
const fixed = (id, no, text, sub, cats)=>({ id, no, text, sub: sub || '', cats, ke: -1 });

const numbered = (map)=>Object.keys(map).sort((a, b)=>Number(a) - Number(b)).map((no)=>wordEntry(no, no, map[no]));

const PALACE_CATS = ['综合', '事业', '迁移', '健康', '财运', '子女', '父母', '灾厄', '夫妻', '兄弟'];
const PALACE_ORDER = [6, 9, 8, 5, 4, 1, 3, 7, 2, 0];
const FEN_PARTS = ['判断', '命格', '基业', '兄弟', '行藏', '婚姻', '子息', '收成'];
const PART_ORDER = ['水', '火', '木', '金', '土'];

const SOURCES = {
	shaozi: {
		label: '邵子条文', ...byKeyword, hasKe: true,
		load: ()=>loadShaoziVerses().then(numbered),
	},
	tieban: {
		label: '坤集条文', ...byKeyword,
		load: ()=>loadTiebanVerses().then(numbered),
	},
	tiebanPalace: {
		label: '十二宫条文', cats: PALACE_ORDER.map((i)=>({ key: `${i}`, label: PALACE_CATS[i] })),
		load: ()=>import(/* webpackChunkName: "shusuan-verses-tieban" */ '../../utils/data/shusuanTiebanPalaceVerses.json').then(plain)
			.then((d)=>d.rows.map(([no, cat, text])=>fixed(`p${no}`, no, text, PALACE_CATS[cat], [`${cat}`]))),
	},
	beiji: {
		label: '北极条文', ...byKeyword, hasKe: true,
		load: ()=>import(/* webpackChunkName: "shusuan-verses-beiji" */ '../../utils/data/shusuanBeijiVerses.json').then(plain)
			.then((d)=>d.map(([no, text], i)=>wordEntry(`${no}-${i}`, no, text))),
	},
	nanji: {
		label: '南极条文', ...byKeyword,
		load: ()=>import(/* webpackChunkName: "shusuan-verses-nanji" */ '../../utils/data/shusuanNanjiVerses.json').then(plain)
			.then((d)=>d.map(([section, code, text, comment], i)=>wordEntry(`${section}${code}-${i}`, `${section} ${code}`, text, comment))),
	},
	chunzi: {
		label: '蠢子条文', ...byKeyword, hasKe: true,
		load: ()=>import(/* webpackChunkName: "shusuan-verses-chunzi" */ '../../utils/data/shusuanChunziVerses.json').then(plain)
			.then((d)=>d.map(([code, , , text], i)=>wordEntry(`${code}-${i}`, code, text))),
	},
	fendjing: {
		label: '鬼谷百格', cats: FEN_PARTS.map((label, i)=>({ key: `${i}`, label })),
		load: ()=>import(/* webpackChunkName: "shusuan-verses-fendjing" */ '../../utils/data/shusuanFendjing.json').then(plain)
			.then((d)=>Object.keys(d).reduce((acc, key)=>{
				const [judge, name, verse, ...rest] = d[key];
				[judge, verse, ...rest].forEach((text, i)=>{ if(text){ acc.push({ ...fixed(`${key}-${i}`, key, text, i === 1 ? name : FEN_PARTS[i], [`${i}`]), subOrig: i === 1 }); } });
				return acc;
			}, [])),
	},
	canping: {
		label: '参评条文', cats: [{ key: 'male', label: '男命' }, { key: 'female', label: '女命' }, { key: 'luck', label: '岁运' }],
		load: ()=>import('../../utils/data/canpingTiaowen.json').then(plain).then((d)=>PART_ORDER.reduce((acc, el)=>{
			const part = d.parts[el] || {};
			Object.keys(part).sort((a, b)=>Number(a) - Number(b)).forEach((no)=>{
				[['male', '男命'], ['female', '女命'], ['luck', '岁运']].forEach(([k, label])=>{
					if(part[no][k]){ acc.push(fixed(`${el}${no}${k}`, `${el}部 ${no}`, part[no][k], label, [k])); }
				});
			});
			return acc;
		}, [])),
	},
	heluo: {
		label: '河洛卦爻', cats: [{ key: 'gua', label: '卦辞' }, { key: 'zong', label: '总诀' }, { key: 'yao', label: '爻辞' }, { key: 'shi', label: '爻诗' }],
		load: ()=>import('../../utils/data/heluoTiaowen.json').then(plain).then((d)=>Object.keys(d).reduce((acc, name)=>{
			const g = d[name];
			if(g.guaci){ acc.push(fixed(`${name}-g`, name, g.guaci, '卦辞', ['gua'])); }
			if(g.zongjue){ acc.push(fixed(`${name}-z`, name, g.zongjue, '总诀', ['zong'])); }
			['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'].forEach((pos, i)=>{
				const y = (g.yao || {})[i + 1] || {};
				if(y.yaoci){ acc.push(fixed(`${name}-${i}`, name, y.yaoci, pos, ['yao'])); }
				if(y.shige){ acc.push(fixed(`${name}-${i}s`, name, y.shige, pos, ['shi'])); }
			});
			return acc;
		}, [])),
	},
};

// 每一门的条文库里有哪几本(第一本默认打开)
export const LIBRARY_OF = {
	shaozi: ['shaozi'], tieban: ['tieban', 'tiebanPalace'], fendjing: ['fendjing'], beiji: ['beiji'], nanji: ['nanji'],
	chunzi: ['chunzi'], canping: ['canping'], heluo: ['heluo'],
	zhengchuan_tieban: ['tieban'], zhengchuan_shaozi: ['shaozi'],
};
export function librariesFor(service, school){
	return LIBRARY_OF[service === 'zhengchuan' ? `zhengchuan_${school}` : service] || [];
}
export function sourceOf(key){ return SOURCES[key] || null; }

const loaded = {};
export function loadSource(key){
	if(!SOURCES[key]){ return Promise.resolve([]); }
	if(!loaded[key]){
		loaded[key] = SOURCES[key].load().catch((e)=>{ loaded[key] = null; throw e; });   // 失败不记住:下次点开重新载
	}
	return loaded[key];
}

// 从库里取回一条的原文(后端回来的条文已统一成简体,屏上要照原字)。没载入 / 没有 → null
export function indexByNo(entries){
	const map = {};
	(entries || []).forEach((e)=>{ if(!map[e.no]){ map[e.no] = e; } });
	return map;
}

// 翻库:words = [[写法…], …](每个词命中任一写法;几个词都要命中)
export function filterEntries(entries, { words = [], cat = '', ke = -1 } = {}){
	if(!words.length && !cat && ke < 0){ return entries; }
	return entries.filter((e)=>{
		if(cat && e.cats.indexOf(cat) < 0){ return false; }
		if(ke >= 0 && e.ke !== ke){ return false; }
		if(!words.length){ return true; }
		const hay = `${e.no} ${e.text} ${e.sub}`;
		return words.every((forms)=>forms.some((w)=>hay.indexOf(w) >= 0));
	});
}

// 按号翻:号码完全相同的那条;没有就取它后面最近的一条(给了 id 先认 id:同号有两条的卦爻 / 参评)
export function locateNo(entries, no, id){
	const byId = id ? entries.findIndex((e)=>e.id === id) : -1;
	if(byId >= 0){ return byId; }
	const n = Number(no);
	const same = entries.findIndex((e)=>e.no === no || e.no.indexOf(` ${no}`) >= 0);
	if(same >= 0 || !Number.isFinite(n)){ return same; }
	return entries.findIndex((e)=>Number(e.no) >= n);
}
