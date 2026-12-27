// 日文对照(显示层 UI_JA 档的转换器):整段 → 句式 → 逐段;对不上的段按汉字回落(繁体再换日本字形,逐码点等长)。
jest.mock('../ja/phrases.json', ()=>({
	设置: '設定',
	删除: '削除',
	保存: '保存',
	'显示星体': '天体の表示',
	'古籍原文': null,
	'在左栏选\uE000': '左欄での選択項目：\uE000',
}), { virtual: false });
jest.mock('../ja/scoped.json', ()=>({
	bazi: { 十神: '通変星', 长生: '十二運' },
	liureng: { 长生: null },
	dunjia: { 值符: '直符' },
	astrochart: { 月亮: '月', 上升: 'アセンダント' },
	indiachart: { 上升: 'ラグナ' },
}), { virtual: false });
jest.mock('../ja/templates.json', ()=>([
	['第{0}宫', '第{0}ハウス', ['astrochart']],
	['共 {0} 条', '全 {0} 件'],
	['已删除{0}', '{0}を削除しました'],
	['{0}位于{1}', '{0}は{1}にある'],
	['{0} 逆行', '{0}逆行'],
	['与{0}成{1|asp}', '{0}と{1}'],
]), { virtual: false });
jest.mock('../ja/patterns.json', ()=>([
	['^第(\\d+)格$', '第$1マス', ['bazi']],
	['^第(\\d+)格$', '格子$1'],
	['^(上午|下午)(\\d+)$', '{1:上午=午前|下午=午後}$2時'],
	['^(.+)吉(?:（(.+)）)?$', '{1}は吉<2?（$2）><2!！>'],
	['^在(东|西)室$', '{1:东=東の部屋}'],
	['^古文(.+)$', null],
]), { virtual: false });

import { toJa, toJaKanji, setKanjiBase, setHelpTable, jaMisses, resetJaMisses, foldJaForms, hantOfJaForm } from '../jaConverter';
import { parseJaPattern, crossClause } from '../jaPatterns';
import { toHant, toHantClassic, toMatchKey } from '../hantConverter';
import KANJI from '../ja/kanji.json';

beforeAll(()=>{ setKanjiBase(toHant, toHantClassic); });
beforeEach(()=>{ resetJaMisses(); setHelpTable({}); });

describe('汉字回落:简体 → 繁体 → 日本字形', ()=>{
	it('术数用字走繁体档的逐位校正,再换日本新字体', ()=>{
		expect(toJaKanji('择日')).toBe('択日');
		expect(toJaKanji('气')).toBe('気');
		expect(toJaKanji('藏干 天干')).toBe('蔵干 天干');   // 干不成「幹」
		expect(toJaKanji('驿马')).toBe('駅馬');
		expect(toJaKanji('黄历')).toBe('黄暦');
		expect(toJaKanji('值符')).toBe('値符');
		expect(toJaKanji('神煞')).toBe('神殺');
		expect(toJaKanji('青龙')).toBe('青龍');            // 术数里龍保留旧字形
	});
	it('逐码点等长(盘面逐字出图要按位取)', ()=>{
		['紫微斗数 天机 贪狼', '六壬四课三传', '奇门遁甲 八门 九星', '风水罗盘'].forEach((s)=>{
			expect(Array.from(toJaKanji(s)).length).toBe(Array.from(s).length);
		});
	});
	it('中文逗号换読点、弯引号换鉤括弧', ()=>{
		expect(toJaKanji('甲，乙“丙”')).toBe('甲、乙「丙」');
		expect(toJaKanji('他说‘好’')).toBe('他説『好』');
		// 夹在拉丁字母中间的是撇号,不换
		expect(toJaKanji('L’Arcane sans Nom(无名之牌)')).toBe('L’Arcane sans Nom(無名之牌)');
		expect(toJaKanji('Ruler’s 宫')).toBe('Ruler’s 宮');
	});
	it('字形表里没有自己映射到自己的条目,龍不在表里', ()=>{
		Object.keys(KANJI).forEach((k)=>{ expect(KANJI[k]).not.toBe(k); });
		expect(KANJI['龍']).toBeUndefined();
	});
	it('没有中文的字原样', ()=>{
		expect(toJaKanji('ASC 12°30′')).toBe('ASC 12°30′');
		expect(toJa('Placidus')).toBe('Placidus');
	});
});

