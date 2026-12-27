// 择日用起来的几处(十家同一套壳):
//   还没开始就看得出为什么不能找(空的分组 / 起止颠倒 / 参数没填)并禁用按钮;用事人本命有出生地、改了出生信息提示重新解析、解析失败明说;
//   快捷范围按所选地点的「今天」;结果可按时长排、导出 CSV 与日历文件、标出当前盘在哪一行;
//   从头到尾键盘走得通、读屏读得出:点选一行是按钮、选中状态读得出、参数控件有读屏名;概览浮窗是对话框且打开接焦点、关掉交回。
// 只替换存文件本身;其余(存后提示用的 describeSaveResult 等)用真实现,否则存后提示在异步回调里抛错、整个测试进程退出
jest.mock('../../../utils/fileSave', ()=>({ ...jest.requireActual('../../../utils/fileSave'), saveBlobSmart: jest.fn(()=>'saved') }));

import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { newBaziLeaf, newBaziGroup, compileBaziTree, BAZI_CONDITION_TYPES } from '../../../divination/zeri/baziZeriConditionTypes';
import { RANGE_INVALID_MSG } from '../../../divination/zeri/scanOrchestrator';
import { zeriNow } from '../zeriHostUtils';
import { civilJdnOfDateStr, civilDateStrOfJdn } from '../../../utils/dateStrSafe';
import { shuziReportProblem } from '../qimenWorkbenchFields';
import ZeriFloatPanel from '../ZeriFloatPanel';
import { mountPage, pageProps } from './helpers/findPage';

const { saveBlobSmart } = require('../../../utils/fileSave');

let pg = null;
beforeEach(()=>{ window.localStorage.clear(); });
afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } document.body.innerHTML = ''; jest.clearAllMocks(); });

const leaf = ()=>newBaziLeaf('shensha_has');
const props = (over)=>pageProps({ tree: { kind: 'group', children: [leaf()] }, ...over });
const open = (file, p)=>{ if(!pg){ pg = mountPage(file); } pg.render(p); return pg; };
const problem = ()=>{ const el = pg.host.querySelector('.horosa-zeri-run-problem'); return el ? el.textContent : null; };

