// 条件 / 结果可以有几条:「且 / 或 / 不是」怎么写进命题、怎么读出来、怎么说成人话。
//   写进命题的样子(命令行同样认):
//     一条          define.条件 = 判据
//     几条          define.条件 = { all | any: ['条件1', { not: '条件2' }] },各条各有名字 —— 结果页的「判据有没有写准」因此能逐条数是 / 否
//   读的时候也认直接写在里面的判据对象;再深的套法(里面还有且 / 或)不拆,照原样留着、在命题文件里改。
import { sentenceNames, claimStatements, rateCondition, whereWith, COND_NAME, RESULT_NAME, referencedPredicates } from '../../utils/verify/claimDraft';
import { predPhrase, sentencePhrase, resultKind as kindOf, statementWords, claimChangesText } from '../../utils/verify/claimText';
import { anyOptionOfSpec, optionOfSpec } from './verifyOptions';

export const emptySpec = (role)=>(role === 'result' ? { event: { type: '' } } : { technique: 'bazi', contains: '' });
const isObj = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const isCombo = (x)=>isObj(x) && (Array.isArray(x.all) || Array.isArray(x.any) || x.not !== undefined || x.ref !== undefined);
const firstSt = (claim)=>claimStatements(claim)[0] || null;
const baseOf = (claim, role)=>{ const n = sentenceNames(firstSt(claim)); return role === 'result' ? n.result : n.cond; };

// { name, join, parts: [{ name, spec, neg, deep }], inline }。name 不是字符串 = 判据直接写在命题上(inline);deep = 这一条里面还有且 / 或
export function readGroup(claim, role){
	const defs = (claim && claim.define) || {};
	const name = baseOf(claim, role);
	if(name === null || name === undefined){ return { name: null, join: 'all', parts: [], inline: false }; }
	const inline = typeof name !== 'string';
	const spec = inline ? name : defs[name];
	const one = (x)=>{
		let neg = false; let y = x;
		if(isObj(y) && y.not !== undefined && Object.keys(y).length === 1){ neg = true; y = y.not; }
		const nm = typeof y === 'string' ? y : '';
		const sp = nm ? defs[nm] : y;
		return { name: nm, spec: sp || null, neg, deep: isCombo(sp) };
	};
	if(!spec){ return { name, join: 'all', parts: [], inline }; }
	if(Array.isArray(spec.all)){ return { name, join: 'all', parts: spec.all.map(one), inline }; }
	if(Array.isArray(spec.any)){ return { name, join: 'any', parts: spec.any.map(one), inline }; }
	if(spec.not !== undefined){ return { name, join: 'all', parts: [one(spec)], inline }; }
	return { name, join: 'all', parts: [{ name: '', spec, neg: false, deep: isCombo(spec) }], inline };
}
// 一条都没写(刚建的草稿:那一条还空着)
export const partEmpty = (p, techOptions)=>!p || !p.spec || (!p.deep && predPhrase(p.spec, techOptions).empty);
export const groupEmpty = (g, techOptions)=>!g.parts.length || g.parts.every((p)=>partEmpty(p, techOptions));

// 把几条写回命题:原来那几条自己起的名字(条件1、条件2……)先拿掉,别处用着的不动
export function writeGroup(claim, role, group){
	const st0 = firstSt(claim);
	// 「占几成」原来看整批人、现在给它加条件:条件进人群条件(where);这一条的结果恰好就叫「条件」时另起个名
	const addWhere = role === 'cond' && !!st0 && st0.kind === 'rate' && !rateCondition(st0);
	const base = typeof group.name === 'string' && group.name ? group.name : (role === 'result' ? RESULT_NAME : (addWhere && st0.feature === COND_NAME ? '人群' : COND_NAME));
	const defs = { ...((claim && claim.define) || {}) };
	const old = readGroup(claim, role);
	const others = { ...claim, define: { ...defs, [base]: { const: true } } };
	const inUse = referencedPredicates(others);
	old.parts.forEach((p)=>{ if(p.name && p.name !== base && !inUse.has(p.name)){ delete defs[p.name]; } });
	const parts = (group.parts || []).filter((p)=>p && p.spec);
	if(!parts.length){ defs[base] = emptySpec(role); }
	else if(parts.length === 1 && !parts[0].neg){ defs[base] = parts[0].spec; }
	else{
		let n = 0;
		const free = ()=>{ do{ n += 1; }while(Object.prototype.hasOwnProperty.call(defs, `${base}${n}`)); return `${base}${n}`; };
		const refs = parts.map((p)=>{ const nm = free(); defs[nm] = p.spec; return p.neg ? { not: nm } : nm; });
		defs[base] = parts.length === 1 ? refs[0] : { [group.join === 'any' ? 'any' : 'all']: refs };
	}
	let st = addWhere ? { ...st0, where: whereWith(base, st0.where) } : st0;
	// 判据本来直接写在命题上:换成有名字的
	if(st0 && old.inline){ st = st0.kind === 'implication' ? { ...st0, [role === 'result' ? 'then' : 'if']: base } : (st0.kind === 'association' ? { ...st0, [role === 'result' ? 'label' : 'feature']: base } : (role === 'result' ? { ...st0, feature: base } : st0)); }
	return { ...claim, define: defs, statements: st0 ? [st].concat(claimStatements(claim).slice(1)) : claim.statements };
}