describe('对照查法', ()=>{
	it('整段对照;null = 按汉字回落', ()=>{
		expect(toJa('设置')).toBe('設定');
		expect(toJa('  删除 ')).toBe('  削除 ');
		expect(toJa('古籍原文')).toBe(toJaKanji('古籍原文'));
	});
	it('页面分区先查;各页译法不一致的词别页不借', ()=>{
		expect(toJa('十神', 'bazi')).toBe('通変星');
		expect(toJa('长生', 'ziwei')).toBe('長生');
		expect(toJa('值符', 'dunjia')).toBe('直符');
		expect(toJa('值符', 'sanshiunited')).toBe('直符');   // 合参页依次借单术页
	});
	it('句式:槽里的字再按对照 / 回落转;只限某页的句式别页不用', ()=>{
		expect(toJa('第3宫', 'astrochart')).toBe('第3ハウス');
		expect(toJa('第3宫', 'ziwei')).toBe('第3宮');
		expect(toJa('共 12 条')).toBe('全 12件');
		expect(toJa('已删除显示星体')).toBe('天体の表示を削除しました');
	});
	it('逐段:能对上的段换日文,对不上的段回落;分隔符的中文逗号换読点', ()=>{
		expect(toJa('设置：保存')).toBe('設定：保存');
		expect(toJa('设置，未收录词')).toBe(`設定、${toJaKanji('未收录词')}`);
		expect(toJa('设置 / 显示星体')).toBe('設定 / 天体の表示');
	});
	it('回落过的字记进未翻译清单(带页面分区)', ()=>{
		toJa('未收录的说明', 'bazi');
		toJa('未收录的说明', 'bazi');
		const m = jaMisses().find((x)=>x.text === '未收录的说明');
		expect(m && m.count).toBe(2);
		expect(m.scope).toBe('bazi');
	});
	it('帮助手册对照排在全站之后', ()=>{
		setHelpTable({ 手册里的话: 'マニュアルの文' });
		expect(toJa('手册里的话')).toBe('マニュアルの文');
	});
	it('后端出的繁体原文按折成简体再查', ()=>{
		expect(toJa('設置')).toBe('設定');
	});
	it('多行逐行', ()=>{
		expect(toJa('设置\n删除')).toBe('設定\n削除');
	});
});

describe('正则句式', ()=>{
	it('先对上的先用;限定页面的别页不用;没有中文的组照原样', ()=>{
		expect(toJa('第3格', 'bazi')).toBe('第3マス');
		expect(toJa('第3格', 'ziwei')).toBe('格子3');
		expect(toJa('下午5')).toBe('午後5時');
	});
	it('有这一组 / 没这一组各出各的;组里的字再按对照转;写法为空 = 照字形', ()=>{
		expect(toJa('设置吉（择日）')).toBe('設定は吉（択日）');
		expect(toJa('设置吉')).toBe('設定は吉！');
		expect(toJa('古文气')).toBe('古文気');
	});
	it('取值不在对照里 = 这条不适用,照字形回落并记下来', ()=>{
		expect(toJa('在东室')).toBe('東の部屋');
		expect(toJa('在西室')).toBe('在西室');
		expect(jaMisses().some((x)=>x.text === '在西室')).toBe(true);
	});
	it('写法的节点表:有无段可以嵌套,多出来的「>」照字面', ()=>{
		expect(parseJaPattern('a<1?b$2<3!c>>d>')).toEqual(['a', { g: 1, when: true, body: ['b', { raw: 2 }, { g: 3, when: false, body: ['c'] }] }, 'd', '>']);
	});
	it('生成出来的每条:正则编译得过、写法里的组号不越界、<…> 成对', ()=>{
		const rows = jest.requireActual('../ja/patterns.json');
		expect(rows.length).toBeGreaterThan(300);
		const groups = (src)=>new RegExp(`${src}|`).exec('').length - 1;
		const bad = [];
		const walk = (nodes, n, src)=>nodes.forEach((x)=>{
			if(typeof x === 'string'){ if(/[<>]/.test(x) && !/[<>]/.test(src)){ bad.push(src); } return; }
			const g = x.raw || x.tr || x.num || x.g;
			if(!(g >= 1 && g <= n)){ bad.push(src); }
			Object.keys(x.map || {}).forEach((k)=>(x.map[k].match(/\$\d+/g) || []).forEach((t)=>{ if(Number(t.slice(1)) > n){ bad.push(src); } }));
			if(x.body){ walk(x.body, n, src); }
		});
		rows.forEach(([src, ja])=>{ if(ja){ walk(parseJaPattern(ja), groups(src), src); } });
		expect(bad).toEqual([]);
	});
});

