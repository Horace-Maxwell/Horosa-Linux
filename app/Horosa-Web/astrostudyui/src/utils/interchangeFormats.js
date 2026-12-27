// 互换格式层:外部格式导入解析(CSV 模板/QuickChart/AAF) + 双轨导出
// (NDJSON 机器格式/Markdown 人类格式)。
//
// 导入纪律:解析只产「候选记录数组」,一律走 既有导入信封+三闸+去重四闸 入库(本层零写库);
// 解析失败的行进 errors 如实上报,绝不静默丢行;没写时区的行照收,进 noZone(哪一行、按哪个时区算)由界面写明。QCK/AAF 是西占界行式文本互换格式,
// 方言变体多 —— 解析尽力而为+预览确认(用户先看到解析结果再决定入库),测试锁自造夹具。
// 导出纪律:NDJSON=一行一条完整 JSON(大库流式友好/单行坏不殃及全文件,可回导);
// Markdown=人类可读档案(App 消亡也能读自己的数据),明确标注不可回导。

// ── 通用 CSV 导入(自家规格自家定,最可靠通道) ────────────────────────────────────
// 列:姓名,性别(男/女/空),生辰(YYYY-MM-DD HH:mm[:ss]),时区(+08:00 可空),纬度,经度,地点[,标签,备注,可信度,资料出处]
// = 本应用「导出 CSV」的列序(recordExportLite.recordsToCsv),导出的文件原样导回不丢列。
// 有表头时按表头认列(简 / 繁 / 英 / 日的列名都认,列序可换);没有表头按上面的列序。
// 整份文本按 RFC 4180 解析:引号里的逗号、换行(多行备注)、"" 转义都算同一格,不先按行切。
import { OUTCOME_LABEL, outcomeStatusOf } from './caseOutcomeStatus';
import { civilDateStrOfJdn } from './dateStrSafe';
import { civilYmdExists } from './civilCalendar';
import { parseGroupTags } from './localRecordStore/recordShape';
import { convertLatToStr, convertLonToStr } from './aiTools/normalize/geoCompass';
import { NO_TIME_CLOCK, RODDEN_NO_TIME } from './birthTimeKnown';
import { fromCsvText } from './csvCell';
import { toDisplayScript } from './scriptMode';
import { CHART_COLUMN_KEYS, exportWordForms, exportWords } from './recordExportWords';

// CSV / QCK 的经纬度:本软件的罗盘串(31n14 / 121e28)原样收并换出十进制(gpsLat / gpsLon:地图、夏令时查询用);
// 十进制数(31.23 / -122.08)换成罗盘串;超出范围或认不出的写法 → ok:false(调用方报错跳过,不把坏串存进去:
// 后端按罗盘串排盘,十进制串会被读成南纬 / 西经,31°14'N 这类写法直接排不出)
function importCoord(raw, axis){
	const s = `${raw || ''}`.trim();
	if(!s){ return { ok: true }; }
	const lim = axis === 'lat' ? 90 : 180;
	const m = s.toLowerCase().match(axis === 'lat' ? /^(\d{1,2})([ns])(\d{1,2})$/ : /^(\d{1,3})([ew])(\d{1,2})$/);
	if(m){
		const deg = Number(m[1]);
		const min = Number(m[3]);
		if(min >= 60 || deg + min / 60 > lim){ return { ok: false }; }
		const sign = m[2] === 's' || m[2] === 'w' ? -1 : 1;
		return { ok: true, str: s.toLowerCase(), gps: sign * (deg + min / 60) };
	}
	if(/^[+-]?\d{1,3}(?:[.,]\d+)?$/.test(s)){   // 德、法等地的表格软件小数点写逗号(48,2)
		const v = Number(s.replace(',', '.'));
		if(!Number.isFinite(v) || Math.abs(v) > lim){ return { ok: false }; }
		return { ok: true, str: axis === 'lat' ? convertLatToStr(v) : convertLonToStr(v), gps: v };
	}
	return { ok: false };
}
// 坐标两项一起认:都空 = 无坐标;有一项认不出 / 只给一项 → null(报错跳过)
function importCoordPair(lat, lon){
	const a = importCoord(lat, 'lat');
	const b = importCoord(lon, 'lon');
	if(!a.ok || !b.ok || (a.str === undefined) !== (b.str === undefined)){ return null; }
	return a.str === undefined ? {} : { lat: a.str, lon: b.str, gpsLat: a.gps, gpsLon: b.gps };
}
// 文件里没写时区时按哪个算:CSV / QCK 按北京时间,AAF 按世界时
const CSV_DEFAULT_ZONE = '+08:00';
const AAF_DEFAULT_ZONE = '+00:00';
const CSV_BIRTH_RE = /^(-?\d{1,5})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/;
const CSV_DATE_ONLY_RE = /^-?\d{1,5}-\d{2}-\d{2}$/;
const CSV_COLUMNS = CHART_COLUMN_KEYS;
// 列名 → 字段(数据,不是界面文字)。本软件四种界面导出的列名(recordExportWords)都认,另收别处常见的写法
const MORE_NAMES = {
	name: ['名字', '名前'],
	gender: ['sex'],
	birth: ['出生时间', '出生時間', 'birth', 'birthdate', 'birth date', 'date of birth', 'datetime', '生年月日', '出生日時'],
	zone: ['zone', 'timezone', 'tz'],
	lat: ['lat'],
	lon: ['lon', 'lng'],
	pos: ['pos', 'location', '出生地'],
	tags: ['tags', 'tag', 'group', 'タグ'],
	memo: ['memo', 'note', '備考'],
	rodden: ['rodden', 'rating'],
	sourceNote: ['sourcenote', '出典'],
};
const CSV_HEADER_ALIASES = CHART_COLUMN_KEYS.map((k)=>[k, exportWordForms(k).concat(MORE_NAMES[k] || [])]);
// 事盘导出的表头(recordExportLite 事盘列):拿去命盘导入会把事件当姓名、起课时间当生辰。只认事盘独有的「起课时间」一列(「事件」这类词命盘表里也可能有)
const CASE_HEADER_MARKS = exportWordForms('divTime');
const CSV_GENDER = { '男': 1, '男性': 1, 'm': 1, 'male': 1, '1': 1, '女': 0, '女性': 0, 'f': 0, 'female': 0, '0': 0 };

