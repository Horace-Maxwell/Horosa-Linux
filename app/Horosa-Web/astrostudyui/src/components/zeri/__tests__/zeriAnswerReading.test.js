// 结果那一块:逐条判读怎么写、结果怎么排、哪些年份排不出盘;条件的挪动。
import { act } from 'react-dom/test-utils';
import { mountPage, pageProps } from './helpers/findPage';
import { readingOf, plainReading } from '../zeriExplainActual';
import { conditionText } from '../conditionSummaryDisplay';
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { eraProblem, moveBy, appendAt, GATE_CN2 } from '../zeriTreeOps';
import { groupRowsByDay, dayLevels, durationText, rowSpanText, rowFullText, monthsBetween, yearText, lunarDayText, dayGanzhiOfJdn, weekdayOfJdn, rowRoom } from '../zeriResultModel';
import { civilJdnOfDateStr } from '../../../utils/dateStrSafe';
import { absorbFieldCalibre, absorbPageCalibre, dropCalibreFromPatch, pageCalibreOf } from '../zeriCalibreSync';

const schoolOf = (key)=>SCHOOLS_FOR_TEST.find((s)=>s.key === key).school;
const leaf = (type, params, over)=>({ kind: 'leaf', type, params, negate: false, joiner: 'all', ...over });
const say = (key, ui, text)=>{ const r = readingOf(key, ui, text); return r.none ? null : r.leaf ? `${conditionText(schoolOf(key), r.leaf)}${r.more ? `，${r.more}` : ''}` : (r.parts ? r.parts.join('，') : r.text); };

