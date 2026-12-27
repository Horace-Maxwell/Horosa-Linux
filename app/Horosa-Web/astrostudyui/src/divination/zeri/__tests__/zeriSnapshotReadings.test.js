// 择日快照的读数写成话:天星不露引擎的英文键与原始字典;印度那一刻的五要素一段只写一遍、座名与盘里一致。
import { buildIndiaZeriSnapshotExtra } from '../indiaZeriSnapshot';
import { buildTianxingSnapshot, tianxingActualText } from '../tianxingSnapshot';
import { buildReportDoc, localizeDoc, renderMarkdown } from '../../../utils/aiExport/report';
import { conditionSummaryText } from '../conditionGlyph';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa } from '../../../utils/scriptConvert/jaConverter';

const leaf = (type, params, more = {})=>({ kind: 'leaf', type, params, joiner: 'all', ...more });
const RAW = 'tithi16·vara4·月宿6·yoga25·lagna6';
const row = { start: '2026-12-25 00:00:00', end: '2026-12-26 12:12:54' };
const india = (leaves, actuals)=>buildIndiaZeriSnapshotExtra({
	cfg: { startDate: '2026-12-25', startTime: '00:00', endDate: '2027-01-23', endTime: '23:59' }, geo: { zone: '+08:00' },
	tree: { kind: 'group', children: leaves }, results: [row], explainRows: 3,
	explainAt: ()=>({ tree: { kind: 'group', op: 'all', pass: true, children: leaves.map((l, i)=>({ kind: 'leaf', type: l.type, pass: true, actual: actuals[i] })) } }),
});

test('印度:三条条件,五要素只在行上写一遍,条件底下只写自己那一项;室女 / 人马 / 宝瓶写成盘里的叫法', ()=>{
	const text = india([leaf('lagna', { values: [6, 9, 11] }), leaf('karana', { values: ['Vishti'] }), leaf('nak_pada', { body: 'Moon', values: [2] })], [RAW, RAW, `${RAW}·Moon宿足2`]);
	expect(text.match(/Tithi 16/g)).toHaveLength(1);
	expect(text).toMatch(/^1\. 2026-12-25 00:00:00 ~ 2026-12-26 12:12:54\(.+?\) 起时：Tithi 16（下弦第1日）·周四·月宿 Ardra·Yoga 25·上升 处女$/m);
	expect(text).toMatch(/· 设定 .*Lagna:处女\/射手\/水瓶 → 实际 上升 处女 ✓/);
	expect(text).toMatch(/· 设定 .*Vishti → 实际 — ✓/);
	expect(text).toMatch(/→ 实际 月亮在第 2 足 ✓/);
	expect(text).not.toMatch(/室女|人马|宝瓶|tithi\d|lagna\d/);
	const doc = (t)=>JSON.stringify(buildReportDoc('indiazeri', t, { level: 'full' }).sections.filter((s)=>/^zeri_(tiaojian|ruxuan)$/.test(s.id)));
	// 旧存档:每条都带着那一串,排出来的入选表与现在一样
	const full = 'Tithi 16（下弦第1日）·周四·月宿 Ardra·Yoga 25·上升 室女';
	const old = text.replace(/ 起时：.+$/m, '').replace('Lagna:处女/射手/水瓶', 'Lagna:室女/人马/宝瓶').replace('实际 上升 处女', `实际 ${full}`).replace('实际 —', `实际 ${full}`).replace('实际 月亮在第 2 足', `实际 ${full}·Moon宿足2`);
	expect(old.match(/Tithi 16/g)).toHaveLength(3);
	expect(doc(text)).toBe(doc(old));
	expect(doc(text)).toContain('处女');
});

