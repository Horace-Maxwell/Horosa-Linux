// 典籍「AI」页问答的边角:收起后马上再问、没配模型后接着问、原文别处的引文、别的窗口 / 没读到旧对话、同一毫秒存的两条、空回答、检索途中停下、对话在别处删了。
import { askInThread, askBookKey, closeAskThread, getAskThread, loadAskThread, stopAsk, turnsFromMessages, __resetAskThreadsForTests } from '../dianjiAskThreads';

const SUBJECT = { book: 'zpzq', category: '八字', mine: false, title: '子平真詮', chapter: 3, chapterTitle: '論七殺', para: 5, label: '第 5 段', exact: '食神制殺', paragraph: '七煞用食制，食神制殺，英雄獨壓萬人。', before: '煞以攻身，似非美物。', after: '煞重食輕，更喜助食。', anchor: { exact: '食神制殺' }, page: '', texts: ['煞以攻身，似非美物。', '七煞用食制，食神制殺，英雄獨壓萬人。', '煞重食輕，更喜助食。'] };
const KEY = askBookKey('zpzq', false);
const tick = (ms)=>new Promise((r)=>setTimeout(r, ms || 0));

function mkDeps(reply, over = {}){
	const store = over.store || { conversations: [], messages: [] };
	let n = 0;
	const deps = {
		store, seen: [], mode: 'hans', registry: { getTool: ()=>null, exportToolManifest: ()=>[] },
		resolve: async ()=>({ profile: { id: 'p1', name: 'P', providerType: 'openai' }, model: 'demo' }),
		listStoreRecords: async ()=>store.conversations.slice(),
		getStoreRecord: async (s, id)=>store.conversations.find((c)=>c.id === id) || null,
		putStoreRecord: async (s, rec)=>{ const r = { ...rec, id: rec.id || `conv-${store.conversations.length + 1}` }; const i = store.conversations.findIndex((c)=>c.id === r.id); if(i >= 0){ store.conversations[i] = r; }else{ store.conversations.push(r); } return r; },
		saveConversationMessage: async (m)=>{ const r = { ...m, id: m.id || `msg-${store.messages.length + 1}-${(n += 1)}` }; const i = store.messages.findIndex((x)=>x.id === r.id); if(i >= 0){ store.messages[i] = r; }else{ store.messages.push(r); } return r; },
		listConversationMessages: async (cid)=>store.messages.filter((m)=>m.conversationId === cid),
		stream: async (values, h)=>{ for(const p of reply){ await tick(over.gap || 0); if(h.signal && h.signal.aborted){ const e = new Error('x'); e.name = 'AbortError'; throw e; } h.onEvent({ type: 'delta', json: { delta: p } }); } },   // eslint-disable-line no-restricted-syntax, no-await-in-loop
		...over,
	};
	deps.runTurn = over.runTurn || (async (a)=>{
		const d = a.deps;
		await d.saveConversationMessage({ conversationId: a.conversationId, role: 'user', content: a.userText, streamStatus: 'done' });
		const as = await d.saveConversationMessage({ conversationId: a.conversationId, role: 'assistant', content: '', streamStatus: 'streaming' });
		deps.seen.push({ system: a.systemPrompt, history: (await d.listConversationMessages(a.conversationId)).filter((m)=>m.id !== as.id).map((m)=>m.content) });
		let content = '';
		try{ await d.requestAIAnalysisChatStream({ messages: [] }, { signal: a.signal, onEvent: (e)=>{ content += e.json.delta; } }); }catch(e){ if(!a.signal.aborted){ await d.saveConversationMessage({ ...as, content: '', streamStatus: 'error', errorInfo: { message: e.message } }); return { error: e.message, content: '' }; } }
		const aborted = a.signal.aborted;
		await d.saveConversationMessage({ ...as, content: aborted ? '已停止。' : (content || '模型未返回可用内容'), streamStatus: aborted ? 'aborted' : 'done' });
		return { aborted, content, error: null };
	});
	return deps;
}
beforeEach(()=>__resetAskThreadsForTests());

test('答着时从头开始、马上又问:前一问收尾不把新的一问当成答完了(仍能停)', async ()=>{
	const slow = mkDeps(['一', '二', '三'], { gap: 40 });
	const first = askInThread(KEY, { kind: 'explain', subject: SUBJECT }, slow);
	await tick(60);
	await closeAskThread(KEY, slow);
	const second = askInThread(KEY, { kind: 'explain', subject: SUBJECT }, slow);
	await first;
	expect(getAskThread(KEY).turns).toHaveLength(1);
	expect(getAskThread(KEY).busy).toBe(true);
	stopAsk(KEY); await second;
	expect(getAskThread(KEY).busy).toBe(false);
	expect(getAskThread(KEY).turns[0].status).toBe('aborted');
});

test('没配模型那一问没有编号:配好后接着问、接着「各书怎么说」都还认得〔典1〕', async ()=>{
	await askInThread(KEY, { kind: 'free', free: '何解', subject: SUBJECT }, mkDeps([], { resolve: async ()=>null }));
	const bad = getAskThread(KEY).turns[0];
	expect(bad).toMatchObject({ status: 'error', error: 'no_model' });
	const d = mkDeps(['「食神制殺」〔典1〕'], { requestShort: async ()=>({ ok: true, content: '["制殺"]' }), search: async ()=>({ hits: [{ bookId: 'A', bookTitle: 'A', chapter: 1, paragraph: 1, match: '制殺', before: '', after: '' }] }), chapterOf: async ()=>({ blocks: [] }) });
	await askInThread(KEY, { kind: 'free', free: '何解', follow: bad }, d);
	expect(getAskThread(KEY).turns[1].cites[1]).toMatchObject({ key: 'dianji:zpzq:3:5-5', text: SUBJECT.paragraph });
	await askInThread(KEY, { kind: 'compare', follow: { ...bad, cites: { 1: undefined } } }, d);
	expect(getAskThread(KEY).turns[2]).toMatchObject({ status: 'done' });
	expect(Object.keys(getAskThread(KEY).turns[2].cites)).toEqual(['1', '2']);
});

