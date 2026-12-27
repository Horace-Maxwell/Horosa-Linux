// 找天体与资料卡:星名、编号、四种语言都认;卡片里不出现空值。
import fs from 'fs';
import path from 'path';
import golden from './fixtures/skyGolden.json';
import { ensureScriptConverter } from '../../../../utils/scriptMode';
import { SkyCatalog } from '../catalog';
import { SkySearch, describeEntry, resolveTarget } from '../search';
import { objectInfo, distanceText, bearing } from '../info';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { computeScene } from '../scene';
import { DEFAULT_LAYERS, LAYER_GROUPS, PRESETS, presetOf, speedAt, speedText, SPEEDS } from '../settings';
import { parseGeoDegree, placeFromFields } from '../observer';
import { dms, hms, smallAngle, fovText } from '../text';

const root = path.resolve(__dirname, '../../../../../public/planetarium/sky');
let catalog = null, search = null;
beforeAll(async ()=>{
	global.fetch = (url)=>{
		const f = path.join(root, `${url}`.split('/planetarium/sky/')[1]), buf = fs.readFileSync(f);
		return Promise.resolve({ ok: true, json: ()=>Promise.resolve(JSON.parse(buf.toString('utf8'))), arrayBuffer: ()=>Promise.resolve(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)) });
	};
	catalog = new SkyCatalog();
	await catalog.loadCore();
	await Promise.all([catalog.loadDeep(), catalog.loadFeatures()]);
	await ensureScriptConverter();                                      // 折字表:简体界面里打繁体星名也认
	search = new SkySearch(catalog);
});
const nameOf = (e)=>`${e.kind}:${e.id}`;
const top = (q)=>search.find(q)[0];

test.each([
	['火星', 'body', 'Mars'], ['mars', 'body', 'Mars'], ['荧惑', 'body', 'Mars'], ['天狼', 'star', 32349], ['Sirius', 'star', 32349], ['HIP 32349', 'star', 32349], ['参宿四', 'star', 27989], ['參宿四', 'star', 27989],
	['Betelgeuse', 'star', 27989], ['alpha ori', 'star', 27989], ['α Ori', 'star', 27989], ['ベテルギウス', 'star', 27989], ['北极星', 'star', 11767], ['Polaris', 'star', 11767], ['ori', 'constellation', 'Ori'], ['猎户座', 'constellation', 'Ori'],
	['土卫六', 'body', 'Titan'], ['Titan', 'body', 'Titan'], ['泰坦', 'body', 'Titan'], ['タイタン', 'body', 'Titan'], ['Iapetus', 'body', 'Iapetus'], ['哈雷', 'body', '1P'], ['Halley', 'body', '1P'], ['ハレー彗星', 'body', '1P'], ['10P', 'body', '10P'], ['斯威夫特塔特尔彗星', 'body', '109P'],
])('「%s」找到 %s %s', (q, kind, id)=>{ const e = top(q); expect([e.kind, e.id]).toEqual([kind, id]); });

test('梅西耶、NGC 与俗名都找得到同一个星云', ()=>{
	const o = catalog.dso.find((x)=>x.ids[0] === 'M 42');
	['M42', 'm 42', 'NGC 1976', '猎户座大星云', 'Orion Nebula'].forEach((q)=>expect(search.find(q).map((e)=>`${e.kind}:${e.id}`)).toContain(`dso:${o.i}`));
	expect(top('M42').id).toBe(o.i);
	expect(top('M31').kind).toBe('dso');
});
test('轨道数据够不着的年代里,彗星不出现在结果里', ()=>{
	const gone = new SkySearch(catalog, (id)=>id !== '1P');
	expect(gone.find('哈雷').some((e)=>e.kind === 'body')).toBe(false);
	expect(gone.find('土卫六')[0].id).toBe('Titan');
});
test('星官与月面地名', ()=>{
	expect(top('轩辕').kind).toBe('asterism');
	expect(search.find('第谷').some((e)=>e.kind === 'feature' && e.id.indexOf('moon.') === 0)).toBe(true);
	expect(search.find('   ')).toEqual([]);
	expect(search.find('查无此星')).toEqual([]);
});
test('四种语言下每条结果都有名字与类别', ()=>{
	['火', '参', 'M4', 'a', '海', 'ori'].forEach((q)=>search.find(q, 30).forEach((e)=>['hans', 'hant', 'en', 'ja'].forEach((m)=>{ const d = describeEntry(e, catalog, m, nameOf); expect(`${q} ${JSON.stringify(e)} ${d.name}`).not.toMatch(/undefined|null$/); expect(d.note).toBeTruthy(); })));
});

