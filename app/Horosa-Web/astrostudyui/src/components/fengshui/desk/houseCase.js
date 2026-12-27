// 一套房子存成事盘:房屋、每种看法填过的选项、户型图(压小)与图上的框和标记。载入时原样还原。
//   户型图按长边缩到 1200 以内、存成 JPEG(一般一两百 KB 以内),框与标记的坐标跟着同一比例缩;还原时直接用缩过的图与坐标。
//   没存成事盘的户型图另记一份在本机(readPlanDraft / writePlanDraft),下次打开接着看。
import { CASE_TYPE_OPTIONS } from '../../../utils/localcases';
import { SCHOOL_CN } from '../liqiWorkspace/snapshot';
import { METHOD_KEYS } from './methods';
import { houseView, normalizeDesk, paramsUntouched, HOUSE_DEFAULT } from './houseModel';
import { yunName } from '../liqiWorkspace/options';
import { MARKER_TYPES, BAGUA_MARKER_TYPES } from '../engine/constants';
import { withOriginalScript } from '../../../utils/scriptMode';
import { readUserDataJson, safeLocalStorageRemove, safeLocalStorageSet } from '../../../utils/safeStorage';

export const CASE_TYPE = 'fengshui';
export const PLAN_LS_KEY = 'horosa.fengshui.plan.v1';
const MAX_SIDE = 1200, MAX_CHARS = 210000;   // 210000 个 base64 字符约 155 KB

// 事盘类型表里登记了「风水」才开存取(没登记时存下的会被当成别的技法)
export const caseSupported = ()=>Array.isArray(CASE_TYPE_OPTIONS) && CASE_TYPE_OPTIONS.some((x)=>x.value === CASE_TYPE);

const r2 = (n)=>Math.round(n * 100) / 100;
export function scaleState(state, k){
	if(!state){ return null; }
	const rect = state.rect || {};
	return {
		...state,
		rect: { ...rect, x: r2((rect.x || 0) * k), y: r2((rect.y || 0) * k), w: r2((rect.w || 0) * k), h: r2((rect.h || 0) * k) },
		markers: (state.markers || []).map((m)=>({ ...m, x: r2(m.x * k), y: r2(m.y * k) })),
		customCenter: state.customCenter ? { ...state.customCenter, x: r2(state.customCenter.x * k), y: r2(state.customCenter.y * k) } : null,
	};
}

// 图 → 压小的 JPEG;画布不可用(没有图形环境)回 null。同一张图只压一次
const SHRUNK = new WeakMap();
export function shrinkImage(img){
	if(!img || typeof img !== 'object'){ return null; }
	if(!SHRUNK.has(img)){ SHRUNK.set(img, shrinkOnce(img)); }
	return SHRUNK.get(img);
}
// 照片压缩:画布上只有用户的图,没有界面文字
function jpegOf(canvas, q){
	let out = '';
	withOriginalScript(()=>{ out = canvas.toDataURL('image/jpeg', q); });
	return out;
}
function shrinkOnce(img){
	const w = img && img.width, h = img && img.height;
	if(!w || !h || typeof document === 'undefined'){ return null; }
	const src0 = `${img.src || ''}`;
	if(src0.indexOf('data:image/jpeg') === 0 && src0.length <= MAX_CHARS && Math.max(w, h) <= MAX_SIDE){ return { src: src0, w, h, k: 1 }; }   // 已经压过的:原样用,不反复掉画质
	let k = Math.min(1, MAX_SIDE / Math.max(w, h));
	for(let i = 0; i < 6; i += 1){
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
		const ctx = c.getContext('2d');
		if(!ctx){ return null; }
		ctx.fillStyle = 'white';
		ctx.fillRect(0, 0, c.width, c.height);
		ctx.drawImage(img, 0, 0, c.width, c.height);
		const src = jpegOf(c, i < 2 ? 0.78 : 0.62);
		if(!src || src.indexOf('data:image/') !== 0){ return null; }
		if(src.length <= MAX_CHARS || i === 5){ return { src, w: c.width, h: c.height, k: c.width / w }; }
		k *= i === 0 ? 1 : 0.8;   // 头一次只降画质,之后才缩尺寸
	}
	return null;
}

