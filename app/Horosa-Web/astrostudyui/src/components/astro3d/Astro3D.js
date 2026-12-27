// 3D 星盘引擎:类定义在这里;模块级助手与类方法按职责拆在 ./astro3dMain/ 下,
// 方法拆片 paramsMorph · interaction · setupTeardown · cameraCenter · chartMeshes · labelLayout · globe · skyStars,类后 mixinMethods 挂回原型。读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
//
// 两种画法:简洁(细线天球、宫位、黄道圈与星体)与浑天仪(黄铜黄道盘 + 真实的地平 / 赤道 / 子午 / 卯酉圈 + 星空与球心的小地球)。
// 坐标:Y = 黄道北极;整盘绕 Y 转 (270° − 上升点),上升点恒在左。
import * as THREE from 'three';
import { safeLocalStorageSet } from '../../utils/safeStorage';
import { astro3dOnDemandEnabled } from '../../utils/perfFlags';
import { stepOrbits } from '../../utils/framePace';
import styles from './astro3d.less';
import { ChartOptKey, migrateChartOpt } from './astro3dMain/sceneConst';
import { mixinMethods } from '../../utils/mixinMethods';
import { paramsMorphMethods } from './astro3dMain/paramsMorph';
import { interactionMethods } from './astro3dMain/interaction';
import { setupTeardownMethods } from './astro3dMain/setupTeardown';
import { cameraCenterMethods } from './astro3dMain/cameraCenter';
import { chartMeshMethods } from './astro3dMain/chartMeshes';
import { labelLayoutMethods } from './astro3dMain/labelLayout';
import { globeMethods } from './astro3dMain/globe';
import { skyStarMethods } from './astro3dMain/skyStars';


class Astro3D {
	constructor(option){
		this.maxCamDistRatio = 30;
		this.radiusOffset = 50;
		this.initOption(option);
		// 调试口(排障用,localStorage horosa.debug.astro3d=1 时暴露;与 Stats 门控同族)
		try{ if(typeof window !== 'undefined' && window.localStorage && window.localStorage.getItem('horosa.debug.astro3d') === '1'){ window.__astro3d = this; } }catch(e){ /* 忽略 */ }

		this.scene = null;
		this.camera = null;
		this.renderer = null;
		this.orbits = null;
		this.stats = null;
		this.frame = null;            // 外层架:「天顶朝上」时整座仪器立起来
		this.group = null;
		this.skyGroup = null;
		this.earthGroup = null;
		this.lightGroup = null;

		this.planetMap = new Map();
		this.planetEarthMap = new Map();

		this.starMap = new Map();
		this.beidouMap = new Map();
		this.su28Map = new Map();
		this.su28VirMap = new Map();
		this.beijiMap = new Map();

		this.earthMesh = null;
		this.earthAxes = null;
		this.sunDirectLight = null;
		this.focusId = null;          // 点中的星(只突出它的相位线)

		let saved = null;
		try{ saved = JSON.parse(localStorage.getItem(ChartOptKey) || 'null'); }catch(e){ saved = null; }   // 本地值损坏 → 走默认,不让 3D 视图挂载抛错
		this.chartOpt = migrateChartOpt(saved);
		this.chartOpt['摄像机与球心距离'] = this.normalizeCamDistance(this.chartOpt['摄像机与球心距离']);
		if(saved && saved.look !== this.chartOpt.look){ safeLocalStorageSet(ChartOptKey, JSON.stringify(this.chartOpt)); }

		let dom = document.getElementById(this.chartId);
		this.planetHintDiv = document.createElement('div');
		this.planetHintDiv.className = styles.astro3dtap;
		dom.appendChild(this.planetHintDiv);

		this.disposed = false;
		this.rafId = null;

		// 多中心:'geo' = 本命浑天仪;其余中心时本命组隐藏,由 PlanetocentricMode 覆盖组接管
		this.chartMode = 'geo';
		this.pctrMode = null;         // 当前覆盖组(PlanetocentricMode 实例)
		this._pctrRetiring = null;    // 换系动画中淡出的旧覆盖组(收尾时释放)
		this._pctrShell = false;      // 半径档:false=sqrt 缩放(默认)/true=等半径壳层
		this._centerToken = 0;        // 换系动画接管令牌(快速连切时旧场即刻作废)
		this._centerTweenActive = false;   // 换系动画独立帧预算(不借共享 _tweenActive)

		this.mouseVec = new THREE.Vector2();
		this.clickHandler = this.clickHandler.bind(this);
		this.touchHandler = this.touchHandler.bind(this);
	}

