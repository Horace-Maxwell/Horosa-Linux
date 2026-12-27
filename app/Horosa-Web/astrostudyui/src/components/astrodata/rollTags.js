// 名人录的分类标签:生年、卒年、上升、生日、出生地、月亮、太阳七样。
// 库里的分类只有这七种,每一条都等于左栏的一项条件,所以点标签 = 加上那一项条件,不另存一份名单。
import { matchesUserQuery } from '../../utils/scriptMode';
import { SIGN_IDS, birthdayText, dateText, signName } from './rollText';

export const TAG_KINDS = ['place', 'born', 'died', 'birthday', 'sun', 'moon', 'asc'];
export const TAG_KIND_TEXT = { place: '出生地', born: '出生年', died: '逝世年', birthday: '生日', sun: '太阳', moon: '月亮', asc: '上升' };
const same = (a, b)=>JSON.stringify(a) === JSON.stringify(b);
export const tagOn = (filters, tag)=>filters[tag.key] !== undefined && same(filters[tag.key], tag.value);

const degreeIn = (lon)=>Math.floor(lon + 1e-4) % 30;
const yearSpan = (y)=>({ from: y, to: y });
const monthDay = (md, lang)=>dateText({ month: +md.slice(0, 2), day: +md.slice(3) }, lang);
const placeOf = (places, k, lang)=>{ const n = places.nodes[k]; return lang === 'zh' ? n.zh : n.en; };

const townOf = (s)=>{ const parts = `${s || ''}`.split(/[,，]/).map((x)=>x.trim()).filter(Boolean); return parts.length > 1 ? parts.slice(0, -1).join(', ') : (parts[0] || ''); };
/** 一个人的全部标签,次序照原来的卡片:生年、卒年、上升、生日、出生地、月亮、太阳。
 *  placed = false:出生地的三级表还没建(第一屏),先写地名,值给 { at },点的时候再换成那一处的键。 */
export function tagsOf({ store, index, i, lang, placed = true }){
	const c = store.columns;
	const out = [];
	const year = index.yearOf(i);
	const death = index.deathOf(i);
	const birthday = index.birthdayOf(i);
	const places = placed ? index.places() : null;
	const at = places ? places.leaf[i] : -1;
	const town = places ? '' : townOf(lang === 'zh' ? store.text.posZh[i] : store.text.pos[i]);
	const point = (key, signs, lons)=>({ key, value: { s: signs[i], d: degreeIn(lons[i]) }, text: `${TAG_KIND_TEXT[key]}${signName(signs[i])} ${degreeIn(lons[i])}°` });
	if(year){ out.push({ key: 'born', value: yearSpan(year), text: `${year}年出生` }); }
	if(death){ out.push({ key: 'died', value: yearSpan(death), text: `${death}年逝世` }); }
	if(c.time[i] === 1 && c.ascSign[i] < 12){ out.push(point('asc', c.ascSign, c.asc)); }
	if(birthday){ out.push({ key: 'birthday', value: birthday, text: birthdayText(birthday, lang) }); }
	if(at >= 0){ out.push({ key: 'place', value: places.nodes[at].key, text: placeOf(places, at, lang) }); }else if(town){ out.push({ key: 'place', value: { at: i }, text: town }); }
	out.push(point('moon', c.moonSign, c.moon), point('sun', c.sunSign, c.sun));
	return out;
}

/** 分类清单:每条 = 一项条件 + 人数,在其他条件不变的前提下数。 */
export function tagCatalog({ store, index, view, lang }){
	const c = store.columns;
	let whole = null;
	const baseOf = (key)=>{
		if(view.filters[key] !== undefined){ return index.baseFor(key, view); }
		if(!whole){ whole = index.baseFor('*', view); }
		return whole;
	};
	const out = [];
	const add = (key, m, make)=>m.forEach((count, v)=>out.push({ key, count, ...make(v) }));
	const places = index.places();
	add('place', index.tally(baseOf('place'), (i)=>places.leaf[i]), (k)=>{
		const n = places.nodes[k];
		const up = n.up >= 0 ? places.nodes[n.up] : null;
		return { value: n.key, text: up ? `${placeOf(places, k, lang)} · ${placeOf(places, n.up, lang)}` : placeOf(places, k, lang), words: [`${n.zh}${up ? `, ${up.zh}` : ''}`, `${n.en} / ${n.aka || ''}${up ? `, ${up.en}` : ''}`] };
	});
	add('born', index.tally(baseOf('born'), (i)=>index.yearOf(i) || null), (y)=>({ value: yearSpan(y), text: `${y}`, words: [`${y}年出生`, `${y} births`] }));
	if(index.directory){ add('died', index.tally(baseOf('died'), (i)=>index.deathOf(i) || null), (y)=>({ value: yearSpan(y), text: `${y}`, words: [`${y}年逝世`, `${y} deaths`] })); }
	add('birthday', index.tally(baseOf('birthday'), (i)=>index.birthdayOf(i) || null), (md)=>({ value: md, text: monthDay(md, lang), words: [monthDay(md, 'zh'), monthDay(md, 'en')] }));
	[['sun', c.sunSign, c.sun, 'Sun'], ['moon', c.moonSign, c.moon, 'Moon'], ['asc', c.ascSign, c.asc, 'Asc']].forEach(([key, signs, lons, en])=>{
		add(key, index.tally(baseOf(key), (i)=>(signs[i] < 12 && (key !== 'asc' || c.time[i] === 1) ? signs[i] * 30 + degreeIn(lons[i]) : null)), (k)=>{
			const s = Math.floor(k / 30);
			return { value: { s, d: k % 30 }, sign: s, degree: k % 30, words: [`${TAG_KIND_TEXT[key]} ${k % 30}° ${signName(s)}座`, `${en} ${k % 30} ${SIGN_IDS[s]}`] };
		});
	});
	return out.sort((a, b)=>b.count - a.count);
}
/** 按一个词找分类:中文写法、外文写法、简繁都认;几个词用空格隔开时每个都要对上。 */
export function searchTags(list, query, limit){
	const words = `${query || ''}`.trim().split(/\s+/).filter(Boolean);
	const out = [];
	for(let k = 0; k < list.length && out.length < limit; k += 1){
		const t = list[k];
		const kind = TAG_KIND_TEXT[t.key];
		if(words.every((w)=>matchesUserQuery(`${kind} ${t.words[0]}`, w, { anyScript: true }) || matchesUserQuery(t.words[1], w))){ out.push(t); }
	}
	return out;
}
