// 辅盘与合盘的译法:星盘版块沿用本命盘那一份词表,各门自己的词排在前面。
import { REPORT_TERMS, REPORT_PATTERNS } from '../terms';
import { expandZh } from '../zhText';
import { SHAPE, shapes, NATAL_MORE, NATAL_MORE_PATTERNS } from '../shapeWords';

// 快照里的度号有两种写法,词条两种都认
const bothDeg = (o)=>Object.keys(o).reduce((a, k)=>(k.indexOf('°') < 0 ? a : { ...a, [k.replace(/°/g, '˚')]: o[k] }), { ...o });

// 词表与登记表互相引用,用到时才取
export function withNatal(profile, terms, patterns){
	let t = null;
	let p = null;
	return {
		...profile,
		get terms(){ if(!t){ t = bothDeg({ ...REPORT_TERMS.astrochart, ...AUX_TERMS, ...terms }); } return t; },
		get patterns(){ if(!p){ p = [].concat(patterns || [], AUX_PATTERNS, REPORT_PATTERNS.astrochart); } return p; },
		zh: (s)=>{
			const x = `${s}`.replace(/^[短题表线角座类]·/, '');
			return SHAPE.test(x) ? shapes(x, 0, (y)=>y) : expandZh('astrochart', x);
		},
	};
}
const pre = (o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`短·${k}`]: o[k] }), {});
export const AUX_TERMS = {
	...pre({
		太阳: ['Sun', '太陽'], 月亮: ['Moon', '月'], 水星: ['Merc', '水星'], 金星: ['Venus', '金星'], 火星: ['Mars', '火星'], 木星: ['Jup', '木星'], 土星: ['Saturn', '土星'],
		天王星: ['Uranus', '天王星'], 海王星: ['Nept', '海王星'], 冥王星: ['Pluto', '冥王星'], 北交: ['N Node', 'ヘッド'], 南交: ['S Node', 'テイル'], 福点: ['Fortune', 'PoF'], 上升: ['Asc', 'ASC'], 中天: ['MC', 'MC'],
		合相: ['conj.', '合'], 六合: ['sext.', '60°'], 刑: ['square', '90°'], 拱: ['trine', '120°'], 冲: ['opp.', '180°'], 同座: ['same sign', '同星座'], 逆: ['R', 'R'],
	}),
	// 窄表首列:英文照全称,日文用盘面上的短写
	'表·北交': ['North Node', 'ヘッド'], '表·南交': ['South Node', 'テイル'], '表·福点': ['Lot of Fortune', 'PoF'], '表·上升': ['Ascendant', 'ASC'], '表·中天': ['Midheaven', 'MC'],
	'题·相位': ['Aspects', 'アスペクト'],
	项: ['Item', '項目'], 起盘: ['Chart Data', 'チャートの基本'], 昼夜: ['Sect', '昼夜'], 日生盘: ['Day birth', '昼生まれ'], 夜生盘: ['Night birth', '夜生まれ'], 时区: ['Time Zone', '時間帯'], 命主星: ['Ascendant Ruler', '上昇の支配星'], 日主星: ['Day Ruler', '日の支配星'], 时主星: ['Hour Ruler', '時の支配星'],
	合相: ['Conjunction', '合'], 入相: ['Applying', '接近'], 离相: ['Separating', '分離'], 正合: ['Partile', '正確'], 六合: ['Sextile', 'セクスタイル'], 刑: ['Square', 'スクエア'], 拱: ['Trine', 'トライン'], 冲: ['Opposition', 'オポジション'], 相位: ['Aspect', 'アスペクト'],
	映点: ['Antiscion', 'アンティシア'], 反映点: ['Contra-antiscion', 'コントラアンティシア'], 关系: ['Relation', '関係'], 宫: ['House', 'ハウス'], 宫头: ['Cusp', 'カスプ'], 星: ['Planet', '天体'], 点: ['Point', '点'],
	取法: ['Method', '算出法'], 位置: ['Position', '位置'], 得分: ['Score', '得点'], 主宰宫: ['Rules', '支配ハウス'], 尊贵: ['Dignity', '品位'], 运动: ['Motion', '運行'], 黄经: ['Longitude', '黄経'], 黄纬: ['Latitude', '黄緯'], 赤经: ['R.A.', '赤経'], 赤纬: ['Decl.', '赤緯'], 视高度: ['Apparent Alt.', '視高度'],
	...NATAL_MORE,
	十二分度: ['Twelfth-part', '十二分度'], 主宰链: ['Rulership chain', '支配星の連鎖'],
	映点接触: ['Antiscion Contacts', 'アンティシアの接触'],
	计算口径: ['Calculation Settings', '計算の基準'], 星体状态: ['Conditions', '天体の状態'], 身体部位: ['Body Parts', '体の部位'], 宫内星: ['Occupants', '在住する天体'], 主宰星体系: ['Rulership Scheme', '支配星の体系'],
};
export const AUX_PATTERNS = [
	...NATAL_MORE_PATTERNS,
	[/^[短题表线角座类]·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
];
