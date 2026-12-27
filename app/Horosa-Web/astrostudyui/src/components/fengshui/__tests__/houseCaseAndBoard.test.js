import { scaleState, parseHouseCase, houseSignature, deskIsBlank, houseCaseTitle, planOf, caseSupported, houseCasePayload, caseText } from '../desk/houseCase';
import { CASE_TYPE_OPTIONS, getCaseTypeMeta } from '../../../utils/localcases';
import { caseTypeValueHasCastTime } from '../../../utils/caseCastTime';
import { normalizeDesk, houseView, houseInto } from '../desk/houseModel';
import { liqiDefaultState } from '../liqiWorkspace/options';
import { computeLiqi } from '../liqiWorkspace/compute';
import { ringOf, cellsOf, shanSpots, northOf, planGrid, planFan, shansOfGong } from '../desk/boardGeom';
import { boardOf } from '../desk/boardData';
import { headlineOf } from '../desk/headlines';
import { METHOD_KEYS, METHOD_GROUPS, methodDesc } from '../desk/methods';
import { SCHOOL_CN, buildSnapshot } from '../liqiWorkspace/snapshot';
import { splitReading, plainText, card, row, note } from '../desk/reading';
import { xuankong } from '../xuankong';
import { xingshi } from '../xingshi';
import { zhaiduan } from '../zhaiduan';
import { declinationOf, declinationProv, DECLINATION_TABLE } from '../fengshuiDeclinationData';

const AT = new Date(2026, 5, 1);

describe('一套房子存成事盘', ()=>{
	test('图缩小时,框、标记、中心跟着同一比例缩', ()=>{
		const s = scaleState({ rect: { x: 100, y: 40, w: 800, h: 600, rotation: 12 }, markers: [{ id: 1, x: 300, y: 200, type: 'door' }], customCenter: { x: 500, y: 340 }, unitAzimuth: 180 }, 0.5);
		expect(s.rect).toEqual({ x: 50, y: 20, w: 400, h: 300, rotation: 12 });
		expect(s.markers[0]).toEqual({ id: 1, x: 150, y: 100, type: 'door' });
		expect(s.customCenter).toEqual({ x: 250, y: 170 });
		expect(s.unitAzimuth).toBe(180);
	});
	test('读回来:房屋与选项归一,图的地址不对就当没有图,认不得的看法回到第一种', ()=>{
		const got = parseHouseCase({ school: '没有这一种', house: { xiang: '酉' }, params: { sectors: { 1: 'sand' } }, plan: { image: 'https://x/y.png' } });
		expect(got.school).toBe('naqi');
		expect(got.desk.house.xiang).toBe('酉');
		expect(got.desk.params.sectors).toEqual({ 1: 'sand' });
		expect(got.plan).toBe(null);
		expect(parseHouseCase(null)).toBe(null);
		expect(parseHouseCase({ school: 'bazhai' })).toBe(null);
	});
	test('🔴 风水登记成一类事盘:底栏「存为事盘」点得动,没有起课时刻,载入回到风水页', ()=>{
		expect(caseSupported()).toBe(true);
		expect(CASE_TYPE_OPTIONS.find((x)=>x.value === 'fengshui')).toMatchObject({ label: '风水', tab: 'fengshui', module: 'fengshui' });
		expect(caseTypeValueHasCastTime('fengshui')).toBe(false);
		expect(['风水', '風水'].map((x)=>getCaseTypeMeta(x).value)).toEqual(['fengshui', 'fengshui']);
	});
	test('存进去再读回来是同一套房子', ()=>{
		const desk = normalizeDesk({ house: { xiang: '酉', deg: 271, moveYear: 1996, zhuYear: 1980, zhuMale: false }, params: { ...liqiDefaultState(), month: 3 } });
		const body = JSON.parse(JSON.stringify(houseCasePayload({ school: 'xuankong', desk, engine: null, snapshot: '正文' })));
		const got = parseHouseCase(body);
		expect([got.school, body.snapshot, got.plan]).toEqual(['xuankong', '正文', null]);
		expect(got.desk.house).toEqual(desk.house);
		expect(got.desk.params.month).toBe(3);
	});
	test('🔴 随事盘存下的正文只认这一法的:槽里剩的是别法的就不带', ()=>{
		const slot = { content: '八宅正文', meta: { source: 'liqi', school: 'bazhai' } };
		const engine = { buildAiSnapshotText: ()=>'纳气正文' };
		expect(caseText('bazhai', engine, slot)).toBe('八宅正文');
		expect(caseText('mingli', engine, slot)).toBe('');
		expect(caseText('naqi', engine, slot)).toBe('纳气正文');
		expect(caseText('mingli', engine, { content: '纳气正文', meta: { source: 'react' } })).toBe('');
	});
	test('改过没有:只看会存进去的内容', ()=>{
		const d = normalizeDesk(null);
		expect(deskIsBlank(d, null)).toBe(true);
		expect(houseSignature(d, null)).toBe(houseSignature(normalizeDesk({ view: { orient: 'north' } }), null));
		const e = normalizeDesk({ house: { xiang: '酉' } });
		expect(deskIsBlank(e, null)).toBe(false);
		expect(houseSignature(d, null)).not.toBe(houseSignature(e, null));
		expect(planOf({ imgLoaded: false })).toBe(null);
		expect(houseCaseTitle(normalizeDesk({ house: { xiang: '酉', yun: 8 } }), 'bazhai')).toBe(`坐卯向酉 · 八运 · ${SCHOOL_CN.bazhai}`);
	});
});

