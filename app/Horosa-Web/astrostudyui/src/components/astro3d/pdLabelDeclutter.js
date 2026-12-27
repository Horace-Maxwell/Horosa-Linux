// 主限天球 · 标注避让:每帧把可见标注投到屏幕,按重要度从高到低摆放,后摆的让先摆的。
//   · 屏幕字号固定(标注写明 em = 屏幕像素):画布大小、远近都不影响读字;拉近时字只略微变大,腾出来的空处自然多出几个标注。
//   · 位置冲突时先挪到旁边(上下左右各试一次),挪不开再按重要度收起;行星、四方点、选中的一对永远都在。
//   · 指到的那个临时升到最高一级,旁边的让开。
// 摆放算法 placeLabels 是纯函数;labelMethods 挂到 PDSphereEngine 原型上(见门面 mixinMethods)。
// 缩放、位移、淡入淡出只在绘制那一刻生效(onBeforeRender 改、onAfterRender 还原):选中 / 悬停 / 球心档各自改的 scale、opacity、visible 不受影响。
import { vLen } from './pdSphereMath';
import { easePart } from '../../utils/framePace';

// 重要度(越大越先摆)
export const LABEL_RANK = {
	hover: 200,
	marker: 120,    // 正在推的那个点
	pair: 112,      // 迫星 / 应星的名牌
	note: 104,      // 相遇处的说明
	coord: 90,      // 坐标读数
	star: 80,       // 行星与四轴
	compass: 70,    // 东西北点、天顶
	truePos: 62,    // 真实位置
	circle: 54,     // 圈名
	sign: 46,       // 星座字
	house: 40,      // 宫号
	aspect: 10,     // 相位点小字
};
// 永远要画出来的(摆不开也画在重叠最少的位置)
const MUST_RANK = LABEL_RANK.compass;

/** 给一张文字贴图登记避让信息:rank 重要度、em 屏幕字号(px)、stay = 不许挪(字就是点本身,只许收起) */
export function tagLabel(sprite, rank, em, extra){
	if(sprite && sprite.userData){
		sprite.userData.lab = { rank, em, wy: (sprite.scale && sprite.scale.y) || 1, ...(extra || {}) };
	}
	return sprite;
}

// 依次试的偏移(单位:横向 = 半个字宽 + 半个字高,纵向 = 一个字高)
const SHIFTS = [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2], [0, 2],
	// 往下几处只给非画不可的用:星挤在一起时,名牌与说明宁可挪远一点也不压着别的字
	[1, 2], [-1, 2], [1, -2], [-1, -2], [0, 3], [0, -3], [1, 3], [-1, 3], [1, -3], [-1, -3], [0, 4], [0, -4]];
const NEAR = 11;

function overlapArea(a, b, gap){
	const w = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2) + gap;
	const h = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2) + gap;
	return w > 0 && h > 0 ? w * h : 0;
}

/**
 * 摆放。items:[{ x, y, w, h(中心与墨迹宽高,px), rank, must, stay, last(上一帧用的偏移序号,-1 = 上一帧收起) }]
 * opt:{ width, height, blocks:[{x,y,w,h}] }(blocks = 画布上被面板盖住的地方)
 * 返回与 items 等长:{ on, shift(偏移序号), dx, dy }
 */
