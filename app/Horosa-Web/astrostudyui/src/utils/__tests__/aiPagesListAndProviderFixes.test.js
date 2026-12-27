// AI 分析页历史 / 资料 / 模版 / 设置几页的行为合同:排序按最后一次聊的时间、搜得到聊过的内容、
// 重复资料一次决定整批、试连与拉模型写回前重读库里那份、换一家接口时名字与旧密文的去留。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Modal as AntdModal, message } from 'antd';
import { sortByTalkedDesc, scrubSecrets, sameConnection } from '../../components/aianalysis/main/providerForm';
import { computeFilteredConversations } from '../../components/aianalysis/main/derivedState';
import { findConversationsByContent } from '../../components/aianalysis/historyContentSearch';
import { askDuplicate } from '../../components/aianalysis/main/chatHelpers';
import { ingestFiles } from '../../components/aianalysis/main/materialActions';
import { latestOnly, patchProviderProfile } from '../../components/aianalysis/main/workspaceActions';
import { openBundleEditor, saveProviderForm, testProfileChat } from '../../components/aianalysis/main/templateProviderActions';
import { applyProviderPresetToFormCb } from '../../components/aianalysis/main/pageEffects';
import { requestAIAnalysisChat } from '../../services/aianalysis';
import * as store from '../aiAnalysisStore';

jest.mock('../../services/aianalysis', ()=>({
	...jest.requireActual('../../services/aianalysis'),
	requestAIAnalysisChat: jest.fn(),
}));
jest.mock('../aiAnalysisStore', ()=>({
	...jest.requireActual('../aiAnalysisStore'),
	readByIndex: jest.fn(),
	putStoreRecord: jest.fn(),
	getStoreRecord: jest.fn(),
}));

const day = (n)=>`2026-01-0${n}T08:00:00.000Z`;
const profile = (patch = {})=>({ id: 'prov-1', name: '甲', providerType: 'openai', apiKey: 'sk-aaaaaaaaaaaa', baseUrl: 'https://a.example', providerOptions: {}, manualModels: ['m1'], chatModelIds: ['m1'], embeddingModelIds: [], availableModels: [], healthStatus: 'unknown', enabled: true, updatedAt: day(1), createdAt: day(1), ...patch });
const flush = ()=>new Promise((r)=>{ setTimeout(r, 0); });
const textOf = (node)=>(node === null || node === undefined ? '' : renderToStaticMarkup(<div>{node}</div>).replace(/<[^>]+>/g, ''));

let said;
beforeEach(()=>{
	said = [];
	['success', 'warning', 'error', 'info'].forEach((k)=>jest.spyOn(message, k).mockImplementation((t)=>{ said.push([k, textOf(t)]); return ()=>{}; }));
});
afterEach(()=>{ jest.restoreAllMocks(); });

describe('历史:收藏 / 归档 / 改名不挪位置', ()=>{
	const list = [
		{ id: 'old-starred', title: '旧的刚收藏', lastMessageAt: day(1), updatedAt: day(9) },
		{ id: 'new-chat', title: '新聊的', lastMessageAt: day(5), updatedAt: day(5) },
		{ id: 'no-talk', title: '没聊过', updatedAt: day(3) },
	];
	it('按最后一次聊的时间排;从没聊过的才看更新时间', ()=>{
		expect(sortByTalkedDesc(list).map((c)=>c.id)).toEqual(['new-chat', 'no-talk', 'old-starred']);
	});
	it('列表过滤走同一口径;合盘对方的名字、聊过的内容也搜得到', ()=>{
		const base = { conversations: list.concat([{ id: 'pair', title: '合盘', partnerRef: { title: '李四' }, lastMessageAt: day(2), updatedAt: day(2) }]), historyFilter: { archived: 'active' } };
		expect(computeFilteredConversations({ ...base, historyKeyword: '' }).map((c)=>c.id)).toEqual(['new-chat', 'no-talk', 'pair', 'old-starred']);
		expect(computeFilteredConversations({ ...base, historyKeyword: '李四' }).map((c)=>c.id)).toEqual(['pair']);
		expect(computeFilteredConversations({ ...base, historyKeyword: '七杀' })).toEqual([]);
		expect(computeFilteredConversations({ ...base, historyKeyword: '七杀', contentHits: new Set(['no-talk']) }).map((c)=>c.id)).toEqual(['no-talk']);
	});
	it('翻正文:命中的收集合;同一条没变不重读;作废后立刻停', async ()=>{
		const bodies = { a: [{ role: 'user', content: '七杀在寅' }], b: [{ role: 'assistant', content: '无关' }, { role: 'system_hidden', content: '七杀' }] };
		const read = store.readByIndex.mockImplementation(async (s, i, id)=>bodies[id] || []);
		const kept = new Map();
		const convs = [{ id: 'a', updatedAt: day(1) }, { id: 'b', updatedAt: day(1) }];
		expect([...await findConversationsByContent({ conversations: convs, keyword: '七杀', kept })]).toEqual(['a']);
		await findConversationsByContent({ conversations: convs, keyword: '寅', kept });
		expect(read).toHaveBeenCalledTimes(2);
		await findConversationsByContent({ conversations: [{ id: 'a', updatedAt: day(2) }], keyword: '寅', kept });
		expect(read).toHaveBeenCalledTimes(3);
		const onHits = jest.fn();
		await findConversationsByContent({ conversations: convs, keyword: '七杀', isStale: ()=>true, onHits });
		expect(onHits).not.toHaveBeenCalled();
	});
});

