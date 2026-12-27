import React from 'react';

// 左边清单、右边编辑器的面板共用:写到一半的那一条留在手边 —— 去看别的一条再回来,字还在;存了 / 取消 / 删了才丢。只在内存里。
// slotOf(form) = 这份表单属于哪一条
export function useKeptForm(slotOf){
	const kept = React.useRef(new Map());
	const slot = React.useRef(slotOf); slot.current = slotOf;
	const [form, setRaw] = React.useState(null);
	return {
		form,
		open: (fresh)=>setRaw(kept.current.get(slot.current(fresh)) || fresh),
		change: (next)=>{ kept.current.set(slot.current(next), next); setRaw(next); },
		close: ()=>{ if(form){ kept.current.delete(slot.current(form)); } setRaw(null); },
		drop: (key)=>{ kept.current.delete(key); setRaw((f)=>(f && slot.current(f) === key ? null : f)); },
		patch: (key, p)=>{ const f = kept.current.get(key); if(f){ kept.current.set(key, { ...f, ...p }); } setRaw((x)=>(x && slot.current(x) === key ? { ...x, ...p } : x)); },
	};
}
