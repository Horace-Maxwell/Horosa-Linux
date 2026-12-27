// 典籍(玄学古籍书库)取数 —— 走本机计算服务直连(与玄学史同一条路;Java 后端没有这些路由)。
// 后端 webdianjisrv 返回原始 JSON(无 ResultCode 包裹,错误回 {err:…})。全部只读。
import { buildKentangEndpoint } from '../integrations/kentang/serviceRoot';
import { cachedKentangFetch } from '../utils/kentangCache';
import { scriptQueryVariants, ensureScriptConverter } from '../utils/scriptMode';
import { dianjiVariantWords } from '../utils/dianjiVariantWords';

const cache = new Map();
export const DIANJI_ERRORS = {
	'dianji.data.missing': '典籍库文件不在(安装不完整，或正在更新)：重启软件后再试',
	'dianji.book.not_found': '书库里没有这本书',
	'dianji.chapter.not_found': '这本书没有这一卷',
	'dianji.id.required': '没有指定是哪本书',
	'dianji.scan.offline': '影印页要联网取(第一次看某一页时)；现在连不上，联网后重试。看过的页会留在本机',
	'dianji.scan.upstream': '影印页来源暂时无响应，稍后重试',
	'dianji.scan.busy': '影印页来源正在限速(请求太密)，等几秒再试',
	'dianji.scan.unknown_file': '这份影印本不在书库登记里',
	'dianji.scan.bad_page': '没有这一页',
	'dianji.figure.unknown': '这幅图不在书库登记里(图版包与本机书库版本不一致)',
	'dianji.figure.bad': '这幅图的内容与登记的不符(图版包可能已损坏)，没有装',
	'dianji.figure.not_installed': '图版还没装这一幅',
	'dianji.figure.forbidden': '只有星阙自己的页面能装 / 卸图版(这次请求来自别的网页，已拒)',
	'dianji.mine.missing': '这本藏书已经不在资料库里了(可能在 AI 分析的「资料」里删掉了)',
};
export function dianjiErrorText(e){
	const code = `${(e && e.message) || e || ''}`;
	if(DIANJI_ERRORS[code]){ return DIANJI_ERRORS[code]; }
	// 连不上(请求本身失败)与书库回了一个错(服务在、但这次没取成)分开说:后者不再说成「没有回应」
	if(!code || code === 'dianji.fetch.failed' || /failed to fetch|networkerror|load failed|timeout|aborted|econnrefused/i.test(code)){ return '本机计算服务没有回应：确认服务在运行后重试'; }
	return `书库这次没取成(${code.slice(0, 60)})：重试一次；还不行就重启软件`;
}

async function post(action, payload, cfg){
	const r = await cachedKentangFetch(buildKentangEndpoint('dianji', action), { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(payload || {}) }, cfg || { retries: 0 });
	const t = await r.text();
	const rsp = t ? JSON.parse(t) : null;
	if(!rsp || rsp.err){ throw new Error(rsp && rsp.err ? `${rsp.err}` : 'dianji.fetch.failed'); }
	return rsp;
}
// 图版状态 / 卸掉:每次现问现做,不进缓存(noStore:缓存会把装没装冻住、把卸掉只做一次)
const postRaw = (action, payload)=>post(action, payload, { noStore: true });
const postOnce = (action, payload)=>post(action, payload, { retries: 0, noStore: true });
// 不变的内容(书目 / 单书 / 分卷正文 / 出处)按「动作 + 参数」记住:同一卷来回翻不重取
const keyOf = (action, payload)=>`${action}:${JSON.stringify(payload || {})}`;
const flying = new Map();   // 正在取的:同一样东西同时要两次(提前取着、人又点了)只发一次
const hit = (key)=>{ const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; };   // 用过的挪到最后:满了先丢最久没用的
function cached(action, payload, once){
	const key = keyOf(action, payload);
	if(cache.has(key)){ return Promise.resolve(hit(key)); }
	if(flying.has(key)){ return flying.get(key); }
	const job = (once ? postOnce(action, payload) : post(action, payload)).then((res)=>{
		cache.set(key, res);
		if(cache.size > 80){ cache.delete(cache.keys().next().value); }
		return res;
	}).finally(()=>flying.delete(key));
	flying.set(key, job);
	return job;
}
// 带命中段原文的检索(关系图谱用,一包几百 KB):不进全站共享的三级缓存(那里有 32MB 的本机持久预算,几十次检索就会把别的技法挤掉),
// 只在这里记最近几次(来回点分布、去掉小签时不重取)
const bigCache = new Map();
const BIG_KEEP = 8;
async function postBig(action, payload){
	const key = `${action}:${JSON.stringify(payload || {})}`;
	if(bigCache.has(key)){ const v = bigCache.get(key); bigCache.delete(key); bigCache.set(key, v); return v; }
	const res = await postRaw(action, payload);
	bigCache.set(key, res);
	while(bigCache.size > BIG_KEEP){ bigCache.delete(bigCache.keys().next().value); }
	return res;
}

