// 诸方杂术报告的译法。人类图按英日两地通行的叫法;Kin 的名字在英文、日文里是「颜色 + 调性 + 图腾」连成一个,整套写在这里。
const group = (p, o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`${p}·${k}`]: o[k] }), {});
const TONE = { 磁性: ['Magnetic', '磁気'], 月亮: ['Lunar', '月'], 电力: ['Electric', '電気'], 自我存在: ['Self-Existing', '自己存在'], 超频: ['Overtone', '倍音'], 韵律: ['Rhythmic', '律動'], 共振: ['Resonant', '共振'], 银河: ['Galactic', '銀河'], 太阳: ['Solar', '太陽'], 行星: ['Planetary', '惑星'], 光谱: ['Spectral', 'スペクトル'], 水晶: ['Crystal', '水晶'], 宇宙: ['Cosmic', '宇宙'] };
const HUE = { 红: ['Red', '赤い'], 白: ['White', '白い'], 蓝: ['Blue', '青い'], 黄: ['Yellow', '黄色い'] };
const SEAL = { 龙: ['Dragon', '竜'], 风: ['Wind', '風'], 夜: ['Night', '夜'], 种子: ['Seed', '種'], 蛇: ['Serpent', '蛇'], 世界桥: ['World-Bridger', '世界の橋渡し'], 手: ['Hand', '手'], 星星: ['Star', '星'], 月: ['Moon', '月'], 狗: ['Dog', '犬'], 猴: ['Monkey', '猿'], 人: ['Human', '人'], 天行者: ['Skywalker', '空を歩く人'], 巫师: ['Wizard', '魔法使い'], 鹰: ['Eagle', '鷲'], 战士: ['Warrior', '戦士'], 地球: ['Earth', '地球'], 镜: ['Mirror', '鏡'], 风暴: ['Storm', '嵐'], 太阳: ['Sun', '太陽'] };
const DAY = { 鳄: ['Crocodile', 'ワニ'], 风: ['Wind', '風'], 夜: ['Night', '夜'], 种子: ['Seed', '種'], 蛇: ['Snake', '蛇'], 死: ['Death', '死'], 鹿: ['Deer', '鹿'], 星: ['Star', '星'], 水: ['Water', '水'], 犬: ['Dog', '犬'], 狗: ['Dog', '犬'], 猴: ['Monkey', '猿'], 草: ['Grass', '草'], 路: ['Road', '道'], 芦: ['Reed', '葦'], 豹: ['Jaguar', 'ジャガー'], 鹰: ['Eagle', '鷲'], 秃鹫: ['Vulture', 'ハゲワシ'], 地: ['Earth', '大地'], 燧石: ['Flint', '火打石'], 雨: ['Rain', '雨'], 王: ['Lord', '王'] };
const kin = (m, i)=>{ const h = HUE[m[2].charAt(0)] || ['', '']; const s = SEAL[m[2].slice(1)] || [m[2], m[2]]; const t = TONE[m[1]] || [m[1], m[1]]; return i ? `${h[1]}${t[1]}の${s[1]}` : `${h[0]} ${t[0]} ${s[0]}`; };

