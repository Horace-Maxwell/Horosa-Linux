// 风水右栏的几种小件:卡片(标题 + 内容)、一行键值、说明、引文。左对齐、不套框;
// 行可以挂在某一宫上(gong):指到它,盘上那一格跟着亮,点它就转到那一宫。
import React from 'react';
import { pressable } from '../../../utils/pressable';
import { isUiPhraseMode, useUiScriptMode } from '../../../utils/uiEnglish';
import { SCRIPT_KEEP_CLASS, UI_JA, currentScriptMode, toDisplayScript } from '../../../utils/scriptMode';
import { renderInlineBold, deepInlineBold } from '../fengshuiRichText';
import { YANGZHAI_30_NOTE } from '../fengshuiDuanyuData';

export const LinkContext = React.createContext({ gong: 0, hover: 0, onGong: null, onHover: null });

// 条文数据里给开发看的字眼不上屏(快照与导出照旧读原文)
const WHOLE = {
	[YANGZHAI_30_NOTE]: '三十则全录，按篇内先后编号。',
	'大游年翻卦变爻法生成；门主灶三要(3.9)/九星配六事(3.10)/静动变化宅(3.8)': '八方的星由伏位卦逐爻翻变得出。进深只作分类，八方仍按静宅一张盘看。',
	'先后天位字节级确定；天劫=向左前·地刑=向右前(几何)；宾/客/辅/正窍 依龙门八局图(门派)': '先天位、后天位由坐山直接定；天劫在向首左前，地刑在向首右前；宾、客、辅、正窍各家取法不一，这里依龙门八局图。',
	'辅星翻卦(与八宅大游年同源)；来水宜贪巨武辅(吉星)方、去水宜禄文廉破(凶星)方': '翻卦的法子与八宅大游年同出一源：贪、巨、武、辅四吉星方宜来水，禄、文、廉、破四凶星方宜去水。',
	'未设大门之卦——本档以门向定宅，请先在左栏设「门卦」': '三元阳宅看大门开在哪一卦来定宅，大门还没选。',
	'🔴逐卦卦运须按实体三元易盘(门派秘授)；本盘卦运=结构推定(框架)。零正收山出煞按元运可靠；识卦(6.7)确定。': '每一卦的卦运，各家易盘刻得不一样。这里由卦的结构推出；手上有易盘的，可以在「更多」里改成照易盘填。正神、零神只随元运，不受影响。',
	'🔴逐卦卦运须按实体三元易盘(门派秘授)；本盘卦运=用户输入。零正收山出煞按元运可靠；识卦(6.7)确定。': '每一卦的卦运，各家易盘刻得不一样。这里用的是你照易盘填的数。正神、零神只随元运，不受影响。',
};
// 只改中文说法的几句(英文 / 日文照原句的译文)
const PART = [
	['未录八方实况——收山出煞须以形势实况判定', '八方还没填：收山出煞要看实地哪方见山、哪方见水'],
	['未录八方环境——合局/反局须以形势实况判定', '八方还没填：合局反局要看实地哪方满、哪方空'],
	['本库检索只认赋文自身写出的星名与卦名。没有标出星名、卦名的条目，是原文本就未写（多为总纲、体用、形势之论），不是漏标。', '这里只按赋文自己写出的星名、卦名去配。没标星名、卦名的几条，是原文本来没写，多是讲总纲、体用和形势的。'],
	['判据传本未载（原文指向另册列表）', '怎么判，传本没有写（原文说见另一册的表）'],
	['本页现有算法即此一路', '本页就照这一路排'],
	['本档游年只作断时日之用，不据以定宅吉凶', '这一种游年只用来断时日，不拿来定宅的吉凶'],
	['古籍未列此组合，不臆断', '书里没列这一组，不下断语'],
	['本页两说并陈——格局仍按飞星本判，此处只出环境合参之结论。', '这里两说都列：格局照飞星来断，这一条只说合上环境之后怎样。'],
	['本档与「坐山起伏位」为两路口径，不可混算', '这一派与「坐山起伏位」是两条路子，不能混着算'],
	['本册只述其名而未收全文，故本库不含《飞星赋》；需用者请另据所宗善本自校', '这里没有收《飞星赋》的全文'],
	['与沈氏玄空三盘飞星为并行两派，口径不同不可混算', '与沈氏玄空的三盘飞星是并行的两派，不能混着算'],
	['故本器以实算三校为准，罗盘标注仅供对照', '所以这里以三步实算为准，罗盘上的标注只供对照'],
	['爻序约定：本器「抽第 n 爻」＝自初爻起数、该爻阴阳互换', '爻怎么数：这里「抽第 n 爻」从初爻数起，把那一爻阴阳互换'],
	['差异出在爻序称法，非判据不同 —— 按原书图示核对时请留意', '差别只在爻的叫法，算法是一样的，照原书的图核对时留意'],
	['但未给出判据，故本模块不作自动判定', '但没写怎么判，所以这里不自动判'],
	['本表为「向＝帝旺（正旺向一路）」之十三情况；他向法之十三情况传本未载，故不列', '这张表只管向在帝旺的正旺向一路；别的向法，书里没有列出十三种情况'],
	['为传本原例逐字；其余三局按各局长生环旋转填字，断语结构与用字规则一同', '是书中的原例；其余三局按各自的长生环照样推出'],
	['传本原例（逐字）', '书中原例'], ['按本局长生环旋转填字', '按本局的长生环推出'],
	['山龙水龙口径多处相反（五星吉凶、穴后高低、开面判据），不可互相套用', '山龙与水龙多处相反（五星吉凶、穴后高低、怎样算开面），不能互相套用'],
	['断诀依过路阴阳传本逐字保全；本库只作断语查检，得位／失位之判定仍按', '断诀照过路阴阳的传本逐字收录；得位、失位仍按'], ['六七八九要水」本法', '六七八九要水」来判'],
	['逐山配星之全表古籍此处未随文列出，故本盘不臆造映射，只列九星之名与用法；需逐山取用者请按所宗罗盘之地母翻卦层自校', '每座山配哪颗星，书里没有随文列出，这里只列九星之名与用法；要逐山取用的，请照自己罗盘上的地母翻卦层'],
	['（逐向忌方之具体判定见三合派「黄泉八煞」卡，本层只作盘面标示。）', '（每个向忌哪一方，看三合水法里的「黄泉八煞」。）'],
	['九纲口径：龙穴砂水向 + 明堂龙虎水口太极；砂受龙格调制、入首定真假龙、朝山权重低于龙穴（古籍权重规则，非线性叠加）', '九纲：龙、穴、砂、水、向，加上明堂、龙虎、水口、太极。砂随龙格看高低，入首定龙的真假，朝山的分量低于龙穴'],
	['本页不自造规则 —— 请按所宗年家神煞表登记其宫位后再判', '请照你用的年家神煞表填上宫位再判'],
	['本页不自造规则 —— 请按所宗表登记其宫位后再判', '请照你用的表填上宫位再判'],
	['年代久远后应重新取值；本模块不做逐年外推（外推模型古籍未载，亦非本模块所长）', '隔的年头久了要重新查，这里不往后推算'],
	['实况登记不足，无法判定应采何法——请补登记', '还判不出该用哪一法，请补填'], ['项煞在册', '项煞'],
	['所登记之宫', '填的那一宫'], ['所登记之神', '填的那位神'], ['所登记', '填的'],
];
const HAN = '\u4e00-\u9fff';
const MARKS = /(?:🔴|🛰️|🛰|⚠️|⚠)\s*/g, NUMS = /[（(]\d+(?:\.\d+)+[）)]/g;
// 数据里混着半角逗号、分号、括号:中文界面一律写成全角
const WIDE = [
	[new RegExp(`\\(([^()]*[${HAN}][^()]*)\\)`, 'g'), '（$1）'], [new RegExp(`\\(([^()]*[${HAN}][^()]*)\\)`, 'g'), '（$1）'],
	[new RegExp(`([${HAN}）])\\(([+-]?\\d+)\\)`, 'g'), '$1（$2）'],
	[new RegExp(`([${HAN}）」》°\\d]),(?=[${HAN}（「《])`, 'g'), '$1，'], [new RegExp(`([${HAN}）」》°\\d]);(?=[${HAN}（「《\\d])`, 'g'), '$1；'],
	[new RegExp(`([${HAN}）」》]):(?=[${HAN}（「《])`, 'g'), '$1：'],
	// 坤（西南）（绝命）:卦、方、星连着三层,说方位与星就够了
	[/[坎艮震巽离坤兑乾]（([东南西北]{1,2})）（([^（）]{2})）/g, '$1（$2）'],
	[/坐凶（([东南西北]{1,2}（[^（）]{2}）)）向吉、火口朝/g, '坐凶方$1，灶口朝吉方'],
	// 子（坎（北））:括号套括号,里层并成一句
	[/（([坎艮震巽离坤兑乾])（([东南西北]{1,2})））/g, '（$1，$2）'],
];
// 英文 / 日文:对照表按原文登记。整段先查;查不到就按句号、分号拆开逐句查(几句话是代码拼起来的,整段不在表里),再去掉记号
const CJK = /[\u4e00-\u9fff]/, KANA = /[\u3040-\u30ff]/;
// 日文里汉字也是正文,光看有没有假名分不出「只译了半句」:原句里哪一截换字之后照样整截留在译文里,就算没译全。
// 只由方位、卦、干支、五行、衰旺凑成的一截(巽東南（死気）)本来就写汉字,不算
const NAMES_ONLY = /[\s\d()（）、·/＝=\-–—「」【】东南西北中乾坤震巽坎离艮兑子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸金木水火土山向坐砂龙卦宫运元年月日时气死生旺衰退正零神星一二三四五六七八九十白黑碧绿黄赤紫]/g;
const halfDone = (raw, r)=>raw.split(/[，；。：]|——/).some((c)=>{ if(c.replace(NAMES_ONLY, '').length < 4){ return false; } const d = toDisplayScript(c, 'fengshui'); return !KANA.test(d) && r.indexOf(d) >= 0; });
// 英文里「卦 (方位) (星)」三层括号同样收成一层;套着的括号译完偶尔剩一个全角的右半边,先换过来
const LAYERS = [[/([A-Za-z)])）/g, '$1)'], [/\([A-Z][a-z]+ \(([NSEW]{1,2})\) \(([^()]+)\)\)/g, '($1, $2)'], [/\((Kan|Gen|Zhen|Xun|Li|Kun|Dui|Qian) \(([A-Za-z]+)\)\)/g, '($1, $2)'], [/\b(?:Kan|Gen|Zhen|Xun|Li|Kun|Dui|Qian) \(([NSEW]{1,2})\) \(([^()]+)\)/g, '$1 ($2)']];
// 日文同理:半角括号换全角,「坤（南西）（絶命）」说方位与星就够了
const JA_LAYERS = [
	[/\(([^()]*[\u3040-\u30ff\u4e00-\u9fff][^()]*)\)/g, '（$1）'], [/\(([^()]*[\u3040-\u30ff\u4e00-\u9fff][^()]*)\)/g, '（$1）'],
	[/[坎艮震巽離坤兌兑乾]（([東南西北]{1,2})）（([^（）]{2})）/g, '$1（$2）'], [/（([坎艮震巽離坤兌兑乾])（([東南西北]{1,2})））/g, '（$1・$2）'],
	[/^[坎艮震巽離坤兌兑乾]に開門するのがよい（([東南西北]{1,2})）（([^（）]{2})）/, '$1（$2）に開門するのがよい'], [/凶に坐し（([東南西北]{1,2}（[^（）]{2}）)）吉に向く/, '凶方の$1に坐し、吉に向く'],
];
const oneLayer = (t)=>(currentScriptMode() === UI_JA ? JA_LAYERS : LAYERS).reduce((n, [re, to])=>n.replace(re, to), t);
const said = (t)=>{ const r = toDisplayScript(t, 'fengshui'); return { r: oneLayer(r), ok: KANA.test(r) ? !halfDone(t, r) : (!CJK.test(r) || (currentScriptMode() === UI_JA && !t.replace(NAMES_ONLY, ''))) }; };
// 数据里几种固定的拼法:「名目——断语」「名目：断语」「断语（分数 / 注）」「甲、乙、丙」。整句查不到时拆开各查,全都查到才算数
const JA_PLAIN = /[的了这没把么们还给从哪怎]/;
const pieceOf = (t, depth = 0)=>{
	const w = said(t);
	if(w.ok){ return { t: w.r, ok: true }; }
	const ja = currentScriptMode() === UI_JA;
	// 日文里本来就只写汉字的短名目(秀龍、漏道),换过字形即是译文
	if(ja && depth && t.length <= 8 && !JA_PLAIN.test(t) && !/[，。；：（]/.test(t)){ return { t: w.r, ok: true }; }
	if(depth > 4){ return { t, ok: false }; }
	const sub = (x)=>(CJK.test(x) ? pieceOf(x, depth + 1) : { t: x, ok: true });
	const glue = (list, sep)=>{ const got = list.map(sub); return got.every((g)=>g.ok) ? { t: got.map((g)=>g.t).join(sep), ok: true } : null; };
	const note = t.match(/^(.+)（([+-]?\d+)）$/);
	if(note){ const a = sub(note[1]); if(a.ok){ return { t: ja ? `${a.t}（${note[2]}）` : `${a.t} (${note[2]})`, ok: true }; } }
	for(const [mark, en, jp] of [['——', ': ', '：'], ['；', '; ', '；'], ['：', ': ', '：'], ['、', ', ', '、']]){
		const at = t.indexOf(mark);
		if(at <= 0 || at + mark.length >= t.length){ continue; }
		const list = mark === '；' || mark === '、' ? t.split(mark) : [t.slice(0, at), t.slice(at + mark.length)];
		if(mark === '、' && list.some((x)=>x.length > 12)){ continue; }
		const r = glue(list, ja ? jp : en);
		if(r){ return r; }
	}
	const paren = t.match(/^([^（]+)（(.+)）$/);
	if(paren){ const a = sub(paren[1]), b = sub(paren[2]); if(a.ok && b.ok){ return { t: ja ? `${a.t}（${b.t}）` : oneLayer(`${a.t} (${b.t})`), ok: true }; } }
	return { t, ok: false };
};
function phraseText(raw){
	const strip = (t)=>`${t}`.replace(MARKS, '').replace(NUMS, '');
	if(!CJK.test(raw)){ return raw; }
	const whole = said(raw);
	if(whole.ok){ return strip(whole.r); }
	const ja = currentScriptMode() === UI_JA;
	// 一句:先整句,再照固定拼法拆,再按分号能译几截算几截;句末的句号另记(表里的条目有带有不带)
	const one = (body)=>{
		const no = (body.match(/^\s*\d+\.\s+/) || [''])[0], t = body.slice(no.length), w = pieceOf(t);
		if(w.ok){ return { t: no + w.t.replace(/[.。]$/, ''), ok: true }; }
		const parts = t.split('；');
		const left = (x)=>(ja ? said(x).r : x);   // 查不到译文的一截:日文里也要换过字形,不留简体
		if(parts.length < 2){ return { t: no + left(t), ok: false }; }
		const got = parts.map((x)=>pieceOf(x, 1));
		return { t: no + got.map((g, i)=>(g.ok ? g.t.replace(/[.。]$/, '') : left(parts[i]))).join(ja ? '；' : '; '), ok: got.some((g)=>g.ok) };
	};
	const bits = raw.split('。'), tail = bits[bits.length - 1] === '' ? bits.pop() : null;
	const out = bits.map(one);
	if(!out.some((b)=>b.ok)){ return strip(raw) === raw ? raw : strip(whole.r); }
	const end = ja ? '。' : '.';
	return strip(out.map((b)=>b.t).join(ja ? end : `${end} `) + (tail === null ? '' : end)).trim();
}
export function plainText(raw){
	if(typeof raw !== 'string' || !raw){ return raw; }
	if(!WHOLE[raw] && isUiPhraseMode()){ return phraseText(raw); }
	return plainZh(raw);
}
// 中文说法本身(导出恒用这一份,不看界面语言)
export function plainZh(raw){
	if(WHOLE[raw]){ return WHOLE[raw]; }
	const said = PART.reduce((t, [a, b])=>(t.indexOf(a) >= 0 ? t.split(a).join(b) : t), raw);
	return WIDE.reduce((t, [re, to])=>t.replace(re, to), said)
		.replace(MARKS, '')
		.replace(NUMS, '')
		.replace(/本模块/g, '本页')
		.replace(/未登记/g, '还没填')
		.replace(/左栏/g, '左边')
		.replace(/（见上卡）/g, '');
}
// 写上屏的一段字。日文里换好的整段标成照原样:日文正文也有汉字,页面那一层会当成没换过的再换一遍,字就串了(机 → 洗濯機)。
// 换语言时外面这一层跟着有无,节点整个重来,不留旧字
export function shownText(raw, key){
	const t = plainText(raw);
	if(typeof raw !== 'string' || t === raw || WHOLE[raw] || currentScriptMode() !== UI_JA){ return renderInlineBold(t, key); }   // WHOLE 给的是改写过的中文,照旧交给页面那一层译
	return <span key={key} className={SCRIPT_KEEP_CLASS}>{renderInlineBold(t, key, true)}</span>;
}
// 两句之间补什么:前一句没有句末标点而后一句是长句,补句点(日文补「。」);都是短项,用间隔号
const gapOf = (a, b)=>(/[。；：，、:;,.]\s*$/.test(a) ? ' ' : (b.length > 14 ? (currentScriptMode() === UI_JA ? '。' : '. ') : ' · '));
function plainDeep(node){
	if(typeof node === 'string'){
		// 几句话用全角空格隔开的:英文 / 日文各句分开放,各自去对照表里查
		const parts = node.split('　');
		if(parts.length > 1 && isUiPhraseMode()){ return parts.map((t, i)=><span key={i}>{i ? gapOf(parts[i - 1], t) : ''}{shownText(t, `s${i}`)}</span>); }
		return parts.length > 1 ? parts.map(plainText).join('　') : shownText(node, 't');
	}
	if(Array.isArray(node)){ return node.map((n, i)=>(typeof n === 'string' ? <React.Fragment key={`p${i}`}>{plainDeep(n)}</React.Fragment> : plainDeep(n))); }
	if(React.isValidElement(node) && node.props && node.props.className === SCRIPT_KEEP_CLASS){ return node; }
	if(React.isValidElement(node) && node.props && node.props.children !== undefined && typeof node.props.children !== 'function' && (typeof node.type === 'string' || node.type === FsNote || node.type === React.Fragment)){   // 说明条在卡片里(可能还隔着片段):先换整句,再切粗体
		const kids = plainDeep(node.props.children);
		return Array.isArray(kids) ? React.cloneElement(node, undefined, ...kids) : React.cloneElement(node, undefined, kids);
	}
	return node;
}
const rich = (node, key)=>deepInlineBold(plainDeep(node), key);

