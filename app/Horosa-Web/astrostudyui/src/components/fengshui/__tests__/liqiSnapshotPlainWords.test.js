// 理气各派的快照:只写看得懂的字,不露内部代码、Markdown 记号与残缺值。
import { buildSnapshot, SCHOOL_CN } from '../liqiWorkspace/snapshot';
import { computeLiqi } from '../liqiWorkspace/compute';
import { liqiDefaultState, TIVAR_OPTS } from '../liqiWorkspace/options';
import { REGISTRY_KEYS } from '../liqi/registry';
import { LUOPAN_TYPES } from '../fengshuiLuopanData';

const D = liqiDefaultState();
const deep = (k, o)=>({ [k]: { ...D[k], ...o } });
const MORE = {
	xuankong: TIVAR_OPTS.map((t)=>({ year: 2026, month: 5, jian: true, tiVariant: t.value })).concat({ year: 2026, month: 5, ...deep('xkDeep', { deg: 176, yinYangZhai: 'yin' }) }),
	luopan: LUOPAN_TYPES.map((t)=>deep('lp', { panType: t.key, deg: 7.4, jianShan: '壬', jianDeg: 3, trueDeg: '5' }))
		.concat([[true, null, null], [false, true, null], [false, false, true]].map(([innerOuterMatch, outerStrong, fourSidesSimilar])=>deep('lp', { isDanyuan: true, innerOuterMatch, outerStrong, fourSidesSimilar, hasWater: false, hasMingtang: false }))),
	sanhe: ['shuangshan', 'zuo', 'laigong'].map((boshaVariant)=>({ ...deep('sanheDeep', { boshaVariant, zuoDeg: 7.4, laiLong: '乾' }), sands: { 乾: 'sand', 子: 'sand', 午: 'sand', 卯: 'sand' } })),
	zibai: [{ year: 2026, month: 5, zbDate: { y: 2026, m: 5, d: 4, hour: 10 } }],
	bazhai: [{ ming: { year: 1990, isMale: true }, ...deep('bazhaiDeep', { doorGua: '离', mainGua: '震', stoveGua: '巽', faMai: 'menshang', lunMing: false }) }, deep('bazhaiDeep', { doorGua: '离', faMai: 'sanyuan' })],
	qiankun: [{ waters: { 坤: 'come', 乾: 'go' } }],
	jinsuo: [{ sectors: { 坎: 'water', 离: 'sand' } }],
	fuxing: ['xiang', 'zuo', 'shuikou'].map((qiFrom)=>({ ...deep('fx', { qiFrom }), fxWaters: { 坎: 'come', 离: 'go' } })),
	dagua: [deep('dg', { showDeep: true, longLower: '坤', longUpper: '坤', chouYao: 3, deg: 7.4 })],
	xingshi: [deep('xs', { longStar: '贪狼', scoreMode: 'nine', shuiCheng: '金城', xueType: '窝穴' })],
	zeri: [deep('zr', { year: 2026, m: 5, d: 4, laiLong: '乾', zhuYear: 1990, showDeep: true, yongShi: 'dongtu', hourGanZhi: '丁巳', zibaiA: 1, zibaiB: 6, chongFuStar: 1, chongFuGong: 9 })],
	mingli: [deep('ml', { mingYear: 1990 })],
};
const CODE = /[A-Za-z_]{2,}|\*\*|NaN|undefined|\[object|\bnull\b/;

test.each(Array.from(new Set(Object.keys(SCHOOL_CN).concat(REGISTRY_KEYS))).filter((k)=>k !== 'naqi' && k !== 'bagua'))('%s', (school)=>{
	[{}].concat(MORE[school] || []).forEach((st)=>{
		const r = computeLiqi(school, st, {});
		if(!r || r.available === false){ return; }
		const bad = buildSnapshot(school, r).split('\n').filter((l)=>CODE.test(l.replace(/\bA?I\b/g, '')));
		expect(bad).toEqual([]);
	});
});
