import React from 'react';

// 盘面快照、数法说明这类按行排的文字:一行一块,表格行(「| 宫位 | 二十八宿 |」)一格一段,逐段各换各的语言。
// 不用 <pre>:显示层把 <pre> 里的字当代码,一律不换语言。整段塞进一个文本节点也不行 —— 只要有一行没有译文,整段都不换。
const LINE = { whiteSpace: 'pre-wrap' };
const cells = (line)=>line.split(/(\|)/).filter(Boolean).map((c, i)=><span key={i}>{c}</span>);

// i18nScope:先到哪一处找译法(宿占的快照里单独一个「星」是星宿)
export default function XQSnapshotText({ text, className, i18nScope }){
	return (
		<div className={className} style={LINE} data-horosa-i18n={i18nScope}>
			{`${text || ''}`.split('\n').map((line, i)=><div key={i}>{/^\|.*\|/.test(line) ? cells(line) : line || <br />}</div>)}
		</div>
	);
}
