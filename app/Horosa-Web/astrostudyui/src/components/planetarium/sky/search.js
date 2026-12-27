// 天文馆 · 找天体:行星、恒星(中西名、拜耳名、各星表编号)、星云星系、星座、星官、月面与行星地名,四种界面语言都认。
import { scriptMatchKey } from '../../../utils/scriptMode';
import { BODY_NAMES, dsoTypeName } from './text';
import { figureName, translated } from './catalog';
import { angleBetween, fromSpherical } from './vec';

const LATIN = { Sun: 'Sun 太陽', Moon: 'Moon 月', Mercury: 'Mercury 辰星', Venus: 'Venus 太白 长庚 启明', Mars: 'Mars 荧惑', Jupiter: 'Jupiter 岁星', Saturn: 'Saturn 镇星 填星', Uranus: 'Uranus 天王星', Neptune: 'Neptune', Pluto: 'Pluto', Ceres: 'Ceres ケレス', Pallas: 'Pallas パラス', Juno: 'Juno ジュノー', Vesta: 'Vesta ベスタ', Io: 'Io イオ', Europa: 'Europa エウロパ', Ganymede: 'Ganymede ガニメデ', Callisto: 'Callisto カリスト', Mimas: 'Mimas ミマス', Enceladus: 'Enceladus エンケラドゥス エンケラドス', Tethys: 'Tethys テティス', Dione: 'Dione ディオネ', Rhea: 'Rhea レア', Titan: 'Titan タイタン ティタン 泰坦', Iapetus: 'Iapetus イアペトゥス', '1P': '1P/Halley Halley ハレー彗星', '10P': '10P/Tempel Tempel2 テンペル第2彗星 坦普尔2号', '24P': '24P/Schaumasse Schaumasse ショーマス彗星', '88P': '88P/Howell Howell ハウエル彗星 豪威尔彗星', '109P': '109P/Swift-Tuttle Swift-Tuttle スウィフト・タットル彗星 スイフト・タットル彗星 斯威夫特塔特尔彗星', Node: 'North Node 罗睺', SouthNode: 'South Node 计都' };
const GREEK = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', ο: 'omicron', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', υ: 'upsilon', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega' };
const fold = (s)=>`${s || ''}`.toLowerCase().replace(/[\s·・'’.\-_]/g, '');
// 照屏幕打的、照别的写法打的(简体界面里打「參宿四」)、原样打的,三种都认
export const queryKeys = (q)=>Array.from(new Set([scriptMatchKey(`${q || ''}`), scriptMatchKey(`${q || ''}`, { anyScript: true }), `${q || ''}`].map(fold))).filter(Boolean);
const spell = (b)=>b.replace(/^[α-ω]/, (c)=>GREEK[c] || c);

export class SkySearch{
	// present(天体名) → 此刻有没有它的位置(彗星只在轨道数据够得着的年代里有);不给就都算有
	constructor(catalog, present){ this.catalog = catalog; this.present = present; this.rows = null; this.sig = ''; }

	// 目录又多到了一批(深空、地名)就重建
	build(){
		const c = this.catalog, sig = `${c.names.size}|${c.hip.size > 0}|${c.dso.length}|${Object.keys(c.features).length}`;
		if(this.rows && this.sig === sig){ return this.rows; }
		const rows = [], add = (kind, id, keys, weight, extra)=>{ const k = keys.filter(Boolean).map(fold).filter(Boolean); if(k.length){ rows.push({ kind, id, keys: k, weight, ...(extra || {}) }); } };
		Object.keys(BODY_NAMES).forEach((id)=>add('body', id, [BODY_NAMES[id]].concat(LATIN[id].split(' '), id), id === 'Sun' || id === 'Moon' ? -30 : -20));
		c.names.forEach((n, hip)=>{
			const s = c.starByHip(hip);
			add('star', hip, n.zh.concat(n.names, n.ja, n.bayer, n.bayer.map(spell), `hip${hip}`, s && s.hd ? `hd${s.hd}` : '', s && s.hr ? `hr${s.hr}` : ''), s ? s.mag : 8);
		});
		c.dso.forEach((o)=>add('dso', o.i, o.ids.concat(o.names, o.tr || [], o.zhOld || ''), (o.mag === null ? 9 : o.mag) - (o.ids[0].indexOf('M ') === 0 ? 4 : 0)));
		c.figures.forEach((f)=>add('constellation', f.k, [f.la, f.en, f.k, figureName(f, 'ja')].concat(f.tr || []), 0));
		c.asterisms.forEach((a, i)=>add('asterism', i, [a.name, a.english, a.pinyin.normalize('NFD').replace(/[\u0300-\u036f]/g, '')], a.mansion === a.name ? 1 : 3));
		Object.keys(c.features).forEach((body)=>c.features[body].forEach((f, i)=>{ if(f[5] >= 20){ add('feature', `${body}.${i}`, [f[0]].concat(f[1] || []), 8 - Math.log10(f[5])); } }));
		this.rows = rows; this.sig = sig;
		return rows;
	}

	find(text, limit = 9){
		const asked = queryKeys(text), plain = fold(text);
		if(!asked.length){ return []; }
		const hit = [];
		this.build().forEach((r)=>{
			if(this.present && r.kind === 'body' && !this.present(r.id)){ return; }
			let best = 9;
			r.keys.forEach((k)=>{ asked.forEach((x)=>{ const at = k.indexOf(x); if(at < 0){ return; } best = Math.min(best, k === x ? 0 : (at === 0 ? 1 : 2)); }); });
			if(best < 9){ hit.push([best * 100 + r.weight, r]); }
		});
		// 纯编号:目录名字里没有的星也找得到
		const hip = /^hip(\d+)$/.exec(plain);
		if(hip && !hit.some((x)=>x[0] < 100) && this.catalog.starByHip(Number(hip[1]))){ hit.push([-1, { kind: 'star', id: Number(hip[1]), keys: [], weight: 0 }]); }
		return hit.sort((a, b)=>a[0] - b[0]).slice(0, limit).map((x)=>this.entry(x[1]));
	}

	entry(r){ return { kind: r.kind, id: r.id, key: `${r.kind}:${r.id}` }; }
}

const mean = (list)=>{ const m = list.reduce((a, p)=>[a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]), l = Math.hypot(...m) || 1; return m.map((x)=>x / l); };

// 搜索结果 → 引擎认的目标
export function resolveTarget(entry, engine){
	const c = engine.catalog;
	if(entry.kind === 'body'){ return engine.bodyTarget(entry.id); }
	if(entry.kind === 'star'){ const s = c.starByHip(entry.id); return s ? engine.starTarget(s) : null; }
	if(entry.kind === 'dso'){ return c.dso[entry.id] ? engine.dsoTarget(c.dso[entry.id]) : null; }
	if(entry.kind === 'feature'){ const body = entry.id.split('.')[0]; return engine.bodyTarget(body.charAt(0).toUpperCase() + body.slice(1)); }
	if(entry.kind === 'radiant'){ return { ...entry, dir: fromSpherical(entry.ra, entry.dec), key: `radiant:${entry.id}` }; }
	const pts = entry.kind === 'constellation'
		? c.lines.filter((x)=>x.abbr === entry.id).reduce((a, x)=>a.concat(...x.lines.map((l)=>l.map((p)=>fromSpherical(p.ra, p.decl)))), [])
		: c.asterisms[entry.id].stars.map((s)=>fromSpherical(s.ra, s.decl));
	if(!pts.length){ return null; }
	const dir = mean(pts);
	return { kind: entry.kind, id: entry.id, dir, span: Math.max(0.06, 2 * Math.max(...pts.map((p)=>angleBetween(p, dir)))), key: `${entry.kind}:${entry.id}` };
}

// 一条结果显示的名字与旁注
export function describeEntry(entry, catalog, mode, nameOf){
	const c = catalog;
	if(entry.kind === 'constellation'){ const f = c.figureByKey[entry.id]; return { name: figureName(f, mode), note: '星座', also: f.la }; }
	if(entry.kind === 'asterism'){ const a = c.asterisms[entry.id]; return { name: mode === 'en' ? a.english : a.name, note: '星官', also: a.group, words: true }; }
	if(entry.kind === 'feature'){ const [body, i] = entry.id.split('.'), f = c.features[body][Number(i)]; return { name: translated(f[1], f[0], mode), note: { moon: '月面', mars: '火星表面', mercury: '水星表面', venus: '金星表面' }[body], also: f[0] }; }
	if(entry.kind === 'body'){ return { name: BODY_NAMES[entry.id], note: '太阳系', also: '', words: true }; }
	if(entry.kind === 'dso'){ const o = c.dso[entry.id]; return { name: nameOf(entry), note: dsoTypeName(o), also: o.ids[0] }; }
	const s = c.starByHip(entry.id);
	return { name: nameOf(entry), note: '恒星', also: s && s.info && s.info.bayer.length ? s.info.bayer[0] : `HIP ${entry.id}` };
}
