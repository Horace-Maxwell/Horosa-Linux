// 角度的写法:十进制度 ⇄ 度分秒。先按整秒四舍五入再拆,不会出现 60 秒 / 60 分。
export function dmsOf(deg){
	const v = Number(deg);
	if(!Number.isFinite(v)){ return null; }
	const s = Math.round(Math.abs(v) * 3600);
	return { neg: v < 0 && s > 0, d: Math.floor(s / 3600), m: Math.floor(s / 60) % 60, s: s % 60 };
}
export function dmsText(deg){
	const p = dmsOf(deg);
	return p ? `${p.neg ? '-' : ''}${p.d}°${`${p.m}`.padStart(2, '0')}′${`${p.s}`.padStart(2, '0')}″` : '';
}
// 归到 0-360 度再写(刚好凑满 360 度的记 0)
export function dms360Text(deg){
	const v = Number(deg);
	if(!Number.isFinite(v)){ return ''; }
	const s = Math.round((((v % 360) + 360) % 360) * 3600) % 1296000;
	return dmsText(s / 3600);
}
export const SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
// 黄道位置:星座序号 + 座内度分秒
export function zodiacOf(deg){
	const v = Number(deg);
	if(!Number.isFinite(v)){ return null; }
	const s = Math.round((((v % 360) + 360) % 360) * 3600) % 1296000;
	return { sign: Math.floor(s / 108000), text: dmsText((s % 108000) / 3600) };
}
// 写回算式的样子:算式里角度一律按弧度算,[deg] ['] [''] 是一度 / 一分 / 一秒的弧度
export function dmsExpression(deg){
	const p = dmsOf(deg);
	if(!p){ return ''; }
	const body = `(${p.d}*[deg]+${p.m}*[']+${p.s}*[''])`;
	return p.neg ? `-1*${body}` : body;
}
// 小数最多几位,去掉末尾的 0(-0 记 0)
export function trimNumber(v, digits = 6){
	const n = Number(v);
	if(!Number.isFinite(n)){ return ''; }
	const r = Number(n.toFixed(digits));
	return `${r === 0 ? 0 : r}`;
}
// 读用户写的角度:12.5 / -12.5 / 12 34 56 / 12°34′56″ / 12:34 都认;读不懂 → null
export function parseAngle(text){
	const t = `${text === undefined || text === null ? '' : text}`.replace(/[０-９]/g, (c)=>String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[．。]/g, '.').replace(/[－−]/g, '-').trim();
	if(!t){ return null; }
	const m = /^([+-]?)\s*(\d+(?:\.\d+)?|\.\d+)(?:\s*[°º度:\s]\s*(\d+(?:\.\d+)?))?(?:\s*[′'分:\s]\s*(\d+(?:\.\d+)?))?\s*(?:[°º度′'″"分秒]*)$/.exec(t);
	if(!m){ return null; }
	const mm = Number(m[3] || 0), ss = Number(m[4] || 0);
	if(mm >= 60 || ss >= 60){ return null; }
	const v = Number(m[2]) + mm / 60 + ss / 3600;
	return m[1] === '-' ? -v : v;
}
