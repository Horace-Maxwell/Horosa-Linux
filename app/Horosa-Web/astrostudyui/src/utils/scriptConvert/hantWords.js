// opencc-js 简 → 繁词典的两种来历:测试与命令行直接用原词典;网页包里是编译时按首字排好的表,用到哪个字才展开哪个字的词。

// 每一步的词按首字归好:[Map(首字 → 「词 译|词 译」), …](同一个词以先列的词典为准,与 opencc-js 相同)
export function wordsByFirstChar(locale){
	return [...locale.from.cn, ...locale.to.tw].map((group)=>{
		const words = new Map();
		group.slice().reverse().forEach((dict)=>dict.split('|').forEach((seg)=>{ const [a, b] = seg.split(' '); words.set(a, b); }));
		const byChar = new Map();
		words.forEach((b, a)=>{ const ch = String.fromCodePoint(a.codePointAt(0)); byChar.set(ch, `${byChar.has(ch) ? `${byChar.get(ch)}|` : ''}${a} ${b}`); });
		return byChar;
	});
}

function treeOf(segs){
	const root = new Map();
	segs.split('|').forEach((seg)=>{
		const [a, b] = seg.split(' ');
		let node = root;
		for(let i = String.fromCodePoint(a.codePointAt(0)).length; i < a.length;){
			const cp = a.codePointAt(i);
			if(!node.has(cp)){ node.set(cp, new Map()); }
			node = node.get(cp);
			i += cp > 0xFFFF ? 2 : 1;
		}
		node.to = b;
	});
	return root;
}
// 与 opencc-js 同一套走法:从左到右,每处取最长的词
export function converterOf(steps){
	const trees = steps.map(()=>new Map());
	const step = (s, words, known)=>{
		let out = '';
		for(let i = 0; i < s.length;){
			const cp = s.codePointAt(i);
			let end = i + (cp > 0xFFFF ? 2 : 1);
			let node = known.get(cp);
			if(node === undefined){
				const segs = words.get(String.fromCodePoint(cp));
				node = segs === undefined ? null : treeOf(segs);
				known.set(cp, node);
			}
			let to = node ? node.to : undefined;
			for(let j = end; node && j < s.length;){
				const c = s.codePointAt(j);
				node = node.get(c);
				j += c > 0xFFFF ? 2 : 1;
				if(node && node.to !== undefined){ to = node.to; end = j; }
			}
			out += to === undefined ? s.slice(i, end) : to;
			i = end;
		}
		return out;
	};
	return (s)=>steps.reduce((res, words, n)=>step(res, words, trees[n]), s);
}

// 繁体一侧出现过的字,与一简多繁 / 繁 → 简的逐字对照(由词条按位对齐得出):
//   hant:简体字 → 它在各词里的繁体写法(历 → 曆 / 歷,发 → 發 / 髮);hans:繁体字 → 它对应的简体字(鍾 → 钟 / 锺)
export function charListsOf(locale){
	const segs = (dicts)=>dicts.flat().reduce((all, d)=>all.concat(d.split('|')), []).map((seg)=>seg.split(' ').map((x)=>Array.from(x)));
	const cn = segs(locale.from.cn);
	const tw = segs(locale.to.tw);
	const trad = new Set();
	cn.concat(tw).forEach(([, b])=>b.forEach((c)=>trad.add(c)));
	const local = new Map();
	tw.forEach(([a, b])=>{ if(a.length === 1 && b.length === 1){ local.set(a[0], b[0]); } });
	const hant = new Map();
	const hans = new Map();
	const add = (m, k, v)=>{ if(!m.has(k)){ m.set(k, new Set()); } m.get(k).add(v); };
	cn.forEach(([a, b])=>{
		if(a.length !== b.length){ return; }
		a.forEach((c, i)=>{
			if(c === b[i]){ return; }
			[b[i], local.get(b[i])].forEach((t)=>{ if(t && t !== c){ add(hant, c, t); add(hans, t, c); } });
		});
	});
	const joined = (m)=>new Map([...m].map(([k, set])=>[k, [...set].join('')]));
	return { trad: [...trad].join(''), hant: joined(hant), hans: joined(hans) };
}