export const fetchDianjiCatalog = ()=>cached('catalog', {});
export const fetchDianjiBook = (id)=>cached('book', { id });
// 分卷正文:本机书库几毫秒就回,只记在内存里(大卷八九百 KB,写进全站共享的本机持久缓存反而慢,还会把别的技法挤掉)
const chapterArgs = (id, idx, layer)=>({ id, idx, layer: layer || 'reading' });
export const fetchDianjiChapter = (id, idx, layer)=>cached('chapter', chapterArgs(id, idx, layer), true);
// 已经取到手的一卷(没有 = null):换卷时当场就能画,不必先淡出旧正文
export function peekDianjiChapter(id, idx, layer){ const key = keyOf('chapter', chapterArgs(id, idx, layer)); return cache.has(key) ? hit(key) : null; }
// 提前取好(指针停到目录那一行、读着这一卷时取前后两卷);取不到不出声,真点开时照常取、照常报错
export function warmDianjiChapter(id, idx, layer){ if(!id || idx < 0){ return; } fetchDianjiChapter(id, idx, layer).catch(()=>{}); }
export const fetchDianjiAbout = ()=>cached('about', {});

// 检索词连同它的简体 / 繁体写法、古书里的别种写法(羊刃 / 陽刃,见 dianjiVariantWords)一起发;转换器按需加载,没加载到就只发原词与别种写法。
// exact = 只搜原词(不带另一种写法);categories / eras / books 多选筛选;sort = relevance / era / book;bodyOnly = 只搜正文不搜小注。
// also = 同一段里还得有的词(每个词同样连同简繁写法一起发,exact 时只发原词);texts = 另要排在前面的这么多段原文(关系图谱数同段一起出现的词)。
export async function searchDianji({ q, category, book, books, categories, eras, sort, bodyOnly, exact, offset, limit, perBook, also, texts }){
	const text = `${q || ''}`.trim();
	if(!text){ return { queries: [], totalHits: 0, bookHits: 0, books: [], hits: [], facets: { category: [], era: [], book: [] }, titleHits: [], truncated: false, elapsedMs: 0 }; }
	const list = (v)=>(Array.isArray(v) ? v.filter(Boolean) : []);
	if(!exact){
		try{ await ensureScriptConverter(); }catch(e){ /* 没加载到:只按原词搜 */ }
	}
	const variants = (w)=>{
		if(exact){ return []; }
		let list2 = [];
		try{ list2 = scriptQueryVariants(w, { anyScript: true }) || []; }catch(e){ /* 没有转换器:只补别种写法 */ }
		return dianjiVariantWords(w, list2.filter((v)=>v !== w));
	};
	const alts = variants(text);
	const alsoGroups = list(also).map((w)=>`${w}`.trim()).filter(Boolean).map((w)=>[w].concat(variants(w).filter((v)=>v !== w)));
	return (texts ? postBig : post)('search', {
		q: text, ...(alts.length ? { q_any: alts } : {}), ...(category ? { category } : {}), ...(book ? { book } : {}),
		...(list(books).length ? { books: list(books) } : {}), ...(list(categories).length ? { categories: list(categories) } : {}), ...(list(eras).length ? { eras: list(eras) } : {}),
		...(sort ? { sort } : {}), ...(bodyOnly ? { body_only: true } : {}), ...(offset ? { offset } : {}),
		...(alsoGroups.length ? { also: alsoGroups } : {}), ...(texts ? { texts } : {}),
		limit: limit || 60, per_book: perBook || 5,
	});
}

