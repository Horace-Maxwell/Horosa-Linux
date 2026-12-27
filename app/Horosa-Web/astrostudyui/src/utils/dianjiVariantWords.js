// 古书里同一个术语的几种写法(羊刃 / 陽刃、羅睺 / 羅㬋):搜一种,几种一起出。只收确是同一个词的;一词两指的(太乙 / 太一、天乙 / 天一)不收。
// 每组列全繁简两套写法,次序不论。「只搜原字」时不用这张表。
const GROUPS = [
	['羊刃', '陽刃', '阳刃'],
	['七殺', '七煞', '七杀'],
	['劫煞', '刦煞', '刼煞', '劫殺', '劫杀'],
	['螣蛇', '騰蛇', '滕蛇', '腾蛇'],
	['勾陳', '鈎陳', '鉤陳', '句陳', '勾陈'],
	['玄武', '元武'],                      // 清人避讳,玄字多写作元
	['值符', '直符'],
	['值使', '直使'],
	['羅睺', '羅㬋', '羅喉', '罗睺', '罗喉'],
	['紫炁', '紫氣', '紫气'],
	['驛馬', '馹馬', '驿马'],
	['遁甲', '遯甲'],
	['寶瓶', '寳瓶', '宝瓶'],
];
const MAX = 7;                             // 后端一次至多认八种写法(连同原词)

// 一个检索词(连同它的简繁写法)里含上表的词时,补上其它写法;原词与传进来的写法不重复给
export function dianjiVariantWords(word, known = []){
	const seen = new Set([word].concat(known)), out = [];
	Array.from(seen).forEach((w)=>GROUPS.forEach((g)=>{
		const hit = g.find((x)=>`${w}`.indexOf(x) >= 0);
		if(!hit){ return; }
		g.forEach((x)=>{
			const v = `${w}`.split(hit).join(x);
			if(!seen.has(v)){ seen.add(v); out.push(v); }
		});
	}));
	return known.concat(out).slice(0, MAX);
}
