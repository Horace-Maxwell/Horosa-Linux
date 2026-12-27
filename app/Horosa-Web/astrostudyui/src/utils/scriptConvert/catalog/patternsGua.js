// 卜卦各页由页面或引擎拼出来的整行(地占 / 五兆诸课 / 六爻 / 太乙 / 小成图 / 飞宫 / 轨策)→ 英文。格式同 patternsSky.js;日文在 ../guaJa.js。
import { need, ok, BRANCH_PY, STEM_PY, GUA8_PY, ELEM4_EN, ELEM5_EN, cnNum } from './common';

const GEO = ['geomancy', 'cnyibu'];
const KE = ['cnyibu', 'jinkou', 'suzhan', 'shenyishu', 'lingqi', 'taixuan', 'jingjue', 'wuzhao', 'feigong'];
const GZ = ['guazhan'];
const TY = ['taiyi', 'taiyichart'];
const Z12 = '子丑寅卯辰巳午未申酉戌亥';
const G8 = '乾坎艮震巽离坤兑';
const RELATION = { 鬼: 'Ghost', 爱: 'Love', 制: 'Control', 同: 'Peer', 义: 'Support' };
const RELATION_TAIL = {
	鬼: 'These levels exert pressure and restraint; they make one obedient and cautious, and hard to step out of line.', 爱: 'These levels are where the heart turns; they show what one hopes to gain, draw near to or achieve.',
	制: 'These levels are easily seen as resources one can control, direct and draw on.', 同: 'These levels are close to one’s own aims; they can walk together for shared gain, or clash through rivalry between equals.',
};
const FIT = { 停滞: 'Stagnant', 无力: 'Powerless', 最强: 'Strongest', 辅助: 'Auxiliary' };
const BOND = { 害: 'Harm', 刑: 'Punishment', 冲: 'Clash', 合: 'Combination', 破: 'Break' };
const GATE = { 休: 'Rest', 生: 'Life', 伤: 'Harm', 杜: 'Block', 景: 'Scenery', 死: 'Death', 惊: 'Fear', 开: 'Open' };
const HINT = { 德: 'Virtue', 合: 'Combination', 刑: 'Punishment', 冲: 'Clash', 克: 'Control', 旺: 'Prosperity', 墓: 'Tomb', 空: 'Void' };
const ROOT = { 爻: 'Line', 身: 'Body', 体: 'Ti', 用: 'Yong' };
const and = (l)=>(l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const names = (t, tr)=>{ const l = t.split('、').map((x)=>tr(x)); return l.every(ok) ? l : null; };
const place = (g)=>(g === '中' ? 'Center' : GUA8_PY[g]);

export const GUA_PATTERNS = [
	// 地占:十二宫五友、三界、爻位
	[/^((?:[左右][1-6]（[^（）]+·[子丑寅卯辰巳午未申酉戌亥][木火土金水]）、?)+)为([鬼爱制同义])；(.+)$/, (m, tr)=>{
		const list = m[1].split('、').map((x)=>{ const q = x.match(/^([左右])([1-6])（(.+)·(.)(.)）$/); return `${q[1] === '左' ? 'L' : 'R'}${q[2]} (${need(tr, q[3])}, ${BRANCH_PY[q[4]]} ${ELEM5_EN[q[5]]})`; }).join(', ');
		if(m[2] !== '义'){ return `${RELATION[m[2]]}: ${list}. ${RELATION_TAIL[m[2]]}`; }
		const who = names(((/^(.+?)会成为助力/.exec(m[3])) || [])[1] || '', tr);
		return who ? `Support: ${list}. ${and(who)} become${who.length > 1 ? '' : 's'} a source of help, protection and favor, and give${who.length > 1 ? '' : 's'} strength.` : undefined;
	}, GEO],
	[/^有浓烈的渴望让(.+?)上升，超越于(.+?)。这是阳气向上、主动突破与征服阴位的倾向。$/, (m, tr)=>{ const l = names(m[2], tr); return l ? `A strong longing lifts ${need(tr, m[1])} above ${and(l)}: yang energy rising, pushing through and taking over the yin positions.` : undefined; }, GEO],
	[new RegExp(`^([1-6]/[1-6]：)?([${Z12}])([${Z12}])(穿|合)$`), (m)=>`${m[1] ? `${m[1].slice(0, 3)}: ` : ''}${BRANCH_PY[m[2]]}-${BRANCH_PY[m[3]]} ${m[4] === '穿' ? 'Harm' : 'Combination'}`, GEO],
	[new RegExp(`^([${Z12}])([木火土金水])([鬼爱制同义])$`), (m)=>`${BRANCH_PY[m[1]]} ${ELEM5_EN[m[2]]} · ${RELATION[m[3]]}`, GEO],
	[/^([火土风水])入([火土风水])位(?: · (停滞|无力|最强|辅助))?(?:：(.+))?$/, (m, tr)=>`${ELEM4_EN[m[1]]} in ${/[风土]/.test(m[2]) ? 'an' : 'a'} ${ELEM4_EN[m[2]]} position${m[3] ? ` · ${FIT[m[3]]}` : ''}${m[4] ? `: ${need(tr, m[4])}` : ''}`, GEO],
	// 五兆 / 金口诀 / 宿占一类:乡支、日时、动神的关系、筹数
	[/^[木火土金水]乡支?(?:·[木火土金水]乡支?)+$/, (m)=>m[0].split('·').map((x)=>`${ELEM5_EN[x[0]]} Xiang${x[2] ? ' Branch' : ''}`).join(' · '), KE],
	[/^(-?\d{4,5}-\d{2}-\d{2}) (\d{1,2}) ?时$/, (m)=>`${m[1]} ${m[2].padStart(2, '0')}:00`, KE],
	[/^(?:(-?\d{4,5}-\d{2}-\d{2})，)?(\d+) 日$/, (m)=>`${m[1] ? `${m[1]}, ` : ''}${m[2]} ${m[2] === '1' ? 'day' : 'days'}`, KE],
	[/^行(青龙|朱雀|勾陈|螣蛇|腾蛇|白虎|玄武)·([害刑冲合破])$/, (m, tr)=>`Moving ${need(tr, m[1])} · ${BOND[m[2]]}`, KE],
	[/^[年月日时]柱 [甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]=\d+(?: \+ [年月日时]柱 [甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]=\d+)*$/, (m)=>m[0].split(' + ').map((x)=>`${{ 年: 'Year', 月: 'Month', 日: 'Day', 时: 'Hour' }[x[0]]} Pillar ${STEM_PY[x[3]]} ${BRANCH_PY[x[4]]} = ${x.slice(6)}`).join(' + '), KE],
	[/^(\d+) 算$/, (m)=>`${m[1]} counter${m[1] === '1' ? '' : 's'}`, KE],
	[/^起支 (.) · 建起 (.) · (.{2})落(\d)宫$/, (m, tr)=>`Starting branch ${BRANCH_PY[m[1]]} · Jian starts at ${BRANCH_PY[m[2]]} · ${need(tr, m[3])} in Palace ${m[4]}`, KE],
	[/^([上中下])位第 ?(\d) ?枚 · (字面朝上|覆)$/, (m)=>`${{ 上: 'Upper', 中: 'Center', 下: 'Lower' }[m[1]]} piece ${m[2]} · ${m[3] === '覆' ? 'face down' : 'characters face up'}`, KE],
	[new RegExp(`^([天地])([${G8}]) · ?(\\d)宫$`), (m)=>`${m[1] === '天' ? 'Heaven' : 'Earth'} ${GUA8_PY[m[2]]} · Palace ${m[3]}`, ['xiaochengtu', 'cnyibu']],
	[new RegExp(`^([${G8}])宫见天盘([${G8}])(?:\\(宫数(\\d+)\\))?$`), (m)=>`${GUA8_PY[m[1]]} Palace meets Heaven Plate ${GUA8_PY[m[2]]}${m[3] ? ` (palace number ${m[3]})` : ''}`, ['xiaochengtu', 'cnyibu']],
	// 轨策:策数算式与变卦
	[/^(?:[爻身体用]?\d+)(?:×[爻身体用]?\d+)*(?: \+ (?:[爻身体用]?\d+)(?:×[爻身体用]?\d+)*)*$/, (m)=>(/[爻身体用]/.test(m[0]) ? m[0].replace(/([爻身体用])(\d+)/g, (_x, k, n)=>`${ROOT[k]} ${n}`).replace(/×/g, ' × ') : undefined), ['guice', 'cnyibu']],
	[/^(.{3,5})[ 　]+(\d) 爻动[ 　]+→[ 　]+(.{3,5})$/, (m, tr)=>`${need(tr, m[1])} · Line ${m[2]} moves → ${need(tr, m[3])}`, ['guice', 'cnyibu']],
	// 六爻
	[/^(初|二|三|四|五|上|六)爻·([心身家人国外官][事])$/, (m, tr)=>`Line ${{ 初: 1, 上: 6 }[m[1]] || cnNum(m[1])} · ${need(tr, m[2])}`, GZ],
	[/^([德合刑冲克旺墓空])—$/, (m)=>`${HINT[m[1]]} —`, GZ],
	[/^([▸▾] )?(占?.{1,8}?门?)第([一二三四五六七八九十]+)(?: \((\d+) 条\))?$/, (m, tr)=>{ const t = tr(`${m[2]}第${m[3]}`); return ok(t) ? `${m[1] || ''}${t}${m[4] ? ` (${m[4]} items)` : ''}` : undefined; }, GZ],
	[/^藏干 ([甲乙丙丁戊己庚辛壬癸]+)$/, (m)=>`Hidden stem${m[1].length > 1 ? 's' : ''} ${m[1].split('').map((x)=>STEM_PY[x]).join(', ')}`, GZ],
	[/^([本变互错综之])卦：(.{3,5})$/, (m, tr)=>`${{ 本: 'Original', 变: 'Changed', 互: 'Nuclear', 错: 'Opposite', 综: 'Inverted', 之: 'Changed' }[m[1]]} Hexagram: ${need(tr, m[2])}`, GZ],
	[/^第(\d+)卦，.{1,2}卦，(.{3,5})卦 (.)上(.)下$/, (m, tr)=>`Hexagram ${m[1]}, ${need(tr, m[2])} · ${GUA8_PY[m[3]]} above, ${GUA8_PY[m[4]]} below`, GZ],
	// 太乙:门星列表、诸限、总则
	[/^门：((?:[乾坎艮震巽离坤兑中][休生伤杜景死惊开]、?)+)；星：(.+)$/, (m, tr)=>{
		const stars = m[2].split('、').map((x)=>{ const s = tr(x.slice(1)); return ok(s) ? `${place(x[0])} ${s}` : null; });
		return stars.every(Boolean) ? `Gates: ${m[1].split('、').map((x)=>`${place(x[0])} ${GATE[x[1]]}`).join(', ')}; Stars: ${stars.join(', ')}` : undefined;
	}, TY],
	[/^(大限|小限)：(太乙|文昌)临(.)（每宫(\d+)年）$/, (m)=>`${m[1] === '大限' ? 'Major' : 'Minor'} Limit: ${m[2] === '太乙' ? 'Tai Yi' : 'Wen Chang'} at ${BRANCH_PY[m[3]] || GUA8_PY[m[3]]} (${m[4]} year${m[4] === '1' ? '' : 's'} per palace)`, TY],
	[/^二限：大游(\d)宫·(.) \/ 小游(\d)宫·(.)$/, (m)=>`Two Limits: Da You at Palace ${m[1]} (${place(m[2])}) / Xiao You at Palace ${m[3]} (${place(m[4])})`, TY],
	[/^主客算总则：(主|客)算 (\d+) > (主|客)算 (\d+)，(主|客)方得算、利(主|客)[(（](.+?)[)）]。?$/, (m)=>{ const s = (x)=>(x === '主' ? 'Host' : 'Guest'); return `Host/Guest Count Rule: ${s(m[1])} Count ${m[2]} > ${s(m[3])} Count ${m[4]}; the ${s(m[5])} side holds the count, which favors the ${s(m[6])} (${/后应/.test(m[7]) ? 'the responder, the other side' : 'the one who acts first, one’s own side'}).`; }, TY],
	[/^(主|客)大将外宫击$/, (m)=>`${m[1] === '主' ? 'Host' : 'Guest'} Great General strikes from the outer palace (Ji)`, TY],
	[new RegExp(`^([${Z12}])[(（]六合([${Z12}])[)）]$`), (m)=>`${BRANCH_PY[m[1]]} (Six Harmony with ${BRANCH_PY[m[2]]})`, TY],
];
