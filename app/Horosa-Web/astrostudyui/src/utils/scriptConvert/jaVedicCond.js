// 印占瑜伽成立条件(后端按规则表逐条拼出的中文条件式)→ 日文。文法与英文的 enVedicCond.js 同:
//   式 = 项(,且 项)* | 项(,或 项)*;项 = (式) | 非 项 | 一条子句。有一条子句认不出就整式不译(返回 undefined,交给逐段)。
// 日文把条件的动词放在句尾,所以每条子句自成「〜にある」,再用「かつ / または」相连;「非」接成「〜ではない」。
const PLANET = { 太阳: '太陽', 月亮: '月', 火星: '火星', 水星: '水星', 木星: '木星', 金星: '金星', 土星: '土星', 罗睺: 'ラーフ', 计都: 'ケートゥ', 上升: 'ラグナ' };
const SIGN = { 白羊: '牡羊座', 金牛: '牡牛座', 双子: '双子座', 巨蟹: '蟹座', 狮子: '獅子座', 处女: '乙女座', 天秤: '天秤座', 天蝎: '蠍座', 射手: '射手座', 摩羯: '山羊座', 水瓶: '水瓶座', 双鱼: '魚座' };
const MODALITY = { 活动座: '活動サイン', 固定座: '不動サイン', 双体座: '柔軟サイン' };
const HAS = Object.prototype.hasOwnProperty;

function point(s){
	const v = s.trim();
	if(HAS.call(PLANET, v)){ return PLANET[v]; }
	let m = v.match(/^第?(\d+)宫主$/);
	if(m){ return `第${m[1]}ハウス支配星`; }
	m = v.match(/^(\d+)宫$/);
	if(m){ return `第${m[1]}ハウス`; }
	m = v.match(/^(.+)的星主$/);
	if(m){ const p = point(m[1]); return p && `${p}のディスポジター`; }
	return undefined;
}
function points(s){
	const list = s.split('、').map(point);
	return list.some((p)=>p === undefined) ? undefined : list.join('・');
}
const houses = (s)=>(/^\d+(、\d+)*$/.test(s) ? `第${s}ハウス` : undefined);
function signs(s){
	if(HAS.call(MODALITY, s)){ return MODALITY[s]; }
	const list = s.split('或').map((x)=>SIGN[x.replace(/座$/, '')]);
	return list.some((x)=>!x) ? undefined : list.join('か');
}
const stars = (word, n)=>`${word === '恰有' ? 'ちょうど' : '少なくとも'}${n}天体がある`;
// [句式, 出日文的函数];写得具体的在前(次序同英文)
const CLAUSES = [
	[/^第(\d+)宫主(.+)$/, (m)=>{ const p = HAS.call(PLANET, m[2]) && PLANET[m[2]]; return p && `第${m[1]}ハウス支配星（${p}）`; }],
	[/^昼生$/, ()=>'昼生まれ'],
	[/^夜生$/, ()=>'夜生まれ'],
	[/^七曜共占(\d+)座$/, (m)=>`七天体が合わせて${m[1]}サインを占める`],
	[/^七曜不入([\d、]+)宫$/, (m)=>{ const h = houses(m[1]); return h && `七天体が${h}に入らない`; }],
	[/^七曜不入(.+)$/, (m)=>{ const s = signs(m[1]); return s && `七天体が${s}に入らない`; }],
	[/^([\d、]+)宫各(恰有|至少有)(\d+)星$/, (m)=>{ const h = houses(m[1]); return h && `${h}にそれぞれ${stars(m[2], m[3])}`; }],
	[/^([\d、]+)宫(恰有|至少有)(\d+)星$/, (m)=>{ const h = houses(m[1]); return h && `${h}に${stars(m[2], m[3])}`; }],
	[/^(.+)之一在(.+)起第([\d、]+)宫$/, (m)=>{ const p = points(m[1]); const b = point(m[2]); const h = houses(m[3]); return p && b && h && `${p}のいずれかが${b}から数えて${h}にある`; }],
	[/^(.+?)在(.+)起第([\d、]+)宫$/, (m)=>{ const p = point(m[1]); const b = point(m[2]); const h = houses(m[3]); return p && b && h && `${p}が${b}から数えて${h}にある`; }],
	[/^(.+?)在(.+)的角宫$/, (m)=>{ const p = point(m[1]); const b = point(m[2]); return p && b && `${p}が${b}から見てケンドラにある`; }],
	[/^(.+?)与(.+)同座$/, (m)=>{ const p = point(m[1]); const b = point(m[2]); return p && b && `${p}と${b}が同じサインにある`; }],
	[/^(.+)在角宫$/, (m)=>{ const p = point(m[1]); return p && `${p}がケンドラにある`; }],
	[/^(.+)在([奇偶])座$/, (m)=>{ const p = point(m[1]); return p && `${p}が${m[2] === '奇' ? '奇数' : '偶数'}サインにある`; }],
	[/^(.+)在([\d、]+)宫$/, (m)=>{ const p = point(m[1]); const h = houses(m[2]); return p && h && `${p}が${h}にある`; }],
	[/^(.+)入旺$/, (m)=>{ const p = point(m[1]); return p && `${p}が高揚する`; }],
	[/^(.+?)照(.+)$/, (m)=>{ const p = point(m[1]); const b = point(m[2]); return p && b && `${p}が${b}にアスペクトする`; }],
	[/^(.+?)在(.+)$/, (m)=>{ const p = point(m[1]); const s = signs(m[2]); return p && s && `${p}が${s}にある`; }],
];
function clause(s){
	for(let i = 0; i < CLAUSES.length; i += 1){
		const m = s.match(CLAUSES[i][0]);
		const out = m ? CLAUSES[i][1](m) : undefined;
		if(out){ return out; }
	}
	return undefined;
}
// 最外层按「,且 / ,或」切开(括号里的不切)
function splitTop(s){
	const parts = []; const joints = [];
	let depth = 0; let from = 0;
	for(let i = 0; i < s.length; i += 1){
		if(s[i] === '('){ depth += 1; }
		else if(s[i] === ')'){ depth -= 1; if(depth < 0){ return null; } }
		else if(depth === 0 && /^[,，][且或]/.test(s.slice(i, i + 2))){ parts.push(s.slice(from, i)); joints.push(s[i + 1]); from = i + 2; i += 1; }
	}
	if(depth !== 0){ return null; }
	parts.push(s.slice(from));
	return { parts, joints };
}
function expr(s){
	const cut = splitTop(s.trim());
	if(!cut){ return undefined; }
	const out = [];
	for(let i = 0; i < cut.parts.length; i += 1){
		const t = term(cut.parts[i].trim());
		if(t === undefined){ return undefined; }
		out.push(i ? `、${cut.joints[i - 1] === '且' ? 'かつ' : 'または'}${t}` : t);
	}
	return out.join('');
}
function term(s){
	if(/^非 ?/.test(s)){ const t = term(s.replace(/^非 ?/, '')); return t && `${/^（.*）$/.test(t) ? t : `「${t}」`}ではない`; }
	if(/^\(/.test(s) && /\)$/.test(s)){ const t = expr(s.slice(1, -1)); return t && `（${t}）`; }
	return clause(s);
}
export function vedicCondJa(text){ return expr(`${text}`) || undefined; }
