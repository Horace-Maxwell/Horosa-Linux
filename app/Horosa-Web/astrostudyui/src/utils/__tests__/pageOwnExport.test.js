// 不是盘的页:导出页面自己的内容,没有内容就说先做哪一步,绝不拿命盘顶替
import { OWN_EXPORT_PAGES, isOwnExportPage, registerOwnExport, readOwnExport } from '../pageOwnExport';

const mockState = { astro: { currentTab: 'dianji' } };
jest.mock('../storageutil', ()=>({ __esModule: true, ...jest.requireActual('../storageutil'), getStore: ()=>mockState }));

const page = (t)=>(c)=>({ sections: [c.section('a', 'detail', '结果', [c.para(t)])] });

describe('页面自己的导出内容', ()=>{
	it('登记了就用页面给的;没登记、给空、出错都回到「先做哪一步」;技法页一律不管', async ()=>{
		expect(isOwnExportPage('bazi')).toBe(false);
		expect(await readOwnExport('bazi')).toBeNull();
		expect(await readOwnExport('dianji')).toEqual({ key: 'page_dianji', title: '典籍', empty: OWN_EXPORT_PAGES.dianji.empty });
		const off = registerOwnExport('dianji', (c)=>({ title: '滴天髓', head: [{ k: '卷', v: '通神论' }, { k: '朝代', v: '' }], sections: [c.section('text', 'source', '原文', [c.quote('欲识三元万法宗')]), null] }));
		const got = await readOwnExport('dianji');
		expect(got).toMatchObject({ key: 'page_dianji', title: '滴天髓', text: '- 卷：通神论\n\n[原文]\n\n> 欲识三元万法宗' });
		expect(got.doc.head).toHaveLength(1);
		off();
		const quiet = jest.spyOn(console, 'error').mockImplementation(()=>{});
		const off2 = registerOwnExport('dianji', ()=>{ throw new Error('x'); });
		expect((await readOwnExport('dianji')).empty).toBeTruthy();
		off2();
		quiet.mockRestore();
	});
	it('注销只撤自己登记的那一个(换页重挂时先登记后注销,不许把新的撤掉)', async ()=>{
		const offOld = registerOwnExport('verify', page('旧'));
		const offNew = registerOwnExport('verify', page('新'));
		offOld();
		expect((await readOwnExport('verify')).text).toContain('新');
		offNew();
		expect((await readOwnExport('verify')).empty).toBeTruthy();
	});
	it('按下导出:有内容给页面自己的正文;没有内容给下一步,不出命盘', async ()=>{
		const { runAIExport, buildCurrentPageExportForTool } = require('../aiExport');
		const none = await runAIExport('copy');
		expect(none).toEqual({ ok: false, message: OWN_EXPORT_PAGES.dianji.empty });
		const off = registerOwnExport('dianji', (c)=>({ title: '滴天髓', sections: [c.section('text', 'source', '原文', [c.quote('欲识三元万法宗，先观帝载与神功。')])] }));
		const p = await buildCurrentPageExportForTool();
		expect(p.exportKey).toBe('page_dianji');
		expect(p.technique).toBe('滴天髓');
		expect(p.markdown).toContain('欲识三元万法宗');
		off();
	});
});
