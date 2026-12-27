// 还没有名字时的中栏:上面一行填名字(拆一个名字 / 起一个名字、三个古人名),下面是空的五格图与三才,填了就落在同样的位置。
// 框里的字先留在这里,回车或点按钮才交出去 —— 拼音输入法组字到一半不会被当成名字。
import React, { useState } from 'react';
import { XQButton as Button, XQInput as Input } from '../xq-ui';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { hanOnly, foreignLetters, GE_LABEL } from './core/xingmingEngine';

// 例名跟着界面字形写(点了就照写的填进去)
const EXAMPLES = { hans: ['苏轼', '李清照', '诸葛亮'], hant: ['蘇軾', '李清照', '諸葛亮'] };

function Ge({ k, from, to, side }){
	return (
		<div className={`horosa-xingming-ge is-${k} is-${side}`} style={{ gridColumn: `${from + 1} / ${to + 2}`, '--xgm-span': to - from + 1 }}>
			<div className="horosa-xingming-ge-text"><span className="horosa-xingming-ge-name">{GE_LABEL[k]}</span><strong className="is-none">—</strong></div>
		</div>
	);
}
// 空的五格图:单姓双名的四格(假数 1、姓、名、名)
function BlankFigure(){
	return (
		<>
			<div className="horosa-xingming-figure is-l is-blank" role="group" aria-label="姓名五格图" style={{ gridTemplateColumns: 'repeat(4, var(--xgm-cell))', '--horosa-xingming-glyph': '64px' }}>
				<Ge k="tian" from={0} to={1} side="top" />
				<Ge k="di" from={2} to={3} side="top" />
				{['假数', '姓', '名', '名'].map((n, i)=>(
					<div key={i} className="horosa-xingming-glyph is-jia">
						<span className="horosa-xingming-glyph-char"><i>{i === 0 ? '1' : ''}</i></span>
						<span className="horosa-xingming-glyph-n">{n}</span>
					</div>
				))}
				<Ge k="ren" from={1} to={2} side="low" />
				<Ge k="wai" from={0} to={3} side="low" />
				<Ge k="zong" from={0} to={3} side="sum" />
			</div>
			<div className="horosa-xingming-strip">
				<div className="horosa-xingming-strip-row" role="group" aria-label="三才">
					{['tian', 'ren', 'di'].map((k, i)=>(
						<React.Fragment key={k}>
							{i ? <div className="horosa-xingming-link is-sheng"><span aria-hidden="true" className="horosa-xingming-link-line" /></div> : null}
							<div className="horosa-xingming-seal"><span className="horosa-xingming-seal-ring">—</span><span className="horosa-xingming-seal-label">{GE_LABEL[k]}</span></div>
						</React.Fragment>
					))}
				</div>
			</div>
		</>
	);
}

export default function XingMingHall({ way, onWay, onName, onSurname, maxLength }){
	const mode = useUiScriptMode();
	const [text, setText] = useState('');
	const picking = way === 'qiming';
	const han = hanOnly(text);
	const n = Array.from(han).length;
	const bad = foreignLetters(text).length > 0;
	const ready = !bad && (picking ? n >= 1 && n <= 2 : n >= 2);
	const go = ()=>{ if(ready){ (picking ? onSurname : onName)(text.trim()); } };
	return (
		<div className="horosa-xingming-hall">
			<div className="horosa-xingming-hall-form">
				<div className="xq-hall-choices" role="radiogroup" aria-label="要做什么">
					<button type="button" role="radio" className="xq-hall-choice" aria-checked={!picking} onClick={()=>onWay('jiedu')}>拆一个名字</button>
					<button type="button" role="radio" className="xq-hall-choice" aria-checked={picking} onClick={()=>onWay('qiming')}>起一个名字</button>
				</div>
				<Input className="horosa-xingming-hall-input" value={text} maxLength={picking ? 2 : maxLength} aria-label={picking ? '姓' : '姓名'} placeholder={picking ? '姓' : '姓名'}
					onChange={(e)=>setText(e.target.value)} onPressEnter={(e)=>{ if(!(e.nativeEvent && e.nativeEvent.isComposing)){ go(); } }} />
				<Button type="primary" className="horosa-xingming-hall-act" disabled={!ready} onClick={go}>{picking ? '开始起名' : '拆开看看'}</Button>
				{picking ? null : <span className="horosa-xingming-hall-eg">{(EXAMPLES[mode === 'hant' || mode === 'ja' ? 'hant' : 'hans']).map((x)=><button type="button" key={x} className={`xq-hall-link ${SCRIPT_KEEP_CLASS}`} onClick={()=>onName(x)}>{x}</button>)}</span>}
			</div>
			{bad ? <p className="horosa-xingming-hint" role="alert">只认汉字</p> : null}
			<BlankFigure />
		</div>
	);
}