describe('「实际」用条件自己的说法写', ()=>{
	// 读数套回条件自己的那句话:期望 = 同一家对「这一项取这个值」的写法,一字不差
	const as = (key, type, params)=>conditionText(schoolOf(key), leaf(type, params));
	test('七政:只取跟这条条件有关的那一项', ()=>{
		const raw = '金:寅宫·房宿·速+1.078';
		const at = (type, params, text)=>say('qizheng', leaf(type, params), text || raw);
		expect(at('body_in_gong', { body: '金', values: ['午'] })).toBe(as('qizheng', 'body_in_gong', { body: '金', values: ['寅'] }));
		expect(at('body_in_gong', { body: '金', values: ['午'] })).toMatch(/金在寅宫$/);
		expect(at('body_in_xiu', { body: '金', values: ['角'] })).toBe(as('qizheng', 'body_in_xiu', { body: '金', values: ['房'] }));
		// 庙旺:写出这一宫是什么状态(与引擎同一张表),再写落在哪一宫 —— 两样都写才对得上「庙 / 旺」这一问
		const dignity = readingOf('qizheng', leaf('dignity', { body: '金', values: ['庙', '旺'] }), raw);
		expect(conditionText(schoolOf('qizheng'), dignity.leaf)).toBe(as('qizheng', 'dignity', { body: '金', values: ['平'] }));
		expect(conditionText(schoolOf('qizheng'), dignity.moreLeaf)).toBe(as('qizheng', 'body_in_gong', { body: '金', values: ['寅'] }));
		expect(at('deg_lord', { body: '金', values: ['日'] })).toBe(as('qizheng', 'body_in_xiu', { body: '金', values: ['房'] }));
		expect(at('speed_state', { body: '金', state: 'retro' })).toMatch(/金顺，一天走 1\.078°$/);
		expect(at('speed_state', { body: '水', state: 'direct' }, '水:丑宫·斗宿·速-0.420')).toMatch(/水逆，一天走 0\.420°$/);
		expect(at('dignity_seven', { body: '木', values: ['庙'] }, '木:巳宫·张宿·速-0.109·态:无')).toBe('没有这几种状态');
		expect(at('dignity_seven', { body: '金', values: ['喜'] }, '金:酉宫·胃宿·速+0.882·态:垣/庙/乐')).toBe(as('qizheng', 'dignity_seven', { body: '金', values: ['垣', '庙', '乐'] }));
		// 引擎没给读数的(两颗星的关系、昼夜……)老实留空
		expect(at('body_rel', { bodyA: '日', bodyB: '月', rel: 'same' }, ' ')).toBeNull();
	});
	test('印度:从一串里挑出这一条问的', ()=>{
		const raw = 'tithi9·vara1·月宿7·yoga6·lagna5';
		const at = (type, params, extra)=>say('india', leaf(type, params), raw + (extra || ''));
		expect(at('tithi', { values: [2] })).toBe(as('india', 'tithi', { values: [9] }));
		expect(at('vara', { values: [4] })).toBe(as('india', 'vara', { values: [1] }));
		expect(at('vara', { values: [4] })).toMatch(/周一/);
		expect(at('nakshatra', { body: 'Moon', values: [4] })).toMatch(/Punarvasu/);
		expect(at('lagna', { values: [1] })).toMatch(/狮子/);
		expect(at('bhava_from_lagna', { body: 'Jupiter', group: 'kendra', values: [] }, '·Jupiter落第11宫')).toMatch(/11/);
		expect(at('panchaka', { mode: 'avoid', values: [] }, '·panchaka余5(无忌)')).toBe('五忌一个都没有');
		expect(at('panchaka', { mode: 'avoid', values: [] }, '·panchaka余6(Chora)')).toBe(as('india', 'panchaka', { mode: 'in', values: ['Chora'] }));
		// 引擎的读数里没有这颗星:不拿别的顶替
		expect(at('planet_sign', { body: 'Jupiter', values: [1] })).toBeNull();
		expect(at('nakshatra', { body: 'Sun', values: [1] })).toBeNull();
	});
	test('天星:紧凑读数拆成短话,不露引擎的字段名', ()=>{
		const at = (type, params, raw)=>say('tianxing', leaf(type, params), raw);
		expect(at('light_dynamics', { item: 'translation' }, 'mover=日·from=木·to=金;mover=日·from=木·to=火')).toBe('太阳把光从木星传给金星，太阳把光从木星传给火星');
		expect(at('light_dynamics', { item: 'frustration' }, 'frustrated=日·via=火·to=月·rOriginal=8.01')).toBe('太阳要会火星，火星先会了月亮');
		expect(at('classical_pattern', { pattern: 'overcoming' }, "命中：{'over': '日', 'under': '土', 'aspect': 'square'}; {'over': '月', 'under': '木', 'aspect': 'sextile'}")).toBe('太阳压着土星（刑），月亮压着木星（六合）');
		expect(at('numeric', { field: 'Decl' }, '日 Decl = -23.4372')).toBe('太阳赤纬 -23.4372°');
		expect(at('numeric', { field: 'Lat' }, '日 Lat = -0.0000')).toBe('太阳黄纬 0.0000°');
		expect(at('reception', {}, '月位含金尊贵:face/exile;金位含月尊贵:无')).toBe('月亮在金星的面、陷，金星不在月亮的尊贵处');
		expect(at('dignity_state', {}, '月 尊贵:无;速 -0.929°/日')).toBe('月亮没有本质尊贵，逆行，一天走 0.929°');
		expect(at('degree_state', { item: 'quality' }, '月在双子 2°12′;第5宿;单度主=月;Darijan=水;度质=B')).toBe('月亮在双子座 2°12′，这一度是明度');
		expect(at('lifespan_state', {}, '生命主=sun;寿主=土;家主=土;盘主=木;受克')).toBe('生命主是太阳，寿主星是土星，家主星是土星，盘主星是木星，生命主受克');
		expect(at('temperament', {}, 'Chol7 Mela2 Sang2 Phle3')).toBe('胆汁 7，抑郁 2，多血 2，黏液 3');
		// 引擎只报「此刻是不是这颗星的时」,问日主星时对不上,老实留空
		expect(at('planetary_hour', { kind: 'hour_ruler' }, '水 此刻值时')).toBe('这会儿是水星时');
		expect(at('planetary_hour', { kind: 'day_ruler' }, '水 此刻值日')).toBe('这一天是水星日');
		expect(at('planetary_hour', { kind: 'day_ruler' }, '水 此刻非值日')).toBe('这一天不是水星日');
		expect(at('cusp_state', {}, '—')).toBeNull();
	});
	test('其余几家:半角标点换成中文标点,时刻里的冒号不动', ()=>{
		expect(plainReading('命中 丙@中5宫')).toBe('丙在中5宫');
		expect(plainReading('三传:辛未→空亥→丁卯(空标1处)')).toBe('三传：辛未→空亥→丁卯（空标1处）');
		expect(plainReading('09:30 起')).toBe('09:30 起');
	});
});

