// 符号牌面用的线描图案:没有公有领域牌图的牌组,牌面由这里的图案画成。全是器物、天象、草木、鸟兽,不画人。
// 每个图案画在 100 × 100 的方格里。s = 描线的路径,f = 填实的路径,c = 描线的圆 [x, y, r],d = 填实的圆。
const T = Math.PI / 180;
const n1 = (v)=>Math.round(v * 10) / 10;
const pt = (cx, cy, r, deg)=>`${n1(cx + r * Math.sin(deg * T))} ${n1(cy - r * Math.cos(deg * T))}`;

/** n 角星(外半径 R、内半径 r,第一角朝 from 度) */
export function star(cx, cy, R, r, n, from = 0){
	const a = [];
	for(let i = 0; i < n * 2; i++){ a.push(pt(cx, cy, i % 2 ? r : R, from + i * 180 / n)); }
	return `M${a.join('L')}Z`;
}
/** 一圈放射线 */
function rays(cx, cy, r0, r1, n, from = 0){
	let d = '';
	for(let i = 0; i < n; i++){ const deg = from + i * 360 / n; d += `M${pt(cx, cy, r0, deg)}L${pt(cx, cy, r1, deg)}`; }
	return d;
}
/** 一圈尖瓣 */
function petals(cx, cy, r0, r1, n, spread, from = 0){
	let d = '';
	for(let i = 0; i < n; i++){
		const deg = from + i * 360 / n;
		d += `M${pt(cx, cy, r0, deg - spread)}Q${pt(cx, cy, (r0 + r1) / 2, deg - spread * 0.9)} ${pt(cx, cy, r1, deg)}Q${pt(cx, cy, (r0 + r1) / 2, deg + spread * 0.9)} ${pt(cx, cy, r0, deg + spread)}`;
	}
	return d;
}
/** 沿一段枝条两侧的叶子 */
function leaves(points, len, side){
	return points.map(([x, y, deg])=>{
		const tip = pt(x, y, len, deg);
		return `M${x} ${y}Q${pt(x, y, len * 0.62, deg - 26 * side)} ${tip}Q${pt(x, y, len * 0.62, deg + 26 * side)} ${x} ${y}Z`;
	}).join('');
}
/** 椭圆花环上的叶子 */
function wreath(cx, cy, rx, ry, n, len){
	let d = '';
	for(let i = 0; i < n; i++){
		const a = i * 360 / n + 9;
		const x = cx + rx * Math.sin(a * T);
		const y = cy - ry * Math.cos(a * T);
		const up = a < 180 ? a - 58 : a + 58;
		[-24, 24].forEach((off)=>{
			const deg = up + off;
			d += `M${n1(x)} ${n1(y)}Q${pt(x, y, len * 0.6, deg - 24)} ${pt(x, y, len, deg)}Q${pt(x, y, len * 0.6, deg + 24)} ${n1(x)} ${n1(y)}`;
		});
	}
	return d;
}
const crescent = (cx, cy, r, open = 0.62)=>`M${n1(cx + r * 0.42)} ${n1(cy - r * 0.9)}A${r} ${r} 0 1 0 ${n1(cx + r * 0.42)} ${n1(cy + r * 0.9)}A${n1(r * 0.92)} ${n1(r * 0.92)} 0 0 1 ${n1(cx + r * open * 0.66)} ${n1(cy - r * 0.9)}Z`;
const INFINITY = (cx, cy, w, h)=>`M${cx} ${cy}C${cx - w * 0.3} ${cy - h} ${cx - w} ${cy - h} ${cx - w} ${cy}C${cx - w} ${cy + h} ${cx - w * 0.3} ${cy + h} ${cx} ${cy}C${cx + w * 0.3} ${cy - h} ${cx + w} ${cy - h} ${cx + w} ${cy}C${cx + w} ${cy + h} ${cx + w * 0.3} ${cy + h} ${cx} ${cy}Z`;
const CUP = 'M32 22H68C68 44 61 55 50 55C39 55 32 44 32 22ZM50 55V74M36 82C36 77 42 74 50 74C58 74 64 77 64 82ZM32 30H68';
const HEART = 'M50 82C20 62 14 44 20 31C27 17 44 20 50 35C56 20 73 17 80 31C86 44 80 62 50 82Z';
const TOWER = 'M36 90V40H64V90M30 40V28H38V34H46V28H54V34H62V28H70V40ZM44 90V76C44 70 56 70 56 76V90M50 48V60';
const HOUSE = 'M16 50L50 20L84 50M24 44V84H76V44M43 84V62H57V84M33 56H40V63H33ZM60 56H67V63H60ZM64 32V22H71V38';
const SCYTHE = 'M30 92L58 16M58 16C34 10 18 22 12 42C28 28 44 26 55 26M36 60L48 64';
const wave = (y)=>`M10 ${y}Q20 ${y - 10} 30 ${y}T50 ${y}T70 ${y}T90 ${y}`;
const SCALES = 'M50 14V86M34 88H66M18 28H82M18 28L8 56H28ZM82 28L72 56H92ZM8 56Q18 70 28 56M72 56Q82 70 92 56';
const CROWN = 'M20 72L14 32L34 50L50 22L66 50L86 32L80 72ZM20 80H80';
const LETTER = 'M14 28H86V76H14ZM14 28L50 56L86 28M14 76L40 49M86 76L60 49';
const RING2 = 'M38 40A20 20 0 1 0 38.1 40M62 40A20 20 0 1 0 62.1 40';

