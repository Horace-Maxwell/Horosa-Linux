// 浑天仪 · 圈与带:黄道带、二十八宿带、十二宫、四轴、赤道、子午卯酉、银道、岁差圈、经纬网、天极与天顶。
import * as AstroText from '../../../constants/AstroText';
import { apply, fromSpherical, norm360, D2R } from '../../planetarium/sky/vec';
import { ZODIAC } from '../../planetarium/sky/lines';
import { MANSION_GROUP, mansionPinyin } from './names';
import { ABOVE } from './labels';
import { SIGN_IDS, signTone } from './palette';
import { signDegMin } from './angles';
import { currentScriptMode } from '../../../utils/scriptMode';
import { isUiPhraseMode } from '../../../utils/uiEnglish';

const AXES = [['Asc', '升', 'Asc'], ['Desc', '降', 'Dsc'], ['MC', '顶', 'MC'], ['IC', '底', 'IC']];      // 英文、日文界面照两地的习惯写缩写
export const AXIS_NAMES = { Asc: '上升', Desc: '下降', MC: '中天', IC: '天底' };

// ---------- 黄道带 ----------
export function zodiacBand(b){
	const { now, pal } = b, m = now.eclToHor, s = now.shift, L = b.layers;
	const shade = pal.dark ? [0.17, 0.09] : [0.24, 0.12];
	b.band(m, -7, 7, 5, (a)=>[pal.gold, shade[Math.floor(a / 30) % 2]], s);
	b.ring('c:ecliptic', b.parallel(m, 0, 2.5), pal.gold, 2, 1, 0.24);
	[-7, 7].forEach((lat)=>b.curve(b.parallel(m, lat), pal.gold, 0.8, 0.48, 0.09));
	for(let k = 0; k < 36; k += 1){
		const major = k % 3 === 0, lon = k * 10;
		if(!major && !L.ticks){ continue; }
		b.curve([b.ecl(lon, -7), b.ecl(lon, major ? 0 : -5.4), b.ecl(lon, major ? 7 : -5.2)], pal.gold, major ? 1.2 : 0.8, major ? 0.88 : 0.6, 0);
	}
	if(L.ticks){ b.ticks(m, -7, 1, pal.gold, 1, s); }
}
/** 星座符号 + 名字:先找座里最当眼的一处;字挤不下时只写符号 */
export function zodiacNames(b){
	const { pal } = b;
	for(let k = 0; k < 12; k += 1){
		const at = [15, 10, 20, 6, 24].map((x)=>b.ecl(k * 30 + x, 3.4)).map((v)=>[b.at(v), v]).filter(([p, v])=>(b.globe ? p[2] > 0.12 : b.seen(p, v))).map(([p])=>p);
		if(!at.length){ continue; }
		const sign = { t: AstroText.AstroMsg[SIGN_IDS[k]], px: b.px(17), color: signTone(pal, k), glyph: true }, ref = `z:${k}`, once = `z${k}`;
		b.board.add([sign, { t: ZODIAC[k], px: b.px(13), color: pal.gold, gap: b.px(3) }], at, { pri: 71, pad: 0.6, ref, once });
		b.board.add([{ ...sign }], at, { pri: 70, pad: 0.6, ref, once });
		if(b.layers.numbers){
			[10, 20].forEach((x)=>{ const v = b.ecl(k * 30 + x, -3.6), p = b.at(v); if(b.seen(p, v) && (!b.globe || p[2] > 0.2)){ b.number(`${x}°`, p, 10.5, pal.goldSoft, 22, { pad: 0.2 }); } });
		}
	}
}

