// 天星择日的条件句与读数句:「月亮 与 上升 ASC 任意主相位(orb 3°)」「太阳在摩羯座 3°24′」。英文由全站对照译得好的不重写。
const HAN = /[㐀-鿿]/;
const LV = {
	庙: ['domicile', 'ドミサイル'], 旺: ['exaltation', 'エグザルテーション'], 三分: ['triplicity', 'トリプリシティ'], 昼三分: ['day triplicity', '昼のトリプリシティ'], 夜三分: ['night triplicity', '夜のトリプリシティ'], 共管三分: ['participating triplicity', '共同のトリプリシティ'],
	界: ['bounds', 'バウンド'], 面: ['face', 'フェイス'], 陷: ['detriment', 'デトリメント'], 弱: ['fall', 'フォール'], 庙宫: ['domicile', 'ドミサイル'], 旺宫: ['exaltation', 'エグザルテーション'], 三分位: ['triplicity', 'トリプリシティ'], 界位: ['bounds', 'ターム'], 面位: ['face', 'フェイス'], 陷宫: ['detriment', 'デトリメント'], 弱宫: ['fall', 'フォール'],
	全部层级: ['every level', '全階級'], 任意对: ['any pairing', '組み合わせは任意'], 同级: ['same level', '同じ階級'], 须相位: ['aspect required', 'アスペクトが必要'],
	体围: ['by body', '本体'], 光线: ['by rays', '光線'], 计救援: ['rescue counted', '救援を考慮'],
};
const lv = (s, i)=>s.split(/[·、]/).map((x)=>{ const m = x.match(/^前([\d.]+)°后([\d.]+)°$/); return m ? [`${m[1]}° ahead, ${m[2]}° behind`, `前${m[1]}°・後${m[2]}°`][i] : (LV[x] ? LV[x][i] : x); }).join(i ? '・' : ', ');
const any = (s, i, t)=>(s === '任' ? ['any', '任意の星'][i] : t(s));
const POINT = { '上升 ASC': ['the Ascendant', 'アセンダント'], '天顶 MC': ['the MC', 'MC'], '下降 DESC': ['the Descendant', 'ディセンダント'], '天底 IC': ['the IC', 'IC'], 福点: ['the Lot of Fortune', 'フォルトゥナ'], 精神点: ['the Lot of Spirit', 'スピリットのロット'], 根基点: ['the Lot of Basis', 'ベーシスのロット'], 擢升点: ['the Lot of Exaltation', 'エグザルテーションのロット'], 朔望点: ['the prenatal syzygy', '出生前の朔望点'], 上升: ['the Ascendant', 'アセンダント'], 无: ['none', 'なし'] };
const pt = (s, i, t)=>{ const m = s.match(/^黄经 ([\d.]+)°$/); return m ? [`${m[1]}° ecliptic longitude`, `黄経${m[1]}°`][i] : (POINT[s] ? POINT[s][i] : t(s)); };
const REL = { 任意主相位: ['any major aspect', 'メジャーアスペクトのいずれか'], '任意软相位(60/120)': ['any soft aspect (60°, 120°)', 'ソフトアスペクトのいずれか（60°・120°）'], '任意硬相位(0/90/180)': ['any hard aspect (0°, 90°, 180°)', 'ハードアスペクトのいずれか（0°・90°・180°）'], 赤纬平行: ['parallel in declination', 'パラレル'], 赤纬反平行: ['contra-parallel in declination', 'コントラパラレル'] };
const rel = (s, i)=>{ const m = s.match(/^相位 (.+)$/); return m ? [`aspect ${m[1]}`, `アスペクト ${m[1]}`][i] : (REL[s] ? REL[s][i] : s); };
const MOTION = { 入相位: ['applying', '接近'], 出相位: ['separating', '分離'], 右相位: ['dexter', '右アスペクト'], 左相位: ['sinister', '左アスペクト'], '正相位(同度)': ['partile, same degree', 'パータイル（同度数）'], '正相位(≤3°)': ['partile within 3°', 'パータイル（3°以内）'], '正相位(≤1°)': ['partile within 1°', 'パータイル（1°以内）'] };
const tail = (s, i)=>s.split('·').map((x)=>{ const m = x.match(/^orb ([\d.]+)°$/); return m ? [`orb ${m[1]}°`, `オーブ${m[1]}°`][i] : (MOTION[x] ? MOTION[x][i] : x); }).join(i ? '・' : ', ');
const SHAPE = { 碗型: ['Bowl', 'ボウル'], 散布: ['Splash', 'スプラッシュ'], 集束: ['Bundle', 'バンドル'], 火车头: ['Locomotive', 'ロコモーティブ'], 跷跷板: ['See-saw', 'シーソー'], 投石索: ['Sling', 'スリング'], 桶型: ['Bucket', 'バケット'], 展开: ['Splay', 'スプレー'] };
const PATTERN = { 'T 三角': 'Tスクエア', 大三角: 'グランドトライン', 大十字: 'グランドクロス', 风筝: 'カイト', '上帝之指 Yod': 'ヨッド', 神秘矩形: 'ミスティック・レクタングル' };
const LIFE = { 生命主: ['Hyleg', 'ハイレグ'], 寿主星: ['Alcocoden', 'アルココーデン'], 占控星: ['Epikratetor', 'エピクラテトール'], 家主星: ['Oikodespotes', 'オイコデスポテス'], 盘主星: ['Kurios', 'キュリオス'] };
const WHO = { 托: ['Ptolemy', 'プトレマイオス'], 卡: ['Alcabitius', 'アルカビティウス'], 多: ['Dorotheus', 'ドロテウス'] };
const BAND = { 显赫: ['eminent', '卓越'], 显著: ['notable', '顕著'], 平凡: ['ordinary', '平凡'], 暗晦: ['obscure', '無名'] };
const HUMOUR = { 胆汁质: ['choleric', '胆汁質'], 抑郁质: ['melancholic', '黒胆汁質'], 多血质: ['sanguine', '多血質'], 黏液质: ['phlegmatic', '粘液質'], 胆汁: ['Choleric', '胆汁'], 抑郁: ['Melancholic', '黒胆汁'], 多血: ['Sanguine', '多血'], 黏液: ['Phlegmatic', '粘液'], 热: ['Hot', '熱'], 冷: ['Cold', '冷'], 干: ['Dry', '乾'], 湿: ['Moist', '湿'] };
const DEG = { 明度: ['a bright degree', '明るい度数'], 暗度: ['a dark degree', '暗い度数'], 空度: ['an empty degree', '空虚な度数'], 烟度: ['a smoky degree', '煙る度数'], 陷度: ['a pitted degree', 'ピットの度数'], 慢病度: ['an azimene degree', 'アジメンの度数'], 增福度: ['a degree increasing fortune', '幸運を増す度数'] };
// 旧存档写的是引擎的代号
const HAYZ = { 得时: ['in Hayyiz', 'ハイズ'], 半得时: ['in Demi-Hayyiz', '半ハイズ'], 失位: ['out of sect', '位置が不適'], 不得时: ['not in Hayyiz', 'ハイズでない'] };
Object.assign(HAYZ, { Hayyiz: HAYZ.得时, DemiHayyiz: HAYZ.半得时, InWrongPos: HAYZ.失位, None: HAYZ.不得时 });
const WAY = { 三分: ['trine', 'トライン'], 四分: ['square', 'スクエア'], 六分: ['sextile', 'セクスタイル'], 三分相: ['trine', 'トライン'], 四分相: ['square', 'スクエア'], 六分相: ['sextile', 'セクスタイル'], 拱: ['trine', 'トライン'], 刑: ['square', 'スクエア'], 六合: ['sextile', 'セクスタイル'] };
const signs = (s, t, sep)=>s.split('/').map((x)=>t(x.replace(/座$/, ''))).join(sep);
const pick = (o, k, i)=>(o[k] ? o[k][i] : k);
// 两种语言各写一句
const the = (t)=>(x)=>{ const v = t(x); return /^(Sun|Moon|North Node|South Node)$/.test(v) ? `the ${v}` : v; };
// 一个名字里不会有标点:盘里成段的断语不归这里管
const B = (text, en, ja)=>[new RegExp(text.replace(/\\S/g, '[^\\s，。；]')), en && ((m, t)=>en(m, the(t), 0).replace(/^the /, 'The ')), ja && ((m, t)=>ja(m, t, 1))];
const J = (text, ja)=>B(text, null, ja);

