// 浑天仪 · 「点到了谁」的记号与它此刻的方向。记号是一小段文字,可以存、可以比:
//   b:行星或虚点 · s:档.序(恒星)· a:星官 · t:垣墙 · f:星座 · d:星云星团 · h:宫 · x:四轴 · z:星座段 · m:宿 · c:圈 · p:极点 · w:方位 · r:甲|乙|相位 · q:x,y,z(星空里的一点)
import { apply, applyT, fromSpherical, unit } from '../../planetarium/sky/vec';
import { starName, dsoName, figureName } from '../../planetarium/sky/catalog';
import { ZODIAC } from '../../planetarium/sky/lines';
import { cardinals, say } from '../../planetarium/sky/text';
import { nameOf } from './chartSky';
import { PALACES, AXIS_NAMES } from './circles';
import { CIRCLES, POINTS } from './names';

export const kindOf = (ref)=>(ref ? ref.charAt(0) : '');
export const restOf = (ref)=>(ref ? ref.slice(2) : '');

export function starOf(catalog, ref){ const [t, i] = restOf(ref).split('.').map(Number); return catalog.star(t, i); }
export const skyRef = (dir)=>`q:${dir.map((x)=>x.toFixed(6)).join(',')}`;
const skyDir = (ref)=>unit(restOf(ref).split(',').map(Number));
const mean = (dirs)=>unit(dirs.reduce((m, d)=>[m[0] + d[0], m[1] + d[1], m[2] + d[2]], [0, 0, 0]));

/** 固定在星空上的东西:J2000 方向;不是这类 = null */
export function fixedDir(ref, field, years = 0){
	const k = kindOf(ref), id = restOf(ref), c = field && field.catalog;
	if(k === 'q'){ return skyDir(ref); }
	if(!c){ return null; }
	if(k === 's'){ const s = starOf(c, ref); return s ? unit([0, 1, 2].map((i)=>s.pos[i] + s.move[i] * years)) : null; }
	if(k === 'a'){ const a = field.asterisms[Number(id)]; return a ? mean(a.dirs) : null; }
	if(k === 't'){ const w = field.walls[Number(id)]; return w ? mean(w.dirs) : null; }
	if(k === 'f'){ const f = field.figures.filter((x)=>x.key.slice(0, 3) === id); return f.length ? mean([].concat(...f.map((x)=>[].concat(...x.lines)))) : null; }
	if(k === 'd'){ const o = c.dso[Number(id)]; return o ? o.dir : null; }
	return null;
}

/** 此刻的地平方向(东, 北, 天顶);整圈的东西没有单一方向 = null。b = 最近一帧的画笔(坐标换算都在它身上) */
export function directionOf(ref, b, mansions){
	const k = kindOf(ref), id = restOf(ref), now = b.now;
	if(!ref || !now){ return null; }
	if(k === 'b'){ return now.byId[id] ? now.byId[id].hor : null; }
	if(k === 'h'){ const n = Number(id) - 1, c = now.cusps; if(!c){ return null; } const size = ((c[(n + 1) % 12] - c[n]) % 360 + 360) % 360; return b.ecl(c[n] + size / 2, 0); }
	if(k === 'x'){ return b.ecl(now.axes[id], 0); }
	if(k === 'z'){ return b.ecl(Number(id) * 30 + 15, 0); }
	if(k === 'm'){ const m = (mansions || []).find((x)=>x.name === id); return m ? b.eq(m.ra + m.width / 2, 0) : null; }
	if(k === 'w'){ return b.hz(Number(id), 0); }
	if(k === 'p'){
		const P = { pn: ()=>b.eq(0, 90), ps: ()=>b.eq(0, -90), zenith: ()=>[0, 0, 1], nadir: ()=>[0, 0, -1], en: ()=>apply(now.eclToHor, [0, 0, 1]), es: ()=>apply(now.eclToHor, [0, 0, -1]), gn: ()=>b.gal(0, 90), gs: ()=>b.gal(0, -90), gc: ()=>b.gal(0, 0) };
		return P[id] ? P[id]() : null;
	}
	const d = fixedDir(ref, b.field, (now.jd - 2451545) / 365.25);
	return d ? apply(now.j2000ToHor, d) : null;
}
/** 地平方向 → 星空里的一点(跟着天转) */
export const skyPoint = (now, hor)=>skyRef(applyT(now.j2000ToHor, hor));

/** 名字(中文;恒星、星云、星座已按界面语言取) */
export function nameOfRef(ref, field, sky, mode){
	const k = kindOf(ref), id = restOf(ref), c = field && field.catalog;
	if(k === 'b'){ return nameOf(id, sky && sky.objects[id]); }
	if(k === 'h'){ return PALACES[Number(id) - 1]; }
	if(k === 'x'){ return AXIS_NAMES[id]; }
	if(k === 'z'){ return `${ZODIAC[Number(id)]}座`; }
	if(k === 'm'){ return `${id}宿`; }
	if(k === 'c'){ return CIRCLES[id] ? say(CIRCLES[id][0]) : ''; }
	if(k === 'p'){ return id === 'here' ? say('观测地') : (POINTS[id] ? say(POINTS[id][0]) : ''); }
	if(k === 'w'){ return cardinals(mode)[Number(id) / 45] || ''; }
	if(k === 'q'){ return '天上这一点'; }
	if(!c){ return ''; }
	if(k === 's'){ const s = starOf(c, ref); return s ? starName(s, mode) : ''; }
	if(k === 'a'){ const a = field.asterisms[Number(id)]; return a ? (mode === 'en' ? a.english || a.name : a.name) : ''; }
	if(k === 't'){ return field.walls[Number(id)] ? field.walls[Number(id)].name : ''; }
	if(k === 'f'){ return c.figureByKey && c.figureByKey[id] ? figureName(c.figureByKey[id], mode) : ''; }
	if(k === 'd'){ return c.dso[Number(id)] ? dsoName(c.dso[Number(id)], mode) : ''; }
	return '';
}
// 名字已经是界面语言的写法(不再过转换)。圈与定点照天文馆的说法,与星盘四轴的叫法分开(天顶不是中天)
export const namedAlready = (ref, mode)=>['s', 'd', 'f', 'w', 'c', 'p'].includes(kindOf(ref)) || (kindOf(ref) === 'a' && mode === 'en');
export { fromSpherical };
