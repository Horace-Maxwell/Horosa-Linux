// 名人库:在内存里筛选、计数、排序、检索。库读进来的列见 celebrityWorker;四柱与命宫的索引见 celebrityPillars。
import { scriptQueryVariants, ensureScriptConverter } from '../scriptMode';
import { OCCUPATIONS, OCCUPATION_GROUPS, leadLabel } from './celebrityOccupations';
import { NO_PILLAR, GZ60, mainStarsAt } from './celebrityPillars';

const US = 'Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia (US),Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming'.split(',');
const WITH_REGIONS = [
	{ en: 'United States', zh: '美国', self: 'USA', regions: US },
	{ en: 'United Kingdom', zh: '英国', self: 'UK', regions: ['England', 'Scotland', 'Wales', 'Northern Ireland'] },
	{ en: 'Canada', zh: '加拿大', self: 'Canada', regions: ['Ontario', 'Quebec', 'British Columbia', 'Alberta', 'Manitoba', 'Saskatchewan', 'New Brunswick', 'Nova Scotia', 'Prince Edward Island', 'Newfoundland', 'Northwest Territories'] },
];
// 库里同一个地方有两种写法的
const SAME_PLACE = { 'Russian Federation': 'Russia', 'La Reunion': 'Reunion', 'Bosnia and Herzegowina': 'Bosnia Herzegowina', 'Czech Republic': 'Czechia' };
const PLACE_ZH = { Russia: '俄罗斯', Czechia: '捷克' };

const splitPlace = (s)=>{
	const parts = `${s || ''}`.split(/[,，]/).map((x)=>x.trim()).filter(Boolean);
	return { town: parts.length > 1 ? parts.slice(0, -1).join(', ') : '', last: parts[parts.length - 1] || '' };
};
// 'Ontario (CAN)' / 'Scotland (UK)' / 'Mexico (MEX)' → 去掉括号里的国名;'Georgia (US)' 要留着(与格鲁吉亚同名)
const plainRegion = (s)=>{ const t = s === 'Georgia (US)' ? s : s.replace(/\s*\([^)]*\)$/, ''); return SAME_PLACE[t] || t; };

// 写到市内的区的,归到那座城
const DISTRICTS = [{ region: 'France', of: /^Paris Arrondissement \d+$/, en: 'Paris', zh: '巴黎' }, { region: 'Germany', of: /^Berlin-/, en: 'Berlin', zh: '柏林' }];
const NEAR_DEGREES = 0.35;   // 同一座城的两种外文写法(Rome / Roma、Vienna / Wien),库里的坐标相差不到这么多

/** 出生地三级:国(或地区)→ 州 / 省 → 城。只有美、英、加分州省,其余两级。
 *  同一处的不同外文写法(译名相同且坐标挨着)并成一座,外文名用写得最多的那个,其余写法记在 aka 里供查找。 */
