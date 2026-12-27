// 首页的现成例子:点一条就建好、跑起来。人数按名人库里实际记着几人配(太少的事取够 2000 人),每条都跑得出结论。
//   八字、紫微、占星各有;最后一条不看命盘(库里女性的演员本来就多),拿来看「真有差别时长什么样」。
import { draftFromQuote, ALL_EVENT_TYPES, COND_NAME, RESULT_NAME } from './claimDraft';
import { baziGod, baziStar, ziweiStar, astroHouse, astroSign, ASTRO_ASC, occupation, eventSpec, genderIs, ANY_SPORT } from './claimCatalog';

const event = (en)=>{ const t = ALL_EVENT_TYPES.find((x)=>x.en === en); return eventSpec(t ? t.value : ''); };
export const CLAIM_EXAMPLES = Object.freeze([
	{ key: 'shangguan', from: '八字', limit: 2000, cond: baziGod('any', '伤'), result: event('Relationship : Divorce dates') },
	{ key: 'wenchang', from: '紫微', limit: 2000, cond: ziweiStar('命宫', '文昌'), result: occupation('writer') },
	{ key: 'leo-asc', from: '占星', limit: 1000, cond: astroSign(ASTRO_ASC, '狮子'), result: occupation('actor') },
	{ key: 'mars', from: '占星', limit: 1000, cond: astroHouse('火', [9, 12]), result: occupation(ANY_SPORT) },
	{ key: 'huagai', from: '八字', limit: 2000, cond: baziStar('华盖'), result: occupation('painter') },
	{ key: 'women', from: '不看命盘', limit: 1000, cond: genderIs('female'), result: occupation('actor') },
]);
export function exampleClaim(ex){
	const d = draftFromQuote({});
	d.cases = { ...d.cases, limit: ex.limit };
	d.define = { [COND_NAME]: JSON.parse(JSON.stringify(ex.cond)), [RESULT_NAME]: JSON.parse(JSON.stringify(ex.result)) };
	return d;
}
// 问的是不是同一件事(不看建的日子:命题里记着建它那天的「此刻」)
const gist = (c)=>JSON.stringify([c && c.cases, c && c.define, c && c.statements]);
export const sameQuestion = (a, b)=>!!a && !!b && gist(a) === gist(b);
