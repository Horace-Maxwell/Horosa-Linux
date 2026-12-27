// 太阳弧换算(量化盘的太阳弧环 / 到期表 / 校时 / 图形星历 / AI 快照同一份)。
// 四种口径:真太阳弧 = 推运太阳黄经 − 本命太阳黄经(一天当一年,每年走的度数随季节在 0.95°–1.02° 之间变);
//   均日弧 / 59′12″ / 1°每年 = 每年固定度数(见 uranianDial 的 SA_RATE)。
import { SA_RATE } from './uranianDial';

export const TROPICAL_YEAR_DAYS = 365.2422;
export const SA_KEYS = ['naibod', 'cardan', 'oneDeg', 'true'];
export const SA_KEY_OPTIONS = [
	{ value: 'naibod', label: '均日弧' },
	{ value: 'true', label: '真太阳弧' },
	{ value: 'cardan', label: '59′12″' },
	{ value: 'oneDeg', label: '1°/年' },
];
export const saKeyLabel = (key)=>(SA_KEY_OPTIONS.find((o)=>o.value === key) || SA_KEY_OPTIONS[0]).label;
export const normalizeSaKey = (key)=>(SA_KEYS.indexOf(key) >= 0 ? key : 'naibod');

// 全弧 / 半弧 / 倍弧
export const SA_MULTIPLES = { full: 1, half: 0.5, double: 2 };
export const SA_MULTIPLE_OPTIONS = [
	{ value: 'full', label: '全弧' },
	{ value: 'half', label: '半弧' },
	{ value: 'double', label: '倍弧' },
];

const RAD = Math.PI / 180;
// 太阳平黄经每天走的度数(儒略世纪 36000.76983°)
const MEAN_PER_DAY = 36000.76983 / 36525;

// 太阳中心差(度):太阳真黄经 − 平黄经。低精度式,近几千年误差约 0.01°,差不出 0.01 岁
export function sunEquationOfCenter(jd){
	const T = (jd - 2451545) / 36525;
	const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD;
	return (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
		+ (0.019993 - 0.000101 * T) * Math.sin(2 * M)
		+ 0.000289 * Math.sin(3 * M);
}

const hasJd = (jd)=>jd !== null && jd !== undefined && jd !== '' && Number.isFinite(Number(jd)) && Number(jd) !== 0;

// 岁数 → 太阳弧(度)。birthJd = 出生时刻的儒略日(世界时);真太阳弧没有它就按均日弧算
export function solarArcOf(key, years, birthJd){
	const y = Number(years);
	if(!Number.isFinite(y)){ return NaN; }
	if(key === 'true' && hasJd(birthJd)){
		const jd = Number(birthJd);
		return MEAN_PER_DAY * y + sunEquationOfCenter(jd + y) - sunEquationOfCenter(jd);
	}
	return y * (SA_RATE[key] || SA_RATE.naibod);
}

// 太阳弧(度)→ 岁数
export function solarArcYears(key, arc, birthJd){
	const a = Number(arc);
	if(!Number.isFinite(a)){ return NaN; }
	if(key === 'true' && hasJd(birthJd)){
		let y = a / MEAN_PER_DAY;
		for(let i = 0; i < 12; i += 1){
			const diff = solarArcOf(key, y, birthJd) - a;
			if(Math.abs(diff) < 1e-9){ break; }
			y -= diff / MEAN_PER_DAY;
		}
		return y;
	}
	return a / (SA_RATE[key] || SA_RATE.naibod);
}