test('天星:引擎的字典、英文键都写成话', ()=>{
	const say = (type, params, raw)=>tianxingActualText(raw, { type, params });
	expect(say('classical_pattern', { pattern: 'overcoming' }, "命中:{'over': '土', 'under': '月', 'aspect': 'square', 'type': 'x'}")).toBe('土星压着月亮（刑）');
	expect(say('light_dynamics', { item: 'translation' }, 'mover=月·from=金·to=土·at=3')).toBe('月亮把光从金星传给土星');
	expect(say('dignity_state', {}, '月 尊贵:ruler/term;速 +13°12′00″/日')).toBe('月亮处于庙、界；顺行；一天走 13°12′00″');
	expect(say('considerations', { item: 'voc' }, '月速 15°17′56″/日;月在巨蟹 11°30′18″')).toBe('月亮在巨蟹座 11°30′18″；一天走 15°17′56″');
	expect(say('temperament', {}, 'Chol3 Mela2 Sang1 Phle4')).toBe('胆汁 3；抑郁 2；多血 1；黏液 4');
	expect(say('distribution_state', {}, '分布实况见比较值')).toBe('');
	expect(say('aspect', {}, "实测不可得('planetA')")).toBe('实测不可得');
	expect(say('midpoint', {}, '中点 12°')).toBe('中点 12°');
});

test('天星:整份快照里没有大括号与英文键;恒星黄道写岁差的名字;报告新旧两种读数排出来一样', ()=>{
	const l = leaf('classical_pattern', { pattern: 'overcoming', over: 'Saturn', under: 'any', aspectKind: 'any' });
	const raw = "命中:{'over': '土', 'under': '月', 'aspect': 'square'}; {'over': '火', 'under': '日', 'aspect': 'trine'}";
	const text = buildTianxingSnapshot(null, {}, {}, {
		cfg: { startDate: '2026-12-25', startTime: '00:00', endDate: '2027-01-23', endTime: '23:59', gpsLon: 118.45, gpsLat: 31.63, zodiacal: 1, siderealAyanamsa: 'fagan_bradley', hsys: 0 },
		tree: { kind: 'group', children: [l] }, results: [row], explainRows: 3,
		explainAt: ()=>({ tree: { kind: 'group', op: 'all', pass: true, children: [{ kind: 'leaf', type: l.type, pass: true, actual: raw }] } }),
	});
	expect(text).toContain('→ 实际 土星压着月亮（刑）；火星压着太阳（拱） ✓');
	expect(text).not.toMatch(/\{|fagan_bradley|'over'/);
	const doc = (t)=>JSON.stringify(buildReportDoc('tianxing', t, { level: 'full' }).sections);
	const old = text.replace('土星压着月亮（刑）；火星压着太阳（拱）', raw);
	expect(old).not.toBe(text);
	expect(doc(text)).toBe(doc(old));
});

test('天星:得时的档位写名字,英文日文也译到;旧存档写代号的照样认', ()=>{
	const l = leaf('sect_joy', { item: 'hayyiz', planet: 'Sun', hayyizLevels: ['Hayyiz', 'DemiHayyiz'] });
	expect(conditionSummaryText(l)).toBe('查找 太阳 得时档：得时/半得时');
	const src = (want)=>`[起盘信息]\n时间：2026-12-25 15:14:06\n时区：+08:00\n\n[征象搜索配置]\n时间段：2026-12-25 00:00 → 2027-01-23 23:59\n\n[征象条件]\n查找 ${want}\n\n[命中区间]\n共 0 个区间：\n`;
	const md = (want, lang)=>renderMarkdown(localizeDoc(buildReportDoc('tianxing', src(want), { level: 'full' }), { lang, tr: (s, p)=>(lang === 'en' ? toEn(s, p) : (lang === 'ja' ? toJa(s, p) : s)) }));
	['太阳 得时档：得时/半得时', '太阳 得时(Hayyiz/DemiHayyiz)'].forEach((w)=>{
		expect(md(w, 'en')).toContain('Sun: in Hayyiz or in Demi-Hayyiz');
		expect(md(w, 'ja')).toMatch(/太[陽阳]：ハイズ・半ハイズ/);
	});
	expect(md('太阳 得时档：得时/半得时', 'hans')).toMatch(/太阳 得时档：得时\/半得时/);
});
