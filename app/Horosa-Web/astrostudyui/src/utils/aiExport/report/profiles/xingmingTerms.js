// 姓名学报告的译法。日文用姓名判断的通行叫法(天格 / 人格 / 地格 / 外格 / 総格)。
const group = (p, o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`${p}·${k}`]: o[k] }), {});
const G = { 天格: ['Heavenly Grid', '天格'], 人格: ['Personality Grid', '人格'], 地格: ['Earthly Grid', '地格'], 外格: ['Outer Grid', '外格'], 总格: ['Total Grid', '総格'] };
export const XINGMING_TERMS = {
	姓名学: ['Name Analysis (Five Grids)', '姓名判断'], 姓名与笔画: ['Name and Stroke Counts', '氏名と画数'], 五格与八十一数理: ['Five Grids and the 81 Numbers', '五格と八十一数理'], 三才配置: ['Three Talents', '三才配置'], 候选名比较: ['Candidate Names Compared', '候補名の比較'],
	...G, ...Object.keys(G).reduce((a, k)=>({ ...a, [`${k}依据`]: [`${G[k][0]} Source`, `${G[k][1]}の根拠`] }), {}),
	姓名: ['Name', '氏名'], 姓: ['Surname', '姓'], 名: ['Given Name', '名'], ...group('位', { 姓: ['Surname', '姓'], 名: ['Given', '名'] }), 位: ['Position', '位置'], 字: ['Character', '字'], 康熙字形: ['Kangxi Form', '康熙字形'], 部首: ['Radical', '部首'], 部首画: ['Radical Strokes', '部首画'], 余画: ['Other Strokes', '部内画'], 笔画: ['Strokes', '画数'], 备注: ['Note', '備考'], 可选字形: ['Other Forms', 'ほかの字形'], 查不到笔画的字: ['Characters without stroke data', '画数の分からない字'],
	...group('性别', { 男: ['Male', '男'], 女: ['Female', '女'], 未定: ['Not specified', '未定'] }), ...group('姓式', { 单姓: ['one character', '一字姓'], 按单姓: ['read as one character', '一字姓として'], 手动指定姓: ['set by hand', '手動指定'], 复姓: ['two characters', '複姓'], '《百家姓》复姓': ['two characters', '複姓'] }),
	格: ['Grid', '格'], 数: ['Number', '数'], 取数: ['Made of', '内訳'], 五行: ['Element', '五行'], 吉凶: ['Verdict', '吉凶'], 数理: ['Meaning of the Number', '数理'], 特别数: ['Special Number', '特別数'], 不论吉凶: ['not judged', '吉凶を見ない'], 吉凶参半: ['Mixed', '吉凶相半ば'],
	吉: ['Good', '吉'], 平: ['Neutral', '平'], 凶: ['Bad', '凶'], 大凶: ['Very bad', '大凶'], 短命数: ['short-life number', '短命数'], 破坏数: ['destruction number', '破壊数'], 头领数: ['Leader number', '頭領数'],
	人地外总四格: ['Four Judged Grids', '人・地・外・総の四格'], 四格全吉: ['all four good', '四格すべて吉'], '单姓单名，外格恒为 2': ['always 2 for a one-plus-one name', '一字姓・一字名では常に2'], '男命吉，女命大凶': ['good for men, very bad for women', '男は吉、女は大凶'], '男命吉，女命大凶；性别未定，按男命判': ['good for men, very bad for women; sex not specified, judged as for men', '男は吉、女は大凶。性別未定のため男として判断'],
	吉凶数表明列: ['listed in the table of good and bad numbers', '吉凶数表に明記'], '吉凶数表未列，按简表与逐数详解归纳': ['not in the table; drawn from the short list and the number-by-number commentary', '吉凶数表になし。簡表と各数の詳解による'],
	天格五行: ['Heaven', '天格の五行'], 人格五行: ['Personality', '人格の五行'], 地格五行: ['Earth', '地格の五行'], 看什么: ['Aspect', '見る点'], 关系: ['Relation', '関係'], 断语: ['Judgment', '判断'], 原书页码: ['Page', '原書の頁'], 人格对天格: ['Personality to Heaven', '人格と天格'], 人格对地格: ['Personality to Earth', '人格と地格'], 整体: ['Overall', '全体'], 附注: ['Also', '付記'], 三字配置: ['This Triple', '三字の配置'],
	天与人: ['Heaven and Personality', '天と人'], 人与地: ['Personality and Earth', '人と地'], 合看: ['Together', '総合'], 无法剖象: ['cannot be analyzed', '判断できません'],
	'笔画：康熙字典笔画，部首按本字，一至十按数值，简体先换繁体再数。': ['Strokes: Kangxi Dictionary counts. Radicals are counted in their full form, the characters for one to ten count as their value, and simplified characters are first turned into traditional ones.', '画数：康熙字典の画数。部首は本字の形で数え、一から十は数の値とし、簡体字は繁体字に直してから数える。'],
	'五格：天格为姓的笔画和，人格为姓末字加名首字，地格为名的笔画和，总格为姓名笔画和，外格为总格减人格；单姓、单名各加假数 1。': ['Grids: Heavenly = surname strokes. Personality = last surname character + first given-name character. Earthly = given-name strokes. Total = whole name. Outer = Total − Personality. A one-character surname or given name adds 1.', '五格：天格は姓の画数の和、人格は姓の末字と名の頭字の和、地格は名の画数の和、総格は姓名の画数の和、外格は総格から人格を引いた数。一字姓・一字名にはそれぞれ仮数1を加える。'],
	数理依据: ['Numbers from', '数理の典拠'], 三才依据: ['Three Talents from', '三才の典拠'], 轻重: ['Weight', '重み'], '数理为主，三才为辅': ['numbers first, Three Talents second', '数理が主、三才は従'], '人之卷 第 142–155 页': ['Volume of Man, pp. 142–155', '人の巻 142–155頁'], '第 42–53、198–223 页': ['pp. 42–53, 198–223', '42–53頁、198–223頁'],
	数理释义: ['Number Meanings', '数理の意味'], '概括，非原文': ['summaries, not quotations', '要約で、原文ではない'],
	'《最新姓名学》': ['Kumazaki, Saishin Seimeigaku (1939)', '熊崎健翁『最新姓名学』（1939年）'], '《熊崎式姓名学大奥義》': ['Kumazaki, Kumazaki-shiki Seimeigaku Dai-Ōgi (1931)', '熊崎健翁『熊崎式姓名学大奥義』（1931年）'],
};
export const XINGMING_PATTERNS = [
	[/^第 ([\d–]+) 页$/, (m)=>m[1], (m)=>`${m[1]}頁`],
	[/^字数·(\d+)$/, (m)=>(m[1] === '1' ? 'one character' : `${m[1]} characters`), (m)=>`${m[1]}字`],
	[/^折为·(\d+)$/, (m)=>`(read as ${m[1]})`, (m)=>`（${m[1]}と見る）`],
	[/^手填·(\d+|—)$/, (m)=>`set by hand (Kangxi ${m[1]})`, (m)=>`手入力（康熙 ${m[1]}）`],
	[/^不吉·(.+)$/, (m)=>`not good: ${m[1].split('、').map((k)=>(G[k] || [k])[0].replace(/ Grid$/, '')).join(', ')}`, (m)=>`吉でない格：${m[1].split('、').map((k)=>(G[k] || [k, k])[1]).join('・')}`],
];
export const xingmingZh = (s)=>{
	const m = s.match(/^(位|性别|姓式|折为|手填|不吉|字数)·(.+)$/);
	if(!m){ return s; }
	return { 折为: `（折为 ${m[2]}）`, 手填: `手填（康熙 ${m[2]}）`, 不吉: `不吉的是${m[2]}`, 字数: `${m[2]} 字` }[m[1]] || m[2];
};
