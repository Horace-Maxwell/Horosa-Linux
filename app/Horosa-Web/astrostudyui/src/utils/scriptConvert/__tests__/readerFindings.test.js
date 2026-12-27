// 三语逐行对读后修的整句规则:英文 / 日文各钉一行真实界面上出现的字
const { toEn, setHelpTable } = require('../enConverter');
const { toJa, setKanjiBase } = require('../jaConverter');
const { toHant, toHantClassic } = require('../hantConverter');
const { enT2s } = require('../enT2s');
const fs = require('fs');
const path = require('path');

const toHans = (t)=>enT2s(t);
const KNOWN_TWINS = new Set([]);

beforeAll(()=>{ setHelpTable({}); setKanjiBase(toHant, toHantClassic); });
const ROWS = [
	['auxchart', '第二宫 , 第十一宫', 'House 2, House 11', '第2ハウス、第11ハウス'],
	['cnyibu', '第二宫', 'House 2', '第二宮'],
	['calendar', '南（巳午未·水局）忌修造动土', 'South (Si, Wu, Wei · Water Frame): avoid construction and groundbreaking', '南（巳・午・未 · 水局）：修造・動土を忌む'],
	['calendar', '劫煞乾(西北)、灾煞坎(北)、岁煞艮(东北)（火局）', 'Robbery Sha Qian (NW), Disaster Sha Kan (N), Year Sha Gen (NE) (Fire Frame)', '劫殺乾（北西）、災殺坎（北）、歳殺艮（北東）（火局）'],
	['ziwei', '命宫 戊子，回车看飞化，方向键往上下左右换宫', 'Life Palace Wu Zi, press Enter for Flying Transformations, arrow keys move between palaces', '命宮 戊子、Return キーで飛化を表示、矢印キーで上下左右の宮に移動'],
	['mingother', '1-6岁', 'Ages 1–6', '1-6歳'],
	['indiachart', 'Mudda 年内大运（首主 火星）', 'Mudda Annual Dasha (first lord: Mars)', 'Mudda 年間ダシャー（最初の支配星：火星）'],
	['indiachart', '年 Yoginī 大运（起 Sankata · 年基 360 日）', 'Yoginī Annual Dasha (starts from Sankata · 360-day year)', 'Yoginī 年間ダシャー（Sankata から開始 · 1年＝360日）'],
	['indiachart', '短寿 Alpa(约0-32)', 'Short Life Alpa (about 0–32)', '短寿 Alpa（約0〜32）'],
	['shusuan', '乾卦损家人元吉，主损家人、元吉、克妻、贵子、文职等象。', null, '乾卦「損・家人・元吉」：家人を損なう・元吉・妻を剋す・貴子・文官職などの象を表す。'],
	['sanshiunited', '6~15　戊子限', 'Ages 6–15 · Wu Zi Limit', '6〜15歳　戊子限'],
	['babylon auxchart', 'S.E.2301 年 Ayyaru(二月)22 日', 'S.E. 2301, Ayyaru (2nd Month), day 22', 'S.E.2301年 Ayyaru（2月）22日'],
	['babylon auxchart', 'S.E.2301 年 Ulūlu II(闰六月)3 日', 'S.E. 2301, Ulūlu II (Intercalary Month VI), day 3', 'S.E.2301年 Ulūlu II（閏6月）3日'],
	['lunarhead calendar', '二〇二六年冬月十九', '2026, 11th Month, Day 19', '旧暦2026年11月19日'],
	['zeri', '落宫', 'Palace', '落宮'],
	['astrochart', '落宫', 'House', 'ハウス'],
	['direction', '14 谐', '14th\u00a0harmonic', '14\u00a0ハーモニック'],
	// 印度过运与瑜伽依据:页面发出的是整行,不是半截
	['indiachart', '从月第 5 宫 · 白羊', 'House 5 from the Moon · Aries', '月から第5ハウス · 牡羊'],
	['indiachart', '从命第 5 宫 · 双鱼', 'House 5 from the Lagna · Pisces', 'ラグナから第5ハウス · 魚'],
	['indiachart', '从日第 12 宫 · 天秤', 'House 12 from the Sun · Libra', '太陽から第12ハウス · 天秤'],
	['indiachart', '吉位 · 被火星遮 Vedha', 'Favorable · Vedha obstruction by Mars', '吉位 · 火星の Vedha で遮られる'],
	['indiachart', '火星（从月第 5 宫 · 吉位 · 被土星遮 Vedha）', 'Mars (house 5 from the Moon · favorable · Vedha obstruction by Saturn)', '火星（月から第5ハウス · 吉位 · 土星の Vedha で遮られる）'],
	['indiachart', '白羊（从月第 5 宫）', 'Aries (house 5 from the Moon)', '牡羊（月から第5ハウス）'],
	['indiachart', '是（土星过月 8 宫）', 'Yes (Saturn transiting house 8 from the Moon)', 'はい（土星が月から第8ハウスをトランジット）'],
	['indiachart', '木星位于上升第4宫；木星在巨蟹，状态为旺相', 'Jupiter in house 4 from Lagna; Jupiter is in Cancer (dignity: exalted)', '木星がラグナから第4ハウスにある；木星は蟹にある（状態：高揚）'],
	['indiachart', '火星位于第5宫，状态为本宫', 'Mars is in house 5 (dignity: own sign)', '火星が第5ハウスにある（状態：自サイン）'],
	['indiachart', '第2宫主火星位于第4宫，状态为平常', 'The 2nd lord, Mars, is in house 4 (dignity: neutral)', '第2ハウスの支配星である火星が第4ハウスにある（状態：中立）'],
	['indiachart', '第6宫主土星位于第8宫', 'The 6th lord, Saturn, is in house 8', '第6ハウスの支配星である土星が第8ハウスにある'],
	['indiachart', '火星：自然凶星 主管 第4宫(角宫中性)、第9宫(三角吉) → 同主角宫与三角宫 ⇒ 瑜伽卡拉卡(最强吉) ；亦为 障碍星(第9宫主)', null, '火星：生来の凶星 · 支配 第4ハウス（ケンドラ・中立）、第9ハウス（トリコーナ・吉） → ケンドラとトリコーナを同時に支配 ⇒ ヨーガカーラカ（最強の吉星）；バーダカ（第9ハウスの支配星）でもある'],
	['indiachart', '巨蟹凶·天秤吉', 'Cancer (malefic) · Libra (benefic)', '蟹（凶）·天秤（吉）'],
	// 日文词表里写着「不另译」的字,有整行写法的照整行写法
	['indiachart', '觉梦', 'Swapna (dreaming)', 'スヴァプナ（夢）'],
	['indiachart', '态卧', 'Sayana (lying down)', 'シャヤナ（臥す）'],
	['indiachart', '· 觉警觉', '· Jagrat (awake)', '· ジャーグラト（覚醒）'],
	['indiachart', '· 态热切', '· Kautuka (eager)', '· カウトゥカ（熱意）'],
	['indiachart', '否（Ardhashtama）', 'No (Ardhashtama)', 'いいえ（Ardhashtama）'],
	['indiachart', '土星同时掌管角宫/三分宫：第4宫、第5宫；土星位于第6宫，状态为平常', 'Saturn rules both an angle and a trine: houses 4 and 5; Saturn is in house 6 (dignity: neutral)', '土星がケンドラとトリコーナを同時に支配：第4ハウス、第5ハウス；土星が第6ハウスにある（状態：中立）'],
	['lunarhead calendar', '二〇二六年正月初十', '2026, 1st Month, Day 10', '旧暦2026年1月10日'],
	['dunjia', '坤西南', 'Kun Southwest', '坤（南西）'],
	// 拖时间框的气泡报的是月份 / 日子;占星页的「数字 + 月 / 日 / 天」不是星符配星名
	['scrubtime', '5 月', 'May', '5月'],
	['scrubtime', '30 分', 'Min 30', '30分'],
	['scrubtime', '前100 年', '100 BCE', '紀元前100年'],
	['direction', '昼生盘 · 区间光体', 'Day chart · Sect light:', '昼チャート · セクトライト：'],
	['cnyibu', '15日', 'Day 15', '15日'],
	['ctl astrochart', '日 / 金', 'Sun / Venus', '日 / 金'],
	['mingother', '4月24日 巳时', '4th Month, Day 24, Si Hour', '4月24日 巳の刻'],
	['mingother', '闰4月24日 巳时（节气排作5月）', 'Leap 4th Month, Day 24, Si Hour (by solar term, month 5)', '閏4月24日 巳の刻（節気により5月とする）'],
	['mingother', '修羅道×2', 'Asura Realm ×2', '修羅道×2'],
	['jkplate cnyibu', '天午 · 将胜光 · 神卯 · 贵六合', 'Heaven Wu · General Sheng Guang · Spirit Mao · Gui Shen Liu He', '天午 · 将勝光 · 神卯 · 貴六合'],
	['direction', '宫位：7宫（角宫）', 'House: 7 (Angular)', '第7ハウス（アンギュラー）'],
	['babylon auxchart', '雇工头之前星 · β Ari (Sheratan) · 白羊 17(记录与实算有系统差)', "Front Star of the Hired Man's Head · β Ari (Sheratan) · Aries 17 (recorded value differs systematically from the computed one)", '雇われ人の頭の前の星 · β Ari (Sheratan) · 牡羊座 17（記録値と計算値に系統差あり）'],
	['shusuan', '来源 《果老星宗》十干化曜', 'Source: Ten-Stem Star Transformations in the Guo Lao Xing Zong', '出典：『果老星宗』の十干化曜'],
];

