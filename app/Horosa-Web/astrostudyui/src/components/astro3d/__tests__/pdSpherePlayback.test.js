// 主限天球播放的尾迹:整段播放只用一条线、不拆不建;每一帧的顶点与颜色和「每帧重建」的旧写法逐个相同
jest.mock('three', ()=>{
	const made = { Line: 0, LineBasicMaterial: 0, BufferGeometry: 0, disposed: 0 };
	class Vector3{ constructor(x = 0, y = 0, z = 0){ this.x = x; this.y = y; this.z = z; } }
	class Color{ constructor(hex){ this.r = ((hex >> 16) & 255) / 255; this.g = ((hex >> 8) & 255) / 255; this.b = (hex & 255) / 255; } }
	class BufferAttribute{ constructor(array, size){ this.array = array; this.itemSize = size; this.needsUpdate = false; } setUsage(){ return this; } }
	class BufferGeometry{
		constructor(){ made.BufferGeometry += 1; this.attributes = {}; this.drawRange = { start: 0, count: Infinity }; }
		setAttribute(k, a){ this.attributes[k] = a; }
		setDrawRange(start, count){ this.drawRange = { start, count }; }
		dispose(){ made.disposed += 1; }
	}
	class LineBasicMaterial{ constructor(o){ made.LineBasicMaterial += 1; Object.assign(this, o); } dispose(){ made.disposed += 1; } }
	class Line{ constructor(geometry, material){ made.Line += 1; this.geometry = geometry; this.material = material; } }
	class Curve{}
	return { __esModule: true, made, Curve, Vector3, Color, BufferAttribute, BufferGeometry, LineBasicMaterial, Line, AdditiveBlending: 2, DynamicDrawUsage: 35048 };
});
import * as THREE from 'three';
import { playbackMethods } from '../pdSphere/playback';

function engine(steady){
	const kids = [];
	let k = 0;
	return { ...playbackMethods, _steadyPlay: steady, selGroup: { kids, add: (o)=>kids.push(o), remove: (o)=>{ const i = kids.indexOf(o); if(i >= 0){ kids.splice(i, 1); } } },
		_disposeObject(o){ o.geometry.dispose(); o.material.dispose(); },
		_selection: { marker: { getWorldPosition(v){ k += 1; v.x = Math.cos(k / 40) * 123.4; v.y = 17.25; v.z = Math.sin(k / 40) * 123.4; } } } };
}
const drawn = (e)=>{
	const line = e.selGroup.kids[0];
	if(!line){ return null; }
	const { position, color } = line.geometry.attributes, n = Math.min(line.geometry.drawRange.count, position.array.length / 3);
	return { n, pos: Array.from(position.array.slice(0, n * 3)), col: Array.from(color.array.slice(0, n * 3)), opacity: line.material.opacity };
};

describe('主限天球 · 播放尾迹', ()=>{
	it('🔴 700 帧里每一帧画的都和旧写法一样(含满 420 点之后往后挪)', ()=>{
		const a = engine(true), b = engine(false);
		a._trailInit(false); b._trailInit(false);
		for(let i = 0; i < 700; i += 1){
			a._trailAppend(); b._trailAppend();
			if(i < 5 || i % 97 === 0 || i > 415){ expect(drawn(a)).toEqual(drawn(b)); }
		}
		expect(drawn(a).n).toBe(420);
	});
	it('🔴 一次播放只建一条线、不释放材质;三次播放共用同一份几何与材质', ()=>{
		const e = engine(true);
		Object.keys(THREE.made).forEach((k)=>{ THREE.made[k] = 0; });
		for(let p = 0; p < 3; p += 1){
			e._trailInit(p === 1);
			for(let i = 0; i < 200; i += 1){ e._trailAppend(); }
			expect(e.selGroup.kids).toHaveLength(1);
			e.selGroup.kids[0].material.opacity = 0.1;                      // 渐隐收场
			e._clearTrail();
			expect(e.selGroup.kids).toHaveLength(0);
			e._trailInit(false); e._trailAppend(); e._trailAppend();
			expect(drawn(e)).toMatchObject({ n: 2, opacity: 0.9 });
		}
		expect(THREE.made).toEqual({ Line: 6, LineBasicMaterial: 1, BufferGeometry: 1, disposed: 0 });
	});
	it('关掉开关:回到每帧拆了重建', ()=>{
		const e = engine(false);
		Object.keys(THREE.made).forEach((k)=>{ THREE.made[k] = 0; });
		e._trailInit(false);
		for(let i = 0; i < 50; i += 1){ e._trailAppend(); }
		expect(THREE.made.LineBasicMaterial).toBe(49);
		expect(THREE.made.disposed).toBe(96);
	});
});
