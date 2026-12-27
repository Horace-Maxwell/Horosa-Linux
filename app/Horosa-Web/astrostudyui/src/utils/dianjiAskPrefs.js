// 典籍阅读器右栏「AI」页自己的设置:用哪个模型、生成参数、回答的语言与长短、带哪些内容、常用问法、怎么发出。
// 没改过的一律等于「照 AI 分析」:模型跟 AI 分析左栏选的那个,参数不下发 —— 老样子一个字节不变。
// 存一把键(horosa.dianji.ask.v1,里面有自己写的问法,按用户数据随备份 / 迁移走);改了就广播,面板、选区工具条、笔记卡各自重读。
import { safeJsonParseFromStorage, safeJsonStringifyToStorage, noteSettingNotSaved } from './safeStorage';
import { applyChatParams, THINKING_LEVELS } from './aiAnalysisProviders';
import { DIANJI_ASK_QUESTIONS } from './dianjiAsk';

export const DIANJI_ASK_PREFS_KEY = 'horosa.dianji.ask.v1';
export const DIANJI_ASK_PREFS_EVENT = 'horosa:dianji-ask-prefs';
export const DIANJI_PROMPT_MAX = 30;
export const DIANJI_PROMPT_LABEL_MAX = 20;
export const DIANJI_PROMPT_TEXT_MAX = 1000;
export const DIANJI_CUSTOM_MAX = 1000;
export const DIANJI_ASK_MATERIAL_MAX = 8;

export const ASK_LANGS = Object.freeze([{ value: 'auto', label: '跟随界面' }, { value: 'hans', label: '简体中文', line: '用简体中文回答。' }, { value: 'hant', label: '繁體中文', line: '用繁体中文回答。' }, { value: 'en', label: 'English', line: '用英文回答；引原文时照抄中文原字，再译成英文。' }, { value: 'ja', label: '日本語', line: '用日文回答；引原文时照抄原字，再用日文解释。' }]);
export const ASK_LENGTHS = Object.freeze([{ value: 'short', label: '简短' }, { value: 'mid', label: '适中' }, { value: 'long', label: '详细' }]);
export const ASK_AROUNDS = Object.freeze([{ value: 'none', label: '不带' }, { value: 'mid', label: '前后几段' }, { value: 'wide', label: '多带一些' }]);
export const ASK_SIZES = Object.freeze([{ value: 'small', label: '小' }, { value: 'mid', label: '中' }, { value: 'large', label: '大' }]);
export const ASK_SCOPES = Object.freeze([{ value: 'all', label: '全部书' }, { value: 'cat', label: '同门类' }]);
export const ASK_COUNTS = Object.freeze([8, 14, 24]);
export const ASK_SENDS = Object.freeze([{ value: 'enter', label: '回车' }, { value: 'mod', label: 'Ctrl + 回车' }]);
// 前后文各带多少字(「前后几段」= 一直以来的字数)
export const ASK_AROUND_CHARS = Object.freeze({ none: 0, mid: 1200, wide: 4000 });

const num = (v, min, max)=>(typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null);
const text = (v, max)=>(typeof v === 'string' ? v.slice(0, max) : '');
const pick = (v, list, d)=>(list.some((x)=>(x && x.value !== undefined ? x.value : x) === v) ? v : d);

