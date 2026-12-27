import React from 'react';
import { userNameClass } from '../../utils/uiEnglish';

// 合盘子页的名字「组合盘 · 甲 × 乙」:盘的叫法随界面语言,人名照原样(两样写在一段字里就都换不了)。
const who = (name, fallback)=>(name ? <span className={userNameClass(name)}>{name}</span> : <span>{fallback}</span>);

export default function RelativeTitle({ ctx }){
	if(!ctx || !ctx.label){ return ctx && ctx.title ? ctx.title : null; }
	return (
		<span>
			<span>{ctx.label}</span>
			{ctx.a || ctx.b ? <> · {who(ctx.a, '星盘A')} × {who(ctx.b, '星盘B')}</> : null}
		</span>
	);
}
