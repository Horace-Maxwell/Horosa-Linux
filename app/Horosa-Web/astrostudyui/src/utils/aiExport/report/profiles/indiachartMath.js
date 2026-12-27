// 印度占星的几样定式换算:二十七宿、分盘落座、八分点、行星照位、由 KP 六级细分反推黄经。与计算引擎同一套规则。
export const SIGN_ZH = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
// 大运主星的次序与年数(Vimshottari)
export const VIM_ORDER = ['计都', '金星', '太阳', '月亮', '火星', '罗睺', '木星', '土星', '水星'];
export const VIM_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const NAK = [['Ashwini', '娄', 'アシュヴィニー'], ['Bharani', '胃', 'バラニー'], ['Krittika', '昴', 'クリッティカー'], ['Rohini', '毕', 'ローヒニー'], ['Mrigashira', '觜', 'ムリガシラー'], ['Ardra', '参', 'アールドラー'], ['Punarvasu', '井', 'プナルヴァス'], ['Pushya', '鬼', 'プシュヤ'], ['Ashlesha', '柳', 'アーシュレーシャー'], ['Magha', '星', 'マガー'], ['Purva Phalguni', '张', 'プールヴァ・パールグニー'], ['Uttara Phalguni', '翼', 'ウッタラ・パールグニー'], ['Hasta', '轸', 'ハスタ'], ['Chitra', '角', 'チトラー'], ['Swati', '亢', 'スヴァーティー'], ['Vishakha', '氐', 'ヴィシャーカー'], ['Anuradha', '房', 'アヌラーダー'], ['Jyeshtha', '心', 'ジェーシュター'], ['Mula', '尾', 'ムーラ'], ['Purva Ashadha', '箕', 'プールヴァ・アーシャーダー'], ['Uttara Ashadha', '斗', 'ウッタラ・アーシャーダー'], ['Shravana', '女', 'シュラヴァナ'], ['Dhanishta', '虚', 'ダニシュター'], ['Shatabhisha', '危', 'シャタビシャー'], ['Purva Bhadrapada', '室', 'プールヴァ・バードラパダー'], ['Uttara Bhadrapada', '壁', 'ウッタラ・バードラパダー'], ['Revati', '奎', 'レーヴァティー']];
export const NAKSHATRAS = NAK.map(([name, zh, ja], i)=>({ name, zh, ja, lord: VIM_ORDER[i % 9] }));

// ── 分盘落座(标准 Parashara 算法)。lon = 恒星黄经
const start3 = (s, a, b, c)=>[a, b, c][s % 3];   // 活动座、固定座、双体座各自的起座
export function vargaSign(lon, n){
	const v = ((lon % 360) + 360) % 360;
	const s = Math.floor(v / 30);
	const d = v - s * 30;
	const k = Math.min(n - 1, Math.floor(d * n / 30 + 1e-9));
	const odd = s % 2 === 0;
	const to = (x)=>((x % 12) + 12) % 12;
	switch(n){
	case 1: return s;
	case 2: return odd === (d < 15) ? 4 : 3;
	case 3: return to(s + k * 4);
	case 4: return to(s + k * 3);
	case 5: case 40: return to((odd ? 0 : 6) + k);
	case 7: return to(s + (odd ? 0 : 6) + k);
	case 9: case 27: return to(s * n + k);
	case 10: return to(s + (odd ? 0 : 8) + k);
	case 11: case 16: case 45: return to(start3(s, 0, 4, 8) + k);
	case 12: case 60: return to(s + k);
	case 20: return to(start3(s, 0, 8, 4) + k);
	case 24: return to((odd ? 4 : 3) + k);
	case 30: { const at = (odd ? [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]] : [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]]).find((x)=>d < x[0]); return at ? at[1] : -1; }
	default: return -1;
	}
}

// ── 各曜八分点:从每个来源起数,落在这些宫得一点(a、b、c = 十、十一、十二宫)
const BINDU = {
	太阳: { 太阳: '124789ab', 月亮: '36ab', 火星: '124789ab', 水星: '3569abc', 木星: '569b', 金星: '67c', 土星: '124789ab', 上升: '346abc' },
	月亮: { 太阳: '3678ab', 月亮: '1367ab', 火星: '23569ab', 水星: '134578ab', 木星: '1478abc', 金星: '34579ab', 土星: '356b', 上升: '36ab' },
	火星: { 太阳: '356ab', 月亮: '36b', 火星: '12478ab', 水星: '356b', 木星: '6abc', 金星: '68bc', 土星: '14789ab', 上升: '136ab' },
	水星: { 太阳: '569bc', 月亮: '2468ab', 火星: '124789ab', 水星: '13569abc', 木星: '68bc', 金星: '1234589b', 土星: '124789ab', 上升: '12468ab' },
	木星: { 太阳: '1234789ab', 月亮: '2579b', 火星: '12478ab', 水星: '124569ab', 木星: '123478ab', 金星: '2569ab', 土星: '356c', 上升: '1245679ab' },
	金星: { 太阳: '8bc', 月亮: '1234589bc', 火星: '3569bc', 水星: '3569b', 木星: '589ab', 金星: '1234589ab', 土星: '34589ab', 上升: '1234589b' },
	土星: { 太阳: '12478ab', 月亮: '36b', 火星: '356abc', 水星: '689abc', 木星: '56bc', 金星: '6bc', 土星: '356b', 上升: '1346ab' },
};
export function ashtakavargaOf(signs){
	const out = {};
	Object.keys(BINDU).forEach((n)=>{
		const row = Array(12).fill(0);
		Object.keys(BINDU[n]).forEach((src)=>BINDU[n][src].split('').forEach((h)=>{ row[(signs[src] + parseInt(h, 16) - 1) % 12] += 1; }));
		out[n] = row;
	});
	return out;
}

// ── 行星照位:从所在宫起数照到的宫
const DRISHTI = { 火星: [4, 7, 8], 木星: [5, 7, 9], 土星: [3, 7, 10], 罗睺: [5, 7, 9], 计都: [5, 7, 9] };
export const drishtiHouses = (n, house)=>(DRISHTI[n] || [7]).map((k)=>((house + k - 2) % 12) + 1);

// ── KP 六级细分(宿主 → 子主 → …)反推黄经:每级按大运年数比例再切。sign = 已知的星座,取段中点
export function kpLongitude(lords, sign){
	const N = 40 / 3;
	for(let i = 0; i < 27; i += 1){
		if(NAKSHATRAS[i].lord !== lords[0]){ continue; }
		let from = i * N;
		let size = N;
		let at = i % 9;
		let ok = true;
		for(let n = 1; n < lords.length && ok; n += 1){
			let k = 0;
			while(k < 9 && VIM_ORDER[(at + k) % 9] !== lords[n]){ from += size * VIM_YEARS[(at + k) % 9] / 120; k += 1; }
			ok = k < 9;
			at = (at + k) % 9;
			size = size * VIM_YEARS[at] / 120;
		}
		const lon = from + size / 2;
		if(ok && Math.floor(lon / 30) === sign){ return lon; }
	}
	return NaN;
}