// 英文按译出来的长短算:键值合起来一行放不下(约四十个字母)就换行宽排
const isLong = (k, v)=>{
	if(!isUiPhraseMode()){ return v.length > LONG; }
	const shown = `${plainText(v)}`, cjk = CJK.test(shown) || KANA.test(shown);
	return cjk ? shown.length > LONG : shown.length + `${plainText(typeof k === 'string' ? k : '')}`.length > 40;
};
const LONG = 17;   // 值超过这么多字就换到键的下一行、整栏宽排;吉凶的颜色这时落在键上,整段红字绿字没法读
export function FsRow({ k, v, jx, gong, i18n }){
	const link = React.useContext(LinkContext);
	const key = typeof k === 'string' ? k.replace(/^　+/, '') : k;
	const sub = typeof k === 'string' && k !== key;
	const long = typeof v === 'string' ? isLong(key, v) : React.isValidElement(v) || Array.isArray(v);
	const linked = !!(gong && link.onGong);
	const cls = ['fsd-row', long ? 'is-long' : '', sub ? 'is-sub' : '', linked ? 'is-linked' : '',
		linked && link.hover === gong ? 'is-hover' : '', linked && link.gong === gong ? 'is-picked' : ''].filter(Boolean).join(' ');
	const live = linked ? { ...pressable(()=>link.onGong(gong)), onMouseEnter: ()=>link.onHover && link.onHover(gong), onMouseLeave: ()=>link.onHover && link.onHover(0) } : {};
	const tone = jx === 'good' ? ' is-good' : (jx === 'bad' ? ' is-bad' : '');
	return (
		<div className={cls} data-horosa-i18n={i18n} {...live}>
			<span className={`fsd-row-k${long ? tone : ''}`}>{shownText(key, 'k')}</span>
			<div className={`fsd-row-v${long ? '' : tone}`}>{rich(v, 'v')}</div>
		</div>
	);
}
export function FsCard({ title, children }){
	return (
		<section className="fsd-card">
			<h4 className="fsd-card-title">{shownText(title, 'h')}</h4>
			{rich(children, 'card')}
		</section>
	);
}
export function FsNote({ children }){
	return <div className="fsd-note">{rich(children, 'note')}</div>;
}
// 古籍原句:原文照登不改字;英文 / 日文界面下面另附译文(有译文才附)
export function FsQuote({ text, src, title }){
	useUiScriptMode();
	const { r: other, ok } = isUiPhraseMode() ? said(text) : { r: '', ok: false };
	return (
		<figure className="fsd-quote">
			{title ? <h5>{title}</h5> : null}
			<blockquote className={SCRIPT_KEEP_CLASS}>{text}</blockquote>
			{ok && other !== text ? <p className={currentScriptMode() === UI_JA ? SCRIPT_KEEP_CLASS : undefined}>{other}</p> : null}
			{src ? <figcaption>{src}</figcaption> : null}
		</figure>
	);
}

