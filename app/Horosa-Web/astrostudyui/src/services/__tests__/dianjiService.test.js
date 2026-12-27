// 典籍服务出口:影印页「提前取」与「点到了」并着取时只留一个图片地址(另一个当场回收);留最近 60 页,用过的(正看着的)不先被回收;同一卷同时要两次只发一次。
jest.mock('../../utils/kentangCache', ()=>({ __esModule: true, cachedKentangFetch: jest.fn() }));
jest.mock('../../integrations/kentang/serviceRoot', ()=>({ __esModule: true, buildKentangEndpoint: (a, b)=>`/${a}/${b}` }));
import { cachedKentangFetch } from '../../utils/kentangCache';
import { fetchDianjiChapter, fetchDianjiScanPage, peekDianjiChapter, peekDianjiScanPage } from '../dianji';

const live = new Set();
let n = 0;
const image = ()=>({ headers: { get: ()=>'image/jpeg' }, blob: async ()=>({ type: 'image/jpeg' }) });
beforeEach(()=>{
	cachedKentangFetch.mockReset();
	URL.createObjectURL = ()=>{ n += 1; live.add(`blob:${n}`); return `blob:${n}`; };
	URL.revokeObjectURL = (u)=>{ live.delete(u); };
	global.Image = undefined;
});

test('提前取着的那一页被点到:两次都回来以后只剩一个地址,两边拿到的都还能用', async ()=>{
	const done = [];
	cachedKentangFetch.mockImplementation(()=>new Promise((r)=>done.push(()=>r(image()))));
	const ahead = fetchDianjiScanPage('a.djvu', 5, 1280, true);
	const now = fetchDianjiScanPage('a.djvu', 5, 1280);
	expect(done).toHaveLength(2);
	done[1](); done[0]();
	const got = await Promise.all([ahead, now]);
	expect(live.size).toBe(1);
	expect(got.every((u)=>live.has(u))).toBe(true);
	expect(peekDianjiScanPage('a.djvu', 5, 1280)).toBe(got[0]);
});

test('一直看着的那一页不会被当成最旧的回收;更早的才回收', async ()=>{
	cachedKentangFetch.mockImplementation(async ()=>image());
	const first = await fetchDianjiScanPage('b.djvu', 1, 1280);
	const second = await fetchDianjiScanPage('b.djvu', 2, 1280);
	for(let p = 3; p <= 70; p += 1){ await fetchDianjiScanPage('b.djvu', p, 1280, true); expect(peekDianjiScanPage('b.djvu', 1, 1280)).toBe(first); }   // eslint-disable-line no-await-in-loop
	expect(live.has(first)).toBe(true);
	expect(live.has(second)).toBe(false);
	expect(live.size).toBeLessThanOrEqual(61);
});

test('同一卷同时要两次只发一次,取到以后当场就有', async ()=>{
	cachedKentangFetch.mockImplementation(async ()=>({ text: async ()=>'{"idx":3}' }));
	expect(peekDianjiChapter('zpzq', 3)).toBe(null);
	const two = await Promise.all([fetchDianjiChapter('zpzq', 3), fetchDianjiChapter('zpzq', 3)]);
	expect(two[0]).toBe(two[1]);
	expect(cachedKentangFetch).toHaveBeenCalledTimes(1);
	expect(peekDianjiChapter('zpzq', 3)).toEqual({ idx: 3 });
});
