// 十家择日经共用壳 ZeriWorkbenchShell 的真渲染行为(不锚排版,锚行为):
// ① 每家都经共用壳渲染,标题 = 「<家>择日·<动作>工作台」;整页没有弹窗,「择日 / 看盘」两块一直挂着;看盘左栏的按钮点开同一份内容的小窗口;
// ② 存方案带什么:日粒度(黄历)只存时间范围;时刻粒度存地点 + 参数(宿主给了扫描口径就存扫描口径);带本命区的家连本命一起存;
// ③ 载入方案回灌什么:树 / 时间范围 / 地点 / 参数(经单源打底)/ 本命(只回灌带本命区的家);
// ④ 结果表措辞与徽标列随家(黄历按天、日卡;其余按时长、盘);过期提示带口径注。
import React from 'react';
import fs from 'fs';
import path from 'path';
import * as stores from '../../../divination/zeri/schemeStore';
import { withFullDefaults } from '../zeriOptionDefaults';
import { normalizeSavedNatal, restoredNatalInput } from '../zeriNatal';
import ZeriWorkbenchShell from '../ZeriWorkbenchShell';
import { mountPage, pageProps, tree0 } from './helpers/findPage';

// entry = 看盘左栏那颗按钮;run / result = 本家的动作词;badge = 徽标列里的字(各段挨着写)
const TIME = { run: '择时', result: '择时结果' };
const CASES = [
	{ file: 'BaziZeriWorkbench', store: 'baziZeriSchemeStore', title: '八字择日·择时工作台', entry: '八字择日…', ...TIME, natal: true, header: '四柱', badge: '甲子' },
	{ file: 'LiurengZeriWorkbench', store: 'liurengZeriSchemeStore', title: '六壬择日·择时工作台', entry: '六壬择日…', ...TIME, natal: true, header: '课·三传', badge: '课传' },
	{ file: 'ZiweiZeriWorkbench', store: 'ziweiZeriSchemeStore', title: '紫微择日·择时工作台', entry: '紫微择日…', ...TIME, natal: true, header: '命宫·局', badge: '命局' },
	{ file: 'SanshiZeriWorkbench', store: 'sanshiZeriSchemeStore', title: '三式择日·择时工作台', entry: '三式择日…', ...TIME, natal: true, header: '三家(课·局·局)', badge: '三' },
	{ file: 'TaiyiZeriWorkbench', store: 'taiyiZeriSchemeStore', title: '太乙择日·择时工作台', entry: '太乙择日…', ...TIME, natal: false, header: '局·太乙', badge: '局太' },
	{ file: 'QizhengZeriWorkbench', store: 'qizhengZeriSchemeStore', title: '七政择日·择时工作台', entry: '七政择日…', ...TIME, natal: false, header: '', badge: '' },
	{ file: 'IndiaZeriWorkbench', store: 'indiaZeriSchemeStore', title: '印度择日·择时工作台', entry: '印度择日…', ...TIME, natal: false, header: '', badge: '' },
	{ file: 'QimenZeriWorkbench', store: 'qimenZeriSchemeStore', title: '奇门择日·找局工作台', entry: '奇门择日…', run: '找局', result: '找局结果', natal: false, header: '局', badge: '局' },
	{ file: 'HuangliZeriWorkbench', store: 'huangliZeriSchemeStore', title: '黄历择日·择吉工作台', entry: '黄历择日…', run: '择吉', result: '择吉结果', natal: false, header: '日课(起日)', badge: '建', dayGrain: true },
];

// 某一家的工作台组件直接交出来的元素:必须就是共用壳,本家只递派描述与宿主状态
const viaShell = (file)=>{
	const el = require(`../${file}`).default({ mark: 'x' });
	expect([file, el.type === ZeriWorkbenchShell, el.props.mark]).toEqual([file, true, 'x']);
	return el;
};

let pg = null;
afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } jest.restoreAllMocks(); });
beforeEach(()=>{ window.localStorage.clear(); });

const base = (over)=>pageProps({ options: { timeAlg: 0 }, optionDefaults: { timeAlg: 0, zz: 9 }, natal: { label: '本命甲子' }, natalInput: { date: '2000-01-01', time: '12:00', gender: 1 }, ...over });
// 任一家注册表里的一条条件(方案要有条件才存)
const oneLeafTree = (file)=>{
	const { SCHOOLS_FOR_TEST } = require('./helpers/zeriSchools');
	const S = SCHOOLS_FOR_TEST.find((x)=>file.toLowerCase().startsWith(x.key)).school;
	return { kind: 'group', op: 'all', children: [S.newLeaf(Object.keys(S.types)[0])] };
};
const rec = ()=>({ id: 's1', name: '旧方案', savedAt: '2026-01-01T00:00:00Z', tree: { kind: 'group', op: 'all', children: [] },
	config: { cfg: { startDate: '2030-05-05' }, geo: { pos: '北京' }, options: { timeAlg: 3 }, natal: { label: '旧本命' }, natalInput: { date: '1990-01-01' } } });

