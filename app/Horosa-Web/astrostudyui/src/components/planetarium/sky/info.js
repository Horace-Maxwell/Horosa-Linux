// 天文馆 · 天体资料:把选中的天体整理成「名字 + 几组条目」。只算、不画;条目名与分类是中文,显示层按界面语言转换。
import { equatorialOf, j2000Of, eclipticOf, galacticOf, starDirection, MOONS_OF } from './scene';
import { constellationAt, horizonAngles, apply, refractVector, R2D, D2R, AU_KM, len, norm360, angleBetween, cross, dot } from './vec';
import { BODY_SIZE, rotationElements } from './solar';
import { COMETS, cometElements, cometYears, nearestPerihelion } from './comets';
import { starName, dsoName, figureName, starTemperature } from './catalog';
import { chartPlace, geoEcliptic, signOf, houseOf, mansionOf, mansionByStar } from './astro';
import { BODY_NAMES, dsoTypeName, cardinals, dms, hms, smallAngle, say } from './text';

const LIGHT_KM_S = 299792.458, LY_PER_PC = 3.261564;
// 质量(地球 = 1)、恒星周期(天):美国宇航局行星资料表
const FACTS = {
	Sun: { type: '恒星', mass: 332946 }, Moon: { type: '地球的卫星', mass: 0.0123, orbit: 27.3217 }, Mercury: { type: '大行星', mass: 0.0553, orbit: 87.969 }, Venus: { type: '大行星', mass: 0.815, orbit: 224.701 }, Mars: { type: '大行星', mass: 0.107, orbit: 686.98 },
	Jupiter: { type: '大行星', mass: 317.8, orbit: 4332.589 }, Saturn: { type: '大行星', mass: 95.2, orbit: 10759.22 }, Uranus: { type: '大行星', mass: 14.5, orbit: 30685.4 }, Neptune: { type: '大行星', mass: 17.1, orbit: 60189 }, Pluto: { type: '矮行星', mass: 0.0022, orbit: 90560 },
	Ceres: { type: '矮行星' }, Pallas: { type: '小行星' }, Juno: { type: '小行星' }, Vesta: { type: '小行星' }, Node: { type: '月亮轨道与黄道的交点' }, SouthNode: { type: '月亮轨道与黄道的交点' },
	Io: { type: '木星的卫星', orbit: 1.769 }, Europa: { type: '木星的卫星', orbit: 3.551 }, Ganymede: { type: '木星的卫星', orbit: 7.155 }, Callisto: { type: '木星的卫星', orbit: 16.689 },
	Mimas: { type: '土星的卫星', orbit: 0.9424 }, Enceladus: { type: '土星的卫星', orbit: 1.3702 }, Tethys: { type: '土星的卫星', orbit: 1.8878 }, Dione: { type: '土星的卫星', orbit: 2.7369 }, Rhea: { type: '土星的卫星', orbit: 4.5175 }, Titan: { type: '土星的卫星', orbit: 15.9454 }, Iapetus: { type: '土星的卫星', orbit: 79.33 },
};
const VAR_TYPES = [['EA', '食变星'], ['EB', '食变星'], ['EW', '食变星'], ['ELL', '椭球变星'], ['DCEP', '造父变星'], ['CEP', '造父变星'], ['CW', '造父变星'], ['RR', '天琴 RR 型变星'], ['DSCT', '盾牌 δ 型变星'], ['BCEP', '仙王 β 型变星'], ['GDOR', '剑鱼 γ 型变星'], ['M', '米拉型变星'], ['SR', '半规则变星'], ['L', '不规则变星'], ['RV', '金牛 RV 型变星'], ['ACV', '猎犬 α² 型变星'], ['ACYG', '天鹅 α 型变星'], ['GCAS', '仙后 γ 型变星'], ['BE', '发射线 B 型星'], ['BY', '天龙 BY 型变星'], ['RS', '猎犬 RS 型变星'], ['RCB', '北冕 R 型变星'], ['SPB', '慢脉动 B 型星'], ['N', '新星'], ['UV', '耀星'], ['ZAND', '共生变星'], ['SDOR', '剑鱼 S 型变星']];
const variableName = (code)=>{ const c = `${code || ''}`.replace(/[:/+].*$/, ''); const hit = VAR_TYPES.find(([k])=>c === k) || VAR_TYPES.find(([k])=>k.length > 1 && c.indexOf(k) === 0); return hit ? hit[1] : ''; };