describe('句式槽与借用', ()=>{
	it('槽不许带着并列号、也不许跨分句(「第4宫、第5宫」「甲；乙位于丙」)', ()=>{
		expect(toJa('设置；月亮位于上升', 'astrochart')).toBe('設定；月はアセンダントにある');
		expect(toJa('设置、位于保存')).not.toContain('にある');
		expect(crossClause('甲（一；二）')).toBe(false);
		expect(crossClause('甲；乙')).toBe(true);
	});
	it('槽的取值表;西洋几页的单字星名写全名,别页照一个字', ()=>{
		expect(toJa('与月亮成三合', 'astrochart')).toBe('月とトライン');
		expect(toJa('水 逆行', 'astrochart')).toBe('水星逆行');
		expect(toJa('水', 'astrochart')).toBe('水');
	});
	it('只登记在别页的词:各页一致才借,不一致的不猜', ()=>{
		expect(toJa('月亮', 'ziwei')).toBe('月');
		expect(toJa('上升', 'ziwei')).toBe('上升');
	});
	it('两头的图形符号照原样;夹着行内元素的整行试查不记漏译', ()=>{
		expect(toJa('▾ 设置')).toBe('▾ 設定');
		toJa('未收录\uE000说明');
		expect(jaMisses()).toEqual([]);
	});
	it('夹着行内元素的整行:整句有译文才用,只译得出一截就原样退回(调用方逐段转)', ()=>{
		expect(toJa('在左栏选\uE000')).toBe('左欄での選択項目：\uE000');
		expect(toJa('设置\uE000未收录的一句说明')).toBe('设置\uE000未收录的一句说明');
	});
	it('选项名后面括注的默认写短名;手册里加粗词之间的连接字', ()=>{
		expect(toJa('未收录名（默认）')).toMatch(/（既定）$/);
		expect(toJa('默认')).not.toBe('既定');
		expect(toJa(' 和 ', undefined, true)).toBe(' と ');
		expect(toJa('或', undefined, true)).toBe('または');
	});
});

describe('日本字形折回(检索用)', ()=>{
	it('照屏幕输入的日本字形折回繁体后归一成简体;逐码点等长;非日本字形原样', ()=>{
		expect(foldJaForms('黄暦択日')).toBe('黃曆擇日');
		expect(toMatchKey(foldJaForms('黄暦択日'))).toBe('黄历择日');
		expect(toMatchKey(foldJaForms('奇門遁甲'))).toBe('奇门遁甲');
		expect(foldJaForms('六爻 ABC')).toBe('六爻 ABC');
		const s = '気学の図と歳';
		expect(Array.from(foldJaForms(s)).length).toBe(Array.from(s).length);
	});
	it('一个日本字形几个来处:常用的排第一,全部都给', ()=>{
		expect(hantOfJaForm('弁')[0]).toBe('辯');
		expect(hantOfJaForm('弁')).toEqual(expect.arrayContaining(['辨', '瓣']));
		expect(hantOfJaForm('歳')[0]).toBe('歲');
		expect(hantOfJaForm('六')).toEqual([]);
	});
	it('汉字回落再折回是原样的繁体写法(折回与回落同一张表)', ()=>{
		const zh = '择日之气与黄历';
		expect(toMatchKey(foldJaForms(toJaKanji(zh)))).toBe(zh);
	});
});

describe('汉字回落:台湾写法 ≠ 日本写法的几处留原字', ()=>{
	it('着 / 注 / 台 / 晒 留原字;周期 / 周年 不写「週」;星期义的「週」照旧;著作 / 显著 仍是「著」', ()=>{
		expect(toJaKanji('着手与到着')).toBe('着手与到着');
		expect(toJaKanji('执着')).toBe('執着');
		expect(toJaKanji('注释与备注')).toBe('注釈与備注');
		expect(toJaKanji('台风')).toBe('台風');
		expect(toJaKanji('晒')).toBe('晒');
		expect(toJaKanji('周期与周年')).toBe('周期与周年');
		expect(toJaKanji('周末与每周')).toBe('週末与毎週');
		expect(toJaKanji('著作显著')).toBe('著作顕著');
		const s = '着注台晒周期';
		expect(Array.from(toJaKanji(s)).length).toBe(Array.from(s).length);
	});
});

describe('日文标点:中文间隔号', ()=>{
	test('两个日文字之间不带空格的「·」换成中黒「・」', ()=>{
		const out = toJa('天禄·天暗·天福');
		expect(out).not.toMatch(/·/);
		expect(out.split('・').length).toBe(3);
	});
	test('带空格的「 · 」分隔符与拉丁字母旁的「·」不动', ()=>{
		expect(toJa('上刻度 · 宿名')).toMatch(/ · /);
		expect(toJa('Moira·天禄')).toMatch(/Moira·/);
	});
});
