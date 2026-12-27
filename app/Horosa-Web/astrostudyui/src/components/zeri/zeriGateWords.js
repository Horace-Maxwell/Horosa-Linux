// 行首的连接门徽标与「非」:中文界面写 且 / 或 / 异或 / 非,英文、日文界面写 AND / OR / XOR / NOT(与左下四颗钮同名)。
import React from 'react';
import { JOINER_CN } from '../../divination/zeri/conditionTypes';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { UI_EN, UI_JA } from '../../utils/scriptMode';

const WORDS = { all: 'AND', any: 'OR', xor: 'XOR' };
const useLatin = ()=>{ const m = useUiScriptMode(); return m === UI_EN || m === UI_JA; };

export function GateMark({ joiner = 'all' }){
	const latin = useLatin();
	return <span className="zr-gate">{latin ? WORDS[joiner] : JOINER_CN[joiner]}</span>;
}
export function NotMark(){
	const latin = useLatin();
	return <em className="zr-not">{latin ? 'NOT' : '非'}</em>;
}
