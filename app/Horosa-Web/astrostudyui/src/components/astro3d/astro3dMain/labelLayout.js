// 3D 星盘 · 名牌排版:字的大小不随远近忽大忽小;挤在一起的名牌在屏幕上互相让开;被名牌压住的星座符号、宫号与各圈的字退淡。
// 从 Astro3D.js 按职责拆出的 Astro3D 方法:this 仍是 Astro3D 实例,门面里 mixinMethods(Astro3D, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import * as THREE from 'three';

const STEADY = 0.82;   // 1 = 完全不随远近变,0 = 照透视缩放;留一点远近感
const at = new THREE.Vector3();

/** 离镜头 dist 处的字要放大多少(ref = 镜头到球心) */
export function steadyScale(dist, ref){ return ref > 0 ? 1 + (dist / ref - 1) * STEADY : 1; }

/** 屏幕上互相让开:boxes = [{ x, y, w, h, fixed }],返回每块的位移 [{ dx, dy }];让的距离不超过 limit */
export function separate(boxes, limit = 60, rounds = 12){
	const out = boxes.map(()=>({ dx: 0, dy: 0 }));
	for(let r = 0; r < rounds; r += 1){
		let moved = false;
		for(let i = 0; i < boxes.length; i += 1){
			for(let j = i + 1; j < boxes.length; j += 1){
				const a = boxes[i], b = boxes[j];
				if(a.fixed && b.fixed){ continue; }
				const dx = b.x + out[j].dx - a.x - out[i].dx, dy = b.y + out[j].dy - a.y - out[i].dy;
				const lapX = (a.w + b.w) / 2 - Math.abs(dx), lapY = (a.h + b.h) / 2 - Math.abs(dy);
				if(lapX <= 0.5 || lapY <= 0.5){ continue; }
				const key = lapX < lapY ? 'dx' : 'dy';
				const gap = key === 'dx' ? lapX : lapY, dir = (key === 'dx' ? dx : dy) < 0 ? -1 : 1;
				const shareA = a.fixed ? 0 : (b.fixed ? 1 : 0.5);
				out[i][key] = Math.max(-limit, Math.min(limit, out[i][key] - dir * gap * shareA));
				out[j][key] = Math.max(-limit, Math.min(limit, out[j][key] + dir * gap * (1 - shareA)));
				moved = true;
			}
		}
		if(!moved){ break; }
	}
	return out;
}

const hits = (a, b)=>Math.abs(a.x - b.x) < (a.w + b.w) * 0.42 && Math.abs(a.y - b.y) < (a.h + b.h) * 0.42;

export const labelLayoutMethods = {
	/** 让一张字牌的大小基本不随远近变(绘制前改它这一帧的世界矩阵,不动 scale) */
	steady(sprite){
		sprite.onBeforeRender = (renderer, scene, camera)=>{
			const e = sprite.matrixWorld.elements;
			const k = steadyScale(camera.position.distanceTo(at.set(e[12], e[13], e[14])), camera.position.length());
			for(let i = 0; i < 11; i += 1){ e[i] *= k; }
		};
		return sprite;
	},

	/** 名牌落位:flat = 0 斜看(名牌竖在星的上方),1 从正上方看(名牌往圆心收,像平面盘) */
	placeLabel(grp, flat){
		const t = grp.userData.tag;
		if(!t){ return; }
		const inset = this.radius * (0.115 + t.level * 0.1);
		const x = t.dx - Math.sin(t.turn) * inset * flat, z = t.dz - Math.cos(t.turn) * inset * flat, y = t.h * (1 - flat);
		t.badge.position.set(x, y + 5 * this.unit() * (1 - flat), z);
	},

	screenBox(sprite, cam){
		sprite.updateWorldMatrix(true, false);
		const e = sprite.matrixWorld.elements;
		at.set(e[12], e[13], e[14]);
		const dist = cam.position.distanceTo(at);
		const perPx = (2 * Math.tan((cam.fov * Math.PI) / 360) * dist) / this.height;   // 该处一个像素合多少世界长度
		const k = steadyScale(dist, cam.position.length()) / perPx;
		at.project(cam);
		return { x: ((at.x + 1) * this.width) / 2, y: ((1 - at.y) * this.height) / 2, w: sprite.scale.x * k, h: sprite.scale.y * k, perPx };
	},

	/** 每次重画前排一遍名牌:先按视角落位,再在屏幕上互相让开 */
	layoutLabels(){
		const cam = this.camera;
		const pole = new THREE.Vector3(0, 1, 0);
		if(this.frame){ pole.applyQuaternion(this.frame.quaternion); }
		const tilt = Math.max(0, Math.min(1, (Math.abs(pole.dot(cam.position.clone().normalize())) - 0.74) / 0.22));
		const flat = tilt * tilt * (3 - 2 * tilt);
		this._flat = flat;
		const tags = [];
		this.planetMap.forEach((grp)=>{ this.placeLabel(grp, flat); if(grp.userData.tag && grp.visible){ tags.push(grp); } });
		cam.updateMatrixWorld();
		const boxes = tags.map((grp)=>this.screenBox(grp.userData.tag.badge, cam));
		if(this.axesGroup){ this.axesGroup.children.forEach((o)=>{ if(o.isSprite){ boxes.push({ ...this.screenBox(o, cam), fixed: true }); } }); }
		const moves = separate(boxes, 60 * this.unit());
		const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
		tags.forEach((grp, i)=>{
			const t = grp.userData.tag, m = moves[i], b = boxes[i];
			if(m.dx || m.dy){
				const w = t.badge.getWorldPosition(new THREE.Vector3()).addScaledVector(right, m.dx * b.perPx).addScaledVector(up, -m.dy * b.perPx);
				t.badge.position.copy(grp.worldToLocal(w));
				b.x += m.dx; b.y += m.dy;
			}
			const p = t.badge.position, pos = t.stem.geometry.getAttribute('position');
			pos.setXYZ(1, p.x * 0.55, p.y * 0.45, p.z * 0.55);
			pos.needsUpdate = true;
		});
		if(!this._tweenActive){ this.fadeCovered(boxes, cam); }
	},

	/** 被名牌压住的星座符号、宫号与各圈的字(赤道 / 正东 …)退淡 */
	fadeCovered(boxes, cam){
		[this.wheelGroup, this.houseGroup, this.realGroup, this.horizonGroup].forEach((g)=>{
			if(!g){ return; }
			g.traverse((o)=>{
				if(!o.isSprite){ return; }
				const mine = this.screenBox(o, cam);
				o.material.opacity = boxes.some((b)=>hits(b, mine)) ? 0.14 : 1;
			});
		});
	},
};
