// 分至页首屏:一年二十四节气的交节时刻与四柱。二分二至在本页有盘,卡片点开就是那张星盘;现在所处的节气标「当前」。
import React from 'react';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { isUiEnglish } from '../../utils/uiEnglish';
import { pressable } from '../../utils/pressable';
import { civilWallMsOfStr } from '../../utils/dateStrSafe';
import { zoneOffsetMinutesOf } from '../../utils/zoneOffset';
import { getJieqiFourColumns } from './main/charts';

// 名目只在英文界面露出(英文改成一柱一行;中文按年月日时的次序读,不用标)
const PILLARS = [['year', '年'], ['month', '月'], ['day', '日'], ['time', '时']];

/** 此刻落在哪个节气里(行按时间先后排):已交节里最晚的那个;表里没有比它更晚的且已跨年 → 不标。now 为真实时刻毫秒 */
export function currentTermIndex(rows, zone, now){
	const wall = now + (zoneOffsetMinutesOf(zone) || 0) * 60000;
	let at = -1;
	(rows || []).forEach((r, i)=>{ const t = civilWallMsOfStr(`${(r && r.time) || ''}`); if(Number.isFinite(t) && t <= wall){ at = i; } });
	if(at < 0){ return -1; }
	// 节气相隔至多 16 天:最后一行之后再过半个多月就不是这一年的事了
	return wall - civilWallMsOfStr(`${rows[at].time}`) < 17 * 86400000 ? at : -1;
}

// 一张卡片按原字号要多大(宽 × 高)。英文一柱一行,卡片更宽更高
const CARD = { zh: [216, 122], en: [250, 176] };
const TALL = 26;        // 中文卡片高出这么多(原字号)就把四柱竖着写:干在上、支在下,不留一截空
const GAP = 10, PAD = 12, SCALE_MAX = 2.2;
/** 二十四张卡片在 w×h 里怎么排才最大:列数取能整除 24 的,字跟着卡片一起放大;放不下就按原字号往下滚 */
export function gridFit(w, h, english){
	const [cw, ch] = english ? CARD.en : CARD.zh;
	let best = { cols: 1, scale: 0 };
	[1, 2, 3, 4, 6, 8, 12].forEach((cols)=>{
		const rows = 24 / cols, x = (w - PAD * 2 - GAP * (cols - 1)) / cols / cw, y = (h - PAD - 4 - GAP * (rows - 1)) / rows / ch, scale = Math.min(x, y);
		if(scale > best.scale){ best = { cols, scale }; }
	});
	if(best.scale >= 1){
		const scale = Math.min(SCALE_MAX, Math.floor(best.scale * 50) / 50), rows = 24 / best.cols;
		return { cols: best.cols, scale, fill: true, tall: !english && (h - PAD - 4 - GAP * (rows - 1)) / rows / scale >= ch + TALL };
	}
	const cols = [8, 6, 4, 3, 2, 1].find((c)=>(w - PAD * 2 - GAP * (c - 1)) / c >= cw) || 1;
	return { cols, scale: 1, fill: false };
}
function useGridFit(){
	const ref = React.useRef(null);
	const [fit, setFit] = React.useState(null);
	React.useLayoutEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const measure = ()=>{
			if(!el.clientWidth || !el.clientHeight){ return; }
			const next = gridFit(el.clientWidth, el.clientHeight, isUiEnglish());
			setFit((old)=>(old && old.cols === next.cols && old.scale === next.scale && old.fill === next.fill && !!old.tall === !!next.tall ? old : next));
		};
		measure();
		const ro = createDeferredResizeObserver(measure);
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	return [ref, fit];
}

export default function JieqiYearGrid({ rows, openable, zone, onOpen }){
	const cur = currentTermIndex(rows, zone, Date.now());
	const canOpen = new Set(openable || []);
	const [box, fit] = useGridFit();
	return (
		<div className='horosa-jieqi-fill' ref={box}>
		<div className={`horosa-jieqi-grid${fit && fit.fill ? ' is-fill' : ''}${fit && fit.tall ? ' is-tall' : ''}`} style={fit ? { gridTemplateColumns: `repeat(${fit.cols}, minmax(0, 1fr))`, '--jieqi-k': fit.scale } : undefined}>
			{(rows || []).map((item, idx)=>{
				const term = (item && item.jieqi) || '';
				const cols = getJieqiFourColumns(item);
				const open = !!term && canOpen.has(term);
				return (
					<div
						key={term || `jieqi_${idx}`}
						className={`horosa-jieqi-card ${open ? 'is-openable' : ''} ${idx === cur ? 'is-current' : ''}`.trim()}
						{...(open ? pressable(()=>onOpen(term)) : null)}
					>
						<div className='horosa-jieqi-card-head'>
							<span className='horosa-jieqi-card-name'>{term}</span>
							{idx === cur ? <span className='horosa-jieqi-card-now'>当前</span> : null}
							{open ? <span className='horosa-jieqi-card-open'>看星盘</span> : null}
						</div>
						<div className='horosa-jieqi-card-time'>{(item && item.time) || ''}</div>
						{cols && cols.year ? (
							<div className='horosa-jieqi-pillars'>
								{PILLARS.map(([k, label])=>(
									<div key={k}>
										<i data-horosa-i18n='bazi'>{label}</i>
										<b>{cols[k] ? cols[k].ganzi : ''}</b>
										<span>{cols[k] ? cols[k].naying : ''}</span>
									</div>
								))}
							</div>
						) : null}
					</div>
				);
			})}
		</div>
		</div>
	);
}