function headerKey(cell){
	const c = `${cell || ''}`.trim().toLowerCase();
	const hit = CSV_HEADER_ALIASES.find(([, names])=>names.some((a)=>a.toLowerCase() === c));
	return hit ? hit[0] : null;
}

// 生辰合法:格式对、这一天在软件民用历里真实存在(公元 1582-10-15 前儒略历、之后格里历;闰年与改历缺掉的十天都按历法单源 civilYmdExists 判)、时分秒在范围内
function validCsvBirth(birth){
	const m = CSV_BIRTH_RE.exec(birth);
	if(!m){ return false; }
	if(Number(m[1]) === 0){ return false; }   // 历史纪年没有公元 0 年(公元前 1 年之后就是公元 1 年)
	if(!civilYmdExists(Number(m[1]), +m[2], +m[3])){ return false; }
	return +m[4] <= 23 && +m[5] <= 59 && (m[6] === undefined || +m[6] <= 59);
}

// RFC 4180:整份文本 → 行(每行一组格);同时记每行起始的物理行号(报错指得准)。delimiter 缺省逗号(分号 / 制表符的表格同一套)
export function parseCsvRows(text, delimiter = ','){
	const src = `${text || ''}`.replace(/^\uFEFF/, '');
	const rows = [];
	let row = [];
	let cur = '';
	let quoted = false;
	let line = 1;
	let rowLine = 1;
	for(let i = 0; i < src.length; i++){
		const c = src[i];
		if(quoted){
			if(c === '"' && src[i + 1] === '"'){ cur += '"'; i++; }
			else if(c === '"'){ quoted = false; }
			else{ if(c === '\n' || (c === '\r' && src[i + 1] !== '\n')){ line++; } cur += c; }
		}else if(c === '"' && cur.trim() === ''){
			// 引号只在格首才开引号段;格中间落单的引号(身高 5'10"、O"Brien)是字面字符 ——
			// 否则引号段一路跨行吞到文件尾,后面的行全进了这一格、一条报错都没有
			quoted = true;
			cur = '';
		}else if(c === delimiter){
			row.push(cur);
			cur = '';
		}else if(c === '\r' || c === '\n'){
			if(c === '\r' && src[i + 1] === '\n'){ i++; }
			row.push(cur);
			cur = '';
			rows.push({ cells: row, line: rowLine });
			row = [];
			line++;
			rowLine = line;
		}else{
			cur += c;
		}
	}
	if(cur !== '' || row.length){
		row.push(cur);
		rows.push({ cells: row, line: rowLine });
	}
	return rows.filter((r)=>r.cells.some((x)=>`${x}`.trim()));
}

// 分隔符:欧洲各地的表格软件用分号,「Unicode 文本」用制表符 —— 看第一行(引号外)哪个多;都没有按逗号
function delimiterOf(text){
	const src = `${text || ''}`;
	const n = { ',': 0, ';': 0, '\t': 0 };
	let quoted = false;
	for(let i = 0; i < src.length; i++){
		const c = src[i];
		if(c === '"'){ quoted = !quoted; }
		else if(!quoted && (c === '\n' || c === '\r')){ break; }
		else if(!quoted && n[c] !== undefined){ n[c]++; }
	}
	return n['\t'] > n[','] && n['\t'] >= n[';'] ? '\t' : (n[';'] > n[','] ? ';' : ',');
}

