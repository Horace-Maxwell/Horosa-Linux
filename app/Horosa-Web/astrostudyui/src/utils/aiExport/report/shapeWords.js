// 星盘里几类不常出现、一出现就要写对的词:相位格局的全名、恒星的比尼 / 王者标记、寿命一节的经由写法。
// 本命盘与各辅盘、合盘共用一份。
import { fullName } from './natalFacts';
import { STAR_TERMS } from './starTerms';

// 相位格局:「大三角（月·木·中天）；Cradle（木·水·月·天）；风筝（…，顶点月）」
const SHAPES = { 'T 三角': ['T 三角', 'T-square', 'Tスクエア'], 同座群星: ['同座群星', 'Stellium in one sign', '同一サインのステリウム'], 大三角: ['大三角', 'Grand trine', 'グランドトライン'], 大十字: ['大十字', 'Grand cross', 'グランドクロス'], 上帝之指: ['上帝之指', 'Yod', 'ヨッド'], 风筝: ['风筝', 'Kite', 'カイト'], 群星: ['群星', 'Stellium', 'ステリウム'], Cradle: ['摇篮', 'Cradle', 'クレイドル'], 'Tight 群星': ['紧密群星', 'Tight stellium', '密集ステリウム'], 'Mystic Rectangle': ['神秘矩形', 'Mystic rectangle', 'ミスティック・レクタングル'] };
export const SHAPE = /^(?:T 三角|同座群星|大三角|大十字|上帝之指|风筝|(?:Tight )?群星|Cradle|Mystic Rectangle)（.+）$/;
export function shapes(s, i, t){
	const seps = [['、', '；'], [', ', '; '], ['・', '；']][i];
	return s.split('；').map((one)=>{
		const m = one.match(/^(.+?)（([^（）]+?)(?:，顶点(.+?))?）$/);
		if(!m || !SHAPES[m[1]]){ return t(one); }
		const top = m[3] ? `${['；顶点 ', '; apex ', '、頂点 '][i]}${t(fullName(m[3]))}` : '';
		const body = `${m[2].split('·').map((x)=>t(fullName(x))).join(seps[0])}${top}`;
		return i === 1 ? `${SHAPES[m[1]][1]} (${body})` : `${SHAPES[m[1]][i]}（${body}）`;
	}).join(seps[1]);
}
export const NATAL_MORE = {
	...STAR_TERMS,
	'类·核心': ['Core', '基本'],   // 阿拉伯点的一类;单写「核心」是星体在日核里
	股: ['thighs', '大腿'], 髋: ['hips', '股関節'], '月亮过 27°': ['Moon past 27°', '月が27°を超える'], 比尼: ['Behenian', 'ベヘニアン'], 王者北: ['Royal, North', 'ロイヤル（北）'], 王者南: ['Royal, South', 'ロイヤル（南）'], 王者东: ['Royal, East', 'ロイヤル（東）'], 王者西: ['Royal, West', 'ロイヤル（西）'],
	龙截龙拥: ['Node split or embrace', '龍截・龍擁'],
	'歧度': ['Critical degree (29°)', 'クリティカル度数（29°）'], 燃烧之路: ['Via Combusta', 'ヴィア・コンバスタ'], 压抑之路: ['Path of Repression', '抑圧の道'], '焦伤（七政以外）': ['Combust (other points)', 'コンバスト（七惑星以外）'], '日光束下（七政以外）': ['Under the Beams (other points)', 'アンダー・ザ・ビーム（七惑星以外）'],
	聚光: ['Collection of Light', '光の収集'], 空亡: ['Void of Course', 'ボイド'], 阻止: ['Prohibition', 'プロヒビション'], 挫败: ['Frustration', 'フラストレーション'], 收回: ['Refranation', 'リフラネーション'], 交点弯曲: ['Bending of the Nodes', 'ノードのベンディング'], 度数围攻: ['Besieged by Degree', '度数による包囲'],
	本座内不再成相: ['no aspect perfects before it leaves the sign', 'サインを出るまで正確になるアスペクトなし'], '30°内不再成相': ['no aspect perfects within 30°', '30°以内に正確になるアスペクトなし'], 北弯: ['northern bending', '北のベンディング'], 南弯: ['southern bending', '南のベンディング'],
};
export const NATAL_MORE_PATTERNS = [
	[/^(\S+) 截 (\S+) → (\S+)$/, (m, t)=>`${t(m[1])} comes between ${t(m[2])} and ${t(m[3])}`, (m, t)=>`${t(m[1])}が${t(m[2])}と${t(m[3])}の間に入る`],
	[/^(\S+?)未及(\S+?)，\2先与(\S+)成相$/, (m, t)=>`${t(m[2])} perfects with ${t(m[3])} before ${t(m[1])} reaches it`, (m, t)=>`${t(m[1])}が会う前に${t(m[2])}が${t(m[3])}と会う`],
	[/^(\S+?)未及(\S+?)而退$/, (m, t)=>`${t(m[1])} turns back before reaching ${t(m[2])}`, (m, t)=>`${t(m[1])}が${t(m[2])}に会う前に引き返す`],
	[SHAPE, (m, t)=>shapes(m[0], 1, t), (m, t)=>shapes(m[0], 2, t)],
	[/^经(本垣|擢升|三分|界|十度|面)；(角宫|续宫|果宫)$/, (m, t)=>`by ${`${t(m[1])}`.toLowerCase()}; ${`${t(m[2])}`.toLowerCase()}`, (m, t)=>`${t(m[1])}による；${t(m[2])}`],
	[/^上升(?:不足|过) (\d+)[°˚]$/, (m)=>`Ascendant ${/不足/.test(m[0]) ? 'below' : 'past'} ${m[1]}°`, (m)=>`上昇点が${m[1]}°${/不足/.test(m[0]) ? '未満' : 'を超える'}`],
	[/^比尼·(王者[东西南北])$/, (m, t)=>`Behenian; ${t(m[1])}`, (m, t)=>`ベヘニアン、${t(m[1])}`],
	[/^(.+)·比尼(?:·(王者[东西南北]))?$/, (m, t)=>`${t(m[1])} (Behenian${m[2] ? `; ${t(m[2])}` : ''})`, (m, t)=>`${t(m[1])}（ベヘニアン${m[2] ? `、${t(m[2])}` : ''}）`],
];
