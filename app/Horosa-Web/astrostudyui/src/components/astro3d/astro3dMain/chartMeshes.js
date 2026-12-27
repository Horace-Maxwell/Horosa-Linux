// 3D 星盘 · 盘面网格:黄道盘、经纬网、宫位、星体与名牌、相位线、四轴、地平 / 赤道 / 子午 / 卯酉圈
// 从 Astro3D.js 按职责拆出的 Astro3D 方法:this 仍是 Astro3D 实例,门面里 mixinMethods(Astro3D, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial';
import * as AstroConst from '../../../constants/AstroConst';
import * as AstroText from '../../../constants/AstroText';
import * as AstroHelper from '../../astro/AstroHelper';
import { lineAspectsOf } from '../../../utils/aspectLines';
import { sph } from '../sphMath';
import { makeTextSprite, makeStarSprite, makeBadgeSprite } from '../labelSprite';
import { SUN_INTENSITY_DEFAULT, STYLE_PLAIN, colorToHex, ringOf, styleOf } from './sceneConst';
import { signColor, aspectColor, planetColor, brassMatcap, beadMatcap } from './skyPalette';
import { equatorPoint, spreadLabels } from './skyFrames';
import { horizonQuaternion } from './globe';

const D = Math.PI / 180;
const ANGLES = [AstroConst.ASC, AstroConst.DESC, AstroConst.MC, AstroConst.IC];
const ANGLE_TEXT = { [AstroConst.ASC]: 'Asc', [AstroConst.DESC]: 'Dsc', [AstroConst.MC]: 'MC', [AstroConst.IC]: 'IC' };

function circlePoints(at, n = 180){
	const out = [];
	for(let i = 0; i <= n; i += 1){ const p = at((360 * i) / n); out.push(p.x, p.y, p.z); }
	return out;
}