	// —— 改时间滑移补间 ——
	// 拨时间 / 步进只换 chartObj 时不整场重建:行星按新旧黄经差的最短弧 ~600ms 滑到位,宫位组同旋,
	// 地平架与地球转到新姿态,恒星层不动(只随上升点整组转);相位线起步撤下,终帧按新盘重建并淡入。
	// 黄道制 / 宫制 / 南半球切换 = 坐标语义变化,仍整场重建。

	// —— 多中心换系动画 ——
	// 对两端都在的天体按 3D 位置 1.2s 缓动 + 逐星错峰;新旧中心体对飞;轨道 / 相位线淡入淡出。

	// —— 按需渲染 ——
	// idle 停 rAF;唤醒源:①拖转 / 缩放(含阻尼自续) ②setParams ③resize ④主题变化 ⑤点击 ⑥自转 / 补间。
	// kill-switch:horosa.perf.astro3dOnDemand=0 → 持续渲染。
	wake(frames = 1){
		this._wakeFrames = Math.max(this._wakeFrames || 0, frames);
		if(this.rafId === null || this.rafId === undefined){
			if(!this.disposed){
				// 🔴 不可同步调 animate():render→orbits.update() 在阻尼下会同步派发 'change'
				// 再进 wake,而 rafId 要到 animate 尾部才赋值,同步链上恒为 null → 无限递归
				// 栈爆(实爆:拖转)。先占位 rafId 再入帧,同步 re-entry 被上方判断挡住。
				this.rafId = window.requestAnimationFrame(()=>{
					this.animate();
				});
			}
		}
	}

	needsFrames(){
		if(this.orbits && this.orbits.autoRotate){
			return true;
		}
		if(this._tweenActive){
			return true;
		}
		if(this._centerTweenActive){
			return true;
		}
		return (this._wakeFrames || 0) > 0;
	}

	animate(){
		if(this.disposed){
			this.rafId = null;
			return;
		}
		if(!this.hide){
			this.render();
		}
		if(this._wakeFrames > 0){
			this._wakeFrames -= 1;
		}
		if(astro3dOnDemandEnabled() && !this.needsFrames()){
			// idle:停 rAF(交互事件/唤醒源会再拉起);hide 态同样停,解 hide 时 drawChart→wake
			this.rafId = null;
			return;
		}
		this.rafId = window.requestAnimationFrame(()=>{
			this.animate();
		});
	}

	render(){
		stepOrbits(this, this.orbits, 0.08);
		if(this.stats){
			this.stats.update();
		}

		if(this.renderer === null){
			return;
		}

		if(this.chartMode === 'geo'){ this.layoutLabels(); }
		// 远近层次:雾跟着相机走,近处清楚、球的背面自然退淡
		if(this.scene.fog){
			const d = this.camera.position.length();
			this.scene.fog.near = Math.max(1, d - this.radius * 0.5);
			this.scene.fog.far = d + this.radius * 3;
		}
		this.renderer.render(this.scene, this.camera);
	}

}
mixinMethods(Astro3D, paramsMorphMethods, interactionMethods, setupTeardownMethods, cameraCenterMethods, chartMeshMethods, labelLayoutMethods, globeMethods, skyStarMethods);   // 方法按职责拆在 ./astro3dMain/ 下(见各文件头),挂回原型

export default Astro3D;
