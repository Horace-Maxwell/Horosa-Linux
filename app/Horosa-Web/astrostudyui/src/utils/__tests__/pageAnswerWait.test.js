// 导出 / 外部智能体读当前页时等页面应答:当场答当场走;靠后端的等请求回来(后端再慢也不拿旧正文顶替);没有这一页很快收住;早就在跑的长活不耽误
import { MODULE_SNAPSHOT_REFRESH_EVENT } from '../moduleSnapshotRefresh';
import { requestModuleSnapshotRefresh } from '../aiExport/settingsModel';
import { saveModuleAISnapshot } from '../moduleAiSnapshot';
import { noteRequestStart, noteSharedRequest, trackForegroundRequest, foregroundPendingSince, __resetRequestActivityForTest } from '../requestActivity';

let page = null; const off = ()=>{ if(page){ window.removeEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, page); page = null; } };
const onAsk = (slot, fn)=>{ off(); page = (e)=>{ if(e.detail.module === slot){ fn(e.detail); } }; window.addEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, page); };
const timed = async (slot)=>{ const a = Date.now(); const text = await requestModuleSnapshotRefresh(slot); return [text, Date.now() - a]; };
const later = (ms)=>new Promise((r)=>setTimeout(r, ms));
beforeEach(()=>{ localStorage.clear(); __resetRequestActivityForTest(); });
afterEach(off);

test('当场写回:立即返回', async ()=>{
	onAsk('prog', (d)=>{ d.snapshotText = '正文甲'; });
	const [text, ms] = await timed('prog'); expect(text).toBe('正文甲'); expect(ms).toBeLessThan(200);
});
test('🔴 靠后端的页:请求慢过两秒也等到新正文,不拿槽里的旧正文顶替', async ()=>{
	saveModuleAISnapshot('prog', '旧正文', {});
	onAsk('prog', (d)=>{ const done = noteRequestStart({}); later(2300).then(()=>{ done(); d.snapshotText = '新正文'; }); });
	const [text, ms] = await timed('prog'); expect(text).toBe('新正文'); expect(ms).toBeLessThan(2900);
});
test('🔴 没有这一页:半秒左右收住;别处早就在跑的请求不算这一页的', async ()=>{
	const long = noteRequestStart({}); await later(5);
	const [text, ms] = await timed('vedicprog'); long();
	expect(text).toBe(''); expect(ms).toBeGreaterThanOrEqual(470); expect(ms).toBeLessThan(1100);
});
test('🔴 搭上早就在途的同参请求也算这一次的:等它回来,不给旧正文', async ()=>{
	saveModuleAISnapshot('prog', '旧正文', {});
	const end = noteRequestStart({}); const flying = later(1300).then(end); await later(5);   // 导出之前就发出去的那一程
	onAsk('prog', (d)=>{ noteSharedRequest(flying).then(()=>{ d.snapshotText = '新正文'; }); });
	expect((await timed('prog'))[0]).toBe('新正文');
	const early = later(1300); await later(5);
	onAsk('prog', (d)=>{ trackForegroundRequest(early).then(()=>{ d.snapshotText = '新正文二'; }); });
	expect((await timed('prog'))[0]).toBe('新正文二');
});
test('在途计数:失败也要归零', async ()=>{
	const at = Date.now(); const bad = Promise.reject(new Error('x')); noteSharedRequest(bad).catch(()=>{}); trackForegroundRequest(Promise.reject(new Error('y'))).catch(()=>{});
	expect(foregroundPendingSince(at)).toBe(true); await later(5); expect(foregroundPendingSince(at)).toBe(false);
});
test('页面没应答但槽里有正文:照旧给槽里的', async ()=>{
	saveModuleAISnapshot('jaynesprog', '槽里的', {});
	const [text, ms] = await timed('jaynesprog'); expect(text).toBe('槽里的'); expect(ms).toBeLessThan(1100);
});
test('🔴 同一次导出里把空页连问几遍:只有第一遍等满;再问时若引出了请求照样等它回来;过一会儿再问重新等', async ()=>{
	expect((await timed('decennials'))[1]).toBeGreaterThanOrEqual(470);
	const [text, ms] = await timed('decennials'); expect(text).toBe(''); expect(ms).toBeLessThan(120);
	onAsk('decennials', (d)=>{ const done = noteRequestStart({}); later(700).then(()=>{ done(); d.snapshotText = '新正文'; }); });
	expect((await timed('decennials'))[0]).toBe('新正文'); off();
	expect((await timed('firdaria'))[1]).toBeGreaterThanOrEqual(470); await later(350);
	expect((await timed('firdaria'))[1]).toBeGreaterThanOrEqual(470);
});
