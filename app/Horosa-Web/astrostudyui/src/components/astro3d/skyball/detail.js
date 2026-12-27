// 浑天仪 · 细目:选中的那一样此刻的全部数目,整理成「名字 + 几组条目」。只算,不画。
// 一行 = { label, value:[小段…], note }。小段是整词或纯数字,由显示层逐段换成界面语言;{ t, keep } = 已是界面语言,原样写;[词, 数] = 不许从中间断行的一对。
import * as AstroText from '../../../constants/AstroText';
import { ZODIAC } from '../../planetarium/sky/lines';
import { apply, applyT, toSpherical, horizonAngles, refractionDeg, norm360, wrap180, constellationAt, J2000_TO_GALACTIC, D2R, R2D } from '../../planetarium/sky/vec';
import { objectInfo } from '../../planetarium/sky/info';
import { HORIZON_REFRACTION } from '../../planetarium/sky/almanac';
import { dayStart, zoneDays, clock } from '../../planetarium/sky/observer';
import { cardinals } from '../../planetarium/sky/text';
import { figureName } from '../../planetarium/sky/catalog';
import { phaseName, skyState } from '../../planetarium/sky/tonight';
import { degMin, signedDegMin, wrapDegMin, hourMin, signDegMin, signIndex } from './angles';
import { BODY_KIND, LOT_KIND, AXIS_KIND, CIRCLES, POINTS, PHASES, GROUP_NAMES } from './names';
import { nameOf, glyphOf, houseOf } from './chartSky';
import { PALACES, mansionAt } from './circles';
import { kindOf, restOf, starOf, fixedDir, nameOfRef, namedAlready } from './refs';
import { SIGN_IDS } from './palette';

const DAY_TURN = 360.98564736629;
const keep = (t)=>({ t, keep: true });
const row = (label, value, note)=>({ label, value: [].concat(value), note });
const glyph = (t)=>({ t, glyph: true });
const signGlyph = (k)=>glyph(AstroText.AstroMsg[SIGN_IDS[k]]);
const windOf = (az, mode)=>cardinals(mode)[Math.round(norm360(az) / 45) % 8];

/** 赤经赤纬不变的点,当地这一天里几时升、几时过中天、几时落 */
export function fixedDay(ra, dec, now, from){
	const lst0 = norm360(now.lst + DAY_TURN * (from - now.jd)), top = from + norm360(ra - lst0) / DAY_TURN, sp = Math.sin(now.lat * D2R), cp = Math.cos(now.lat * D2R);
	const c = (Math.sin(HORIZON_REFRACTION * D2R) - sp * Math.sin(dec * D2R)) / (cp * Math.cos(dec * D2R)), peak = 90 - Math.abs(now.lat - dec);
	if(c >= 1){ return { rise: null, set: null, transit: null, top: null, state: 'down' }; }
	if(c <= -1){ return { rise: null, set: null, transit: top, top: peak, state: 'up' }; }
	const half = Math.acos(c) * R2D / DAY_TURN, inDay = (t)=>{ const one = 360 / DAY_TURN; let x = t; while(x < from){ x += one; } while(x >= from + 1){ x -= one; } return x < from ? null : x; };
	return { rise: inDay(top - half), set: inDay(top + half), transit: top < from + 1 ? top : null, top: peak, state: null };
}

// 日月行星每天自己也在走:当天那一份由引擎闲时算好(见 SkyBallEngine.wantDay);还没算好就先不写
function dayOf(e, id, ra, dec){
	const from = dayStart(e.now.jd, zoneDays(e.sky.base));
	if(!id){ return fixedDay(ra, dec, e.now, from); }
	const day = e.wantDay(from);
	return day ? day.bodies[id] || fixedDay(ra, dec, e.now, from) : null;   // 凯龙这类星历段里没有的星一天只走几角分,按不动的点算
}

function riseRow(e, day){
	if(!day){ return row('当日升落', '…', '过中天就是走到最高处'); }
	if(day.state === 'up'){ return row('当日升落', ['整天在地平以上'].concat(day.transit ? [['过中天', clock(day.transit, e.sky.base)]] : []), '过中天就是走到最高处'); }
	if(day.state === 'down'){ return row('当日升落', '整天在地平以下', '在此地今天看不到它'); }
	const at = (jd)=>(jd === null || jd === undefined ? '—' : clock(jd, e.sky.base));
	return row('当日升落', [['升起', at(day.rise)], ['过中天', at(day.transit)], ['落下', at(day.set)]], day.top !== null && day.top !== undefined ? `过中天时高 ${Math.round(day.top)}°` : '过中天就是走到最高处');
}

