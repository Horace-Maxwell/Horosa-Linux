// 搜索框里直接写一个时刻 → 按它排一张新盘。写法与「快捷输入」「AI 建档」同两套解析(单一来源),这里只负责认与排。
import DateTime from '../../components/comp/DateTime';
import { parseBirthInput } from '../aiTools/normalize/birthText';
import { parseQuickDateTimeDigits } from '../quickDateTimeDigits';

const pad = (n)=>`${n}`.padStart(2, '0');

/** 认得出:回 { ad, year, month, date, hour, minute, second, timeGiven, text };认不出回 null */
export function parseQuickMoment(raw){
	const q = `${raw || ''}`.trim();
	if(!q || !/[\d〇零一二三四五六七八九]/.test(q)){ return null; }
	let y; let mo; let d; let h; let mi; let s = 0; let ad = 1; let timeGiven = true;
	const digits = q.replace(/\s+/g, '');
	if(/^\d+$/.test(digits)){
		// 纯数字:年月日 8 位起(4–7 位可能是在搜年份 / 编号,不当时刻)
		if([8, 10, 12, 14].indexOf(digits.length) < 0){ return null; }
		const r = parseQuickDateTimeDigits(digits);
		if(!r.ok){ return null; }
		({ year: y, month: mo, day: d, hour: h, minute: mi, second: s } = r.parts);
		timeGiven = digits.length > 8;
	}else{
		const r = parseBirthInput(q, { timeUnknown: true });
		const m = r && r.ok ? /^(-?)(\d+)-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(r.birth) : null;
		if(!m){ return null; }
		ad = m[1] ? -1 : 1;
		[y, mo, d, h, mi, s] = m.slice(2).map(Number);
		timeGiven = !!r.timeGiven;
	}
	if(!timeGiven){ h = 12; mi = 0; s = 0; }
	return { ad, year: y, month: mo, date: d, hour: h, minute: mi, second: s, timeGiven, text: `${ad < 0 ? '-' : ''}${`${y}`.padStart(4, '0')}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(mi)}` };
}

/** 新盘的字段:以「新命盘」的字段为底,时间换成写的那个,地点与时区沿用页面上现在的 */
export function fieldsForMoment(moment, current, baseline){
	const cur = current || {};
	const base = baseline && baseline.date ? baseline : { ...cur, cid: cur.cid ? { ...cur.cid, value: null } : cur.cid, name: cur.name ? { ...cur.name, value: null } : cur.name };
	const zone = (cur.zone && cur.zone.value) || (cur.date && cur.date.value && cur.date.value.zone) || (base.zone && base.zone.value) || '+08:00';
	const dt = new DateTime({ ad: moment.ad, year: moment.year, month: moment.month, date: moment.date, hour: moment.hour, minute: moment.minute, second: moment.second, zone });
	dt.calcJdn();
	const keepPlace = {};
	['lat', 'lon', 'gpsLat', 'gpsLon', 'pos'].forEach((k)=>{ if(cur[k]){ keepPlace[k] = { ...(base[k] || cur[k]), value: cur[k].value }; } });
	return {
		...base, ...keepPlace,
		ad: { ...(base.ad || cur.ad), value: dt.ad },
		date: { ...(base.date || cur.date), value: dt },
		time: { ...(base.time || cur.time), value: dt.clone() },
		zone: { ...(base.zone || cur.zone || { name: ['zone'] }), value: zone },
	};
}