describe('还没开始就看得出为什么不能找', ()=>{
	test('🔴 有一组空着:按钮禁用并写明(编译也不放过:子分组报「存在空的条件分组」、整棵空报「条件列表为空」)', ()=>{
		const tree = { kind: 'group', children: [leaf(), newBaziGroup('any')] };
		open('BaziZeriWorkbench', props({ tree }));
		expect(pg.btn('择时').disabled).toBe(true);
		expect(problem()).toContain('存在空的条件分组');
		expect(()=>compileBaziTree(tree)).toThrow('存在空的条件分组');
		expect(()=>compileBaziTree({ kind: 'group', children: [] })).toThrow('条件列表为空');
	});
	test('一条条件都没有:按钮禁用,说清先做什么;整页另有常用条件可以直接点', ()=>{
		open('BaziZeriWorkbench', props({ tree: { kind: 'group', children: [] } }));
		expect(pg.btn('择时').disabled).toBe(true);
		expect(pg.btn('清空全部').disabled).toBe(true);
		expect(pg.host.querySelector('.zr-chosen').textContent).toContain('左侧构造后点「添加到列表」');
		pg.click('常用条件');
		expect(pg.all('.ant-dropdown-menu-item').length).toBeGreaterThan(0);
	});
	test('起止颠倒(同一天 18:00 → 06:00):按钮禁用', ()=>{
		open('BaziZeriWorkbench', props({ cfg: { startDate: '2026-01-01', startTime: '18:00', endDate: '2026-01-01', endTime: '06:00' } }));
		expect(pg.btn('择时').disabled).toBe(true);
		expect(problem()).toBe(RANGE_INVALID_MSG);
	});
	test('🔴 数字起局没填报数:禁用并写明(此前静默退回拆补)', ()=>{
		expect(shuziReportProblem('')).toContain('留空会退回节气拆补');
		expect(shuziReportProblem('12a')).toContain('须全是数字');
		expect(shuziReportProblem('168')).toBe('');
		const { newQimenLeaf } = require('../../../divination/zeri/qimenConditionTypes');
		open('QimenZeriWorkbench', props({ options: { qijuMethod: 'shuzi', shuziReportNumber: '' }, tree: { kind: 'group', children: [newQimenLeaf('pattern_ji')] } }));
		expect(pg.btn('找局').disabled).toBe(true);
		expect(problem()).toContain('报数');
	});
	test('🔴 条件里的数字清空了：不许按 0 或内置默认去找，也加不进列表', ()=>{
		const type = Object.keys(BAZI_CONDITION_TYPES).find((k)=>BAZI_CONDITION_TYPES[k].fields.some((f)=>f.kind === 'number' && !f.showIf));
		const l = newBaziLeaf(type);
		const f = BAZI_CONDITION_TYPES[type].fields.find((x)=>x.kind === 'number' && !x.showIf);
		open('BaziZeriWorkbench', props({ tree: { kind: 'group', children: [{ ...l, params: { ...l.params, [f.key]: '' } }] } }));
		expect(pg.btn('择时').disabled).toBe(true);
		expect(problem()).toContain(BAZI_CONDITION_TYPES[type].label);
		pg.pick(0);   // 载回「构造条件」:同一个空框,添加与替换都按不下去
		expect(pg.btn('添加到列表').disabled).toBe(true);
		expect(pg.btn('替换选中').disabled).toBe(true);
	});
	test('一切就绪:按钮可点、不出原因行;点了就开始', ()=>{
		const p = props();
		open('BaziZeriWorkbench', p);
		expect(pg.btn('择时').disabled).toBe(false);
		expect(problem()).toBe(null);
		pg.click('择时');
		expect(p.onRun).toHaveBeenCalledTimes(1);
	});
	test('正在找:换到结果那一块,点「取消」停下;停下之前回不到条件那一块,不会再点一次开始', ()=>{
		const p = props({ scanning: true, progress: { done: 1, total: 4, hits: 2, at: '2026-01-01' } });
		open('BaziZeriWorkbench', p);
		expect(pg.btn('择时')).toBeFalsy();
		expect(pg.btn('← 返回条件').disabled).toBe(true);
		pg.click('取消');
		expect(p.onCancelScan).toHaveBeenCalledTimes(1);
	});
});

describe('用事人本命', ()=>{
	const birth = { date: '1990-01-01', time: '12:00', gender: 1, zone: '+08:00', gpsLat: 40.7128, gpsLon: -74.006 };
	const natalRow = ()=>pg.host.querySelector('.zr-natal').textContent;
	test('🔴 改了出生信息提示重新解析;解析失败明说;点「清除」去掉本命', ()=>{
		const p = props({ natal: { label: '甲子年 乙丑日' }, natalInput: birth });
		open('BaziZeriWorkbench', p);
		expect(natalRow()).not.toContain('出生信息已改');
		pg.render({ ...p, natalInput: { ...birth, date: '1991-01-01' } });
		expect(natalRow()).toContain('出生信息已改，点「解析本命」更新');
		pg.click('解析本命');
		expect(p.onResolveNatal).toHaveBeenCalledTimes(1);
		expect(document.body.textContent).toContain('没解析出本命');   // onResolveNatal 返回 null
		pg.click('清除');
		expect(p.onClearNatal).toHaveBeenCalledTimes(1);
	});
	test('没填出生时间:「解析本命」按不下去；换性别只动性别', ()=>{
		const p = props({ natalInput: { ...birth, date: '' } });
		open('BaziZeriWorkbench', p);
		expect(pg.btn('解析本命').disabled).toBe(true);
		const drop = pg.openSelect(pg.host.querySelector('.zr-natal'));
		act(()=>{ pg.all('.ant-select-item-option', drop).find((o)=>o.textContent === '女').click(); });
		expect(p.onNatalInputChange).toHaveBeenCalledWith({ ...birth, date: '', gender: 0 });
	});
	test('出生地与时区写在旁边', ()=>{
		open('BaziZeriWorkbench', props({ natal: { label: '甲子年 乙丑日' }, natalInput: { ...birth, zone: '-05:00', pos: '纽约' } }));
		expect(natalRow()).toContain('纽约');
		expect(natalRow()).toContain('UTC-05:00');
		expect(natalRow()).toContain('甲子年 乙丑日');
	});
	test('用了「本命」条件却没填是谁:写明这一组不生效(照样能找)', ()=>{
		const type = Object.keys(BAZI_CONDITION_TYPES).find((k)=>BAZI_CONDITION_TYPES[k].category === '本命');
		open('BaziZeriWorkbench', props({ tree: { kind: 'group', children: [newBaziLeaf(type)] } }));
		expect(natalRow()).toContain('未设(「本命」组条件不生效)');
		expect(pg.btn('择时').disabled).toBe(false);
	});
	test('本命用到的时区从输入框来(海外出生不再写死东八区)', ()=>{
		const { resolveNatal } = require('../BaziZeriMain');
		const a = resolveNatal({ date: '1990-02-04', time: '05:30', zone: '+08:00', gender: 1 });
		const b = resolveNatal({ date: '1990-02-04', time: '05:30', zone: '-05:00', gender: 1 });
		expect(a && b).toBeTruthy();
		expect(a.label).not.toBe(b.label);   // 立春前后:按纽约钟面已过立春、按北京未过,年柱不同
	});
});

