// get_reference:辅助页三张参考表,与页面同一组接口;八卦类象的派生卦与页面 DoubleMeiyiGuaSym 同一组卦名。
jest.mock('../request', ()=>jest.fn());
import * as Constants from '../constants';
import getReference, { derivedGuaNames } from '../aiTools/tools/getReference';

const request = require('../request');
const ok = (result)=>Promise.resolve({ [Constants.ResultKey]: result });

describe('get_reference', ()=>{
	beforeEach(()=>request.mockReset());
	test('派生卦:泰(初爻在前 111000)', ()=>{
		const n = derivedGuaNames([1, 1, 1, 0, 0, 0]);
		expect(n.本卦).toBe('111000');
		expect(n.错卦).toBe('000111');
		expect(n.综卦).toBe('000111');
		expect(n.互卦).toBe('110100');   // 归妹:二三四爻为下、三四五爻为上
	});
	test('guasym 缺 yao → 参数错;给了按派生卦名取', async ()=>{
		expect((await getReference.run({ table: 'guasym' })).code).toBe('E_ARGS_INVALID');
		request.mockImplementation((url, init)=>{ const names = JSON.parse(init.body).name; const res = {}; names.forEach((k)=>{ res[k] = { name: k }; }); return ok(res); });
		const r = await getReference.run({ table: 'guasym', yao: '111000' });
		expect(r.ok).toBe(true);
		expect(request.mock.calls[0][0]).toMatch(/\/gua\/desc$/);
		expect(JSON.parse(r.data.content).本卦).toEqual({ name: '111000' });
	});
	test('cuangong12 带 char 加查该字;pithy 出口诀', async ()=>{
		request.mockImplementation((url)=>(/gong12gods$/.test(url) ? ok({ stars: [{ name: '太岁' }], starSu: {}, starTypeSu: {} }) : (/gong12$/.test(url) ? ok({ gong12: { 干: ['x'] } }) : ok({ pithy: { 三字诀: {} } }))));
		const c = await getReference.run({ table: 'cuangong12', char: '甲' });
		expect(JSON.parse(c.data.content)['查「甲」']).toEqual({ 干: ['x'] });
		const p = await getReference.run({ table: 'pithy' });
		expect(JSON.parse(p.data.content)).toEqual({ 口诀: { 三字诀: {} } });
	});
	test('后端没回 → 可重试失败', async ()=>{
		request.mockResolvedValue(undefined);
		const r = await getReference.run({ table: 'pithy' });
		expect(r.ok).toBe(false);
		expect(r.retryable).toBe(true);
	});
	test('梅花易数类象:本地原文表,不问后端;给卦查一卦,再给项名只查一项;没有的项说明有哪些', async ()=>{
		const all = JSON.parse((await getReference.run({ table: 'meihua_leixiang', maxChars: 60000 })).data.content);
		expect(Object.keys(all)).toEqual(['出处', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤']);
		expect(all.出处).toBe('梅花易数·卷一·八卦万物属类');
		const one = JSON.parse((await getReference.run({ table: 'meihua_leixiang', trigram: '离', name: '疾病' })).data.content);
		expect(Object.keys(one)).toEqual(['出处', '离']);
		expect(one.离).toBe(all.离.疾病);
		const bad = await getReference.run({ table: 'meihua_leixiang', name: '没有这项' });
		expect(bad.code).toBe('E_ARGS_INVALID');
		expect(bad.message).toContain('方道');
		expect(request).not.toHaveBeenCalled();
	});
	test('别的书所载的类象:必须说哪一卦;每条带书名,给门类只留有这一门的书', async ()=>{
		expect((await getReference.run({ table: 'meihua_leixiang_bu' })).code).toBe('E_ARGS_INVALID');
		const li = JSON.parse((await getReference.run({ table: 'meihua_leixiang_bu', trigram: '乾', maxChars: 60000 })).data.content);
		expect(li.卦).toBe('乾');
		expect(li.各书[0].书).toBe('《周易·说卦》');
		expect(li.各书[0].类象.天时).toBe('天、寒、冰');
		const one = JSON.parse((await getReference.run({ table: 'meihua_leixiang_bu', trigram: '乾', name: '天时', maxChars: 60000 })).data.content);
		expect(one.各书[0]).toEqual({ 书: '《周易·说卦》', 类象: { 天时: '天、寒、冰' } });
		expect(one.各书.every((x)=>Object.keys(x.类象).join() === '天时')).toBe(true);
		expect((await getReference.run({ table: 'meihua_leixiang_bu', trigram: '乾', name: '没有这门' })).code).toBe('E_ARGS_INVALID');
	});
	test('体用各诀:不给名字是十四类全部 119 条;给类名只查一类;给占名查这一占', async ()=>{
		const all = JSON.parse((await getReference.run({ table: 'meihua_tiyong', maxChars: 60000 })).data.content);
		expect(Object.keys(all)).toHaveLength(14);
		expect(Object.keys(all).reduce((n, k)=>n + all[k].length, 0)).toBe(119);
		const zong = JSON.parse((await getReference.run({ table: 'meihua_tiyong', name: '体用总诀' })).data.content);
		expect(Object.keys(zong)).toEqual(['体用总诀']);
		expect(zong.体用总诀[2]).toEqual({ 名: '用生体', 篇: '卷二·体用总诀', 原文: '用生体，有进益之喜。', 白话: '事情来帮人，有进账、有好处。' });
		const tian = JSON.parse((await getReference.run({ table: 'meihua_tiyong', name: '天时' })).data.content);
		expect(tian).toMatchObject({ 占: '天时', 篇: '卷二·天时占第一', 五种关系: null });
		expect(tian.别书.书).toBe('《皇极经世心易发微》');
		const bad = await getReference.run({ table: 'meihua_tiyong', name: '没有' });
		expect(bad.message).toContain('克应之期');
		expect(bad.message).toContain('婚姻');
	});
});