// ── 大牌二十二张 ──
const MAJOR = {
	the_fool: { s: ['M20 88L74 30', leaves([[30, 77, -50], [38, 68, 130]], 13, 1), 'M66 38C58 24 70 12 82 18C94 24 92 42 80 46C74 48 69 44 66 38ZM70 34C74 30 80 28 86 30M64 40L60 46M68 43L66 49'], c: [[24, 24, 8]], x: [rays(24, 24, 11, 16, 8)] },
	the_magician: { s: [INFINITY(50, 20, 24, 14), 'M50 34V88M44 40H56M44 82H56', star(26, 68, 9, 3.6, 5), 'M64 56H82C82 68 78 74 73 74C68 74 64 68 64 56ZM73 74V84M66 86H80'], c: [[26, 68, 13]] },
	high_priestess: { s: ['M18 22H34M20 22V84M32 22V84M16 84H36M66 22H82M68 22V84M80 22V84M64 84H84M36 30Q50 44 64 30M36 38Q50 52 64 38', crescent(50, 68, 12)], c: [[50, 20, 7]] },
	the_empress: { s: ['M50 16C66 22 76 22 80 20C82 50 72 74 50 88C28 74 18 50 20 20C24 22 34 22 50 16Z', 'M50 54V74M42 64H58'], c: [[50, 42, 12]] },
	the_emperor: { s: ['M50 40A22 22 0 1 0 50.1 40M28 62H72M50 40V62', 'M50 40V16M40 24H60', 'M26 34C12 30 10 12 24 12C34 12 34 26 25 25M74 34C88 30 90 12 76 12C66 12 66 26 75 25'] },
	the_hierophant: { s: ['M50 10V52M42 18H58M38 27H62M34 36H66', 'M26 88L62 52M74 88L38 52M26 88L34 88M26 80L32 86M74 88H66M74 80L68 86'], c: [[66, 48, 7], [34, 48, 7]] },
	the_lovers: { s: [star(50, 22, 12, 5, 8), RING2, 'M50 36V40'], x: [rays(50, 22, 14, 20, 8, 22.5)] },
	the_chariot: { s: ['M26 62V38C26 26 74 26 74 38V62ZM20 62H80M30 38H70', star(50, 14, 9, 4, 5), 'M50 44L58 52L50 60L42 52Z', rays(28, 76, 0, 12, 8), rays(72, 76, 0, 12, 8)], c: [[28, 76, 13], [72, 76, 13]] },
	strength: { s: [INFINITY(50, 13, 17, 9), petals(50, 60, 20, 33, 14, 13), 'M40 54Q43 50 46 54M54 54Q57 50 60 54M46 63H54L50 68ZM50 68V72M50 72Q45 77 40 73M50 72Q55 77 60 73'], c: [[50, 60, 19]] },
	the_hermit: { s: ['M36 34H64L68 78H32ZM30 78H70V86H30ZM40 34L50 20L60 34M50 20V12M44 10A6 6 0 0 1 56 10', star(50, 57, 13, 5.4, 6)] },
	wheel_of_fortune: { s: [rays(50, 50, 9, 34, 8), star(50, 50, 9, 4, 4), 'M50 8V12M50 88V92M8 50H12M88 50H92'], c: [[50, 50, 34], [50, 50, 28], [50, 50, 9]] },
	justice: { s: [SCALES, 'M44 20H56'], c: [] },
	hanged_man: { s: ['M18 88V20H82V88M18 34L32 20M82 34L68 20', 'M50 20V40', 'M50 40L64 64H36ZM50 64V84M41 74H59'], c: [] },
	death: { s: [SCYTHE, 'M76 54V92', petals(76, 46, 3, 12, 5, 34)], c: [[76, 46, 3]] },
	temperance: { s: ['M14 20H40C40 34 36 41 27 41C18 41 14 34 14 20ZM27 41V50M19 52H35', 'M60 56H86C86 70 82 77 73 77C64 77 60 70 60 56ZM73 77V86M65 88H81', 'M40 24C56 26 66 36 68 54M40 30C52 33 59 41 61 54'] },
	the_devil: { s: [star(50, 40, 30, 11.6, 5, 180), 'M26 78A6 6 0 1 0 38 78A6 6 0 1 0 26 78M36 78A6 6 0 1 0 48 78A6 6 0 1 0 36 78M52 78A6 6 0 1 0 64 78A6 6 0 1 0 52 78M62 78A6 6 0 1 0 74 78A6 6 0 1 0 62 78'], c: [[50, 40, 32]] },
	the_tower: { s: ['M36 90V44H62V90M32 44H66M38 44V38H44V44M54 44V38H60V44M44 90V78C44 72 54 72 54 78V90M46 54H52V62H46Z', 'M34 30L40 18L48 26L54 14L60 28L66 24L62 34Z', 'M88 10L72 34H80L64 56'], x: ['M20 40V48M26 60V68M78 62V70M72 76V84'] },
	the_star: { s: [star(50, 36, 26, 9, 8), star(16, 20, 6, 2.4, 6), star(84, 20, 6, 2.4, 6), star(14, 52, 6, 2.4, 6), star(86, 52, 6, 2.4, 6), wave(80), wave(91)] },
	the_moon: { s: [crescent(52, 30, 20), 'M14 90V62H28V90M12 62V55H17V58H21V55H25V58H30V62ZM72 90V62H86V90M70 62V55H75V58H79V55H83V58H88V62Z', 'M50 90C44 82 58 78 50 68'], x: ['M40 58V64M50 56V61M60 58V64'] },
	the_sun: { s: [petals(50, 50, 21, 42, 8, 9), rays(50, 50, 24, 38, 8, 22.5)], c: [[50, 50, 18], [50, 50, 13]] },
	judgement: { s: ['M12 62L62 34M16 70L70 48', 'M62 34C72 22 82 20 88 16C88 30 88 46 90 56C82 54 76 50 70 48M12 62A5 5 0 0 0 16 70', 'M36 56L46 80L72 68L62 44', 'M50 60L58 76M46 70L64 62'], x: [rays(80, 80, 6, 12, 8)] },
	the_world: { s: [wreath(50, 50, 24, 34, 18, 11), star(50, 50, 13, 5, 8), 'M44 12L56 20M56 12L44 20M44 80L56 88M56 80L44 88'], c: [], dot: [[12, 12, 3], [88, 12, 3], [12, 88, 3], [88, 88, 3]] },
};