// 表格软件打开再另存,日期会照系统的写法重排:1990/5/18 8:00、1990年5月18日、5/18/1990 8:00 AM、18/05/1990。
// 年在前的直接认;年在后的分不清月和日,要看整列(dayFirst:这一列里有没有哪格只能是「日在前」/「月在前」)。
const YEAR_FIRST_RE = /^(-?\d{4,5})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:\s+(.+))?$/;
const YEAR_LAST_RE = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4})(?:\s+(.+))?$/;
const MERIDIEM = [[/^(?:上午|午前)\s*/, 'AM'], [/^(?:下午|午後)\s*/, 'PM']];
function clockText(raw){
	let t = `${raw || ''}`.trim();
	MERIDIEM.forEach(([re, tag])=>{ if(re.test(t)){ t = `${t.replace(re, '')} ${tag}`; } });
	const c = clockOf(t);
	return c ? `${`${c[0]}`.padStart(2, '0')}:${c[1]}:${c[2]}` : null;
}
export function dayFirstOf(cells){
	let day = false;
	let month = false;
	(cells || []).forEach((cell)=>{
		const m = YEAR_LAST_RE.exec(`${cell || ''}`.trim());
		if(!m){ return; }
		if(m[2] === '.' || +m[1] > 12){ day = true; }        // 点分的写法只有「日.月.年」
		else if(+m[3] > 12){ month = true; }
	});
	return day === month ? null : day;                       // 都没有、或互相矛盾 → 分不清
}
// 返回规范写法;认不出原样返回(下面照旧报格式错);分不清月日返回 null
function tidyBirth(raw, dayFirst){
	const s = `${raw || ''}`.trim().replace('T', ' ').replace(/\u3000/g, ' ');
	if(CSV_BIRTH_RE.test(s) || CSV_DATE_ONLY_RE.test(s)){ return s; }
	const p = (n)=>`${n}`.padStart(2, '0');
	let m = YEAR_FIRST_RE.exec(s);
	let ymd = m ? [m[1], m[2], m[3]] : null;
	let time = m ? m[4] : null;
	if(!m && (m = YEAR_LAST_RE.exec(s))){
		const sure = m[2] === '.' || +m[1] > 12 ? true : (+m[3] > 12 ? false : (m[1] === m[3] ? true : dayFirst));
		if(sure === null){ return null; }
		ymd = sure ? [m[4], m[3], m[1]] : [m[4], m[1], m[3]];
		time = m[5];
	}
	if(!ymd){ return s; }
	const date = `${ymd[0]}-${p(ymd[1])}-${p(ymd[2])}`;
	if(!time){ return date; }
	const clock = clockText(time);
	return clock ? `${date} ${clock}` : s;
}
// 时区格:表格软件会把 +08:00 当时刻(变成 8:00)、-05:00 当负的一天几分之几(-0.208333333;-06:00 正好是 -0.25)。
// 没有哪个时区差不到一小时,所以小于 1 的负小数只能是一天的几分之几;位数够(五位起)认到秒(地方平时 -05:50:36 = -0.243472222)
function tidyZone(cell){
	if(/^\d{1,2}:\d{2}(?::\d{2})?$/.test(cell)){ return `+${cell}`; }
	const raw = /^[+-]?\d*,\d+$/.test(cell) ? cell.replace(',', '.') : cell;
	const m = raw.match(/^-0?\.(\d+)$/) || raw.match(/^\+?0?\.(\d{5,})$/);
	if(m){
		const v = Math.abs(Number(raw));
		const sec = m[1].length >= 5 ? Math.round(v * 86400) : Math.round(v * 1440) * 60;
		const p2 = (n)=>`${n}`.padStart(2, '0');
		return `${raw.charAt(0) === '-' ? '-' : '+'}${p2(Math.floor(sec / 3600))}:${p2(Math.floor(sec / 60) % 60)}${sec % 60 ? `:${p2(sec % 60)}` : ''}`;
	}
	return raw;
}

