// 中文导出:快照里省写的写开(「龙截 土」「日10宫」「热5 冷6」),括号随中文用全角。英文、日文各有自己的句式(terms.js),不走这里。
import { PLANET_FULL } from './natalFacts';
import { profileOf } from './profileLookup';
import { SHAPE, shapes } from './shapeWords';

const F = (x)=>PLANET_FULL[x] || x;
const all = (s, re, sep = '、')=>`${s}`.split(re).filter(Boolean).map(F).join(sep);
const NATAL = [
	[/^龙(截|首|尾)? ?(.)（(..)·(\d+)宫·主([\d/]+)宫）$/, (m)=>`龙${m[1] || '截'} ${F(m[2])}（${m[3]}、${m[4]}宫、主宰第 ${m[5].replace(/\//g, '、')} 宫）`],
	[/^龙截 (.)(.)（两星联结）$/, (m)=>`龙截 ${F(m[1])}、${F(m[2])}（两星联结）`],
	[/^(非强吉|强吉)·(..)(?:·([^·]{1,2}))?·照耀(\d+)星(?:（(.+?)）)?$/, (m)=>`${m[1]}；${m[2]}${m[3] ? `（${{ 庙: '本垣', 旺: '擢升' }[m[3]] || m[3]}）` : ''}；照耀 ${m[4]} 星${m[5] ? `（${all(m[5], '、')}）` : ''}`],
	[SHAPE, (m, s)=>shapes(s, 0, (x)=>x)],
	[/^日(\d+)宫(✓?) \/ 月(\d+)宫(✓?)（(.+)）$/, (m)=>`太阳${m[1]}宫${m[2]} / 月亮${m[3]}宫${m[4]}（${m[5].replace(/·/g, '、')}）`],
	[/^福点(\d+)宫(?:·(角宫|续宫|果宫))?(✓?)\s*主星·(.+)$/, (m)=>`福点${m[1]}宫${m[2] ? `，${m[2]}` : ''}${m[3]}；主星${m[4]}`],
	[/^(?:[一-鿿]{1,3}\d+(?: |$)){2,}$/, (m, s)=>s.trim().split(' ').map((x)=>x.replace(/(\d+)$/, ' $1')).join('、')],
	[/^协防 (.)（(.+?)·护(.)侧·(.+?)）$/, (m)=>`协防 ${F(m[1])}（${m[2]}、护${F(m[3])}一侧、${m[4]}）`],
	[/^经(.+?)；(.+?)；限 (.+?)；基础([\d.]+)年$/, (m)=>`经${m[1]}；${m[2]}；取${m[3]}；基础 ${m[4]} 年`],
	[/^(.+)；面主(.)$/, (m)=>`${m[1]}；面主 ${F(m[2])}`],
];

// 中文、日文里夹着的半角括号:挨着汉字或里面有汉字的改全角
export const wideParens = (s)=>(s.indexOf('(') < 0 ? s : s.replace(/([^\s(])?\(([^()]*)\)/g, (a, p = '', x)=>(/[一-鿿぀-ヿ]/.test(p) || /[一-鿿぀-ヿ]/.test(x) ? `${p}（${x}）` : a)));

export function expandZh(key, text, lang){
	if(key !== 'astrochart'){ const p = profileOf(key); return p && p.zh ? p.zh(text, lang) : text; }
	const hit = NATAL.find(([re])=>re.test(text));
	const s = (hit ? hit[1](text.match(hit[0]), text) : text).replace(/^类·/, '');   // 「类·核心」:同字不同义,前缀只给译名用
	return s.replace(/天顶/g, '中天').replace(/(^|[^第\d ]) ?(\d{1,2})宫/g, '$1第 $2 宫').replace(/第(\d{1,2})宫/g, '第 $1 宫').replace(/） (\d)/g, '）$1');
}
