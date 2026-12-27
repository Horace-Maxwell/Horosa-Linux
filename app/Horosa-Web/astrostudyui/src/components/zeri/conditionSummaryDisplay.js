// 条件摘要的显示口径:中文档用各技法手写的紧凑摘要(逐字不变);英文 / 日文档按字段逐项列(字段名 / 取值各成一段,能逐段换)。
// 紧凑摘要是中文语序拼的(「查找 ☉ 在 ♂ 的 □ 相位」),逐段换日文会留下「在」「的」。
// 只管显示 —— 方案文件、发给后端 / AI 的内容不经这里。
import React from 'react';
import { isUiEnglish, isUiPhraseMode } from '../../utils/uiEnglish';
import * as AstroConst from '../../constants/AstroConst';
import { conditionSummary, conditionFieldSummary } from '../../divination/zeri/conditionGlyph';
import { zeriOptionEn } from '../../divination/zeri/optionEnglish';
import { plainSegs, starWord } from './zeriFieldWords';

function enUi(){
	return isUiPhraseMode();
}
function segsText(segs){
	return segs.map((s)=>(s.glyph && s.title ? s.title : s.text)).join('');
}

// 手写摘要里「名目:取值」的半角标点,上屏时换成中文标点(英文字母、时刻不碰);存方案、发给后端与 AI 的仍是原串
const CN_MARK = { ':': '：', ',': '，', ';': '；' };
const cnMarks = (text)=>(typeof text === 'string' ? text.replace(/([\u3400-\u9fff)）】])([:,;])(?=[^\sA-Za-z:,;]|$)/g, (m, head, mark)=>head + CN_MARK[mark]) : text);

// 天星条件(带星体符号的片段数组;渲染层每段一个节点)
export function displayConditionSegs(leaf){
	return enUi() ? conditionFieldSummary(leaf) : conditionSummary(leaf);
}
export function displayConditionText(leaf){
	return segsText(displayConditionSegs(leaf));
}

// 取值按它所在的那一栏认:单写一个「金」,在「曜」那一栏是金星、在五行那一栏是金。与参数表单的下拉同一套认法
const bareLabel = (label)=>`${label || ''}`.replace(/\s*[（(].*$/, '');
function valueWords(segs, spec, params){
	const fields = (spec && spec.fields) || [];
	const en = isUiEnglish();
	let field = null;
	return segs.map((s, i)=>{
		if(segs[i + 1] && segs[i + 1].text === ': '){
			field = fields.find((f)=>bareLabel(f.label || f.key) === s.text && (typeof f.showIf !== 'function' || f.showIf(params || {}))) || null;
			return s;
		}
		if(s.text === ' · '){ field = null; return s; }
		if(!field || s.glyph || s.text === ': ' || s.text === '/'){ return s; }
		const word = (en && zeriOptionEn(s.text, (field.options || []).map((o)=>o.label), field.label)) || starWord(s.text, field.label);
		return word === s.text ? s : { ...s, text: word };
	});
}

// 按字段列的一条(英文 / 日文):第一段是条件类型的名字
function fieldSegs(school, leaf){
	return plainSegs(valueWords(conditionFieldSummary(leaf, school.types), (school.types || {})[leaf && leaf.type], leaf && leaf.params), leaf && leaf.type);
}

// 各技法工作台(school = { types, leafSummary }):一行文字(最近记录 / 方案列表这类拼进长句的地方)
export function displayLeafSummary(school, leaf){
	if(!enUi()){
		return cnMarks(school.leafSummary(leaf));
	}
	return `${leaf && leaf.negate ? '非 · ' : ''}${segsText(fieldSegs(school, leaf))}`;
}

// 同上,直接放进界面的那几处:每段一个节点。条件名一行、各项设定另起一行(字段名淡一档);
// short = 只写设定不写条件名(「这一刻是」那一格紧挨着「想要的」,名字不必再说一遍)
export function displayLeafNodes(school, leaf, short){
	if(!enUi()){
		return cnMarks(school.leafSummary(leaf));
	}
	const segs = fieldSegs(school, leaf);
	const text = (s)=>(s.glyph && s.title ? s.title : s.text);
	const rest = segs.slice(2);   // 第二段是名字后面的「 · 」
	const items = rest.map((s, i)=><span key={i} className={rest[i + 1] && rest[i + 1].text === ': ' ? 'zr-seg-key' : undefined}>{text(s)}</span>);
	if(short && rest.length){ return <span className="zr-seg-rest is-only">{items}</span>; }
	return <><span>{leaf && leaf.negate ? <span>{'非 · '}</span> : null}<span>{text(segs[0])}</span></span>{rest.length ? <span className="zr-seg-rest">{items}</span> : null}</>;
}

// 天星条件的星体与相位符号(☉ □ ♂):英文 / 日文跟在名字后面,一眼能认;别家没有符号
function ConditionSymbols({ leaf }){
	let segs = [];
	try{ segs = conditionSummary(leaf).filter((s)=>s.glyph); }catch(e){ return null; }
	if(!segs.length){ return null; }
	const asp = segs.filter((s)=>/°$/.test(s.title || ''));
	const rest = segs.filter((s)=>asp.indexOf(s) < 0);
	return <span className="zr-symbols" aria-hidden="true">{[...rest.slice(0, 1), ...asp, ...rest.slice(1)].map((s, i)=><i key={i} style={{ fontFamily: AstroConst.AstroFont }}>{s.text}</i>)}</span>;
}
// 条件行里的一条(节点):中文按各技法的紧凑写法,天星带符号;英文 / 日文逐字段。「非」由调用方另写。
// short = 紧挨着「设定」那一格的「实际」,英文 / 日文只写设定值。用到它的组件都要订任一档切换(useUiScriptMode),否则切了语言还是旧拼法
export function conditionNodes(school, leaf, short){
	const plain = { ...leaf, negate: false };
	const sky = school.key === 'tianxing';
	if(enUi()){ return <>{displayLeafNodes(school, plain, short)}{sky && !short ? <ConditionSymbols leaf={plain} /> : null}</>; }
	if(!sky){ return cnMarks(school.leafSummary(plain)); }
	return conditionSummary(plain).map((s, i)=>(<span key={i} title={s.title || undefined} className={s.glyph ? 'zr-glyph' : undefined} style={s.glyph ? { fontFamily: AstroConst.AstroFont } : undefined}>{s.text}</span>));
}
// 一行字(方案说明 / 最近记录)
export function conditionText(school, leaf){
	return displayLeafSummary(school, leaf);
}