describe('点开一条:每个条件一行', ()=>{
	const open = async (file, tree, explain)=>{
		const page = mountPage(file);
		page.render(pageProps({ results: [{ start: '2026-01-01 09:00', end: '2026-01-01 11:00', pick: '2026-01-01 09:03:00', durationMin: 120 }], tree, resultTree: tree, onExplain: jest.fn(async ()=>({ tree: explain })) }));
		await act(async ()=>{ page.all('.zr-hit-main', page.host)[0].click(); await Promise.resolve(); await Promise.resolve(); });
		return page;
	};
	test('「不要」的条件并成一行,合不合是取反之后的', async ()=>{
		const tree = { kind: 'group', negate: false, joiner: 'all', children: [leaf('speed_state', { body: '金', state: 'retro' }, { negate: true }), leaf('body_in_gong', { body: '月', values: ['午'] })] };
		const page = await open('QizhengZeriWorkbench', tree, { kind: 'group', op: 'all', pass: false, children: [
			{ kind: 'group', op: 'not', pass: true, children: [{ kind: 'leaf', type: 'speed_state', pass: false, actual: '金:寅宫·房宿·速+1.078' }] },
			{ kind: 'leaf', type: 'body_in_gong', pass: false, actual: '月:未宫·井宿·速+13.880' },
		] });
		const rows = page.all('.zr-answer-scroll .zr-ex-leaf:not(.zr-ex-head)', page.host).map((x)=>[...x.children].map((c)=>c.textContent));
		expect(page.all('.zr-answer-scroll .zr-ex-gate', page.host).length).toBe(0);
		expect(rows.length).toBe(2);
		expect(rows[0][0]).toMatch(/^非.*金逆$/);
		expect(rows[0][1]).toMatch(/金顺/);
		expect(rows[1][0]).toMatch(/^(?!非).*月在午宫$/);
		expect(rows[1][1]).toMatch(/月在未宫$/);
		expect(page.all('.zr-answer-scroll .zr-ex-leaf [role="img"]', page.host).map((x)=>x.getAttribute('aria-label'))).toEqual(['符合', '不符合']);
		page.unmount();
	});
	test('嵌着的一组写清是哪种门,取反的组也写明', async ()=>{
		const grp = { kind: 'group', negate: true, joiner: 'all', children: [leaf('body_in_gong', { body: '月', values: ['午'] }), leaf('body_in_gong', { body: '日', values: ['午'] }, { joiner: 'any' })] };
		const tree = { kind: 'group', negate: false, joiner: 'all', children: [leaf('asc_gong', { values: ['子'] }), grp] };
		const page = await open('QizhengZeriWorkbench', tree, { kind: 'group', op: 'all', pass: true, children: [
			{ kind: 'leaf', type: 'asc_gong', pass: true, actual: '' },
			{ kind: 'group', op: 'not', pass: true, children: [{ kind: 'group', op: 'any', pass: false, children: [
				{ kind: 'leaf', type: 'body_in_gong', pass: false, actual: '月:未宫·井宿·速+13.880' }, { kind: 'leaf', type: 'body_in_gong', pass: false, actual: '日:戌宫·壁宿·速+0.986' },
			] }] },
		] });
		const gates = page.all('.zr-answer-scroll .zr-ex-gate', page.host);
		expect(gates.map((x)=>[x.firstChild.textContent, x.querySelector('[role="img"]').getAttribute('aria-label')])).toEqual([[`非${GATE_CN2.any}`, '符合']]);
		expect(page.all('.zr-answer-scroll .zr-ex-leaf:not(.zr-ex-head)', page.host).length).toBe(3);
		page.unmount();
	});
	test('跨到后天的起止列放宽、写上日期;只跨一天写「次日」', ()=>{
		const page = mountPage('QizhengZeriWorkbench');
		page.render(pageProps({ results: [{ start: '2026-01-01 09:00', end: '2026-01-04 11:00', pick: '2026-01-01 09:03:00', durationMin: 4440 }] }));
		page.choose('按天');
		expect(page.host.querySelector('.zr-days').classList.contains('is-long')).toBe(true);
		expect(page.host.querySelector('.zr-hit-time').textContent).toBe('09:00–1月4日 11:00');
		page.unmount();
		const lr = mountPage('LiurengZeriWorkbench');
		lr.render(pageProps({ results: [{ start: '2026-01-01 23:00', end: '2026-01-02 01:00', pick: '2026-01-01 23:03:00', durationMin: 120 }] }));
		lr.choose('按天');
		expect(lr.host.querySelector('.zr-days').classList.contains('is-long')).toBe(false);
		expect(lr.host.querySelector('.zr-hit-time').textContent).toBe('23:00–次日 01:00');
		lr.unmount();
	});
});

