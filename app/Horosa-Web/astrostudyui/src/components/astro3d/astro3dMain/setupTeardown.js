// 3D 星盘 · 搭建与释放:初始化、整体销毁、应用选项、性能面板、场景 / 相机 / 渲染器 / 底图
// 从 Astro3D.js 按职责拆出的 Astro3D 方法:this 仍是 Astro3D 实例,门面里 mixinMethods(Astro3D, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import * as THREE from 'three';
import { safeLocalStorageSet } from '../../../utils/safeStorage';
import Stats from 'three/examples/jsm/libs/stats.module';
import { ensureAstroFont } from '../labelSprite';
import { ChartOptKey, defaultChartOpt, styleOf, switchStyle } from './sceneConst';
import { backdropTexture, spacePalette } from './skyPalette';

export const setupTeardownMethods = {
	init(){
		// 占星字形字体:首绘时若未就绪,就绪后已画的字会自动重画一遍,这里只补帧
		ensureAstroFont().then(()=>this.wake(2));

		this.registerClick();
		this.hidePlanetHint();

		this.initScene();
		this.initCamera();
		this.initRenderer();
		this.initStats();
		this.initOrbit();
		this.initLight();
		this.initMesh();
		this.applyBackground();

		this.disposed = false;
		this.animate();
	},

	/** 整场拆掉(下一步必接 rebuildSceneGraph) */
	disposeMesh(){
		this.disposed = true;
		if(this.group){ this.disposeGroupDeep(this.group); }
		if(this.frame){ this.scene.remove(this.frame); }
		[this.beijiMap, this.beidouMap, this.su28Map, this.su28VirMap, this.starMap, this.planetMap, this.planetEarthMap].forEach((m)=>m.clear());
		this.aspectGroup = null; this.houseGroup = null; this.axesGroup = null;
		this.realGroup = null; this.horizonGroup = null;
		this.earthMesh = null; this.earthAxes = null; this.zenithRay = null; this.sunDirectLight = null;
	},

	dispose(){
		this.disposed = true;
		if(this.rafId){
			window.cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
		// 覆盖组(含换系动画中的退休组)先释放:sprite 画布纹理只有它自己认得
		this.disposePctr();
		this.unregisterClick();
		if(this.scene){
			this.disposeMesh();
			if(this.scene.background && this.scene.background.dispose){ this.scene.background.dispose(); }
			this.scene.background = null;
		}
		if(this.renderer){
			this.renderer.dispose();
			this.renderer.forceContextLoss();
		}
		if(this.orbits && this.orbits.dispose){
			this.orbits.dispose();   // OrbitControls 在 canvas 上挂的 pointer/wheel/contextmenu 监听器,不释放则闭包吊住整个 Astro3D 实例,连带其图形资源不被 GC
			this.orbits = null;
		}
		if(this.stats && this.stats.dom && this.stats.dom.parentNode){ this.stats.dom.parentNode.removeChild(this.stats.dom); }
		this.stats = null;
	},

	// —— 设置项统一入口:写 chartOpt → 落盘 → 按键应用到场景 → 补帧。右栏面板只调本方法,绝不直改 chartOpt ——
	applyOption(key, val){
		if(key === '样式'){ this.applyStyle(val); return; }
		this.chartOpt[key] = val;
		safeLocalStorageSet(ChartOptKey, JSON.stringify(this.chartOpt));
		switch(key){
			case '摄像机旋转': this.orbits.autoRotate = val; break;
			case '摄像机视野': this.camera.fov = val; this.camera.updateProjectionMatrix(); break;
			case '摄像机天球经度':
			case '摄像机天球纬度':
			case '摄像机与球心距离': this.setupCameraPos(); break;
			case '天顶朝上': this.updateTilt(); this.setupCameraPos(); break;
			case '隐藏地球':
			case '地球自转轴':
			case '隐藏地球附近星体': this.hideEarth(); break;
			case '赤道圈': case '子午圈': case '卯酉圈': this.initRealCircles(); break;
			case '地平圈': this.initRealCircles(); this.hideEarth(); break;
			case '宫位线': this.initHouses(this.radius); break;
			case '星盘背景': this.applyBackground(); break;
			case '太阳光颜色':
			case '太阳光强度':
				this.group.traverse((o)=>{ if(o.name === 'SunHalo' && o.material){ this.tintSunHalo(o); } });
				break;
			case '环境光颜色':
			case '环境光强度':
				this.starGroups().forEach((g)=>g.traverse((o)=>{ if(o.isSprite){ this.applyAmbientToSprite(o); } }));
				break;
			case '恒星距离行星圈': case '恒星半径': case '星名': this.rebuildStars(); break;
			case '使用虚拟28宿':
			case '隐藏28宿距星':
			case '隐藏北极和北斗':
			case '隐藏其它恒星':
			case '显示斗柄连线': this.applyStarVisibility(); break;
			case '黄道盘': case '经纬网': case '天球线条颜色': case '文本颜色': this.rebuildAll(); break;
			default: break;
		}
		this.wake(2);
	},

	/** 换画法(简洁 / 浑天仪):两边的开关各记各的,换完整场重画、镜头回到该画法的取景 */
	applyStyle(style){
		this.chartOpt = switchStyle(this.chartOpt, style);
		safeLocalStorageSet(ChartOptKey, JSON.stringify(this.chartOpt));
		this.rebuildAll();
		if(this.chartMode === 'geo'){ this.setupCameraPos(); }
		this.applyBackground();
		this.wake(3);
	},

	/** 全部显示设置回到缺省(画法不变) */
	resetOptions(){
		this.chartOpt = defaultChartOpt(styleOf(this.chartOpt));
		safeLocalStorageSet(ChartOptKey, JSON.stringify(this.chartOpt));
		this.orbits.autoRotate = false;
		this.camera.fov = this.chartOpt['摄像机视野'];
		this.rebuildAll();
		this.wake(2);
	},

	/** 按现行选项整场重建(颜色 / 主题变化) */
	rebuildAll(){
		this._morphToken = (this._morphToken || 0) + 1;   // 取消在途补间
		this._tweenActive = false;
		const keep = this.camera ? this.camera.position.clone() : null;
		this.disposeMesh();
		this.rebuildSceneGraph();
		if(keep && this.chartMode === 'geo'){ this.camera.position.copy(keep); this.camera.lookAt(this.scene.position); }
		this.disposed = false;
	},

	initStats() {
		// Stats 面板走 debug 门控:localStorage horosa.debug.astro3dStats='1' 后重进 3D 页
		try{
			if(window.localStorage.getItem('horosa.debug.astro3dStats') !== '1'){
				this.stats = null;
				return;
			}
		}catch(e){
			this.stats = null;
			return;
		}
		let stats = new Stats();
		let dom = document.getElementById(this.chartId);
		dom.appendChild(stats.domElement);
		stats.domElement.style = 'position: absolute; left: 3px; top: 0px;'
		this.stats = stats;
	},

	initScene(){
		this.scene = new THREE.Scene();
		this.buildGroups();
	},

	buildGroups(){
		this.frame = new THREE.Group();
		this.group = new THREE.Group();
		this.skyGroup = new THREE.Group();
		this.earthGroup = new THREE.Group();
		this.lightGroup = new THREE.Group();
		this.starGroup = new THREE.Group();
		this.beidouGroup = new THREE.Group();
		this.beijiGroup = new THREE.Group();
		this.su28Group = new THREE.Group();
		this.su28VirGroup = new THREE.Group();
		this.doubingGroup = new THREE.Group();
		this.group.add(this.skyGroup, this.earthGroup, this.lightGroup, this.doubingGroup, ...this.starGroups());
		this.frame.add(this.group);
		this.scene.add(this.frame);
	},

	initCamera(){
		this.camera = new THREE.PerspectiveCamera(this.chartOpt['摄像机视野'], this.width / this.height, this.radius * 0.02, this.radius * (this.maxCamDistRatio + 3));
		this.setupCameraPos();
	},

	initRenderer(){
		this.renderer = new THREE.WebGLRenderer({ antialias: true });
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.setSize(this.width, this.height);
		// pixelRatio 封顶 2 —— Retina 3x 屏上 3x 渲染面积是 2.25 倍无感知税
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

		let dom = document.getElementById(this.chartId);
		this.renderer.domElement.setAttribute('role', 'img');
		this.renderer.domElement.setAttribute('aria-label', '三维星盘画面；各星的位置列在右栏');
		dom.appendChild(this.renderer.domElement);

		// WebGL 上下文丢失自愈:lost 须 preventDefault(默认行为 = 永不 restore)并停循环;
		// restored → 材质 / 纹理由 three 重新上传,拉起渲染循环补帧即可。
		this.renderer.domElement.addEventListener('webglcontextlost', (ev)=>{
			ev.preventDefault();
			this._contextLost = true;
			if(this.rafId){
				window.cancelAnimationFrame(this.rafId);
				this.rafId = null;
			}
		}, false);
		this.renderer.domElement.addEventListener('webglcontextrestored', ()=>{
			this._contextLost = false;
			this.wake(3);
		}, false);
	},

	/** 底图与远景雾:用户选过底色用纯色,否则跟主题;离开地心后一律夜色 */
	applyBackground(){
		if(!this.scene){ return; }
		if(this.scene.background && this.scene.background.dispose){ this.scene.background.dispose(); }
		const space = this.chartMode !== 'geo';
		const pal = space ? spacePalette() : this.pal;
		const own = this.chartOpt['星盘背景'];
		this.scene.background = own ? new THREE.Color(own) : (!space && this.plain() ? new THREE.Color(pal.bgPlain) : backdropTexture(pal.bgInner, pal.bgOuter));
		this.scene.fog = space ? null : new THREE.Fog(new THREE.Color(own || pal.bgInner), 1, 10);
	},
};