// 引擎直接出繁体的原文(太乙断语 / 策天标题):与简体写法同一条译文
const TRAD_ROWS = [
	['taiyi', '三門不具。', 'The Three Gates are not complete.', '三門が具わらない。'],
	['taiyi', '主將發', 'Host generals can deploy', null],
	['mingother', '天庫·午宮得宜', 'Tian Ku (Treasury) · Well Placed in Wu Palace', '天庫・午宮で宜しきを得る'],
	['mingother', '條件星未會命(參考)', 'Condition stars not meeting the Life Palace (for reference)', '条件星が命に会さない（参考）'],
];
test.each(TRAD_ROWS)('繁体原文 %s · %s', (scope, zh, en, ja)=>{
	expect(toEn(zh, scope)).toBe(en);
	expect(toEn(toHans(zh), scope)).toBe(en);
	if(ja){ expect(toJa(zh, scope)).toBe(ja); }
});

// 同一句话的繁体写法与简体写法不能各译各的(引擎有的出繁体、有的出简体,同一页上会两种说法)
test.each(['en', 'ja'])('%s:繁体键与简体键译法一致', (lang)=>{
	const load = (n)=>JSON.parse(fs.readFileSync(path.join(__dirname, `../${lang}/${n}.json`), 'utf8'));
	const ph = load('phrases');
	const bad = [];
	Object.keys(ph).forEach((k)=>{
		const s = enT2s(k);
		if(k.length < 4 || s === k || typeof ph[k] !== 'string' || typeof ph[s] !== 'string' || ph[s] === ph[k]){ return; }
		if(!KNOWN_TWINS.has(k)){ bad.push(`${k}：${ph[k]} / ${ph[s]}`); }
	});
	expect(bad).toEqual([]);
});

test.each(ROWS)('%s · %s', (scope, zh, en, ja)=>{
	if(en){ expect(toEn(zh, scope)).toBe(en); }
	expect(toJa(zh, scope)).toBe(ja);
});

test('拼起来的一句里左右括号宽度配成一样', ()=>{
	['艮(东北)（火局）', '南（巳午未·水局）忌修造动土'].forEach((zh)=>{
		expect(toJa(zh, 'calendar')).not.toMatch(/（[^（）()]*\)|\([^（）()]*）/);
	});
});

test('数字打头的「月 / 日 / 天」不当星符配星名', ()=>{
	['5 月', '8 日', '3 天', '5 月 — 8 日'].forEach((zh)=>{
		expect(toEn(zh, 'direction')).not.toMatch(/Moon|Sun|Uranus/);
	});
	expect(toEn('☽ 月', 'direction')).toBe('☽ Moon');
});