describe('排不出盘的年份:开始之前就说', ()=>{
	const cfg = (a, b)=>({ startDate: a, endDate: b });
	test('本地七家只到公元 1—9999 年', ()=>{
		expect(eraProblem(cfg('-0500-03-20', '-0500-03-25'), schoolOf('liureng'), [])).toMatch(/公元 1–9999 年/);
		expect(eraProblem(cfg('-0001-12-20', '0001-01-05'), schoolOf('huangli'), [])).toMatch(/公元 1–9999 年/);
		expect(eraProblem(cfg('0001-01-01', '0001-01-05'), schoolOf('bazi'), [])).toBe('');
	});
	test('走星历的三家公元前照排;只拦要当地日出的条件', ()=>{
		expect(eraProblem(cfg('-0500-03-20', '-0500-03-25'), schoolOf('qizheng'), [leaf('day_night', { value: 'day' })])).toBe('');
		expect(eraProblem(cfg('-0500-03-20', '-0500-03-25'), schoolOf('india'), [leaf('tithi', { values: [2] })])).toBe('');
		expect(eraProblem(cfg('-0500-03-20', '-0500-03-25'), schoolOf('india'), [leaf('vara', { values: [2] }), leaf('vara', { values: [3] }), leaf('panchaka', {})])).toBe(`公元前算不出当地日出，按日出划分的条件不可用：${['vara', 'panchaka'].map((t)=>schoolOf('india').types[t].label).join('、')}`);
		expect(eraProblem(cfg('2026-03-20', '2026-03-25'), schoolOf('india'), [leaf('vara', { values: [2] })])).toBe('');
	});
	test('按钮按不下去,并写出原因', ()=>{
		const page = mountPage('LiurengZeriWorkbench');
		page.render(pageProps({ cfg: { startDate: '-0500-03-20', startTime: '00:00', endDate: '-0500-03-25', endTime: '23:59' }, tree: { ...{ kind: 'group', joiner: 'all', negate: false }, children: [leaf('hour_zhi', { values: ['午'] })] } }));
		expect(page.btn('择时').disabled).toBe(true);
		expect(page.host.querySelector('.horosa-zeri-run-problem').textContent).toMatch(/公元 1–9999 年/);
		page.unmount();
	});
});