test('接着问时引了上下文里的原文:那也是给出的原文,不说「没有」', async ()=>{
	const d = mkDeps(['书上又说「煞重食輕，更喜助食」，不是「印綬護身」。']);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	await askInThread(KEY, { kind: 'free', free: '那食轻呢', follow: getAskThread(KEY).turns[0] }, d);
	expect(getAskThread(KEY).turns.map((t)=>t.loose)).toEqual([['印綬護身'], ['印綬護身']]);
});

test('旧对话没读到、或别的窗口先问过:接在这本书开着的那条后面,不另起一条把旧的藏起来', async ()=>{
	const store = { conversations: [], messages: [] };
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, mkDeps(['一'], { store }));
	__resetAskThreadsForTests();
	const broken = mkDeps(['二'], { store });
	await loadAskThread(KEY, { ...broken, listStoreRecords: async ()=>{ throw new Error('busy'); } });
	expect(getAskThread(KEY).turns).toHaveLength(0);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, broken);
	expect(store.conversations).toHaveLength(1);
	__resetAskThreadsForTests();
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, mkDeps(['三'], { store }));   // 还没读完就问
	expect(store.conversations).toHaveLength(1);
	expect(getAskThread(KEY).turns.map((t)=>t.answer)).toEqual(['一', '二', '三']);
});

test('两个窗口在同一毫秒各问一句:编号不相撞,两条答案都读得回来', async ()=>{
	const store = { conversations: [], messages: [] };
	const clock = jest.spyOn(Date, 'now').mockReturnValue(1766600000000);
	try{
		await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, mkDeps(['一'], { store }));
		__resetAskThreadsForTests();   // 另一个窗口:序号从头数
		await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, mkDeps(['二'], { store }));
	}finally{ clock.mockRestore(); }
	expect(getAskThread(KEY).turns.map((t)=>t.answer)).toEqual(['一', '二']);
});

test('问与答同一毫秒存的、读回来答在前:照样配得上', ()=>{
	const q = { role: 'user', dianji: { id: 'a', thread: 'a', kind: 'explain' } };
	const a = { role: 'assistant', content: '答', streamStatus: 'done', dianji: { id: 'a', thread: 'a', model: 'm' } };
	expect(turnsFromMessages([a, q])).toEqual([expect.objectContaining({ id: 'a', status: 'done', answer: '答' })]);
});

test('模型什么也没回：说清楚(不是空白一块),重开也一样', async ()=>{
	const d = mkDeps([]);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'error', error: 'empty', answer: '' });
	__resetAskThreadsForTests();
	await loadAskThread(KEY, d);
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'error', error: 'empty', answer: '' });
});

test('挑词 / 翻书途中点停下:当场停,不等检索回来,也不建对话', async ()=>{
	const never = ()=>new Promise(()=>{});
	const d = mkDeps(['有'], { requestShort: async ()=>({ ok: true, content: '["制殺"]' }), search: never });
	const p = askInThread(KEY, { kind: 'compare', subject: SUBJECT }, d);
	await tick(20); expect(getAskThread(KEY).turns[0].status).toBe('search');
	stopAsk(KEY);
	await Promise.race([p, tick(200)]);
	expect(getAskThread(KEY)).toMatchObject({ busy: false, turns: [expect.objectContaining({ status: 'aborted' })] });
	expect(d.store.conversations).toHaveLength(0);
});

test('对话在别处删了:接着问时前面的问答仍交给模型;答完最后一下没存进:出来的字还在', async ()=>{
	const d = mkDeps(['食神压得住七煞']);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	d.store.conversations.length = 0; d.store.messages.length = 0;
	await askInThread(KEY, { kind: 'free', free: '那印星呢', follow: getAskThread(KEY).turns[0] }, d);
	expect(d.seen[1].history).toHaveLength(3);
	expect(d.seen[1].history[1]).toBe('食神压得住七煞');
	expect(d.seen[1].history[2]).toBe('那印星呢');
	const save = d.saveConversationMessage;
	const full = mkDeps(['都答出来了'], { store: d.store, saveConversationMessage: async (m)=>{ if(m.role === 'assistant' && m.streamStatus === 'done'){ throw new Error('QuotaExceeded'); } return save(m); } });
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, full);
	expect(getAskThread(KEY).turns[2]).toMatchObject({ status: 'error', answer: '都答出来了' });
});

test('停下而一个字没出来的那一问:接着问时「已停止」不当成模型说过的话', async ()=>{
	const d = mkDeps(['一'], { gap: 60 });
	const p = askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	await tick(20); stopAsk(KEY); await p;
	expect(d.store.messages).toHaveLength(2);
	await askInThread(KEY, { kind: 'free', free: '再说', follow: getAskThread(KEY).turns[0] }, d);
	expect(d.seen[1].history.some((x)=>/已停止/.test(x))).toBe(false);
	expect(d.seen[1].history).toHaveLength(2);
});