describe('快捷范围', ()=>{
	test('🔴 「今日 / 7天」按所选地点的今天(不按本机钟面、也不按东八区)', ()=>{
		// 钉住此刻:UTC 2026-06-01 20:00 —— 东八区已是 06-02,西十区还是 06-01
		jest.useFakeTimers('modern');
		jest.setSystemTime(new Date('2026-06-01T20:00:00Z'));
		try{
			const p = props({ geo: { gpsLat: 30, gpsLon: 120, zone: '-10:00' } });
			open('BaziZeriWorkbench', p);
			pg.click('7天');
			const { today } = zeriNow('-10:00');
			expect(today).toBe('2026-06-01');
			expect(p.onCfgChange).toHaveBeenCalledWith({ startDate: '2026-06-01', startTime: '00:00', endDate: civilDateStrOfJdn(civilJdnOfDateStr(today) + 6), endTime: '23:59' });
		}finally{
			jest.useRealTimers();
		}
	});
	test('黄历的范围按实际跨度命名(不叫「本月」「三月」)', ()=>{
		open('HuangliZeriWorkbench', props({ tree: { kind: 'group', children: [] } }));
		expect(pg.btn('30天')).toBeTruthy();
		expect(pg.btn('三个月')).toBeTruthy();
		expect(pg.btn('本月')).toBeFalsy();
		expect(pg.btn('三月')).toBeFalsy();
	});
	test('🔴 黄历挑一件事:只加条件，不动你选的起止(一进来就是三个月,见宿主初值)', ()=>{
		const p = props({ tree: { kind: 'group', children: [] }, cfg: { startDate: '2026-06-01', endDate: '2026-06-01' } });
		open('HuangliZeriWorkbench', p);
		pg.menu('常用条件', '宜嫁娶');
		expect(p.onTreeChange.mock.calls[0][0].children[0].params.event).toBe('嫁娶');
		expect(p.onCfgChange).not.toHaveBeenCalled();
		const HuangliZeriMain = require('../HuangliZeriMain').default;
		const cfg = new HuangliZeriMain({}).state.cfg;
		expect(civilJdnOfDateStr(cfg.endDate) - civilJdnOfDateStr(cfg.startDate)).toBe(90);
	});
});

