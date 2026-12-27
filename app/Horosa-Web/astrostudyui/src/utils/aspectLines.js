// 一颗星名下画得出连线、算得上「有相位」的相位。
// 没有出生时刻的合成盘(组合盘)各点没有速度,分不出入相与离相,后端把它的相位全放在「不分」一栏;
// 有时刻的盘那一栏是停在留点上的星,盘面历来不画,照旧。四轴自己的行与行星行重复,不取。
const AXES = new Set(['Asc', 'MC', 'Desc', 'IC']);
export const ASPECT_PHASES = ['Exact', 'Separative', 'Applicative'];

export function aspectPhasesOf(chartObj, id){
	const still = !!(chartObj && chartObj.chart && chartObj.chart.positionsOnly);
	return still && !AXES.has(id) ? ASPECT_PHASES.concat('None') : ASPECT_PHASES;
}

export function lineAspectsOf(chartObj, id, entry){
	return [].concat(...aspectPhasesOf(chartObj, id).map((k)=>(entry && entry[k]) || []));
}
