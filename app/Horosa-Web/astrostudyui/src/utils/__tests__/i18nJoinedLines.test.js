// 界面上拼起来的整行:英文里不剩中文,日文里不是「只换了字形」。逐条都是曾经显示成中文的那一行。
import { toEn } from '../scriptConvert/enConverter';
import { toJa } from '../scriptConvert/jaConverter';
import { toJaKanji } from '../scriptConvert/jaConverter';

const CJK = /[\u3400-\u9fff]/;
const LINES = [
	['fengshui', '共 15 项煞；所临之方均安静无动象，一般不会出灾（仍宜按化解法预为之备）。'],
	['fengshui', '共 15 项煞，其中 3 项所临之方有动象或恶山恶水——须即化解。'],
	['fengshui', '3入中逆飞'],
	['fengshui', '3入中顺飞'],
	['fengshui', '指针停在坐山子。拖着转，或用左右方向键一次转 0.1°。'],
	['fengshui', '指针是你自己转的。拖着转，或用左右方向键一次转 0.1°。'],
	['fengshui', '东南砂得位'], ['fengshui', '西北水失位'], ['fengshui', '正北砂失位'], ['fengshui', '正南水得位'],
	['fengshui', '这套房子没能记到本机，可能是存储空间不够。关掉软件前请先「存为事盘」或腾出空间。'],
	['guolao', '磁北：7.12°(WMM)·超出模型年限'],
	['cnyibu', '火3爻·充沛'], ['cnyibu', '风2爻·匮乏·元素自给'], ['cnyibu', '水1爻·匮乏·元素借贷'],
	['cnyibu', '火3爻·充沛；风2爻·匮乏·元素自给；水1爻·匮乏；土4爻·充沛'],
	['zeri', '存下时还没搜完 · 只扫到 2026-09-02 12:00:00'],
	['zeri', '中途断了 · 只扫到 2026-09-02 12:00:00'],
	['', '还没放'],
	['', '本机有就保留本机的，本机空着才取备份里的'],
];
test.each(LINES)('[%s] %s', (scope, zh)=>{
	const en = toEn(zh, scope), ja = toJa(zh, scope);
	expect(CJK.test(en)).toBe(false);
	expect(ja === zh || (zh.length > 6 && ja === toJaKanji(zh))).toBe(false);
});

test('🔴 夹着加粗词的整行没译全时原样退回(连「·」都不换):否则会拿原文盖掉逐段译好的', ()=>{
	const line = `${String.fromCharCode(0xE000)}：这一行对照里没有「逆·迟」「伏·顺」`;
	expect(toJa(line, 'guolao')).toBe(line);
	expect(toJa('逆·迟', 'guolao')).not.toContain('·');
});

test('多圈盘:圈上的字母都能在盘心图例里找到', ()=>{
	[[toEn, 'en'], [toJa, 'ja']].forEach(([to])=>{
		[['推', '推运'], ['本', '本命'], ['世', '世俗'], ['本镜', '本命镜像'], ['世镜', '世俗镜像']].forEach(([short, name])=>{
			expect(to(name, 'ringname').indexOf(to(short, 'ringshort'))).toBe(0);
		});
	});
});