export function parseCsvCharts(text){
	const records = [];
	const errors = [];
	const noZone = [];
	const rows = parseCsvRows(text, delimiterOf(text));
	if(!rows.length){
		return { records, errors: ['文件为空'] };
	}
	// 第一行是不是表头:认得出两个以上列名,或第一格是「姓名」且按列序读出的生辰不是合法时间
	// (此前只看整行里有没有「name」—— 名字里带 name 的数据行会被当成表头、整行静默吞掉)
	const first = rows[0].cells;
	const firstKeys = first.map(headerKey);
	const isHeader = firstKeys.filter(Boolean).length >= 2 || (firstKeys[0] === 'name' && !validCsvBirth(`${first[2] || ''}`.trim()));
	if(firstKeys[2] !== 'birth' && first.some((c)=>CASE_HEADER_MARKS.indexOf(`${c}`.trim()) >= 0)){
		return { records, errors: ['这是事盘导出的 CSV(列为事件 / 起课时间)，命盘导入不收'] };
	}
	const cols = isHeader ? firstKeys : CSV_COLUMNS;
	if(isHeader && (cols.indexOf('name') < 0 || cols.indexOf('birth') < 0)){
		return { records, errors: ['表头里没有「姓名」或「生辰」列'] };
	}
	const birthCol = cols.indexOf('birth');
	const dayFirst = dayFirstOf(rows.slice(isHeader ? 1 : 0).map((r)=>r.cells[birthCol]));
	for(let i = isHeader ? 1 : 0; i < rows.length; i++){
		const v = {};
		rows[i].cells.forEach((cell, j)=>{
			if(cols[j] && v[cols[j]] === undefined){ v[cols[j]] = fromCsvText(cell); }
		});
		const name = (v.name || '').trim();
		const birthRaw = tidyBirth(v.birth, dayFirst);
		if(name && birthRaw === null){
			errors.push(`第 ${rows[i].line} 行：生辰分不清哪个是月、哪个是日，请写成 YYYY-MM-DD，跳过`);
			continue;
		}
		// 只写了日期、没写时间 = 不知道出生时辰:按正午收下并记 X(以前整行跳过)
		const dateOnly = CSV_DATE_ONLY_RE.test(birthRaw);
		const birth = dateOnly ? `${birthRaw} ${NO_TIME_CLOCK}` : birthRaw;
		if(!name || !birth){
			errors.push(`第 ${rows[i].line} 行：缺姓名或生辰，跳过`);
			continue;
		}
		// 年带符号、1–5 位(本 App 自己导出的公元前 '-300-…'、公元 1–999 年 '50-…'、五位年 '12000-…' 都要能导回)
		if(!CSV_BIRTH_RE.test(birth)){
			errors.push(`第 ${rows[i].line} 行：生辰格式应为 YYYY-MM-DD HH:mm，跳过`);
			continue;
		}
		if(!validCsvBirth(birth)){
			errors.push(`第 ${rows[i].line} 行：生辰不是真实的日期时间，跳过`);
			continue;
		}
		const g = CSV_GENDER[(v.gender || '').trim().toLowerCase()];
		// 时区与 QCK 同一规整(+0800 / UTC+8 / GMT-5 都认);写了却认不出 → 跳过(不静默当成别的偏移)
		const zoneRaw = tidyZone((v.zone || '').trim());
		const zone = zoneRaw ? normalizeZone(zoneRaw) : CSV_DEFAULT_ZONE;
		if(!zone){
			errors.push(`第 ${rows[i].line} 行：时区写法认不出(应为 +08:00 这类)，跳过`);
			continue;
		}
		const geo = importCoordPair(v.lat, v.lon);
		if(!geo){
			errors.push(`第 ${rows[i].line} 行：经纬度写法认不出(应为 39n54 / 116e23 或 39.9 / 116.38，两项都要有)，跳过`);
			continue;
		}
		const rec = {
			name,
			gender: g === undefined ? -1 : g,
			birth: /:\d{2}:\d{2}$/.test(birth) ? birth : `${birth}:00`,   // 缺秒补 :00(不按串长判:年位数不定)
			zone,
			lat: geo.lat,
			lon: geo.lon,
			...(geo.gpsLat !== undefined ? { gpsLat: geo.gpsLat, gpsLon: geo.gpsLon } : {}),
			pos: (v.pos || '').trim() || '',
		};
		const tags = (v.tags || '').split(/[、;；]/).map((t)=>t.trim()).filter(Boolean);
		if(tags.length){ rec.group = JSON.stringify(tags); }
		if((v.memo || '').trim()){ rec.memo = v.memo.replace(/\r\n?/g, '\n'); }
		if((v.rodden || '').trim()){ rec.rodden = v.rodden.trim(); }else if(dateOnly){ rec.rodden = RODDEN_NO_TIME; }
		if((v.sourceNote || '').trim()){ rec.sourceNote = v.sourceNote.trim(); }
		if(!zoneRaw){ noZone.push({ line: rows[i].line, name, zone }); }
		records.push(rec);
	}
	return { records, errors, noZone };
}

// ── NDJSON 导回(本应用「导出 NDJSON」:一行一条完整命盘记录) ───────────────────────
// 每行独立解析,坏行如实报、不殃及别的行;事盘记录(有事件 / 起课时间、没有生辰)不收。
export function parseNdjsonCharts(text){
	const records = [];
	const errors = [];
	`${text || ''}`.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i)=>{
		if(!line.trim()){ return; }
		let r = null;
		try{ r = JSON.parse(line); }catch(_e){
			errors.push(`第 ${i + 1} 行：不是合法的 JSON，跳过`);
			return;
		}
		if(!r || typeof r !== 'object' || Array.isArray(r)){
			errors.push(`第 ${i + 1} 行：不是一条记录，跳过`);
			return;
		}
		if(!r.birth && (r.event || r.divTime)){
			errors.push(`第 ${i + 1} 行：这是事盘记录，命盘导入不收，跳过`);
			return;
		}
		if(!r.birth){
			errors.push(`第 ${i + 1} 行：缺生辰，跳过`);
			return;
		}
		records.push(r);
	});
	return { records, errors };
}

// 事盘 NDJSON(档案页 / AI 存成文件导出的「一行一条」):逐行收事盘,命盘行与坏行如实报;
// 收下的套成本地事盘备份信封,走与 JSON 备份同一条预览 / 尊重本机删除 / 坏条目闸的导入
export function parseNdjsonCases(text){
	const records = [];
	const errors = [];
	`${text || ''}`.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i)=>{
		if(!line.trim()){ return; }
		let r = null;
		try{ r = JSON.parse(line); }catch(_e){
			errors.push(`第 ${i + 1} 行：不是合法的 JSON，跳过`);
			return;
		}
		if(!r || typeof r !== 'object' || Array.isArray(r)){
			errors.push(`第 ${i + 1} 行：不是一条记录，跳过`);
			return;
		}
		if(r.birth && !r.event && !r.divTime){
			errors.push(`第 ${i + 1} 行：这是命盘记录，事盘导入不收，跳过`);
			return;
		}
		records.push(r);
	});
	return { records, errors };
}

