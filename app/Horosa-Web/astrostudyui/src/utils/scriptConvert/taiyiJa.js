// 太乙「处境」与「五将发不发」的日文:谁提挟谁、谁关谁是主客诸将任意相配的,逐条收不全,按句式译。
// 囚 / 掩 / 迫 / 击 / 格 / 对 本身就是术语,照汉字写;认不出的句式返回 undefined,走原来的路。
const W = '(?:文昌|始击|[主客][大参]将)';
const T2S = { 擊: '击', 參: '参', 將: '将', 對: '对', 內: '内', 宮: '宫', 關: '关', 與: '与', 挾: '挟', 發: '发', 門: '门', 無: '无' };
const s2 = (t)=>Array.from(t).map((c)=>T2S[c] || c).join('');
const DO = { 提: 'を提す', 挟: 'を挟む' };
const both = (t)=>t.replace(/与/g, 'と');

export function taiyiPlaceJa(source, kanji){
	const t = s2(source);
	let m = t.match(new RegExp(`^(${W})与太乙([提挟])(${W})$`));
	if(m){ return `${kanji(m[1])}と太乙が${kanji(m[3])}${DO[m[2]]}`; }
	m = t.match(new RegExp(`^(${W}(?:[、与]${W})*)([提挟])太乙$`));
	if(m){ return `${both(kanji(m[1]))}が太乙${DO[m[2]]}`.replace(/與/g, 'と'); }
	m = t.match(new RegExp(`^(${W})关(${W})$`));
	if(m){ return `${kanji(m[1])}と${kanji(m[2])}が同宮（関）`; }
	m = t.match(new RegExp(`^(${W})与(${W})$`));
	if(m){ return `${kanji(m[1])}と${kanji(m[2])}`; }
	return new RegExp(`^${W}(?:[囚掩格对]|[外内][宫辰][击迫])$`).test(t) ? kanji(source) : undefined;
}
// 「文昌、主大将与主参将提太乙」这类一项里自带「、」:单段认不出就与后一段并着认
function placesJa(source, kanji){
	const parts = source.split('、');
	const out = [];
	for(let i = 0; i < parts.length; i += 1){
		let j = i;
		let r = taiyiPlaceJa(parts[i], kanji);
		while(!r && j + 1 < parts.length){ j += 1; r = taiyiPlaceJa(parts.slice(i, j + 1).join('、'), kanji); }
		if(!r){ return undefined; }
		out.push(r);
		i = j;
	}
	return out.join('、');
}
function deployJa(source, kanji){
	const m = s2(source).match(/^([主客])将(?:(发)|不发[（(](.+)[）)]|[主客]参不出中门，杜塞无门)$/);
	if(!m){ return undefined; }
	if(m[2]){ return `${m[1]}将発す`; }
	if(!m[3]){ return `${m[1]}将・${m[1]}参が中門を出ず、杜塞して門なし`; }
	const why = placesJa(m[3], kanji);
	return why && `${m[1]}将発せず（${why}）`;
}
export function taiyiJa(core, kanji){
	if(!/^(?:文昌|始[击擊]|[主客](?:[大参參])?[将將])/.test(core)){ return undefined; }
	const end = /。$/.test(core) ? '。' : '';
	const body = end ? core.slice(0, -1) : core;
	const parts = body.split('；').map((x)=>deployJa(x, kanji));
	return parts.every(Boolean) ? `${parts.join('；')}${end}` : (end ? undefined : placesJa(body, kanji));
}