// 六十四门的门名:字面与别处的词相同(「直觉」又是内在权威、「深度」又是思考档位),另立一组
export const GATE = {
	创作: ['Creative Work', '創作'], 方向: ['Direction', '方向'], 起步: ['Starting Out', '始動'], 解答: ['Answers', '答え'], 节律: ['Rhythm', 'リズム'], 亲疏: ['Boundaries', '距離感'], 引领: ['Leading', '導く'], 贡献: ['Contribution', '貢献'],
	专注: ['Focus', '集中'], 自处: ['Being Oneself', '自分のあり方'], 点子: ['Ideas', '発想'], 谨言: ['Careful Speech', '慎みある言葉'], 倾听: ['Listening', '聞く'], 资财: ['Resources', '資力'], 起伏: ['Ups and Downs', '起伏'], 技艺: ['Skill', '技能'],
	看法: ['Opinions', '意見'], 纠正: ['Correction', '正す'], 需求: ['Needs', '求め'], 当下: ['The Present', '今この瞬間'], 掌控: ['Control', '制御'], 风度: ['Grace', '品のよさ'], 说透: ['Putting It Plainly', '言いきる'], 回味: ['Mulling Over', '思い返す'],
	纯真: ['Innocence', '純真'], 说服: ['Persuasion', '説得'], 照料: ['Care', '世話'], 较劲: ['Struggle', '奮闘'], 承诺: ['Commitment', '約束'], 渴望: ['Longing', 'あこがれ'], 发声: ['Speaking Up', '声を上げる'], 存续: ['Continuity', '存続'],
	退守: ['Retreat', '退く'], 力量: ['Power', '力'], 尝鲜: ['Trying Things', '新しもの好き'], 风浪: ['Rough Water', '荒波'], 情谊: ['Fellowship', '情け'], 抗争: ['Fighting On', 'あらがう'], 挑动: ['Provoking', 'かき立てる'], 独处: ['Solitude', '孤独'],
	想象: ['Imagination', '想像'], 完成: ['Finishing', '完成'], 灵光: ['Flash of Insight', 'ひらめき'], 识人: ['Reading People', '人を見る目'], 统筹: ['Stewardship', '取り仕切る'], 顺身: ['At Home in the Body', '体になじむ'], 会意: ['Making Sense', '意味をつかむ'], 深度: ['Depth', '深さ'],
	原则: ['Principle', '原則'], 守则: ['House Rules', 'おきて'], 震动: ['Shock', '揺さぶり'], 静定: ['Stillness', '静けさ'], 开端: ['Beginnings', '始まり'], 上进: ['Ambition', '向上心'], 心境: ['State of Mind', '心境'], 讲述: ['Storytelling', '語り'],
	直觉: ['Intuition', '直感'], 活力: ['Vitality', '活力'], 亲近: ['Closeness', '親しさ'], 限制: ['Limits', '制限'], 奥秘: ['Mystery', '神秘'], 细节: ['Details', '詳細'], 疑问: ['Doubt', '疑い'], 纷想: ['Many Images', 'あふれる像'],
};