describe.each(CASES)('$file', (C)=>{
	it('经共用壳渲染;标题随家;没有弹窗;两块都挂着、只有一块看得见,切去看盘写到一半的不丢', ()=>{
		const el = viaShell(C.file);
		expect(el.props.school.title).toBe(C.title);
		pg = mountPage(C.file);
		pg.render(base());
		expect(pg.host.querySelector('.zr-title-name').textContent).toBe(C.title);
		expect(pg.host.querySelector('.zr-build-type b').textContent).not.toMatch(/^[a-z_0-9]+$/);   // 首开的条件类型是本家注册表里的:显示条件名,不是裸键
		expect(document.querySelector('.ant-modal')).toBe(null);
		const away = ()=>pg.all('.zr-layer', pg.host).map((x)=>[x.classList.contains('is-away'), x.getAttribute('aria-hidden')]);
		expect(away()).toEqual([[true, 'true'], [false, null]]);
		pg.type(pg.nameInput(), '写到一半');
		pg.render(base({ open: false }));
		expect(away()).toEqual([[false, null], [true, 'true']]);
		expect(pg.host.querySelector('.test-board')).toBeTruthy();
		expect(pg.nameInput().value).toBe('写到一半');
	});

	it('🔴 存方案带的内容随家(日粒度只存时间范围;带本命区的家连本命)', ()=>{
		const spy = jest.spyOn(stores[C.store], 'saveScheme').mockReturnValue({ ok: true });
		const scanOpts = { timeAlg: 1, pageKey: 'P' };
		const tree = oneLeafTree(C.file);
		pg = mountPage(C.file);
		pg.render(base({ tree, getSchemeOptions: ()=>scanOpts }));
		pg.saveAs('我的方案');
		expect(spy).toHaveBeenCalledTimes(1);
		const [name, conf, saved] = spy.mock.calls[0];
		expect(name).toBe('我的方案');
		expect(saved).toBe(tree);
		const keys = Object.keys(conf).sort();
		if(C.dayGrain){ expect(keys).toEqual(['cfg']); return; }
		expect(conf.geo).toEqual(base().geo);
		expect(conf.options).toBe(scanOpts);   // 宿主给了扫描口径就存扫描口径
		expect(keys).toEqual(C.natal ? ['cfg', 'geo', 'natal', 'natalInput', 'options'] : ['cfg', 'geo', 'options']);
	});

	it('🔴 连时间地点载入:树 / 时间范围 / 地点 / 参数经单源打底 / 本命只回灌带本命区的家', ()=>{
		const r = rec();
		jest.spyOn(stores[C.store], 'listSchemes').mockReturnValue([r]);
		const props = base();
		pg = mountPage(C.file);
		pg.render(props);
		pg.openManager();
		pg.click(C.dayGrain ? '连时间范围载入' : '连时间地点载入');
		expect(props.onTreeChange).toHaveBeenCalledWith(r.tree);
		expect(props.onCfgChange).toHaveBeenCalledWith({ ...props.cfg, startDate: '2030-05-05' });
		expect(props.onGeoChange).toHaveBeenCalledWith({ ...props.geo, pos: '北京', zoneAuto: false });   // 方案里的地点没写 zoneAuto = 定下的时区
		expect(props.onOptionsChange).toHaveBeenCalledWith(withFullDefaults(props.optionDefaults, { timeAlg: 3 }), { source: 'scheme' });
		if(C.natal){
			expect(props.onRestoreNatal).toHaveBeenCalledWith(normalizeSavedNatal(r.config.natal));
			expect(props.onNatalInputChange).toHaveBeenCalledWith(restoredNatalInput(r.config.natalInput));
		}else{
			expect(props.onRestoreNatal).not.toHaveBeenCalled();
			expect(props.onNatalInputChange).not.toHaveBeenCalled();
		}
	});

	it('🔴 「载入条件」:只回灌条件 / 参数 / 本命,时间范围与地点留当前的(去年的方案今年载入不把范围拉回去年)', ()=>{
		[(p)=>{ p.openManager(); p.click('载入条件'); }, (p)=>{ p.menu('载入方案', '旧方案'); }].forEach((how)=>{   // 方案管理里点、条件页底部的下拉里点,一样
			const r = rec();
			jest.spyOn(stores[C.store], 'listSchemes').mockReturnValue([r]);
			const props = base();
			pg = mountPage(C.file);
			pg.render(props);
			how(pg);
			expect(props.onTreeChange).toHaveBeenCalledWith(r.tree);
			expect(props.onCfgChange).not.toHaveBeenCalled();
			expect(props.onGeoChange).not.toHaveBeenCalled();
			expect(props.onOptionsChange).toHaveBeenCalledWith(withFullDefaults(props.optionDefaults, { timeAlg: 3 }), { source: 'scheme' });
			if(C.natal){ expect(props.onRestoreNatal).toHaveBeenCalledWith(normalizeSavedNatal(r.config.natal)); }
			pg.unmount();
		});
		pg = null;
	});

	it('结果表措辞与徽标列随家;过期提示带口径注', ()=>{
		const row = { start: C.dayGrain ? '2026-01-01' : '2026-01-01 01:00', end: C.dayGrain ? '2026-01-02' : '2026-01-01 03:00', durationMin: 120, days: 2,
			pillarText: '甲子', keText: '课', chuanText: '传', mingText: '命', juText: '局', taiyiText: '太', sanshiText: '三', badge: '建' };
		pg = mountPage(C.file);
		pg.render(base({ tree: oneLeafTree(C.file), results: [row], resultsStale: true, staleCalibreNote: '口径已变' }));
		const heads = pg.all('.zr-tr.is-head [role="columnheader"]', pg.host).map((x)=>x.textContent.replace(/[↑↓↕]/, ''));
		expect(heads).toContain(C.dayGrain ? '天数' : '时长');
		expect(heads.length).toBe(C.header ? 7 : 6);
		if(C.header){ expect(heads).toContain(C.header); }
		const line = pg.host.querySelector('.zr-tr-wrap').textContent.replace(/\s/g, '');
		expect(line).toContain(C.dayGrain ? '2天' : '2小时');
		if(!C.dayGrain){ expect(line).toContain('01:00'); expect(line).toContain('03:00'); }
		expect(pg.btn(C.dayGrain ? '卡' : '盘', pg.host.querySelector('.zr-tr-wrap'))).toBeTruthy();
		expect(pg.btn(C.dayGrain ? '看黄历' : '看盘', pg.host.querySelector('.zr-dock-acts'))).toBeTruthy();
		if(C.badge){ expect(pg.host.querySelector('.zr-tr-wrap .is-badge').textContent.replace(/[\s·]/g, '')).toBe(C.badge); }
		expect(pg.host.querySelector('.zr-stale').textContent).toContain(`请重新点「${C.run}」`);
		expect(pg.host.querySelector('.horosa-zeri-stale-calibre').textContent).toBe('口径已变');
	});
});

