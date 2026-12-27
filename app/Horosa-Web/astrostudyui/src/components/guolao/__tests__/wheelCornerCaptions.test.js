// 圆盘四角的说明文字:英文的四柱、宿度制式名很长,各排在最下一行(离盘最远),两块贴着底边;中文照旧。
import GuoLaoMoiraWheel from '../GuoLaoMoiraWheel';
import { UI_EN, SCRIPT_HANS, applyScriptMode, __resetScriptModeForTest, __setEnConverterForTest } from '../../../utils/scriptMode';

const cell = (s)=>({ stem: { cell: s[0] }, branch: { cell: s[1] } });
const ROOT = {
	params: { date: '2026-12-26', time: '00:11:46', lon: '119e19', lat: '26n04', doubingSu28: 0 },
	sunrise: '06:51:48', sunset: '17:14:25',
	nongli: { bazi: { year: cell('丙午'), month: cell('庚子'), day: cell('甲戌'), time: cell('甲子') } },
};
const FIELDS = { doubingSu28: { value: 1 } };
const blocks = (rootValue)=>{
	const g = GuoLaoMoiraWheel.prototype.renderSideText.call({ props: {} }, rootValue, null, FIELDS);
	return g.props.children.map((t)=>({ y: t.props.y, rows: t.props.children.map((k)=>`${k.props.children}`) }));
};
afterEach(()=>{ applyScriptMode(SCRIPT_HANS); __resetScriptModeForTest(); });

test('中文:四柱在流年之前,制式名在最上一行,位置不变', ()=>{
	const [left, right] = blocks(ROOT);
	expect(left.rows.findIndex((s)=>s.startsWith('四柱'))).toBeLessThan(left.rows.findIndex((s)=>s.startsWith('流年')));
	expect(right.rows[0].startsWith('静盘')).toBe(true);
	expect([left.y, right.y]).toEqual([438, 460]);
});

test('英文:长的两行排到最下,末行都落在离底边 20 的地方', ()=>{
	__resetScriptModeForTest(); __setEnConverterForTest((s)=>s); applyScriptMode(UI_EN);
	const [left, right] = blocks(ROOT);
	expect(left.rows[left.rows.length - 1].startsWith('四柱')).toBe(true);
	expect(right.rows[right.rows.length - 1].startsWith('静盘')).toBe(true);
	[left, right].forEach((b)=>expect(b.y + 22 * (b.rows.length - 1)).toBe(570));
});

test('有月出月落时右下多一行;没有就不留空行', ()=>{
	const more = blocks({ ...ROOT, moonRiseTime: '18:40:19', moonSetTime: '' })[1].rows;
	expect(more).toContain('月出：18:40:19 月落：—');
	expect(blocks(ROOT)[1].rows).toHaveLength(more.length - 1);
});