// ── 四花色与扑克花色 ──(画在 100 × 100,点牌缩小重复排)
const SUIT = {
	wands: { s: ['M44 90V20C44 12 56 12 56 20V90ZM44 36H56M44 70H56', leaves([[56, 48, 42], [44, 58, -42], [56, 78, 42], [50, 14, 12], [46, 15, -34]], 20, 1)] },
	cups: { s: [CUP] },
	swords: { s: ['M50 6L56 16V64H44V16ZM50 16V60M30 64H70M46 64V84M54 64V84', 'M44 84H56V90H44Z'] },
	pentacles: { s: [star(50, 50, 29, 11.1, 5)], c: [[50, 50, 38], [50, 50, 32]] },
	hearts: { f: [HEART] },
	spades: { f: ['M50 12C62 32 84 42 84 60C84 74 66 78 55 66C55 78 58 84 64 88H36C42 84 45 78 45 66C34 78 16 74 16 60C16 42 38 32 50 12Z'] },
	diamonds: { f: ['M50 10L78 50L50 90L22 50Z'] },
	clubs: { f: ['M50 10A18 18 0 0 1 64 40A18 18 0 1 1 55 66C55 78 58 84 64 88H36C42 84 45 78 45 66A18 18 0 1 1 36 40A18 18 0 0 1 50 10Z'] },
};