// ---------- 十二宫 ----------
export const PALACES = ['命宫', '财帛', '兄弟', '田宅', '子女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];
export function houseRing(b){
	const { now, pal } = b, cusps = now.cusps, en = currentScriptMode() === 'en';
	if(!cusps){ return; }
	b.curve(b.parallel(now.eclToHor, -14), pal.house, 1, 0.66, 0.12);
	cusps.forEach((c, i)=>{
		b.ring(`h:${i + 1}`, [b.ecl(c, -7), b.ecl(c, -10.5), b.ecl(c, -14)], pal.house, 1.4, 0.95, 0.12);
		const size = norm360(cusps[(i + 1) % 12] - c), spots = [0.5, 0.35, 0.65, 0.22, 0.78].map((x)=>b.ecl(c + size * x, -10.6)).map((v)=>[b.at(v), v]).filter(([p, v])=>(b.globe ? p[2] > 0.08 : b.seen(p, v))).map(([p])=>p);
		if(!spots.length){ return; }
		const px = 13, byName = b.set.houseLabel === 'name';
		b.board.add(byName ? [{ t: `${i + 1}`, px: b.px(11), color: pal.house, num: true, alpha: 0.85 }, { t: en && !i ? 'Life' : PALACES[i], px: b.px(px), color: pal.house, gap: b.px(3), said: en && !i }] : [{ t: `${i + 1}`, px: b.px(14), color: pal.house, num: true, bold: true }], spots, { pri: 66, pad: 0.4, ref: `h:${i + 1}`, once: `h${i}` });
		if(byName){ b.board.add([{ t: `${i + 1}`, px: b.px(13), color: pal.house, num: true, bold: true }], spots, { pri: 65, pad: 0.4, ref: `h:${i + 1}`, once: `h${i}` }); }
	});
}

// ---------- 四轴 ----------
export function angles(b){
	const { now, pal } = b, abbr = isUiPhraseMode();
	AXES.forEach(([id, name, short])=>{
		const lon = now.axes[id], v = b.ecl(lon, 0), p = b.at(v);
		if(p[2] <= 0){ return; }
		b.ring(`x:${id}`, [-14, -7, 0, 7, 9.5].map((lat)=>b.ecl(lon, lat)), pal.axis, 1.9, 1, 0.3);
		b.dot(p, 3.4, pal.axis);
		b.hit(p, `x:${id}`, 11, 1);
		const o = now.still && now.sky.objects[id], deg = signDegMin(o && Number.isFinite(o.signlon) ? o.signlon : norm360(lon) % 30);
		const at = [13.4, 17, -17].map((lat)=>b.at(b.ecl(lon, lat))), runs = [{ t: abbr ? short : name, px: b.px(abbr ? 14 : 16), color: pal.axisText, bold: true, said: abbr }];
		if(b.layers.degrees){
			const k = o && o.sign ? Math.max(0, SIGN_IDS.indexOf(o.sign)) : Math.floor(norm360(lon) / 30) % 12;
			runs.push({ t: AstroText.AstroMsg[SIGN_IDS[k]], px: b.px(13), color: pal.axisText, glyph: true, gap: b.px(4) }, { t: deg, px: b.px(12), color: pal.axisText, num: true, gap: b.px(2) });
		}
		b.board.add(runs, at, { pri: 91, must: true, spots: [[0, 0], [1.05, 0], [-1.05, 0]], ref: `x:${id}`, pad: 0.5 });
	});
}

// ---------- 赤道与二十八宿 ----------
export function equatorLine(b){
	const { now, pal } = b, m = now.eqToHor, hour = currentScriptMode() === 'en' ? 'h' : '时';
	b.ring('c:equator', b.parallel(m, 0, 2.5), pal.soft, 1.4, 0.88, 0.18);
	if(b.layers.ticks){ b.ticks(m, 0, -1, pal.soft); }
	if(!b.layers.numbers){ return; }
	// 赤经每 10 度一个数字贴着刻度;时号另起一行,写在外面一点
	for(let k = 0; k < 36; k += 1){
		const at = [[-3.4], [-5.2], [3.4], [-1.8], [-3.4, 1.8], [-3.4, -1.8], [5.2], [-5.2, 2.4], [-5.2, -2.4]].map(([dec, by = 0])=>{ const v = b.eq(k * 10 + by, dec), p = b.at(v); return b.seen(p, v) && (!b.globe || p[2] > 0.1) ? p : null; }).filter(Boolean);
		if(at.length){ b.board.add({ t: `${k * 10}°`, px: b.px(10.5), color: pal.soft, num: true }, at, { pri: 47, alpha: 0.85, pad: 0.2, ref: 'c:equator' }); }
	}
	if(!b.layers.gridEquator){
		for(let k = 0; k < 24; k += b.cam.R > 520 ? 1 : 3){ const v = b.eq(k * 15, -7), p = b.at(v); if(b.seen(p, v) && (!b.globe || p[2] > 0.1)){ b.board.add([{ t: `${k}`, px: b.px(12), color: pal.soft, num: true }, { t: hour, px: b.px(11), color: pal.soft, gap: hour === 'h' ? 0 : 2, said: hour === 'h' }], [p], { pri: 33, alpha: 0.88, pad: 0.4 }); } }
	}
}

// 宿界:命盘给的二十八宿起点赤经(照距星 / 照摇光起宿两套),按岁差推到此刻
export function mansionsOf(now, virtual){
	const c = now.sky.chartObj.chart, raw = virtual ? c.su28Virtual : (c.su28Adjust || c.fixedStarSu28);
	const list = (Array.isArray(raw) ? raw : []).filter((x)=>x && Number.isFinite(x.ra)).map((x)=>({ name: `${x.name}`.charAt(0), ra: norm360(x.ra + now.days / 365.25 * 46.1 / 3600), star: x })).sort((x, y)=>x.ra - y.ra);
	list.forEach((x, i)=>{ x.width = norm360(list[(i + 1) % list.length].ra - x.ra); x.group = MANSION_GROUP(x.name); });
	return list.length === 28 ? list : [];
}
export const mansionAt = (list, ra)=>{ const x = list.find((q)=>norm360(ra - q.ra) < q.width); return x ? { ...x, into: norm360(ra - x.ra) } : null; };

export function mansionBand(b, list){
	const { now, pal } = b, m = now.eqToHor, en = currentScriptMode() === 'en';
	if(!list.length){ return; }
	b.band(m, 0, 7, 3, (a)=>{ const x = mansionAt(list, a + 1.5); return x ? [pal.mansion[x.group], pal.dark ? 0.15 : 0.2] : null; });
	b.curve(b.parallel(m, 7), pal.soft, 0.8, 0.52, 0.1);
	list.forEach((x)=>{
		const tone = pal.mansion[x.group], v = b.eq(x.ra + x.width / 2, 3.6), p = b.at(v);
		b.curve([b.eq(x.ra, 0), b.eq(x.ra, 3.5), b.eq(x.ra, 7)], tone, 1, 0.85, 0.12);
		if(b.seen(p, v) && (!b.globe || p[2] > 0.14)){ b.word(en ? mansionPinyin(x.name) : x.name, p, en ? 12 : 14, tone, x.width < 4 ? 44 : 53, { said: en, spots: [[0, 0], [0, -1.7], [0, 1.7]], pad: 0.25, ref: `m:${x.name}` }); }
	});
}

// ---------- 子午圈、卯酉圈、银道、岁差圈 ----------
const around = (fn, step = 3)=>{ const out = []; for(let a = 0; a <= 360; a += step){ out.push(fn(a)); } return out; };
const HERE = {};                          // 跟着地平不动的圈:只算一次
export function meridianLine(b){
	const { pal } = b, at = (a)=>[0, Math.cos(a * D2R), Math.sin(a * D2R)];
	b.ring('c:meridian', b.shape(HERE, 'meridian', ()=>around(at)), pal.soft, 1.2, 0.62, 0.16);
	for(let k = 1; k < 18; k += 1){
		const a = k * 10, v = at(a), p = b.at(v), alt = a > 90 ? 180 - a : a;
		if(!b.seen(p, v)){ continue; }
		const q = b.at([0.024, v[1], v[2]]);
		if(b.layers.ticks){ b.segment([p[0] * 2 - q[0], p[1] * 2 - q[1]], q, pal.soft, 1, 0.7); }
		if(b.layers.numbers && alt % 30 === 0 && alt < 90){ b.number(`${alt}°`, p, 11, pal.soft, 32, { spots: [[1.3, 0], [-1.3, 0]], alpha: 0.9 }); }
	}
}
export function verticalLine(b){ b.ring('c:vertical', b.shape(HERE, 'vertical', ()=>around((a)=>[Math.cos(a * D2R), 0, Math.sin(a * D2R)])), b.pal.vertical, 1.2, 0.8, 0.16); }
export function galacticLine(b){ b.ring('c:galactic', b.parallel(b.now.galToHor, 0), b.pal.galactic, 1.4, 0.88, 0.16, [8, 4]); }
export function precessionRings(b, year){
	const { now, pal } = b;
	[1, -1].forEach((s)=>b.ring('c:precession', b.parallel(now.eclToHor, s * (90 - now.eps)), pal.precession, 1.3, 0.88, 0.15, [5, 4]));
	for(let y = -10000; y <= 14000; y += 2000){
		const v = apply(now.eclToHor, fromSpherical(90 - (y - year) * 50.29 / 3600, 90 - now.eps)), p = b.at(v);
		if(!b.seen(p, v)){ continue; }
		b.dot(p, 2.4, pal.precession);
		b.number(y < 0 ? `−${-y}` : `${y || 1}`, p, 11, pal.precession, 45, { spots: ABOVE, gap: 3 });
	}
}

// ---------- 经纬网 ----------
export function grid(b, m, color, stepL, stepB, o = {}){
	const { shift = 0, word = (l)=>`${l}°`, foot = -3 } = o;
	for(let lat = -90 + stepB; lat < 90; lat += stepB){ if(lat){ b.curve(b.parallel(m, lat, 4), color, 0.7, 0.4, 0.08); } }
	for(let l = 0; l < 360; l += stepL){
		b.curve(b.meridianOf(m, l + shift, -80, 80, 8), color, 0.7, 0.4, 0.08);
		if(!b.layers.numbers){ continue; }
		const v = apply(m, fromSpherical(l + shift, foot)), p = b.at(v);
		if(b.seen(p, v)){ b.number(word(l), p, 11, color, 34, { spots: [[0, 1], [1, 1], [-1, 1]], alpha: 0.88 }); }
	}
	if(b.layers.numbers){
		[-60, -30, 30, 60].forEach((lat)=>{ for(let l = 0; l < 360; l += 90){ const v = apply(m, fromSpherical(l + 2 + shift, lat)), p = b.at(v); if(b.seen(p, v)){ b.number(`${lat < 0 ? '−' : '+'}${Math.abs(lat)}°`, p, 11, color, 30, { alpha: 0.85 }); } } });
	}
}
export function horizonGrid(b){
	const { pal } = b;
	[15, 30, 45, 60, 75].forEach((h)=>{
		b.curve(b.shape(HERE, `h${h}`, ()=>around((a)=>b.hz(a, h), 4)), pal.goldSoft, 0.7, 0.42, 0.08);
		if(b.layers.numbers){ [22, 142, 262].forEach((z)=>{ const v = b.hz(z, h), p = b.at(v); if(b.seen(p, v)){ b.number(`${h}°`, p, 11, pal.gold, 31, { alpha: 0.85 }); } }); }
	});
	for(let k = 0; k < 12; k += 1){ const pts = []; for(let h = 0; h <= 90; h += 5){ pts.push(b.hz(k * 30, h)); } b.curve(pts, pal.goldSoft, 0.7, 0.42, 0.08); }
}
export function mansionGrid(b, list){ list.forEach((x)=>b.curve(b.meridianOf(b.now.eqToHor, x.ra, -90, 90, 6), b.pal.mansion[x.group], 0.9, 0.5, 0.08)); }

// ---------- 极与天顶 ----------
export function poles(b){
	const { now, pal, layers: L } = b, up = [0, 0, 1], list = [];
	const add = (id, name, v)=>list.push([id, name, v]);
	add('pn', '北天极', b.eq(0, 90)); add('ps', '南天极', b.eq(0, -90)); add('zenith', '天顶', up); add('nadir', '天底', [0, 0, -1]);
	if(L.precession || L.gridEcliptic || b.set.up === 'ecliptic'){ add('en', '北黄极', apply(now.eclToHor, [0, 0, 1])); add('es', '南黄极', apply(now.eclToHor, [0, 0, -1])); }
	if(L.galactic || L.gridGalactic){ add('gn', '北银极', b.gal(0, 90)); add('gs', '南银极', b.gal(0, -90)); add('gc', '银心', b.gal(0, 0)); }
	list.forEach(([id, name, v])=>{
		const p = b.at(v);
		if(!b.seen(p, v)){ return; }
		b.cross(p, 5, pal.gold);
		b.word(name, p, 12, pal.gold, 58, { spots: ABOVE, ref: `p:${id}` });
		b.hit(p, `p:${id}`, 10);
	});
}

export function ringNames(b){
	const { now, pal, layers: L } = b;
	if(L.equator){ b.ringName('天赤道', (t)=>b.eq(t, -4), pal.soft, 'c:equator'); }
	if(L.zodiac){ b.ringName('黄道', (t)=>b.ecl(t, -4.4), pal.gold, 'c:ecliptic'); }
	if(L.meridian){ b.ringName('子午圈', (t)=>[0.09, Math.cos(t * D2R), Math.sin(t * D2R)], pal.soft, 'c:meridian'); }
	if(L.vertical){ b.ringName('卯酉圈', (t)=>[Math.cos(t * D2R), 0.08, Math.sin(t * D2R)], pal.vertical, 'c:vertical'); }
	if(L.galactic){ b.ringName('银道', (t)=>apply(now.galToHor, fromSpherical(t, -3)), pal.galactic, 'c:galactic'); }
}
