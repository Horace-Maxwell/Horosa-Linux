// 对照的键是繁体(原文本来就是繁体)、要查的同一段字却已经折成简体时,原样对不上:按「键折成简体」再查一次。英文、日文两份转换共用。
// 每张表各建一份「折简体的键 → 译文」索引(只收键里有繁体字、且同表没有简体键的条目;首次用到时建),同一张表里原样命中仍优先。
import { enT2s } from './enT2s';
import { PackedTable, tableGet } from './packedTable';

// 表里的键改写成另一种写法(表里本来就有那种写法的不收):Map(改写后的键 → 译文)
export function aliasesOf(tbl, rewrite){
	const m = new Map();
	Object.keys(tbl).forEach((k)=>{ const f = rewrite(k); if(f !== k && tableGet(tbl, f) === undefined && !m.has(f)){ m.set(f, tbl[k]); } });
	return m;
}
const foldIndex = new WeakMap();
export function foldedOf(tbl){
	if(tbl instanceof PackedTable){ return tbl.folded; }
	if(!foldIndex.has(tbl)){ foldIndex.set(tbl, aliasesOf(tbl, enT2s)); }
	return foldIndex.get(tbl);
}