test('资料卡:行星、恒星、深空天体、指定方向,四种语言都没有空值', ()=>{
	const c = golden.cases[0], scene = computeScene(sampleBlock(decodeBlock(c.block), c.jd), { lat: c.lat, lon: c.lon, height: c.h });
	const engine = { catalog, bodyTarget: (id)=>({ kind: 'body', id, key: `body:${id}` }), starTarget: (star)=>({ kind: 'star', star, key: `star:${star.hip}` }), dsoTarget: (o)=>({ kind: 'dso', o, id: o.i, dir: o.dir, size: 0.01, key: `dso:${o.i}` }) };
	const list = Object.keys(scene.bodies).map(engine.bodyTarget)
		.concat([32349, 27989, 11767, 87937, 14576].map((h)=>catalog.starByHip(h)).filter(Boolean).map(engine.starTarget), catalog.dso.slice(0, 40).map(engine.dsoTarget), [{ kind: 'point', dir: [1, 0, 0], key: 'p' }], ['Ori', 'Leo'].map((k)=>resolveTarget({ kind: 'constellation', id: k }, engine)), [resolveTarget({ kind: 'asterism', id: 3 }, engine)]);
	['hans', 'hant', 'en', 'ja'].forEach((m)=>list.forEach((sel)=>{
		const i = objectInfo(sel, scene, catalog, m);
		expect(i.title).toBeTruthy();
		expect(`${sel.key} ${JSON.stringify(i)}`).not.toMatch(/undefined|NaN|Infinity/);
	}));
	const moon = objectInfo(engine.bodyTarget('Moon'), scene, catalog, 'hans');
	expect(JSON.stringify(moon)).toMatch(/月龄/);
});

test('数字写法', ()=>{
	expect(dms(-0.5)).toBe('−0°30′00″'); expect(dms(59.99999)).toBe('60°00′00″'); expect(dms(359.99999, { wrap: true })).toBe('0°00′00″'); expect(dms(12.345, { seconds: false, sign: true })).toBe('+12°21′');
	expect(hms(180)).toBe('12h 00m 00s'); expect(hms(359.99999)).toBe('0h 00m 00s'.replace('0h', '00h'));
	expect(smallAngle(Math.PI / 180 / 3600)).toBe('1.0″'); expect(fovText(70)).toBe('70°'); expect(fovText(0.02)).toBe('1.2′');
	expect(bearing(0)).toBe('北'); expect(bearing(359)).toBe('北'); expect(bearing(224)).toBe('西南'); expect(bearing(93)).toBe('东');
	expect(distanceText(1)).toBeTruthy();
});
test('经纬度:三种写法与南纬西经', ()=>{
	expect(parseGeoDegree('26n04')).toBeCloseTo(26.0667, 3); expect(parseGeoDegree('119e19')).toBeCloseTo(119.3167, 3); expect(parseGeoDegree('33s52')).toBeCloseTo(-33.8667, 3); expect(parseGeoDegree('70w40')).toBeCloseTo(-70.6667, 3); expect(parseGeoDegree(-12.5)).toBe(-12.5);
	const p = placeFromFields({ lat: { value: '33s52' }, lon: { value: '151e12' }, gpsLat: { value: -33.8688 }, gpsLon: { value: 151.2093 }, pos: { value: '悉尼' } });
	expect(p.lat).toBeCloseTo(-33.8688, 4); expect(p.lon).toBeCloseTo(151.2093, 4); expect(p.name).toBe('悉尼');
});
test('图层:每一项都有名字,搭配认得回来,流速正负对称', ()=>{
	const keys = LAYER_GROUPS.reduce((a, g)=>a.concat(g.layers.map((l)=>l[0])), []);
	expect(new Set(keys).size).toBe(keys.length); expect(Object.keys(DEFAULT_LAYERS).sort()).toEqual(keys.slice().sort());
	PRESETS.forEach((p)=>{ expect(Object.keys(p.layers).sort()).toEqual(keys.slice().sort()); expect(presetOf(p.layers)).toBe(p.id); });
	expect(presetOf({ ...PRESETS[0].layers, analemma: true, figures: true, eclipticGrid: true })).toBeFalsy();
	expect(speedAt(0)).toBe(0); for(let i = 1; i <= SPEEDS.length; i += 1){ expect(speedAt(-i)).toBe(-speedAt(i)); expect(speedText(i)).toBeTruthy(); }
});