describe('结果', ()=>{
	const rows = [
		{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120, pillarText: '乙' },
		{ start: '2026-01-01 05:00', end: '2026-01-01 05:30', durationMin: 30, pillarText: '甲' },
		{ start: '2026-01-02 07:00', end: '2026-01-02 13:00', durationMin: 360, pillarText: '丙' },
	];
	const HEAD_START = '开始(点击=起始时刻起盘)';
	const badges = ()=>pg.all('.zr-hit-badge', pg.host).map((x)=>x.textContent);
	const cells = (cls)=>pg.all(`.zr-tr-wrap .${cls}`, pg.host).map((x)=>x.textContent);
	const row = (i)=>pg.all('.zr-tr-wrap', pg.host)[i];
	const textOf = (blob)=>new Promise((ok)=>{ const r = new FileReader(); r.onload = ()=>ok(r.result); r.readAsText(blob); });
	test('🔴 缺省是表格:一行一段,起止到分到秒、时长、四柱;开始、结束都点得开', ()=>{
		const p = props({ results: rows });
		open('BaziZeriWorkbench', p);
		expect(pg.all('.zr-tr.is-head [role="columnheader"]', pg.host).map((x)=>x.textContent.replace(/[↑↓↕]/, ''))).toEqual(['#', HEAD_START, '结束(点击=结束时刻起盘)', '时长', '四柱', '详情', '盘']);
		expect(pg.host.querySelector('.zr-answer-head').textContent).toContain('共 3 个时段');
		expect(cells('is-badge')).toEqual(['乙', '甲', '丙']);
		expect(cells('is-dur')).toEqual(['2 小时', '30 分钟', '6 小时']);
		pg.click(pg.all('.zr-when', row(1))[0]);
		expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[1], 'start');
		pg.click(pg.all('.zr-when', row(1))[1]);
		expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[1], 'end');
	});
	test('🔴 表头点了换排序:时间早晚、时长长短', ()=>{
		open('BaziZeriWorkbench', props({ results: rows }));
		const dur = pg.host.querySelector('button[title="按长短排"]');
		expect(dur.textContent).toContain('时长');   // 列名本身就能点,不只是旁边那个小箭头
		pg.click(dur);
		expect(cells('is-badge')).toEqual(['丙', '乙', '甲']);
		expect(pg.host.querySelector('[aria-sort="descending"]').textContent).toContain('时长');
		pg.click(pg.host.querySelector('[aria-sort] button'));
		expect(cells('is-badge')).toEqual(['甲', '乙', '丙']);
		pg.click(pg.host.querySelector('button[title="按时间先后排"]'));
		pg.click(pg.host.querySelector('[aria-sort] button'));
		expect(cells('is-badge')).toEqual(['丙', '甲', '乙']);
		expect(cells('is-no')).toEqual(['3', '2', '1']);   // 序号照结果的次序,不随排序变
	});
	test('🔴 停在哪一行,旁边就换成那一行那一刻的盘与逐条判读;停稳才换,一路划过去不逐行去算', async ()=>{
		jest.useFakeTimers('modern');
		try{
			const p = props({ results: rows, scanEpoch: 21, onExplain: jest.fn(async (r)=>({ tree: { kind: 'group', op: 'all', pass: true, children: [{ kind: 'leaf', type: 'shensha_has', pass: true, actual: r.start }] } })) });
			open('BaziZeriWorkbench', p);
			await act(async ()=>{ jest.advanceTimersByTime(400); });
			const dock = ()=>pg.host.querySelector('.zr-dock');
			expect(dock().querySelector('.zr-dock-time').textContent).toBe('2026-01-01 01:00:00');   // 先摆第一行
			const over = (i)=>act(()=>{ row(i).dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
			const before = p.onExplain.mock.calls.length;
			over(1);
			over(2);
			await act(async ()=>{ jest.advanceTimersByTime(400); });
			expect(dock().querySelector('.zr-dock-time').textContent).toBe('2026-01-02 07:00:00');
			expect(p.onExplain.mock.calls.length).toBe(before + 1);   // 中间划过的那一行没有去算
			expect(dock().textContent).toContain(rows[2].start);
			expect(dock().querySelector('[role="img"][aria-label="符合"]')).toBeTruthy();
			expect(row(2).hasAttribute('data-peek')).toBe(true);
			expect(row(1).hasAttribute('data-peek')).toBe(false);
			pg.click(pg.btn('看盘', dock()));
			expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[2], 'start');
		}finally{ jest.useRealTimers(); }
	});
	test('按天分组:日期、星期、农历与日柱；一天里从早到晚', ()=>{
		open('BaziZeriWorkbench', props({ results: rows }));
		pg.choose('按天');
		const days = pg.all('.zr-daycell', pg.host).map((x)=>x.textContent.replace(/\s/g, ''));
		expect(days.length).toBe(2);
		expect(days[0]).toContain('周四');
		expect(days[0]).toContain('冬月十三');
		expect(badges()).toEqual(['乙', '甲', '丙']);
	});
	test('🔴 按时长排(长的在前 / 短的在前);点开的仍是那一条', ()=>{
		// 这一块窄到放不下旁边那格盘:每一行自己带「看盘」
		const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
		Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: ()=>700 });
		try{
			const p = props({ results: rows });
			open('BaziZeriWorkbench', p);
			pg.choose('按天');
			const go = (i)=>pg.click(pg.all('.zr-hit-go', pg.host)[i]);
			pg.menu('从早到晚', '时长从长到短');
			expect(badges()).toEqual(['丙', '乙', '甲']);
			pg.menu('时长从长到短', '时长从短到长');
			expect(badges()).toEqual(['甲', '乙', '丙']);
			go(0);
			expect(p.onPickInterval).toHaveBeenCalledWith(rows[1], 'start');
			pg.menu('时长从短到长', '从晚到早');
			expect(badges()).toEqual(['丙', '甲', '乙']);
			go(0);
			expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[2], 'start');
		}finally{ Object.defineProperty(Element.prototype, 'clientWidth', own); }
	});
	test('🔴 导出 CSV:走全站保存通道(表头 + 每行一条);存进日历另存一个 .ics', async ()=>{
		open('BaziZeriWorkbench', props({ results: rows }));
		pg.click('导出 CSV');
		expect(saveBlobSmart).toHaveBeenCalledTimes(1);
		const [name, blob] = saveBlobSmart.mock.calls[0];
		expect(name).toMatch(/^八字择日择时结果_\d{4}-\d{2}-\d{2}\.csv$/);
		expect(blob.type).toContain('text/csv');
		expect((await textOf(blob)).replace('\ufeff', '').trim().split('\r\n')).toEqual(['序号,开始,结束,时长,四柱', '1,2026-01-01 01:00,2026-01-01 03:00,2 小时,乙', '2,2026-01-01 05:00,2026-01-01 05:30,30 分钟,甲', '3,2026-01-02 07:00,2026-01-02 13:00,6 小时,丙']);
		pg.click('存进日历');
		expect(saveBlobSmart.mock.calls[1][0]).toMatch(/\.ics$/);
		expect((await textOf(saveBlobSmart.mock.calls[1][1])).match(/BEGIN:VEVENT/g).length).toBe(3);
	});
	test('🔴 看过的那一条标「当前盘」;看盘那一条写第几个、起止,上一个 / 下一个照结果的次序走', ()=>{
		const p = props({ results: rows, scanEpoch: 3 });
		open('BaziZeriWorkbench', p);
		pg.click(pg.all('.zr-when', row(1))[0]);
		expect(p.onPickInterval).toHaveBeenCalledWith(rows[1], 'start');
		const cur = pg.host.querySelector('.zr-tr[aria-current="true"]');
		expect(cur.textContent).toContain('当前盘');
		expect(cur.textContent).toContain('甲');
		pg.render({ ...p, open: false });
		const strip = pg.host.querySelector('.zr-strip').textContent;
		expect(strip).toContain('第 2 个 / 共 3 个');
		expect(strip).toContain('2026-01-01 05:00–05:30');
		pg.click('下一个');
		expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[2], 'start');
		expect(pg.btn('下一个').disabled).toBe(true);
		pg.click('上一个');
		pg.click('上一个');
		expect(p.onPickInterval).toHaveBeenLastCalledWith(rows[0], 'start');
		expect(pg.btn('上一个').disabled).toBe(true);
		pg.click('回到结果');
		expect(p.onOpenFind).toHaveBeenCalled();
		pg.click('存为事盘');
		expect(p.onSave).toHaveBeenCalled();
	});
	test('重新找过一次:上一轮「当前盘」的标记不留到新结果上', ()=>{
		const p = props({ results: rows, scanEpoch: 3 });
		open('BaziZeriWorkbench', p);
		pg.click(pg.all('.zr-when', row(1))[0]);
		pg.render({ ...p, scanEpoch: 4, results: rows.slice() });
		expect(pg.host.querySelector('[aria-current="true"]')).toBe(null);
	});
	test('🔴 逐条判读:设定 / 实际 / 合不合；回包没有树时写明原因(此前只剩一行说明)', async ()=>{
		const detail = ()=>pg.all('.zr-hit-main', pg.host)[0];
		const p = props({ results: rows, onExplain: jest.fn(async ()=>({ tree: null, err: 'no_pan' })) });
		open('BaziZeriWorkbench', p);
		await act(async ()=>{ detail().click(); });
		expect(detail().getAttribute('aria-expanded')).toBe('true');
		expect(row(0).textContent).toContain('排不出盘');
		pg.render(props({ results: rows, scanEpoch: 9, onExplain: jest.fn(async ()=>({ tree: { kind: 'group', op: 'all', pass: true, children: [{ kind: 'leaf', type: 'shensha_has', pass: false, actual: '日柱无' }] } })) }));
		expect(detail().getAttribute('aria-expanded')).toBe('false');   // 换了一批结果:上一轮展开的不留着
		await act(async ()=>{ detail().click(); });
		const line = row(0).querySelector('.zr-ex-leaf:not(.zr-ex-head)');
		expect(line.textContent).toContain(BAZI_CONDITION_TYPES.shensha_has.label);
		expect(line.textContent).toContain('日柱无');
		expect(line.querySelector('[role="img"]').getAttribute('aria-label')).toBe('不符合');
	});
	test('🔴 改了条件:旧结果还在、变淡,并提醒重新找(不悄悄清掉,也不冒充新的)', ()=>{
		const p = props({ results: rows, resultsStale: true });
		open('BaziZeriWorkbench', p);
		expect(pg.all('.zr-tr-wrap', pg.host).length).toBe(3);
		expect(pg.host.querySelector('.zr-answer.is-stale')).toBeTruthy();
		expect(pg.host.querySelector('.zr-stale[role="status"]').textContent).toContain('对应「上一次择时」——请重新点「择时」');
		pg.click('← 返回条件');
		pg.click('择时');
		expect(p.onRun).toHaveBeenCalledTimes(1);
	});
	test('一个都没有:说清楚,并给往后延的按钮(延了就接着找)', ()=>{
		const p = props({ results: [] });
		open('BaziZeriWorkbench', p);
		expect(pg.host.querySelector('.zr-answer').textContent).toContain('时间范围内无满足条件的时辰');
		pg.click('往后再找 30 天');
		const cfg = p.onCfgChange.mock.calls[0][0];
		expect(cfg).toEqual({ ...p.cfg, endDate: '2026-02-01' });
		expect(p.onRun).not.toHaveBeenCalled();
		pg.render({ ...p, cfg });
		expect(p.onRun).toHaveBeenCalledTimes(1);
	});
	test('页顶那一行写明只供参考(十家都有),不占正文的地方', ()=>{
		['Bazi', 'Liureng', 'Ziwei', 'Sanshi', 'Taiyi', 'Qizheng', 'India', 'Qimen', 'Huangli', 'Tianxing'].forEach((k)=>{
			const page = mountPage(`${k}ZeriWorkbench`);
			page.render(props({ tree: { kind: 'group', children: [] }, flatCfg: { startDate: '2026-01-01', endDate: '2026-01-02', zone: '+08:00' }, onCfgPatch: jest.fn() }));
			expect([k, page.host.querySelector('.zr-bar .zr-title-warn').textContent.includes('仅供术数研习参考')]).toEqual([k, true]);
			expect(page.host.querySelector('.ant-alert')).toBe(null);
			page.unmount();
		});
	});
});

