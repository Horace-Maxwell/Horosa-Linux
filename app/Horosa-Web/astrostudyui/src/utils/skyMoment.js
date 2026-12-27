// 命盘 / 事盘 ⇄ 天文馆:「看那时的星空」与「把这片天化成盘」两头共用的时刻换算。
//
// 命盘:本来就是全站共用的当前盘,载入它天文馆自然跟着走,这里不管。
// 事盘:起课时刻不该顶掉当前命盘 —— 只把那一刻、那个地点交给天文馆看(openSkyMoment),左栏与当前盘都不动。
import DateTime from '../components/comp/DateTime';
import { convertLatToStr, convertLonToStr } from '../components/astro/AstroHelper';
import { caseRecordFieldsPatch } from './kentangCaseSave';

let waiting = null;
const listeners = new Set();

export function openSkyMoment(moment){
	if(!moment){ return; }
	waiting = moment;
	if(typeof window !== 'undefined'){ window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key: 'planetarium' } })); }
	listeners.forEach((fn)=>fn());
}
// 天文馆取走(取一次就没了)
export function takeSkyMoment(){ const m = waiting; waiting = null; return m; }
export function subscribeSkyMoment(fn){ listeners.add(fn); return ()=>{ listeners.delete(fn); }; }

// 事盘记录 → 那一刻(时刻地点与「载入事盘」同一份换算);没有起课时刻的(姓名)→ null
export function skyMomentOfCase(rec, baseFields){
	if(!rec || !rec.divTime){ return null; }
	const p = caseRecordFieldsPatch(rec, baseFields || {});
	return { kind: 'case', cid: `${rec.cid || ''}`, name: `${rec.event || ''}`.trim(), fields: { ...(baseFields || {}), ...p } };
}

// 天文馆里此刻看着的时刻与地点 → 起盘字段(其余设置沿用当前盘的)。名字、案号一律清空:这是另一张新盘,不能盖到原来那位头上
export function fieldsAtMoment(base, { time, lat, lon, place }){
	const t = time && time.clone ? time.clone() : new DateTime(), f = base || {}, set = (k, value)=>({ ...(f[k] || { name: [k] }), value });
	return {
		...f,
		cid: set('cid', null), name: set('name', null),
		ad: set('ad', t.ad), date: set('date', t.clone()), time: set('time', t.clone()), zone: set('zone', t.zone),
		lon: set('lon', convertLonToStr(lon)), lat: set('lat', convertLatToStr(lat)), gpsLon: set('gpsLon', lon), gpsLat: set('gpsLat', lat), pos: set('pos', place || ''),
	};
}
