// 金口诀的英日词表。生克与动象的断语:报告里把「人元生贵神：」这类句头放进单独一栏,译文仍取整句的,这里去掉句头。
import { JINKOU_BIHE_DOC, JINKOU_DONG_DOC, JINKOU_RELATION_DOC } from '../../../../components/jinkou/JinKouDoc';
import { pinyinOf } from '../ganzhi';

export const cutRelation = (v)=>`${v || ''}`.replace(/^(?:人元|贵神|将神|地分|神干|将干)[生克](?:人元|贵神|将神|地分|神干|将干)(?:（([^）]*)）)?：/, (a, x)=>(x ? `${x}：` : ''));
export const cutDong = (v)=>`${v || ''}`.replace(/^.{1,2}动（.+?）：/, '');

const FULL = {};
const keep = (doc, cut)=>Object.keys(doc || {}).forEach((k)=>{ const v = `${doc[k] || ''}`; const c = cut(v); if(c && c !== v){ FULL[c] = v; } });
keep(JINKOU_RELATION_DOC, cutRelation);
keep(JINKOU_DONG_DOC, cutDong);
keep(Object.keys(JINKOU_BIHE_DOC || {}).reduce((a, k)=>({ ...a, [k]: JINKOU_BIHE_DOC[k].text }), {}), (v)=>v.replace(/^.比（.+?）：/, ''));
const esc = (s)=>s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = (s)=>s.charAt(0).toUpperCase() + s.slice(1);
const enTail = (s, paren)=>{ const m = s.match(/^[^:(]*(?:\(([^)]*)\))?: (.+)$/); return m ? `${paren && m[1] ? `${cap(m[1])}: ` : ''}${cap(m[2])}` : s; };
const jaTail = (s, paren)=>{ const m = s.match(/^[^：（]*(?:（([^）]*)）)?：(.+)$/); return m ? `${paren && m[1] ? `${m[1]}：` : ''}${m[2]}` : s; };
const isDong = (s)=>/^(?:.{1,2}动|.比)（/.test(s);
const WEI_EN = { 人元: 'Ren Yuan', 贵神: 'Gui Shen', 将神: 'Jiang Shen', 地分: 'Di Fen', 神干: 'Shen Stem', 将干: 'Jiang Stem' };
const WEI_JA = { 人元: '人元', 贵神: '貴神', 将神: '将神', 地分: '地分', 神干: '神干', 将干: '将干' };
const ELE = { 木: 'Wood', 火: 'Fire', 土: 'Earth', 金: 'Metal', 水: 'Water' };
const WANG = { 旺: 'Prosperous', 相: 'Strong', 休: 'Resting', 囚: 'Confined', 死: 'Dead' };
const moveOf = (x, t, en)=>{ const m = x.match(/^(.+动)（(.{2})→(.{2})(·落空)?）$/); return m ? (en ? `${t(m[1])} (${WEI_EN[m[2]]} → ${WEI_EN[m[3]]}${m[4] ? ', void' : ''})` : `${t(m[1])}（${WEI_JA[m[2]]}→${WEI_JA[m[3]]}${m[4] ? '・空亡' : ''}）`) : x; };

