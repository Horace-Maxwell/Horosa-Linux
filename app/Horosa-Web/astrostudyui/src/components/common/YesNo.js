import React from 'react';

// 「是 / 否」两个字单独显示时用它:单字没有上下文(「否」也是卦名),标上自己的分区才译得对(英文 Yes / No,日文 はい / いいえ)
export default function YesNo({ on, style }){
	return <span data-horosa-i18n='yesno' style={style}>{on ? '是' : '否'}</span>;
}