export function buildPlaces(text){
	const n = text.pos.length;
	const parentOf = new Map();
	WITH_REGIONS.forEach((c)=>c.regions.forEach((r)=>parentOf.set(r, c)));
	const nodes = [];
	const byKey = new Map();
	const leaf = new Int32Array(n).fill(-1);
	const node = (key, make)=>{
		if(!byKey.has(key)){ byKey.set(key, nodes.length); nodes.push({ key, count: 0, ...make() }); }
		return byKey.get(key);
	};
	const memo = new Map();
	const byName = new Map();   // 上级 + 译名 → 已有的几座城
	const spelling = new Map();   // 城 → 各外文写法的人数
	const named = new Map();   // 每一处 → 各中文写法的人数(同一州写作「纽约」「纽约州」的都有,用写得最多的)
	const callIt = (at, zh)=>{ if(at < 0 || !zh){ return; } if(!named.has(at)){ named.set(at, new Map()); } const m = named.get(at); m.set(zh, (m.get(zh) || 0) + 1); };
	const townNode = (up, en, zh, lat, lon)=>{
		const name = `${up}|${zh}`;
		const known = byName.get(name) || [];
		const same = known.find((x)=>nodes[x.at].en === en || (Math.abs(x.lat - lat) < NEAR_DEGREES && Math.abs(x.lon - lon) < NEAR_DEGREES));
		if(same){ return same.at; }
		const at = node(`${nodes[up].key}/${en}`, ()=>({ level: 2, up, en, zh, aka: '' }));
		byName.set(name, known.concat({ at, lat, lon }));
		return at;
	};
	for(let i = 0; i < n; i += 1){
		const raw = text.pos[i];
		const zh = splitPlace(text.posZh[i]);
		let got = memo.get(raw);
		if(got === undefined){
			const en = splitPlace(raw);
			const region = plainRegion(en.last);
			const parent = parentOf.get(region) || WITH_REGIONS.find((c)=>c.self === region);
			let up = -1;
			if(parent){ up = node(parent.en, ()=>({ level: 0, up: -1, en: parent.en, zh: parent.zh })); }
			if(region && !(parent && parent.self === region)){
				up = node(`${parent ? `${parent.en}/` : ''}${region}`, ()=>({ level: parent ? 1 : 0, up, en: region.replace(' (US)', ''), zh: PLACE_ZH[region] || zh.last || region }));
			}
			const city = DISTRICTS.find((d)=>d.region === region && d.of.test(en.town)) || { en: en.town, zh: zh.town || en.town };
			const own = up >= 0 && !(parent && parent.self === region) && !PLACE_ZH[region];   // 归在国名下的不拿州名去数
			got = { at: city.en && up >= 0 ? townNode(up, city.en, city.zh, +text.gpsLat[i], +text.gpsLon[i]) : up, en: city.en, region: own ? up : -1, parentZh: parent ? parent.zh : '' };
			memo.set(raw, got);
		}
		leaf[i] = got.at;
		if(zh.last !== got.parentZh){ callIt(got.region, zh.last); }
		for(let k = got.at; k >= 0; k = nodes[k].up){ nodes[k].count += 1; }
		if(got.at >= 0 && nodes[got.at].level === 2){
			if(!spelling.has(got.at)){ spelling.set(got.at, new Map()); }
			const m = spelling.get(got.at);
			m.set(got.en, (m.get(got.en) || 0) + 1);
		}
	}
	spelling.forEach((m, k)=>{
		if(m.size < 2){ return; }
		const names = Array.from(m.entries()).sort((a, b)=>b[1] - a[1]).map((x)=>x[0]);
		nodes[k].en = names[0];
		nodes[k].aka = names.slice(1).join(' / ');
	});
	named.forEach((m, k)=>{ nodes[k].zh = Array.from(m.entries()).sort((a, b)=>b[1] - a[1])[0][0]; });
	return { nodes, leaf, byKey };
}
const inPlace = (places, i, want)=>{ for(let k = places.leaf[i]; k >= 0; k = places.nodes[k].up){ if(k === want){ return true; } } return false; };

// 生平事件的大类:原文「大类 : 细目」,离世与家人离世各写法归到一处
export const EVENT_GROUPS = [
	{ key: 'work', zh: '事业', test: (t)=>/^(Work|Other Work)/.test(t) },
	{ key: 'love', zh: '感情与婚姻', test: (t)=>/Relationship/.test(t) },
	{ key: 'family', zh: '家庭', test: (t)=>/Family/.test(t) },
	{ key: 'mourning', zh: '亲人离世', test: (t)=>/^Death of /.test(t) },
	{ key: 'social', zh: '学业与社会', test: (t)=>/^(Social :|Other Social)/.test(t) },
	{ key: 'health', zh: '健康', test: (t)=>/Health/.test(t) || t === 'Death and Came back' },
	{ key: 'money', zh: '财务', test: (t)=>/^(Financial :|Other Financial)/.test(t) },
	{ key: 'crime', zh: '官非与罪案', test: (t)=>/Crime/.test(t) },
	{ key: 'death', zh: '怎样离世', test: (t)=>/^(Death by|Death,|Other Death|Death :)/.test(t) },
	{ key: 'misc', zh: '其他', test: ()=>true },
];
export const eventGroupOf = (type)=>EVENT_GROUPS.findIndex((g)=>g.test(type));

const yearOf = (birth)=>parseInt(birth, 10) || 0;
const MONTH_DAY = /^\d+-(\d\d-\d\d)/;
const monthDayOf = (birth)=>{ const m = MONTH_DAY.exec(birth); return m ? m[1] : ''; };   // 照记录里写的日期
export const SORTS = ['match', 'rich', 'name', 'older', 'younger'];