export const JINKOU_TERMS = {
	专题: ['Topic', '占題'], 做法: ['How', 'やり方'], 结论: ['Result', '結果'], 待补: ['Still needed', '必要な入力'], 方位: ['Direction', '方位'], 将名: ['General', '将名'], 将干: ['Stem', '将干'], 月将加于: ['Monthly General on', '月将を加える支'], 数至: ['Counted to', '数え着く支'],
	面: ['Face', '顔'], 足: ['Feet', '足'], 膝: ['Knees', '膝'], 肩: ['Shoulders', '肩'], 脯: ['Chest', '胸'], 股: ['Thighs', '腿'], 斑: ['Patches', 'あざ'], 脐: ['Navel', '臍'], 胁: ['Flanks', '脇'], 床: ['Bed', '寝台'],
	四位: ['Four Positions', '四位'], 位: ['Position', '位'], 神将: ['Spirit', '神将'], 纳音: ['Na Yin', '納音'], 太玄数: ['Tai Xuan Number', '太玄数'], 用神: ['Useful God', '用神'], 强弱: ['Strength', '強弱'], 居内: ['Inner side', '内側'], 居外: ['Outer side', '外側'], 取用: ['Chosen', '取用'], 动象: ['Movement', '動象'], 内外: ['Inner / Outer', '内外'], 时段: ['Time Frame', '時期'], 所问: ['Question', '占う事柄'],
	四位生克: ['Generation and Control', '四位の生剋'], 生克: ['Relation', '生剋'], 断: ['Reading', '断'], 五动三动: ['Five and Three Movements', '五動・三動'], 起落: ['From → To', '起 → 落'], 逢空: ['Void', '空亡'], 应期: ['Timing', '応期'], 应法: ['Method', '応じ方'], 应于: ['Comes on', '応じる時'],
	地支关系: ['Branch Relations', '地支の関係'], 关系: ['Relation', '関係'], 所在: ['Where', '位置'], 三合: ['Three Harmony', '三合'], 相合: ['Six Combination', '六合'], 六合: ['Liu He', '六合'], 冲: ['Clash', '冲'], 刑: ['Punishment', '刑'], 害: ['Harm', '害'], 破: ['Destruction', '破'], 日辰: ['Day Branch', '日辰'],
	四位神煞: ['Shen Sha on the Four Positions', '四位の神殺'], 所临: ['On', '臨む位'], 神将象意: ['Spirits on the Positions', '神将の象意'], 太岁月建: ['Year, Month and Day Branches', '太歳・月建'], 入课: ['In the Cast', '入課'], 名: ['Name', '名'], 支: ['Branch', '支'], 飞天五鬼: ['Flying Five Ghosts', '飛天五鬼'], 喜神: ['Joy Spirit', '喜神'],
	行年: ['Annual Age Pillar', '行年'], 旬法行年: ['By the Xun Method', '旬法の行年'], 十二长生五行: ['Element for Life Stages', '十二長生の五行'], 生年: ['Birth Year', '生年'], 一岁起: ['Starts at Age 1', '一歳の起点'], 灾福歌: ['Rhyme of the Year', '災福歌'],
	四位所主: ['What Each Position Stands For', '四位の主るもの'], 所主: ['Stands For', '主るもの'], 又主: ['Also', 'その他'], 亲属: ['Family', '親族'], '君臣·主客': ['Ruler / Host', '君臣・主客'], 天地: ['Three Powers', '天地'], 官禄财: ['Office and Wealth', '官禄・財'], 身体: ['Body', '身体の部位'],
	祖: ['Grandparents', '祖'], 父: ['Father', '父'], 己身: ['Oneself', '己身'], 子孙: ['Descendants', '子孫'], 天: ['Heaven', '天'], 人: ['Humanity', '人'], 地: ['Earth', '地'], 外: ['Outer', '外'], 内: ['Inner', '内'], 头: ['Head', '頭'], 胸: ['Chest', '胸'], 腹: ['Abdomen', '腹'], 腿足: ['Legs and feet', '脚・足'], 财: ['Wealth', '財'], 尊: ['Honored', '尊'], 上: ['Above', '上'], 中: ['Middle', '中'], 下: ['Below', '下'], 鞍马: ['Horses and saddles', '鞍馬'],
	四位五行取象: ['Elements of the Positions', '四位の五行類象'], 天时: ['Weather', '天候'], 地理: ['Terrain', '地理'], '人事·性情': ['People', '人事・性情'], '病源·脏腑': ['Organs', '病源・臓腑'], 主象: ['Main Image', '主象'], 晴: ['Clear', '晴れ'], 风: ['Wind', '風'],
	木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'], 水: ['Water', '水'],
	十二位神将与神煞: ['Twelve Branches: Spirits and Shen Sha', '十二支の神将と神殺'], 月将: ['Monthly General', '月将'], 贵神: ['Gui Shen', '貴神'], 十二长生: ['Life Stage', '十二長生'], 日月神煞: ['Day and Month Shen Sha', '日・月の神殺'], 年神煞: ['Year Shen Sha', '年の神殺'], 占时: ['Hour of Casting', '占時'], 地分: ['Di Fen', '地分'], 用爻: ['Yong Yao', '用爻'], 四大空亡: ['Four Great Voids', '四大空亡'],
	衰: ['Shuai (Decline)', '衰'], 病: ['Bing (Sickness)', '病'], 墓: ['Mu (Tomb)', '墓'], 绝: ['Jue (Extinction)', '絶'], 养: ['Yang (Nurture)', '養'],
	腾蛇: ['Teng She', '騰蛇'], 游都: ['You Du', '遊都'], 劫煞: ['Robbery Sha', '劫殺'], 财位: ['Wealth Positions', '財の位'],
	合占扣题: ['Reading for the Question', '合占'], 二遁与次客: ['Second Stems and Further Casts', '二遁と次客'], 二遁人元: ['Second Ren Yuan', '二遁の人元'], 三遁人元: ['Third Ren Yuan', '三遁の人元'], 衣色: ['Clothing Color', '衣の色'], 住宅物象: ['Near the House', '住まいの物象'], 法: ['Method', '法'], 所得: ['Gives', '得るもの'], 取法: ['How', '取り方'],
	次课贵神: ['Next Gui Shen', '次の課の貴神'], 代时之支: ['Substitute hour', '代わりの時支'], 换日干: ['Changed day stem', '換えた日干'], 新地分: ['New Di Fen', '新しい地分'], 前日干: ['Previous day stem', '前日の干'], 后日干: ['Next day stem', '翌日の干'],
	青: ['Blue-green', '青'], 蓝: ['Blue', '藍'], 大红: ['Bright red', '真紅'], 浅红: ['Light red', '淡紅'], 素黄: ['Plain yellow', '素黄'], '紫·土黄': ['Purple / ochre', '紫・黄土色'], 太白: ['Pure white', '純白'], 葱白: ['Pale white-green', '葱白'], 黑绿: ['Dark green', '黒緑'], 明绿: ['Bright green', '明るい緑'],
	分类用神: ['By Question', '占事別の用神'], 占事: ['Question', '占事'], 看: ['Look at', '見る点'], 出行出国: ['Travel', '旅行・海外渡航'],
	五行旺衰: ['Element Strength', '五行の旺衰'], 贵人体系: ['Nobleman System', '貴人の取り方'], 分昼夜: ['Day / Night By', '昼夜の分け方'], 用爻取法: ['Choice of Yong Yao', '用爻の取り方'], 阴阳用神规则: ['By the balance of Yin and Yang', '陰陽の多少による'], 忌时: ['Hours to Avoid', '忌時'], '实务派（贵人歌诀）': ['Practical School (Nobleman verse)', '実務派（貴人歌訣）'],
	桑松木: ['Mulberry Wood', '桑柘木'], 桑柘木: ['Mulberry Wood', '桑柘木'],
	'将神居贵人、青龙、六合、天喜等则婚配美满、得贤偶；临孤辰寡宿则婚后六亲不和、防离异；六合得位则缘分至。': ['Jiang Shen with Gui Ren, Qing Long, Liu He or Tian Xi: a happy match and a worthy partner. With Gu Chen or Gua Su: family discord after marriage, beware of divorce. A Six Combination in place: the relationship arrives.', '将神が貴人・青龍・六合・天喜などに居れば良縁で賢い伴侶を得る。孤辰・寡宿が臨めば結婚後に親族が不和となり、離婚に注意。六合が位を得れば縁が訪れる。'],
	'主众力归一、局成势聚，谋事易谐、合作有成。': ['Many forces become one: plans fall into place and partnerships succeed.', '多くの力が一つにまとまり、謀事は調いやすく、協力は成る。'],
	干方同气: ['Ren Yuan and Di Fen share an element', '人元と地分が同気'], 干神同气: ['Ren Yuan and Gui Shen share an element', '人元と貴神が同気'], 方将同气: ['Di Fen and Jiang Shen share an element', '地分と将神が同気'], 神将同气: ['Gui Shen and Jiang Shen share an element', '貴神と将神が同気'], 四位俱比: ['All four share an element', '四位がみな同じ五行'],
	阴盘六亲六神: ['Yin Plate: Six Relatives and Six Spirits', '陰盤の六親・六神'], 旺: ['Prosperous', '旺'], 相: ['Strong', '相'], 平: ['Even', '平'], 我: ['Self', '我'], 分值: ['Score', '点数'],
	'取用之位无五动三动直接牵动，事体平缓、须待外引。': ['No movement touches the chosen position: the matter is calm and waits for something outside.', '取用の位に直接かかる動はない。事は穏やかで、外からのきっかけを待つ。'],
	'功曹：运亨通、位转高、贵人接引；男防吊临、刑祸天牢。': ['Gong Cao: luck runs smoothly, rank rises, a noble person helps; men should guard against mourning visits, punishment and prison.', '功曹：運は順調、位は高まり、貴人の引き立てがある。男は弔い事、刑罰と牢獄に注意。'],
	'天罡：事不张、居地网、邪鬼灾殃、主重丧；修造迁移不利。': [null, '天罡：事は伸びず、地網に居り、邪鬼の災いがあって重喪を表す。普請・転居は不利。'],
	'太乙：多疾病官灾、邪魅祸来、釜鸣；离此急迁则有财禄之喜。': [null, '太乙：疾病や役所の災いが多く、邪魅の禍が来て釜が鳴る。急いでここを離れ移れば財禄の喜びがある。'],
	'小吉：多啾唧、田蚕盈溢、百事宜避往，防偷失。': [null, '小吉：不平が多い。田と蚕は満ち溢れるが、何事も出向くのは避け、盗難に注意。'],
	'从魁：鬼魅、五鬼临门财散、白虎灾；二月八日慎守、防丧。': [null, '従魁：鬼魅あり、五鬼が門に臨んで財が散り、白虎の災いがある。二月八日は慎み、喪に注意。'],
	'河魁：闭塞蹇难、刑狱压头、天罗遭难；男忌官灾、女防生产。': [null, '河魁：閉塞と困難、刑獄が迫り、天羅に遭う。男は役所の災い、女は出産に注意。'],
	'登明：经求不成、四足门前作怪、小口灾、阴谋口舌；巳亥月日忌。': [null, '登明：求め事は成らず、門前で獣が怪をなし、幼い者の災い、陰謀と口舌がある。巳・亥の月日は忌む。'],
	'神后：经求不称情、多怪、失脱奸生；迁移修造利、子午卯酉休吊。': [null, '神后：求め事は意に適わず、怪が多く、紛失や奸事が生じる。転居・普請は利、子午卯酉には弔問をしない。'],
	'大吉：安然、田蚕称遂、福禄高迁；丑未月避忌本命。': [null, '大吉：平安で、田も蚕も思いどおり、福禄は高まる。丑・未の月は本命を忌む。'],
};