// 三个页签的归类:卡片 / 说明带 tab,没带的归「全盘」。把一棵片段树摊平成顶层条目再分
export function splitReading(tree){
	const out = { all: [], basis: [] };
	const walk = (n, tab)=>{
		if(n === null || n === undefined || typeof n === 'boolean' || n === ''){ return; }
		if(Array.isArray(n)){ n.forEach((x)=>walk(x, tab)); return; }
		if(React.isValidElement(n) && n.type === React.Fragment){ walk(n.props.children, tab); return; }
		const to = (React.isValidElement(n) && n.props && n.props.tab) || tab;
		out[to === 'basis' ? 'basis' : 'all'].push(n);
	};
	walk(tree, 'all');
	const keyed = (list)=>list.map((n, i)=>(React.isValidElement(n) ? React.cloneElement(n, { key: `r${i}-${n.key || ''}` }) : n));
	return { all: keyed(out.all), basis: keyed(out.basis) };
}

export const card = (title, children, tab)=><FsCard key={typeof title === 'string' ? title : undefined} title={title} tab={tab}>{children}</FsCard>;
export const row = (k, v, jx, rk, i18n, gong)=><FsRow key={rk || k} k={k} v={v} jx={jx} i18n={i18n} gong={gong} />;
export const note = (text, tab, key)=>(text ? <FsNote key={key} tab={tab}>{text}</FsNote> : null);
export const quote = (text, src, tab, key, title)=><FsQuote key={key || text} text={text} src={src} tab={tab} title={title} />;
export const readingUi = { card, row, note, quote };
