// 英文档「A；B」并列整句:半角标点的整句(导入报错清单)逐条译;带全角标点的句子照旧走切段,结果不变
import { toEn } from '../enConverter';

test('导入报错清单逐条译', ()=>{
	expect(toEn('第 3 行:生辰不是真实的日期时间,跳过；第 5 行:缺姓名或生辰,跳过'))
		.toBe('Line 3: birth time is not a real date and time, skipped; Line 5: name or birth time missing, skipped');
});

test('带全角标点的并列句不经逐条译(句尾句号换成半角、不跨逗号错配)', ()=>{
	expect(toEn('天刑煞；已重命名。')).toBe('Tian Xing Sha; Renamed.');
	expect(toEn('卯酉冲；六阴宫。')).toBe('Mao-You Clash; Six Yin Palaces.');
	expect(toEn('日干；（3）')).toBe('Day Stem; (3)');
	expect(toEn('棕色的头发，择日盘；撒网')).toBe('brown hair, Election Chart; Cast Net');
});

test('每条都是对照表原句(带全角标点)的并列句照样逐条译', ()=>{
	const s = toEn('第 3 行:缺姓名或生辰,跳过；第 5 行:缺姓名或生辰,跳过');
	expect(s).not.toMatch(/[\u3400-\u9fff]/);
});

test('整句模板不再跨分号错配(只译出半截)', ()=>{
	const s = toEn('命盘:2 条记录的标签数据无法解析；事盘:1 条记录的标签数据无法解析');
	expect(s).not.toMatch(/[\u3400-\u9fff]/);
	expect(s.split('; ').length).toBe(2);
});

test('手写的整句译文仍优先(昼盘 / 夜盘同一写法)', ()=>{
	const day = toEn('昼盘。得时=宗派+半球+阴阳座三合；喜乐宫=水1月3金5火6日9木11土12。');
	const night = toEn('夜盘。得时=宗派+半球+阴阳座三合；喜乐宫=水1月3金5火6日9木11土12。');
	expect(day).toMatch(/^Day chart\. .*joys: ☿ H1/);
	expect(night.replace(/^Night/, 'Day')).toBe(day);
});

test('别的整句模板不跨分号吞句(逐条译各自成句)', ()=>{
	const s = toEn('关联；映点/反映点');
	expect(s.split('; ').length).toBe(2);
	expect(s).not.toMatch(/[\u3400-\u9fff]/);
	expect(s.startsWith('Link')).toBe(true);
});

test('并列分句里整句对得上的句式也算整句(六壬「法一」两条并列)', ()=>{
	const s = toEn('法一：日干临日支（庚临午）；法一：日支克日干（午克庚）', 'liureng');
	expect(s).not.toMatch(/[\u3400-\u9fff]/);
	expect(s.split('; ').length).toBe(2);
});

test('程序拼的悬停 / 读屏提示:虚实点、紫微每宫的键盘提示(盘嵌在别页也要译)', ()=>{
	expect(toEn('实年日')).toBe('Full: Year, Day');
	expect(toEn('虚时')).toBe('Empty: Hour');
	expect(toEn('命 巳,回车看飞化,方向键往上下左右换宫', 'liureng')).toBe('Life Palace Si, press Enter for Flying Transformations, arrow keys move between palaces');
	expect(toEn('财帛 丁巳,回车看飞化并立太极点,方向键往上下左右换宫')).not.toMatch(/[\u3400-\u9fff]/);
	expect(toEn('海王星', 'zeri')).toBe('Neptune');
});

test('卜卦 / 择日「相合：A；B；C」:带括注的理由逐条译', ()=>{
	const t = toEn('相合：时主星＝命主星（同星）；时主星是上升星座三方主之一（行星-星座统辖口径）；时主星与命主星同性质（热干）', 'auxchart election');
	expect(t).toMatch(/^Agrees: .+; .+; .+\(Hot & Dry\)$/);
	expect(t).not.toMatch(/[\u3400-\u9fff（），：；。]/);
});

test('策天断诀的标题由星名与地支拼成:命 / 身在某支、某星会某星都译', ()=>{
	['命在丑·天異', '身在申', '天刃會天庫/天貫·巳宮', '所臨星論一/二·兄弟'].forEach((s)=>expect(toEn(s, 'mingother')).not.toMatch(/[\u3400-\u9fff]/));
	expect(toEn('时辰细断 · 丑时中（约 01:40-02:20）', 'mingother')).toBe('Hour details · middle Chou hour (about 01:40-02:20)');

});

it('几句话连着写、其中一句要套句式:逐句译,句与句之间空一格', ()=>{
	const s = '用神所临，约主旬内应。用神休囚，应之多迟（取远）。用神逢空，须俟出空之日方应。';
	const e = toEn(s, 'cnyibu');
	expect(e).not.toMatch(/[\u3400-\u9fff。，]/);
	expect(e).toMatch(/within ten days\. A weak useful god/);
	expect(toEn('䷠ 遯，动爻：3', 'cnyibu')).toBe('䷠ Dun, moving line 3');
	expect(toEn('满氏 · 寅部', 'shusuan')).toBe('Full · Di · Yin Section');
});
