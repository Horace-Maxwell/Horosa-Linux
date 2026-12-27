import React from 'react';
import { SCRIPT_KEEP_CLASS, toDisplayPattern } from '../../utils/scriptMode';
import { isUiPhraseMode, useUiScriptMode } from '../../utils/uiEnglish';

// 一句话里嵌着几个星体符号的说明行(「A 自 B 传光予 C」):英文 / 日文语序与中文不同,一段一段换拼不成句。
// 这里整句(符号处写 {0} {1} …)先换成当前界面语言,再把符号放回各自的位置;简繁界面照 children 原样画。
// text = 带占位的中文整句(对照表里要有这一句);parts = 各占位处要放的内容。
export default function GlyphLine({ text, parts, scope, children }){
	useUiScriptMode();
	const shown = isUiPhraseMode() ? toDisplayPattern(text, scope) : '';
	const bits = shown ? shown.split(/\{(\d)\}/) : [];
	// 缺一个占位就等于丢了一颗星:宁可照中文原句画
	if(bits.filter((_, i)=>i % 2).length < parts.length){ return children; }
	return (
		<span className={SCRIPT_KEEP_CLASS}>
			{bits.map((b, i)=>(i % 2 ? <React.Fragment key={i}>{parts[Number(b)]}</React.Fragment> : b))}
		</span>
	);
}