describe('九宫的摆法', ()=>{
	test('上南下北、上北下南、向首在上', ()=>{
		const top = (o, g)=>cellsOf(o, g).slice(0, 3).map((c)=>c.gong);
		expect(top('south', 9)).toEqual([4, 9, 2]);
		expect(top('north', 9)).toEqual([6, 1, 8]);
		expect(top('xiang', 7)).toEqual([2, 7, 6]);
		expect(new Set(ringOf('xiang', 3)).size).toBe(8);
	});
	test('二十四山各在自己那一宫的一边,一座不少', ()=>{
		['south', 'north', 'xiang'].forEach((o)=>{
			const s = shanSpots(o, 7, 8);
			expect(new Set(s.map((x)=>x.shan)).size).toBe(24);
			s.forEach((x)=>expect(shansOfGong(x.gong)).toContain(x.shan));
		});
	});
	test('叠到户型图:向午而向首朝图的下边,上边就是北', ()=>{
		expect(northOf('bottom', 180)).toBe(0);
		const byPlace = planGrid({ x: 0, y: 0, w: 900, h: 300 }, 0).reduce((o, c)=>{ o[c.gong] = c.center; return o; }, {});
		expect(byPlace[1][1]).toBeLessThan(100);
		expect(byPlace[9][1]).toBeGreaterThan(200);
		expect(byPlace[3][0]).toBeGreaterThan(600);
		expect(planGrid({ x: 0, y: 0, w: 300, h: 300, rotation: 30 }, 0).map((c)=>c.gong).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
	});
	test('八方扇形正好铺满房屋框,不重不漏', ()=>{
		const area = (poly)=>Math.abs(poly.reduce((s, p, i)=>{ const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
		[[0, 0], [17, 0], [200, 33]].forEach(([north, rotation])=>{
			const sum = planFan({ x: 10, y: 20, w: 640, h: 400, rotation }, north).reduce((a, p)=>a + area(p.poly), 0);
			expect(sum).toBeCloseTo(640 * 400, 3);
		});
	});
});

describe('盘上与顶上的话都由算出的结果拼成', ()=>{
	const view = houseView({ xiang: '午', yun: 9, zhuYear: 1990 }, AT);
	const P = houseInto(liqiDefaultState(), view);
	test('每一种看法都有一句说明;能算的都有一个结论', ()=>{
		expect(METHOD_KEYS.length).toBe(20);
		expect(new Set(METHOD_KEYS).size).toBe(20);
		METHOD_GROUPS.forEach((g)=>g.items.forEach((x)=>{ expect(SCHOOL_CN[x.key]).toBeTruthy(); expect(methodDesc(x.key).length).toBeGreaterThan(6); }));
		METHOD_KEYS.filter((k)=>k !== 'naqi' && k !== 'bagua').forEach((k)=>{
			const h = headlineOf(k, computeLiqi(k, P), P, view);
			expect([k, !!h.title && !/undefined|null|NaN/.test(`${h.title}${h.lead}${h.more ? h.more.t : ''}`)]).toEqual([k, true]);
		});
	});
	test('玄空盘上每格的山、向、运与算出来的一致', ()=>{
		const r = computeLiqi('xuankong', P), b = boardOf('xuankong', r, P);
		r.palaces.forEach((p)=>{
			const c = p.gong === 5 ? b.center : b.cells[p.gong];
			expect([c.mains[0].t, c.mains[1].t, c.sub]).toEqual([p.shan, p.xiang, `运 ${p.yun}`]);
		});
	});
	test('八宅没填命主:说缺什么,并给一个去处', ()=>{
		const v = houseView({ xiang: '午' }, AT), Q = houseInto(liqiDefaultState(), v);
		expect(headlineOf('bazhai', computeLiqi('bazhai', Q), Q, v).todo).toMatchObject({ focus: 'zhuYear' });
		expect(headlineOf('bazhai', computeLiqi('bazhai', P), P, view).todo).toBeFalsy();
	});
	test('三合:顶上说的黄泉照这座宅自己的向,不照宜立的那个向', ()=>{
		const say = (xiang)=>{ const v = houseView({ xiang, yun: 9 }, AT), Q = houseInto(liqiDefaultState(), v); return headlineOf('sanhe', computeLiqi('sanhe', Q), Q, v).tags.map((x)=>x.t); };
		expect(say('午')).toEqual(['坐坎，忌辰方来水']);
		expect(say('丁')).toEqual(['坐坎，忌辰方来水', '向丁，忌坤方去水']);
	});
	test('年份填到两头,各法照样算得出、说得出', ()=>{
		[1, 500, 1863, 1864, 1900, 2043, 2100, 9999].forEach((y)=>['午', '丑', '亥'].forEach((xiang)=>{
			const v = houseView({ xiang, flowYear: y, zhuYear: y, moveYear: y }, AT), Q = houseInto(liqiDefaultState(), v);
			METHOD_KEYS.filter((k)=>k !== 'naqi' && k !== 'bagua').forEach((k)=>{
				const r = computeLiqi(k, Q), h = r && r.available !== false ? headlineOf(k, r, Q, v) : null;
				const text = h ? `${h.title}${h.lead}${h.more ? h.more.t : ''}${(h.tags || []).map((x)=>x.t).join('')}` : 'x';
				expect([k, y, xiang, /undefined|null|NaN/.test(text) || !text]).toEqual([k, y, xiang, false]);
				if(h){ expect([k, y, /undefined|NaN/.test(buildSnapshot(k, r))]).toEqual([k, y, false]); }
			});
		}));
	});
	test('形势九纲:只作参考的四项选了就列出来,总分不动', ()=>{
		const base = xingshi({ scoreMode: 'nine' }), more = xingshi({ scoreMode: 'nine', zhijiao: '梧桐枝格', kaizhang: '穿心', bianXue: '贪狼', shui5ju: '朝水局' });
		expect(base.refs).toEqual([]);
		expect(more.refs.map((x)=>x.name)).toEqual(['梧桐枝格', '穿心', '贪狼', '朝水局']);
		expect([more.total, more.grade]).toEqual([base.total, base.grade]);
	});
	test('右栏:带「依据」的归依据,其余归全盘,次序不乱', ()=>{
		const { all, basis } = splitReading([card('甲', row('一', '二')), [note('说明', 'basis'), null], card('乙', '三')]);
		expect(all.map((x)=>x.props.title)).toEqual(['甲', '乙']);
		expect(basis.length).toBe(1);
	});
	test('给开发看的字眼不上屏', ()=>{
		expect(plainText('🔴 未登记元运(见上),先填')).toBe('还没填元运（见上），先填');
		expect(plainText('选宅五原则（3.10）')).toBe('选宅五原则');
	});
});

describe('算法改正', ()=>{
	test('玄空零正只随元运:正神在当运之宫,零神在合十的对宫,与坐向无关', ()=>{
		['午', '子', '酉', '乾'].forEach((x)=>{
			const r = xuankong(9, x);
			expect([r.zhengShen.gong, r.lingShen.gong]).toEqual([9, 1]);
		});
		expect([1, 2, 3, 4, 6, 7, 8, 9].map((y)=>{ const r = xuankong(y, '午'); return r.zhengShen.gong + r.lingShen.gong; })).toEqual([10, 10, 10, 10, 10, 10, 10, 10]);
	});
	test('阳宅判断:内外六事一项没填,不说「内外皆吉」', ()=>{
		expect(zhaiduan({ xiangShan: '午', yun: 9 }).verdict).toMatchObject({ jx: 'neutral' });
	});
	test('磁偏角:内蒙古、广西、宁夏、新疆、西藏与港澳的城市报自己的省名,数值不动', ()=>{
		expect(['呼和浩特', '南宁市', '香港', '银川市', '乌鲁木齐', '拉萨市', '太原市'].map((c)=>declinationOf(c).prov)).toEqual(['内蒙古', '广西', '香港', '宁夏', '新疆', '西藏', '山西省']);
		expect(declinationOf('拉萨市').dec).toBe(-0.12);
		expect(DECLINATION_TABLE['青海省'].filter(([c])=>declinationProv('青海省', c) === '青海省').length).toBe(10);
	});
});