export const JINKOU_PATTERNS = [
	// 去了句头的断语:查整句的译文再去掉句头
	[new RegExp(`^(?:${Object.keys(FULL).map(esc).join('|')})$`), (m, t)=>enTail(t(FULL[m[0]]), !isDong(FULL[m[0]])), (m, t)=>jaTail(t(FULL[m[0]]), !isDong(FULL[m[0]]))],
	[/^(人元|贵神|将神|地分|神干|将干)生(人元|贵神|将神|地分|神干|将干)$/, (m)=>`${WEI_EN[m[1]]} generates ${WEI_EN[m[2]]}`, (m)=>`${WEI_JA[m[1]]}が${WEI_JA[m[2]]}を生ず`],
	[/^(人元|贵神|将神|地分|神干|将干)克(人元|贵神|将神|地分|神干|将干)$/, (m)=>`${WEI_EN[m[1]]} controls ${WEI_EN[m[2]]}`, (m)=>`${WEI_JA[m[1]]}が${WEI_JA[m[2]]}を剋す`],
	[/^(人元|贵神|将神|地分|神干|将干)与(人元|贵神|将神|地分|神干|将干)(比和|相合)$/, (m)=>`${WEI_EN[m[1]]} ${m[3] === '比和' ? 'equals' : 'combines with'} ${WEI_EN[m[2]]}`, (m)=>`${WEI_JA[m[1]]}と${WEI_JA[m[2]]}が${m[3] === '比和' ? '比和' : '相合'}`],
	[/^(人元|贵神|将神|地分) ([甲乙丙丁戊己庚辛壬癸]?[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥])（(.)(.)）(，落空亡)?。$/, (m)=>`${WEI_EN[m[1]]} ${m[2]} ${pinyinOf(m[2])} (${ELE[m[3]]}, ${WANG[m[4]] || m[4]})${m[5] ? ', in the void' : ''}.`, (m)=>`${WEI_JA[m[1]]} ${m[2]}（${m[3]}${m[4]}）${m[5] ? '、空亡に落ちる' : ''}。`],
	[/^((?:(?:妻|官|贼|财|鬼|父母|子孙|兄弟)动（.{2}→.{2}(?:·落空)?）、?)+)。$/, (m, t)=>`${m[1].split('、').map((x)=>moveOf(x, t, true)).join(', ')}.`, (m, t)=>`${m[1].split('、').map((x)=>moveOf(x, t, false)).join('、')}。`],
	[/^(?:用神所临，约主(.内|即刻)应。|(贵神与日柱相同，可即日得验。))(用神旺相，应之宜速（取近）。|用神休囚，应之多迟（取远）。)?(用神逢空，须俟出空之日方应。)?$/, (m)=>[m[2] ? 'Gui Shen equals the Day Pillar: it can come true the same day.' : `By where the Useful God sits, it comes ${{ 旬内: 'within the ten days', 月内: 'within the month', 年内: 'within the year', 即刻: 'at once' }[m[1]] || ''}.`, m[3] ? (/旺相/.test(m[3]) ? 'The Useful God is prosperous or strong: it comes soon (take the near date).' : 'The Useful God is resting or confined: it comes late (take the far date).') : '', m[4] ? 'The Useful God is void: it comes only when the void ends.' : ''].filter(Boolean).join(' '),
		(m)=>[m[2] ? '貴神が日柱と同じで、その日のうちに応じる。' : `用神の臨むところ、おおむね${{ 旬内: '旬のうち', 月内: '月のうち', 年内: '年のうち', 即刻: 'すぐ' }[m[1]] || ''}に応じる。`, m[3] ? (/旺相/.test(m[3]) ? '用神が旺相なら早く応じる（近いほうを取る）。' : '用神が休囚なら遅く応じる（遠いほうを取る）。') : '', m[4] ? '用神が空亡に逢えば、出空の日を待って応じる。' : ''].join('')],
	[/^([^。；：]+)临之。$/, (m, t)=>`${m[1].split('、').map((x)=>t(x)).join(', ')} on it.`, (m, t)=>`${m[1].split('、').map((x)=>t(x)).join('、')}が臨む。`],
	[/^([木火土金水])([旺相休囚死])$/, (m)=>`${ELE[m[1]]} ${WANG[m[2]]}`, (m)=>`${m[1]}${m[2]}`],
];
