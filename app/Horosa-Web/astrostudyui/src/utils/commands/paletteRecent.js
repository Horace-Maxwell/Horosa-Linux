// 搜索框记住用过什么:常用的排前面。存本机一把设置键(随备份走);每条 { id, n 次数, at 最近一次 }。
import { safeLocalStorageGet, safeLocalStorageSet } from '../safeStorage';

export const PALETTE_RECENT_KEY = 'horosa.palette.recent.v1';
const KEEP = 40;
const DAY = 86400000;

export function listPaletteRecent(){
	try{
		const v = JSON.parse(safeLocalStorageGet(PALETTE_RECENT_KEY) || '[]');
		return (Array.isArray(v) ? v : []).filter((x)=>x && typeof x.id === 'string' && x.id && Number(x.at) > 0).map((x)=>({ id: x.id, n: Math.max(1, Number(x.n) || 1), at: Number(x.at) }));
	}catch(e){ return []; }
}

export function notePaletteUse(id, now = Date.now()){
	if(!id){ return false; }
	const list = listPaletteRecent();
	const old = list.find((x)=>x.id === id);
	const next = [{ id: `${id}`, n: (old ? old.n : 0) + 1, at: now }].concat(list.filter((x)=>x.id !== id)).slice(0, KEEP);
	return safeLocalStorageSet(PALETTE_RECENT_KEY, JSON.stringify(next)) !== false;
}

/** 用得多、用得近的分高(0–1):同一匹配程度里靠它分先后 */
export function paletteUseWeight(row, now = Date.now()){
	if(!row){ return 0; }
	const age = Math.max(0, now - row.at) / DAY;
	return Math.min(1, (Math.min(row.n, 12) / 12) * 0.6 + 0.4 / (1 + age));
}