describe('结果的整理', ()=>{
	const R = (start, end, durationMin)=>({ start, end, durationMin });
	test('按天分组:带星期、农历、日柱；跨天的算在开始那天', ()=>{
		const g = groupRowsByDay([R('2026-10-17 22:00', '2026-10-18 02:00', 240), R('2026-10-17 23:30', '2026-10-17 23:50', 20), R('2026-10-19 01:00', '2026-10-19 03:00', 120)]);
		expect(g.map((x)=>[x.date, x.weekday, x.ganzhi, x.rows.length])).toEqual([['2026-10-17', '周六', '甲子', 2], ['2026-10-19', '周一', '丙寅', 1]]);
		expect(g[0].lunar).toBe('九月初八');
	});
	test('月历带深浅按当天合适的钟头数;跨天的分到两天', ()=>{
		const lv = dayLevels([R('2026-10-17 22:00', '2026-10-18 05:00', 420)], false);
		expect(lv.get(civilJdnOfDateStr('2026-10-17')).level).toBe(1);
		expect(lv.get(civilJdnOfDateStr('2026-10-18')).level).toBe(2);
		expect(dayLevels([{ start: '2026-10-17', end: '2026-10-18', days: 2 }], true).size).toBe(2);
	});
	test('公元前也排得出月历，年份写「公元前」', ()=>{
		const m = monthsBetween('-0500-03-20', '-0500-04-02');
		expect(m.map((x)=>[x.year, x.month])).toEqual([[-500, 3], [-500, 4]]);
		expect(yearText(-500)).toBe('公元前 500 年');
		expect(lunarDayText('-0500-03-20')).toBe('');
	});
	test('时长与起止的写法', ()=>{
		expect([20, 60, 90, 1440, 3600].map((m)=>durationText({ durationMin: m }))).toEqual(['20 分钟', '1 小时', '1 小时 30 分', '1 天', '2 天 12 小时']);
		// 时长照起止两头相减:写出来的时长跟写出来的起止对得上
		expect(durationText({ start: '2026-12-22 00:00', end: '2026-12-22 20:15', durationMin: 1215.7 })).toBe('20 小时 15 分');
		expect(durationText({ start: '2026-12-23 23:00', end: '2026-12-24 01:00', durationMin: 119.6 })).toBe('2 小时');
		expect(rowSpanText(R('2026-12-31 23:00', '2027-01-02 01:00'))).toEqual({ from: '23:00', to: '2027年1月2日 01:00' });
		expect(rowFullText({ start: '2026-10-17', end: '2026-10-19' }, true)).toBe('2026-10-17 ~ 2026-10-19');
	});
	test('日柱、星期与历表一致', ()=>{
		const j = civilJdnOfDateStr('2028-04-03');
		expect([dayGanzhiOfJdn(j), weekdayOfJdn(j)]).toEqual(['戊午', '周一']);
	});
});

describe('条件的挪动与添加', ()=>{
	const L = (id, joiner)=>leaf('hour_zhi', { id }, joiner ? { joiner } : {});
	const ids = (n)=>(n.children ? n.children.map((c)=>(c.children ? ids(c) : `${c.joiner === 'any' ? '|' : ''}${c.params.id}`)) : []);
	const root = (kids)=>({ kind: 'group', negate: false, joiner: 'all', children: kids });
	test('上移下移:连接词留在原来的位置', ()=>{
		expect(ids(moveBy(root([L('a'), L('b', 'any'), L('c')]), [2], -1))).toEqual(['a', '|c', 'b']);
		const t = root([L('a'), L('b')]);
		expect(moveBy(t, [1], 1)).toEqual(t);
	});
	test('加进根或某一组的末尾:别处原样,不改动原来那棵树', ()=>{
		const t = root([L('a'), { kind: 'group', negate: false, joiner: 'any', children: [L('b')] }]);
		expect(ids(appendAt(t, [], [L('c')]))).toEqual(['a', ['b'], 'c']);
		const g = appendAt(t, [1], [L('c'), L('d', 'any')]);
		expect(ids(g)).toEqual(['a', ['b', 'c', '|d']]);
		expect(g.children[0]).toBe(t.children[0]);
		expect(ids(t)).toEqual(['a', ['b']]);
	});
	test('组里的几条上移下移只在组里动:连接门留在原来的位置，挪到首行的那条不丢自己的', ()=>{
		const t = root([L('a'), { kind: 'group', negate: true, joiner: 'any', children: [L('b'), L('c', 'any')] }]);
		const up = moveBy(t, [1, 1], -1);
		expect(ids(up)).toEqual(['a', ['|c', '|b']]);
		expect(up.children[1].negate).toBe(true);
		expect(moveBy(t, [1, 0], -1)).toEqual(t);
	});
});

