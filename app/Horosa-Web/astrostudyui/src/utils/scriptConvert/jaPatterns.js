// 日文界面的正则句式:程序拼出来的句子(「第 3 宫」「出生后5年3个月起运」)按结构转成日文。
// 数据在 ja/patterns.json:[正则, 日文写法, 只在这些页面分区生效?],次序与英文那边相同,先对上的先用。
// 日文写法里的记号:
//   $1 第 1 个捕获组原样(汉字换成日本字形);{1} 再按对照转成日文;{1:上=甲|*=乙} 逐个取值对照(译文里可再写 $1);
//   {1:#} 中文数字写成阿拉伯数字(二〇二六 → 2026、冬 → 11、初三 → 3、廿九 → 29),旧历日期用;
//   <1?…> 有第 1 组时才出的一段;<1!…> 没有时才出;写法为空 = 整条按汉字字形回落就对。
// 拼法不合(对照里没有这个取值)= 这条不适用,接着试下一条,不硬套。

const HAS = Object.prototype.hasOwnProperty;
const NODE = /\{(\d+)(?::([^{}]*))?\}|<(\d+)([?!])|\$(\d+)|>/g;

// 不在句尾的一组跨过了分句(「甲；乙」的前半句被后半句的句式收走)= 切错了地方;括号里的分号不算
export const crossClause = (raw)=>/[；。]/.test(raw.replace(/[（(【「《][^（(【「《）)】」》]*[）)】」》]/g, ''));

const DIGIT = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const MONTH_NAME = { 正: 1, 冬: 11, 腊: 12 };
// 旧历的年(逐位)、月(正 / 冬 / 腊)、日(初 / 廿 / 卅)与一百以内的中文数字;认不出 undefined
export function cnDigits(text){
	const t = `${text}`.replace(/^初/, '');
	if(t === ''){ return ''; }
	if(HAS.call(MONTH_NAME, t)){ return `${MONTH_NAME[t]}`; }
	if(/^[〇零一二三四五六七八九]+$/.test(t)){ return Array.from(t).map((c)=>DIGIT[c]).join(''); }
	const m = /^([二三四五六七八九廿卅]?)(十?)([一二三四五六七八九]?)$/.exec(t);
	if(!m || (!m[2] && !/[廿卅]/.test(m[1]))){ return undefined; }
	const tens = m[1] === '廿' ? 2 : (m[1] === '卅' ? 3 : (m[1] ? DIGIT[m[1]] : 1));
	return `${tens * 10 + (m[3] ? DIGIT[m[3]] : 0)}`;
}

// 写法 → 节点表:字符串 | { raw } | { tr } | { num } | { map, g } | { when, g, body }
export function parseJaPattern(text){
	const root = [];
	const stack = [root];
	let at = 0;
	const put = (x)=>{ if(x !== ''){ stack[stack.length - 1].push(x); } };
	`${text}`.replace(NODE, (all, tr, map, when, sign, raw, offset)=>{
		put(text.slice(at, offset));
		at = offset + all.length;
		if(tr !== undefined){
			if(map === undefined){ put({ tr: Number(tr) }); return all; }
			if(map === '#'){ put({ num: Number(tr) }); return all; }
			const table = {};
			map.split('|').forEach((x)=>{ const k = x.indexOf('='); if(k > 0){ table[x.slice(0, k)] = x.slice(k + 1); } });
			put({ g: Number(tr), map: table });
		}else if(when !== undefined){
			const node = { g: Number(when), when: sign === '?', body: [] };
			put(node);
			stack.push(node.body);
		}else if(raw !== undefined){ put({ raw: Number(raw) }); }
		else if(stack.length > 1){ stack.pop(); }
		else{ put('>'); }
		return all;
	});
	put(text.slice(at));
	return root;
}

// 返回 undefined = 某一组的取值不在对照里,这条写法不适用
function render(nodes, m, conv){
	let out = '';
	for(let i = 0; i < nodes.length; i += 1){
		const n = nodes[i];
		if(typeof n === 'string'){ out += n; continue; }
		if(n.raw !== undefined){ out += conv.kanji(m[n.raw] || ''); continue; }
		if(n.num !== undefined){ const d = cnDigits(m[n.num] || ''); if(d === undefined){ return undefined; } out += d; continue; }
		if(n.tr !== undefined){ out += m[n.tr] ? conv.piece(m[n.tr]) : ''; continue; }
		const v = m[n.g] || '';
		if(n.map){
			const key = HAS.call(n.map, v) ? v : '*';
			if(key === '*' && !v){ continue; }
			if(!HAS.call(n.map, key)){ return undefined; }
			out += n.map[key].replace(/\$(\d+)/g, (all, k)=>conv.kanji(m[k] || ''));
			continue;
		}
		if(!!v === n.when){
			const part = render(n.body, m, conv);
			if(part === undefined){ return undefined; }
			out += part;
		}
	}
	return out;
}

// rows:patterns.json 的行;返回 (整段文字, 当前页面分区, { kanji, piece }) => 日文 | undefined
export function makeJaPatterns(rows){
	const list = rows.map(([src, ja, only])=>({ re: new RegExp(src), ja, only, nodes: null }));
	return (core, scopes, conv)=>{
		for(let i = 0; i < list.length; i += 1){
			const p = list[i];
			if(p.only && !p.only.some((sc)=>scopes.indexOf(sc) >= 0)){ continue; }
			const m = p.re.exec(core);
			if(!m){ continue; }
			if(!p.ja){ return conv.kanji(core); }
			if(m.some((v, k)=>k > 0 && v && crossClause(v) && !core.endsWith(v))){ continue; }
			if(!p.nodes){ p.nodes = parseJaPattern(p.ja); }
			const out = render(p.nodes, m, conv);
			if(out !== undefined){ return out; }
		}
		return undefined;
	};
}

export default makeJaPatterns;
