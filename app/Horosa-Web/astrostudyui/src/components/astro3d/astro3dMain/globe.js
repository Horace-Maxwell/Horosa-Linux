// 3D 星盘 · 球心的小地球:真实海岸线,自转角由天顶赤经与出生地经度定,昼夜由当时太阳方向定;
// 出生地插一枚标记并引线到天顶。
import * as THREE from 'three';
import { sph } from '../sphMath';
import { RING, SUN_INTENSITY_DEFAULT } from './sceneConst';
import { skyFrameOf, equatorPoint, horizonPoint } from './skyFrames';

let landPromise = null;

function loadLand(){
	if(!landPromise){
		landPromise = import(/* webpackChunkName: "world-geo" */ '../../acg/world.geo.json').then((m)=>m.default || m).catch(()=>{ landPromise = null; return null; });
	}
	return landPromise;
}

/** 等距圆柱投影贴图:先把所有陆块描一圈海岸色,再用陆地色盖住,国界不出现,只剩海岸线 */
function drawEarthTexture(geo, pal){
	const W = 2048, H = 1024;
	const canvas = document.createElement('canvas');
	canvas.width = W; canvas.height = H;
	const ctx = canvas.getContext('2d');
	ctx.fillStyle = pal.ocean;
	ctx.fillRect(0, 0, W, H);
	ctx.strokeStyle = pal.grat;
	ctx.lineWidth = 1.4;
	ctx.beginPath();
	for(let lon = 0; lon <= 360; lon += 30){ ctx.moveTo((lon / 360) * W, 0); ctx.lineTo((lon / 360) * W, H); }
	for(let lat = 30; lat < 180; lat += 30){ ctx.moveTo(0, (lat / 180) * H); ctx.lineTo(W, (lat / 180) * H); }
	ctx.stroke();
	const path = ()=>{
		ctx.beginPath();
		geo.features.forEach((f)=>{
			const g = f.geometry;
			const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
			polys.forEach((poly)=>poly.forEach((ring)=>{
				ring.forEach((pt, i)=>{ const x = ((pt[0] + 180) / 360) * W, y = ((90 - pt[1]) / 180) * H; if(i){ ctx.lineTo(x, y); }else{ ctx.moveTo(x, y); } });
				ctx.closePath();
			}));
		});
	};
	path();
	ctx.lineJoin = 'round';
	ctx.strokeStyle = pal.coast; ctx.lineWidth = 6; ctx.stroke();
	ctx.fillStyle = pal.land; ctx.fill('evenodd');
	ctx.strokeStyle = pal.land; ctx.lineWidth = 2.4; ctx.stroke();
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

/** 场景坐标系里三个相互垂直的方向 → 旋转 */
export function quaternionOfBasis(x, y, z){
	const v = (p)=>new THREE.Vector3(p.x, p.y, p.z).normalize();
	return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(x), v(y), v(z)));
}

/** 盘面的地球朝向:地理经度 λ 对应赤经 = 天顶赤经 + (λ − 出生地经度) */
export function earthQuaternion(frame, gpsLon){
	const ra0 = frame.ramc - gpsLon;
	return quaternionOfBasis(equatorPoint(frame, ra0, 0, 1), equatorPoint(frame, 0, 90, 1), equatorPoint(frame, ra0 - 90, 0, 1));
}

/** 地平坐标架朝向:X 北 · Y 天顶 · Z 东 */
export function horizonQuaternion(frame){
	return quaternionOfBasis(horizonPoint(frame, 0, 0, 1), horizonPoint(frame, 0, 90, 1), horizonPoint(frame, 90, 0, 1));
}

