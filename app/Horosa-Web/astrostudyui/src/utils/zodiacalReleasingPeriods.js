// 黄道星释期表的几样派生量(页面的树与 AI 快照共用):一段的结束日、现在走到哪几段、从福点数第几座。
import * as AstroConst from '../constants/AstroConst';
import { civilWallMsOfStr, civilDateStrOfMs } from './dateStrSafe';

const DAY_MS = 86400000;

// 期起日 → 民用历墙钟轴毫秒(与末段结束日的标签同轴、时区无关);读不出来 = null
export function zrStartMs(item){
	const t = civilWallMsOfStr(`${(item && item.date) || ''}`.trim());
	return Number.isNaN(t) ? null : t;
}

// 一段的结束日 = 下一段的起始日;末段 = 起始日 + 天数,但不越过上级期的结束日(后端按上级期截断的那一段)
export function zrEndText(siblings, idx, parentEnd){
	const list = Array.isArray(siblings) ? siblings : [];
	const next = list[idx + 1];
	if(next && next.date){ return `${next.date}`; }
	const item = list[idx];
	if(item && item.truncated && parentEnd){ return parentEnd; }
	const start = zrStartMs(item);
	const days = Number(item && item.days);
	return start !== null && Number.isFinite(days) && days > 0 ? civilDateStrOfMs(start + days * DAY_MS) : (parentEnd || '');
}

// 含此刻的那一段在同级里的下标;没有 = -1
export function zrCurrentIndex(siblings, nowMs){
	const list = Array.isArray(siblings) ? siblings : [];
	for(let i = 0; i < list.length; i++){
		const start = zrStartMs(list[i]);
		if(start === null || nowMs < start){ continue; }
		const nextStart = i + 1 < list.length ? zrStartMs(list[i + 1]) : null;
		const days = Number(list[i].days);
		const end = nextStart !== null ? nextStart : (Number.isFinite(days) ? start + days * DAY_MS : null);
		if(end !== null && nowMs < end){ return i; }
	}
	return -1;
}

// 现在走到的那条线,由上到下逐层的节点键(与页面树的键同式:zr-0、zr-0-3、zr-0-3-1 …)
export function zrCurrentPath(list, nowMs){
	const keys = [];
	let siblings = list;
	let key = 'zr';
	for(let guard = 0; guard < 6; guard++){
		const i = zrCurrentIndex(siblings, nowMs);
		if(i < 0){ break; }
		key = `${key}-${i}`;
		keys.push(key);
		siblings = siblings[i].sublevel;
	}
	return keys;
}

// 从福点所在星座数起是第几座;只报四正(1 / 4 / 7 / 10),其余与认不出的都是 0
export function zrPlaceFromFortune(sign, fortuneSign){
	const a = AstroConst.LIST_SIGNS.indexOf(sign);
	const b = AstroConst.LIST_SIGNS.indexOf(fortuneSign);
	if(a < 0 || b < 0){ return 0; }
	const n = (a - b + 12) % 12 + 1;
	return n % 3 === 1 ? n : 0;
}