export function planOf(engine){
	if(!engine || !engine.imgLoaded){ return null; }
	const small = shrinkImage(engine.img);
	return small ? { image: small.src, w: small.w, h: small.h, name: `${engine.planName || ''}`.slice(0, 120), blank: !!engine.planBlank, state: scaleState(engine.captureState(), small.k) } : null;
}
// 存这张图大约占多少 KB(base64 每四个字符是三个字节)
export function planKB(engine){
	const small = engine && engine.imgLoaded ? shrinkImage(engine.img) : null;
	return small ? Math.max(1, Math.round(small.src.length / 1024)) : 0;
}

// 存档里的框与标记:只收认得的,数字不对的丢掉(手改坏的存档不致画不出来)
const TYPES = [...MARKER_TYPES, ...BAGUA_MARKER_TYPES].map((t)=>t.id);
const finite = (n)=>typeof n === 'number' && Number.isFinite(n);
export function cleanState(raw){
	const s = raw && typeof raw === 'object' ? raw : {};
	const rect = s.rect && ['x', 'y', 'w', 'h'].every((k)=>finite(s.rect[k])) && s.rect.w > 0 && s.rect.h > 0
		? { x: s.rect.x, y: s.rect.y, w: s.rect.w, h: s.rect.h, rotation: finite(s.rect.rotation) ? s.rect.rotation : 0, active: s.rect.active !== false }
		: { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false };
	const deg = (v)=>(finite(v) ? v : null);
	const markers = (Array.isArray(s.markers) ? s.markers : []).filter((m)=>m && finite(m.x) && finite(m.y) && finite(m.id) && TYPES.indexOf(m.type) >= 0);
	return {
		rect, markers, unitAzimuth: deg(s.unitAzimuth), doorImageAngle: deg(s.doorImageAngle), baguaOrient: deg(s.baguaOrient),
		diskScale: finite(s.diskScale) ? Math.max(1, Math.min(1.6, s.diskScale)) : 1,
		diskCenterMode: ['house', 'door', 'custom', 'marker'].indexOf(s.diskCenterMode) >= 0 ? s.diskCenterMode : 'house',
		customCenter: s.customCenter && finite(s.customCenter.x) && finite(s.customCenter.y) ? { x: s.customCenter.x, y: s.customCenter.y } : null,
		periodMode: s.periodMode === 'reversed' ? 'reversed' : 'current',
		selectedMarkerId: markers.some((m)=>m.id === s.selectedMarkerId) ? s.selectedMarkerId : null,
		markerIdSeed: Math.max(finite(s.markerIdSeed) ? s.markerIdSeed : 1, markers.reduce((mx, m)=>Math.max(mx, m.id), 0) + 1),
	};
}

const SCHEMA = 1;
// 随事盘存下的正文(挂给 AI 的就是它):画布两法当场算;理气各法只收标着这一法的那份,槽里剩的是别法的就不带
export function caseText(school, engine, snap){
	if(school === 'naqi' || school === 'bagua'){ return engine ? engine.buildAiSnapshotText() : ''; }
	return snap && snap.meta && snap.meta.school === school ? snap.content : '';
}
export function houseCasePayload({ school, desk, engine, snapshot }){
	return { schema: SCHEMA, school, house: desk.house, params: desk.params, view: desk.view, plan: planOf(engine), snapshot: snapshot || '' };
}
const planFrom = (x)=>(x && typeof x.image === 'string' && x.image.indexOf('data:image/') === 0 ? x : null);
export function parseHouseCase(raw){
	const p = raw && typeof raw === 'object' ? raw : null;
	if(!p || !p.house){ return null; }
	const plan = planFrom(p.plan);
	return { school: METHOD_KEYS.indexOf(p.school) >= 0 ? p.school : 'naqi', desk: normalizeDesk(p), plan };
}

