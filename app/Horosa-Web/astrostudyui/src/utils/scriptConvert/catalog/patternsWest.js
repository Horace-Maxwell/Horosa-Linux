// 占星 / 七政 / 八字 / 天文馆几页由页面拼出来的短行 → 英文。格式同 patternsSky.js;日文在 ../westJa.js,一条对一条(各自只有一边要改的除外)。
import { BRANCH_PY, STEM_PY, DIR_EN8, GUA8_PY, need, DIR_EN, ELEM5_EN } from './common';

const WEST = ['astrochart', 'auxchart', 'direction', 'jieqichart'];
const DIRP = ['direction', 'primarydirect', 'returntimeline', 'ephemeris'];
const GZ = '([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])';
const gz = (a, b)=>`${STEM_PY[a]} ${BRANCH_PY[b]}`;
const FLOW = { 流年: 'Year', 流月: 'Month', 流日: 'Day', 流时: 'Hour', 大运: 'Luck Pillar', 小运: 'Minor Luck' };
const SHA3 = { 劫煞: 'Robbery Sha', 灾煞: 'Disaster Sha', 岁煞: 'Year Sha' };
const DIGN7 = { 殿: 'Hall', 垣: 'Domicile', 庙: 'Temple', 旺: 'Exalted', 乐: 'Joyful', 喜: 'Pleased', 怒: 'Angry' };

export const WEST_PATTERNS = [
	[/^预测寿数 ≈ ([\d.]+) 年$/, (m)=>`Predicted Lifespan ≈ ${m[1]} years`, WEST],
	// 「2026 年」是公历年份,不是「2026 个年头」
	[/^([12]\d{3}) ?年$/, (m)=>m[1], DIRP],
	[/^前\s?(\d{1,5})$/, (m)=>`${m[1]} BCE`],
	// 七政:格局名后带 * 的是「存疑」;括在「政余喜格：…。」里的同样按格局名译
	[/^([㐀-鿿]{2,10})\*(。?)$/, (m, tr)=>`${need(tr, m[1])}*${m[2] ? '.' : ''}`, ['guolao']],
	[/^(政余喜格|政余忌格|喜格|忌格)：([㐀-鿿]{2,10})(\*?)。$/, (m, tr)=>`${/喜格$/.test(m[1]) ? 'Favorable pattern' : 'Unfavorable pattern'}: ${need(tr, m[2])}${m[3]}.`, ['guolao']],
	[new RegExp(`^流年：(-?\\d+) ${GZ}$`), (m)=>`Year: ${m[1]} ${gz(m[2], m[3])}`, ['guolao']],
	// 星曜庙旺「垣·庙·乐」「旺·喜 擢15°」「旺 精擢3°」
	[/^([殿垣庙旺乐喜怒](?:·[殿垣庙旺乐喜怒])*)(?: (精?)擢(\d+)°)?$/, (m)=>(m[1].length > 1 || m[3] ? `${m[1].split('·').map((x)=>DIGN7[x]).join(' · ')}${m[3] ? ` · ${m[2] ? 'exact peak' : 'peak'} ${m[3]}°` : ''}` : undefined), ['guolao']],
	[/^(精?)擢(\d+)°$/, (m)=>`${m[1] ? 'exact peak' : 'peak'} ${m[2]}°`, ['guolao']],
	// 岁运一柱:流年丙午 / 大运乙酉
	[new RegExp(`^(流年|流月|流日|流时|大运|小运)${GZ}$`), (m)=>`${FLOW[m[1]]} ${gz(m[2], m[3])}`],
	[/^(余气|中气|本气)·(\d+)日$/, (m)=>`${{ 余气: 'Residual Qi', 中气: 'Middle Qi', 本气: 'Main Qi' }[m[1]]} · ${m[2]} day${m[2] === '1' ? '' : 's'}`],
	[/^得地：四支无根（虚浮）$/, ()=>'Root: none in the four branches (floating)'],
	// 天文馆
	[/^([北南])纬 ([\d.°′″]+)，([东西])经 ([\d.°′″]+)$/, (m)=>`${m[2]} ${m[1] === '北' ? 'N' : 'S'}, ${m[4]} ${m[3] === '东' ? 'E' : 'W'}`],
	[/^(往前|往后) 实际速度$/, (m)=>`${m[1] === '往前' ? 'Backward' : 'Forward'} at real speed`, ['planetarium']],
	// 通书:三煞逐支「岁煞艮(东北)」
	[/^(劫煞|灾煞|岁煞)([乾坎艮震巽离坤兑])\((.{1,2})\)$/, (m)=>(DIR_EN8[m[3]] ? `${SHA3[m[1]]} ${GUA8_PY[m[2]]} (${DIR_EN8[m[3]]})` : undefined)],
	[/^([子丑寅卯辰巳午未申酉戌亥])宫得宜$/, (m)=>`Well Placed in ${BRANCH_PY[m[1]]} Palace`],
	// 东亚页盘上的两句:节入后第几日、星的三爻合进哪一卦
	[/^( ?· ?)节入 (.{2}) 后 ([\d.]+) ?日$/, (m, tr)=>`· ${m[3]} days after ${need(tr, m[2])}`, ['mingother']],
	[/^([乾坎艮震巽离坤兑]) · 合([上下])卦$/, (m)=>`${GUA8_PY[m[1]]} · merged into the ${m[2] === '上' ? 'upper' : 'lower'} trigram`, ['mingother']],
	// 通书三煞一行:「南（巳午未·水局）忌修造动土」「劫煞乾(西北)、灾煞坎(北)、岁煞艮(东北)（火局）」
	[/^([东南西北])（([子丑寅卯辰巳午未申酉戌亥]{3})(?:·([水火金木])局)?）忌修造动土$/, (m)=>`${DIR_EN[m[1]]} (${[...m[2]].map((c)=>BRANCH_PY[c]).join(', ')}${m[3] ? ` · ${ELEM5_EN[m[3]]} Frame` : ''}): avoid construction and groundbreaking`],
	[/^(劫煞.+?)、(灾煞.+?)、(岁煞[^（）]+)（([水火金木])局）$/, (m, tr)=>`${need(tr, m[1])}, ${need(tr, m[2])}, ${need(tr, m[3])} (${ELEM5_EN[m[4]]} Frame)`],
	// 主宰宫清单「第二宫 , 第十一宫」
	[/^第([一二三四五六七八九]|十[一二]?)宫(?: ?, ?第(?:[一二三四五六七八九]|十[一二]?)宫)+$/, (m, tr)=>m[0].split(/ ?, ?/).map((x)=>need(tr, x)).join(', ')],
	// 「太阳 落 第6宫」:落 = 在这一宫,不是尊贵表里的「落」
	[/^(太阳|月亮|水星|金星|火星|木星|土星|天王星|海王星|冥王星|北交点|南交点) 落 第 ?(\d+) ?宫$/, (m, tr)=>`${need(tr, m[1])} in House ${m[2]}`, WEST.concat('zeri')],
	[/^宫位：H?(\d+)宫?（(角宫|续宫|果宫)）$/, (m, tr)=>`House: ${m[1]} (${need(tr, m[2])})`, WEST],
];