// 影印本一页:后端按页取图并缓存在本机,这里取成 blob 地址给 <img>(桌面壳的图片来源只认本页与 blob)。
// 最近 60 页的地址连同解好码的图留着(来回翻当场就换),更早的回收。
const scanUrls = new Map();     // 键 → { url, img }
const scanFlying = new Map();
const SCAN_KEEP = 60;
const scanKey = (file, page, width)=>`${file}#${page}@${width || 1200}`;
// 已经取到手的那一页(没有 = '')
export function peekDianjiScanPage(file, page, width){ const key = scanKey(file, page, width); const x = scanUrls.get(key); if(!x){ return ''; } scanUrls.delete(key); scanUrls.set(key, x); return x.url; }   // 用过的挪到最后:正看着的那一页不会被当成最旧的回收
async function loadScanPage(file, page, width, ahead){
	const key = scanKey(file, page, width);
	const r = await cachedKentangFetch(buildKentangEndpoint('dianji', 'scan'), { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ file, page, w: width || 1200, ...(ahead ? { ahead: true } : {}) }) }, { retries: 0, noStore: true });   // 回的是图片:不进文本缓存
	const type = `${(r.headers && r.headers.get && r.headers.get('Content-Type')) || ''}`;
	if(type.indexOf('json') >= 0){
		let rsp = null;
		try{ rsp = JSON.parse(await r.text()); }catch(e){ rsp = null; }
		throw new Error(rsp && rsp.err ? `${rsp.err}` : 'dianji.scan.upstream');
	}
	if(r.ok === false || (type && type.indexOf('image/') !== 0)){ throw new Error('dianji.scan.upstream'); }   // 不是图就不当图显示
	const blob = await r.blob();
	if(blob && blob.type && blob.type.indexOf('image/') !== 0){ throw new Error('dianji.scan.upstream'); }
	const had = scanUrls.get(key);   // 提前取的与点到的两次并着取:后到的那份不要(各建一个地址,先前那个就再也没人回收了)
	if(had){ return had.url; }
	const url = URL.createObjectURL(blob);
	// 先在页外把图解好码:换上去的那一下不空白、不卡(不认 decode 的内核照旧由 <img> 自己解)
	let img = null;
	try{ if(typeof Image === 'function'){ img = new Image(); img.src = url; if(img.decode){ await img.decode(); } } }catch(e){ img = null; }
	const first = scanUrls.get(key);
	if(first){ URL.revokeObjectURL(url); return first.url; }
	scanUrls.set(key, { url, img });
	while(scanUrls.size > SCAN_KEEP){ const k = scanUrls.keys().next().value; try{ URL.revokeObjectURL(scanUrls.get(k).url); }catch(e){ /* 已回收 */ } scanUrls.delete(k); }
	return url;
}
// ahead = 提前取(还没翻到那一页):本机服务那边给它单独一条道,不挡读者点的那一页
export function fetchDianjiScanPage(file, page, width, ahead){
	const key = scanKey(file, page, width);
	if(scanUrls.has(key)){ const x = scanUrls.get(key); scanUrls.delete(key); scanUrls.set(key, x); return Promise.resolve(x.url); }
	// 正提前取着的那一页被点到了:另发一次要紧的(两次在本机服务里会并成一次),先到的先用
	const now = scanFlying.get(key);
	if(now && (now.urgent || ahead)){ return now.job; }
	const job = loadScanPage(file, page, width, !!ahead).finally(()=>{ if(scanFlying.get(key) && scanFlying.get(key).job === job){ scanFlying.delete(key); } });
	scanFlying.set(key, { job, urgent: !ahead });
	return job;
}
// 读着第 page 页时,把后面几页、前面两页按远近一页一页备好;翻到别处就按新位置重排。回停止函数
export const SCAN_AHEAD = 8;
export function warmDianjiScanPages(file, page, pages, width){
	let on = true;
	const want = [];
	for(let k = 1; k <= SCAN_AHEAD; k += 1){ want.push(page + k); if(k <= 2){ want.push(page - k); } }
	(async ()=>{
		for(const p of want){
			if(!on){ return; }
			if(p < 1 || p > pages || peekDianjiScanPage(file, p, width)){ continue; }
			try{ await fetchDianjiScanPage(file, p, width, true); }catch(e){ return; }
		}
	})();
	return ()=>{ on = false; };
}

