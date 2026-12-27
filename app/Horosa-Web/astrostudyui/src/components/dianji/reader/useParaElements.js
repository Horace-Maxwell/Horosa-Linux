import React from 'react';
import DianJiPara from './DianJiPara';

// 正文各段的元素。一卷可有上千段,每段三十来样属性:读的位置变一次就整卷重新造一遍、逐样比一遍,滚动时大半的时间花在这上头。
// 这里把「随读的位置变的」三样(亮着的那一段、键盘停在哪一段、那一段的提示)与其余的分开:其余的没变就沿用上次造好的元素,
// 只换当下那一两段。画出来的与每次整卷重造逐段相同。
// propsOf(i) = 第 i 段除那三样以外的属性;它读到的每一样都要列在 deps 里(漏了会停在旧样子,测试逐项对过两种做法)。
// upTo = 这会儿画到第几段(不含,见 useChapterFill);再往后的只占位子。
export default function useParaElements({ keep, count, upTo = count, propsOf, deps, reading, tabbable, hint }){
	const build = (i, live)=><DianJiPara key={i} i={i} {...propsOf(i)} reading={live && i === reading} tabbable={live && i === tabbable} hint={live && hint && i === tabbable} />;
	const kept = React.useMemo(()=>(keep ? Array.from({ length: count }, (_, i)=>build(i, false)) : null), [keep, count, ...deps]);   // eslint-disable-line react-hooks/exhaustive-deps
	const all = kept || Array.from({ length: count }, (_, i)=>build(i, true));
	const part = upTo < count;
	const hold = (el)=>React.cloneElement(el, { wait: true });
	const held = React.useMemo(()=>(part && kept ? kept.map(hold) : null), [part, kept]);
	const out = part ? all.slice(0, upTo).concat(held ? held.slice(upTo) : all.slice(upTo).map(hold)) : all.slice();
	if(kept){ [reading, tabbable].forEach((i)=>{ if(i >= 0 && i < upTo){ out[i] = build(i, true); } }); }
	return out;
}