// ── 说法 ──
// 一条判据的短语:先认选项表里的说法(七政、四轴在这里才有),再用通用的
export function atomPhrase(spec, techOptions){
	const ph = predPhrase(spec, techOptions);
	const o = anyOptionOfSpec(spec);
	return o && !ph.noun && spec && spec.technique !== undefined ? { ...ph, text: o.text, empty: false, clause: true, noun: false, complex: false } : ph;
}
export function atomSentence(spec, role, techOptions){
	const o = spec && spec.technique !== undefined ? anyOptionOfSpec(spec) : null;
	return o ? { text: o.text, empty: false, clause: true, noun: false } : sentencePhrase(spec, role, techOptions);
}
// 一条在已选那一栏、断语名里怎么写
export const partText = (p, techOptions)=>(p.deep ? '写在命题文件里的一组' : (atomPhrase(p.spec, techOptions).text || ''));
export const isSingle = (g)=>g.parts.length === 1 && !g.parts[0].neg && !g.parts[0].deep;
// 结果说的是哪一类(决定句子里的动词);几条 = 「都满足…吗」
export const groupKind = (g, techOptions)=>(isSingle(g) ? kindOf(g.parts[0].spec, techOptions) : (g.parts.length ? 'other' : 'none'));

const joinWord = (join)=>(join === 'any' ? ' 或 ' : ' 且 ');
export function groupTitle(g, techOptions){
	if(groupEmpty(g, techOptions) || g.parts.some((p)=>p.deep || partEmpty(p, techOptions))){ return ''; }
	return g.parts.map((p)=>(p.neg ? `不是「${partText(p, techOptions)}」` : partText(p, techOptions))).join(joinWord(g.join));
}
// 自动起的断语名:「条件 → 结果」;起不出来回空
// 条件与结果各是一句(导出用:不截、各译各的)
export function titleParts(claim, techOptions){
	const st = firstSt(claim);
	if(!st){ return []; }
	const b = groupTitle(readGroup(claim, 'result'), techOptions);
	if(st.kind === 'rate' && !sentenceNames(st).cond){ return b ? [b, '占几成'] : []; }
	const a = groupTitle(readGroup(claim, 'cond'), techOptions);
	return a && b ? [a, b] : [];
}
export function titleOf(claim, techOptions){
	const st = firstSt(claim);
	if(!st){ return ''; }
	const b = groupTitle(readGroup(claim, 'result'), techOptions);
	if(st.kind === 'rate' && !sentenceNames(st).cond){ return b ? `${b} 占几成`.slice(0, 80) : ''; }
	const a = groupTitle(readGroup(claim, 'cond'), techOptions);
	return a && b ? `${a} → ${b}`.slice(0, 80) : '';
}
// 结果页的白话:一条的照旧说清楚是什么;几条的说「这组条件」
export function wordsOf(claim, techOptions){
	const out = {};
	claimStatements(claim).forEach((st, i)=>{
		const w = statementWords(claim, st, techOptions);
		if(i === 0){
			const c = readGroup(claim, 'cond'); const r = readGroup(claim, 'result');
			if(c.parts.length && !isSingle(c)){ Object.assign(w, { cond: '这组条件', condSay: '满足这组条件', condWhole: true, condNoun: false }); }
			else if(c.parts.length){ const p = atomPhrase(c.parts[0].spec, techOptions); if(p.clause && !p.noun){ Object.assign(w, { cond: p.text, condSay: p.text, condWhole: true, condNoun: false }); } }
			if(r.parts.length && !isSingle(r)){ Object.assign(w, { result: '这组结果', resultSay: '这组结果', resultNoun: false }); }
			else if(r.parts.length){ const p = atomPhrase(r.parts[0].spec, techOptions); if(p.clause && !p.noun){ Object.assign(w, { result: p.text, resultSay: p.text, resultNoun: false }); } }
		}
		out[st.id || `s${i + 1}`] = w;
	});
	return out;
}
// 两版差在哪:条件 / 结果有几条的、选项表里才有说法的,按这里的说法写
export function changesOf(prev, next, techOptions){
	if(!prev || !next){ return []; }
	const base = claimChangesText(prev, next, techOptions);
	const out = [];
	[['cond', '条件'], ['result', '结果']].forEach(([role, zh])=>{
		const a = groupTitle(readGroup(prev, role), techOptions) || '—'; const b = groupTitle(readGroup(next, role), techOptions) || '—';
		if(a !== b){ out.push(`${zh} ${a} → ${b}`); }
	});
	const rest = base.filter((x)=>!/^(条件|结果) /.test(x) && !(out.length && x === '命题文件里改了别的'));
	const at = rest.findIndex((x)=>!/^问法 /.test(x));
	return at < 0 ? rest.concat(out) : rest.slice(0, at).concat(out, rest.slice(at));
}

