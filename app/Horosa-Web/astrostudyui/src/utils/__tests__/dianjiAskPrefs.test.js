// 典籍右栏「AI」页的设置:没改过 = 与以前一个字节不差;改了的真的进请求;历史能换回、能删;翻书库 / 联网 / 批注 / 资料各自带上。
import { askChoices, askChoiceText, askModelSpec, loadAskPrefs, normalizeAskPrefs, profileWithAskParams, saveAskPrefs, subscribeAskPrefs, DIANJI_ASK_PREFS_KEY } from '../dianjiAskPrefs';
import { withWebSources, askInThread, askSystemText, deleteAskThread, getAskThread, listAskThreads, openAskThread, __resetAskThreadsForTests } from '../dianjiAskThreads';
import { pickHeadlessProfile } from '../aiChat/headlessProfile';
import { classifyStorageKey } from '../storageKeyRegistry';

const D = normalizeAskPrefs();
const SUB = { book: 'zpzq', category: '八字', mine: false, title: '子平真詮', chapter: 3, chapterTitle: '論七殺', para: 5, label: '第 5 段', exact: '食神制殺', paragraph: '食神制殺，英雄獨壓萬人。', before: `远${'前'.repeat(1300)}`, after: '后文', anchor: null, texts: [] };
const KEY = 'dianji:zpzq';

function deps(over = {}){
	const conv = []; const msg = []; let n = 0;
	const put = (list, r, p)=>{ const x = { ...r, id: r.id || `${p}${(n += 1)}` }; const i = list.findIndex((y)=>y.id === x.id); if(i >= 0){ list[i] = x; }else{ list.push(x); } return x; };
	const d = {
		conv, msg, ran: [], mode: 'hans', prefs: D, registry: { getTool: ()=>null, exportToolManifest: ()=>[] },
		resolve: jest.fn(async ()=>({ profile: { id: 'p1', name: 'P', providerType: 'openai', providerOptions: { a: 1 } }, model: 'gpt-4.1' })),
		listStoreRecords: async (s)=>(s === 'materials' ? [{ id: 'm1', name: '讲义', extractedText: '讲义正文' }, { id: 'm2', name: '空', extractedText: ' ' }] : conv.slice()),
		getStoreRecord: async (s, id)=>conv.find((c)=>c.id === id) || null,
		putStoreRecord: async (s, r)=>put(conv, r, 'c'),
		deleteStoreRecord: async (s, id)=>{ conv.splice(conv.findIndex((c)=>c.id === id), 1); },
		deleteWhere: async (s, f)=>{ for(let i = msg.length - 1; i >= 0; i -= 1){ if(f(msg[i])){ msg.splice(i, 1); } } },
		saveConversationMessage: async (m)=>put(msg, m, 'm'),
		stream: async (v, h)=>h.onEvent({ type: 'delta', json: { delta: '答〔典2〕' } }),
		listConversationMessages: async (cid)=>msg.filter((m)=>m.conversationId === cid),
		runTurn: async (a)=>{ d.ran.push(a); await a.deps.saveConversationMessage({ conversationId: a.conversationId, role: 'user', content: a.userText, streamStatus: 'done' }); await a.deps.requestAIAnalysisChatStream({}, { onEvent: ()=>{} }); await a.deps.saveConversationMessage({ conversationId: a.conversationId, role: 'assistant', content: '答〔典2〕', streamStatus: 'done' }); return { content: '答〔典2〕', aborted: false, error: null }; },
		...over,
	};
	return d;
}
beforeEach(()=>{ window.localStorage.clear(); __resetAskThreadsForTests(); });

test('没改过:模型照 AI 分析、接口原样、思考关、发给模型的话与原来一样', async ()=>{
	const d = deps();
	await askInThread(KEY, { kind: 'explain', subject: SUB }, d);
	expect(d.resolve).toHaveBeenCalledWith(undefined);
	const a = d.ran[0];
	expect(a.profile.providerOptions).toEqual({ a: 1 });
	expect(a.thinkingLevel).toBe('off');
	expect(a.materials).toBe(undefined);
	expect(a.systemPrompt).toContain('短段落；需要对照时用表格(至多四列)。没有特别要求时不超过 500 字。\n\n用简体中文回答。');
	expect(a.systemPrompt).not.toContain('远');   // 前文仍是最近的 1200 字
	expect(a.systemPrompt).toContain('后文');
	expect(getAskThread(KEY).turns[0].subject.before.length).toBe(1200);
});