// 此刻看得见吗:地平下看不见;推算点只说在不在地平上;白天除日月外都被天光盖住
const EYE_LIMIT = 6;                          // 肉眼看得见的星到六等为止
const FAINT = ['Neptune', 'Pluto'];           // 亮度一时取不到(正在播放)时,这两颗与小行星照暗的说
function seenRow(seen, body, real, sun, mag){
	if(seen <= 0){ return row('看得见吗', '在地平以下', '转到脚下去了'); }
	if(!real){ return row('看得见吗', '在地平以上', '推算点，天上没有实体'); }
	const day = sun && sun.alt > -6 && !(body && (body.id === 'Sun' || body.id === 'Moon'));
	if(day){ return row('看得见吗', '在地平以上', '白天，太亮看不出'); }
	const dim = Number.isFinite(mag) ? mag > EYE_LIMIT : !!body && (body.kind === 'minor' || FAINT.includes(body.id));
	return dim ? row('看得见吗', '在地平以上', '太暗，肉眼看不到') : row('看得见吗', '看得见', '正在天上');
}

// 某个方向在各坐标系里的数。body = 命盘里的星(数用它自己的)
function placeRows(e, hor, body, mode, mag){
	const n = e.now, eq = body ? [body.ra, body.decl] : toSpherical(applyT(n.eqToHor, hor)), ecl = body ? [body.trop, body.lat] : toSpherical(applyT(n.eclToHor, hor)), j = applyT(n.j2000ToHor, hor), gal = toSpherical(apply(J2000_TO_GALACTIC, j)), j2000 = toSpherical(j);
	const [az0, alt0] = horizonAngles(hor), az = body ? body.az : az0, alt = body ? body.alt : alt0, seen = body ? body.altSeen : alt + refractionDeg(alt), lon = body ? body.lon : norm360(ecl[0] - n.shift);
	const real = !body || body.kind === 'planet' || body.kind === 'minor', sun = n.byId.Sun, ha = wrap180(n.lst - eq[0]), min = Math.round(Math.abs(ha) * 4);
	const m = mansionAt(e.mansions || [], eq[0]), k = body ? body.sign : signIndex(lon), inside = body ? body.inside : norm360(lon) - signIndex(lon) * 30, house = body ? body.house : houseOf(n.cusps, lon), spans = e.catalog.spans, fig = real && spans && spans.length ? e.catalog.figureByKey[constellationAt(j, spans)] : null;
	const out = [seenRow(seen, body, real, sun, mag),
		row('高度', signedDegMin(seen), '地平是 0°，头顶是 90°'), row('方位', [keep(windOf(az, mode)), wrapDegMin(az)], '正北为 0°，顺时针数'),
		riseRow(e, dayOf(e, body && (body.kind === 'planet' || body.kind === 'minor') ? body.id : null, eq[0], eq[1])),
		row('时角', [ha < 0 ? '东' : '西', `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`], ha < 0 ? '还没走到最高点' : '已经过了最高点'),
		row('星座度数', [signGlyph(k), ZODIAC[k], signDegMin(inside)], '沿黄道量，每座三十度'), house ? row('落在哪宫', PALACES[house - 1], `第 ${house} 宫`) : null,
		m ? row('二十八宿', [`${m.name}宿`, degMin(m.into)], GROUP_NAMES[m.group]) : null, fig ? row('天上的星座', keep(figureName(fig, mode)), '按天文上的边界分，与黄道十二宫不是一回事') : null,
	];
	if(body && body.speed !== null && body.kind !== 'lot'){ out.push(row('每天走', signedDegMin(body.speed), body.id === 'North Node' || body.id === 'South Node' ? '交点本来就倒着走' : (body.retro ? '逆行' : '顺行'))); }
	out.push(
		row('黄经 黄纬', [wrapDegMin(ecl[0]), signedDegMin(ecl[1])], n.shift ? '从春分点量起的回归黄经' : '离黄道多远，看黄纬'), row('赤经 赤纬', [hourMin(eq[0]), signedDegMin(eq[1])], '天上的经纬度'),
		row('银经 银纬', [wrapDegMin(gal[0]), signedDegMin(gal[1])], '以银河为准的经纬度；银纬近零即在银河里'), row('星图坐标', [hourMin(j2000[0]), signedDegMin(j2000[1])], '历元 2000 的赤经赤纬，查星图用'),
		signedDegMin(seen) !== signedDegMin(alt) ? row('真高度', signedDegMin(alt), '去掉大气折射以后的高度') : null,
	);
	return out.filter(Boolean);
}