export function placeLabels(items, opt){
	const o = opt || {};
	const W = Number(o.width) || 0;
	const H = Number(o.height) || 0;
	const taken = (o.blocks || []).slice();
	const out = new Array(items.length);
	// 不许挪又非画不可的(字就是星本身)最先占位,能挪的名牌与说明再去让它
	const turn = (it)=>it.rank + (it.stay && it.must ? 1000 : 0);
	const order = items.map((_, i)=>i).sort((a, b)=>(turn(items[b]) - turn(items[a])) || (a - b));
	order.forEach((i)=>{
		const it = items[i];
		const shifts = it.stay ? [0] : SHIFTS.map((_, k)=>k).slice(0, it.must ? SHIFTS.length : NEAR);
		// 上一帧挪过的位置先试(原位若很宽裕仍回原位),画面转动时不来回跳
		const tries = it.last > 0 && !it.stay ? [0, it.last, ...shifts.filter((k)=>k !== 0 && k !== it.last)] : shifts;
		let best = null;
		for(let t = 0; t < tries.length; t += 1){
			const k = tries[t];
			let dx = SHIFTS[k][0] * (it.w / 2 + it.h / 2);
			let dy = SHIFTS[k][1] * it.h;
			// 出了画布就贴边放(锚点本身已在画布外的不管)
			if(W > 0 && H > 0){
				const px = it.x + dx;
				const py = it.y + dy;
				const cx = Math.max(it.w / 2 + 4, Math.min(W - it.w / 2 - 4, px));
				const cy = Math.max(it.h / 2 + 4, Math.min(H - it.h / 2 - 4, py));
				if((cx !== px || cy !== py) && (!it.must || Math.hypot(cx - it.x, cy - it.y) > it.w + it.h * 2)){
					if(!it.must){ continue; }
				}
				dx = cx - it.x;
				dy = cy - it.y;
			}
			const box = { x: it.x + dx, y: it.y + dy, w: it.w, h: it.h };
			// 收起过的要多空出几像素才再出现(不在临界处闪)
			const gap = it.last === -1 && !it.must ? 5 : (k === 0 && it.last > 0 ? 6 : 1.5);
			let hit = 0;
			for(let j = 0; j < taken.length; j += 1){ hit += overlapArea(box, taken[j], gap); }
			if(hit === 0){ best = { k, dx, dy, box, hit }; break; }
			if(!best || hit < best.hit){ best = { k, dx, dy, box, hit }; }
		}
		if(!best || (best.hit > 0 && !it.must)){
			out[i] = { on: false, shift: -1, dx: 0, dy: 0 };
			return;
		}
		taken.push(best.box);
		out[i] = { on: true, shift: best.k, dx: best.dx, dy: best.dy };
	});
	return out;
}

// 绘制那一刻:按算好的倍数放缩、挪位、淡化;画完把透明度还回去(矩阵下一帧自动重算)
function beforeLabelRender(renderer, scene, camera, geometry, material){
	const L = this.userData.lab;
	if(!L || !L.k){ return; }
	const e = this.matrixWorld.elements;
	for(let i = 0; i < 3; i += 1){ e[i] *= L.k; e[4 + i] *= L.k; }
	this.center.set(0.5 - L.cx, 0.5 + L.cy);
	L.op = material.opacity;
	material.opacity = L.op * L.fade;
}
function afterLabelRender(renderer, scene, camera, geometry, material){
	const L = this.userData.lab;
	if(L && L.op !== undefined){ material.opacity = L.op; L.op = undefined; }
}

