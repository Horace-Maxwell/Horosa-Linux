// 典籍右栏「AI」页的问答:逐字流进页面、存进对话库、重开读得回来;各书怎么说先检索再答;引文逐字核对;追问只带这一串。
import { askInThread, askBookKey, askQuestionText, askSystemText, closeAskThread, fallbackWords, gatherPassages, getAskThread, loadAskThread, looseQuotes, stopAsk, subscribeAskThread, __resetAskThreadsForTests } from '../dianjiAskThreads';

const SUBJECT = { book: 'zpzq', category: '八字', mine: false, title: '子平真詮', chapter: 3, chapterTitle: '論七殺', para: 5, label: '第 5 段', exact: '食神制殺', paragraph: '七煞用食制，食神制殺，英雄獨壓萬人。', before: '前文', after: '后文', anchor: { exact: '食神制殺' }, page: '', texts: ['七煞用食制，食神制殺，英雄獨壓萬人。'] };
const KEY = askBookKey('zpzq', false);
const tick = (ms)=>new Promise((r)=>setTimeout(r, ms || 0));

function mkDeps(reply, over = {}){
	const store = { conversations: [], messages: [] };
	let n = 0;
	const deps = {
		store, seen: [],
		mode: 'hans', registry: { getTool: ()=>null, exportToolManifest: ()=>[] },
		resolve: async ()=>({ profile: { id: 'p1', name: 'P', providerType: 'openai' }, model: 'demo' }),
		listStoreRecords: async ()=>store.conversations.slice(),
		getStoreRecord: async (s, id)=>store.conversations.find((c)=>c.id === id) || null,
		putStoreRecord: async (s, rec)=>{ const r = { ...rec, id: rec.id || `conv-${(n += 1)}` }; const i = store.conversations.findIndex((c)=>c.id === r.id); if(i >= 0){ store.conversations[i] = r; }else{ store.conversations.push(r); } return r; },
		saveConversationMessage: async (m)=>{ const r = { ...m, id: m.id || `msg-${(n += 1)}` }; const i = store.messages.findIndex((x)=>x.id === r.id); if(i >= 0){ store.messages[i] = r; }else{ store.messages.push(r); } return r; },
		listConversationMessages: async (cid)=>store.messages.filter((m)=>m.conversationId === cid),
		stream: async (values, h)=>{ deps.sent = values; for(const p of reply){ await tick(over.gap || 0); if(h.signal && h.signal.aborted){ const e = new Error('x'); e.name = 'AbortError'; throw e; } h.onEvent({ type: 'delta', json: { delta: p } }); } },   // eslint-disable-line no-restricted-syntax, no-await-in-loop
		...over,
	};
	// 与真的无头一轮同一次序:存问 → 存占位 → 组前文 → 流 → 存答
	deps.runTurn = over.runTurn || (async (a)=>{
		const d = a.deps;
		await d.saveConversationMessage({ conversationId: a.conversationId, role: 'user', content: a.userText, streamStatus: 'done' });
		const as = await d.saveConversationMessage({ conversationId: a.conversationId, role: 'assistant', content: '', streamStatus: 'streaming' });
		const hist = (await d.listConversationMessages(a.conversationId)).filter((m)=>m.id !== as.id);
		deps.seen.push({ system: a.systemPrompt, history: hist.map((m)=>m.content), source: a.source, techniqueKeys: a.techniqueKeys });
		let content = '';
		let aborted = false;
		try{ await d.requestAIAnalysisChatStream({ messages: [] }, { signal: a.signal, onEvent: (e)=>{ content += e.json.delta; } }); }catch(e){ aborted = a.signal.aborted; if(!aborted){ await d.saveConversationMessage({ ...as, content: '', streamStatus: 'error', errorInfo: { message: e.message } }); return { error: e.message, content: '' }; } }
		await d.saveConversationMessage({ ...as, content: aborted ? '已停止。' : content, streamStatus: aborted ? 'aborted' : 'done' });
		return { aborted, content, error: null };
	});
	return deps;
}
beforeEach(()=>__resetAskThreadsForTests());

test('边生成边显示,答完存进这本书的对话;重开读得回来', async ()=>{
	const d = mkDeps(['「食神制殺」〔典1〕', '是说食神压得住七煞。'], { gap: 80 });
	const seen = [];
	subscribeAskThread(KEY, ()=>{ const t = getAskThread(KEY).turns[0]; if(t){ seen.push(`${t.status}:${t.answer.length}`); } });
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	expect(seen.some((x)=>/^stream:[1-9]/.test(x))).toBe(true);
	const t = getAskThread(KEY).turns[0];
	expect(t).toMatchObject({ status: 'done', kind: 'explain', exact: '食神制殺', model: 'demo', answer: '「食神制殺」〔典1〕是说食神压得住七煞。', loose: [] });
	expect(d.store.conversations).toHaveLength(1);
	expect(d.store.conversations[0]).toMatchObject({ title: '典籍 · 《子平真詮》', meta: { kind: 'dianji', book: KEY } });
	__resetAskThreadsForTests();
	await loadAskThread(KEY, d);
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'done', answer: t.answer, exact: '食神制殺', cites: { 1: { key: 'dianji:zpzq:3:5-5' } } });
});

test('追问带着前面的问答;另起一问不带', async ()=>{
	const d = mkDeps(['好']);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	await askInThread(KEY, { kind: 'free', free: '那印星呢', follow: getAskThread(KEY).turns[0] }, d);
	await askInThread(KEY, { kind: 'free', free: '这一段说什么', subject: { ...SUBJECT, exact: '', para: 6 } }, d);
	expect(d.seen[1].history).toHaveLength(3);
	expect(d.seen[1].history[2]).toBe('那印星呢');
	expect(d.seen[2].history).toEqual(['这一段说什么']);
	expect(d.store.conversations).toHaveLength(1);
	const [a, b, c] = getAskThread(KEY).turns;
	expect([b.thread, c.thread]).toEqual([a.id, c.id]);
});

