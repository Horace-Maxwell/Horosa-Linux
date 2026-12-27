import React, { useMemo, useRef } from 'react';
import * as ReactQuillModule from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { toDisplayScript } from '../utils/scriptMode';
import { useUiScriptMode } from '../utils/uiEnglish';
import { cleanNoteHtml } from '../utils/noteHtml';
import styles from '../css/styles.less';
import './RichEditor.less';

// 🔒 react-quill 1.3.5 是 CJS 老包;prod 构建 default interop 可能解析成 undefined →
//   <ReactQuill/> 报 "Element type is invalid: got undefined"。取 default||本体,两种 interop 都稳。
const ReactQuill = (ReactQuillModule && ReactQuillModule.default) || ReactQuillModule;

// 编辑器自带的字(字号档、链接气泡)写死在它的样式里、只有英文:换成当前界面语言,经样式变量交给 RichEditor.less
const WORDS = { normal: '正文', h1: '大标题', h2: '中标题', h3: '小标题', visit: '链接：', enter: '填链接：', edit: '修改', remove: '去掉', save: '确定' };

export default function RichEditor({ height, readOnly, value, placeholder, onChange }){
	useUiScriptMode();
	// 外面给的正文先洗过再进编辑器;编辑器自己刚吐出来的那一份原样交回(再洗一遍字面会变,光标就跳了)
	const own = useRef(null);
	const shown = useMemo(()=>(value && value === own.current ? value : cleanNoteHtml(value)), [value]);
	const vars = {};
	Object.keys(WORDS).forEach((k)=>{ vars[`--re-${k}`] = JSON.stringify(toDisplayScript(WORDS[k], 'richeditor')); });
	// 外框一圈主题边线;工具条与正文上下排,正文占满剩下的高度、自己滚(此前外框是 3px 立体凹边、正文高 = 外框高 − 20,
	// 没扣掉 42px 的工具条 → 正文溢出外框,下面多出一个空框;工具条边线是写死的浅灰,暗色下很扎眼)
	return (
		<div className={`horosa-rich-editor ${styles.scrollbar}`} style={{ height: height || 400, ...vars }}>
			<ReactQuill
				theme="snow"
				readOnly={!!readOnly}
				placeholder={placeholder ? toDisplayScript(placeholder) : placeholder}
				value={shown}
				onChange={(val)=>{ own.current = val; if(onChange){ onChange(val); } }}
			/>
		</div>
	);
}
