// 条件树的两种写法互换:
//   择日页的:{ kind:'group', negate, joiner, children:[…] } / { kind:'leaf', type, negate, joiner, params },同层自上而下按各行的 joiner 依次结合;
//   外部调用的:{ op:'all'|'any'|'xor', negate?, conditions:[…] } / { type, params?, negate? }。
// 两种写法编译出来是同一棵(测试按九派注册表逐棵对)。
import { parseDateTimeParts } from '../../utils/dateTimeParse';

const JOINERS = ['all', 'any', 'xor'];
const joinerOf = (j, fallback)=>(JOINERS.indexOf(j) >= 0 ? j : fallback);
const copy = (v)=>JSON.parse(JSON.stringify(v === undefined ? null : v));
const isObj = (v)=>!!v && typeof v === 'object' && !Array.isArray(v);
export const isAgentTree = (t)=>isObj(t) && !Array.isArray(t.children) && (Array.isArray(t.conditions) || (t.kind === undefined && typeof t.type === 'string'));

// 择日页的树 → 外部调用的写法
export function agentTreeOfPage(node){
	if(!isObj(node)){ return node; }
	if(!Array.isArray(node.children)){
		if(Array.isArray(node.conditions)){ return copy(node); }   // 本来就是外部写法
		return { type: node.type, params: copy(node.params || {}), ...(node.negate ? { negate: true } : {}) };
	}
	const fallback = joinerOf(node.op, 'all');   // 旧方案的行没写 joiner 时随所在分组
	let acc = null;
	let op = '';
	node.children.forEach((child, i)=>{
		const rhs = agentTreeOfPage(child);
		if(i === 0){ acc = rhs; return; }
		const j = joinerOf(child && child.joiner, fallback);
		if(op === j){ acc.conditions.push(rhs); }else{ acc = { op: j, conditions: [acc, rhs] }; op = j; }
	});
	if(!op){ acc = { op: 'all', conditions: acc ? [acc] : [] }; }
	return node.negate ? { ...acc, negate: true } : acc;
}

// 外部调用的写法 → 择日页的树。registry 给了 = 每条的参数盖在该类缺省上(外部只写与缺省不同的)
export function pageTreeOfAgent(node, registry, joiner){
	const j = joinerOf(joiner, 'all');
	if(Array.isArray(node.conditions)){
		const op = joinerOf(node.op, 'all');
		return { kind: 'group', negate: !!node.negate, joiner: j, children: node.conditions.filter(isObj).map((c)=>pageTreeOfAgent(c, registry, op)) };
	}
	const spec = registry && Object.prototype.hasOwnProperty.call(registry, node.type) ? registry[node.type] : null;
	return { kind: 'leaf', type: node.type, negate: !!node.negate, joiner: j, params: { ...(spec ? copy(spec.defaults || {}) : {}), ...(isObj(node.params) ? copy(node.params) : {}) } };
}

// 页面的根是一个不带「非」的分组(界面没有根上的「非」):根是单条 / 带「非」的套一层
export function pageRootOfAgent(tree, registry){
	const root = Array.isArray(tree.conditions) && !tree.negate ? tree : { op: 'all', conditions: [tree] };
	return pageTreeOfAgent(root, registry);
}

// 外部调用存进方案库、页面读不了的那种旧形状(树写成外部写法、时段写成 cfg.start / end / place)→ 页面的形状。
// 不是这种形状的原样返回(同一个对象)。flat = 天星(方案配置平铺)
export function repairAgentScheme(rec, flat){
	if(!isObj(rec)){ return rec; }
	const treeBad = isAgentTree(rec.tree);
	const c = isObj(rec.config) ? rec.config : null;
	const inner = c && isObj(c.cfg) ? c.cfg : c;
	const cfgBad = !!inner && (typeof inner.start === 'string' || typeof inner.end === 'string') && inner.startDate === undefined;
	const flatBad = !!flat && !!c && isObj(c.cfg);
	if(!treeBad && !cfgBad && !flatBad){ return rec; }
	const out = { ...rec };
	if(treeBad){ out.tree = pageRootOfAgent(rec.tree); out.fromAgent = true; }
	if(cfgBad || flatBad){ out.config = pageConfigOfAgent(inner, flat, c); }
	return out;
}

// 外部调用的口径 { start, end, zone, gpsLat, gpsLon, pos, hsys, zodiacal, siderealAyanamsa } → 页面方案的配置形状
export function pageConfigOfAgent(inner, flat, whole){
	const cfg = {};
	const a = wallParts(inner.start, '00:00');
	const b = wallParts(inner.end, '23:59');
	if(a){ cfg.startDate = a.date; cfg.startTime = a.time; }
	if(b){ cfg.endDate = b.date; cfg.endTime = b.time; }
	['startDate', 'startTime', 'endDate', 'endTime'].forEach((k)=>{ if(inner[k] !== undefined){ cfg[k] = inner[k]; } });
	const has = (k)=>inner[k] !== undefined && inner[k] !== null && inner[k] !== '';
	const geo = {};
	if(has('gpsLat') && has('gpsLon')){ ['gpsLat', 'gpsLon', 'lat', 'lon', 'zone'].forEach((k)=>{ if(has(k)){ geo[k] = inner[k]; } }); geo.pos = `${inner.pos || inner.place || ''}`; geo.zoneAuto = false; }
	else if(has('zone')){ geo.zone = inner.zone; geo.zoneAuto = false; }   // 只给了时区没给地点:时区照存,地点留页面当前的
	if(flat){
		const o = { ...cfg, ...geo };
		['hsys', 'zodiacal', 'siderealAyanamsa'].forEach((k)=>{ if(has(k)){ o[k] = inner[k]; } });
		return o;
	}
	const { cfg: _drop, ...rest } = isObj(whole && whole.cfg) ? whole : {};
	return { ...rest, ...(Object.keys(cfg).length ? { cfg } : {}), ...(Object.keys(geo).length ? { geo } : {}) };
}

// 'YYYY-MM-DD[ HH:mm[:ss]]' → 页面时段的两格(日期 / 到分的时刻);只写日期 = 用 fallback
function wallParts(text, fallback){
	const p = typeof text === 'string' ? parseDateTimeParts(text) : null;
	const m = /^\s*(-?\d{1,6})[-/](\d{1,2})[-/](\d{1,2})/.exec(`${text || ''}`);
	if(!p || !m){ return null; }
	const two = (n)=>`${n}`.padStart(2, '0');
	const t = /[ T](\d{1,2}):(\d{2})/.exec(`${text}`);
	return { date: `${m[1]}-${two(m[2])}-${two(m[3])}`, time: t ? `${two(t[1])}:${t[2]}` : fallback };
}

// 存进来时没有类目表、参数只写了与缺省不同的那几项:页面载入时按类目表补全
export function withLeafDefaults(node, registry){
	if(!isObj(node)){ return node; }
	if(Array.isArray(node.children)){ return { ...node, children: node.children.map((c)=>withLeafDefaults(c, registry)) }; }
	const spec = registry && registry[node.type];
	return spec ? { ...node, params: { ...copy(spec.defaults || {}), ...(node.params || {}) } } : node;
}
