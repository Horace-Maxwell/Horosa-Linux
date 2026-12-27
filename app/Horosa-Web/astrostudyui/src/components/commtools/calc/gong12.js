// 十二串宫落星:以太岁(一个支,或一个干按它所通的支)为第一位,往后数到要看的那个干支,是第几位就是第几颗星。
export const ZHI12 = '子丑寅卯辰巳午未申酉戌亥'.split('');
export const GAN10 = '甲乙丙丁戊己庚辛壬癸'.split('');
// 天干所通的地支(与计算服务同一张表)
export const GAN_TONG_ZHI = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '戌', 己: '丑', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
export function branchOf(ch){ return GAN_TONG_ZHI[ch] || ch; }
export function starIndex(base, ch){
	const a = ZHI12.indexOf(branchOf(base)), b = ZHI12.indexOf(branchOf(ch));
	return a < 0 || b < 0 ? -1 : (b - a + 12) % 12;
}
