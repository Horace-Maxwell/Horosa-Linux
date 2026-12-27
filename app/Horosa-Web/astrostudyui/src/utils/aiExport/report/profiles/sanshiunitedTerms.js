// 三式合一的英日词表:三家各自的词合在一起,同名的以奇门、太乙为准(如「六合」是八神与天将,不是地支相合)。
import { REPORT_PATTERNS, REPORT_TERMS } from '../terms';
import { pinyinOf } from '../ganzhi';
import { QIMEN_PATTERNS, QIMEN_TERMS } from './qimenTerms';
import { TAIYI_PATTERNS, TAIYI_TERMS } from './taiyiTerms';

const OWN = {
	上升取法: ['Ascendant', '上昇点の取り方'], '改进(上升点真赤经，与行星、宫头同一坐标)': ['Improved (true right ascension of the Ascendant)', '改良（上昇点の真赤経）'], '经典(东点黄经，旧版口径)': ['Classic (longitude of the East Point)', '従来（東点の黄経）'],
	三式合一: ['San Shi United', '三式合一'], 同宫三家: ['The Three Methods, Palace by Palace', '三式の同宮対照'], 奇门: ['Qi Men', '奇門'], 六壬: ['Liu Ren', '六壬'], 太乙: ['Tai Yi', '太乙'], 人事宫: ['House', '人事宮'], 虚实: ['Solid / Void', '虚実'], 星盘: ['Planets', '星盤'], 五行: ['Wu Xing', '五行'],
	六壬课体: ['Liu Ren Pattern', '六壬の課体'], 六壬盘式: ['Liu Ren Plate', '六壬の盤式'], 奇门局: ['Qi Men Ju', '奇門の局'], 太乙局: ['Tai Yi Ju', '太乙の局'], 年命: ['Birth Year Branch', '年命'], 占时: ['Hour of Casting', '占時'], 年神: ['Year Spirits', '年神'], 四利三元序: ['Si Li San Yuan order', '四利三元の順'],
	八门与金函: ['Gates and Jin Han', '八門と金函'], 金函门: ['Jin Han Gate', '金函の門'], 金函星: ['Jin Han Star', '金函の星'], 太阳: ['Sun', '太陽'],
	宫位: ['House', 'ハウス'], 星体: ['Body', '天体'], 星座: ['Sign', '星座'], 度数: ['Degree', '度数'], 主管宫: ['Rules Houses', '支配ハウス'],
	紫微四化: ['Zi Wei Four Transformations', '紫微の四化'], 层: ['Layer', '層'], 干支: ['Stem-Branch', '干支'], 禄: ['Lu', '禄'], 权: ['Quan', '権'], 科: ['Ke', '科'], 忌: ['Ji', '忌'], 生年: ['Birth Year', '生年'], 大运: ['Major Limit', '大限'], 流年: ['Annual', '流年'], 取表: ['Table Used', '四化表'],
	星盘度数: ['Planet Degrees', '天体の度数'], 按赤经: ['By right ascension', '赤経による'],
	至: ['to', '〜'], 五子元: ['Five Zi Epoch', '五子元'],
	'四柱旬空所落为虚，四柱地支所在为实。': ['A palace is void where the void branches of the Four Pillars fall, and solid where their own branches sit.', '四柱の旬空が落ちる宮を虚、四柱の地支がある宮を実とする。'],
	太乙宫数: ['Tai Yi Palace Numbers', '太乙の宮数'], '乾一、离二、艮三、震四、中五、兑六、坤七、坎八、巽九；奇门用洛书宫数。': ['Qian 1, Li 2, Gen 3, Zhen 4, Center 5, Dui 6, Kun 7, Kan 8, Xun 9; Qi Men uses the Luo Shu numbers.', '乾一・離二・艮三・震四・中五・兌六・坤七・坎八・巽九。奇門は洛書の宮数を用いる。'],
	未排: ['Not cast', '未起局'], 本地太乙服务不可用: ['the local Tai Yi service is unavailable', 'ローカルの太乙サービスが利用できません'],
	'太乙局的日计积日从公元 423 年 12 月 19 日(当年冬至前后)起算，这一天在它之前、书里没有积日': ['the Tai Yi day count starts on 19 December 423 CE (around that winter solstice); this date is earlier and the source text gives no count for it', '太乙局の日計の積日は西暦423年12月19日（その年の冬至前後）から数え、この日はそれより前で典籍に積日がない'],
};
const who = (s)=>(s === '四柱' ? 'pillars' : s === '旬空' ? 'xun' : s.split('').map((c)=>({ 年: 'year', 月: 'month', 日: 'day', 时: 'hour' }[c] || c)).join(', '));
const OWN_PATTERNS = [
	[/^(六壬|奇门|太乙)·(.+)$/, (m, t)=>`${{ 六壬: 'Liu Ren', 奇门: 'Qi Men', 太乙: 'Tai Yi' }[m[1]]} · ${t(m[2])}`, (m, t)=>`${{ 六壬: '六壬', 奇门: '奇門', 太乙: '太乙' }[m[1]]}・${t(m[2])}`],
	[/^(虚|实) ([年月日时四柱旬空]+)$/, (m)=>`${m[1] === '虚' ? 'Void' : 'Solid'} (${who(m[2])})`, (m)=>`${m[1] === '虚' ? '虚' : '実'} ${m[2].replace(/时/g, '時')}`],
	[/^未排：(.+)$/, (m, t)=>`Not cast: ${t(m[1])}`, (m, t)=>`起局せず。${t(m[1])}`],
	[/^(\d+°\d+′) 逆$/, (m)=>`${m[1]} R`, (m)=>`${m[1]} 逆行`],
	[/^([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])限$/, (m)=>`${m[1]} ${pinyinOf(m[1])}`, (m)=>`${m[1]}限`],
	[/^四化随当前紫微流派（(.+?)）取表；按起课时间排盘。$/, (m, t)=>`${t(m[1])}; the chart is cast for the casting time.`, (m, t)=>`${t(m[1])}。起課の時刻で盤を立てる。`],
];
// 公共词表要等登记表装好才有,用到时再合
let terms = null;
let patterns = null;
export const sanshiTerms = ()=>{ terms = terms || { ...REPORT_TERMS.liureng, ...TAIYI_TERMS, ...QIMEN_TERMS, ...OWN }; return terms; };
export const sanshiPatterns = ()=>{ patterns = patterns || OWN_PATTERNS.concat(TAIYI_PATTERNS, QIMEN_PATTERNS, REPORT_PATTERNS.liureng); return patterns; };
