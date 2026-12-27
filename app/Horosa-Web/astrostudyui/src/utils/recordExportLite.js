// 轻量导出件:记录列表 → CSV(研究统计/批量交付) / 单记录 → 文本摘要(外发)。
// CSV 规格:UTF-8 BOM(Excel 中文不乱码)+RFC4180 转义;列=通用核心面(两库同构字段)。
import { getCaseTypeLabel } from './localcases';
import { parseGroupTags } from './localRecordStore/recordShape';
import { csvQuote, csvText } from './csvCell';
import { convertLatToStr, convertLonToStr } from './aiTools/normalize/geoCompass';
import { CASE_COLUMN_KEYS, CHART_COLUMN_KEYS, exportWords } from './recordExportWords';
import { toDisplayScript } from './scriptMode';

// 用户自己写的字(名、地点、标签、备注…)按文字格写,不让表格软件当公式;生辰 / 时区 / 经纬度是固定格式,原样写
const FREE_TEXT = { chart: [0, 6, 7, 8, 9, 10], case: [0, 1, 6, 7, 8] };

function tagsOf(rec){
	return parseGroupTags(rec && rec.group).join('、');   // 与标签筛选同口径:裸字符串标签也导出
}

// 经纬度写十进制度(39.9、116.383333):存档里的 116e23 会被表格软件当成科学记数(1.16E+25),打开就毁。
// 存档带着更细的十进制坐标、且换回来就是这个存档串,就用细的那个;否则由存档串换算,导回来仍是同一个串。
function decimalCoord(raw, gps, axis){
	const s = `${raw === undefined || raw === null ? '' : raw}`.trim();
	const m = /^(\d{1,3})([nsew])(\d{1,2})$/i.exec(s);
	if(!m){ return s; }
	const back = axis === 'lat' ? convertLatToStr : convertLonToStr;
	const v = Number(gps);
	if(gps !== undefined && gps !== null && gps !== '' && Number.isFinite(v) && back(Number(v.toFixed(6))) === s.toLowerCase()){ return `${Number(v.toFixed(6))}`; }
	const sign = /[sw]/i.test(m[2]) ? -1 : 1;
	return `${Number((sign * (Number(m[1]) + Number(m[3]) / 60)).toFixed(6))}`;
}

// kind: 'chart' | 'case'。返回完整 CSV 文本(含表头;表头与性别 / 类型的写法随界面语言,四种写法导入都认)。
export function recordsToCsv(records, kind){
	const isChart = kind !== 'case';
	const w = exportWords();
	const lines = [(isChart ? CHART_COLUMN_KEYS : CASE_COLUMN_KEYS).map((k)=>csvQuote(w[k])).join(',')];
	(records || []).forEach((r)=>{
		if(!r){
			return;
		}
		const place = [decimalCoord(r.lat, r.gpsLat, 'lat'), decimalCoord(r.lon, r.gpsLon, 'lon')];
		const g = `${r.gender}`;
		const row = isChart
			? [r.name, g === '1' ? w.male : (g === '0' ? w.female : ''), r.birth, r.zone, ...place, r.pos, tagsOf(r), r.memo, r.rodden, r.sourceNote]
			: [r.event, toDisplayScript(getCaseTypeLabel(r.caseType)), r.divTime, r.zone, ...place, r.pos, tagsOf(r), r.memo];
		lines.push(row.map((v, i)=>(FREE_TEXT[isChart ? 'chart' : 'case'].indexOf(i) >= 0 ? csvText(v) : csvQuote(v))).join(','));
	});
	return `\uFEFF${lines.join('\r\n')}`;
}