describe('口径两边同一套', ()=>{
	test('盘上左栏改的起盘字段收进择日的口径;认不出的不收', ()=>{
		expect(absorbFieldCalibre({ timeAlg: 1 }, { timeAlg: { value: 0 }, date: { value: 'x' } }, 'bazi')).toEqual({ timeAlg: 0 });
		const o = { su28Mode: 2 };
		expect(absorbFieldCalibre(o, { doubingSu28: { value: 1 } }, 'qizheng')).toBe(o);
		expect(absorbFieldCalibre(o, { doubingSu28: { value: 3 } }, 'qizheng')).toEqual({ su28Mode: 3 });
	});
	test('择日改了口径,盘上的旧覆盖让位,别的覆盖留着', ()=>{
		expect(dropCalibreFromPatch({ timeAlg: { value: 0 }, phaseType: { value: 1 }, lon: { value: '1e0' } }, 'bazi')).toEqual({ lon: { value: '1e0' } });
	});
	test('页面口径只收这一次真变了的(太乙日界也收)', ()=>{
		const prev = pageCalibreOf({ tn: 0, after23NewDay: 1 }, 'taiyi');
		expect(absorbPageCalibre({ tn: 2 }, { tn: 0, after23NewDay: 0 }, prev, 'taiyi')).toEqual({ tn: 2, after23NewDay: 0 });
	});
});

describe('八字、太乙的读数写成词', ()=>{
	test('十神写全名,空亡写明是哪一柱', ()=>{
		expect(readingOf('bazi', { type: 'shishen_at' }, '年比 月官 日日元 时食')).toEqual({ parts: ['年干比肩', '月干正官', '时干食神'] });
		expect(readingOf('bazi', { type: 'zhu_xunkong' }, '日空子丑')).toEqual({ parts: ['日柱空亡在子、丑'] });
		expect(readingOf('bazi', { type: 'zhu_xunkong' }, '年空子丑 时空寅卯')).toEqual({ parts: ['年柱空亡在子、丑', '时柱空亡在寅、卯'] });
		expect(readingOf('bazi', { type: 'hour_ganzhi' }, '时柱:庚申')).toEqual({ text: '时柱:庚申' });
	});
	test('分野的「气」不重字', ()=>{
		expect(readingOf('taiyi', { type: 'x' }, '太乙4宫:震卦·日门·徐州·绝气气').text).toBe('太乙4宫:震卦·日门·徐州·绝气');
	});
});

test('日文界面的农历写成「旧暦11月14日」,换回中文是「冬月十四」', ()=>{
	const m = require('../../../utils/scriptMode');
	const spy = jest.spyOn(m, 'currentScriptMode');
	expect(lunarDayText('2026-12-22')).toBe('冬月十四');
	spy.mockReturnValue(m.UI_JA);
	expect(lunarDayText('2026-12-22')).toBe('旧暦11月14日');
	spy.mockRestore();
});

test('结果清单窄了先把课局另起一行,再窄把日期放到上头;量不到宽时照宽的排', ()=>{
	expect(rowRoom(0)).toBe('');
	expect(rowRoom(927)).toBe('');
	expect(rowRoom(880, { long: true, longLabels: true })).toBe('tight');
	expect(rowRoom(880, { longLabels: true })).toBe('');
	expect(rowRoom(700)).toBe('tight');
	expect(rowRoom(584)).toBe('narrow');
	expect(rowRoom(584, { flat: true })).toBe('tight');
});

test('日文界面里黄历「嫁娶:宜(嫁娶)」的标点是全角', ()=>{
	const React = require('react');
	const { renderToStaticMarkup } = require('react-dom/server');
	const { readingNodes } = require('../zeriExplainActual');
	const m = require('../../../utils/scriptMode');
	const spy = jest.spyOn(m, 'currentScriptMode').mockReturnValue(m.UI_JA);
	const html = renderToStaticMarkup(React.createElement('i', null, readingNodes({ key: 'huangli', types: {} }, null, '嫁娶:宜(嫁娶/纳采)', true)));
	spy.mockRestore();
	expect(html.replace(/<[^>]+>/g, '')).toBe('嫁娶：宜（嫁娶、纳采）');
});

