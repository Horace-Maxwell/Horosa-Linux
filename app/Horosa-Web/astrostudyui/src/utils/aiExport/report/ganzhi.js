// 干支小工具:五行、阴阳、十神、六亲、生克、旬、遁干、旬空。
export const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
export const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const EL = {};
[['木', '甲乙寅卯'], ['火', '丙丁巳午'], ['土', '戊己辰戌丑未'], ['金', '庚辛申酉'], ['水', '壬癸亥子']].forEach(([e, s])=>s.split('').forEach((c)=>{ EL[c] = e; }));
export const elementOf = (c)=>EL[`${c || ''}`.charAt(0)] || '';
const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
// 地支本气
export const ZHI_MAIN_GAN = { 子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬' };
// 日干寄宫
export const GAN_HOME = { 甲: '寅', 乙: '辰', 丙: '巳', 丁: '未', 戊: '巳', 己: '未', 庚: '申', 辛: '戌', 壬: '亥', 癸: '丑' };
const yang = (g)=>GAN.indexOf(g) % 2 === 0;

// 甲对乙:乙是甲的什么(生我 / 我生 / 克我 / 我克 / 同我)
export function relationOf(a, b){
	const x = elementOf(a) || a;
	const y = elementOf(b) || b;
	if(!x || !y){ return ''; }
	if(x === y){ return '同我'; }
	if(SHENG[y] === x){ return '生我'; }
	if(SHENG[x] === y){ return '我生'; }
	if(KE[y] === x){ return '克我'; }
	return KE[x] === y ? '我克' : '';
}
// 日干为主,另一干的十神(全称)
export function tenGod(dayGan, gan){
	const r = relationOf(dayGan, gan);
	if(!r || GAN.indexOf(dayGan) < 0 || GAN.indexOf(gan) < 0){ return ''; }
	const same = yang(dayGan) === yang(gan);
	return { 同我: ['比肩', '劫财'], 我生: ['食神', '伤官'], 我克: ['偏财', '正财'], 克我: ['七杀', '正官'], 生我: ['偏印', '正印'] }[r][same ? 0 : 1];
}
export const tenGodOfZhi = (dayGan, zhi)=>tenGod(dayGan, ZHI_MAIN_GAN[zhi] || '');
// 十神简称 → 全称(软件里四柱板用简称)
export const TEN_GOD_FULL = { 比: '比肩', 劫: '劫财', 食: '食神', 伤: '伤官', 才: '偏财', 财: '正财', 杀: '七杀', 官: '正官', 枭: '偏印', 印: '正印', 日元: '日主' };
// 六亲(六壬 / 六爻):日干为我
export const liuQin = (dayGan, c)=>({ 同我: '兄弟', 我生: '子孙', 我克: '妻财', 克我: '官鬼', 生我: '父母' })[relationOf(dayGan, c)] || '';
// 上下两神的生克
export function upDown(up, down){
	return { 同我: '比和', 我生: '上生下', 我克: '上克下', 克我: '下克上', 生我: '下生上' }[relationOf(up, down)] || '';
}
// 干支所在旬:旬首、旬空两支、本旬支 → 遁干
export function xunOf(ganzhi){
	const g = GAN.indexOf(`${ganzhi || ''}`.charAt(0));
	const z = ZHI.indexOf(`${ganzhi || ''}`.charAt(1));
	if(g < 0 || z < 0){ return null; }
	const headZ = (z - g + 12) % 12;
	const dun = {};
	GAN.forEach((gan, i)=>{ dun[ZHI[(headZ + i) % 12]] = gan; });
	return { head: `甲${ZHI[headZ]}`, kong: [ZHI[(headZ + 10) % 12], ZHI[(headZ + 11) % 12]], dun };
}
export function gzIndex(ganzhi){
	const g = GAN.indexOf(`${ganzhi || ''}`.charAt(0));
	const z = ZHI.indexOf(`${ganzhi || ''}`.charAt(1));
	if(g < 0 || z < 0){ return -1; }
	for(let i = 0; i < 60; i += 1){ if(i % 10 === g && i % 12 === z){ return i; } }
	return -1;
}
export const gzOfIndex = (i)=>{ const n = ((i % 60) + 60) % 60; return `${GAN[n % 10]}${ZHI[n % 12]}`; };
export const yearGanzhi = (year)=>gzOfIndex(year - 4);

// 干支的拼音(英文报告里跟在汉字后面)
const PY = { 甲: 'Jia', 乙: 'Yi', 丙: 'Bing', 丁: 'Ding', 戊: 'Wu', 己: 'Ji', 庚: 'Geng', 辛: 'Xin', 壬: 'Ren', 癸: 'Gui',
	子: 'Zi', 丑: 'Chou', 寅: 'Yin', 卯: 'Mao', 辰: 'Chen', 巳: 'Si', 午: 'Wu', 未: 'Wei', 申: 'Shen', 酉: 'You', 戌: 'Xu', 亥: 'Hai' };
export const pinyinOf = (v)=>`${v || ''}`.split('').map((c)=>PY[c] || c).join(' ');