export const labelMethods = {
	/** 画布上被面板盖住的地方(图例、真实位置说明):标注不往那里放 */
	setLabelBlocks(blocks){
		this._labelBlocks = Array.isArray(blocks) ? blocks : [];
		this.wake(2);
	},

	/** 整只球连同外圈标注放得进画布的相机距离:四周留出标注的边 */
	_fitDistance(){
		const h = Math.max(120, this.height);
		const w = Math.max(120, this.width);
		const my = Math.max(24, Math.min(48, h * 0.08));
		const s = Math.max(50, Math.min(h / 2 - my, w / 2 - 92));
		const half = 45 / 2 * Math.PI / 180;
		return this.radius / Math.sin(Math.atan(s / (h / 2) * Math.tan(half)));
	},

	/** 每帧一次:收集可见标注 → 投影 → 避让 → 记下绘制用的倍数 / 位移 / 淡化 */
	_layoutLabels(share = 1){
		const cam = this.camera;
		if(!cam || typeof cam.fov !== 'number' || !this.scene || typeof this.width !== 'number'){ return; }
		this.scene.updateMatrixWorld();
		cam.updateMatrixWorld();
		const list = [];
		const walk = (o)=>{
			if(!o || o.visible === false){ return; }
			if(o.isSprite && o.userData && o.userData.lab){ list.push(o); }
			const kids = o.children;
			for(let i = 0; i < kids.length; i += 1){ walk(kids[i]); }
		};
		[this.selGroup, this.dirGroup, this.trueGroup, this.skyGroup, this.frameGroup].forEach(walk);
		const W = this.width;
		const H = this.height;
		const focal = (H / 2) / Math.tan(cam.fov * Math.PI / 360);   // 1 单位世界长度在单位深度处的像素数
		const inv = cam.matrixWorldInverse.elements;
		const inside = this.viewMode === 'center';
		const camLen = vLen(cam.position) || 1;
		const fitD = this._fitD || this.radius * 2.75;
		const roomK = Math.max(0.92, Math.min(1.22, Math.min(W, H) / 560));
		const zoomK = inside ? Math.max(0.9, Math.min(1.5, 70 / cam.fov)) : Math.max(0.85, Math.min(1.5, Math.pow(fitD / camLen, 0.35)));
		const hover = this._hoverPid && this.pointMeshMap.get(this._hoverPid);
		const items = [];
		const used = [];
		list.forEach((o)=>{
			const L = o.userData.lab;
			const m = o.matrixWorld.elements;
			const x = m[12];
			const y = m[13];
			const z = m[14];
			const depth = -(inv[2] * x + inv[6] * y + inv[10] * z + inv[14]);
			if(depth <= cam.near){ L.k = 0; L.fade = 0; return; }
			const vx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12];
			const vy = inv[1] * x + inv[5] * y + inv[9] * z + inv[13];
			const sx = W / 2 + vx / depth * focal;
			const sy = H / 2 - vy / depth * focal;
			// 球背面的退一档(看得出远近);从球心看没有背面
			const side = inside ? 1 : (x * cam.position.x + y * cam.position.y + z * cam.position.z) / (camLen * this.radius);
			const back = Math.max(0, Math.min(1, (0.15 - side) / 0.6));
			const rel = inside ? 1 : (o.scale.y / (L.wy || o.scale.y));   // 选中 / 悬停各自的放大照旧
			const emR = o.userData.emRatio || 0.65;
			const em = L.em * roomK * zoomK * (inside ? 1.15 : Math.pow(camLen / depth, 0.3));
			const hPx = em / emR * Math.min(1.5, rel);
			const wPx = hPx * (o.scale.x / o.scale.y);
			L.k = hPx / (o.scale.y * focal / depth);
			L.wPx = wPx;
			L.hPx = hPx;
			const isHover = !!(hover && hover.dot === o);
			const offscreen = sx < -8 || sx > W + 8 || sy < -8 || sy > H + 8;
			L.sx = sx; L.sy = sy;
			if(offscreen){ L.on = false; L.fade = 0; L.last = -1; L.cx = 0; L.cy = 0; return; }
			L.dim = L.rank >= LABEL_RANK.coord || isHover ? 1 : 1 - (L.rank >= LABEL_RANK.compass ? 0.22 : 0.36) * back;
			items.push({
				x: sx, y: sy,
				w: wPx * (o.userData.inkRatio || 0.8) + 2,
				h: em * Math.min(1.5, rel) * 1.02,
				rank: isHover ? LABEL_RANK.hover : L.rank - (L.rank < LABEL_RANK.coord ? back * 12 : 0),
				must: isHover || L.rank >= MUST_RANK,
				stay: !!L.stay && !isHover,
				last: L.last === undefined ? 0 : L.last,
			});
			used.push(o);
		});
		const res = placeLabels(items, { width: W, height: H, blocks: this._labelBlocks });
		let moving = false;
		used.forEach((o, i)=>{
			const L = o.userData.lab;
			const r = res[i];
			const goal = r.on ? L.dim : 0;
			const cx = r.dx / (L.wPx || 1);
			const cy = r.dy / (L.hPx || 1);
			if(L.fade === undefined || L.on === undefined){
				L.fade = goal; L.cx = cx; L.cy = cy;
			}else{
				// 换了地方:直接到新位置再淡入,不从别的字上滑过去
				if(r.on && L.last !== r.shift){ L.cx = cx; L.cy = cy; if(L.last !== -1){ L.fade = Math.min(L.fade, 0.12); } }
				L.fade += (goal - L.fade) * easePart(0.3, share);
				if(Math.abs(goal - L.fade) < 0.02){ L.fade = goal; }else{ moving = true; }
				if(r.on){
					L.cx += (cx - L.cx) * easePart(0.35, share);
					L.cy += (cy - L.cy) * easePart(0.35, share);
					if(Math.abs(cx - L.cx) + Math.abs(cy - L.cy) < 0.01){ L.cx = cx; L.cy = cy; }else{ moving = true; }
				}
			}
			L.on = r.on;
			L.last = r.shift;
			if(o.onBeforeRender !== beforeLabelRender){
				o.onBeforeRender = beforeLabelRender;
				o.onAfterRender = afterLabelRender;
				o.renderOrder = 10;            // 字压在线上面
				o.material.depthTest = false;
				o.material.depthWrite = false;
				o.material.fog = false;
				o.material.needsUpdate = true;
			}
		});
		if(moving){
			if(this._inFrame){ this._wakeFrames = Math.max(this._wakeFrames || 0, 2); }else{ this.wake(2); }
		}
	},
};