// 每一项筛选:值 → (第几个人) => 是否合。need = 要等哪一份数据
export function createCelebrityIndex(store){
	const { columns: c, text, count: n } = store;
	let directory = null;
	let pillars = null;
	let palaces = null;
	let places = null;
	const orders = {};
	const getPlaces = ()=>{ if(!places){ places = buildPlaces(text); } return places; };
	const signFacet = (signs, lons)=>({ s, d })=>(i)=>signs[i] === s && (d === undefined || d === null || Math.floor(lons[i] + 1e-4) % 30 === d);
	const gz = (col, pick)=>(want)=>(i)=>{ const v = pillars.cols[col][i]; return v !== NO_PILLAR && pick(v) === want; };
	const stem = (v)=>v % 10;
	const branch = (v)=>v % 12;
	const FACETS = {
		sun: { make: signFacet(c.sunSign, c.sun) },
		moon: { make: signFacet(c.moonSign, c.moon) },
		asc: { make: signFacet(c.ascSign, c.asc) },
		dayGan: { need: 'pillars', make: gz('day', stem) },
		dayZhi: { need: 'pillars', make: gz('day', branch) },
		dayGz: { need: 'pillars', make: gz('day', (v)=>v) },
		monthZhi: { need: 'pillars', make: gz('month', branch) },
		yearGan: { need: 'pillars', make: gz('year', stem) },
		yearZhi: { need: 'pillars', make: gz('year', branch) },
		hourZhi: { need: 'pillars', make: (want)=>{ const f = gz('hour', branch)(want); return (i)=>c.time[i] === 1 && f(i); } },
		zwStar: { need: 'pillars', make: (want)=>(i)=>{
			if(!c.time[i] || pillars.cols.life[i] === NO_PILLAR){ return false; }
			const at = mainStarsAt(pillars.cols.ziwei[i], pillars.cols.life[i]);
			return want === 'none' ? at.length === 0 : at.indexOf(want) >= 0;
		} },
		zwLife: { need: 'pillars', make: (want)=>(i)=>c.time[i] === 1 && pillars.cols.life[i] === want },
		zwJu: { need: 'pillars', make: (want)=>(i)=>c.time[i] === 1 && pillars.cols.ju[i] === want },
		qzLife: { need: 'palaces', make: (want)=>(i)=>palaces.life[i] === want },
		qzLord: { need: 'palaces', make: (branches)=>(i)=>branches.indexOf(palaces.life[i]) >= 0 },
		qzBody: { need: 'palaces', make: (want)=>(i)=>palaces.body[i] === want },
		job: { need: 'directory', make: (want)=>{   // 职业键,或 { group } = 这一类里的任何一种
			const { occA, occB } = directory.columns;
			let a = 0;
			let b = 0;
			OCCUPATIONS.forEach((o, k)=>{
				if(want.group === undefined ? o.key !== want : !OCCUPATION_GROUPS[want.group] || OCCUPATION_GROUPS[want.group].items.indexOf(o) < 0){ return; }
				if(k < 32){ a |= 1 << k; }else{ b |= 1 << (k - 32); }
			});
			return (i)=>((occA[i] & a) | (occB[i] & b)) !== 0;
		} },
		event: { need: 'directory', make: ({ group, type })=>{
			const { evtStart, evtIds } = directory.columns;
			const ok = directory.eventTypes.map((t)=>(type ? t === type : eventGroupOf(t) === group));
			return (i)=>{ for(let k = evtStart[i]; k < evtStart[i + 1]; k += 1){ if(ok[evtIds[k]]){ return true; } } return false; };
		} },
		place: { make: (key)=>{ const p = getPlaces(); const at = p.byKey.has(key) ? p.byKey.get(key) : -2; return (i)=>inPlace(p, i, at); } },
		born: { make: ({ from, to })=>(i)=>{ const y = yearOf(text.birth[i]); return y >= from && y <= to; } },
		died: { need: 'directory', make: ({ from, to })=>(i)=>{ const y = directory.columns.death[i]; return y > 0 && y >= from && y <= to; } },
		birthday: { make: (md)=>(i)=>monthDayOf(text.birth[i]).indexOf(md) === 0 },
		gender: { make: (g)=>(i)=>c.gender[i] === g },
		rodden: { make: (r)=>(i)=>(c.aa[i] === 1 ? 'AA' : 'A') === r },
		bio: { make: ()=>(i)=>c.bio[i] === 1 },
	};
	const ready = (key)=>{ const f = FACETS[key]; return !!f && (f.need !== 'pillars' || !!pillars) && (f.need !== 'palaces' || !!palaces) && (f.need !== 'directory' || !!directory); };
	const testsOf = (filters, except)=>Object.keys(filters).filter((k)=>k !== except && FACETS[k] && filters[k] !== undefined && filters[k] !== null && ready(k)).map((k)=>FACETS[k].make(filters[k]));

	const byRich = (a, b)=>c.score[b] - c.score[a] || (text.name[a] < text.name[b] ? -1 : 1);
	const compare = {
		rich: byRich,
		name: (()=>{ const fold = (i)=>text.title[i].replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase(); let keys = null; return (a, b)=>{ if(!keys){ keys = text.title.map((_, i)=>fold(i)); } return keys[a] < keys[b] ? -1 : (keys[a] > keys[b] ? 1 : a - b); }; })(),
		older: (a, b)=>(text.birth[a] < text.birth[b] ? -1 : (text.birth[a] > text.birth[b] ? 1 : a - b)),
		younger: (a, b)=>(text.birth[a] > text.birth[b] ? -1 : (text.birth[a] < text.birth[b] ? 1 : a - b)),
	};
	const orderOf = (sort)=>{
		const key = compare[sort] ? sort : 'rich';
		if(!orders[key]){ orders[key] = Int32Array.from({ length: n }, (_, i)=>i).sort(compare[key]); }
		return orders[key];
	};

	return {
		count: n,
		setDirectory(d){ directory = d; },
		get directory(){ return directory; },
		setPillars(p){ pillars = p; },
		get pillars(){ return pillars; },
		setPalaces(p){ palaces = p; },
		get palaces(){ return palaces; },
		ready,
		places: getPlaces,
		orderOf,
		occupationsOf(i){
			if(!directory){ return []; }
			const { occA, occB } = directory.columns;
			return OCCUPATIONS.filter((o, k)=>(((k < 32 ? occA : occB)[i] >>> (k % 32)) & 1) === 1);
		},
		/** 本行:简介第一句里最先说到的职业;没有简介或认不出 = null。 */
		leadOf(i){
			const o = directory ? OCCUPATIONS[directory.columns.lead[i]] : null;
			return o ? { key: o.key, group: o.zh, zh: leadLabel(o, directory.words[directory.columns.leadWord[i]]) } : null;
		},
		/** 检索词说的是哪种职业:目录里的职业名,或本行的具体叫法(中文叫法、简介里的英文词都认);不是职业 = null。 */
		jobTest(words){
			if(!directory){ return null; }
			const { occA, occB, lead, leadWord } = directory.columns;
			let a = 0;
			let b = 0;
			OCCUPATIONS.forEach((o, k)=>{ if(words.some((w)=>o.zh.indexOf(w) >= 0 || o.key === w)){ if(k < 32){ a |= 1 << k; }else{ b |= 1 << (k - 32); } } });
			const seen = new Map();
			const named = (o, w)=>{ const key = o * 65536 + w; if(!seen.has(key)){ const en = directory.words[w]; const zh = leadLabel(OCCUPATIONS[o], en); seen.set(key, words.some((x)=>zh.indexOf(x) >= 0 || en === x)); } return seen.get(key); };
			return (i)=>((occA[i] & a) | (occB[i] & b)) !== 0 || (lead[i] !== 255 && named(lead[i], leadWord[i]));
		},
		/** 合条件的人(按 sort 排好);hits:检索结果 Map<行号, 名次>,名次小的更切题。 */
		select({ filters = {}, hits = null, sort = 'rich' }){
			const tests = testsOf(filters);
			const pass = (i)=>{ for(let k = 0; k < tests.length; k += 1){ if(!tests[k](i)){ return false; } } return true; };
			const out = [];
			if(hits){
				hits.forEach((_, i)=>{ if(pass(i)){ out.push(i); } });
				const by = compare[sort] || ((a, b)=>hits.get(a) - hits.get(b) || byRich(a, b));
				return out.sort(by);
			}
			const order = orderOf(sort);
			for(let k = 0; k < n; k += 1){ if(pass(order[k])){ out.push(order[k]); } }
			return out;
		},
		/** 目录里每一档有多少人:在其他条件不变的前提下数(base = 去掉这一项后剩下的人)。 */
		baseFor(facet, { filters = {}, hits = null }){
			const tests = testsOf(filters, facet);
			const out = [];
			const push = (i)=>{ for(let k = 0; k < tests.length; k += 1){ if(!tests[k](i)){ return; } } out.push(i); };
			if(hits){ hits.forEach((_, i)=>push(i)); }else{ for(let i = 0; i < n; i += 1){ push(i); } }
			return out;
		},
		countBy(list, facet, values){
			const tests = values.map((v)=>FACETS[facet].make(v));
			const out = new Array(values.length).fill(0);
			for(let k = 0; k < list.length; k += 1){ for(let j = 0; j < tests.length; j += 1){ if(tests[j](list[k])){ out[j] += 1; } } }
			return out;
		},
		tally(list, of){
			const m = new Map();
			for(let k = 0; k < list.length; k += 1){ const v = of(list[k]); if(v !== null && v !== undefined && v !== -1){ m.set(v, (m.get(v) || 0) + 1); } }
			return m;
		},
		yearOf: (i)=>yearOf(text.birth[i]),
		birthdayOf: (i)=>monthDayOf(text.birth[i]),
		gzText: (v)=>GZ60[v],
		placeKeyOf: (i)=>{ const p = getPlaces(); return p.leaf[i] >= 0 ? p.nodes[p.leaf[i]].key : ''; },
		deathOf: (i)=>(directory ? directory.columns.death[i] : 0),
		eventsAt(i, visit){
			if(!directory){ return; }
			const { evtStart, evtIds } = directory.columns;
			for(let k = evtStart[i]; k < evtStart[i + 1]; k += 1){ visit(evtIds[k]); }
		},
	};
}

