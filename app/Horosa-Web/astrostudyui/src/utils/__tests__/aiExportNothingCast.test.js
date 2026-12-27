// 手起的页面还没起课:导出要说「先起」,不许把以前存的那一课当成眼前这一页导出去。
import { saveModuleAISnapshot, clearModuleAISnapshot, loadModuleAISnapshot } from '../moduleAiSnapshot';
import { answerNothing, MODULE_SNAPSHOT_REFRESH_EVENT } from '../moduleSnapshotRefresh';
import { extractSimpleModuleContent, extractSixYaoContent, extractLiuRengContent, extractTaiYiContent, extractQiMenContent } from '../aiExport/extractors';
import { pageHasNothing } from '../aiExport/settingsModel';

const OLD = '[起盘信息]\n上次的那一课';
const page = (slot, reply)=>{
	const on = (evt)=>{ if(evt.detail.module === slot){ reply(evt); } };
	window.addEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, on);
	return ()=>window.removeEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, on);
};
const SLOTS = [['lingqi', ()=>extractSimpleModuleContent('lingqi')], ['guazhan', ()=>extractSixYaoContent()], ['liureng', ()=>extractLiuRengContent()], ['taiyi', ()=>extractTaiYiContent()], ['qimen', ()=>extractQiMenContent()]];

describe('还没起课就导出', ()=>{
	afterEach(()=>SLOTS.forEach(([s])=>clearModuleAISnapshot(s)));
	test.each(SLOTS)('%s:页面答「没有」→ 不给旧的;旧的仍留着给挂载用', async (slot, take)=>{
		saveModuleAISnapshot(slot, OLD);
		const off = page(slot, answerNothing);
		expect(await take()).toBe('');
		expect(pageHasNothing(slot)).toBe(true);
		expect(loadModuleAISnapshot(slot).content).toContain('上次的那一课');
		off();
	});
	test.each(SLOTS)('%s:页面不在场 → 照旧用已存的;起了课 → 用眼前的', async (slot, take)=>{
		saveModuleAISnapshot(slot, OLD);
		expect(await take()).toContain('上次的那一课');
		expect(pageHasNothing(slot)).toBe(false);
		const off = page(slot, (evt)=>{ evt.detail.snapshotText = '[起盘信息]\n眼前这一课\n[概览]\n甲'; });
		expect(await take()).toContain('眼前这一课');
		off();
	});
	test('奇门换了时刻而取盘失败:页面清了盘,窗口上那份上一局也不许顶替', async ()=>{
		const { computeMethods } = require('../../components/dunjia/main/compute');
		window.__horosa_qimen_snapshot_text = '[起盘信息]\n上一局\n[奇门演卦]\n甲\n[八宫详解]\n乙';
		const off = page('qimen', answerNothing);
		expect(await extractQiMenContent()).toBe('');
		off();
		const host = { state: { panSig: '上一局' }, scope: 'qimen', setState(p){ Object.assign(this.state, p); } };
		computeMethods.settleCastFailure.call(host, null);
		expect(host.state.pan).toBeNull();
		expect(window.__horosa_qimen_snapshot_text).toBe('');
	});
	test('先答「没有」、等的时候刚好起出来:用刚起的', async ()=>{
		let n = 0;
		const off = page('lingqi', (evt)=>{ n += 1; if(n === 1){ answerNothing(evt); }else{ evt.detail.snapshotText = '刚起的这一课'; } });
		expect(await extractSimpleModuleContent('lingqi')).toBe('刚起的这一课');
		off();
	});
});

describe('每一页手起的盘都会答「没有」', ()=>{
	const ask = (host, slot)=>{ const evt = { detail: { module: slot, snapshotText: '' } }; host.call(evt); return evt.detail; };
	const EMPTY = { pan: null, result: null, reading: null, liureng: null, dunjia: null, taiyi: null, selected: null, currentGua: null, yao: [], gua: null };
	const self = (more)=>({ state: { ...EMPTY }, props: {}, scope: 'qimen', isFlipping: ()=>false, snapText: ()=>'', ...more });
	const METHODS = [
		['geomancy', ()=>require('../../components/geomancy/main/caseState').caseStateMethods], ['tarot', ()=>require('../../components/tarot/main/caseState').caseStateMethods],
		['jinkou', ()=>require('../../components/jinkou/main/caseState').caseStateMethods], ['liureng', ()=>require('../../components/lrzhan/main/caseState').caseStateMethods],
		['guazhan', ()=>require('../../components/guazhan/main/caseState').caseStateMethods], ['qimen', ()=>require('../../components/dunjia/main/caseState').caseStateMethods],
		['sanshiunited', ()=>require('../../components/sanshi/main/recalc').recalcMethods],
		['otherbu', ()=>require('../../components/dice/DiceMain').default.prototype], ['taiyi', ()=>require('../../components/taiyi/TaiYiMain').default.prototype],
		['wuzhao', ()=>require('../../components/wuzhao/WuZhaoMain').default.prototype], ['shenyishu', ()=>require('../../components/shenyishu/ShenYiShuMain').default.prototype],
		['jingjue', ()=>require('../../components/jingjue/JingJueMain').default.prototype], ['taixuan', ()=>require('../../components/taixuan/TaiXuanMain').default.prototype],
		['tongshefa', ()=>require('../../components/tongshefa/TongSheFaMain').default.prototype], ['guice', ()=>require('../../components/guice/GuiceMain').default.prototype], ['huangji', ()=>require('../../components/huangji/HuangJiMain').default.prototype],
	];
	test.each(METHODS)('%s', (slot, load)=>{
		const m = load();
		expect(typeof m.handleSnapshotRefreshRequest).toBe('function');
		const d = ask({ call: (evt)=>m.handleSnapshotRefreshRequest.call(self(), evt) }, slot);
		expect(d.nothing).toBe(true);
		expect(d.snapshotText).toBe('');
	});
	test('合盘还没合出来、卜卦类还没出盘:也答「没有」', ()=>{
		const rel = require('../../components/astro/AstroRelative').default.prototype;
		expect(ask({ call: (evt)=>rel.handleSnapshotRefreshRequest.call({ saveRelativeSnapshot: ()=>'' }, evt) }, 'relative').nothing).toBe(true);
		expect(ask({ call: (evt)=>rel.handleSnapshotRefreshRequest.call({ saveRelativeSnapshot: ()=>'两人的盘' }, evt) }, 'relative')).toEqual({ module: 'relative', snapshotText: '两人的盘' });
		const shell = require('../../components/divination/DivinationChartShell').default.prototype;
		const props = { saveModule: 'horary', buildAiSnapshot: ()=>'卜卦盘' };
		expect(ask({ call: (evt)=>shell.handleSnapshotRefreshRequest.call({ props, state: { chart: null } }, evt) }, 'horary').nothing).toBe(true);
		expect(ask({ call: (evt)=>shell.handleSnapshotRefreshRequest.call({ props, state: { chart: {} } }, evt) }, 'horary').snapshotText).toBe('卜卦盘');
	});
	// 监听写在挂载里的几页:源码里问自己那一槽、没起就答
	test.each(['feigong/FeiGongMain', 'lingqian/LingQianMain', 'lingqi/LingQiMain', 'xiaoliuren/XiaoLiuRenMain', 'xiaochengtu/XiaoChengTuMain'])('%s', (f)=>{
		const src = require('fs').readFileSync(require('path').join(__dirname, '../../components', `${f}.js`), 'utf8');
		expect(src).toMatch(/_onSnapRefresh = \(evt\)\s*=>\s*\{[\s\S]{0,220}answerNothing\(evt\); return;/);
	});
});
