// 浑天仪 · 角度的写法。度分四舍五入到分,逢 60 进位;负零写成零。
import { splitDegree } from '../../astro/AstroHelper';
import { norm360 } from '../../planetarium/sky/vec';

const pad = (n)=>String(n).padStart(2, '0');
export const degMin = (v)=>{ const t = Math.round(Math.abs(v) * 60); return `${Math.floor(t / 60)}°${pad(t % 60)}′`; };
export const signedDegMin = (v)=>{ const t = Math.round(Math.abs(v) * 60); return `${v < 0 && t ? '−' : ''}${Math.floor(t / 60)}°${pad(t % 60)}′`; };
export const wrapDegMin = (v)=>{ const t = Math.round(norm360(v) * 60) % 21600; return `${Math.floor(t / 60)}°${pad(t % 60)}′`; };
// 赤经 / 时角:15 度一小时
export const hourMin = (deg)=>{ const t = Math.round(norm360(deg) * 4) % 1440; return `${Math.floor(t / 60)}h ${pad(t % 60)}m`; };
// 座内度分:取法与命盘别处相同(分以下舍去),同一个数在右栏与球上写法一致
export function signDegMin(inside){ const d = splitDegree(inside); return `${d[0]}°${pad(d[1])}′`; }
export const signIndex = (lon)=>Math.floor(norm360(lon) / 30) % 12;