describe('资料:重复的一次决定整批;读不了的那行会清掉', ()=>{
	const buttons = (el, out = [])=>{
		if(!el || typeof el !== 'object'){ return out; }
		if(Array.isArray(el)){ el.forEach((x)=>buttons(x, out)); return out; }
		if(el.type === 'button'){ out.push(el); }
		if(el.props && el.props.children){ buttons(el.props.children, out); }
		return out;
	};
	it('五个钮都真的带着动作;关掉窗口只跳过这一份', async ()=>{
		const open = [];
		jest.spyOn(AntdModal, 'confirm').mockImplementation((cfg)=>{ open.push(cfg); return { destroy: ()=>{} }; });
		const click = async (name, keep)=>{
			const p = askDuplicate({ name: '甲', keep });
			const btns = buttons(open[open.length - 1].content);
			btns.find((b)=>b.props['data-dup-action'] === name).props.onClick();
			return p;
		};
		expect(await click('skip-all')).toEqual({ action: 'skip', all: true });
		expect(await click('overwrite-all')).toEqual({ action: 'overwrite', all: true });
		expect(await click('overwrite')).toEqual({ action: 'overwrite', all: false });
		expect(await click('keep', true)).toEqual({ action: 'keep', all: false });
		const closed = askDuplicate({ name: '甲' });
		expect(buttons(open[open.length - 1].content).map((b)=>b.props['data-dup-action'])).toEqual(['skip', 'skip-all', 'overwrite', 'overwrite-all']);
		open[open.length - 1].onCancel();
		expect(await closed).toEqual({ action: 'skip', all: false });
	});
	it('不支持的文件先留一行,过两秒多自己清掉', async ()=>{
		jest.useFakeTimers();
		try{
			let queue = [];
			const setQ = (fn)=>{ queue = fn(queue); };
			await ingestFiles({ isMountedRef: { current: true }, setMaterialIngestQueue: setQ, materials: [], saveImportedMaterial: async ()=>null, loadWorkspace: async ()=>{} }, [{ name: 'a.png', size: 3 }]);
			expect(queue.map((q)=>[q.name, q.status])).toEqual([['a.png', 'skip']]);
			jest.advanceTimersByTime(2500);
			expect(queue).toEqual([]);
		}finally{ jest.useRealTimers(); }
	});
});

describe('组合:没设思考档时下拉露出占位字', ()=>{
	it('空值给 undefined,设过的照给', ()=>{
		const seen = [];
		const ctx = { setEditingBundle: ()=>{}, bundleForm: { setFieldsValue: (v)=>seen.push(v.defaultThinkingLevel) }, setBundleModalOpen: ()=>{} };
		openBundleEditor(ctx, null);
		openBundleEditor(ctx, { id: 'b', name: '乙', defaultThinkingLevel: '' });
		openBundleEditor(ctx, { id: 'b', name: '乙', defaultThinkingLevel: 'high' });
		expect(seen).toEqual([undefined, undefined, 'high']);
	});
});

