// 奇门「化解 / 用神」与数算诸术由页面拼出来的整行 → 英文。格式同 patternsSky.js;日文在 ../deskJa.js。
import { need, ok, lcFirst, TY_GOD12, BRANCH_PY, STEM_PY, GUA8_PY, DIR_EN, ELEM5_EN, ZODIAC_EN, QM_GAN_XIANG } from './common';

const QM = ['dunjia'];
const G8 = '乾坎艮震巽离坤兑';
const Z12 = '子丑寅卯辰巳午未申酉戌亥';
const S10 = '甲乙丙丁戊己庚辛壬癸';
const palace = (g, n)=>`${g === '中' ? 'Center' : GUA8_PY[g]} ${n} Palace`;
const thing = (t)=>{ const q = t.match(/^(.{2}·.{2})(?:，如.+)?$/); const g = q && QM_GAN_XIANG[q[1]]; return g ? `${g[0]}, such as ${g[1]}` : undefined; };
const orList = (l)=>(l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} or ${l[l.length - 1]}`);
const label = (t, tr)=>(ok(tr(t)) ? tr(t) : t.split('·').map((x)=>need(tr, x)).join(' · '));
const books = (t, tr)=>t.split(/(《[^》]+》)/).filter(Boolean).map((x)=>(x[0] === '《' ? `“${need(tr, x.slice(1, -1))}”` : need(tr, x))).join(', ');
const comma = (n)=>`${n}`.replace(/\B(?=(\d{3})+$)/g, ',');
const ERA = { 上元: 'Upper Era', 中元: 'Middle Era', 下元: 'Lower Era' };

export const DESK_PATTERNS = [
	[/^(· ?)?找出天盘干「(.)」的现实物（([^（）]+)），移出本方位（(.+)）。$/, (m, tr)=>{ const o = thing(m[3]); return o ? `${m[1] ? '· ' : ''}Find the real object matching Heaven Plate Stem “${STEM_PY[m[2]]}” (${o}) and move it out of this direction. Rule: ${lcFirst(need(tr, m[4]))}.` : undefined; }, QM],
	[/^(填实·本宫（或对宫）[　 ]*)?补「(.)」（(.+)）的现实物，缺啥补啥$/, (m)=>{ const o = thing(m[3]); return o ? `${m[1] ? 'Fill In · This Palace (or the Opposite Palace)　' : ''}Add a real object for “${STEM_PY[m[2]]}” (${o}) to supply what is missing` : undefined; }, QM],
	[new RegExp(`^本宫（或对宫(?: ([${G8}])·(.+?))?）(?:[　 ]*放「(.)」（(.)＝(.)象）)?$`), (m, tr)=>`This Palace (or the Opposite Palace${m[1] ? `: ${GUA8_PY[m[1]]} · ${need(tr, m[2])}` : ''})${m[3] ? `　Place “${BRANCH_PY[m[3]]}” (${BRANCH_PY[m[4]]} = ${ZODIAC_EN[m[5]]} image)` : ''}`, QM],
	[new RegExp(`^(本宫|对宫) ([${Z12}](?:·[${Z12}])*)日 / (\\d\\d)[–-](\\d\\d) 时$`), (m)=>{ const l = m[2].split('·').map((x)=>BRANCH_PY[x]); return `${m[1] === '本宫' ? 'This' : 'Opposite'} Palace: ${orList(l)} days / ${m[3]}:00–${m[4]}:00`; }, QM],
	[new RegExp(`^于 ([${G8}])·(.+) 用「(.)（(.)）」六合住$`), (m, tr)=>`At ${GUA8_PY[m[1]]} · ${need(tr, m[2])}, bind it with its Six Harmony partner “${BRANCH_PY[m[3]]} (${ZODIAC_EN[m[4]]})”`, QM],
	[new RegExp(`^([^「」]{2,12})「([${S10}])」$`), (m, tr)=>`${label(m[1], tr)} “${STEM_PY[m[2]]}”`, QM],
	[new RegExp(`^([^（）]{2,12})（([${S10}])）：([${G8}中])(\\d)宫·(\\S+) (.+)$`), (m, tr)=>`${label(m[1], tr)} (${STEM_PY[m[2]]}): ${palace(m[3], m[4])} · ${need(tr, m[5])} · ${m[6].split('/').map((x)=>need(tr, x)).join(' / ')}`, QM],
	[new RegExp(`^([${G8}])(东北|西北|东南|西南|东|南|西|北)$`), (m)=>`${GUA8_PY[m[1]]} · ${DIR_EN[m[2]]}`, QM],
	// 数算
	[/^第 ?(\d+) ?运 (\d+)[-–](\d+) ?岁$/, (m)=>`Luck Pillar ${m[1]} · Ages ${m[2]}–${m[3]}`, ['beiji', 'nanji', 'shusuan']],
	[new RegExp(`^黄帝 (\\d+) 年 · (上元|中元|下元)(\\d)运 · ([${S10}])([${Z12}])$`), (m)=>`Yellow Emperor Year ${m[1]} · ${ERA[m[2]]}, Period ${m[3]} · ${STEM_PY[m[4]]} ${BRANCH_PY[m[5]]}`, ['heluo', 'shusuan']],
	[new RegExp(`^([${G8}])（(命卦.+)）$`), (m, tr)=>`${GUA8_PY[m[1]]} (${lcFirst(need(tr, m[2]))})`, ['heluo', 'shusuan']],
	[new RegExp(`^扣入天干 ((?:[${S10}] ?)+)$`), (m)=>`Kou Ru Stems: ${m[1].trim().split(' ').map((x)=>STEM_PY[x]).join(', ')}`, ['tieban', 'shusuan']],
	[/^来源[:：]? (《.+》.*|.{2,4}《.+》.*)$/, (m, tr)=>`Source: ${books(m[1], tr)}`, ['tieban', 'fendjing', 'shusuan']],
	[/^共 (\d+) 条$/, (m)=>`${comma(m[1])} verses`, ['tieban', 'shusuan']],
	[/^求测时辰纳音 ([木火土金水])$/, (m)=>`Query Hour Na Yin: ${ELEM5_EN[m[1]]}`, ['zhengchuan', 'shusuan']],
	[/^日柱纳音 ([木火土金水]) × 求测时干 (.)$/, (m)=>`Day Pillar Na Yin: ${ELEM5_EN[m[1]]} × Query Hour Stem: ${STEM_PY[m[2]]}`, ['zhengchuan', 'shusuan']],
	// 典籍书架:书名照原文,朝代 / 署名 / 篇幅照译
	[/^(周易|皇極經世書) · (.+)$/, (m, tr)=>{ const l = m[2].split(' · ').map((x)=>(x === '邵雍' ? x : tr(x))); return l.every(ok) ? `${m[1]} · ${l.join(' · ')}` : undefined; }, ['dianji']],
	// AI 分析
	[/^记忆 (\d+) 条$/, (m)=>`${m[1]} ${m[1] === '1' ? 'memory' : 'memories'}`, ['aianalysis']],
	[/^内置 (\d+)$/, (m)=>`${m[1]} built-in`, ['aianalysis']],
	[/^健康概览：健康 (\d+) \/ 异常 (\d+) \/ 未检测 (\d+)$/, (m)=>`Health Overview: Healthy ${m[1]} / Error ${m[2]} / Not checked ${m[3]}`, ['aianalysis']],
	[/^([佛仙人鬼]道|畜生道|修[羅罗]道)×(\d+)$/, (m, tr)=>`${need(tr, m[1])} ×${m[2]}`, ['mingother']],
	[new RegExp(`^天([${Z12}]) · 将(\\S{2}) · 神([${Z12}]) · 贵(\\S{2})$`), (m, tr)=>`Heaven ${BRANCH_PY[m[1]]} · General ${need(tr, m[2])} · Spirit ${BRANCH_PY[m[3]]} · Gui Shen ${TY_GOD12[m[4]] || need(tr, m[4])}`, ['cnyibu']],
	[new RegExp(`^(\\d+)[~–](\\d+)　([${S10}])([${Z12}])限$`), (m)=>`Ages ${m[1]}–${m[2]} · ${STEM_PY[m[3]]} ${BRANCH_PY[m[4]]} Limit`, ['sanshiunited']],
];