// ── 雷诺曼三十六、基帕三十六与另外几副要用的器物 ──
const THING = {
	horseshoe: { s: ['M26 84C14 60 14 14 50 14C86 14 86 60 74 84H62C74 56 72 28 50 28C28 28 26 56 38 84Z'], dot: [[24, 44, 2.4], [28, 62, 2.4], [34, 26, 2.4], [66, 26, 2.4], [76, 44, 2.4], [72, 62, 2.4]] },
	clover: { s: ['M50 50C30 46 22 30 34 22C44 16 50 26 50 50C50 26 56 16 66 22C78 30 70 46 50 50C70 46 84 54 78 66C72 76 58 70 50 50C42 70 28 76 22 66C16 54 30 46 50 50ZM50 50C52 66 56 80 66 90'] },
	ship: { s: ['M12 66H88L78 84H22ZM50 66V12M50 16C70 22 78 40 76 58H50M46 22C30 30 24 44 24 58H46', 'M50 12L62 16L50 20'] },
	house: { s: [HOUSE] },
	tree: { s: ['M46 90V58M54 90V58M36 90H64', 'M50 60C28 66 14 52 22 38C14 24 32 10 48 18C62 6 86 18 78 36C88 50 74 66 50 60ZM50 60V38M50 50L38 42M50 46L62 36'] },
	clouds: { s: ['M22 56C8 54 10 34 26 36C28 18 54 16 58 32C74 26 84 44 72 56Z', 'M42 82C30 80 32 64 46 66C50 54 70 54 72 66C88 64 90 82 76 82Z'] },
	snake: { s: ['M72 14C56 8 44 22 58 30C78 40 84 54 58 56C30 58 14 64 24 78C34 92 66 88 86 80', 'M72 14C80 16 80 24 72 24C68 24 66 20 66 18M78 20L88 22M88 22L92 18M88 22L92 26'] },
	coffin: { s: ['M36 12H64L78 34L66 90H34L22 34ZM50 26V58M40 36H60'] },
	bouquet: { s: ['M50 60L36 92M50 60L64 92M50 60V92M38 66H62', petals(50, 28, 4, 14, 6, 26), petals(28, 42, 3, 11, 6, 26), petals(72, 42, 3, 11, 6, 26)], c: [[50, 28, 4], [28, 42, 3], [72, 42, 3]] },
	scythe: { s: [SCYTHE] },
	whip: { s: ['M30 92L44 50M36 94L50 52M42 95L54 52M44 50L54 52M44 50C40 34 26 24 20 12M47 50C46 32 40 20 38 8M50 51C54 34 56 20 56 8M54 52C62 38 72 28 78 14M38 72L48 75'] },
	birds: { s: ['M12 46C26 28 36 32 42 46C50 30 64 30 74 42', 'M36 74C48 58 56 62 60 74C68 60 80 60 90 70'] },
	top: { s: ['M50 10V24M42 10H58M22 34C22 26 78 26 78 34C78 54 60 70 50 90C40 70 22 54 22 34ZM22 34C22 42 78 42 78 34M30 52C40 58 60 58 70 52'] },
	fox: { s: ['M16 16L34 32H66L84 16C86 40 82 56 70 66L50 88L30 66C18 56 14 40 16 16ZM30 66L50 74L70 66M46 82H54'], dot: [[36, 50, 3], [64, 50, 3]] },
	bear: { s: ['M22 34A12 12 0 1 1 38 22C46 18 54 18 62 22A12 12 0 1 1 78 34C88 62 74 86 50 86C26 86 12 62 22 34Z', 'M36 68C36 56 64 56 64 68C64 80 36 80 36 68ZM45 64H55L50 70ZM50 70V74'], dot: [[36, 46, 3], [64, 46, 3]] },
	star: { s: [star(50, 50, 42, 13, 8)], c: [[50, 50, 7]] },
	stork: { s: ['M62 16A8 8 0 1 0 62 32M54 24C46 40 58 50 52 58C44 48 22 48 12 62C26 76 54 78 60 60C64 48 58 40 64 30M68 24L92 32L68 30M36 72V92M46 72V92M30 92H40M42 92H52'], dot: [[62, 22, 1.8]] },
	dog: { s: ['M30 20C16 22 10 40 18 56C24 56 28 50 30 44M70 20C84 22 90 40 82 56C76 56 72 50 70 44M30 20C40 14 60 14 70 20C74 34 74 54 66 64C64 80 58 86 50 86C42 86 36 80 34 64C26 54 26 34 30 20ZM42 60H58L50 68ZM50 68V74M42 78Q50 80 50 74Q50 80 58 78'], dot: [[40, 42, 3], [60, 42, 3]] },
	tower: { s: [TOWER] },
	fountain: { s: ['M14 78C14 90 86 90 86 78ZM50 78V46M32 46C32 58 68 58 68 46ZM50 46V24M50 24C40 14 30 22 30 34M50 24C60 14 70 22 70 34M50 24C46 20 42 26 42 36M50 24C54 20 58 26 58 36'] },
	mountain: { s: ['M8 84L38 26L54 56L64 38L92 84ZM28 45L36 52L42 44L47 50M58 48L64 52L70 48'] },
	crossroads: { s: ['M42 92V62L14 20M58 92V62L86 20M50 46L30 16M50 46L70 16'], x: ['M50 90V82M50 74V66'] },
	mouse: { s: ['M18 66C18 46 40 38 58 46C64 34 78 38 74 50L90 64C82 74 66 76 50 76H26C20 76 18 72 18 66ZM18 66C4 64 6 44 18 38M34 76V82M58 76V82'], dot: [[76, 60, 2.4]] },
	heart: { s: [HEART] },
	ring: { s: ['M36 26L44 14H56L64 26L50 38ZM36 26H64'], c: [[50, 64, 26], [50, 64, 21]] },
	book: { s: ['M50 28C38 18 22 18 10 22V78C22 74 38 74 50 84C62 74 78 74 90 78V22C78 18 62 18 50 28ZM50 28V84M20 36H40M20 48H40M60 36H80M60 48H80'] },
	letter: { s: [LETTER], dot: [[50, 58, 5]] },
	hat: { s: ['M8 72C20 82 80 82 92 72C84 66 74 68 70 68V26C70 18 30 18 30 26V68C26 68 16 66 8 72ZM30 58C42 64 58 64 70 58'] },
	fan: { s: ['M50 88L10 42C30 14 70 14 90 42ZM50 88L24 27M50 88L41 21M50 88L59 21M50 88L76 27M22 56C38 38 62 38 78 56'], c: [[50, 90, 3]] },
	lily: { s: ['M50 10C60 24 62 40 54 56H46C38 40 40 24 50 10ZM46 56C40 40 20 34 14 50C12 60 24 66 30 58M54 56C60 40 80 34 86 50C88 60 76 66 70 58M34 60H66M46 60C46 74 40 82 32 88M54 60C54 74 60 82 68 88M50 60V90'] },
	sun: MAJOR.the_sun,
	moon: { s: [crescent(52, 50, 36), star(74, 36, 8, 3, 6)] },
	key: { s: ['M50 42V92M50 78H66V90H60V84H50M50 66H62', petals(50, 26, 9, 18, 4, 40)], c: [[50, 26, 8]] },
	fish: { s: ['M10 38C28 18 56 20 74 38L90 24V52L74 38C56 56 28 58 10 38ZM60 28C66 34 66 42 60 48M36 30C40 35 40 41 36 46M46 28C50 34 50 42 46 48', 'M90 74C76 62 56 62 42 74L30 66V84L42 74C56 86 76 86 90 74Z'], dot: [[22, 35, 2.2], [80, 72, 2]] },
	anchor: { s: ['M50 28V88M32 38H68M14 60C16 78 32 88 50 88C68 88 84 78 86 60M14 60L8 70M14 60L24 66M86 60L92 70M86 60L76 66'], c: [[50, 19, 9]] },
	cross: { s: ['M42 10H58V34H80V50H58V90H42V50H20V34H42Z'] },
	rings: { s: [RING2], x: [rays(50, 24, 5, 12, 5, -72)] },
	goblets: { s: ['M12 20L40 28C36 44 28 52 20 48C12 45 10 34 12 20ZM20 48L14 68M4 66L24 74', 'M88 20L60 28C64 44 72 52 80 48C88 45 90 34 88 20ZM80 48L86 68M96 66L76 74'], x: ['M50 8V18M40 12L44 20M60 12L56 20'] },
	cycle: { s: ['M22 58A30 30 0 0 1 74 28M78 42A30 30 0 0 1 26 72M74 14V30H58M26 86V70H42'] },
	coins: { s: ['M14 74C14 82 50 82 50 74V66C50 58 14 58 14 66ZM14 66C14 74 50 74 50 66M14 66V52C14 44 50 44 50 52V66M14 52C14 60 50 60 50 52', 'M54 78C54 86 90 86 90 78V38C90 30 54 30 54 38ZM54 38C54 46 90 46 90 38M54 52C54 60 90 60 90 52M54 66C54 74 90 74 90 66'] },
	necklace: { s: ['M18 16C16 52 32 66 50 66C68 66 84 52 82 16M50 66L40 76L50 92L60 76ZM40 76H60'], dot: [[19, 32, 3], [25, 46, 3], [36, 58, 3], [64, 58, 3], [75, 46, 3], [81, 32, 3]] },
	purse: { s: ['M34 34C18 48 12 66 20 80C26 88 74 88 80 80C88 66 82 48 66 34ZM34 34H66M34 34C28 24 32 16 40 22C44 14 56 14 60 22C68 16 72 24 66 34'], c: [[50, 62, 10]] },
	badnews: { s: [LETTER, 'M50 8V20M44 12H56'] },
	laurelheart: { s: ['M50 66C32 54 28 44 32 36C36 28 46 30 50 38C54 30 64 28 68 36C72 44 68 54 50 66Z', leaves([[20, 72, -30], [15, 58, -20], [14, 42, 0], [24, 80, 60], [18, 66, 60], [15, 50, 60], [80, 72, 30], [85, 58, 20], [86, 42, 0], [76, 80, -60], [82, 66, -60], [85, 50, -60]], 14, 1), 'M50 90C30 90 14 70 14 42M50 90C70 90 86 70 86 42'] },
	quill: { s: ['M22 88C34 54 54 26 86 12C84 40 62 62 36 66M22 88C36 60 52 42 70 28M44 54L60 56M54 42L72 42', 'M58 80H86M66 88H86'] },
	gift: { s: ['M18 44H82V86H18ZM12 32H88V44H12ZM44 32V86M56 32V86M50 32C36 32 26 22 34 14C42 8 50 20 50 32C50 20 58 8 66 14C74 22 64 32 50 32'] },
	grave: { s: ['M30 88V44C30 20 70 20 70 44V88ZM18 88H82M50 40V64M42 48H58M12 88C12 78 22 78 24 88M88 88C88 78 78 78 76 88'] },
	lamp: { s: ['M32 20H68L80 52H20ZM50 52V84M34 88H66M34 88C34 82 42 84 50 84C58 84 66 82 66 88M62 52V64'], dot: [[62, 67, 2.4]] },
	swords: { s: ['M16 14L70 72M16 14L20 26L74 78M16 14L28 18L80 70M62 82L82 62M76 74L90 88', 'M84 14L30 72M84 14L80 26L26 78M84 14L72 18L20 70M38 82L18 62M24 74L10 88'] },
	court: { s: ['M10 36L50 12L90 36ZM14 42H86M20 42V76M32 42V76M44 42V76M56 42V76M68 42V76M80 42V76M12 76H88M8 86H92'] },
	lock: { s: ['M22 46H78V88H22ZM32 46V32C32 10 62 8 68 26M50 60V74M22 46L40 62L34 72L46 88'], c: [[50, 60, 5]] },
	medal: { s: ['M34 8L46 40M66 8L54 40M50 8V38M34 8H66', star(50, 64, 14, 6, 5)], c: [[50, 64, 25], [50, 64, 20]] },
	cornucopia: { s: ['M10 22C8 42 24 66 52 74C46 60 54 42 68 40C44 38 26 30 10 22Z'], c: [[68, 57, 17], [74, 80, 8], [88, 70, 7], [86, 46, 7]] },
	coinrain: { s: [star(50, 50, 13, 5, 5)], c: [[50, 50, 22], [20, 26, 9], [80, 24, 9], [24, 80, 9], [78, 80, 9]], x: ['M50 8V20M50 80V92M8 50H20M80 50H92'] },
	hourglass: { s: ['M24 12H76M24 88H76M30 12C30 36 46 42 46 50C46 58 30 64 30 88M70 12C70 36 54 42 54 50C54 58 70 64 70 88M38 30H62M40 84C44 70 56 70 60 84'] },
	bars: { s: ['M20 88V38C20 6 80 6 80 38V88ZM34 88V18M50 88V14M66 88V18M20 46H80M20 68H80'] },
	scales: { s: [SCALES] },
	vial: { s: ['M40 12H60M43 12V34C32 40 26 50 26 64C26 92 74 92 74 64C74 50 68 40 57 34V12M27 60H73M50 66V82M42 74H58'] },
	raincloud: { s: ['M26 52C8 50 10 26 30 28C34 8 64 8 68 28C88 24 94 50 76 52Z', 'M30 62L24 74M46 62L40 74M62 62L56 74M78 62L72 74M38 78L32 90M54 78L48 90M70 78L64 90'] },
	wilted: { s: ['M40 92C38 60 44 34 62 30M62 30C74 28 84 38 80 52C76 46 72 46 70 54C66 46 60 46 58 54C54 44 54 34 62 30M41 66C26 62 18 70 16 82C30 82 38 76 41 66'], x: ['M74 66V72M70 80V86'] },
	hammer: { s: ['M42 36L42 92H54V36M22 18H64C76 18 82 24 86 34L64 36H22Z'] },
	road: { s: ['M8 40H92M30 92C40 74 62 70 50 56C44 50 46 46 50 40M78 92C74 76 84 62 66 54C56 50 54 46 54 40M18 40L32 24L44 40M60 40L74 18L90 40'] },
	bigwater: { s: [wave(66), wave(78), wave(90), 'M30 52A20 20 0 0 1 70 52', [-72, -36, 0, 36, 72].map((a)=>`M${pt(50, 52, 25, a)}L${pt(50, 52, 34, a)}`).join('')] },
	flameheart: { s: ['M50 90C26 72 20 58 26 47C32 36 45 40 50 51C55 40 68 36 74 47C80 58 74 72 50 90Z', 'M50 40C36 32 46 22 50 8C54 22 64 32 50 40Z'] },
	mirror: { s: ['M50 66V92M42 92H58M46 72H54', 'M36 26C44 20 54 20 60 26'], c: [[50, 38, 28], [50, 38, 22]] },
	flamecross: { s: ['M44 22H56V40H74V52H56V90H44V52H26V40H44Z', rays(50, 46, 34, 42, 12, 15)] },
	fire: { s: ['M50 14L88 82H12Z'] },
	water: { s: ['M50 86L88 18H12Z'] },
	air: { s: ['M50 14L88 82H12ZM26 58H74'] },
	earth: { s: ['M50 86L88 18H12ZM26 42H74'] },
	crown: { s: [CROWN], dot: [[14, 28, 3], [50, 18, 3], [86, 28, 3]] },
	coronet: { s: ['M18 70C16 56 14 46 12 36C24 48 30 46 34 30C40 46 46 46 50 24C54 46 60 46 66 30C70 46 76 48 88 36C86 46 84 56 82 70ZM18 78H82'] },
	horse: { s: ['M30 90C30 70 38 62 46 56C38 58 28 60 22 54L20 44C34 36 42 24 58 18L60 10L68 20C84 32 86 62 78 90ZM60 26C70 40 70 60 62 74', 'M42 38L48 36'] },
	pennon: { s: ['M30 92V8M30 14L84 24L62 34L84 46L30 54', 'M22 92H38'], dot: [[30, 6, 3]] },
	blank: { s: [] },
};

