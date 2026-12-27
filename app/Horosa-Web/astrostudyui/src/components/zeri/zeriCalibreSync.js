// 「择日」的口径与「看盘」左栏的口径是同一套:一处改了,另一处跟着变。
//
// 内嵌技法页的口径住在两种地方:
//   起盘字段(八字的时间算法、印度的岁差……):改了经 onScopedFieldsChange 交给宿主 → absorbFieldCalibre 收进工作台参数。
//     覆盖层照留:点选之后的盘仍叠在扫描那一刻的底板上,只是多了这一项;
//   页面自己的 state(六壬的贵人体系、太乙的古法公式……):改了经 onPageCalibreChange 告知 → absorbPageCalibre 只收「这一次真变了的」。
// 反过来,「择日」里改了口径 / 地点:内嵌盘看不见时不排,切去看盘那一下再按新的排一次(showBoard)。
import { getTechniqueSettingsSchema } from '../../utils/techniqueMountSettings';

const num = (v)=>(v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
const oneOf = (list)=>(v)=>(list.some((x)=>`${x}` === `${v}`) ? v : undefined);

// 起盘字段 → 工作台参数:{ 字段键: [参数键, 换算(认不出 = undefined,不收)] }
export const FIELD_CALIBRE = {
	bazi: { timeAlg: ['timeAlg', num], phaseType: ['phaseType', num], godKeyPos: ['godKeyPos', oneOf(['年', '日', '年日'])], after23NewDay: ['after23NewDay', num], lateZiHourUseNextDay: ['lateZiHourUseNextDay', num] },
	ziwei: { gender: ['gender', num], timeAlg: ['timeAlg', num] },
	liureng: { after23NewDay: ['after23NewDay', num], lateZiHourUseNextDay: ['lateZiHourUseNextDay', num] },
	// 宿度制只有两档进得了扫描,页面上其余几档是显示用的,留在覆盖层
	qizheng: { doubingSu28: ['su28Mode', (v)=>(Number(v) === 2 || Number(v) === 3 ? Number(v) : undefined)], guolaoNodeType: ['nodeType', oneOf(['mean', 'true'])], guolaoNodeMode: ['nodeMode', oneOf(['northKetuSouthRahu', 'northRahuSouthKetu'])], guolaoLilithType: ['lilithType', oneOf(['mean', 'true'])] },
	// 自定义历元只在本机印度页有,扫描端不认
	india: { indiaAyanamsa: ['ayanamsa', (v)=>(v && v !== 'user' ? v : undefined)], indiaNodeType: ['nodeType', oneOf(['mean', 'true'])] },
};
// 页面 state → 工作台参数
const LIURENG_PAGE = { guireng: ['guirengType', num], yueJiangMethod: ['yueMode', oneOf(['zhongqi', 'jieqi'])], yinyangSystem: ['yinyangSystem', oneOf(['danmu', 'yinyang'])] };
const same = (...keys)=>keys.reduce((acc, k)=>{ acc[k] = [k, (v)=>v]; return acc; }, {});
export const PAGE_CALIBRE = {
	liureng: LIURENG_PAGE,
	taiyi: { tn: ['tn', num], after23NewDay: ['after23NewDay', num] },   // 日界在太乙页左栏,「择日」的浮层不列;扫描照用
	sanshi: { ...LIURENG_PAGE, ...same('paiPanType', 'qijuMethod', 'zhirunLeapDays', 'shuziReportNumber', 'school', 'zhiShiType', 'yueJiaQiJuType', 'kongMode', 'yimaMode', 'shiftPalace', 'taiyiAccum', 'timeAlg', 'after23NewDay', 'lateZiHourUseNextDay') },
};

const fieldValue = (f)=>(f && typeof f === 'object' && 'value' in f ? f.value : f);
const sameValue = (a, b)=>JSON.stringify(a) === JSON.stringify(b);

function takeInto(options, src, links, only){
	let next = options;
	Object.keys(links || {}).forEach((k)=>{
		if((only && !only(k)) || !src || !Object.prototype.hasOwnProperty.call(src, k)){ return; }
		const [key, conv] = links[k];
		const v = conv(fieldValue(src[k]));
		if(v === undefined || sameValue(v, (next || {})[key])){ return; }
		next = { ...next, [key]: v };
	});
	return next;
}

// 内嵌页改的起盘字段里属于口径的 → 工作台参数(没有变化返回原对象)
export function absorbFieldCalibre(options, patch, tech){
	return takeInto(options, patch, FIELD_CALIBRE[tech]);
}
// 「择日」改了口径:覆盖层里同一项让位(不让位,切去看盘还是老的)
export function dropCalibreFromPatch(embedPatch, tech){
	const links = FIELD_CALIBRE[tech] || {};
	if(!Object.keys(embedPatch || {}).some((k)=>links[k])){ return embedPatch; }
	const out = { ...embedPatch };
	Object.keys(links).forEach((k)=>{ delete out[k]; });
	return out;
}
// 页面 state 变了:prev = 上一次看到的页面口径;只收与 prev 不同的几项(没变的那几项可能是点选时按扫描口径写进去的,不能倒灌)
export function absorbPageCalibre(options, page, prev, tech){
	const links = PAGE_CALIBRE[tech];
	return takeInto(options, page, links, prev ? (k)=>!sameValue(page && page[k], prev[k]) : null);
}
export function pageCalibreOf(page, tech){
	const out = {};
	Object.keys(PAGE_CALIBRE[tech] || {}).forEach((k)=>{ if(page && page[k] !== undefined){ out[k] = page[k]; } });
	return out;
}

// 六壬 / 太乙 / 三式宿主:页面告知「口径变了」时收进工作台参数。read = 取页面当前口径
export function takePageCalibre(host, tech, read){
	let page = null;
	try{ page = read(); }catch(e){ page = null; }
	const before = host.state.options;
	const options = host._pushingCalibre ? before : absorbPageCalibre(before, page, host._pageCalibre, tech);
	host._pageCalibre = pageCalibreOf(page, tech);
	const changed = options !== before;
	// 盘面左栏改的口径:页面自己已经按新的重排,底板键按新口径重记,不算「择日」那边改动
	if(changed){
		const key = JSON.stringify([host.state.pickText, host.state.geo, options]);
		if(host._plotFrozen){ if(tech === 'taiyi'){ host._fieldsBaseKey = key; }else{ host._plotBaseKey = key; } }
	}
	host.setState((s)=>({ ...(changed ? { options } : {}), pageCalibreRev: (s.pageCalibreRev || 0) + 1 }), ()=>{ if(changed){ markBoardPlotted(host); } });
}
// 宿主往页面写口径(点选 / 切去看盘)期间,页面的「变了」通知不倒灌;写完以页面当时的值为准
export function pushPageCalibre(host, tech, read, job){
	host._pushingCalibre = (host._pushingCalibre || 0) + 1;
	const done = ()=>{
		host._pushingCalibre = Math.max(0, (host._pushingCalibre || 1) - 1);
		try{ host._pageCalibre = pageCalibreOf(read(), tech); }catch(e){ /* 页面已卸 */ }
	};
	const p = job();
	p.then(done, done);
	return p;
}

// 「看盘」左栏里还有几项扫描也跟着用、「择日」浮层里没列的(分昼夜、涉害取舍、太乙流派……):与出厂不同的写出来,免得以为都是缺省。
// spec = { technique:设置表键, keys, table?:{ key, prefix }(整张表存成一个对象的那一项,设置表里是「前缀 + 键」) } 或 (props)=>[{ key, label, text }]。
// 名字与档名取各技法的设置表(单源)
export function pageCalibreDiffs(spec, props){
	if(!spec){ return []; }
	if(typeof spec === 'function'){ return spec(props) || []; }
	const values = typeof props.getSchemeOptions === 'function' ? (props.getSchemeOptions() || {}) : {};
	const schema = getTechniqueSettingsSchema(spec.technique);
	const fields = (schema && schema.fields) || [];
	// 出厂值由宿主给(内嵌页自己的出厂设置);整张表存成一个对象的那一项摊平成「前缀 + 键」再逐项比
	const factory = props.pageFactory || {};
	const flatten = (src)=>{
		const out = { ...src };
		const table = spec.table && src[spec.table.key];
		if(table && typeof table === 'object'){ Object.keys(table).forEach((k)=>{ out[`${spec.table.prefix}${k}`] = table[k]; }); }
		return out;
	};
	const flat = flatten(values);
	const base = flatten(factory);
	const table = spec.table && values[spec.table.key];
	const keys = [...spec.keys, ...(table && typeof table === 'object' ? Object.keys(table).map((k)=>`${spec.table.prefix}${k}`) : [])];
	return keys.map((k)=>{
		const f = fields.find((x)=>x && x.name === k);
		const v = flat[k];
		const dflt = base[k];
		if(!f || dflt === undefined || v === undefined || v === null || typeof v === 'object' || `${v}` === `${dflt}`){ return null; }
		const list = typeof f.options === 'function' ? f.options(flat) : (f.options || []);
		const hit = list.find((o)=>`${o.value}` === `${v}`);
		return { key: k, label: f.label, text: hit ? hit.label : (typeof v === 'boolean' ? (v ? '开' : '关') : `${v}`) };
	}).filter(Boolean);
}

// ── 切去看盘:只有时刻 / 地点 / 口径与上一次排的不一样才重排 ──
const boardKeyOf = (host)=>JSON.stringify([host.state.pickText, host.state.geo, host.state.options]);
export function markBoardPlotted(host){
	host._boardKey = boardKeyOf(host);
}
export function boardNeedsPlot(host){
	return host._boardKey !== undefined && host._boardKey !== boardKeyOf(host);
}
export function showBoard(host, replot){
	host.setState({ searchOpen: false }, ()=>{
		if(host.unmounted || !boardNeedsPlot(host)){ return; }
		markBoardPlotted(host);
		replot();
	});
}