describe('键盘与读屏', ()=>{
	const two = (over)=>props({ tree: { kind: 'group', children: [leaf(), { ...leaf(), joiner: 'xor', ...over }] } });
	const named = ()=>pg.all('button', pg.host).forEach((b)=>{ expect([b.outerHTML.slice(0, 120), !!(b.textContent.trim() || b.getAttribute('aria-label'))]).toEqual([b.outerHTML.slice(0, 120), true]); });
	const noNest = ()=>pg.all('button, [role="button"]', pg.host).forEach((el)=>{ expect(el.querySelector('button')).toBe(null); });
	test('🔴 每条条件是一个按钮(报是否选中),删除是旁边另一个按钮；不把按钮套在按钮里', ()=>{
		open('BaziZeriWorkbench', two());
		const state = ()=>pg.cards().map((b)=>[b.tagName, b.getAttribute('aria-pressed')]);
		expect(state()).toEqual([['BUTTON', 'false'], ['BUTTON', 'false']]);
		pg.pick(0);
		expect(state()).toEqual([['BUTTON', 'true'], ['BUTTON', 'false']]);
		noNest();
		expect(pg.host.querySelector('.zr-chosen').hasAttribute('tabindex')).toBe(false);   // 列表容器不是一项操作,不进 Tab 序
	});
	test('🔴 按钮都念得出是什么(条件、结果、方案三块都查);第二行起念得出跟上一条是什么关系', ()=>{
		open('BaziZeriWorkbench', two({ negate: true }));
		named();
		expect(pg.cards()[1].textContent).toMatch(/^异或非/);
		expect(pg.cards()[0].textContent).not.toMatch(/^(且|或|异或)/);   // 首行没有连接门
		pg.openManager();
		named();
		pg.unmount();
		pg = null;
		open('BaziZeriWorkbench', { ...two(), results: [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120, pillarText: '乙' }] });
		named();
		noNest();
		['按天', '对照'].forEach((t)=>{ pg.choose(t); named(); noNest(); });
	});
	test('🔴 条件参数控件有读屏名(同标签文字)', ()=>{
		open('BaziZeriWorkbench', props());
		const spec = BAZI_CONDITION_TYPES.shensha_has;
		const labels = spec.fields.filter((f)=>f.kind !== 'toggle' && (!f.showIf || f.showIf(spec.defaults))).map((f)=>f.label);
		expect(labels.length).toBeGreaterThan(0);
		labels.forEach((l)=>{ expect(pg.host.querySelector(`.zr-build [aria-label="${l}"]`)).toBeTruthy(); });
	});
	test('连接门四钮:没点选时都按不下去并写明先点选;首行只能取反;点了当场换', ()=>{
		const p = props({ tree: { kind: 'group', children: [leaf(), { ...leaf(), joiner: 'all' }] } });
		open('BaziZeriWorkbench', p);
		const off = ()=>['且 AND', '或 OR', '异或 XOR', '取反 NOT'].map((t)=>pg.btn(t).disabled);
		expect(off()).toEqual([true, true, true, true]);
		expect(pg.host.querySelector('.zr-gates').textContent).toContain('先点选右侧一行');
		pg.pick(0);
		expect(off()).toEqual([true, true, true, false]);
		pg.pick(1);
		expect(off()).toEqual([false, false, false, false]);
		pg.click('或 OR');
		expect(p.onTreeChange.mock.calls[0][0].children[1].joiner).toBe('any');
	});
	test('选条件类型就在页面上(没有弹窗):可搜(按名字也按分类),选中的念得出,添加后接在后面', ()=>{
		const p = props();
		open('BaziZeriWorkbench', p);
		const types = ()=>pg.all('.zr-types-scroll button', pg.host);
		expect(types().length).toBe(Object.keys(BAZI_CONDITION_TYPES).length);
		pg.type(pg.host.querySelector('input[aria-label="条件类型"]'), '旬空');
		const hits = types();
		expect(hits.length).toBeGreaterThan(0);
		expect(hits.length).toBeLessThan(Object.keys(BAZI_CONDITION_TYPES).length);
		pg.click(hits[0]);
		expect(types()[0].getAttribute('aria-pressed')).toBe('true');
		pg.click('添加到列表');
		expect(document.querySelector('.ant-modal')).toBe(null);
		const next = p.onTreeChange.mock.calls[0][0];
		expect(next.children.length).toBe(2);
		expect(next.children[0].type).toBe('shensha_has');
		expect(BAZI_CONDITION_TYPES[next.children[1].type].label).toBe(hits[0].textContent);
		pg.type(pg.host.querySelector('input[aria-label="条件类型"]'), '神煞');
		expect(types().length).toBe(Object.keys(BAZI_CONDITION_TYPES).filter((k)=>`${BAZI_CONDITION_TYPES[k].category}${BAZI_CONDITION_TYPES[k].label}`.includes('神煞')).length);
	});
	test('🔴 搜不到条件类型时要说一声,不能留一片空白', ()=>{
		open('BaziZeriWorkbench', props());
		pg.type(pg.host.querySelector('input[aria-label="条件类型"]'), '绝没有这个词');
		expect(pg.all('.zr-types-scroll button', pg.host).length).toBe(0);
		expect(pg.host.querySelector('.zr-types').textContent.trim()).not.toBe('');
	});
	test('🔴 概览浮窗:对话框语义,打开把焦点放到关闭钮,关掉交回打开它的按钮', ()=>{
		const opener = document.createElement('button');
		opener.textContent = '盘';
		document.body.appendChild(opener);
		opener.focus();
		const box = document.createElement('div');
		document.body.appendChild(box);
		act(()=>{ ReactDOM.render(<ZeriFloatPanel title="概览 · 测试" onClose={()=>{}}>内容</ZeriFloatPanel>, box); });
		const dlg = box.querySelector('[role="dialog"]');
		expect(dlg.getAttribute('aria-label')).toBe('概览 · 测试');
		expect(document.activeElement).toBe(box.querySelector('.horosa-zeri-float-close'));
		act(()=>{ ReactDOM.unmountComponentAtNode(box); });
		expect(document.activeElement).toBe(opener);
	});
});

