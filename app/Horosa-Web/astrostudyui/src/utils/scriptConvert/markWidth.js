// 整句对照的键只差标点宽度(「科甲之宿,主…」与「科甲之宿，主…」)算同一句:中文源句改过标点、旧存档里还是改之前的写法、
// 后端给的是另一种写法,都不该因此掉回中文。只管跟在汉字或右括号后面的 , ; : ! ?,数字之间(12:30、1,000)的不碰。
import { aliasesOf } from './foldedKeys';
import { PackedTable, tableGet } from './packedTable';

const HALF = /([\u3400-\u9fff\uf900-\ufaff)）」』】》])([,;:!?])/g;
const HAS_HALF = /[\u3400-\u9fff\uf900-\ufaff)）」』】》][,;:!?]/;
const FULL = { ',': '，', ';': '；', ':': '：', '!': '！', '?': '？' };
const ANY_MARK = /[,;:!?，；：！？]/;

export function widenMarks(text){
	return HAS_HALF.test(text) ? text.replace(HALF, (m, head, mark)=>head + FULL[mark]) : text;
}

// 一张对照表里键写成半角标点的那些:全角写法 → 译文(表里本来就有全角那条的不收)
const halfKeys = new WeakMap();
export function halfKeyIndex(tbl){
	if(tbl instanceof PackedTable){ return tbl.half; }
	if(!halfKeys.has(tbl)){ halfKeys.set(tbl, aliasesOf(tbl, widenMarks)); }
	return halfKeys.get(tbl);
}

// tables 里逐张按「只差标点宽度」再找一次;没有 → undefined(译文本身可能是 null = 明写不译)
export function byMarkWidth(core, tables){
	if(!ANY_MARK.test(core)){ return undefined; }
	const wide = widenMarks(core);
	for(let i = 0; i < tables.length; i += 1){
		let v = wide === core ? undefined : tableGet(tables[i], wide);
		if(v === undefined){ v = halfKeyIndex(tables[i]).get(wide); }
		if(v !== undefined){ return v; }
	}
	return undefined;
}