export const ZHUFANG_TERMS = {
	诸方杂术: ['Miscellaneous Arts of Other Traditions', '諸方の雑術'], 当下: ['The Present Moment', '今この瞬間'], 星: ['Planet', '天体'], 宫: ['House', 'ハウス'], 历: ['Calendar', '暦'], 今日: ['Today', '今日'], 出生日: ['Birth Date', '出生日'],
	玛雅历与十三月亮历: ['Maya Calendar and Dreamspell', 'マヤ暦と13の月の暦'], 长历: ['Long Count', '長期暦'], 卓尔金: ['Tzolk’in', 'ツォルキン'], 哈布: ['Haab’', 'ハアブ'], 九夜神: ['Lord of the Night', '夜の九王'], 十三日组: ['Trecena', 'トレセナ'], 银河调性: ['Galactic Tone', '銀河の音'], 波符: ['Wavespell', 'ウェイブスペル'], 十三月亮历日期: ['13-Moon Date', '13の月の日付'], 无时间日: ['Day Out of Time', '時間をはずした日'], '闰日（不计数）': ['leap day (not counted)', '閏日（数えない）'],
	...group('调性', TONE), ...group('日名', DAY), ...group('门名', GATE),
	人类图: ['Human Design', 'ヒューマンデザイン'], '人类图：各星闸门': ['Human Design: Gates by Planet', 'ヒューマンデザイン：天体ごとのゲート'], 类型: ['Type', 'タイプ'], 内在权威: ['Authority', '権威'], 人生角色: ['Profile', 'プロファイル'], 定义: ['Definition', '定義'], 轮回交叉: ['Incarnation Cross', 'インカネーション・クロス'], 有定义中心: ['Defined Centers', '定義されたセンター'], 开放中心: ['Open Centers', 'オープンセンター'],
	通道: ['Channel', 'チャネル'], 名: ['Name', '名'], 连接: ['Connects', 'つなぐセンター'], 意思: ['Meaning', '意味'], '个人（出生）': ['Personality (birth)', 'パーソナリティ（出生）'], '设计（出生前）': ['Design (before birth)', 'デザイン（出生前）'],
	头顶: ['Head', 'ヘッド'], 脑: ['Ajna', 'アジュナ'], 喉: ['Throat', 'スロート'], '自我(G)': ['G', 'G'], '意志(心)': ['Heart', 'ハート'], 荐骨: ['Sacral', 'セイクラル'], 情绪: ['Solar Plexus', 'ソーラープレクサス'], '直觉(脾)': ['Spleen', 'スプリーン'], 根部: ['Root', 'ルート'],
	显示者: ['Manifestor', 'マニフェスター'], 生产者: ['Generator', 'ジェネレーター'], 显示生产者: ['Manifesting Generator', 'マニフェスティング・ジェネレーター'], 投射者: ['Projector', 'プロジェクター'], 反映者: ['Reflector', 'リフレクター'],
	...group('权威', { 情绪: ['Emotional', '感情'], 荐骨: ['Sacral', 'セイクラル'], '直觉(脾)': ['Splenic', 'スプリーン'], '意志(心)': ['Ego', 'エゴ'], '自我投射(G)': ['Self-Projected', 'セルフ・プロジェクテッド'], '无内在权威(环境 / 心智)': ['Mental (Environment)', '内なる権威なし（環境）'], '月亮周期': ['Lunar', 'ルナー'] }),
	研究者: ['Investigator', '探究者'], 隐士: ['Hermit', '隠者'], 烈士: ['Martyr', '殉教者'], 机会主义者: ['Opportunist', '機会主義者'], 异端者: ['Heretic', '異端者'], 角色模范: ['Role Model', 'ロールモデル'], 无定义: ['No Definition', '定義なし'], 一分人: ['Single Definition', 'シングル・ディフィニション'], 二分人: ['Split Definition', 'スプリット・ディフィニション'], 三分人: ['Triple Split Definition', 'トリプル・スプリット'], 四分人: ['Quadruple Split Definition', 'クアドラプル・スプリット'],
	五要点: ['Five Points', '五つの点'], '公元前日期不排玛雅历。': ['The Maya calendar is not computed for dates BC', '紀元前の日付ではマヤ暦を出しません'], '公元前日期不排十三月亮历。': ['The 13-moon calendar is not computed for dates BC', '紀元前の日付では13の月の暦を出しません'], '人类图未算出。': ['The Human Design chart could not be computed', 'ヒューマンデザインを計算できませんでした'], '灵名字母未算出。': ['The spirit-name letters could not be computed', '霊名の文字を計算できませんでした'], 玛雅历: ['Maya Calendar', 'マヤ暦'], 十三月亮历: ['13-Moon Calendar', '13の月の暦'], 灵名字母: ['Letters of the Spirit Name', '霊名の文字'], 字母: ['Letter', '文字'], 序: ['No.', '番号'], 福点: ['Part of Fortune', 'パート・オブ・フォーチュン'], 产前朔望之月: ['Prenatal Syzygy (Moon)', '出生前の新月・満月'], 宫头主星: ['Ruler of the Cusp', 'カスプの支配星'], 分: ['Points', '点数'], 十一宫度数主星: ['Ruler of the 11th Cusp Degree', '第11ハウスの度数の支配星'],
	玛雅关联常数: ['Maya Correlation', 'マヤ暦の相関定数'], 人类图交点: ['Lunar Node', '月のノード'], 真交点: ['True Node', '真ノード'], 平交点: ['Mean Node', '平均ノード'], 设计时刻: ['Design Moment', 'デザインの時点'], '太阳前移 88°': ['Sun 88° before birth', '太陽が88°手前の時'], 灵名四宫取法: ['Four Houses Used', '四つのハウスの取り方'], '象限 1': ['1, 4, 7, 10', '第1・4・7・10ハウス'], '象限 2': ['2, 5, 8, 11', '第2・5・8・11ハウス'], '象限 3': ['3, 6, 9, 12', '第3・6・9・12ハウス'],
};
export const ZHUFANG_PATTERNS = [
	[/^Kin·(.+?)·(.+)$/, (m)=>kin(m, 0), (m)=>kin(m, 1)],
	[/^月历·(-?\d+) 年第 (\d+) 月第 (\d+) 日$/, (m)=>`moon ${m[2]}, day ${m[3]}, ${m[1]}`, (m)=>`${m[1]}年 第${m[2]}の月 ${m[3]}日`],
	[/^第 (\d+) 日$/, (m)=>`day ${m[1]}`, (m)=>`第${m[1]}日`],
	[/^(红|白|蓝|黄)(.+)$/, (m)=>(SEAL[m[2]] ? `${HUE[m[1]][0]} ${SEAL[m[2]][0]}` : m[0]), (m)=>(SEAL[m[2]] ? `${HUE[m[1]][1]}${SEAL[m[2]][1]}` : m[0])],
];
export const zhufangZh = (s)=>{ const k = s.match(/^Kin·(.+?)·(.+)$/); if(k){ return `${k[1]}的${k[2]}`; }
	const q = s.match(/^象限 ([123])$/);
	if(q){ return `第 ${[0, 3, 6, 9].map((x)=>x + Number(q[1])).join('、')} 宫`; }
	 const m = s.match(/^(?:调性|日名|权威|月历|门名)·(.+)$/); return m ? m[1] : s; };
