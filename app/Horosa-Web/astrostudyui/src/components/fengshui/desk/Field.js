// 左栏的一项:名字在左、控件在右;放不下(名字长、英文日文)就上下排。hint = 控件下面一小行。
import React from 'react';
import { useUiLongLabels } from '../../../utils/uiEnglish';

export default function Field({ name, label, children, wide, hint }){
	const long = useUiLongLabels();
	return (
		<div className={`fsd-field${wide || long || (typeof label === 'string' && label.length > 5) ? ' is-stacked' : ''}`} data-fsd-field={name}>
			<span className="fsd-field-label">{label}</span>
			<div className="fsd-field-body">{children}</div>
			{hint ? <div className="fsd-field-hint">{hint}</div> : null}
		</div>
	);
}