// ── 线索:这一条是不是从「差别最大」里挑出来的 ──
//   写进命题的说明(description,随命题文件与指纹走):挑的时候看的是哪几个人、一共比了几项、校正后的 p。
//   用来判断「先写定再验 / 换了一批人验 / 事后」:与现在的样本有没有重叠是当场算的,之后改了样本也对得上
const CLUE_RE = /^〔线索·(条件|结果)〕(名人库 (.+?) 级第 (\d+)–(\d+) 人|我的命盘 (\d+) 张)里比了 (\d+) 项挑出来的，校正后 p = (.+)$/;
export function readClues(claim){
	return `${(claim && claim.description) || ''}`.split('\n').map((ln)=>CLUE_RE.exec(ln)).filter(Boolean).map((m)=>({ role: m[1] === '条件' ? 'cond' : 'result', mine: m[4] === undefined, level: m[3] || '', from: Number(m[4]) || 0, to: Number(m[5]) || 0, n: Number(m[6]) || 0, compared: Number(m[7]) || 0, q: m[8], text: m[0] }));
}
export function withClue(claim, role, clue){
	const tag = `〔线索·${role === 'cond' ? '条件' : '结果'}〕`;
	const rest = `${(claim && claim.description) || ''}`.split('\n').filter((x)=>x && x.indexOf(tag) !== 0);
	if(clue){ rest.push(`${tag}${clue.mine ? `我的命盘 ${clue.n} 张` : `名人库 ${clue.level} 级第 ${clue.from}–${clue.to} 人`}里比了 ${clue.compared} 项挑出来的，校正后 p = ${clue.q}`); }
	const next = { ...claim };
	if(rest.length){ next.description = rest.join('\n'); }else{ delete next.description; }
	return next;
}
export const levelOf = (cases)=>(((cases && cases.celebrities && cases.celebrities.rodden) || []).join(' / ') || '全部');
// 现在这批人与挑它时看的那批有没有重叠:'none' 没挑过 | 'fresh' 换了一批人 | 'same' 就在那批人里(事后)
export function clueStatus(claim){
	const clues = readClues(claim);
	if(!clues.length){ return { state: 'none', clues }; }
	const cs = (claim && claim.cases) || {};
	const over = clues.some((c)=>{
		if(c.mine || cs.mine){ return !!cs.mine === c.mine; }
		if(!cs.celebrities || !Number.isInteger(cs.limit) || levelOf(cs) !== c.level){ return true; }   // 换了等级 / 没写人数:说不准,按有重叠算
		const a = (Number.isInteger(cs.offset) ? cs.offset : 0) + 1; const b = a + cs.limit - 1;
		return a <= c.to && b >= c.from;
	});
	return { state: over ? 'same' : 'fresh', clues };
}
export { optionOfSpec };