const sig = (v, n = 3)=>{ const a = Math.abs(v); if(a >= 100000){ return Math.round(Number(v.toPrecision(n))).toLocaleString('en-US'); } if(a >= 1000){ return Math.round(Number(v.toPrecision(n + 1))).toLocaleString('en-US'); } return `${Number(v.toPrecision(n))}`; };
const signed = (v, d)=>`${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
export function distanceText(au){
	const km = au * AU_KM;
	if(km < 3e6){ return `${Math.round(km).toLocaleString('en-US')} 公里`; }
	return `${au < 10 ? au.toFixed(4) : au.toFixed(3)} 天文单位`;
}
export function lightText(au){
	const s = au * AU_KM / LIGHT_KM_S;
	return s < 90 ? `${s.toFixed(2)} 秒` : (s < 5400 ? `${(s / 60).toFixed(1)} 分钟` : `${(s / 3600).toFixed(2)} 小时`);
}
const days = (d)=>(Math.abs(d) < 3 ? `${(Math.abs(d) * 24).toFixed(2)} 小时` : (Math.abs(d) < 800 ? `${Math.abs(d).toFixed(2)} 天` : `${(Math.abs(d) / 365.25).toFixed(2)} 年`));

export function bearing(az){ return cardinals()[Math.round(norm360(az) / 45) % 8]; }

// 这一刻在哪里:各坐标系
export function placeRows(scene, dir, isBody){
	const hor = apply(scene.toHor, dir), seen = scene.observer.refraction === false ? hor : refractVector(hor), [az, alt] = horizonAngles(seen);
	const [ra, dec] = equatorialOf(scene, dir), [ra0, dec0] = j2000Of(dir), [l, b] = eclipticOf(scene, dir), [gl, gb] = galacticOf(dir);
	const ha = norm360(scene.lst - ra), rows = [
		['高度', dms(alt, { sign: true, seconds: false })], ['方位', `${dms(az, { seconds: false, wrap: true })} ${bearing(az)}`, 'dir'],
		['赤经', hms(ra)], ['赤纬', dms(dec, { sign: true })], ['黄经', dms(l, { wrap: true })], ['黄纬', dms(b, { sign: true })], ['银经', dms(gl, { wrap: true, seconds: false })], ['银纬', dms(gb, { sign: true, seconds: false })],
		['真高度', dms(horizonAngles(hor)[1], { sign: true, seconds: false })], ['时角', hms(ha, { seconds: false })], ['本地恒星时', hms(scene.lst, { seconds: false })], ['赤经（J2000）', hms(ra0)], ['赤纬（J2000）', dms(dec0, { sign: true })],
	];
	if(alt > 3 && !isBody){ rows.push(['大气质量', (1 / (Math.sin(alt * D2R) + 0.50572 * ((alt + 6.07995) ** -1.6364))).toFixed(2)]); }
	return { rows, alt, az };
}

// 盘上的位置:星座度数、第几宫、入宿;行星再加每天走多少。chart = { cusps, starts };宫头还没到就先不写宫位
export const signText = (lon)=>{ const z = signOf(Math.floor(lon * 60 + 1e-6) / 60); return `${z.name} ${dms(z.deg, { seconds: false })}`; };
const dailyText = (v)=>`${v < 0 ? '−' : ''}${dms(Math.abs(v), { seconds: Math.abs(v) < 1 })}`;
function chartGroup(scene, target, chart, star){
	const c = chartPlace(scene, target, chart || {}), own = star && star.hip ? mansionByStar(star.hip) : '';
	return { title: '星盘位置', rows: clean([
		['星座度数', signText(c.lon)], c.house ? ['落宫', `第${c.house}宫`] : null, c.mansion ? ['入宿', `${c.mansion.name}宿 ${c.mansion.deg.toFixed(1)}°`] : null, own ? ['距星', `${own}宿的距星`] : null,
		c.speed !== null ? ['黄经速度', `每天 ${dailyText(c.speed)}`] : null, c.speed !== null && !target.point && target.id !== 'Sun' && target.id !== 'Moon' ? ['行向', c.speed < 0 ? '逆行' : '顺行'] : null,
	]) };
}
// 卫星离它的行星多远、在哪一边(天球上的东西);背后看不见的、正从前面经过的另说
function moonGap(planet, moon){
	const gap = angleBetween(planet.dir, moon.dir), side = cardinals()[dot(cross([0, 0, 1], planet.dir), moon.dir) > 0 ? 2 : 6];
	return { gap: `${smallAngle(gap)} ${side}`, state: moon.hidden ? '在背后，看不见' : (moon.front && gap < planet.radius ? '正从前面经过' : '') };
}
// 一颗行星带着的卫星,按离行星由近到远
export function moonRows(scene, id){
	const p = scene.bodies[id];
	return p ? (MOONS_OF[id] || []).filter((k)=>scene.bodies[k]).map((k)=>({ id: k, name: BODY_NAMES[k], mag: scene.bodies[k].mag, ...moonGap(p, scene.bodies[k]) })) : [];
}
// 天体清单里的一行
export function chartRow(scene, id, chart){
	const b = scene.bodies[id];
	if(!b){ return null; }
	const e = geoEcliptic(scene, b), ra = equatorialOf(scene, b.geo || b.dir)[0], [az, alt] = horizonAngles(b.seen), m = mansionOf(ra, chart.starts);
	return { id, name: BODY_NAMES[id], sign: signText(e.lon), retro: e.speed !== null && e.speed < 0 && !b.point, house: houseOf(e.lon, chart.cusps), mansion: m ? `${m.name}宿 ${Math.floor(m.deg)}°` : '', alt, az };
}

const clean = (rows)=>rows.filter((r)=>r && r[1] !== null && r[1] !== undefined && r[1] !== '');

// 彗星:亮度按公布的总星等参数算,彗核的活动说变就变,只当大概;太暗的不报数字
const FAINTEST = 20;
const cometMag = (b)=>(b.mag > FAINTEST ? `暗于 ${FAINTEST} 等` : `${signed(b.mag, 1)} 等`);
function cometInfo(sel, scene, catalog, civil){
	const b = scene.bodies[sel.id], el = cometElements(sel.id, scene.jdTT), far = el.q * (1 + el.e) / (1 - el.e), T = nearestPerihelion(el, scene.jdTT), day = civil ? civil(T - (scene.jdTT - scene.jd)) : '';
	return { title: say(BODY_NAMES[sel.id]), names: [], ids: [`${sel.id}`], type: '周期彗星', at: placeRows(scene, b.dir, true), constellation: constellationAt(b.dir, catalog.spans), groups: [
		{ title: '看上去', rows: clean([['大约亮度', cometMag(b)], ['与太阳夹角', dms(b.elongation, { seconds: false })], ['距离', distanceText(b.dist)], ['光到地球要', lightText(b.dist)], ['离太阳', distanceText(b.sunDist)]]) },
		{ title: '它的轨道', rows: clean([day ? [T > scene.jdTT ? '下次离太阳最近' : '上次离太阳最近', day] : null, ['离太阳最近时', distanceText(el.q)], ['离太阳最远时', distanceText(far)], ['公转一圈', days(cometYears(el) * 365.25)]]) },
	] };
}
// 天体清单里的彗星,亮的在前
export function cometRows(scene){
	return COMETS.filter((id)=>scene.bodies[id]).map((id)=>({ id, name: BODY_NAMES[id], mag: scene.bodies[id].mag, bright: cometMag(scene.bodies[id]), alt: horizonAngles(scene.bodies[id].seen)[1] })).sort((a, b)=>a.mag - b.mag);
}

function bodyInfo(sel, scene, catalog, chart, civil){
	if(scene.bodies[sel.id].comet){ return cometInfo(sel, scene, catalog, civil); }
	const b = scene.bodies[sel.id], f = FACTS[sel.id] || {}, size = BODY_SIZE[sel.id];
	const at = placeRows(scene, b.dir, true), groups = b.parent ? [] : [chartGroup(scene, b, chart)], near = b.parent ? moonGap(scene.bodies[b.parent], b) : null;
	if(!b.point){
		const spin = rotationElements(sel.id, 1)[2] - rotationElements(sel.id, 0)[2], period = spin ? 360 / spin : null;
		groups.push({ title: '看上去', rows: clean([
			b.mag !== null && b.mag !== undefined ? ['亮度', `${signed(b.mag, b.parent === 'Saturn' ? 1 : 2)} 等`] : null, ['视直径', smallAngle(b.radius * 2)],
			near ? [b.parent === 'Saturn' ? '离土星' : '离木星', near.gap] : null, near && near.state ? ['此刻', near.state] : null,
			sel.id !== 'Sun' ? ['照亮部分', `${(b.lit * 100).toFixed(1)}%`] : null, sel.id === 'Moon' ? ['月龄', `${(scene.moonAge / 360 * 29.530588).toFixed(1)} 天`] : null,
			sel.id !== 'Sun' ? ['与太阳夹角', dms(b.elongation, { seconds: false })] : null, sel.id !== 'Sun' ? ['相位角', `${b.phaseAngle.toFixed(1)}°`] : null,
			['距离', distanceText(b.dist)], ['光到地球要', lightText(b.dist)], sel.id !== 'Sun' && sel.id !== 'Moon' ? ['离太阳', distanceText(b.sunDist)] : null,
			sel.id === 'Sun' && scene.solarEclipse > 0 ? ['被月亮遮住', `${(scene.solarEclipse * 100).toFixed(1)}%`] : null, sel.id === 'Moon' && scene.lunarEclipse > 0 ? ['没入本影', `${(scene.lunarEclipse * 100).toFixed(1)}%`] : null,
		]) });
		groups.push({ title: '它本身', rows: clean([
			size ? ['直径', `${Math.round(size[0] * 2).toLocaleString('en-US')} 公里`] : null, f.mass ? ['质量', sel.id === 'Sun' ? `${sig(f.mass)} 个地球` : `${f.mass} 个地球`] : null,
			period && !b.parent ? ['自转一圈', days(period)] : null, period && period < 0 ? ['自转方向', '与公转相反'] : null, f.orbit ? [sel.id === 'Moon' || b.parent ? '绕行一圈' : '公转一圈', days(f.orbit)] : null,
		]) });
	}
	return { title: say(BODY_NAMES[sel.id]), names: [], type: f.type || '', at, groups, moons: moonRows(scene, sel.id), constellation: constellationAt(b.dir, catalog.spans) };
}

function starInfo(sel, scene, catalog, mode, chart){
	const s = sel.star, n = s.info, dir = starDirection(s.pos, s.move, scene), at = placeRows(scene, dir);
	const title = starName(s, mode) || `${hms(j2000Of(s.pos)[0])} ${dms(j2000Of(s.pos)[1], { sign: true, seconds: false })}`;
	const names = [];
	if(n){ (mode === 'en' || mode === 'ja' ? [] : n.zh).concat(n.names.slice(0, 4), n.bayer).forEach((x)=>{ if(x && x !== title && names.indexOf(x) < 0){ names.push(x); } }); }
	const ids = [s.hip ? `HIP ${s.hip}` : '', s.hd ? `HD ${s.hd}` : '', s.hr ? `HR ${s.hr}` : ''].filter((x)=>x && x !== title);
	const pc = s.parallax >= 1 ? 1000 / s.parallax : null, abs = pc ? s.mag - 5 * Math.log10(pc / 10) : null, pm = Math.hypot(s.pmRa, s.pmDec);
	const groups = [chartGroup(scene, dir, chart, s), { title: '看上去', rows: clean([
		['亮度', `${signed(s.mag, 2)} 等`], ['颜色（B−V）', signed(s.bv, 2)], pc ? ['距离', `${sig(pc * LY_PER_PC)} 光年`] : (s.detailed !== false && s.hip ? ['距离', '很远，视差小于 1 毫角秒'] : null),
		s.spectrum ? ['光谱', s.spectrum] : null, ['表面温度', `约 ${sig(starTemperature(s.bv), 2)} K`], abs !== null ? ['绝对星等', signed(abs, 2)] : null, abs !== null ? ['发光', `约 ${sig(10 ** (0.4 * (4.83 - abs)), 2)} 个太阳`] : null,
		pm ? ['自行', `每年 ${(pm / 1000).toFixed(3)}″`] : null, s.rv ? [s.rv > 0 ? '正在远离' : '正在靠近', `${Math.abs(s.rv)} 公里/秒`] : null,
	]) }];
	if(n && n.variable){
		const v = n.variable, kind = variableName(v[1]), max = v[2], min = v[3] === '1' ? '' : v[4];
		groups.push({ title: '变星', rows: clean([kind ? ['类型', kind] : (v[1] ? ['类型', v[1]] : null), max && min ? ['亮度变化', `${max} – ${min} 等`] : null, v[3] === '1' && v[4] ? ['变幅', `${v[4]} 等`] : null, v[8] ? ['周期', `${Number(v[8]) || v[8]} 天`] : null]) });
	}
	if(n && n.double){ const d = n.double; groups.push({ title: '双星', rows: clean([d[2] ? ['两星相距', `${d[2]}″`] : null, d[1] > 0 ? ['位置角', `${d[1]}°`] : null, d[0] ? ['测量年份', `${d[0]}`] : null]) }); }
	return { title, names, ids, type: '恒星', at, groups: groups.filter((g)=>g.rows.length), constellation: constellationAt(dir, catalog.spans), asterism: s.hip ? catalog.asterismOf(s.hip) : null };
}

// 形态:只给通行的分类记号(星系的哈勃分类、疏散星团的特朗普勒分类、球状星团的密集度),其余记号对看星的人没有意义
function dsoClass(o){
	const m = (o.morph || '').split(';')[0].trim();
	if(o.kind === 'galaxy' && /^(E|S|I)/.test(m)){ return ['哈勃分类', m, 'keep']; }
	if((o.kind === 'cluster' || o.kind === 'clouded') && /^(I{1,3}|IV)\s?\d\s?[prm]/.test(m)){ return ['疏散星团分类', m, 'keep']; }
	if(o.kind === 'globular' && /^[IVX]+$/.test(m)){ return ['密集度（I 最密，XII 最疏）', m, 'keep']; }
	return null;
}

function dsoInfo(sel, scene, catalog, mode, chart){
	const o = sel.o, at = placeRows(scene, o.dir), title = dsoName(o, mode), ly = o.dist ? o.dist * 1000 * LY_PER_PC : null, wide = Math.max(o.maj, o.min);
	const names = (o.names || []).filter((x)=>x !== title).slice(0, 4);
	return {
		title, names, ids: o.ids.filter((x)=>x !== title).slice(0, 6), type: dsoTypeName(o), at, photo: o.photo, constellation: constellationAt(o.dir, catalog.spans),
		groups: [chartGroup(scene, o.dir, chart), { title: '看上去', rows: clean([
			o.mag !== null ? ['亮度', `${signed(o.mag, 1)} 等`] : null, wide ? ['大小', o.min && o.min !== o.maj ? `${sig(o.maj)}′ × ${sig(o.min)}′` : `${sig(wide)}′`] : null, ly ? ['距离', ly >= 1e6 ? `${sig(ly / 1e6)} 百万光年` : `${sig(ly)} 光年`] : null,
			ly && wide ? ['实际跨度', `约 ${sig(ly * wide / 60 * D2R, 2)} 光年`] : null, dsoClass(o), o.found && o.found[1] && !(Number(o.found[0]) < 0) ? ['发现者', o.found[1], 'keep'] : null, o.found && o.found[0] && !(Number(o.found[0]) < 0) ? ['发现年份', `${o.found[0]}`] : null, o.zhOld && mode !== 'en' ? ['中国古名', o.zhOld] : null,
		]) }],
	};
}

function areaInfo(sel, scene, catalog, mode){
	const at = placeRows(scene, sel.dir);
	if(sel.kind === 'constellation'){
		const f = catalog.figureByKey[sel.id], title = figureName(f, mode);
		return { title, names: [f.la, f.en].filter((x)=>x && x !== title), type: '星座', at, groups: [], stars: catalog.brightestIn(sel.id, 7) };
	}
	const a = catalog.asterisms[sel.id];
	return { title: mode === 'en' ? a.english : a.name, names: mode === 'en' ? [a.pinyin] : [], type: '星官', belongs: a.group, at, groups: [], constellation: constellationAt(sel.dir, catalog.spans), stars: a.stars.filter((s)=>s.hip).slice(0, 12).map((s)=>catalog.starByHip(s.hip)).filter(Boolean) };
}

// civil(儒略日) → 当地年月日,给「离太阳最近」那一天用;不给就不写日子
export function objectInfo(sel, scene, catalog, mode, chart, civil){
	if(sel.kind === 'body'){ return scene.bodies[sel.id] ? bodyInfo(sel, scene, catalog, chart, civil) : null; }
	if(sel.kind === 'star'){ return starInfo(sel, scene, catalog, mode, chart); }
	if(sel.kind === 'dso'){ return dsoInfo(sel, scene, catalog, mode, chart); }
	if(sel.kind === 'constellation' || sel.kind === 'asterism'){ return areaInfo(sel, scene, catalog, mode); }
	if(sel.kind === 'radiant'){
		return { title: say(sel.name), names: [], type: '流星从这一点向四面飞出', at: placeRows(scene, sel.dir), constellation: constellationAt(sel.dir, catalog.spans), groups: [{ title: '这场流星雨', rows: clean([
			['每小时最多', sel.zhr ? `约 ${sel.zhr} 颗` : '每年多少不一定'], ['流星速度', `每秒 ${sel.speed} 公里`], sel.days ? ['前后看得到', sel.days] : null,
		]) }] };
	}
	return { title: '这一点', names: [], type: '', at: placeRows(scene, sel.dir), groups: [chartGroup(scene, sel.dir, chart)], constellation: constellationAt(sel.dir, catalog.spans), plain: true };
}
export { len, R2D };
