// 浑天仪 · 一帧的先后:底 → 远半圈 → 球里的东西 → 球面上的线、带、星 → 近半圈 → 星体 → 字。
import { dayness, backdrop, ballBody, ballRim, horizonRing, groundPlane, daylight, groundBelow, domeHorizon } from './ground';
import * as C from './circles';
import * as S from './stars';
import { milkyWay } from './milky';
import { bodyDots, aspectLines, pickRing, measureMarks, trailOf, analemmaOf } from './bodies';
import { earthBall } from './earth';
import { timeAt } from '../../planetarium/sky/observer';
import { AROUND } from './labels';

export function paintSky(b, e){
	const { ctx, layers: L, now, pal, globe } = b, F = e.field, m = e.mansions || [], civil = (jd)=>timeAt(jd, e.sky.base);
	(e.blocked || []).forEach((r)=>b.board.block(r[0], r[1], r[2], r[3]));
	b.board.padScale = globe || !L.air ? 1 : 1 - 0.6 * dayness(now.byId.Sun);
	backdrop(b);
	if(globe){
		if(L.horizon){ horizonRing(b, false); }
		ballBody(b);
	}
	else if(L.air){ daylight(b); }
	if(globe){ ctx.save(); ctx.beginPath(); ctx.arc(b.cam.cx, b.cam.cy, b.cam.R * Math.max(1, b.set.starShell) + 1, 0, Math.PI * 2); ctx.clip(); }
	if(F && L.milky){ milkyWay(b, F); }
	if(globe && L.horizon){ groundPlane(b); }
	if(globe){ ctx.restore(); }
	if(globe && L.earth){ earthBall(b, e.bodies); }
	if(L.gridEquator){ C.grid(b, now.eqToHor, pal.soft, 15, 15, { word: (l)=>`${l / 15}h` }); }
	if(L.gridEcliptic){ C.grid(b, now.eclToHor, pal.goldSoft, 30, 30, { shift: now.shift }); }
	if(L.gridGalactic){ C.grid(b, now.galToHor, pal.galactic, 30, 30); }
	if(L.gridHorizon){ C.horizonGrid(b); }
	if(L.gridMansion){ C.mansionGrid(b, m); }
	if(F){
		if(L.bounds){ S.boundLines(b, F); }
		if(L.figures){ S.figureLines(b, F); }
		if(L.stars){ S.starPoints(b, F); }
		if(L.dso){ S.deepSky(b, F); }
	}
	if(L.mansions){ C.mansionBand(b, m); }
	if(F){
		if(L.mansionLines || L.asterisms){ S.asterismLines(b, F); if(L.mansionLines){ S.leadStars(b, F); } }
		if(L.walls){ S.wallLines(b, F); }
		if(L.dipper){ S.dipper(b, F); }
	}
	if(L.equator){ C.equatorLine(b); }
	if(L.meridian){ C.meridianLine(b); }
	if(L.vertical){ C.verticalLine(b); }
	if(L.galactic){ C.galacticLine(b); }
	if(L.precession){ C.precessionRings(b, civil(now.jd).year); }
	if(L.aspects){ aspectLines(b, e.aspects || [], e.bodies); }
	if(L.zodiac){ C.zodiacBand(b); C.zodiacNames(b); }
	if(L.houses){ C.houseRing(b); }
	C.angles(b);
	if(L.poles){ C.poles(b); }
	if(L.analemma && e.year){ analemmaOf(b, e.year, civil); }
	if(L.trail && e.year && b.chosen && b.chosen.indexOf('b:') === 0 && now.byId[b.chosen.slice(2)]){ trailOf(b, b.chosen.slice(2), e.year, civil); }
	if(globe){
		ballRim(b);
		if(L.horizon){ horizonRing(b, true); }
	}
	else {
		groundBelow(b);
		if(L.horizon){ domeHorizon(b); }
	}
	if(L.ringNames){ C.ringNames(b); }
	if(F && L.starNames){ S.starLabels(b, F, L.dipper); }
	bodyDots(b, e.bodies);
	const v = e.where(b.chosen);
	if(v){ pickRing(b, v); }
	if(e.measure && e.measure.length){ measureMarks(b, e.measure.map((r)=>e.where(r)).filter(Boolean)); }
	const h = e.hoverText();
	if(h && h.at){ const p = b.at(h.at); if(p[2] > 0){ b.board.add({ t: h.text, px: b.px(14), color: pal.text, said: h.said }, [p], { pri: 99, must: true, spots: AROUND, gap: 12, pad: 0.85 }); } }
	b.board.flush(ctx, pal);
}