// ── Quick*Chart(.qck)导入:行式文本,常见形态「name;date;time;zone;place;lat;lon」──────
// 方言多(分号/逗号/定宽都有流传),按分隔符探测尽力解析;解析不出的行如实报。
export function parseQckCharts(text){
	const records = [];
	const errors = [];
	const noZone = [];
	// 行号按文件里的原始行算(空行与 # 注释行不收,但不挤掉行号)
	const lines = `${text || ''}`.split(/\r?\n/).map((l, at)=>({ l, at })).filter(({ l })=>l.trim() && !l.startsWith('#'));
	lines.forEach(({ l: line, at: i })=>{
		const sep = line.indexOf(';') >= 0 ? ';' : ',';
		const cells = line.split(sep).map((s)=>s.trim());
		if(cells.length < 3){
			errors.push(`第 ${i + 1} 行：字段不足，跳过`);
			return;
		}
		const [name, date, time, zone, place, lat, lon] = cells;
		if(`${time || ''}`.trim() && !clockOf(time)){
			errors.push(`第 ${i + 1} 行：时间写法认不出(应为 14:30 或 2:30 PM)，跳过`);
			return;
		}
		const birth = normalizeDate(date, time);
		if(!name || !birth){
			errors.push(`第 ${i + 1} 行：姓名/日期无法解析，跳过`);
			return;
		}
		const geo = importCoordPair(lat, lon);
		if(!geo){
			errors.push(`第 ${i + 1} 行：经纬度写法认不出(应为 52n31 / 13e24 或十进制，两项都要有)，跳过`);
			return;
		}
		const z = `${zone || ''}`.trim();
		if(z && !normalizeZone(z)){
			errors.push(`第 ${i + 1} 行：时区写法认不出，跳过`);
			return;
		}
		if(!z){ noZone.push({ line: i + 1, name, zone: CSV_DEFAULT_ZONE }); }
		records.push({
			name, birth,
			zone: normalizeZone(z) || CSV_DEFAULT_ZONE,
			pos: place || '',
			lat: geo.lat,
			lon: geo.lon,
			...(geo.gpsLat !== undefined ? { gpsLat: geo.gpsLat, gpsLon: geo.gpsLon } : {}),
			gender: -1,
			...(`${time || ''}`.trim() ? {} : { rodden: RODDEN_NO_TIME }),
		});
	});
	return { records, errors, noZone };
}