export const SKY_PATTERNS = [
	// 条件
	B('^(\\S+) 在 (\\S+) 的 ([\\d/.]+)° 相位\\((.+)\\)$', (m, t, i)=>`${t(m[1])} in ${m[3].replace(/\//g, '° or ')}° aspect to ${t(m[2])} (${tail(m[4], i)})`, (m, t, i)=>`${t(m[1])}と${t(m[2])}が${m[3]}°（${tail(m[4], i)}）`),
	J('^(\\S+) 在 ([一-鿿/]+)$', (m, t)=>`${t(m[1])}が${signs(m[2], t, '・')}にある`),
	J('^(\\S+) 在 ([\\d/]+) 宫$', (m, t)=>`${t(m[1])}が第${m[2].replace(/\//g, '・')}ハウスにある`),
	B('^(\\S+) 接纳 (\\S+)\\((.+)\\)$', (m, t, i)=>`${t(m[1])} receives ${t(m[2])} (${lv(m[3], i)})`, (m, t, i)=>`${t(m[1])}が${t(m[2])}をレセプション（${lv(m[3], i)}）`),
	B('^(\\S+) 与 (\\S+) 互容\\((.+)\\)$', (m, t, i)=>`${t(m[1])} and ${t(m[2])} in mutual reception (${lv(m[3], i)})`, (m, t, i)=>`${t(m[1])}と${t(m[2])}のミューチュアル・レセプション（${lv(m[3], i)}）`),
	B('^(\\S+) 的主宰星是 (\\S+)$', (m, t)=>`${t(m[1])} is ruled by ${t(m[2])}`, (m, t)=>`${t(m[1])}の支配星が${t(m[2])}`),
	B('^(\\S+) 主宰 (\\S+)$', (m, t)=>`${t(m[1])} rules ${t(m[2])}`, (m, t)=>`${t(m[1])}が${t(m[2])}を支配`),
	B('^(\\S+) 被 (\\S+?)、(\\S+) 围攻\\((.+)\\)$', (m, t, i)=>`${t(m[1])} besieged by ${t(m[2])} and ${t(m[3])} (${lv(m[4], i)})`, (m, t, i)=>`${t(m[1])}が${t(m[2])}と${t(m[3])}に包囲される（${lv(m[4], i)}）`),
	B('^(\\S+) (.+)\\((全部|任一)\\)$', (m, t)=>`${t(m[1])}: ${m[2].split('·').map(t).join(m[3] === '全部' ? ' and ' : ' or ')}`, (m, t)=>`${t(m[1])}：${m[2].split('·').map(t).join(m[3] === '全部' ? '、かつ' : '、または')}`),
	J('^(T 三角|大三角|大十字|风筝|上帝之指 Yod|神秘矩形)(?:\\(顶点 (\\S+)\\))? orb ([\\d.]+)°$', (m, t)=>`${PATTERN[m[1]]}（${m[2] ? `頂点は${t(m[2])}・` : ''}オーブ${m[3]}°）`),
	B('^(\\S+) 与 (上升 ASC|天顶 MC|下降 DESC|天底 IC|黄经 [\\d.]+°|\\S+) (任意主相位|任意软相位\\(60/120\\)|任意硬相位\\(0/90/180\\)|赤纬平行|赤纬反平行|相位 [\\d/.]+°)\\((orb .+)\\)$', (m, t, i)=>`${t(m[1])} to ${pt(m[2], i, t)}: ${rel(m[3], i)} (${tail(m[4], i)})`, (m, t, i)=>`${t(m[1])}と${pt(m[2], i, t)}：${rel(m[3], i)}（${tail(m[4], i)}）`),
	J('^(\\S+) ((?:黄|赤|方位|地平|视)[一-鿿]+)(?: (?:Long|Lat|RA|Decl))? (∈|[>≥<≤=]) (.+)$', (m, t)=>`${t(m[1])}の${t(m[2])} ${m[3] === '∈' ? m[4].replace(/^\[(.+), (.+)\]$/, '$1〜$2') : `${m[3]} ${m[4]}`}`),
	B('^盘形=([一-鿿]+)(?: [A-Za-z]+)?(\\(仅七政\\))?$', (m, t, i)=>`Chart shape: ${pick(SHAPE, m[1], i)}${m[2] ? ' (seven planets only)' : ''}`, (m, t, i)=>`チャートの形：${pick(SHAPE, m[1], i)}${m[2] ? '（7天体のみ）' : ''}`),
	B('^(\\S+?)(?:/(\\S+))? 中点 ([\\d.]+)°盘 合 (.+?)( 中点)?\\(orb ([\\d.]+)°\\)$', (m, t, i)=>`${t(m[1])}${m[2] ? `/${t(m[2])}` : ''} midpoint on the ${m[3]}° dial conjunct ${m[5] ? `the ${m[4].split('/').map(t).join('/')} midpoint` : pt(m[4], i, t)} (orb ${m[6]}°)`, (m, t, i)=>`${t(m[1])}${m[2] ? `/${t(m[2])}` : ''}のミッドポイントが${m[3]}°ダイヤルで${m[5] ? `${m[4].split('/').map(t).join('/')}のミッドポイント` : pt(m[4], i, t)}と合（オーブ${m[6]}°）`),
	B('^每日 (\\S+) → (\\S+?)(\\(跨午夜\\))?$', (m)=>`Every day ${m[1]} to ${m[2]}${m[3] ? ' (past midnight)' : ''}`, (m)=>`毎日 ${m[1]}〜${m[2]}${m[3] ? '（日をまたぐ）' : ''}`),
	B('^传光 (\\S+) 自 (\\S+) 至 (\\S+)$', (m, t, i)=>`Translation of light: ${any(m[1], i, t)}, from ${any(m[2], i, t)} to ${any(m[3], i, t)}`, (m, t, i)=>`光の伝達：${any(m[1], i, t)}が${any(m[2], i, t)}から${any(m[3], i, t)}へ`),
	B('^聚光 (\\S+) 聚 (\\S+) 与 (\\S+)$', (m, t, i)=>`Collection of light: ${any(m[1], i, t)} collects ${any(m[2], i, t)} and ${any(m[3], i, t)}`, (m, t, i)=>`光の収集：${any(m[1], i, t)}が${any(m[2], i, t)}と${any(m[3], i, t)}の光を集める`),
	B('^阻止 (\\S+) 截 (\\S+) → (\\S+)$', (m, t, i)=>`Prohibition: ${any(m[1], i, t)} comes between ${any(m[2], i, t)} and ${any(m[3], i, t)}`, (m, t, i)=>`プロヒビション：${any(m[1], i, t)}が${any(m[2], i, t)}と${any(m[3], i, t)}の間に入る`),
	B('^挫败 (\\S+) 经 (\\S+) 落空于 (\\S+)$', (m, t, i)=>`Frustration: ${any(m[1], i, t)} loses ${any(m[2], i, t)} to ${any(m[3], i, t)}`, (m, t, i)=>`フラストレーション：${any(m[1], i, t)}が会う前に${any(m[2], i, t)}が${any(m[3], i, t)}と会う`),
	B('^收回 (\\S+) 弃入相 (\\S+)$', (m, t, i)=>`Refranation: ${any(m[1], i, t)} turns back before ${any(m[2], i, t)}`, (m, t, i)=>`リフラネーション：${any(m[1], i, t)}が${any(m[2], i, t)}に会う前に引き返す`),
	B('^不合意 (\\S+) 与 (\\S+)$', (m, t, i)=>`Aversion: ${any(m[1], i, t)} and ${any(m[2], i, t)}`, (m, t, i)=>`アヴァージョン：${any(m[1], i, t)}と${any(m[2], i, t)}`),
	B('^交点弯曲 (.+?)(?:\\(([南北])弯\\))?$', (m, t, i)=>`At the ${m[2] ? { 南: 'southern ', 北: 'northern ' }[m[2]] : ''}bending of the nodes: ${any(m[1], i, t)}`, (m, t, i)=>`ノードの${m[2] ? `${m[2]}の` : ''}ベンディング：${any(m[1], i, t)}`),
	B('^月亮空亡 VOC[（(](经典|出座前逼近容许度)(?:[（(]1647[)）])?[）)]$', (m)=>`Moon void of course (${m[1] === '经典' ? 'classic, 1647' : 'by orb before leaving the sign'})`, (m)=>`月のボイド（${m[1] === '经典' ? '古典・1647年' : 'サインを出る前のオーブで判定'}）`),
	B('^空亡 月亮\\((古典30°窗|本座义)\\)$', (m)=>`Moon void of course (${m[1] === '本座义' ? 'within its sign' : 'classical 30° window'})`, (m)=>`月のボイド（${m[1] === '本座义' ? 'サイン内で判定' : '古典の30°幅'}）`),
	B('^(\\S+) 的(第一西没|第一东升|西没侧|东升侧) = (\\S+)$', (m, t)=>`${t(m[3])} is ${{ 第一西没: 'the first to set after', 第一东升: 'the first to rise before', 西没侧: 'on the setting side of', 东升侧: 'on the rising side of' }[m[2]]} ${t(m[1])}`, (m, t)=>`${t(m[1])}の${{ 第一西没: '西側で最も近い星', 第一东升: '東側で最も近い星', 西没侧: '西側の星', 东升侧: '東側の星' }[m[2]]}が${t(m[3])}`),
	B('^(\\S+) 同宗 of-sect$', (m, t)=>`${t(m[1])} of the sect in favor`, (m, t)=>`${t(m[1])}がセクトに合う`),
	J('^昼盘\\(日在地平上\\)$', ()=>'昼のチャート（太陽が地平線の上）'),
	B('^(\\S+) 得时(?:档：|\\()(.+?)\\)?$', (m, t, i)=>`${t(m[1])}: ${m[2].split('/').map((x)=>pick(HAYZ, x, i)).join(' or ')}`, (m, t, i)=>`${t(m[1])}：${m[2].split('/').map((x)=>pick(HAYZ, x, i)).join('・')}`),
	B('^(\\S+) (宫喜乐\\(整宫\\)|座喜乐)$', (m, t)=>`${t(m[1])} in its ${m[2] === '座喜乐' ? 'sign' : 'house'} of joy`, (m, t)=>`${t(m[1])}がジョイの${m[2] === '座喜乐' ? 'サイン' : 'ハウス（ホールサイン）'}にある`),
	B('^(\\S+) 在月站第(\\d+)宿$', (m, t)=>`${t(m[1])} in lunar mansion ${m[2]}`, (m, t)=>`${t(m[1])}が第${m[2]}月宿にある`),
	B('^(\\S+) 在(单度主星|Darijan主) = (\\S+)$', (m, t)=>`${t(m[1])} in a ${m[2] === '单度主星' ? 'monomoiria degree' : 'darijan'} ruled by ${t(m[3])}`, (m, t)=>`${t(m[1])}の${m[2] === '单度主星' ? 'モノモイリア' : 'ダリジャン'}の主星が${t(m[3])}`),
	B('^(\\S+) 在(明度|暗度|空度|烟度|陷度|慢病度|增福度)$', (m, t, i)=>`${t(m[1])} in ${DEG[m[2]][i]}`, (m, t, i)=>`${t(m[1])}が${DEG[m[2]][i]}にある`),
	B('^护符择时\\(ASC/(\\S+) 正当第([\\d/]+)旬\\)$', (m, t)=>`Talisman timing: the Ascendant or ${t(m[1])} in decan ${m[2]}`, (m, t)=>`護符の時刻：アセンダントか${t(m[1])}が第${m[2]}デカンにある`),
	B('^(\\S+) 落第([\\d/]+)旬$', (m, t)=>`${t(m[1])} in decan ${m[2]}`, (m, t)=>`${t(m[1])}が第${m[2]}デカンにある`),
	B('^(\\S+) 所落旬主 = (\\S+)$', (m, t)=>`${t(m[1])} in a decan ruled by ${t(m[2])}`, (m, t)=>`${t(m[1])}のデカンの主星が${t(m[2])}`),
	B('^强吉木星\\(照耀≥(\\d)星(·强吉)?\\)$', (m)=>`Jupiter well placed (lighting ${m[1]} or more planets${m[2] ? ', strong' : ''})`, (m)=>`木星が力強い（${m[1]}星以上を照らす${m[2] ? '・強' : ''}）`),
	B('^(龙拥|龙截|孤月独明|先验权力|八杀朝天|后天凶星)(?:·(\\S+?))?(?:\\((8·12?)\\))?$', (m, t)=>`${{ 龙拥: 'All planets on one side of the nodes', 龙截: 'The nodes cut off two linked planets', 孤月独明: 'The Moon alone above the horizon', 先验权力: 'Link of the 8th and another house (a priori power)', 八杀朝天: 'Link of the 8th and the 1st or 12th', 后天凶星: 'Accidental malefic' }[m[1]]}${m[2] ? `: ${t(m[2])}` : ''}${m[3] ? ` (${m[3].replace('·', ' and ')})` : ''}`, (m, t)=>`${{ 龙拥: '全天体がノードの片側にある', 龙截: 'ノードの片側に結びついた2星だけがある', 孤月独明: '地平線の上に月だけがある', 先验权力: '第8ハウスとの結びつき（先天の力）', 八杀朝天: '第8ハウスと第1・第12ハウスの結びつき', 后天凶星: '後天の凶星' }[m[1]]}${m[2] ? `：${t(m[2])}` : ''}${m[3] ? `（${m[3]}）` : ''}`),
	J('^终极主宰 = (\\S+)$', (m, t)=>`ファイナル・ディスポジターが${t(m[1])}`),
	J('^互容环含 (\\S+)$', (m, t)=>`レセプションの環に${t(m[1])}が入る`),
	B('^(?:第(\\d+)宫题主星|盘主胜利星) = (\\S+)$', (m, t)=>(m[1] ? `Almuten of house ${m[1]}: ${t(m[2])}` : `Almuten of the chart: ${t(m[2])}`), (m, t)=>(m[1] ? `第${m[1]}ハウスのアルムーテンが${t(m[2])}` : `チャートのアルムーテンが${t(m[2])}`)),
	B('^分布·(\\S+) (严格最多|[>≥<≤=]\\d+)\\((十星|七政)\\)$', (m, t)=>`Distribution, ${t(m[1])}: ${m[2] === '严格最多' ? 'the most planets' : m[2]} (${m[3] === '十星' ? 'ten' : 'seven'} planets counted)`, (m, t)=>`${t(m[1])}の星の数：${m[2] === '严格最多' ? '単独で最多' : m[2]}（${m[3] === '十星' ? '10' : '7'}天体で数える）`),
	B('^气质·(\\S+) (主导|[>≥<≤=]\\d+)$', (m, t, i)=>`Temperament: ${pick(HUMOUR, m[1], i)}${m[2] === '主导' ? ' dominant' : ` ${m[2]}`}`, (m, t, i)=>`気質：${pick(HUMOUR, m[1], i)}${m[2] === '主导' ? 'が優勢' : ` ${m[2]}`}`),
	B('^(\\S+) 偶然尊贵(全盘最高|[>≥<≤=]-?\\d+分)$', (m, t)=>`${t(m[1])}: accidental dignity ${m[2] === '全盘最高' ? 'highest in the chart' : m[2].replace('分', '')}`, (m, t)=>`${t(m[1])}のアクシデンタル・ディグニティ：${m[2] === '全盘最高' ? '全体で最高' : m[2].replace('分', '点')}`),
	B('^压制 (\\S+) 凌 (\\S+?)(?:·(\\S+))?$', (m, t, i)=>`Overcoming: ${any(m[1], i, t)} over ${any(m[2], i, t)}${m[3] ? ` by ${pick(WAY, m[3], i)}` : ''}`, (m, t, i)=>`オーバーカミング：${any(m[1], i, t)}が${any(m[2], i, t)}を抑える${m[3] ? `（${pick(WAY, m[3], i)}）` : ''}`),
	B('^(持矛护卫|度数围攻)(?:·(\\S+))?$', (m, t)=>`${m[1] === '持矛护卫' ? 'Doryphory (spear-bearing)' : 'Besieging by degree'}${m[2] ? `: ${t(m[2])}` : ''}`, (m, t)=>`${m[1] === '持矛护卫' ? 'ドリュフォリア（護衛）' : '度数による包囲'}${m[2] ? `：${t(m[2])}` : ''}`),
	B('^显赫度 (?:(显赫|显著|平凡|暗晦)|([>≥<≤=][\\d.]+)分)$', (m, t, i)=>`Eminence: ${m[1] ? BAND[m[1]][i] : m[2]}`, (m, t, i)=>`卓越度：${m[1] ? BAND[m[1]][i] : m[2]}`),
	B('^(\\S+) (反?)映点 合 (.+?)\\((orb .+)\\)$', (m, t, i)=>`${t(m[1])} ${m[2] ? 'contra-antiscion' : 'antiscion'} conjunct ${pt(m[3], i, t)} (${tail(m[4], i)})`, (m, t, i)=>`${t(m[1])}の${m[2] ? 'コントラアンティシア' : 'アンティシア'}が${pt(m[3], i, t)}と合（${tail(m[4], i)}）`),
	B('^恒星 (.+?) 合 (.+?)\\((orb .+)\\)$', (m, t, i)=>`Fixed star ${m[1]} conjunct ${pt(m[2], i, t)} (${tail(m[3], i)})`, (m, t, i)=>`恒星${m[1]}が${pt(m[2], i, t)}と合（${tail(m[3], i)}）`),
	B('^值(日|时)星 = (\\S+)$', (m, t)=>`${m[1] === '日' ? 'Day' : 'Hour'} ruler: ${t(m[2])}`, (m, t)=>`${m[1] === '日' ? '日' : '時'}の支配星が${t(m[2])}`),
	B('^(生命主|寿主星|占控星|家主星|盘主星)\\((托|卡|多)法\\) = (.+)$', (m, t, i)=>`${LIFE[m[1]][i]} (${WHO[m[2]][i]}): ${pt(m[3], i, t)}`, (m, t, i)=>`${LIFE[m[1]][i]}（${WHO[m[2]][i]}の方式）が${pt(m[3], i, t)}`),
	B('^生命主受克\\((托|卡|多)法\\)$', (m, t, i)=>`Hyleg afflicted (${WHO[m[1]][i]})`, (m, t, i)=>`ハイレグの損傷（${WHO[m[1]][i]}の方式）`),
	B('^第(\\d+)宫宫头 距座界 ≤([\\d.]+)°$', (m)=>`House ${m[1]} cusp within ${m[2]}° of a sign boundary`, (m)=>`第${m[1]}ハウスのカスプがサインの境界から${m[2]}°以内`),
	B('^第(\\d+)宫宫头 在 (\\S+)$', (m, t)=>`House ${m[1]} cusp in ${signs(m[2], t, ' or ')}`, (m, t)=>`第${m[1]}ハウスのカスプが${signs(m[2], t, '・')}にある`),
	// 读数
	B('^(\\S+?)在(\\S+)座 (\\d+°\\S*)$', (m, t)=>`${t(m[1])} ${m[3]} ${t(m[2])}`, (m, t)=>`${t(m[1])}が${t(m[2])}${m[3]}にある`),
	B('^(太阳|月亮|.星|天王星|海王星|冥王星|[南北]交点)((?:黄|赤|方位|地平|视)[一-鿿]+) (-?[\\d.°′″]+)(（一天）)?$', (m, t)=>`${t(m[1])} ${t(m[2]).toLowerCase()} ${m[3]}${m[4] ? ' a day' : ''}`, (m, t)=>`${t(m[1])}の${t(m[2])} ${m[3]}${m[4] ? '/日' : ''}`),
	B('^一天走 (\\S+)$', (m)=>`${m[1]} a day`, (m)=>`1日に${m[1]}進む`),
	B('^(\\S+?)与(\\S+?)相距 (\\S+)$', (m, t)=>`${t(m[1])} and ${t(m[2])} are ${m[3]} apart`, (m, t)=>`${t(m[1])}と${t(m[2])}の角距離 ${m[3]}`),
	B('^离 ([\\d.]+)° 差 (\\S+)$', (m)=>`${m[2]} from an exact ${m[1]}°`, (m)=>`${m[1]}°まであと${m[2]}`),
	B('^(入相位|出相位)$', (m, t, i)=>MOTION[m[1]][i], (m, t, i)=>MOTION[m[1]][i]),
	B('^(\\S+?)在第 (\\d+) 宫$', (m, t)=>`${t(m[1])} in house ${m[2]}`, (m, t)=>`${t(m[1])}が第${m[2]}ハウスにある`),
	B('^它的喜乐宫是第 (\\d+) 宫$', (m)=>`its house of joy is house ${m[1]}`, (m)=>`ジョイのハウスは第${m[1]}ハウス`),
	B('^(\\S+?)不在(\\S+?)的尊贵处$', (m, t)=>`${t(m[1])} in none of ${t(m[2])}'s dignities`, (m, t)=>`${t(m[1])}は${t(m[2])}の品位にない`),
	B('^(\\S+?)在(\\S+?)的((?:庙|旺|昼三分|夜三分|共管三分|三分|界|面|陷|弱|宫|位|、)+)$', (m, t, i)=>`${t(m[1])} in ${t(m[2])}'s ${lv(m[3], i)}`, (m, t, i)=>`${t(m[1])}は${t(m[2])}の${lv(m[3], i)}にある`),
	B('^归(\\S+)管$', (m, t)=>`ruled by ${t(m[1])}`, (m, t)=>`支配星は${t(m[1])}`),
	B('^(\\S+)没有本质尊贵$', (m, t)=>`${t(m[1])} has no essential dignity`, (m, t)=>`${t(m[1])}にエッセンシャル・ディグニティなし`),
	B('^(\\S+)处于(\\S+)$', (m, t, i)=>`${t(m[1])} in ${lv(m[2], i)}`, (m, t, i)=>`${t(m[1])}は${lv(m[2], i)}にある`),
	B('^(\\S+)前面是(\\S+)$', (m, t)=>`${t(m[2])} ahead of ${t(m[1])}`, (m, t)=>`${t(m[1])}の前に${t(m[2])}`),
	B('^后面是(\\S+)$', (m, t)=>`${t(m[1])} behind`, (m, t)=>`後ろに${t(m[1])}`),
	B('^(\\S+)离这一点 (\\S+)$', (m, t)=>`${t(m[1])} is ${m[2]} from the point`, (m, t)=>`${t(m[1])}とこの点の角距離 ${m[2]}`),
	B('^(这一点的)?赤纬 (\\S+)$', (m)=>`${m[1] ? 'the point\'s declination' : 'declination'} ${m[2]}`, (m)=>`${m[1] ? 'この点の' : ''}赤緯 ${m[2]}`),
	B('^当地时间 (\\S+)$', (m)=>`local time ${m[1]}`, (m)=>`現地時刻 ${m[1]}`),
	B('^这一刻没有出现$', ()=>'not present', ()=>'該当なし'),
	B('^(\\S+)把光从(\\S+)传给(\\S+)$', (m, t)=>`${t(m[1])} carries light from ${t(m[2])} to ${t(m[3])}`, (m, t)=>`${t(m[1])}が${t(m[2])}の光を${t(m[3])}へ運ぶ`),
	B('^(\\S+)收住(\\S+)和(\\S+)的光$', (m, t)=>`${t(m[1])} collects the light of ${t(m[2])} and ${t(m[3])}`, (m, t)=>`${t(m[1])}が${t(m[2])}と${t(m[3])}の光を集める`),
	B('^(\\S+)抢在(\\S+)前面会了(\\S+)$', (m, t)=>`${t(m[1])} reaches ${t(m[3])} before ${t(m[2])} does`, (m, t)=>`${t(m[1])}が${t(m[2])}より先に${t(m[3])}と会う`),
	B('^(\\S+)要会(\\S+)，(\\S+)先会了(\\S+)$', (m, t)=>`${t(m[1])} moves toward ${t(m[2])}, but ${t(m[3])} meets ${t(m[4])} first`, (m, t)=>`${t(m[1])}が${t(m[2])}に会う前に、${t(m[3])}が${t(m[4])}と会う`),
	B('^(\\S+)快要会上(\\S+)，却停住了$', (m, t)=>`${t(m[1])} was about to reach ${t(m[2])} and turned back`, (m, t)=>`${t(m[1])}が${t(m[2])}に会う直前で止まる`),
	B('^(\\S+)和(\\S+)互相看不见$', (m, t)=>`${t(m[1])} and ${t(m[2])} in aversion`, (m, t)=>`${t(m[1])}と${t(m[2])}は互いに見えない`),
	B('^(\\S+)在(\\S+)附近$', (m, t)=>`${t(m[1])} near ${HAN.test(m[2]) ? t(m[2]) : m[2]}`, (m, t)=>`${t(m[1])}が${HAN.test(m[2]) ? t(m[2]) : m[2]}の近く`),
	B('^(\\S+)空亡$', (m, t)=>`${t(m[1])} void of course`, (m, t)=>`${t(m[1])}がボイド`),
	B('^(\\S+)的西没一侧最近的是(\\S+)$', (m, t)=>`${t(m[2])} is nearest on the setting side of ${t(m[1])}`, (m, t)=>`${t(m[1])}の西側で最も近いのは${t(m[2])}`),
	B('^东升一侧最近的是(\\S+)$', (m, t)=>`${t(m[1])} is nearest on the rising side`, (m, t)=>`東側で最も近いのは${t(m[1])}`),
	B('^(\\S+)不得时$', (m, t)=>`${t(m[1])} not in Hayyiz`, (m, t)=>`${t(m[1])}はハイズでない`),
	B('^第 (\\d+) 月站$', (m)=>`lunar mansion ${m[1]}`, (m)=>`第${m[1]}月宿`),
	B('^(单度主|十度分主|旬主)是(\\S+)$', (m, t)=>`${{ 单度主: 'monomoiria', 十度分主: 'darijan', 旬主: 'decan' }[m[1]]} ruler ${t(m[2])}`, (m, t)=>`${{ 单度主: 'モノモイリア', 十度分主: 'ダリジャン', 旬主: 'デカン' }[m[1]]}の主星は${t(m[2])}`),
	B('^这一度是(\\S+?)度?$', (m, t, i)=>`in ${pick(DEG, /度$/.test(m[1]) ? m[1] : `${m[1]}度`, i)}`, (m, t, i)=>`${pick(DEG, /度$/.test(m[1]) ? m[1] : `${m[1]}度`, i)}`),
	B('^(\\S+)在第 (\\d+) 旬$', (m, t)=>`${t(m[1])} in decan ${m[2]}`, (m, t)=>`${t(m[1])}が第${m[2]}デカンにある`),
	B('^交点一侧只有(?!两颗)(\\S+)$', (m, t)=>`only ${t(m[1])} on one side of the nodes`, (m, t)=>`ノードの片側に${t(m[1])}だけ`),
	B('^七颗星都在交点同一侧$', ()=>'all seven planets on one side of the nodes', ()=>'7天体すべてがノードの片側'),
	B('^交点一侧只有两颗互相联结的星$', ()=>'only two linked planets on one side of the nodes', ()=>'ノードの片側に結びついた2星だけ'),
	B('^交点两侧都有好几颗星$', ()=>'several planets on both sides of the nodes', ()=>'ノードの両側に複数の星'),
	B('^只有月亮在地平线上$', ()=>'only the Moon above the horizon', ()=>'地平線の上は月だけ'),
	B('^地平线上不止月亮$', ()=>'the Moon is not alone above the horizon', ()=>'地平線の上は月だけではない'),
	B('^没有(这种联结|终极主宰|互容环|后天凶星|生命主|寿主星)$', (m)=>({ 这种联结: 'no such link', 终极主宰: 'no final dispositor', 互容环: 'no reception loop', 后天凶星: 'no accidental malefic', 生命主: 'no hyleg', 寿主星: 'no alcocoden' })[m[1]], (m)=>({ 这种联结: '該当する結びつきなし', 终极主宰: 'ファイナル・ディスポジターなし', 互容环: 'レセプションの環なし', 后天凶星: '後天の凶星なし', 生命主: 'ハイレグなし', 寿主星: 'アルココーデンなし' })[m[1]]),
	B('^(\\S+)和(\\S+)成 (\\d+)·(\\d+) 联结$', (m, t)=>`${t(m[1])} and ${t(m[2])} link houses ${m[3]} and ${m[4]}`, (m, t)=>`${t(m[1])}と${t(m[2])}が第${m[3]}・第${m[4]}ハウスを結ぶ`),
	B('^木星(不算)?强吉$', (m)=>`Jupiter ${m[1] ? 'not ' : ''}strong`, (m)=>`木星は${m[1] ? '力強くない' : '力強い'}`),
	B('^照到 (\\d+) 颗星$', (m)=>`lighting ${m[1]} planets`, (m)=>`${m[1]}星を照らす`),
	B('^(终极主宰|后天凶星|寿主星|家主星|盘主星|生命主)是(\\S+)$', (m, t, i)=>`${{ 终极主宰: 'final dispositor', 后天凶星: 'accidental malefic', ...{ 寿主星: 'alcocoden', 家主星: 'oikodespotes', 盘主星: 'kurios', 生命主: 'hyleg' } }[m[1]]}: ${m[2].split('、').map((x)=>pt(x, i, t)).join(', ')}`, (m, t, i)=>`${{ 终极主宰: 'ファイナル・ディスポジター', 后天凶星: '後天の凶星' }[m[1]] || LIFE[m[1]][i]}：${m[2].split('、').map((x)=>pt(x, i, t)).join('、')}`),
	B('^生命主受到克伤$', ()=>'hyleg afflicted', ()=>'ハイレグが損傷'),
	B('^互容环：(\\S+)$', (m, t)=>`reception loop: ${m[1].split('、').map(t).join(', ')}`, (m, t)=>`レセプションの環：${m[1].split('、').map(t).join('、')}`),
	B('^整张盘最有力的是(\\S+)$', (m, t)=>`almuten of the chart: ${t(m[1])}`, (m, t)=>`チャートのアルムーテン：${t(m[1])}`),
	B('^第 (\\d+) 宫最有力的是(\\S+)$', (m, t)=>`almuten of house ${m[1]}: ${t(m[2])}`, (m, t)=>`第${m[1]}ハウスのアルムーテン：${t(m[2])}`),
	B('^(-?\\d+) 分$', (m)=>`score ${m[1]}`, (m)=>`${m[1]}点`),
	B('^显赫分 ([\\d.]+)$', (m)=>`eminence ${m[1]} of 10`, (m)=>`卓越度 ${m[1]}/10`),
	B('^(显赫|显著|平凡|暗晦)$', (m, t, i)=>BAND[m[1]][i], (m, t, i)=>BAND[m[1]][i]),
	B('^(胆汁|抑郁|多血|黏液|热|冷|干|湿) (-?[\\d.]+)$', (m, t, i)=>`${HUMOUR[m[1]][i]} ${m[2]}`, (m, t, i)=>`${HUMOUR[m[1]][i]} ${m[2]}`),
	B('^(\\S+)偶然尊贵 (-?\\d+) 分$', (m, t)=>`${t(m[1])}: accidental dignity ${m[2]}`, (m, t)=>`${t(m[1])}のアクシデンタル・ディグニティ ${m[2]}点`),
	B('^(\\S+)压着(\\S+)（(\\S+)）$', (m, t, i)=>`${t(m[1])} overcomes ${t(m[2])} by ${pick(WAY, m[3], i)}`, (m, t, i)=>`${t(m[1])}が${t(m[2])}を抑える（${pick(WAY, m[3], i)}）`),
	B('^(\\S+)护卫(\\S+)$', (m, t)=>`${t(m[1])} attends ${t(m[2])}`, (m, t)=>`${t(m[1])}が${t(m[2])}を護衛する`),
	B('^(\\S+)被(\\S+)和(\\S+)夹住$', (m, t)=>`${t(m[1])} enclosed by ${t(m[2])} and ${t(m[3])}`, (m, t)=>`${t(m[1])}が${t(m[2])}と${t(m[3])}に挟まれる`),
	B('^映点在 (\\S+)$', (m)=>`antiscion at ${m[1]}`, (m)=>`アンティシアは${m[1]}`),
	B('^离目标 (\\S+)$', (m)=>`${m[1]} from the target`, (m)=>`目標まで${m[1]}`),
	B('^(这一天|这会儿)(不?)是(\\S+)([日时])$', (m, t)=>`${m[1] === '这一天' ? 'the day' : 'the hour'} is ${m[2] ? 'not ' : ''}ruled by ${t(m[3])}`, (m, t)=>`${m[1] === '这一天' ? 'この日' : 'この時'}の支配星は${t(m[3])}${m[2] ? 'ではない' : ''}`),
];
