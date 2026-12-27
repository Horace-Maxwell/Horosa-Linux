// 结果行的「日卡」:HuangliDayPane = 卡面本体(复用 HuangLiDayCard,与老黄历页右栏同一组件同一数据链);
// 缺省导出 = 浮窗(遮罩点击关 / Esc 关 / 内容阻冒泡;外观与其余小盘浮窗同一副外壳 horosa-zeri-float*)。
import { useMemo, useRef } from 'react';
import { buildHuangliDay } from '../../components/calendar/huangliDay';
import HuangLiDayCard from '../calendar/HuangLiDayCard';
import { ZeriFloatClose } from './ZeriFloatPanel';
import { useEscapeClose } from '../../utils/useEscapeClose';

export function HuangliDayPane({ row }){
	const text = `${(row && (row.pick || row.start)) || ''}`;
	const day = useMemo(()=>{
		const m = /^(-?\d{1,5})-(\d{2})-(\d{2})/.exec(text);   // 年带符号 1–5 位
		if(!m){ return null; }
		try{ return buildHuangliDay(Number(m[1]), Number(m[2]), Number(m[3])); }catch(e){ return null; }
	}, [text]);
	return day ? <HuangLiDayCard day={day} /> : <div className="horosa-zeri-float-empty">该日超出可算域。</div>;
}

export default function HuangliDayPopup({ row, onClose }){
	const rootRef = useRef(null);
	useEscapeClose(onClose, !!row, rootRef);   // 遮罩是 presentation(不进 Tab 序),键盘用户按 Esc 关;页签切走看不见时不吞别页的 Esc
	if(!row){ return null; }
	return (
		<div ref={rootRef} className="horosa-zeri-daycard-mask" onClick={onClose} role="presentation">
			<div className="horosa-zeri-float horosa-zeri-daycard" onClick={(e)=>e.stopPropagation()} role="presentation">
				<div className="horosa-zeri-float-head">
					<span className="horosa-zeri-float-title">{row.pick || row.start} · 日课</span>
					<span className="horosa-zeri-float-gap" />
					<ZeriFloatClose onClose={onClose} />
				</div>
				<div className="horosa-zeri-float-body horosa-zeri-daycard-body"><HuangliDayPane row={row} /></div>
			</div>
		</div>
	);
}
