// 小六壬 / 飞宫 / 小成图 / 轨策 / 灵棋 / 灵签:不开页面直接排出来的快照也写起卦时刻(公历带时区、农历、四柱),与页面同一处拼法。
jest.mock('../request', () => ({ __esModule: true, default: jest.fn(async () => ({ Result: null })) }));
import { regenerateCaseTechniqueSnapshot } from '../aiAnalysisContext/regenCase';

const rec = { cid: 'cast-time', name: 'QA', zone: '+08:00', lat: '39n54', lon: '116e23', gpsLat: 39.9, gpsLon: 116.4, gender: 1, divTime: '2026-06-25 20:00:00' };
const LINES = [/^起卦时间：2026-06-25 20:00:00\(\+08:00\)$/m, /^农历：.*五月十一/m, /^四柱：丙午年.*甲午月/m];
beforeEach(()=>{ window.localStorage.clear(); });

test.each([
	['xiaoliuren', { nums: [5, 23, 11] }],
	['xiaoliuren', {}],
	['feigong', {}],
	['xiaochengtu', {}],
	['guice', { gua: { up: '乾', lo: '坤', dongYao: 3 } }],
	['guice', { gua: { up: '乾', lo: '坤', dongYao: 3, steps: [{ label: '上卦', detail: '一', value: '乾' }] } }],
])('%s 的快照里有起卦时间', async (key, payload)=>{
	const text = await regenerateCaseTechniqueSnapshot(rec, key, payload);
	LINES.forEach((re)=>expect(text).toMatch(re));
	expect(text.match(/^起卦时间：/gm)).toHaveLength(1);
});
test('记录上没有时刻就不写,不拿此刻充数', async ()=>{
	const text = await regenerateCaseTechniqueSnapshot({ ...rec, divTime: '' }, 'xiaoliuren', { nums: [5, 23, 11] });
	expect(text).toContain('[三传]');
	expect(text).not.toMatch(/起卦时间：/);
});
