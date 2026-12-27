// 主限天球时间轴的摆位:每个事件落在哪、用章还是用点、刻度在哪。
// 只随事件表 / 出生时刻 / 岁数上限 / 缩放变;哪一个亮着、游标在哪与摆位无关 —— 拖动时间轴时整份沿用,不重算。
import { rowAgeYears, isConverseRow } from './pdSphereMath';
import { niceTickStep, rowGlyphSegs, estSegsWidth, packLanes, chipModeOf } from './pdTimelineMath';

export const TL_PAD_X = 20;   // 时间轴左右留白
export const TL_TRACK_H = 176;   // 轨道画布高:章档最下一条泳道的底框也在里头
// 「今」字:字号与基线离顺推泳道顶的距离。泳道顶以上留的空要装得下整个字,不从画布上缘切掉
export const TL_NOW = { size: 11, rise: 15 };

// 重要度 → 半径 / 透明度(点档用;迫星 id 判级,虚点 = 界 / 映点 / 相位点)
function dotSpecOf(row){
	const pid = `${row.prom || ''}`;
	if(/^[TACDS]_/.test(pid)){
		return { r: 2.4, op: 0.42 };
	}
	const base = pid.indexOf('_') >= 0 ? pid.split('_')[1] || pid : pid;
	if(base === 'Sun' || base === 'Moon'){ return { r: 5, op: 0.95 }; }
	if(base === 'Mercury' || base === 'Venus' || base === 'Mars'){ return { r: 4.2, op: 0.85 }; }
	if(base === 'Jupiter' || base === 'Saturn'){ return { r: 3.6, op: 0.8 }; }
	return { r: 3, op: 0.6 };
}

// 两条泳道与年龄轴的上下位置(轨道与左侧列名共用)
export function timelineLanes(rows, birthMs, axisYears, ppy){
	// 章档开关按「密度」而非仅缩放:几百行低倍全铺章 = 实心糊带(实测 681 行 17px/年翻车);
	// 以较挤的一条泳道事件数判可读性,拉近自然浮现章、拉远退回分级点。
	let cntD = 0;
	let cntC = 0;
	rows.forEach((row)=>{
		const age = rowAgeYears(row, birthMs);
		if(!Number.isFinite(age) || age < 0 || age > axisYears){ return; }
		if(isConverseRow(row)){ cntC += 1; }else{ cntD += 1; }
	});
	const chipMode = chipModeOf(ppy, axisYears, Math.max(cntD, cntC));
	// 章字 12.5px、章高 18px、车距 22px:再小就看不清;点档紧凑
	const CHIP_H = 18;
	const SUB = chipMode ? 22 : 13;
	return {
		chipMode, CHIP_H, SUB,
		laneDirectTop: 27,
		axisY: chipMode ? 95 : 93,
		laneConverseTop: chipMode ? 103 : 111,
		laneH: SUB * 2 + (chipMode ? CHIP_H : 9),
	};
}

export function buildTimelineModel(rows, birthMs, axisYears, ppy){
	const plotW = Math.max(1, axisYears * ppy);
	const xOf = (age)=>TL_PAD_X + Math.max(0, Math.min(1, age / axisYears)) * plotW;
	const lanes = timelineLanes(rows, birthMs, axisYears, ppy);
	const { chipMode, SUB, laneDirectTop, laneConverseTop } = lanes;

	// 事件构造(章档带 glyph 段与估宽;点档带分级半径)
	const events = [];
	rows.forEach((row, idx)=>{
		const age = rowAgeYears(row, birthMs);
		if(!Number.isFinite(age) || age < 0 || age > axisYears){
			return;
		}
		const ev = { idx, row, age, x: xOf(age), conv: isConverseRow(row) };
		if(chipMode){
			ev.segs = rowGlyphSegs(row);
			ev.w = estSegsWidth(ev.segs, 12.5, 14);
		}else{
			Object.assign(ev, dotSpecOf(row));
		}
		events.push(ev);
	});

	let placed = [];
	if(chipMode){
		placed = [
			...packLanes(events.filter((e)=>!e.conv), 3, 3).map((e)=>({ ...e, y: laneDirectTop + e.lane * SUB })),
			...packLanes(events.filter((e)=>e.conv), 3, 3).map((e)=>({ ...e, y: laneConverseTop + e.lane * SUB })),
		];
	}else{
		// 点档:沿用蜂群(大点优先 / 同道防撞 / 溢出落底行)
		const laneRows = { d: [[], [], []], c: [[], [], []] };
		[...events].sort((a, b)=>b.r - a.r).forEach((ev)=>{
			const list = laneRows[ev.conv ? 'c' : 'd'];
			let sub = 0;
			for(let s = 0; s < list.length; s += 1){
				const clash = list[s].some((other)=>Math.abs(other.x - ev.x) < other.r + ev.r + 1.2);
				if(!clash){
					sub = s;
					break;
				}
				sub = list.length - 1;
			}
			list[sub].push(ev);
			placed.push({ ...ev, y: (ev.conv ? laneConverseTop : laneDirectTop) + sub * SUB });
		});
	}

	// 刻度步长随缩放自适应(相邻刻度 ≥44px)
	const step = niceTickStep(ppy);
	const ticks = [];
	for(let a = 0; a <= axisYears; a += step){
		ticks.push(a);
	}
	return { plotW, contentW: plotW + TL_PAD_X * 2, xOf, lanes, placed, ticks };
}

// 同一份事件表 / 出生时刻 / 岁数 / 缩放 → 沿用上一份摆位(出生时刻缺席是 NaN,按「同为缺席」算相同)
export function timelineModelCache(){
	let key = null;
	let model = null;
	return (rows, birthMs, axisYears, ppy)=>{
		const next = [rows, birthMs, axisYears, ppy];
		if(!key || next.some((v, i)=>!Object.is(v, key[i]))){
			model = buildTimelineModel(rows, birthMs, axisYears, ppy);
			key = next;
		}
		return model;
	};
}