const LENORMAND = ['horseshoe', 'clover', 'ship', 'house', 'tree', 'clouds', 'snake', 'coffin', 'bouquet', 'scythe', 'whip', 'birds', 'top', 'fox', 'bear', 'star', 'stork', 'dog', 'tower', 'fountain', 'mountain', 'crossroads', 'mouse', 'heart', 'ring', 'book', 'letter', 'hat', 'fan', 'lily', 'sun', 'moon', 'key', 'fish', 'anchor', 'cross'];
const KIPPER = ['hat', 'fan', 'rings', 'goblets', 'lamp', 'mirror', 'letter', 'fox', 'cycle', 'ship', 'coins', 'necklace', 'purse', 'badnews', 'laurelheart', 'quill', 'gift', 'top', 'grave', 'house', 'book', 'swords', 'court', 'lock', 'medal', 'cornucopia', 'coinrain', 'hourglass', 'bars', 'scales', 'vial', 'raincloud', 'wilted', 'hammer', 'road', 'bigwater'];
const VIRTUE = ['flamecross', 'anchor', 'flameheart', 'mirror'];
const ELEMENT = ['fire', 'water', 'air', 'earth'];
const COURT_THING = { page: 'pennon', knight: 'horse', queen: 'coronet', king: 'crown', jack: 'pennon' };
const ZODIAC_KEYS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