function aspectRows(e, id){
	return (e.aspects || []).filter((x)=>x.a === id || x.b === id).sort((a, b)=>a.orb - b.orb).map((x)=>{
		const other = x.a === id ? x.b : x.a, g = glyphOf(other), mark = AstroText.AstroMsg[`Asp${x.asp}`];
		return { label: null, ref: `b:${other}`, value: [mark ? glyph(mark) : `${x.asp}°`, g ? glyph(g) : '', nameOf(other, e.sky.objects[other])].filter(Boolean), note: PHASES[x.phase] || '', tail: degMin(x.orb) };
	});
}

// 天文馆那份资料里只取「看上去 / 它本身 / 变星 / 双星」几组(位置已在上面写过)
const LOOK_GROUPS = ['看上去', '它本身', '变星', '双星'];
const looksOf = (e, sel, mode)=>{
	const scene = e.playing ? null : e.looks(), info = scene && (sel.kind !== 'body' || scene.bodies[sel.id]) ? objectInfo(sel, scene, e.catalog, mode) : null;
	return info ? { info, groups: info.groups.filter((g)=>LOOK_GROUPS.includes(g.title)).map((g)=>({ title: g.title, rows: g.rows.map((r)=>row(r[0], r[2] === 'keep' ? keep(r[1]) : r[1].replace(/ 等$/, ''), r[0] === '亮度' ? '星等，数越小越亮' : null)) })) } : { info: null, groups: [] };
};

function skyGroup(e){
	const n = e.now, sun = n.byId.Sun, moon = n.byId.Moon, age = sun && moon ? norm360(moon.lon - sun.lon) : null;
	return { title: '观测状态', rows: [
		sun ? row('天色', skyState(sun.alt), null) : null, sun ? row('太阳高度', signedDegMin(sun.alt)) : null, age !== null ? row('月相', phaseName(age)) : null, age !== null ? row('月面照亮', `${Math.round((1 - Math.cos(age * D2R)) * 50)}%`) : null,
		row('本地恒星时', hourMin(n.lst)), row('黄赤交角', degMin(n.eps)), row(n.lat >= 0 ? '北天极高度' : '南天极高度', degMin(n.lat)),
	].filter(Boolean) };
}

const span = (a, b)=>[wrapDegMin(a), '–', wrapDegMin(b)];
const listOf = (e, test)=>e.bodies.filter(test).map((x)=>({ label: null, ref: `b:${x.id}`, value: [glyphOf(x.id) ? glyph(glyphOf(x.id)) : '', nameOf(x.id, x.obj)].filter(Boolean), tail: signDegMin(x.inside), note: null, sign: x.sign }));