test('改了的都进请求:模型、参数、思考档、语言、长短、自己的要求、前后文、批注、资料', async ()=>{
	const prefs = normalizeAskPrefs({ model: 'p9::m9', thinking: 'high', temperature: 0.3, topP: 0.5, stop: '完', freq: 1, pres: -1, lang: 'ja', length: 'short', custom: '先给结论', around: 'none', notes: true, materials: ['m1', 'm2', 'gone'] });
	const d = deps({ prefs });
	await askInThread(KEY, { kind: 'explain', subject: SUB, notes: '「食神」：要紧' }, d);
	expect(d.resolve).toHaveBeenCalledWith({ modelSelection: 'p9::m9', listed: true });
	const a = d.ran[0];
	expect(a.profile.providerOptions).toEqual({ a: 1, temperature: 0.3, top_p: 0.5, stop: ['完'], frequency_penalty: 1, presence_penalty: -1 });
	expect(a.thinkingLevel).toBe('high');
	expect(a.materials.map((m)=>m.id)).toEqual(['m1']);
	['用日文回答', '不超过 200 字', '先给结论', '「食神」：要紧'].forEach((x)=>expect(a.systemPrompt).toContain(x));
	expect(a.systemPrompt).not.toContain('的上下文');
	expect(getAskThread(KEY).turns[0].lang).toBe('ja');
	expect(askSystemText({ kind: 'free', subject: SUB, cites: {}, mode: 'en', prefs: normalizeAskPrefs({ lang: 'hant' }) })).toContain('用繁体中文回答');
});

test('单独选的模型没了:说清楚,不悄悄换到别家', async ()=>{
	const list = [{ id: 'a', chatModelIds: ['x'] }, { id: 'b', enabled: false, chatModelIds: ['y'] }];
	expect(pickHeadlessProfile(list, 'b::y', true)).toBe(null);
	expect(pickHeadlessProfile(list, 'b::y')).toMatchObject({ profile: { id: 'a' }, model: 'y' });
	await askInThread(KEY, { kind: 'explain', subject: SUB }, deps({ prefs: normalizeAskPrefs({ model: 'b::y' }), resolve: async ()=>null }));
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'error', error: 'model_gone' });
});

test('翻书库:自己问的也先找,范围与处数照设置;接着问时上几问没引到的不再带', async ()=>{
	const calls = [];
	const hit = (i, category)=>({ bookId: `B${i}`, bookTitle: `B${i}`, chapter: 1, paragraph: i, category, match: '制殺', before: '', after: '' });
	const d = deps({ prefs: normalizeAskPrefs({ library: true, scope: 'cat', count: 8 }), requestShort: jest.fn(async ()=>({ ok: true, content: '["制殺"]' })), chapterOf: async ()=>({ blocks: Array.from({ length: 60 }, (_, i)=>({ k: 'p', t: `制殺${i}` })) }), search: async (a)=>{ calls.push(a.categories); return { hits: Array.from({ length: 12 }, (_, i)=>hit(i + (calls.length - 1) * 20, '八字')) }; } });
	await askInThread(KEY, { kind: 'free', free: '有没有例外', subject: SUB }, d);
	expect(calls).toEqual([['八字']]);
	expect(d.requestShort.mock.calls[0][0].user).toContain('有没有例外');
	const first = getAskThread(KEY).turns[0];
	expect(Object.keys(first.cites)).toHaveLength(9);
	await askInThread(KEY, { kind: 'free', free: '再说说', follow: first }, d);
	expect(Object.keys(getAskThread(KEY).turns[1].cites).map(Number)).toEqual([1, 2, 10, 11, 12, 13, 14, 15, 16, 17]);
});