export const suitGlyph = (suit)=>SUIT[suit] || null;
export const courtGlyph = (court)=>THING[COURT_THING[court]] || null;
export const thingGlyph = (name)=>THING[name] || null;

/** 一张牌居中的图案:{ glyph } 或 { sign }(黄道十二宫走全站星符字体);点牌与宫廷牌不在这里 */
export function emblemOf(card){
	if(!card){ return null; }
	if(card.arcana === 'blank'){ return { glyph: THING.blank }; }
	if(MAJOR[card.sid]){ return { glyph: MAJOR[card.sid] }; }
	const m = /^(lenormand|kipper|minchiate_virtue|minchiate_elem|minchiate_zod)_(\d+)$/.exec(card.sid || '');
	if(!m){ return null; }
	const k = Number(m[2]);
	if(m[1] === 'lenormand'){ return { glyph: THING[LENORMAND[k - 1]] }; }
	if(m[1] === 'kipper'){ return { glyph: THING[KIPPER[k - 1]] }; }
	if(m[1] === 'minchiate_virtue'){ return { glyph: THING[VIRTUE[k]] }; }
	if(m[1] === 'minchiate_elem'){ return { glyph: THING[ELEMENT[k]] }; }
	return { sign: ZODIAC_KEYS[k] };
}

export { MAJOR as MAJOR_GLYPHS, THING as THING_GLYPHS, SUIT as SUIT_GLYPHS };