// ── AAF 导入(Astrodienst 互换格式)──────────────────────────────────────────────
// 正式写法(astro.com 导出):一条记录两行
//   #A93:姓,名,性别(m/f/*),日.月.年[g|j],时:分[:秒],地名,地区(国家)
//   #B93:儒略日(世界时),纬度 37n23,经度 122w05,时区 8hw00(东正西负),夏令时标记
// 时区按「A93 的当地时刻 − B93 的世界时儒略日」算出(夏令时、地方平时都已含在里面,不用猜标记的含义);
// 没有儒略日时退用时区栏。早先本模块自定的「#A93:姓,名,日期,时间,时区,地点,纬度,经度」单行写法仍认(第三栏就是日期时)。
const AAF_DATE = /^(\d{1,2})\.(\d{1,2})\.(-?\d{1,5})([gj])?$/i;
const AAF_LATLON = /^(\d{1,3})([nsew])(\d{1,2})$/i;
// 儒略日(民用历:1582-10-15 起格里历,之前儒略历;j / g 后缀明写时照写的历)
function aafJulianDay(y, m, d, hh, mi, ss, cal){
	let Y = y;
	let M = m;
	if(M <= 2){ Y -= 1; M += 12; }
	const greg = cal === 'g' || (cal !== 'j' && (y > 1582 || (y === 1582 && (m > 10 || (m === 10 && d >= 15)))));
	const A = Math.floor(Y / 100);
	const B = greg ? 2 - A + Math.floor(A / 4) : 0;
	return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5 + (hh + mi / 60 + ss / 3600) / 24;
}
function aafZoneOfMinutes(min){
	const a = Math.abs(min);
	return `${min < 0 ? '-' : '+'}${`${Math.floor(a / 60)}`.padStart(2, '0')}:${`${a % 60}`.padStart(2, '0')}`;
}
// 由儒略日差算出的时区(秒):地方平时带秒(巴黎 1911 年前 +00:09:21)照写秒;
// 离整分钟在儒略日精度以内的按整分钟(+01:00 不写成 +00:59:59):精度随小数位数 —— 5 位约 0.86 秒,
// 4 位约 8.6 秒、3 位约 86 秒;此前一律按 1 秒,小数位少的文件凭空多出几十秒
function aafZoneOfSeconds(sec, tol){
	const mins = Math.round(sec / 60);
	if(Math.abs(sec - mins * 60) <= Math.max(1, tol || 0)){ return aafZoneOfMinutes(mins); }
	const a = Math.abs(sec);
	const p2 = (n)=>`${n}`.padStart(2, '0');
	return `${sec < 0 ? '-' : '+'}${p2(Math.floor(a / 3600))}:${p2(Math.floor((a % 3600) / 60))}:${p2(a % 60)}`;
}
function parseAafB93(body){
	const c = `${body || ''}`.split(',').map((x)=>x.trim());
	const out = {};
	const jd = Number(c[0]);
	if(c[0] && c[0] !== '*' && Number.isFinite(jd)){
		out.jd = jd;
		const dec = (/\.(\d+)$/.exec(c[0]) || ['', ''])[1].length;
		out.jdTolSec = 0.5 * Math.pow(10, -dec) * 86400;   // 儒略日末位的半个单位折成秒
	}
	if(AAF_LATLON.test(c[1] || '') && /[ns]/i.test(c[1])){ out.lat = c[1].toLowerCase(); }
	if(AAF_LATLON.test(c[2] || '') && /[ew]/i.test(c[2])){ out.lon = c[2].toLowerCase(); }
	const tz = /^(\d{1,2})h([ew])(\d{2})$/i.exec(c[3] || '');
	// 第五栏是夏令时小时数(0 = 标准时、1 = 夏令时快 1 小时):时区栏写的是标准时,当地钟表时间 = 标准时 + 这几个小时
	// 认不出的非零写法不猜 —— 记下来,由调用方整条报错跳过(差一小时的时区比没有更难发现)
	const dst = `${c[4] === undefined ? '' : c[4]}`.trim();
	const dstH = dst === '' || dst === '*' ? 0 : (/^-?\d+(?:\.\d+)?$/.test(dst) ? Number(dst) : NaN);
	if(tz){ out.tzMin = (tz[2].toLowerCase() === 'w' ? -1 : 1) * (Number(tz[1]) * 60 + Number(tz[3])) + (Number.isFinite(dstH) ? Math.round(dstH * 60) : 0); }
	if(!Number.isFinite(dstH)){ out.badDst = true; }
	return out;
}
// AAF 日期在它写明(或按软件改历日推定)的那部历里是否真实存在:年份是天文纪年(0 = 公元前 1 年);
// 不带后缀时 1582-10-05…14 是改历缺掉的十天。日期越界(31.4. / 29.2.2001 / 13 月)不许经儒略日公式「进位」成另一天
function aafDateExists(y, m, d, cal){
	if(!(m >= 1 && m <= 12 && d >= 1)){ return false; }
	const greg = cal === 'g' || (cal !== 'j' && (y > 1582 || (y === 1582 && (m > 10 || (m === 10 && d >= 15)))));
	if(!cal && y === 1582 && m === 10 && d >= 5 && d <= 14){ return false; }
	const r4 = ((y % 4) + 4) % 4 === 0;
	const leap = greg ? (r4 && (((y % 100) + 100) % 100 !== 0 || ((y % 400) + 400) % 400 === 0)) : r4;
	return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
function gpsOf(b93){
	const geo = b93 && b93.lat && b93.lon ? importCoordPair(b93.lat, b93.lon) : null;
	return geo && geo.gpsLat !== undefined ? { gpsLat: geo.gpsLat, gpsLon: geo.gpsLon } : {};
}
function aafRealRecord(cells, b93){
	const [last, first, sex, date, time] = cells;
	const dm = AAF_DATE.exec(date);
	const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(time || '');
	if(!dm || !tm){ return null; }
	const [d, m, y] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
	const [hh, mi, ss] = [Number(tm[1]), Number(tm[2]), Number(tm[3] || 0)];
	if(!aafDateExists(y, m, d, (dm[4] || '').toLowerCase()) || hh > 23 || mi > 59 || ss > 59){ return null; }
	// 日期明写历法后缀(g 格里历 / j 儒略历)而与本软件在该日所用的历不同(1582-10-15 前儒略、之后格里)时,
	// 按同一天(同一儒略日数)换成软件的民用日期再存 —— 照抄日期会差 10~13 天(时区按儒略日算,不受影响)
	// 没写后缀的也走同一条(按软件自己的改历日判):AAF 的年份是天文纪年(-99 = 公元前 100 年),与下面算时区用的儒略日同一口径,
	// 换成软件的历史纪年(无公元 0 年)再存 —— 照抄年份,公元前的记录存晚一年、时区也对不上
	let ymd = `${y}-${m}-${d}`;
	const cal = (dm[4] || '').toLowerCase();
	const civil = civilDateStrOfJdn(aafJulianDay(y, m, d, 12, 0, 0, cal));
	if(civil && !/NaN/.test(civil)){ ymd = civil; }
	const birth = normalizeDate(ymd, `${hh}:${tm[2]}:${`${ss}`.padStart(2, '0')}`);
	const nm = [first, last].map((x)=>`${x || ''}`.trim()).filter((x)=>x && x !== '*').join(' ');
	if(!nm || !birth){ return null; }
	let zone = null;
	if(b93 && b93.jd !== undefined){
		const off = Math.round((aafJulianDay(y, m, d, hh, mi, ss, (dm[4] || '').toLowerCase()) - b93.jd) * 86400);
		const tol = Math.max(1, b93.jdTolSec || 0);
		// 时区栏(含夏令时)在精度以内与儒略日一致:用时区栏的整分钟;否则按儒略日差(地方平时带秒照写)
		if(b93.tzMin !== undefined && Math.abs(off - b93.tzMin * 60) <= tol){ zone = aafZoneOfMinutes(b93.tzMin); }
		else if(Math.abs(off) <= 15 * 3600){ zone = aafZoneOfSeconds(off, tol); }
	}
	if(!zone && b93 && b93.tzMin !== undefined){ zone = aafZoneOfMinutes(b93.tzMin); }
	const g = CSV_GENDER[`${sex || ''}`.trim().toLowerCase()];
	return {
		name: nm, birth,
		zone: zone || '+00:00',
		pos: cells.slice(5).map((x)=>x.trim()).filter(Boolean).join(', '),
		lat: (b93 && b93.lat) || undefined,
		lon: (b93 && b93.lon) || undefined,
		...gpsOf(b93),
		gender: g === undefined ? -1 : g,
	};
}
export function parseAafCharts(text){
	const records = [];
	const errors = [];
	const noZone = [];
	const lines = `${text || ''}`.split(/\r?\n/);
	lines.forEach((line, i)=>{
		if(!/^#A9[0-9]+:/.test(line)){
			return;   // 非记录行(头 / 注释 / #B93 由所属的 #A93 行读)静默跳过
		}
		const body = line.slice(line.indexOf(':') + 1);
		const cells = body.split(',').map((s)=>s.trim());
		if(cells.length < 4){
			errors.push(`第 ${i + 1} 行：AAF 记录字段不足，跳过`);
			return;
		}
		if(AAF_DATE.test(cells[3] || '') && !AAF_DATE.test(cells[2] || '')){
			// 正式写法:找紧跟着的 #B93(中间可隔空行 / #: 注释)
			let b93 = null;
			for(let k = i + 1; k < lines.length; k += 1){
				const t = lines[k].trim();
				if(!t || t.startsWith('#:')){ continue; }
				if(/^#B9[0-9]+:/.test(t)){ b93 = parseAafB93(t.slice(t.indexOf(':') + 1)); }
				break;
			}
			if(b93 && b93.badDst && b93.jd === undefined){
				errors.push(`第 ${i + 1} 行:#B93 行的夏令时栏认不出，跳过`);
				return;
			}
			// #B93 的经纬与其他格式同一道闸:分不小于 60、超界(37n75 / 190e00)的整条跳过,不静默存成坏方位串
			if(b93 && b93.lat && b93.lon && !importCoordPair(b93.lat, b93.lon)){
				errors.push(`第 ${i + 1} 行：经纬度写法认不出，跳过`);
				return;
			}
			const rec = aafRealRecord(cells, b93);
			if(!rec){
				errors.push(`第 ${i + 1} 行：姓名/日期无法解析，跳过`);
				return;
			}
			// 时区与经纬度只在 #B93 行:缺了就排不出这张盘(按世界时、无坐标收下是错盘),跳过并说明
			if(!b93 || rec.lat === undefined || rec.lon === undefined || (b93.jd === undefined && b93.tzMin === undefined)){
				errors.push(`第 ${i + 1} 行：缺少 #B93 行的时区或经纬度，跳过`);
				return;
			}
			records.push(rec);
			return;
		}
		const [last, first, date, time, zone, place, lat, lon] = cells;
		const name = [last, first].filter(Boolean).join(' ');
		if(`${time || ''}`.trim() && !clockOf(time)){
			errors.push(`第 ${i + 1} 行：时间写法认不出(应为 14:30 或 2:30 PM)，跳过`);
			return;
		}
		const z = `${zone || ''}`.trim();
		if(z && !normalizeZone(z)){
			errors.push(`第 ${i + 1} 行：时区写法认不出，跳过`);
			return;
		}
		const birth = normalizeDate(date, time);
		if(!name || !birth){
			errors.push(`第 ${i + 1} 行：姓名/日期无法解析，跳过`);
			return;
		}
		const geo = importCoordPair(lat, lon);
		if(!geo){
			errors.push(`第 ${i + 1} 行：经纬度写法认不出，跳过`);
			return;
		}
		if(!z){ noZone.push({ line: i + 1, name, zone: AAF_DEFAULT_ZONE }); }
		records.push({
			name, birth,
			zone: normalizeZone(z) || AAF_DEFAULT_ZONE,
			pos: place || '',
			lat: geo.lat,
			lon: geo.lon,
			...(geo.gpsLat !== undefined ? { gpsLat: geo.gpsLat, gpsLon: geo.gpsLon } : {}),
			gender: -1,
			...(`${time || ''}`.trim() ? {} : { rodden: RODDEN_NO_TIME }),
		});
	});
	return { records, errors, noZone };
}

// 钟表时间:HH:mm[:ss],可带 12 小时制 AM / PM(a.m. / p.m. 同);整格只许这些(14h30、1430 一类不认 —— 返回 null,由调用方报错跳过)
function clockOf(time){
	const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:([AaPp])\.?\s*[Mm]\.?)?$/.exec(`${time || ''}`.trim());
	if(!m){ return null; }
	let h = Number(m[1]);
	if(m[4]){
		if(h < 1 || h > 12){ return null; }
		h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0);   // 12:xx AM = 0 点,12:xx PM = 12 点
	}
	return [h, m[2], m[3] || '00'];
}

