// 推运各页由页面拼出来的整行(小标题 / 计数 / 表格里的一格)→ 英文。格式同 patternsSky.js;日文在 ../timingJa.js,一条对一条。
import { ordinal } from './common';

const DIR = ['direction', 'primarydirect', 'returntimeline', 'jieqichart', 'astrochart'];
const P1 = { 日: 'Sun', 月: 'Moon', 水: 'Mercury', 金: 'Venus', 火: 'Mars', 木: 'Jupiter', 土: 'Saturn', 天: 'Uranus', 海: 'Neptune', 冥: 'Pluto' };
const ONE = `[${Object.keys(P1).join('')}]`;
const PASS = { 首过: 'first pass', 末过: 'last pass', 逆行: 'retrograde' };
const SIGNS = { 白羊: 'Aries', 金牛: 'Taurus', 双子: 'Gemini', 巨蟹: 'Cancer', 狮子: 'Leo', 处女: 'Virgo', 天秤: 'Libra', 天蝎: 'Scorpio', 射手: 'Sagittarius', 摩羯: 'Capricorn', 水瓶: 'Aquarius', 双鱼: 'Pisces' };
const FAM = '(\\d+) 谐(奇族|奇)?(?:\\(([\\d.]+°(?:⁄\\d+)?) (倍数|奇数倍)\\))?';
const fam = (n, odd, deg, kind)=>`${ordinal(Number(n))} harmonic${odd ? ' (odd)' : ''}${deg ? `, ${kind === '奇数倍' ? 'odd multiples' : 'multiples'} of ${deg}` : ''}`;

export const TIMING_PATTERNS = [
	// 演进 / 推运盘的小标题
	[/^(?:([A-Z][\wéÉ.’' -]*?) · )?([\d.]+) 岁 · (演进弧|推运弧) ([\d.-]+)°(?:\((\d+) 周余 ([\d.]+)°\))?$/, (m)=>`${m[1] ? `${m[1]} · age` : 'Age'} ${m[2]} · ${m[3] === '演进弧' ? 'progressed' : 'directed'} arc ${m[4]}°${m[5] ? ` (${m[5]} ${m[5] === '1' ? 'turn' : 'turns'} + ${m[6]}°)` : ''}`, DIR],
	[/^(?:([A-Z][\wéÉ.’' -]*?) · )?([\d.]+) 岁 · 小限上升落本命第 (\d+) 宫$/, (m)=>`${m[1] ? `${m[1]} · age` : 'Age'} ${m[2]} · profected Ascendant in natal house ${m[3]}`, DIR],
	[/^(?:([A-Z][\wéÉ.’' -]*?) · )?岁差 ([\d.]+)° · 有族叠合 (\d+) \/ 12$/, (m)=>`${m[1] ? `${m[1]} · ayanamsa` : 'Ayanamsa'} ${m[2]}° · overlays in a family ${m[3]} / 12`, DIR],
	[/^主限 · 子限(?: · 共 (\d+) 段主限)?$/, (m)=>`Major and sub-periods${m[1] ? ` · ${m[1]} major periods` : ''}`, DIR],
	[/^太阳 \/ 月亮返照时间轴 · (\d+) ?– ?(\d+) 年$/, (m)=>`Solar / Lunar Return Timeline · ${m[1]} – ${m[2]}`, DIR],
	// 年岁与回数
	[/^(\d+)\+ 岁$/, (m)=>`Ages ${m[1]}+`, DIR],
	[/^满 (\d+) 岁$/, (m)=>`Age ${m[1]} (completed)`, DIR],
	[/^年限=(\d+) 岁$/, (m)=>`Max Age = ${m[1]}`, DIR],
	[/^行星期 (\d+) 年$/, (m)=>`Planetary Period: ${m[1]} Years`, DIR],
	[/^前 (\d+) 回$/, (m)=>`First ${m[1]}`, DIR],
	[/^（共 (\d+) 过 · (首过|末过)）$/, (m)=>`(${m[1]} passes · ${PASS[m[2]]})`, DIR],
	[/^第 ?(\d+) 过(?: · (逆行))?$/, (m)=>`${ordinal(Number(m[1]))} pass${m[2] ? ' · retrograde' : ''}`, DIR],
	[/^上升黄经 ([\d.]+)°$/, (m)=>`Ascendant longitude ${m[1]}°`, DIR],
	[/^([昼夜])生盘 · 区间光体$/, (m)=>`${m[1] === '昼' ? 'Day' : 'Night'} chart · Sect light:`, DIR],
	[/^([昼夜])生盘 · 区间光体 ([日月])（(.{2})）$/, (m)=>(SIGNS[m[3]] ? `${m[1] === '昼' ? 'Day' : 'Night'} chart · Sect light: ${P1[m[2]]} (${SIGNS[m[3]]})` : undefined), DIR],
	// 双黄道:谐波族、叠合与两颗守护星(行首的单个字母是行星符号字形的字码)
	[new RegExp(`^叠合 (\\d+)：${FAM}\\((${ONE})—(${ONE})\\)$`), (m)=>`Overlay ${m[1]}: ${fam(m[2], m[3], m[4], m[5])} (${P1[m[6]]}—${P1[m[7]]})`, DIR],
	[new RegExp(`^叠合 (\\d+)：(${ONE})—(${ONE})(?: ${FAM})?$`), (m)=>`Overlay ${m[1]}: ${P1[m[2]]}—${P1[m[3]]}${m[4] ? `, ${fam(m[4], m[5], m[6], m[7])}` : ''}`, DIR],
	[new RegExp(`^${FAM}$`), (m)=>fam(m[1], m[2], m[3], m[4]), DIR],
	[new RegExp(`^([^\\s\\d]) (${ONE})(?: — ([^\\s\\d]) (${ONE}))?(-?[\\d.]+°)?$`), (m)=>`${m[1]} ${P1[m[2]]}${m[3] ? ` — ${m[3]} ${P1[m[4]]}` : ''}${m[5] ? ` ${m[5]}` : ''}`, DIR],
	[/^(\d+) 组里 (\d+) 组落在族内$/, (m)=>`${m[2]} of ${m[1]} pairs fall in a family`, DIR],
];