// ── 图版(可选数据):原书图按块上的 img 从本机计算服务取(装在本机数据目录);取成 blob 地址给 <img>(桌面壳的图片来源只认本页与 blob)
export const DIANJI_FIGURES_CHANGED_EVENT = 'horosa:dianji-figures-changed';
export const fetchDianjiFigureStatus = ()=>postRaw('figures_status', {});
export const removeDianjiFigures = ()=>postRaw('figures_remove', {});
const figureUrls = new Map();
const FIGURE_KEEP = 60;
export async function fetchDianjiFigure(book, img){
	const key = `${book}/${img}`;
	if(figureUrls.has(key)){ const u = figureUrls.get(key); figureUrls.delete(key); figureUrls.set(key, u); return u; }
	const r = await cachedKentangFetch(buildKentangEndpoint('dianji', 'figure'), { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ book, img }) }, { noStore: true });   // 回的是图片:不进文本缓存
	const type = `${(r.headers && r.headers.get && r.headers.get('Content-Type')) || ''}`;
	if(type.indexOf('json') >= 0){
		let rsp = null;
		try{ rsp = JSON.parse(await r.text()); }catch(e){ rsp = null; }
		throw new Error(rsp && rsp.err ? `${rsp.err}` : 'dianji.figure.not_installed');
	}
	if(r.ok === false || (type && type.indexOf('image/') !== 0)){ throw new Error('dianji.figure.not_installed'); }
	const blob = await r.blob();
	if(blob && blob.type && blob.type.indexOf('image/') !== 0){ throw new Error('dianji.figure.not_installed'); }
	const url = URL.createObjectURL(blob);
	figureUrls.set(key, url);
	while(figureUrls.size > FIGURE_KEEP){ const k = figureUrls.keys().next().value; try{ URL.revokeObjectURL(figureUrls.get(k)); }catch(e){ /* 已回收 */ } figureUrls.delete(k); }
	return url;
}
// 装一张(原字节);服务端只收库里登记过、内容指纹与文件名一致的。回 { written }
export async function putDianjiFigure(book, img, bytes, signal){
	const url = `${buildKentangEndpoint('dianji', 'figure_put')}?book=${encodeURIComponent(book)}&img=${encodeURIComponent(img)}`;
	const r = await cachedKentangFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes, ...(signal ? { signal } : {}) }, { retries: 1, noStore: true });   // 写入:不进缓存
	const t = await r.text();
	const rsp = t ? JSON.parse(t) : null;
	if(!rsp || rsp.err){ throw new Error(rsp && rsp.err ? `${rsp.err}` : 'dianji.fetch.failed'); }
	return rsp;
}
