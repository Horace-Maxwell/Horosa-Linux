// 读根元素上的 CSS 变量(主题令牌)给 d3 / SVG 图表着色;读不到(空值 / 无 DOM 环境)返回 fallback。
// 各图表共用这一份。
export function cssVar(name, fallback){
	try{
		const v = getComputedStyle(document.documentElement).getPropertyValue(name);
		return (v && v.trim()) || fallback;
	}catch(e){ return fallback; }
}
