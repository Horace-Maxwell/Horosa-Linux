// 3D 星盘 · 恒星层:二十八宿距星、北极与北斗、其他恒星、斗柄连线、星名;整盘网格的搭建顺序也在这里
// 从 Astro3D.js 按职责拆出的 Astro3D 方法:this 仍是 Astro3D 实例,门面里 mixinMethods(Astro3D, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import * as THREE from 'three';
import { sph } from '../sphMath';
import { makeStarSprite } from '../labelSprite';
import { RING, AMBIENT_INTENSITY_DEFAULT, colorToHex } from './sceneConst';

// 星等 → 光点大小(亮星大、暗星小);星等缺失按 3 等
function starSize(star){
	const m = Array.isArray(star.mag) ? Number(star.mag[0]) : Number(star.mag);
	return Math.max(5, 14 - (Number.isFinite(m) ? m : 3) * 2.2);
}
const shortName = (star)=>String(star.name || '').split(/[，,]/)[0];

export const skyStarMethods = {
	starRadius(){
		return this.radius * RING.star + (Number(this.chartOpt['恒星距离行星圈']) || 0) - 50;
	},

	initFixedStars(stars, tone, starmap, stargroup, isMansion){
		const r = this.starRadius();
		const scale = Math.max(0.3, (Number(this.chartOpt['恒星半径']) || 1.5) / 1.5) * this.unit();
		(stars || []).forEach((star)=>{
			if(!star || !Number.isFinite(star.lon) || !Number.isFinite(star.lat)){ return; }
			if(!isMansion && (this.su28Map.has(star.id) || this.beidouMap.has(star.id) || this.beijiMap.has(star.id))){ return; }
			const grp = new THREE.Group();
			const p = sph(star.lon, star.lat, r);
			grp.position.set(p.x, p.y, p.z);
			const dot = makeStarSprite(tone, starSize(star) * scale * (this.pal.dark ? 1 : 0.74), 0.16, !this.pal.dark);
			this.applyAmbientToSprite(dot);
			grp.add(dot);
			if(this.chartOpt['星名'] && shortName(star)){
				const tag = this.text(shortName(star), isMansion ? 15 : 12, tone, undefined, isMansion ? 'xiu' : undefined);
				tag.position.set(0, (isMansion ? 13 : 11) * this.unit(), 0);
				grp.add(tag);
			}
			grp.planet = star;
			grp.name = star.name;
			starmap.set(star.id, grp);
			stargroup.add(grp);
		});
	},

	initStars(){
		const c = this.chartObj.chart;
		this.initFixedStars(c.su28Adjust, this.pal.mansion, this.su28Map, this.su28Group, true);
		this.initFixedStars(c.su28Virtual, this.pal.mansion, this.su28VirMap, this.su28VirGroup, true);
		const beiji = [].concat(c.beiji || []);
		if(beiji.length){
			const polar = beiji[beiji.length - 1];   // 表末一颗 = 当前北极星
			this.initFixedStars(beiji.slice(0, -1), this.pal.star, this.beijiMap, this.beijiGroup);
			polar.isBeiji = true;
			this.initFixedStars([polar], this.pal.polar, this.beijiMap, this.beijiGroup);
		}
		this.initFixedStars(c.beidou, this.pal.dipper, this.beidouMap, this.beidouGroup);
		this.initFixedStars(c.fixedStars, this.pal.star, this.starMap, this.starGroup);
	},

	getStarObj(id){
		const mansions = this.chartOpt['使用虚拟28宿'] ? this.su28VirMap : this.su28Map;
		return this.beidouMap.get(id) || mansions.get(id) || this.starMap.get(id) || this.beijiMap.get(id);
	},

	/** 斗柄:北斗七星连线,再沿开阳—摇光的方向在天球上延长成一整圈(斗柄所指) */
	genDoubingLine(){
		const a = this.getStarObj('Mizar'), b = this.getStarObj('Alkaid');
		if(a && b){
			const r = this.starRadius();
			const from = a.position.clone().normalize(), axis = new THREE.Vector3().crossVectors(a.position, b.position).normalize();
			const pts = [];
			for(let i = 0; i <= 120; i += 1){ const v = from.clone().applyAxisAngle(axis, (i * 3 * Math.PI) / 180).multiplyScalar(r); pts.push(v.x, v.y, v.z); }
			this.doubingGroup.add(this.fatLine(pts, this.pal.dipper, 1.2, 0.5));
		}
		const chain = [];
		this.beidouMap.forEach((g)=>chain.push(g.position.x, g.position.y, g.position.z));
		if(chain.length >= 6){ this.doubingGroup.add(this.fatLine(chain, this.pal.dipper, 1.8, 0.85)); }
	},

	/** 恒星亮度(强度 → 透明度)与色调:建盘与运行时改共用一处 */
	applyAmbientToSprite(sprite){
		if(!sprite || !sprite.material || sprite.material.mtype !== 'StarSpriteMesh'){ return; }
		const k = Number(this.chartOpt['环境光强度']);
		if(Number.isFinite(k)){ sprite.material.opacity = Math.max(0, Math.min(1, k / AMBIENT_INTENSITY_DEFAULT)); }
		const col = colorToHex(this.chartOpt['环境光颜色']);
		if(Number.isFinite(col)){ sprite.material.color.setHex(col); }
	},

	starGroups(){
		return [this.starGroup, this.beidouGroup, this.beijiGroup, this.su28Group, this.su28VirGroup];
	},

	/** 各层恒星的显隐(开关存的是「隐藏…」) */
	applyStarVisibility(){
		const o = this.chartOpt;
		this.su28Group.visible = !o['隐藏28宿距星'] && !o['使用虚拟28宿'];
		this.su28VirGroup.visible = !o['隐藏28宿距星'] && !!o['使用虚拟28宿'];
		this.beidouGroup.visible = !o['隐藏北极和北斗'];
		this.beijiGroup.visible = !o['隐藏北极和北斗'];
		this.starGroup.visible = !o['隐藏其它恒星'];
		this.doubingGroup.visible = !!o['显示斗柄连线'];
	},

	/** 换了盘:星跟着新盘走。悬停数据每次换成新的;位置挪得看得出(约一年的岁差以上)才重建这一层 */
	followStars(){
		const c = this.chartObj.chart, by = (list)=>new Map((list || []).filter(Boolean).map((s)=>[s.id, s]));
		const polar = [].concat(c.beiji || []).slice(-1)[0], was = Array.from(this.beijiMap.values()).find((grp)=>grp.planet && grp.planet.isBeiji);
		if(polar){ polar.isBeiji = true; }
		const layers = [[this.su28Map, c.su28Adjust], [this.su28VirMap, c.su28Virtual], [this.beijiMap, [].concat(c.beiji || [])], [this.beidouMap, c.beidou], [this.starMap, c.fixedStars]];
		const moved = (!!polar && (!was || was.planet.id !== polar.id)) || layers.some(([map, list])=>{
			const next = by(list);
			return Array.from(map).some(([id, grp])=>{ const s = next.get(id), old = grp.planet; return !s || Math.abs(((s.lon - old.lon + 540) % 360) - 180) > 0.015 || Math.abs(s.lat - old.lat) > 0.015; });
		});
		if(moved){ this.rebuildStars(); return true; }
		layers.forEach(([map, list])=>{ const next = by(list); map.forEach((grp, id)=>{ grp.planet = next.get(id); }); });
		return false;
	},

	/** 恒星大小 / 远近 / 星名改了:只重建恒星层 */
	rebuildStars(){
		this.starGroups().concat([this.doubingGroup]).forEach((g)=>{ this.disposeGroupDeep(g); g.clear(); });
		[this.starMap, this.beidouMap, this.beijiMap, this.su28Map, this.su28VirMap].forEach((m)=>m.clear());
		this.initStars();
		this.genDoubingLine();
		this.applyStarVisibility();
	},

	initMesh(){
		const asc = this.chartObj.chart.objects.find((o)=>o.id === 'Asc');
		this.group.rotation.y = ((270 - (asc ? asc.lon : 270)) * Math.PI) / 180;   // 上升点恒在左,与平面盘同向
		this.initSkyBall();
		this.initEarth();
		this.initStars();
		this.genDoubingLine();
		this.applyStarVisibility();
		this.updateTilt();
		if(this.camera){ this.setupCameraPos(); }
	},
};