test('英文 / 日文界面里太乙、紫微的读数:局与三元只写内容,日文的冒号括号用全角', ()=>{
	const React = require('react');
	const { renderToStaticMarkup } = require('react-dom/server');
	const { readingNodes } = require('../zeriExplainActual');
	const m = require('../../../utils/scriptMode');
	const say2 = (mode, text)=>{
		const spy = jest.spyOn(m, 'currentScriptMode').mockReturnValue(mode);
		try{ return renderToStaticMarkup(React.createElement('i', null, readingNodes({ key: 'taiyi', types: {} }, null, text, true))).replace(/<[^>]+>/g, ''); }finally{ spy.mockRestore(); }
	};
	expect(say2(m.UI_EN, '局:阳遁五十一局')).toBe('阳遁五十一局');
	expect(say2(m.UI_EN, '三元:下元(第三纪丙子元·下元)')).toBe('下元');
	expect(say2(m.UI_EN, '格局:文昌对')).toBe('格局:文昌对');
	expect(say2(m.UI_JA, '格局:文昌对')).toBe('格局：文昌对');
	expect(say2(m.UI_JA, '来因宫:财帛(年干丙)')).toBe('来因宫：财帛（年干丙）');
	expect(say2(m.UI_JA, '命主:文曲')).toBe('命主星：文曲');
	expect(say2(m.UI_JA, '三传:辛未→空亥→丁卯(空标1处)')).toBe('三传:辛未→空亥→丁卯(空标1处)');
});

describe('英文 / 日文档按栏写的条件', ()=>{
	const React = require('react');
	const { renderToStaticMarkup } = require('react-dom/server');
	const { conditionNodes } = require('../conditionSummaryDisplay');
	const { tianxingReading } = require('../zeriSkyReading');
	const m = require('../../../utils/scriptMode');
	const html = (mode, ...args)=>{
		const spy = jest.spyOn(m, 'currentScriptMode').mockReturnValue(mode);
		try{ return renderToStaticMarkup(React.createElement('i', null, conditionNodes(...args))); }finally{ spy.mockRestore(); }
	};
	const words = (s)=>s.replace(/<[^>]+>/g, '');
	const retro = leaf('speed_state', { body: '金', state: 'retro' });
	test('🔴 七政的「金」是金星，不写成五行的金;五行那一栏的「金」不动', ()=>{
		expect(words(html(m.UI_JA, schoolOf('qizheng'), retro))).toContain('金星');
		expect(words(html(m.UI_EN, schoolOf('qizheng'), retro))).toContain('Venus');
		expect(words(html(m.UI_EN, schoolOf('bazi'), leaf('nayin_wuxing', { pillar: 'day', values: ['金'] })))).not.toContain('Venus');
	});
	test('条件名一行,各项设定另起一行;「这一刻是」那一格不再重复条件名', ()=>{
		const full = html(m.UI_EN, schoolOf('qizheng'), retro);
		expect(full).toContain('class="zr-seg-rest"');
		expect(full).toContain('class="zr-seg-key"');
		const short = html(m.UI_EN, schoolOf('qizheng'), retro, true);
		expect(short).toContain('zr-seg-rest is-only');
		expect(words(short).length).toBeLessThan(words(full).length);
	});
	test('天星读数里的庙旺刑冲写成不会认错的词', ()=>{
		const spy = jest.spyOn(m, 'currentScriptMode').mockReturnValue(m.UI_EN);
		expect(tianxingReading('reception', {}, '月位含木尊贵:exalt/trip;木位含月尊贵:无')).toEqual(['月亮在木星的旺宫、三分位', '木星不在月亮的尊贵处']);
		spy.mockRestore();
		expect(tianxingReading('reception', {}, '月位含木尊贵:exalt/trip;木位含月尊贵:无')[0]).toBe('月亮在木星的旺、三分');
		expect(tianxingReading('dignity_state', {}, '月 尊贵:ruler/term;速 +13.200°/日')[0]).toBe('月亮处于庙、界');
	});
});
