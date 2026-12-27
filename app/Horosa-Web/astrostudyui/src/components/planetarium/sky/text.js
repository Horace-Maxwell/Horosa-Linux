// 天文馆 · 文字:天体与分类的中文名、方位与坐标的写法。显示时统一过界面语言转换。
import { toDisplayScript, currentScriptMode } from '../../../utils/scriptMode';
import { norm360 } from './vec';

export const BODY_NAMES = {
	Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星', Uranus: '天王星', Neptune: '海王星', Pluto: '冥王星',
	Ceres: '谷神星', Pallas: '智神星', Juno: '婚神星', Vesta: '灶神星', Node: '北交点', SouthNode: '南交点', Io: '木卫一', Europa: '木卫二', Ganymede: '木卫三', Callisto: '木卫四',
	Mimas: '土卫一', Enceladus: '土卫二', Tethys: '土卫三', Dione: '土卫四', Rhea: '土卫五', Titan: '土卫六', Iapetus: '土卫八',
	'1P': '哈雷彗星', '10P': '坦普尔二号彗星', '24P': '肖马斯彗星', '88P': '豪厄尔彗星', '109P': '斯威夫特－塔特尔彗星',
};
const WINDS = { zh: ['北', '东北', '东', '东南', '南', '西南', '西', '西北'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], ja: ['北', '北東', '東', '南東', '南', '南西', '西', '北西'] };
// 八方的写法各语言自成一套(英文用缩写,日文说「南东」不说「东南」),不走逐字对照
export const cardinals = (m = currentScriptMode())=>(WINDS[m] || (m === 'hant' ? WINDS.zh.map((x)=>toDisplayScript(x)) : WINDS.zh));
export const DSO_NAMES = { galaxy: '星系', cluster: '疏散星团', clouded: '星团与星云', globular: '球状星团', nebula: '星云', planetary: '行星状星云', dark: '暗星云', remnant: '超新星遗迹', galaxies: '星系团', other: '尚未归类' };
const FINER = { 1: '活动星系', 3: '互扰星系', 4: '类星体', 8: '星协', 9: '恒星云', 13: '反射星云', 15: '发射星云', 17: '发射星云', 23: '分子云', 28: '恒星', 29: '共生星' };
export const dsoTypeName = (o)=>FINER[o.type] || DSO_NAMES[o.kind];
export const say = (s)=>toDisplayScript(s, 'planetarium');
export const mode = ()=>currentScriptMode();

const pad = (v, n = 2)=>String(v).padStart(n, '0');
// 度分秒;四舍五入后逢 60 进位
export function dms(deg, { sign = false, seconds = true, wrap = false } = {}){
	const v = wrap ? norm360(deg) : deg, unitN = seconds ? 3600 : 60;
	let t = Math.round(Math.abs(v) * unitN);
	if(wrap){ t %= 360 * unitN; }
	const s = v < 0 && t ? '−' : (sign ? '+' : '');
	const d = Math.floor(t / unitN), m = Math.floor(t % unitN / (unitN / 60));
	return `${s}${d}°${pad(m)}′${seconds ? `${pad(t % 60)}″` : ''}`;
}
export function hms(deg, { seconds = true } = {}){
	const unitN = seconds ? 3600 : 60;
	const t = Math.round(norm360(deg) / 15 * unitN) % (24 * unitN);
	return `${pad(Math.floor(t / unitN))}h ${pad(Math.floor(t % unitN / (unitN / 60)))}m${seconds ? ` ${pad(t % 60)}s` : ''}`;
}
// 视直径一类的小角度:按大小换单位
export function smallAngle(rad){
	const s = rad * 180 / Math.PI * 3600;
	if(s >= 5400){ return `${(s / 3600).toFixed(2)}°`; }
	if(s >= 90){ return `${(s / 60).toFixed(1)}′`; }
	return `${s.toFixed(s < 1 ? 2 : 1)}″`;
}
// 视场
export function fovText(deg){ return deg >= 10 ? `${deg.toFixed(0)}°` : (deg >= 1 ? `${deg.toFixed(1)}°` : (deg * 60 >= 1 ? `${(deg * 60).toFixed(deg * 60 < 10 ? 1 : 0)}′` : `${(deg * 3600).toFixed(deg * 3600 < 10 ? 1 : 0)}″`)); }
export const gridNumber = (deg, step)=>(step >= 1 ? `${Math.round(deg)}°` : (step >= 1 / 60 - 1e-9 ? dms(deg, { seconds: false }) : dms(deg)));
export const gridHour = (deg, step)=>{ const t = Math.round(norm360(deg) / 15 * 3600); const h = Math.floor(t / 3600) % 24, m = Math.floor(t % 3600 / 60), s = t % 60; return step >= 15 ? `${h}h` : (step >= 0.25 ? `${h}h${pad(m)}m` : `${h}h${pad(m)}m${pad(s)}s`); };