describe('常用条件', ()=>{
	const guiren = ()=>pg.menu('常用条件', '时辰逢天乙贵人');
	test('🔴 按日干看贵人的那一条,连「神煞查法」一起换;撤销时一起回去', ()=>{
		const none = { kind: 'group', children: [] };
		const p = props({ tree: none, getSchemeOptions: ()=>({ godKeyPos: '年', phaseType: 0 }) });
		open('BaziZeriWorkbench', p);
		guiren();
		expect(p.onOptionsChange).toHaveBeenCalledWith({ godKeyPos: '日', phaseType: 0 });
		const added = p.onTreeChange.mock.calls[0][0];
		expect(added.children.map((n)=>n.type)).toEqual(['shensha_has']);
		pg.render({ ...p, tree: added });
		pg.click('撤销添加');
		expect(p.onTreeChange).toHaveBeenLastCalledWith(none);
		expect(p.onOptionsChange).toHaveBeenLastCalledWith({ godKeyPos: '年', phaseType: 0 }, { source: 'undo' });
	});
	test('本来就按日柱查:口径不动', ()=>{
		const p = props({ tree: { kind: 'group', children: [] }, getSchemeOptions: ()=>({ godKeyPos: '日' }) });
		open('BaziZeriWorkbench', p);
		guiren();
		expect(p.onTreeChange).toHaveBeenCalledTimes(1);
		expect(p.onOptionsChange).not.toHaveBeenCalled();
	});
});

test('一段能连几天的几家、按天的黄历:看盘那一条数「段」', ()=>{
	const rows = [1, 5, 9].map((d)=>({ start: `2026-01-0${d} 01:00`, end: `2026-01-0${d + 1} 03:00`, durationMin: 1560 }));
	const p = props({ results: rows, scanEpoch: 3 });
	const { newQizhengLeaf } = require('../../../divination/zeri/qizhengZeriConditionTypes');
	open('QizhengZeriWorkbench', { ...p, tree: { kind: 'group', children: [newQizhengLeaf('speed_state')] } });
	pg.click(pg.all('.zr-when', pg.host)[0]);
	pg.render({ ...p, open: false });
	expect(pg.host.querySelector('.zr-strip').textContent).toContain('第 1 段 / 共 3 段');
});
