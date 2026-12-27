// [奇门择日] 结果行的小盘:QimenMiniBoard = 盘面本体(按给定的宽高取奇门页官方缩放档),缺省导出 = 放进可拖可缩的浮窗。
// 内容 = DunJiaBoard(图例胶囊等壳作用域样式靠 horosa-qimen-mini-board 补挂),盘面用与扫描同源的本地引擎、时刻带秒;
// 点「看盘」起出的主盘走 DunJiaMain 标准显示路由。
import { useLayoutEffect, useMemo, useRef } from 'react';
import DunJiaBoard from '../dunjia/DunJiaBoard';
import { computeQimenScanPan } from '../../divination/zeri/qimenScanEngine';
import { geoDepKey, rowMoment, rowMomentParts } from './zeriHostUtils';
import ZeriFloatPanel from './ZeriFloatPanel';

const QIMEN_BOARD_BASE = { w: 662, h: 870 };
function qimenBoardScale(w, h){
	return Math.max(0.58, Math.min(1.18, Math.min(w / QIMEN_BOARD_BASE.w, h ? h / QIMEN_BOARD_BASE.h : Infinity)));
}

export function QimenMiniBoard({ row, geoParams, options, seeds, w, h }){
	const at = rowMoment(row);
	// 依赖带上地点与找局种子:小盘开着时宿主换了地点重扫(预览地点换成新的冻结地点),盘随之重排
	const pan = useMemo(()=>{
		const t = rowMomentParts(row);
		if(!t){ return null; }
		try{ return computeQimenScanPan(geoParams, options, seeds || {}, t.date, t.time); }catch(e){ return null; }
	}, [at, JSON.stringify(options || {}), geoDepKey(geoParams), JSON.stringify(seeds || {})]);	// eslint-disable-line react-hooks/exhaustive-deps
	// 盘按设计高缩放,外壳的高是估的;抬头或图例多折一行时照真实高度补足,免得图例压到下面的字
	const box = useRef(null);
	useLayoutEffect(()=>{
		const shell = box.current && box.current.querySelector('.horosa-dunjia-board-shell');
		const inner = shell && shell.firstElementChild;
		if(inner){ shell.style.minHeight = `${Math.ceil(inner.offsetHeight * qimenBoardScale(w, h))}px`; }
	});
	return pan ? <div ref={box}><DunJiaBoard pan={pan} boardScale={qimenBoardScale(w, h)} /></div> : <div className="horosa-zeri-float-empty">排盘失败</div>;
}

export default function QimenMiniBoardPopup({ row, geoParams, options, seeds, onClose }){
	return (
		<ZeriFloatPanel initialBox={{ x: 20, y: 124, w: 720, h: 780 }} minW={380} minH={420} onClose={onClose} title={row ? `概览 · ${rowMoment(row)}` : '盘'}
			bodyClassName="horosa-qimen-mini-board" bodyStyle={{ overflow: 'auto', display: 'flex', justifyContent: 'center' }}>
			{(box)=><QimenMiniBoard row={row} geoParams={geoParams} options={options} seeds={seeds} w={box.w - 24} h={box.h - 64} />}
		</ZeriFloatPanel>
	);
}