export const chartMeshMethods = {
	// 随画布放大而放大的尺寸单位(名牌、星点、环的粗细)
	unit(){ return Math.min(1.7, Math.max(0.72, this.radius / 430)); },

	plain(){ return styleOf(this.chartOpt) === STYLE_PLAIN; },
	ring(){ return ringOf(styleOf(this.chartOpt)); },

	lineColor(){ return this.chartOpt['天球线条颜色'] || this.pal.line; },
	textColor(){ return this.chartOpt['文本颜色'] || this.pal.text; },

	/** 有粗细的连线(像素宽,不随远近变细) */
	fatLine(flat, color, width, opacity = 1){
		const geometry = new LineGeometry();
		geometry.setPositions(flat);
		const material = new LineMaterial({ color: new THREE.Color(color), linewidth: width, transparent: true, opacity, depthWrite: false });
		material.fog = true;
		const line = new Line2(geometry, material);
		line.computeLineDistances();
		material.userData.base = opacity;
		return line;
	},

	thinLine(verts, color, opacity){
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
		const material = new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity, depthWrite: false });
		material.userData.base = opacity;
		return new THREE.LineSegments(geometry, material);
	},

	brassRing(radius, tube){
		const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 14, 240), this.brassMaterial());
		mesh.rotation.x = Math.PI / 2;
		return mesh;
	},

	brassMaterial(){
		return new THREE.MeshMatcapMaterial({ matcap: brassMatcap(this.pal) });
	},

	// 汉字名牌(恒星、方位、圈名)整句换成当前界面的说法;scope = 译表分区(二十八宿用宿名那一份)。度数与星曜字形不换
	text(str, size, color, family, scope = 'astrochart3D'){
		const sprite = makeTextSprite(str, { worldSize: size * this.unit(), color, fontFamily: family, scope: /[㐀-鿿]/.test(str) ? scope : undefined });
		sprite.material.depthWrite = false;
		sprite.renderOrder = 4;
		return this.steady(sprite);
	},

	initSkyBall(){
		const R = this.radius;
		// 天球没有球面:只有圈和线,看得穿
		this.initRealCircles();
		this.initGraticule(R);
		this.initWheel(R);
		this.initHouses(R);
		this.initPlanets(R, this.planetMap, false);
		this.initAspects();
		this.initAxesLines();
	},

	/** 经纬网:黄纬每 30° 一圈、黄经每 30° 一条,极淡,只给球一点骨架 */
	initGraticule(R){
		if(!this.chartOpt['经纬网']){ return; }
		const v = [];
		const seg = (a, b)=>{ v.push(a.x, a.y, a.z, b.x, b.y, b.z); };
		[-60, -30, 0, 30, 60].forEach((lat)=>{
			for(let i = 0; i < 360; i += 3){ seg(sph(i, lat, R), sph(i + 3, lat, R)); }
		});
		for(let lon = 0; lon < 360; lon += 30){
			for(let lat = -87; lat < 87; lat += 3){ seg(sph(lon, lat, R), sph(lon, lat + 3, R)); }
		}
		const mesh = this.thinLine(v, this.lineColor(), this.pal.dark ? 0.17 : 0.24);
		mesh.name = 'lonTicksMerged';
		this.skyGroup.add(mesh);
	},

	/** 外圈黄道盘:与平面盘同一套读法 —— 逐度刻度、十二星座分格与元素底色、两道黄铜环 */
	initWheel(R){
		this.wheelGroup = null;
		if(!this.chartOpt['黄道盘']){ return; }
		const g = new THREE.Group();
		g.name = 'wheel';
		this.wheelGroup = g;
		if(this.plain()){ this.initPlainWheel(g, R); this.skyGroup.add(g); return; }
		const RING = this.ring();
		const u = this.unit();
		const flat = (mesh)=>{ mesh.rotation.x = -Math.PI / 2; return mesh; };
		const plate = flat(new THREE.Mesh(new THREE.RingGeometry(R * RING.inner, R * RING.outer, 240), new THREE.MeshBasicMaterial({ color: new THREE.Color(this.pal.plate), transparent: true, opacity: this.pal.plateAlpha, side: THREE.DoubleSide, depthWrite: false })));
		plate.renderOrder = -2;
		g.add(plate);
		const div = [], ticks = [];
		const seg = (arr, lon, a, b)=>{ const p = sph(lon, 0, R * a), q = sph(lon, 0, R * b); arr.push(p.x, p.y, p.z, q.x, q.y, q.z); };
		for(let i = 0; i < 12; i += 1){
			const color = signColor(this.pal, i);
			const cell = flat(new THREE.Mesh(new THREE.RingGeometry(R * RING.inner, R * RING.outer, 24, 1, i * 30 * D, 30 * D), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: this.pal.tintAlpha, side: THREE.DoubleSide, depthWrite: false })));
			cell.renderOrder = -1;
			g.add(cell);
			seg(div, i * 30, RING.inner, RING.outer);
			const glyph = this.text(AstroText.AstroMsg[AstroConst.LIST_SIGNS[i]], 40, color, 'ywastrochart');
			const p = sph(i * 30 + 15, 0, R * (RING.inner + RING.outer) / 2);
			glyph.position.set(p.x, p.y, p.z);
			g.add(glyph);
		}
		for(let i = 0; i < 360; i += 1){
			const len = i % 10 === 0 ? 1 : (i % 5 === 0 ? 0.7 : 0.4);
			seg(ticks, i, RING.inner - (RING.inner - RING.tick) * len, RING.inner);
		}
		this.ringNumbers(g, (t)=>sph(t, 0, R * (RING.tick - 0.03)), this.pal.muted, 15);
		g.add(this.thinLine(div, this.pal.brass, 0.7));
		g.add(this.thinLine(ticks, this.pal.brass, this.pal.dark ? 0.55 : 0.7));
		g.add(this.brassRing(R * RING.inner, 1.5 * u));
		g.add(this.brassRing(R * RING.outer, 2.3 * u));
		this.skyGroup.add(g);
	},

	/** 圈上的度数:黄道每 15° 一个(黄经)、赤道每 10° 一个(赤经),贴着刻度放,被名牌压住时退淡 */
	ringNumbers(parent, at, color, size, step = 15){
		for(let t = 0; t < 360; t += step){
			const s = this.text(`${t}°`, size, color), p = at(t);
			s.name = 'ringNumber';
			s.position.set(p.x, p.y, p.z);
			parent.add(s);
		}
	},

	/** 简洁画法的黄道圈:两道细线夹十二星座,逐度刻度贴在里圈上,不铺底色 */
	initPlainWheel(g, R){
		const ring = this.ring(), color = this.lineColor();
		const circle = (k)=>{ const v = []; for(let i = 0; i <= 240; i += 1){ const p = sph(i * 1.5, 0, R * k); v.push(p.x, p.y, p.z); } return v; };
		g.add(this.fatLine(circle(ring.inner), color, 1.3, 0.8));
		g.add(this.fatLine(circle(ring.outer), color, 1, 0.5));
		const div = [], ticks = [];
		const seg = (arr, lon, a, b)=>{ const p = sph(lon, 0, R * a), q = sph(lon, 0, R * b); arr.push(p.x, p.y, p.z, q.x, q.y, q.z); };
		for(let i = 0; i < 12; i += 1){
			seg(div, i * 30, ring.inner, ring.outer);
			const glyph = this.text(AstroText.AstroMsg[AstroConst.LIST_SIGNS[i]], 27, this.pal.brass, 'ywastrochart');
			const p = sph(i * 30 + 15, 0, R * (ring.tick + ring.outer) / 2);
			glyph.position.set(p.x, p.y, p.z);
			g.add(glyph);
		}
		for(let i = 0; i < 360; i += 1){
			if(i % 30){ seg(ticks, i, ring.inner, ring.inner + (ring.tick - ring.inner) * (i % 10 === 0 ? 1.3 : (i % 5 === 0 ? 0.9 : 0.5))); }
		}
		this.ringNumbers(g, (t)=>sph(t, 0, R * (ring.inner - 0.045)), this.pal.muted, 15);
		g.add(this.thinLine(div, color, 0.5));
		g.add(this.thinLine(ticks, color, 0.42));
	},

	/** 宫位:每个宫头一条从黄道北极到南极的半圈,盘面上一小段分格线,宫号落在宫中间 */
	initHouses(R){
		// 宫轴组挂名引用 + 每宫记建盘经度(补间同旋按差值转组;终帧交账整组重建)
		if(this.houseGroup && this.houseGroup.parent){
			this.houseGroup.parent.remove(this.houseGroup);
			this.disposeGroupDeep(this.houseGroup);
		}
		const group = new THREE.Group();
		this.houseGroup = group;
		this.skyGroup.add(group);
		if(!this.chartOpt['宫位线']){ return; }
		const houses = this.chartObj.chart.houses, plain = this.plain(), RING = this.ring();
		for(let i = 0; i < houses.length; i += 1){
			const house = houses[i];
			const grp = new THREE.Group();
			const lon = house.lon;
			const num = Number(house.id.substr(5));
			const angular = num === 1 || num === 4 || num === 7 || num === 10;
			grp.userData._houseId = house.id;
			grp.userData._builtLon = lon;
			const arc = [];
			for(let lat = -90; lat <= 90; lat += 3){ const p = sph(lon, lat, R); arc.push(p.x, p.y, p.z); }
			grp.add(this.fatLine(arc, this.lineColor(), plain ? 1 : (angular ? 1.7 : 1), plain ? (angular ? 0.62 : 0.34) : (angular ? 0.75 : 0.42)));
			const a = sph(lon, 0, R * (plain ? 0.9 : 0.82)), b = sph(lon, 0, R * RING.inner);
			grp.add(this.fatLine([a.x, a.y, a.z, b.x, b.y, b.z], this.lineColor(), angular ? 1.7 : 1, angular ? 0.8 : 0.45));
			const label = this.text(String(num), plain ? 19 : 23, this.pal.muted);
			const p = sph(lon + house.size / 2, 0, R * 0.88);
			label.position.set(p.x, p.y, p.z);
			grp.add(label);
			group.add(grp);
		}
	},

	// —— 星体 ——

	/** 名牌错位表(按将要显示的星体算一次) */
	labelSpots(){
		const objs = this.chartObj.chart.objects.filter((o)=>this.planetDisp.has(o.id) && !(this.axesShown() && ANGLES.indexOf(o.id) >= 0));
		return spreadLabels(objs.map((o)=>({ id: o.id, lon: o.lon })), 8);
	},

	/** 给一颗星穿上外观:星体小球 + 光晕、到黄道面的垂线(看得出黄纬)、错位的名牌与引线 */
	dressPlanet(grp, planet, spot, near){
		grp.children.slice().forEach((c)=>{ this.disposeGroupDeep(c); grp.remove(c); });
		const u = this.unit();
		const bySign = (this.chartDispNum & AstroConst.CHART_PLANETCOLORWITHSIGN) === AstroConst.CHART_PLANETCOLORWITHSIGN;
		const color = planetColor(this.pal, planet, bySign);
		const angle = ANGLES.indexOf(planet.id) >= 0;
		const isSun = planet.id === AstroConst.SUN, isMoon = planet.id === AstroConst.MOON;
		const glyph = AstroText.AstroMsg[planet.id] || planet.id;
		if(near){
			const dot = makeStarSprite(color, 9 * u, 0.42, !this.pal.dark);
			grp.add(dot);
			const tag = this.text(glyph, 14, color, 'ywastrochart');
			tag.position.set(0, 10 * u, 0);
			grp.add(tag);
			return grp;
		}
		const r = this.radius * Math.cos(planet.lat * D);
		if(!angle){
			const plain = this.plain();
			const size = (isSun ? 7.5 : (isMoon ? 6 : 4.4)) * u * (plain ? 0.72 : 1);
			const orb = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), plain ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color) }) : isSun
				? new THREE.MeshBasicMaterial({ color: new THREE.Color(this.pal.polar) })
				: new THREE.MeshMatcapMaterial({ matcap: beadMatcap(), color: new THREE.Color(color) }));
			grp.add(orb);
			const halo = makeStarSprite(isSun ? this.pal.polar : color, size * (isSun ? 9 : 5.2), 0.12, !this.pal.dark);
			halo.material.opacity = plain ? 0 : (this.pal.dark ? 0.75 : 0.22);
			halo.visible = !plain;
			if(isSun){
				halo.name = 'SunHalo';
				halo.material.userData.base = halo.material.opacity;
				this.tintSunHalo(halo);
			}
			grp.add(halo);
			if(!plain && Math.abs(planet.lat) > 0.25){
				const drop = -this.radius * Math.sin(planet.lat * D);
				grp.add(this.thinLine([0, 0, 0, 0, drop, 0], color, 0.5));
				const foot = new THREE.Mesh(new THREE.CircleGeometry(2.2 * u, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
				foot.rotation.x = -Math.PI / 2;
				foot.position.y = drop;
				grp.add(foot);
			}
		}
		const s = spot || { dLon: 0, level: 0 };
		const dx = r * Math.sin(s.dLon * D), dz = r * (Math.cos(s.dLon * D) - 1);
		const turn = s.dLon * D;   // 错位后的名牌朝圆心收时的方向
		const h = ((angle ? 26 : 34) + s.level * 44) * u;
		const stem = this.thinLine([0, 0, 0, 0, 0, 0], color, 0.42);
		grp.add(stem);
		const glyphOnly = (this.chartDispNum & AstroConst.CHART_GLYPH_ONLY) === AstroConst.CHART_GLYPH_ONLY;
		const deg = AstroHelper.splitDegree(planet.signlon);
		const retro = !angle && planet.lonspeed < 0 && planet.id !== AstroConst.NORTH_NODE && planet.id !== AstroConst.SOUTH_NODE;
		const badge = makeBadgeSprite({
			glyph, note: glyphOnly ? '' : `${deg[0]}°${String(deg[1]).padStart(2, '0')}′`, mark: retro ? AstroText.AstroMsg.Retrograde || '' : '',
			color, noteColor: this.textColor(), markColor: this.pal.fire, worldSize: 60 * u,
		});
		grp.userData.tag = { badge, stem, dx, dz, h, turn, level: s.level };
		badge.renderOrder = 6;
		badge.material.fog = false;   // 名牌不随远近变淡,背面的星也读得清
		grp.add(this.steady(badge));
		this.placeLabel(grp, this._flat || 0);
		return grp;
	},

	// 太阳光两档的可见效果:日晕明暗与色调
	tintSunHalo(halo){
		const k = Number(this.chartOpt['太阳光强度']);
		if(Number.isFinite(k)){ halo.material.opacity = (halo.material.userData.base || 1) * Math.max(0, Math.min(1, k / SUN_INTENSITY_DEFAULT)); }
		halo.material.color.setHex(colorToHex(this.chartOpt['太阳光颜色']) || 0xffffff);
	},

	initPlanets(R, planetmap, near){
		const spots = near ? {} : this.labelSpots();
		this.chartObj.chart.objects.forEach((planet)=>{
			if(!this.planetDisp.has(planet.id)){ return; }
			if(ANGLES.indexOf(planet.id) >= 0 && (near || this.axesShown())){ return; }
			const grp = new THREE.Group();
			const p = sph(planet.lon, planet.lat, R);
			grp.position.set(p.x, p.y, p.z);
			grp.rotateY((planet.lon + 90) * D);   // 本地 +Z 朝外、+X 朝黄经增加、+Y 朝北
			grp.planet = planet;
			grp.name = planet.id;
			this.dressPlanet(grp, planet, spots[planet.id], near);
			planetmap.set(planet.id, grp);
			this.skyGroup.add(grp);
		});
	},

	/** 换时间落定后按新盘重画名牌(度数、错位、垂线都变了) */
	relabelPlanets(){
		const spots = this.labelSpots();
		this.planetMap.forEach((grp, id)=>{ if(grp.planet){ this.dressPlanet(grp, grp.planet, spots[id], false); } });
	},

	// —— 相位 ——

	initAspect(planetA, aspect, seen){
		const list = lineAspectsOf(this.chartObj, planetA.id, aspect);
		const three = (this.chartDispNum & AstroConst.CHART_THREEPLANETASP) === AstroConst.CHART_THREEPLANETASP;
		list.forEach((item)=>{
			if(!this.planetDisp.has(item.id)){ return; }
			if(!three && AstroConst.THREE_PLANETS.has(planetA.id) && AstroConst.THREE_PLANETS.has(item.id)){ return; }
			const key = [planetA.id, item.id].sort().join('|') + `|${item.asp}`;   // 两颗星各列一次,只画一条
			if(seen.has(key)){ return; }
			const a = this.planetMap.get(planetA.id), b = this.planetMap.get(item.id);
			if(!a || !b){ return; }
			seen.add(key);
			const orb = Number(item.orb);
			const tight = Number.isFinite(orb) ? Math.max(0, 1 - Math.abs(orb) / 9) : 0.5;   // 越准越亮越粗
			const color = aspectColor(this.pal, item.asp);
			const grp = new THREE.Group();
			grp.userData.pair = [planetA.id, item.id];
			grp.add(this.fatLine([a.position.x, a.position.y, a.position.z, b.position.x, b.position.y, b.position.z], color, this.plain() ? 1 + tight * 0.5 : 1 + tight * 1.3, this.plain() ? 0.24 + tight * 0.42 : 0.34 + tight * 0.5));
			const mark = this.text(AstroText.AstroMsg['Asp' + item.asp] || String(item.asp), 21, color, 'ywastrochart');
			mark.name = 'aspectMark';
			mark.position.copy(a.position).add(b.position).multiplyScalar(0.5);
			if(Number(item.asp) === 0){ mark.position.y -= 17 * this.unit(); }                 // 两颗挨在一起:符号放到它们下面,不压着星
			mark.material.userData.base = 1;
			grp.add(mark);
			this.aspectGroup.add(grp);
		});
	},

	initAspects(){
		// 相位线独立成组(补间需整组撤换 + 终帧重建淡入;仍挂 skyGroup 下)
		if(this.aspectGroup && this.aspectGroup.parent === this.skyGroup){
			this.clearAspects();
		}else{
			this.aspectGroup = new THREE.Group();
			this.skyGroup.add(this.aspectGroup);
		}
		if((this.chartDispNum & AstroConst.CHART_ASP_LINES) !== AstroConst.CHART_ASP_LINES){ return; }
		const table = (this.chartObj.aspects && this.chartObj.aspects.normalAsp) || {};
		const seen = new Set();
		Object.keys(table).forEach((key)=>{
			if(!this.planetDisp.has(key)){ return; }
			const planetA = AstroHelper.getObject(this.chartObj, key);
			if(planetA){ this.initAspect(planetA, table[key], seen); }
		});
		this.applyFocus();
	},

	/** 点中一颗星:只留它的相位线,其余压暗;点空处恢复 */
	applyFocus(){
		if(!this.aspectGroup){ return; }
		const id = this.focusId;
		this.aspectGroup.children.forEach((grp)=>{
			const on = !id || (grp.userData.pair || []).indexOf(id) >= 0;
			grp.traverse((o)=>{ if(o.material){ const base = o.material.userData.base || 1; o.material.transparent = true; o.material.opacity = on ? (id ? Math.min(1, base * 1.25) : base) : base * 0.1; } });
		});
	},

	// —— 四轴 ——

	axesShown(){ return (this.chartDispNum & AstroConst.CHART_ANGLELINE) === AstroConst.CHART_ANGLELINE; },

	initAxesLines(){
		if(this.axesGroup && this.axesGroup.parent){
			this.axesGroup.parent.remove(this.axesGroup);
			this.disposeGroupDeep(this.axesGroup);
		}
		this.axesGroup = new THREE.Group();
		this.skyGroup.add(this.axesGroup);
		if(!this.axesShown()){ return; }
		const u = this.unit(), plain = this.plain();
		const at = {};
		ANGLES.forEach((id)=>{
			const o = AstroHelper.getObject(this.chartObj, id);
			if(!o || !Number.isFinite(o.lon)){ return; }
			const p = sph(o.lon, 0, this.radius * this.ring().axis);
			at[id] = new THREE.Vector3(p.x, p.y, p.z);
			const deg = AstroHelper.splitDegree(o.signlon);
			const tag = makeBadgeSprite({
				plain: true, glyph: ANGLE_TEXT[id], note: `${deg[0]}°${String(deg[1]).padStart(2, '0')}′`,
				color: this.chartOpt['文本颜色'] || this.pal.brass, noteColor: this.pal.muted, worldSize: 52 * u,
			});
			tag.renderOrder = 6;
			tag.position.copy(at[id]).multiplyScalar(1.055);
			tag.material.fog = false;
			this.axesGroup.add(this.steady(tag));
		});
		const rod = (a, b, w)=>{
			if(!a || !b){ return; }
			if(plain){ this.axesGroup.add(this.fatLine([a.x, a.y, a.z, b.x, b.y, b.z], this.pal.brass, w > u ? 1.4 : 1, w > u ? 0.7 : 0.5)); return; }
			const dir = new THREE.Vector3().subVectors(b, a);
			const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w, w, dir.length(), 10, 1), this.brassMaterial());
			mesh.position.copy(a).add(b).multiplyScalar(0.5);
			mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
			this.axesGroup.add(mesh);
		};
		rod(at[AstroConst.ASC], at[AstroConst.DESC], 1.15 * u);
		rod(at[AstroConst.MC], at[AstroConst.IC], 0.8 * u);
	},

	// —— 真实天球上的几大圈 ——
	// 赤道随黄道固定;地平 / 子午 / 卯酉画在「北—天顶—东」坐标架里,换时间只转这副架子(补间也只插值它的姿态)

	initRealCircles(){
		[this.realGroup, this.horizonGroup].forEach((g)=>{
			if(g && g.parent){ g.parent.remove(g); this.disposeGroupDeep(g); }
		});
		this.realGroup = new THREE.Group();
		this.horizonGroup = null;
		this.skyGroup.add(this.realGroup);
		const frame = this.frameOf(this.chartObj, this.fields);
		this.skyFrame = frame;
		if(!frame){ return; }
		const R = this.radius;
		const tag = (parent, str, p, color, size)=>{ const s = this.text(str, size || 16, color); s.position.set(p.x, p.y, p.z); parent.add(s); };
		if(this.chartOpt['赤道圈']){
			this.realGroup.add(this.fatLine(circlePoints((t)=>equatorPoint(frame, t, 0, R)), this.pal.equator, this.plain() ? 1.2 : 1.6, 0.75));
			// 逐度刻度(赤经):10° 长、5° 中、其余短,南北各一半
			const ticks = [];
			for(let t = 0; t < 360; t += 1){
				const half = t % 10 === 0 ? 1.7 : (t % 5 === 0 ? 1.1 : 0.55);
				const p = equatorPoint(frame, t, -half, R), q = equatorPoint(frame, t, half, R);
				ticks.push(p.x, p.y, p.z, q.x, q.y, q.z);
			}
			this.realGroup.add(this.thinLine(ticks, this.pal.equator, 0.6));
			this.ringNumbers(this.realGroup, (t)=>equatorPoint(frame, t, 4.2, R), this.pal.equator, 15, 10);
			tag(this.realGroup, '赤道', equatorPoint(frame, frame.ramc + 38, -6, R * 1.02), this.pal.equator, 17);
		}
		if(frame.lat === null){ return; }
		const g = new THREE.Group();
		g.quaternion.copy(horizonQuaternion(frame));
		this.horizonGroup = g;
		this.skyGroup.add(g);
		const c = (t)=>Math.cos(t * D) * R, s = (t)=>Math.sin(t * D) * R;
		const at = (x, y, z)=>({ x: x * R, y: y * R, z: z * R });
		if(this.chartOpt['地平圈']){
			g.add(this.fatLine(circlePoints((t)=>({ x: c(t), y: 0, z: s(t) })), this.pal.horizon, 1.8, 0.85));
			tag(g, '正北', at(1.05, 0, 0), this.pal.horizon, 17);
			tag(g, '正南', at(-1.05, 0, 0), this.pal.horizon, 17);
			tag(g, '正东', at(0, 0, 1.05), this.pal.horizon, 17);
			tag(g, '正西', at(0, 0, -1.05), this.pal.horizon, 17);
			tag(g, '天顶方向', at(0, 1.1, 0), this.pal.horizon);
		}
		if(this.chartOpt['子午圈']){
			g.add(this.fatLine(circlePoints((t)=>({ x: c(t), y: s(t), z: 0 })), this.pal.meridian, 1.5, 0.75));
			tag(g, '子午圈', at(0.72, 0.76, 0), this.pal.meridian, 14);
		}
		if(this.chartOpt['卯酉圈']){
			g.add(this.fatLine(circlePoints((t)=>({ x: 0, y: s(t), z: c(t) })), this.pal.vertical, 1.5, 0.75));
			tag(g, '卯酉圈', at(0, 0.76, 0.72), this.pal.vertical, 14);
		}
	},
};