// 日期宽容解析:支持 YYYY-MM-DD / DD.MM.YYYY / MM/DD/YYYY;时间 HH:mm[:ss] 缺省 12:00。
function normalizeDate(date, time){
	const d = `${date || ''}`.trim();
	let y = null;
	let m = null;
	let day = null;
	let mm = null;
	if((mm = /^(-?\d{1,5})-(\d{1,2})-(\d{1,2})$/.exec(d))){   // 年带符号 1–5 位
		[, y, m, day] = mm;
	}else if((mm = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(d))){
		[, day, m, y] = mm;
	}else if((mm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d))){
		[, m, day, y] = mm;
	}else{
		return null;
	}
	const t = `${time || ''}`.trim() ? clockOf(time) : [12, '00', '00'];   // 没写时间才按 12:00;写了却认不出的不猜
	if(!t){ return null; }
	const p = (n)=>`${n}`.padStart(2, '0');
	const out = `${y}-${p(m)}-${p(day)} ${p(t[0])}:${p(t[1])}:${p(t[2])}`;
	return validCsvBirth(out) ? out : null;   // 13 月 / 2 月 31 日 / 25 点这类解析得出却不存在的时间不收
}

// 时区规整:+08:00 / +0800 / UTC+8 / GMT-5 / 带秒的地方平时(+00:09:21,命盘记录与名人库就这样存,导出原样写出)都认,
// 秒原样保留;单写 UTC / GMT / Z = +00:00;时超过 14、分秒不小于 60 的不收
function normalizeZone(zone){
	const z = `${zone || ''}`.trim();
	if(/^(?:UTC|GMT|Z)$/i.test(z)){ return '+00:00'; }
	const m = /^(?:GMT|UTC)?\s*([+-])(\d{1,2})(?::?(\d{2}))?(?::?(\d{2}))?$/i.exec(z);
	if(!m){ return null; }
	const [h, mi, s] = [Number(m[2]), Number(m[3] || 0), m[4] === undefined ? null : Number(m[4])];
	if(h > 14 || mi >= 60 || (s !== null && s >= 60)){ return null; }
	const p = (n)=>`${n}`.padStart(2, '0');
	return `${m[1]}${p(h)}:${p(mi)}${s !== null ? `:${p(s)}` : ''}`;
}