function normPrompt(x){
	if(!x || typeof x !== 'object'){ return null; }
	const label = text(x.label, DIANJI_PROMPT_LABEL_MAX).trim();
	const body = text(x.text, DIANJI_PROMPT_TEXT_MAX).trim();
	const id = text(x.id, 40);
	return label && body && id ? { id, label, text: body } : null;
}
export function normalizeAskPrefs(raw){
	const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
	const seen = {};
	const prompts = (Array.isArray(r.prompts) ? r.prompts : []).map(normPrompt).filter((x)=>x && !seen[x.id] && (seen[x.id] = true)).slice(0, DIANJI_PROMPT_MAX);
	return {
		model: text(r.model, 300),                                  // `接口::模型`;'' = 照 AI 分析
		thinking: pick(r.thinking, THINKING_LEVELS, 'off'),
		temperature: num(r.temperature, 0, 2),                      // null = 不下发
		topP: num(r.topP, 0, 1),
		stop: text(r.stop, 200),
		freq: num(r.freq, -2, 2),
		pres: num(r.pres, -2, 2),
		lang: pick(r.lang, ASK_LANGS, 'auto'),
		length: pick(r.length, ASK_LENGTHS, 'mid'),
		size: pick(r.size, ASK_SIZES, 'mid'),
		custom: text(r.custom, DIANJI_CUSTOM_MAX),
		around: pick(r.around, ASK_AROUNDS, 'mid'),
		notes: r.notes === true,                                    // 带上读者在这一卷写的批注
		materials: Array.from(new Set((Array.isArray(r.materials) ? r.materials : []).filter((x)=>typeof x === 'string' && x))).slice(0, DIANJI_ASK_MATERIAL_MAX),
		library: r.library === true,                                // 每一问都先到书库里找
		scope: pick(r.scope, ASK_SCOPES, 'all'),
		count: pick(r.count, ASK_COUNTS, 14),
		web: r.web === true,                                        // 每一问都先联网查
		send: pick(r.send, ASK_SENDS, 'enter'),
		prompts,
		hidden: Array.from(new Set((Array.isArray(r.hidden) ? r.hidden : []).filter((k)=>DIANJI_ASK_QUESTIONS.some((q)=>q.key === k)))),   // 收起不用的现成问法
	};
}
export function loadAskPrefs(){ return normalizeAskPrefs(safeJsonParseFromStorage(DIANJI_ASK_PREFS_KEY)); }
function emit(p){ try{ window.dispatchEvent(new CustomEvent(DIANJI_ASK_PREFS_EVENT, { detail: p })); }catch(e){ /* 没有窗口 */ } }
// 写:并进现有的;没写进(存储满)→ 按存储里实际的值广播并提示,不让界面显示一个没存住的值
export function saveAskPrefs(patch){
	const next = normalizeAskPrefs({ ...loadAskPrefs(), ...(patch || {}) });
	if(safeJsonStringifyToStorage(DIANJI_ASK_PREFS_KEY, next) !== true){ noteSettingNotSaved(DIANJI_ASK_PREFS_KEY); const truth = loadAskPrefs(); emit(truth); return truth; }
	emit(next);
	return next;
}
export function subscribeAskPrefs(fn){
	if(typeof window === 'undefined'){ return ()=>{}; }
	const h = ()=>fn(loadAskPrefs());
	const onStorage = (e)=>{ if(!e || e.key === DIANJI_ASK_PREFS_KEY || e.key === null){ h(); } };
	window.addEventListener(DIANJI_ASK_PREFS_EVENT, h);
	window.addEventListener('storage', onStorage);
	return ()=>{ window.removeEventListener(DIANJI_ASK_PREFS_EVENT, h); window.removeEventListener('storage', onStorage); };
}

// 面板与选区工具条上列的问法:现成四种(没收起的)在前,自己写的在后。自己写的按「自己问」发出
export function askChoices(prefs){
	const p = prefs || normalizeAskPrefs();
	return DIANJI_ASK_QUESTIONS.filter((item)=>p.hidden.indexOf(item.key) < 0).map((item)=>({ key: item.key, label: item.label }))
		.concat(p.prompts.map((x)=>({ key: `my:${x.id}`, label: x.label, text: x.text })));
}
export function askChoiceText(prefs, key){
	const id = `${key || ''}`.indexOf('my:') === 0 ? `${key}`.slice(3) : '';
	const hit = id ? (prefs || loadAskPrefs()).prompts.find((x)=>x.id === id) : null;
	return hit ? hit.text : '';
}

// 交给模型解析口的「用哪个模型」:没单独选 = 不给(照 AI 分析选中的那个)
export const askModelSpec = (prefs)=>(prefs && prefs.model ? { modelSelection: prefs.model, listed: true } : undefined);
// 把这里的生成参数并进这份接口(与 AI 分析的参数浮层同一个施加函数);什么都没改过 = 原样退回
export function profileWithAskParams(profile, model, prefs){
	const p = prefs || {};
	const touched = p.temperature !== null || p.topP !== null || p.freq !== null || p.pres !== null || !!`${p.stop || ''}`.trim();
	if(!profile || !touched){ return profile; }
	return { ...profile, providerOptions: applyChatParams({ ...(profile.providerOptions || {}) }, { profile, model, temperature: p.temperature, topP: p.topP, stopSequences: p.stop, frequencyPenalty: p.freq, presencePenalty: p.pres }) };
}
