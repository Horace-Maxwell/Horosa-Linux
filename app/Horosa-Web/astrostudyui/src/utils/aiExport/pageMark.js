// 眼前是哪一页、哪一张盘。导出时先取正文、后取盘图,中间可能隔着几秒到半分钟的起盘:取图前对一下,
// 换了页或换了人(时刻、地点、性别)就不放图,免得正文与盘图不是同一张。
import { getStore } from '../storageutil';

const MOMENT = 'YYYY/MM/DD HH:mm:ss';
const plain = (v)=>(v && typeof v.format === 'function' ? `${v.format(MOMENT)}${v.zone || ''}` : `${v === undefined || v === null ? '' : v}`);

export function exportPageMark(){
	const a = (getStore() || {}).astro || {};
	const f = a.fields || {};
	const who = ['date', 'time', 'zone', 'lat', 'lon', 'gender'].map((k)=>plain(f[k] && f[k].value)).join('|');
	return `${a.currentTab || ''}/${a.currentSubTab || ''}/${who}`;
}