test('停下:出来的字留着,重开也在', async ()=>{
	const d = mkDeps(['一', '二', '三', '四'], { gap: 40 });
	const p = askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	await tick(110); stopAsk(KEY); await p;
	const t = getAskThread(KEY).turns[0];
	expect(t.status).toBe('aborted');
	expect(t.answer).toMatch(/^一/);
	expect(getAskThread(KEY).busy).toBe(false);
	__resetAskThreadsForTests();
	await loadAskThread(KEY, d);
	expect(getAskThread(KEY).turns[0].answer).toMatch(/^一/);
});

test('没配模型:如实说,不建对话;上游出错写原话', async ()=>{
	const none = mkDeps([], { resolve: async ()=>null });
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, none);
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'error', error: 'no_model' });
	expect(none.store.conversations).toHaveLength(0);
	__resetAskThreadsForTests();
	const bad = mkDeps([], { stream: async ()=>{ throw new Error('401 key'); } });
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, bad);
	expect(getAskThread(KEY).turns[0]).toMatchObject({ status: 'error', error: '401 key' });
	expect(getAskThread(KEY).busy).toBe(false);
});

test('各书怎么说:先挑词、再检索,编号从典2起;同门类在前、一本书至多三处、正问的这一段不算', async ()=>{
	const hit = (bookId, paragraph, category, x)=>({ bookId, bookTitle: bookId, chapter: 1, chapterTitle: '卷一', paragraph, category, match: '制殺', before: '食神', after: '', ...x });
	const calls = [];
	const search = async (a)=>{ calls.push(a); return { hits: a.categories ? [hit('A', 1, '八字'), hit('A', 2, '八字'), hit('A', 3, '八字'), hit('A', 4, '八字'), hit('zpzq', 5, '八字', { chapter: 3 })] : [hit('Z', 9, '六爻'), hit('A', 1, '八字')] }; };
	const d = mkDeps(['有'], { requestShort: async ()=>({ ok: true, content: '好的:["制殺","食神"]' }), search, chapterOf: async (id)=>({ blocks: Array.from({ length: 12 }, (_, i)=>({ k: 'p', t: `${id}${i}食神制殺` })) }) });
	await askInThread(KEY, { kind: 'compare', subject: SUBJECT }, d);
	expect(calls.map((c)=>`${c.q}|${c.categories || ''}`)).toEqual(['制殺|八字', '制殺|', '食神|八字', '食神|']);
	const { cites, words } = getAskThread(KEY).turns[0];
	expect(words).toEqual(['制殺', '食神']);
	expect(Object.keys(cites).map((n)=>cites[n].key)).toEqual(['dianji:zpzq:3:5-5', 'dianji:A:1:1-1', 'dianji:A:1:2-2', 'dianji:A:1:3-3', 'dianji:Z:1:9-9']);
	expect(d.seen[0].system).toContain('〔典5〕《Z》 卷一\nZ9食神制殺');
});

test('检索词没挑成时按标点断;检索全落空也照样答', async ()=>{
	expect(fallbackWords('七煞用食制，英雄獨壓萬人之上。')).toEqual(['七煞用食制', '英雄獨壓', '萬人之上']);
	expect(await gatherPassages({ words: ['x'], subject: SUBJECT, search: async ()=>{ throw new Error('offline'); } })).toEqual([]);
});

test('带命盘:盘与技法交给同一个拼装;不带就没有', async ()=>{
	const d = mkDeps(['合']);
	const source = { id: 'c1', title: '甲', sourceType: 'chart' };
	await askInThread(KEY, { kind: 'chart', subject: SUBJECT, source, techniqueKeys: ['bazi'], sourceLabel: '八字' }, d);
	expect(d.seen[0]).toMatchObject({ source, techniqueKeys: ['bazi'] });
	expect(getAskThread(KEY).turns[0]).toMatchObject({ chartTitle: '甲', techniqueLabel: '八字' });
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	expect(d.seen[1].source).toBe(null);
});

test('从头开始:这里空出来,原来那条对话还在库里', async ()=>{
	const d = mkDeps(['好']);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	await closeAskThread(KEY, d);
	expect(getAskThread(KEY).turns).toHaveLength(0);
	expect(d.store.conversations[0].meta.closed).toBe(true);
	expect(d.store.messages.length).toBeGreaterThan(0);
	await askInThread(KEY, { kind: 'explain', subject: SUBJECT }, d);
	expect(d.store.conversations).toHaveLength(2);
});

test('问法与规则:选了字写进问题;英日界面换语言;引文核对只报没跟编号的', ()=>{
	expect(askQuestionText({ kind: 'explain', exact: '食神制殺' })).toContain('「食神制殺」〔典1〕');
	expect(askQuestionText({ kind: 'free', free: '何解', exact: '食神制殺' })).toBe('关于「食神制殺」〔典1〕：何解');
	expect(askQuestionText({ kind: 'explain', exact: '', label: '第 5 段' })).toContain('第 5 段〔典1〕');
	expect(askSystemText({ kind: 'explain', subject: SUBJECT, cites: {}, mode: 'en' })).toContain('用英文回答');
	expect(askSystemText({ kind: 'explain', subject: SUBJECT, cites: {}, mode: 'hant' })).toContain('用简体中文回答');
	const cites = { 1: { text: SUBJECT.paragraph } };
	expect(looseQuotes('「食神制殺」、「印綬護身」、「無中生有」〔典1〕', cites, [], null)).toEqual(['印綬護身']);
});