// 图与图上的东西放回画布;done 在图真正解出来之后调用。stale() = 期间又载入了别的,这一次作废
export function putPlan(engine, plan, stale, done){
	if(!engine){ return; }
	if(!plan){ clearPlan(engine); if(done){ done(); } return; }
	engine.loadSeq += 1;   // 正在解的另一张图作废
	const img = new Image();
	img.onload = ()=>{
		if(stale()){ return; }
		engine.img = img;
		engine.imgLoaded = true;
		engine.planName = typeof plan.name === 'string' ? plan.name : '';
		engine.planBlank = !!plan.blank;
		engine.moved = false;
		engine.mode = 'none';
		if(engine.canvas){ engine.canvas.style.cursor = 'default'; }
		// 盘面样式、透明度是使用习惯,不跟着这套房子换;用哪一法由页面定
		engine.applySnapshot({ ...engine.captureState(), ...cleanState(plan.state), diskSkin: engine.diskSkin, globalAlpha: engine.globalAlpha, techMode: engine.techMode });
		engine.resize();
		engine.initHistory();
		engine.setStatus('');
		engine.emit();
		if(done){ done(); }
	};
	// 图读不出来:画布上那张是别的房子的,一并清掉 —— 留着会被当成这一套的,再存回去就写进了这一条
	img.onerror = ()=>{ if(stale()){ return; } clearPlan(engine); if(done){ done(new Error('image')); } };
	img.src = plan.image;
}

// 清空画布:没有图、没有框、没有标记(盘面样式、透明度这类看法不动)
export function clearPlan(engine){
	if(!engine){ return; }
	engine.loadSeq += 1;
	engine.img = new Image();
	engine.imgLoaded = false;
	engine.planName = '';
	engine.planBlank = false;
	engine.moved = false;
	engine.mode = 'none';
	if(engine.canvas){ engine.canvas.style.cursor = 'default'; }
	engine.applySnapshot({
		...engine.captureState(), rect: { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false }, markers: [], unitAzimuth: null, doorImageAngle: null,
		customCenter: null, diskCenterMode: 'house', selectedMarkerId: null, baguaOrient: null,
	});
	engine.resize();
	engine.initHistory();
	engine.setStatus('');
	engine.emit();
}

// ── 没存成事盘的户型图:本机记一份 ──
export function readPlanDraft(){
	try{ return planFrom(readUserDataJson(PLAN_LS_KEY, null)); }catch(e){ return null; }
}
export function writePlanDraft(engine){
	try{
		const plan = planOf(engine);
		if(!plan){ safeLocalStorageRemove(PLAN_LS_KEY); return true; }
		return safeLocalStorageSet(PLAN_LS_KEY, JSON.stringify({ v: 1, ...plan }));
	}catch(e){ return false; }
}

// 图上的东西变没变(哪张图、框、标记、门向与正北、盘心、运期);空画布 = ''
export function planSignature(engine){
	const s = engine && engine.imgLoaded ? engine.captureState() : null;
	return s ? JSON.stringify([engine.img.src.length, engine.planName, s.rect, s.markers, s.unitAzimuth, s.doorImageAngle, s.diskCenterMode, s.customCenter, s.periodMode, s.baguaOrient]) : '';
}

// 「改过没有」的比对:只比会存进去的内容,不比选中了哪个标记、透明度这类
export function houseSignature(desk, engine){
	return JSON.stringify([desk.house, desk.params, planSignature(engine)]);
}
// 什么都还没填:另起一套时不必再问一遍
export function deskIsBlank(desk, engine){
	return !(engine && engine.imgLoaded) && JSON.stringify(desk.house) === JSON.stringify(normalizeDesk({ house: HOUSE_DEFAULT }).house)
		&& paramsUntouched(desk.params);
}
export const houseCaseTitle = (desk, school)=>{ const v = houseView(desk.house); return `${v.text} · ${yunName(v.yun)} · ${SCHOOL_CN[school] || '风水'}`; };