// 看盘左栏的按钮:宿主把 renderZeriEntry 交给内嵌页的左栏插槽;这里用一块假盘代替内嵌页
describe('看盘里的小窗口', ()=>{
	const { renderZeriEntry } = require('../ZeriEntry');
	const boardWithEntry = React.createElement('div', { className: 'test-board' }, renderZeriEntry());
	const win = ()=>document.querySelector('.zr-window');
	const editing = ()=>!!win().querySelector('.zr-edit');
	it.each(CASES)('🔴 $file:左栏按钮点开小窗口;与整页同一份条件与结果;点一行就关上并起那一刻的盘', (C)=>{
		const props = base({ open: false, board: boardWithEntry, tree: oneLeafTree(C.file), onOpenWindow: jest.fn() });
		pg = mountPage(C.file);
		pg.render(props);
		expect(document.querySelector('.ant-modal')).toBe(null);
		pg.click(C.entry);
		expect(win().querySelector('.ant-modal-title .zr-title-name').textContent).toBe(C.title);
		expect(props.onOpenWindow).toHaveBeenCalledTimes(1);
		expect(win().querySelector('.zr-build [aria-label="条件类型"]')).toBeTruthy();   // 左边构造条件
		expect(pg.all('.zr-chosen button.horosa-zeri-cond-pick', win()).length).toBe(1);      // 右边已选条件
		pg.click(C.run);
		expect(props.onRun).toHaveBeenCalledTimes(1);
		const row = { start: C.dayGrain ? '2026-01-01' : '2026-01-01 01:00:07', end: C.dayGrain ? '2026-01-02' : '2026-01-01 03:00:09', durationMin: 120, days: 2 };
		pg.render({ ...props, results: [row], scanEpoch: 2 });
		expect(win().querySelectorAll('.zr-tr-wrap').length).toBe(1);
		expect(editing()).toBe(false);
		pg.click('← 返回条件');
		expect(editing()).toBe(true);
		pg.click(`${C.result} →`);
		pg.click(win().querySelector('.zr-when'));
		expect(props.onPickInterval).toHaveBeenCalledWith(row, 'start');
		expect(props.onClose).not.toHaveBeenCalled();
		pg.click('回到结果');   // 上一次用的是小窗口,就回小窗口
		expect(props.onOpenFind).not.toHaveBeenCalled();
		expect(win().querySelectorAll('.zr-tr-wrap').length).toBe(1);
	});
	it('没挑就关上:交给宿主决定后面那张盘要不要重排', ()=>{
		const props = base({ open: false, board: boardWithEntry });
		pg = mountPage('BaziZeriWorkbench');
		pg.render(props);
		pg.click('八字择日…');
		pg.click(document.querySelector('.ant-modal-close'));
		expect(props.onClose).toHaveBeenCalledTimes(1);
	});
	it('小窗口里写到一半的条件与点选的那一行,换到整页接着用', ()=>{
		const { BAZI_CONDITION_TYPES } = require('../../../divination/zeri/baziZeriConditionTypes');
		const props = base({ open: false, board: boardWithEntry, tree: oneLeafTree('BaziZeriWorkbench') });
		pg = mountPage('BaziZeriWorkbench');
		pg.render(props);
		pg.click('八字择日…');
		pg.pick(0);
		const type = props.tree.children[0].type;
		pg.choose('择日');
		expect(props.onOpenFind).toHaveBeenCalledTimes(1);
		pg.render({ ...props, open: true });
		expect(pg.host.querySelector('.zr-find .zr-build-type b').textContent).toBe(BAZI_CONDITION_TYPES[type].label);
		expect(pg.host.querySelector('.zr-find button.horosa-zeri-cond-pick').getAttribute('aria-pressed')).toBe('true');
	});
	it('十家宿主都把按钮放进了左栏', ()=>{
		// 宿主 render 出来的元素树里(连同挂在各属性上的子树)找拿到这颗按钮的内嵌页
		const takes = (node, seen)=>{
			if(!node || typeof node !== 'object' || seen.has(node)){ return false; }
			seen.add(node);
			if(Array.isArray(node)){ return node.some((n)=>takes(n, seen)); }
			if(!React.isValidElement(node)){ return false; }
			return Object.keys(node.props).some((k)=>node.props[k] === renderZeriEntry || takes(node.props[k], seen));
		};
		['Bazi', 'Liureng', 'Ziwei', 'Sanshi', 'Taiyi', 'Qizheng', 'India', 'Qimen'].map((x)=>`${x}ZeriMain`).concat('TianxingElectionMain', 'HuangliZeriMain').forEach((f)=>{
			const Host = require(`../${f}`).default;
			expect([f, takes(new Host({ dispatch: jest.fn() }).render(), new Set())]).toEqual([f, true]);
		});
	});
});