describe('接口:等回音的几秒里人改过什么,都不许被盖掉', ()=>{
	const put = ()=>{ store.putStoreRecord.mockReset(); return store.putStoreRecord.mockImplementation(async (s, rec)=>rec); };
	const get = (rec)=>store.getStoreRecord.mockResolvedValue(rec);
	it('连点两次只认后一次', ()=>{
		const first = latestOnly('check:x');
		const second = latestOnly('check:x');
		const other = latestOnly('check:y');
		expect([first(), second(), other()]).toEqual([true, false, false]);
	});
	it('写回并进库里最新的那份;换过密钥的、已删掉的、作废的都不写', async ()=>{
		const set = jest.fn();
		const p = put();
		get(profile({ name: '改过名', updatedAt: day(4) }));
		const saved = await patchProviderProfile({ setProviderProfiles: set }, profile(), ()=>({ healthStatus: 'healthy' }), ()=>false);
		expect([saved.name, saved.healthStatus]).toEqual(['改过名', 'healthy']);
		p.mockClear();
		get(profile({ apiKey: 'sk-bbbbbbbbbbbb' }));
		expect(await patchProviderProfile({ setProviderProfiles: set }, profile(), ()=>({}), ()=>false)).toBeNull();
		get(null);
		expect(await patchProviderProfile({ setProviderProfiles: set }, profile(), ()=>({}), ()=>false)).toBeNull();
		get(profile());
		expect(await patchProviderProfile({ setProviderProfiles: set }, profile(), ()=>({}), ()=>true)).toBeNull();
		expect(p).not.toHaveBeenCalled();
	});
	it('试连的结果记进这份接口,位置不动;报错里不露密钥', async ()=>{
		const p = put();
		get(profile());
		requestAIAnalysisChat.mockResolvedValue({ ResultCode: 0, Result: { content: '连接成功' } });
		await testProfileChat({ setConnState: ()=>{}, setProviderProfiles: ()=>{} }, profile(), 'm1');
		await flush();
		expect(p.mock.calls.map((c)=>[c[1].healthStatus, c[1].updatedAt])).toEqual([['healthy', day(1)]]);
		p.mockClear();
		requestAIAnalysisChat.mockRejectedValue(new Error('bad key sk-aaaaaaaaaaaa at https://x/?key=zzzzzz'));
		await testProfileChat({ setConnState: ()=>{}, setProviderProfiles: ()=>{} }, profile(), 'm1');
		await flush();
		expect(p.mock.calls.map((c)=>c[1].healthStatus)).toEqual(['error']);
		const errs = said.filter((x)=>x[0] === 'error').map((x)=>x[1]).join('');
		expect(errs).toContain('***');
		expect(errs).not.toMatch(/sk-aaaa|zzzzzz/);
	});
	it('抹密钥:本接口的密钥与请求头原值、常见密钥长相;平常的话不动', ()=>{
		const pr = profile({ apiKey: 'plainsecret', providerOptions: { extraHeaders: { 'X-T': 'tok-12345' } } });
		expect(scrubSecrets('plainsecret / tok-12345 / Bearer abcdefghijk', pr)).toBe('*** / *** / ***');
		expect(scrubSecrets('连接超时,请稍后再试', pr)).toBe('连接超时,请稍后再试');
		expect(sameConnection(pr, { ...pr, name: '别的名' })).toBe(true);
		expect(sameConnection(pr, { ...pr, baseUrl: 'https://b.example' })).toBe(false);
	});
	it('换一家:名字还是预设名就跟着换,自己起的名字留着', ()=>{
		const run = (name)=>{
			let got = null;
			applyProviderPresetToFormCb({ providerForm: { getFieldsValue: ()=>({ name, providerType: 'anthropic' }), setFieldsValue: (v)=>{ got = v; } } }, 'anthropic');
			return got.name;
		};
		const { getProviderPreset } = jest.requireActual('../aiAnalysisProviders');
		expect(run(getProviderPreset('openai').label)).toBe(getProviderPreset('anthropic').label);
		expect(run('')).toBe(getProviderPreset('anthropic').label);
		expect(run('家里那台')).toBe('家里那台');
	});
	it('密钥重填或换一家后,「请重填」的标记与旧密文一起去掉;表单没填对会说是哪一项', async ()=>{
		const p = put();
		const old = profile({ apiKey: '', apiKeyDecryptFailed: true, apiKeyCipherKept: 'enc:x' });
		const run = async (values, check)=>saveProviderForm({
			providerForm: { validateFields: check || (async ()=>values), getFieldsValue: ()=>values, scrollToField: ()=>{} },
			editingProvider: old, setProviderProfiles: ()=>{}, setProviderModalOpen: ()=>{}, setProviderAdvancedOpen: ()=>{}, setEditingProvider: ()=>{}, fetchModelsAndEmbeddings: ()=>{},
		});
		const base = { name: '甲', providerType: 'openai', apiKey: '', baseUrl: 'https://a.example', manualModels: 'm1', embeddingModels: '' };
		await run(base);
		expect(p.mock.calls[0][1].apiKeyCipherKept).toBe('enc:x');
		await run({ ...base, apiKey: 'sk-newnewnewnew' });
		expect(p.mock.calls[1][1]).not.toHaveProperty('apiKeyCipherKept');
		expect(p.mock.calls[1][1]).not.toHaveProperty('apiKeyDecryptFailed');
		await run({ ...base, providerType: 'anthropic' });
		expect(p.mock.calls[2][1]).not.toHaveProperty('apiKeyCipherKept');
		const calls = p.mock.calls.length;
		await run(base, async ()=>{ const e = new Error('x'); e.errorFields = [{ name: ['baseUrl'], errors: ['请填写地址'] }]; throw e; });
		expect(p.mock.calls.length).toBe(calls);
		expect(said).toContainEqual(['warning', '请填写地址']);
	});
});
