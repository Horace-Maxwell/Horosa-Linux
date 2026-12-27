// 按名找一颗星(AI 工具 sky_at 用):星表 → 名字索引 → 精确 / 前缀 / 包含三级命中,都取最亮的。
// 天文馆页内的查找走 sky/search.js(星、星座、星官、深空天体一起找)。
import { STAR_PROPER_NAMES } from './planetariumStarNames';
import { matchesUserQuery, scriptMatchKey } from '../../utils/scriptMode';

// 名字比对(单源):界面繁体时照屏幕输入繁体(「織女一」)也能命中简体星名;简体模式与原先逐字节等价。
const hitLabel = (e, q, opts) => !!(e.label && matchesUserQuery(`${e.label}`, q, opts));

function pushKey(map, key, star) {
	if (!key) {
		return;
	}
	const k = `${key}`.trim().toLowerCase();
	if (k && !map.has(k)) {
		map.set(k, star);
	}
}

// Build a search index over the star catalog: exact-key map + an ordered entry list
// (brighter stars first) for prefix/substring autocomplete. Enriches with proper/Chinese
// names (e.g. 天狼/Sirius) from STAR_PROPER_NAMES, keyed by HR id or Bayer.
export function buildStarIndex(catalog, properNames) {
	const names = properNames || STAR_PROPER_NAMES || {};
	const byKey = new Map();
	const entries = [];
	(catalog || []).forEach((star) => {
		if (!star) {
			return;
		}
		const hr = star.id ? `${star.id}`.replace(/^bsc5-/i, '') : '';
		const proper = (star.id && names[star.id]) || (hr && names[`HR${hr}`]) || (hr && names[hr]) || null;
		const zh = proper && proper.zh ? proper.zh : null;
		const en = proper && proper.proper ? proper.proper : null;
		// 星座缩写不单独入索引:精确命中会落到目录里该座随便哪一颗星(按目录序,不是最亮)。
		// 拜耳 / 弗兰斯蒂德名里本就带缩写(如「α CMa」),按星名搜仍能找到该座的星。
		[star.name, star.bayer, star.flamsteed, star.id, hr && `HR ${hr}`, hr && `HR${hr}`, en, zh]
			.forEach((k) => pushKey(byKey, k, star));
		const label = zh ? `${zh}${en ? ` ${en}` : ''}` : (en || star.name || star.id);
		entries.push({
			star,
			label,
			zh,
			proper: en,
			mag: Number.isFinite(Number(star.mag)) ? Number(star.mag) : 99,
			haystack: [star.name, star.bayer, star.flamsteed, star.id, hr, en, zh]
				.filter(Boolean).join(' ').toLowerCase(),
		});
	});
	entries.sort((a, b) => a.mag - b.mag);
	return { byKey, entries };
}

// Resolve a query to a single star: exact key, then brightest prefix, then brightest substring.
export function findStarByName(index, query) {
	if (!index || !query) {
		return null;
	}
	const q = `${query}`.trim().toLowerCase();
	if (!q) {
		return null;
	}
	if (index.byKey.has(q)) {
		return index.byKey.get(q);
	}
	const qk = scriptMatchKey(q).toLowerCase();
	if (qk !== q && index.byKey.has(qk)) {
		return index.byKey.get(qk);
	}
	const pre = index.entries.find((e) => matchesUserQuery(e.haystack, q, { prefix: true }) || hitLabel(e, q, { prefix: true }));
	if (pre) {
		return pre.star;
	}
	const sub = index.entries.find((e) => matchesUserQuery(e.haystack, q));
	return sub ? sub.star : null;
}

// Look up a star's proper/Chinese name ({zh, proper}) by HR id, or null.
export function starProperName(star, properNames) {
	const names = properNames || STAR_PROPER_NAMES || {};
	if (!star) {
		return null;
	}
	const hr = star.id ? `${star.id}`.replace(/^bsc5-/i, '') : '';
	return (star.id && names[star.id]) || (hr && names[`HR${hr}`]) || (hr && names[hr]) || null;
}

// Display label like "织女一 Vega" for named stars, else null (caller falls back to catalog name).
export function starDisplayLabel(star, properNames) {
	const p = starProperName(star, properNames);
	if (!p) {
		return null;
	}
	if (p.zh) {
		return p.proper ? `${p.zh} ${p.proper}` : p.zh;
	}
	return p.proper || null;
}