test('联网:查到的带编号交给模型、列在这一问下面;没开就照样答,原因写在这一问上', async ()=>{
	const prefs = normalizeAskPrefs({ web: true });
	const ok = deps({ prefs, webSearch: async ({ query })=>({ ok: true, data: { results: [{ title: query, url: 'https://a.example/1', snippet: '片' }, { title: 'x', url: 'javascript:1' }] } }) });
	await askInThread(KEY, { kind: 'free', free: '作者是谁', subject: SUB }, ok);
	expect(getAskThread(KEY).turns[0].web).toEqual([{ title: '作者是谁 食神制殺', url: 'https://a.example/1', snippet: '片' }]);
	expect(ok.ran[0].systemPrompt).toContain('〔网1〕作者是谁 食神制殺\nhttps://a.example/1\n片');
	expect(withWebSources('据〔网1〕', getAskThread(KEY).turns[0].web)).toBe('据〔网1〕\n\n〔网1〕作者是谁 食神制殺 https://a.example/1');
	expect(withWebSources('没用到', getAskThread(KEY).turns[0].web)).toBe('没用到');
	const off = deps({ prefs });
	await askInThread('dianji:other', { kind: 'explain', subject: SUB }, off);
	expect(getAskThread('dianji:other').turns[0]).toMatchObject({ status: 'done', webError: 'off' });
});

test('历史:列出这本书的每一串,换回去接着问，删掉就没了；别的书的不混进来', async ()=>{
	const d = deps();
	await askInThread(KEY, { kind: 'explain', subject: SUB }, d);
	const first = getAskThread(KEY).conversationId;
	__resetAskThreadsForTests();
	d.conv[0].meta.closed = true;
	await askInThread(KEY, { kind: 'free', free: '第二串', subject: { ...SUB, exact: '' } }, d);
	await askInThread('dianji:other', { kind: 'explain', subject: SUB }, d);
	const rows = await listAskThreads(KEY, d);
	expect(rows.map((r)=>[r.kind, r.ask, r.count]).sort()).toEqual([['explain', '', 1], ['free', '第二串', 1]]);
	expect(await openAskThread(KEY, first, d)).toBe(true);
	expect(getAskThread(KEY)).toMatchObject({ conversationId: first, turns: [{ kind: 'explain', status: 'done' }] });
	expect(d.conv.filter((c)=>c.meta.book === KEY).map((c)=>!!c.meta.closed).sort()).toEqual([false, true]);
	await deleteAskThread(KEY, first, d);
	expect(getAskThread(KEY).turns).toHaveLength(0);
	expect(await listAskThreads(KEY, d)).toHaveLength(1);
	expect(await openAskThread(KEY, first, d)).toBe(false);
});

test('存取:坏值归默认、上限夹住、改了广播;常用问法排在现成四种后面,收起的不列', ()=>{
	expect(normalizeAskPrefs({ thinking: 'x', temperature: '1', topP: 9, count: 3, lang: 'fr', prompts: [{ id: 'a', label: ' ', text: 'x' }, { id: 'b', label: '白话', text: '译成白话' }, { id: 'b', label: '重', text: '重' }], hidden: ['claim', 'zzz'] }))
		.toEqual({ ...D, topP: 1, prompts: [{ id: 'b', label: '白话', text: '译成白话' }], hidden: ['claim'] });
	const seen = [];
	const off = subscribeAskPrefs((p)=>seen.push(p.length));
	saveAskPrefs({ length: 'long', prompts: [{ id: 'b', label: '白话', text: '译成白话' }], hidden: ['claim'] });
	off();
	expect(seen).toEqual(['long']);
	const p = loadAskPrefs();
	expect(askChoices(p).map((c)=>c.key)).toEqual(['explain', 'chart', 'compare', 'my:b']);
	expect([askChoiceText(p, 'my:b'), askChoiceText(p, 'explain')]).toEqual(['译成白话', '']);
	expect([askModelSpec(p), askModelSpec({ model: 'a::b' })]).toEqual([undefined, { modelSelection: 'a::b', listed: true }]);
	const prof = { id: 'p' };
	expect(profileWithAskParams(prof, 'm', p)).toBe(prof);
	expect(classifyStorageKey(DIANJI_ASK_PREFS_KEY)).toMatchObject({ kind: 'user-data', backup: true });
});