// ── 双轨导出 ────────────────────────────────────────────────────────────────
// NDJSON:一行一条完整记录 JSON(可回导:每行本身就是合法记录对象)。
export function recordsToNdjson(records){
	return (records || []).filter(Boolean).map((r)=>JSON.stringify(r)).join('\n');
}

// Markdown 人类档案(标注不可回导;App 消亡也能读的数据主权格式)。
// 栏目名随界面语言(recordExportWords);人写的字一律原样。
export function recordsToMarkdown(records, kind){
	const isChart = kind !== 'case';
	const w = exportWords();
	const en = w.sep === ': ';
	const paren = (t)=>(en ? ` (${t})` : `（${t}）`);
	const row = (label, value)=>`- ${label}${w.sep}${value}`;
	const out = [`# ${isChart ? w.charts : w.cases}`, '', `> ${w.count.replace('{0}', (records || []).length)}`, ''];
	(records || []).filter(Boolean).forEach((r)=>{
		out.push(`## ${r.name || r.event || w.unnamed}`);
		out.push('');
		if(isChart){
			out.push(row(w.birth, `${r.birth || ''}${paren(r.zone || '')}${r.gender === 1 ? ` · ${w.male}` : (r.gender === 0 ? ` · ${w.female}` : '')}`));
		}else{
			out.push(row(w.cast, `${r.divTime || ''}${paren(r.zone || '')}`));
		}
		if(r.pos){
			out.push(row(w.pos, `${r.pos}${r.lat ? paren(`${r.lat}, ${r.lon}`) : ''}`));
		}
		const tags = parseGroupTags(r.group);
		if(tags.length){
			out.push(row(w.tags, tags.join(en ? ', ' : '、')));
		}
		if(r.rodden){
			out.push(row(w.birthRating, `${r.rodden}${r.sourceNote ? paren(`${w.from}${w.sep}${r.sourceNote}`) : ''}`));
		}
		if(r.memo){
			out.push('', `> ${`${r.memo}`.split('\n').join('\n> ')}`);
		}
		// 事盘的断语与结果(见 utils/caseOutcome.js;没记过的不写)
		if(!isChart && (r.askCategory || (r.judgment && r.judgment.text) || (r.outcome && r.outcome.status && r.outcome.status !== 'pending'))){
			const o = r.outcome || {};
			if(r.askCategory){ out.push(row(w.category, toDisplayScript(r.askCategory))); }
			if(r.judgment && r.judgment.text){ out.push(row(w.judgment, `${r.judgment.text}${r.judgment.at ? paren(`${w.judgedAt} ${r.judgment.at}`) : ''}`)); }
			out.push(row(w.outcome, `${toDisplayScript(OUTCOME_LABEL[outcomeStatusOf(r)])}${o.date ? ` · ${w.when} ${o.date}` : ''}${o.note ? ` · ${o.note}` : ''}`));
		}
		if(Array.isArray(r.journal) && r.journal.length){
			out.push('', `**${w.journal}**`, '');
			r.journal.forEach((j)=>out.push(row(j.at, j.text)));
		}
		out.push('');
	});
	return out.join('\n');
}