// ── 检索 ──
/** 检索词连同它的简体 / 繁体写法(库里两种写法都有)。 */
export async function queryVariants(query){
	const raw = `${query || ''}`.trim();
	if(!raw){ return []; }
	await ensureScriptConverter();
	return [raw].concat(scriptQueryVariants(raw, { anyScript: true }).filter((v)=>v && v !== raw));
}
export const SCOPES = ['any', 'name', 'title', 'place', 'bio'];
export const MODES = ['contains', 'prefix', 'exact'];
/** 名字 / 索引名 / 地点 / 职业这几样在内存里查;简介要去库里查(见 mentionQuery)。返回 Map<行号, 名次>。 */
export function searchPeople(store, index, { variants, mode = 'contains', scope = 'any' }){
	const { text, count } = store;
	const out = new Map();
	const words = variants.map((v)=>v.toLowerCase()).filter(Boolean);
	if(!words.length){ return out; }
	const hit = (s, w)=>{
		const t = s.toLowerCase();
		if(mode === 'exact'){ return t === w ? 0 : -1; }
		if(t.startsWith(w)){ return t === w ? 0 : 1; }
		if(mode === 'prefix'){ return -1; }
		return t.indexOf(w) >= 0 ? 2 : -1;
	};
	const best = (list)=>{ let r = -1; list.forEach((s)=>{ if(!s){ return; } words.forEach((w)=>{ const v = hit(s, w); if(v >= 0 && (r < 0 || v < r)){ r = v; } }); }); return r; };
	const isJob = scope === 'any' && index && words.some((w)=>w.length > 1) ? index.jobTest(words.filter((w)=>w.length > 1)) : null;
	for(let i = 0; i < count; i += 1){
		let r = -1;
		if(scope === 'any' || scope === 'name'){ r = best([text.zh[i], text.name[i]]); }
		if(r < 0 && (scope === 'any' || scope === 'title' || scope === 'name')){ r = best([text.title[i]]); }
		if(r < 0 && (scope === 'any' || scope === 'place')){ const p = best([text.posZh[i], text.pos[i]]); r = p < 0 ? -1 : (scope === 'place' ? p : 4); }
		if(r < 0 && isJob && isJob(i)){ r = 3; }
		if(r >= 0){ out.set(i, r); }
	}
	return out;
}
/** 简介里的检索条件(库里 LIKE 用);% _ 按原样当通配符,与以前一致。 */
export function mentionQuery(variants, mode){
	return variants.filter(Boolean).map((v)=>(mode === 'exact' ? v : (mode === 'prefix' ? `${v}%` : `%${v}%`)));
}