/** e = 引擎(取此刻的天空、宿界、星表);返回 null = 没有可说的 */
export function detailOf(e, ref, mode){
	const n = e.now, k = kindOf(ref), id = restOf(ref);
	if(!ref || !n){ return null; }
	const out = { ref, title: e.nameOf(ref, mode), said: namedAlready(ref, mode), names: [], type: '', say: '', glyph: null, groups: [] };
	if(!out.title && k !== 'r'){ out.title = k === 's' ? '一颗恒星' : ''; if(k !== 's'){ return null; } }
	const place = (hor, body, mag)=>({ title: '此刻在哪里', rows: placeRows(e, hor, body, mode, mag) }), add = (g)=>{ if(g && g.rows.length){ out.groups.push(g); } };
	if(k === 'b'){
		const b = n.byId[id];
		if(!b){ return null; }
		const kind = b.kind === 'lot' && !BODY_KIND[id] ? LOT_KIND : BODY_KIND[id] || ['推算点', ''];
		Object.assign(out, { type: kind[0], say: kind[1], glyph: glyphOf(id), body: b });
		const scene = e.playing ? null : e.looks();
		add(place(b.hor, b, scene && scene.bodies[id] ? scene.bodies[id].mag : undefined));
		if(b.kind === 'planet' || b.kind === 'minor'){ looksOf(e, { kind: 'body', id }, mode).groups.forEach(add); }
		add({ title: '与谁成相位', rows: aspectRows(e, id) });
	}
	else if(k === 's'){
		const s = starOf(e.catalog, ref);
		if(!s){ return null; }
		const look = looksOf(e, { kind: 'star', star: s }, mode), a = s.hip ? e.catalog.asterismOf(s.hip) : null;
		Object.assign(out, { type: '一颗恒星', names: look.info ? look.info.names.concat(look.info.ids || []) : [], title: out.title || (look.info && look.info.title) || '' });
		if(a){ out.belongs = { ref: `a:${a.i}`, text: mode === 'en' ? a.english || a.name : a.name, said: mode === 'en' }; }
		add(place(e.where(ref), undefined, s.mag)); look.groups.forEach(add);
	}
	else if(k === 'd'){
		const o = e.catalog.dso[Number(id)], look = looksOf(e, { kind: 'dso', o }, mode);
		Object.assign(out, { type: look.info ? look.info.type : '星云星团', names: look.info ? look.info.names.concat(look.info.ids || []) : [] });
		add(place(e.where(ref), undefined, o.mag === null ? undefined : o.mag)); look.groups.forEach(add);
	}
	else if(k === 'a' || k === 't' || k === 'f'){
		const a = k === 'a' ? e.catalog.asterisms[Number(id)] : null;
		out.type = k === 'a' ? '星官' : (k === 't' ? '垣墙' : '星座');
		if(a){ out.say = a.group; }
		add(place(e.where(ref)));
		const stars = a ? a.stars.filter((s)=>s.hip).map((s)=>e.catalog.starByHip(s.hip)) : (k === 'f' ? e.catalog.brightestIn(id, 9) : []);
		add({ title: '其中的星', rows: stars.filter(Boolean).map((s)=>({ label: null, ref: `s:${s.tier}.${s.index}`, value: keep(nameOfRef(`s:${s.tier}.${s.index}`, e.field, e.sky, mode) || `HIP ${s.hip}`), tail: s.mag.toFixed(1), note: null })).map((r)=>({ ...r, value: [r.value] })) });
	}
	else if(k === 'h'){
		const i = Number(id) - 1, c = n.cusps;
		if(!c){ return null; }
		const size = norm360(c[(i + 1) % 12] - c[i]);
		Object.assign(out, { type: `第 ${id} 宫`, glyph: null, number: id });
		add({ title: '宫位', rows: [row('宫头', [signGlyph(signIndex(c[i])), ZODIAC[signIndex(c[i])], signDegMin(norm360(c[i]) % 30)]), row('宫尾', [signGlyph(signIndex(c[(i + 1) % 12])), ZODIAC[signIndex(c[(i + 1) % 12])], signDegMin(norm360(c[(i + 1) % 12]) % 30)]), row('跨多宽', degMin(size), '沿黄道量'), row('宫头黄经', wrapDegMin(c[i]))] });
		add({ title: '落在这一宫的', rows: listOf(e, (x)=>x.house === i + 1) });
	}
	else if(k === 'x'){ Object.assign(out, { type: '四轴', say: AXIS_KIND[id] }); add(place(e.where(ref))); }
	else if(k === 'z'){
		const i = Number(id);
		Object.assign(out, { type: '黄道十二座', glyph: AstroText.AstroMsg[SIGN_IDS[i]] });
		add({ title: '范围', rows: [row('黄经', span(i * 30, i * 30 + 30), '沿黄道量，每座三十度')] });
		add({ title: '落在这一座的', rows: listOf(e, (x)=>x.sign === i) });
	}
	else if(k === 'm'){
		const m = (e.mansions || []).find((x)=>x.name === id);
		if(!m){ return null; }
		Object.assign(out, { type: '二十八宿', say: GROUP_NAMES[m.group] });
		add({ title: '这一宿', rows: [row('宿度', degMin(m.width), '沿赤道量，从距星到下一宿的距星'), row('赤经', [hourMin(m.ra), '–', hourMin(m.ra + m.width)])] });
		add({ title: '落在这一宿的', rows: e.bodies.filter((x)=>norm360(x.ra - m.ra) < m.width).map((x)=>({ label: null, ref: `b:${x.id}`, value: [glyphOf(x.id) ? glyph(glyphOf(x.id)) : '', nameOf(x.id, x.obj)].filter(Boolean), tail: degMin(norm360(x.ra - m.ra)), note: null })) });
	}
	else if(k === 'c'){ if(!CIRCLES[id]){ return null; } Object.assign(out, { type: '大圈', say: CIRCLES[id][1] }); }
	else if(k === 'p'){
		if(id === 'here'){ out.type = '地球'; add({ title: '这一处', rows: [row('纬度', signedDegMin(n.lat), '北纬为正'), row('经度', signedDegMin(n.lon), '东经为正')] }); }
		else if(POINTS[id]){ Object.assign(out, { type: '天上的定点', say: POINTS[id][1] }); add(place(e.where(ref))); }
	}
	else if(k === 'w'){ Object.assign(out, { type: '地平方位' }); add({ title: '方位', rows: [row('方位', wrapDegMin(Number(id)), '正北为 0°，顺时针数')] }); }
	else if(k === 'r'){
		const [a, b, asp] = id.split('|'), x = (e.aspects || []).find((q)=>q.a === a && q.b === b && `${q.asp}` === asp), A = n.byId[a], B = n.byId[b];
		if(!x || !A || !B){ return null; }
		Object.assign(out, { title: null, pair: [a, b].map((q)=>({ ref: `b:${q}`, glyph: glyphOf(q), name: nameOf(q, e.sky.objects[q]) })), glyph: AstroText.AstroMsg[`Asp${asp}`], type: '相位' });
		add({ title: '这一相位', rows: [row('相距', degMin(Math.abs(wrap180(A.lon - B.lon)))), row('相位', `${asp}°`), row('容许度', degMin(x.orb), PHASES[x.phase] || null)] });
	}
	else if(k === 'q'){ out.type = '星空中的一处'; if(!fixedDir(ref, e.field)){ return null; } add(place(e.where(ref))); }
	if(k !== 'h' && k !== 'z' && k !== 'm' && k !== 'r'){ add(skyGroup(e)); }
	return out;
}