it('天星与九家同一副壳(不再另有一份搜索弹窗);方案仍是平铺一层、按天星自己的口径存', ()=>{
	const { newLeaf } = require('../../../divination/zeri/conditionTypes');
	const spy = jest.spyOn(stores.tianxingSchemeStore, 'saveScheme').mockReturnValue({ ok: true });
	viaShell('TianxingZeriWorkbench');
	const cfg = { startDate: '2026-01-01', startTime: '00:00', endDate: '2026-01-02', endTime: '23:59', zone: '+08:00', gpsLat: 30, gpsLon: 120, pos: '杭州', hsys: 0, zodiacal: 0 };
	pg = mountPage('TianxingZeriWorkbench');
	pg.render(pageProps({ flatCfg: cfg, onCfgPatch: jest.fn(), onFlatCfgChange: jest.fn(), onCalibreChange: jest.fn(), tree: { ...tree0, children: [newLeaf('aspect')] } }));
	expect(pg.host.querySelector('.zr-title-name').textContent).toBe('天星择日·征象搜索');
	pg.saveAs('天星一');
	expect(spy.mock.calls[0][1]).toMatchObject({ startDate: '2026-01-01', gpsLat: 30, hsys: 0 });
	expect(spy.mock.calls[0][1].cfg).toBeUndefined();
});

it('共用壳之外不再有第二份工作台实现(各家文件都很薄)', ()=>{
	CASES.forEach((C)=>{
		viaShell(C.file);
		const own = fs.readFileSync(path.join(__dirname, '..', `${C.file}.js`), 'utf8');
		expect([C.file, own.split('\n').length < 120]).toEqual([C.file, true]);
	});
	expect(fs.existsSync(path.join(__dirname, '..', 'ConditionBuilderModal.js'))).toBe(false);
});