export const globeMethods = {
	frameOf(chartObj, fields){
		const fallback = fields && fields.gpsLat ? fields.gpsLat.value : null;
		return skyFrameOf(chartObj, fallback);
	},

	gpsLonOf(chartObj, fields){
		let v = chartObj && chartObj.params ? chartObj.params.gpsLon : undefined;
		if((v === undefined || v === null) && fields && fields.gpsLon){ v = fields.gpsLon.value; }
		const n = Number(v);
		return v === undefined || v === null || v === '' || !Number.isFinite(n) ? null : n;
	},

	disposeEarth(){
		this.planetEarthMap.forEach((grp)=>{ this.disposeGroupDeep(grp); this.skyGroup.remove(grp); });
		this.planetEarthMap.clear();
		if(this.earthGroup){
			this.disposeGroupDeep(this.earthGroup);
			this.earthGroup.clear();
		}
		this.earthMesh = null;
		this.earthAxes = null;
	},

	initEarth(){
		this.disposeEarth();
		const r = this.radius * RING.earth;
		const u = this.unit();
		const pal = this.pal;
		const frame = this.skyFrame;
		const gpsLon = this.gpsLonOf(this.chartObj, this.fields);
		const globe = new THREE.Group();
		if(frame && gpsLon !== null){ globe.quaternion.copy(earthQuaternion(frame, gpsLon)); }
		const material = new THREE.MeshLambertMaterial({ color: new THREE.Color(pal.ocean) });
		const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), material);
		globe.add(ball);
		globe.userData.oriented = !!(frame && gpsLon !== null);
		this.earthMesh = globe;
		this.earthGroup.add(globe);
		loadLand().then((geo)=>{
			if(!geo || this.disposed || this.earthMesh !== globe){ return; }
			material.map = drawEarthTexture(geo, pal);
			material.color.set(0xffffff);
			material.needsUpdate = true;
			this.wake(2);
		});

		const axis = new THREE.Group();
		const pole = r * 1.55;
		axis.add(this.fatLine([0, -pole, 0, 0, pole, 0], pal.equator, 1.4, 0.85));
		const tag = this.text('北极', 13, pal.equator);
		tag.position.set(0, pole + 9 * u, 0);
		axis.add(tag);
		globe.add(axis);
		this.earthAxes = axis;

		// 出生地:地面一枚标记,沿铅垂线引到天顶
		if(frame && frame.lat !== null && gpsLon !== null){
			const p = sph(gpsLon, frame.lat, r * 1.01);
			const pin = new THREE.Mesh(new THREE.SphereGeometry(2.6 * u, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.fire) }));
			pin.position.set(p.x, p.y, p.z);
			globe.add(pin);
			const top = sph(gpsLon, frame.lat, this.radius);
			this.zenithRay = this.fatLine([p.x, p.y, p.z, top.x, top.y, top.z], pal.horizon, 1.2, 0.55);
			globe.add(this.zenithRay);
		}else{
			this.zenithRay = null;
		}

		this.initPlanets(r * 1.02, this.planetEarthMap, true);
		this.hideEarth();
	},

	/** 地球 / 自转轴 / 星下点三个开关一起落到场景 */
	hideEarth(){
		const on = !this.chartOpt['隐藏地球'];
		if(this.earthMesh){ this.earthMesh.visible = on; }
		if(this.earthAxes){ this.earthAxes.visible = !!this.chartOpt['地球自转轴']; }
		if(this.zenithRay){ this.zenithRay.visible = !!this.chartOpt['地平圈']; }
		const near = on && !this.chartOpt['隐藏地球附近星体'];
		this.planetEarthMap.forEach((grp)=>{ grp.visible = near; });
	},

	/** 太阳直射方向:地球昼夜分界跟着它走 */
	placeSunLight(lon, lat){
		if(!this.sunDirectLight){ return; }
		const p = sph(lon, lat, this.radius);
		this.sunDirectLight.position.set(p.x, p.y, p.z);
	},

	initLight(){
		const ambient = new THREE.AmbientLight(0xffffff, this.pal.dark ? 0.75 : 1.5);
		ambient.name = 'AmbientLight';
		this.lightGroup.add(ambient);
		this.sunDirectLight = new THREE.DirectionalLight(0xffffff, this.pal.dark ? SUN_INTENSITY_DEFAULT * 0.5 : 2.2);
		this.sunDirectLight.name = 'SunLight';
		this.lightGroup.add(this.sunDirectLight);
		const sun = this.chartObj.chart.objects.find((o)=>o.id === 'Sun');
		if(sun){
			this.placeSunLight(sun.lon, sun.lat);
			this.sunDirectLight.userData = { _vLon: sun.lon, _vLat: sun.lat };
		}
	},
};