/** 换了中心以后的细目:从那里看它落在哪、多远、多快 */
export function centreDetail(e, ref){
	const m = e.around, b = m && kindOf(ref) === 'b' ? m.byId[restOf(ref)] : null;
	if(!b){ return null; }
	const k = b.sign, orbit = m.orbits[b.id];
	return { ref, title: b.id === 'Earth' ? '地球' : nameOf(b.id), type: b.id === 'Earth' ? '行星' : (BODY_KIND[b.id] || ['行星'])[0], say: '', names: [], glyph: glyphOf(b.id), groups: [
		{ title: '从那里看过去', rows: [row('星座度数', [signGlyph(k), ZODIAC[k], signDegMin(b.inside)], '沿黄道量，每座三十度'), row('黄经 黄纬', [wrapDegMin(b.lon), signedDegMin(b.lat)]), row('距离', `${Number(b.dist).toFixed(4)} AU`), Number.isFinite(b.speed) ? row('每天走', signedDegMin(b.speed), b.speed < 0 ? '逆行' : '顺行') : null, orbit && orbit.closed && orbit.periodDays ? row('绕行一圈', orbit.periodDays < 800 ? `${orbit.periodDays.toFixed(1)} 天` : `${(orbit.periodDays / 365.25).toFixed(2)} 年`) : null].filter(Boolean) },
		{ title: '与谁成相位', rows: m.aspects.filter((x)=>x.a === b.id || x.b === b.id).map((x)=>{ const o = x.a === b.id ? x.b : x.a, mark = AstroText.AstroMsg[`Asp${x.aspect}`]; return { label: null, ref: `b:${o}`, value: [mark ? glyph(mark) : `${x.aspect}°`, glyphOf(o) ? glyph(glyphOf(o)) : '', o === 'Earth' ? '地球' : nameOf(o)].filter(Boolean), tail: degMin(Math.abs(x.orb)), note: x.applying === undefined ? null : (x.applying ? '入相' : '出相') }; }) },
	].filter((g)=>g.rows.length) };
}
