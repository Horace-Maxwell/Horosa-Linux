// 择日的条件与方案数据管理(十家同一套壳):
//   替换条件留住连接门;分组加得进、删得掉;每一步都能撤销、清空先确认;
//   方案:同名覆盖 / 满额挤掉先确认、做完回一句做了什么;导入撞 id 换新 id(删一条不再两条一起没);
//   删除方案与清空最近记录先确认;方案与记录的时刻按本机时区显示;条件数数全部叶;记录写条件摘要。
import { makeSchemeStore } from '../../../divination/zeri/schemeStore';
import { SCHEME_MAX } from '../../../divination/zeri/schemeIdentity';
import { localStampText, countLeaves, dateStrOf, pad2 } from '../zeriTreeOps';
import { saveResultText, importResultText, savePlanText, treeSummary } from '../ZeriSchemeKit';
import * as stores from '../../../divination/zeri/schemeStore';
import { newBaziLeaf } from '../../../divination/zeri/baziZeriConditionTypes';
import { act } from 'react-dom/test-utils';
import { mountPage, pageProps } from './helpers/findPage';

// 用已登记的存储键(本机存储只收登记过的键)
const FMT = 'horosa-bazi-zeri-schemes';
const mk = ()=>makeSchemeStore({ storageKey: 'horosa.zeri.bazi.schemes.v1', exportFormat: FMT, mismatchMsg: '不是八字择日方案文件' });
const T = (v)=>({ kind: 'group', children: [{ kind: 'leaf', type: 'x', params: { v } }] });

beforeEach(()=>{ window.localStorage.clear(); });

describe('方案库', ()=>{
	test('🔴 导入的方案 id 已被本机另一条(不同名)占用 → 换新 id;删其中一条不再两条一起没', ()=>{
		const st = mk();
		st.saveScheme('婚期', {}, T(1));
		const exported = JSON.parse(st.exportSchemes());
		exported.schemes[0].name = '婚期-改';
		const r = st.importSchemes(JSON.stringify(exported));
		expect(r).toMatchObject({ ok: true, added: 1, replaced: [], evicted: [] });
		const list = st.listSchemes();
		expect(list.map((s)=>s.name).sort()).toEqual(['婚期', '婚期-改']);
		expect(new Set(list.map((s)=>s.id)).size).toBe(2);
		st.deleteScheme(list.find((s)=>s.name === '婚期-改').id);
		expect(st.listSchemes().map((s)=>s.name)).toEqual(['婚期']);
	});
	test('同名再导入同一条:id 不变、算覆盖;回执分开写新增 / 覆盖 / 因满额移除', ()=>{
		const st = mk();
		st.saveScheme('甲', {}, T(1));
		const file = st.exportSchemes();
		const id0 = st.listSchemes()[0].id;
		const r = st.importSchemes(file);
		expect(r).toMatchObject({ ok: true, added: 0, replaced: ['甲'], evicted: [] });
		expect(st.listSchemes()[0].id).toBe(id0);
		expect(importResultText(r)).toBe('已导入：新增 0 个；覆盖 1 个(「甲」)');
	});
	test('🔴 保存前能预知:同名覆盖哪条、满额挤掉哪几条;保存回执写明', ()=>{
		const st = mk();
		for(let i = 0; i < SCHEME_MAX; i++){ st.saveScheme(`方案${i}`, {}, T(i)); }
		expect(st.planSave('方案5')).toEqual({ replaced: '方案5', evicted: [] });
		const plan = st.planSave('新的');
		expect(plan.replaced).toBe(null);
		expect(plan.evicted).toEqual(['方案0']);   // 最旧的
		expect(savePlanText(plan)).toContain('移除最旧的「方案0」');
		const r = st.saveScheme('新的', {}, T('n'));
		expect(r).toMatchObject({ ok: true, replaced: null, evicted: ['方案0'] });
		expect(saveResultText('新的', r)).toContain('移除了最旧的「方案0」');
		expect(st.planImport(JSON.stringify({ format: FMT, schemes: [{ name: '再来', tree: T(9) }] })).evicted).toEqual(['方案1']);
	});
	test('改名撞名先能预知顶掉哪条;写不进本机存储明说没存成', ()=>{
		const st = mk();
		st.saveScheme('甲', {}, T(1));
		st.saveScheme('乙', {}, T(2));
		const idA = st.listSchemes().find((s)=>s.name === '甲').id;
		expect(st.planRename(idA, '乙')).toEqual({ replaced: '乙' });
		expect(st.planRename(idA, '丙')).toEqual({ replaced: null });
		expect(st.renameScheme(idA, '乙')).toEqual({ ok: true, replaced: '乙' });
		const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(()=>{ throw new Error('QuotaExceededError'); });
		const r = st.saveScheme('丁', {}, T(4));
		spy.mockRestore();
		expect(r.ok).toBe(false);
		expect(r.msg).toContain('没能写进本机存储');
	});
	test('清空最近记录', ()=>{
		const st = mk();
		st.pushHistory({}, T(1));
		expect(st.listHistory().length).toBe(1);
		st.clearHistory();
		expect(st.listHistory()).toEqual([]);
	});
});

describe('显示', ()=>{
	test('🔴 存下的 UTC 时刻按本机时区显示(此前直接截 ISO 串,显示的是 UTC)', ()=>{
		const iso = '2026-03-04T22:12:00.000Z';
		const d = new Date(iso);
		expect(localStampText(iso)).toBe(`${dateStrOf(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
		expect(localStampText('')).toBe('');
		expect(localStampText('坏')).toBe('');
	});
	test('条件数数全部叶(含分组里的);记录摘要 = 前两条 + 共几条', ()=>{
		const tree = { kind: 'group', children: [{ kind: 'leaf', type: 'a' }, { kind: 'group', children: [{ kind: 'leaf', type: 'b' }, { kind: 'leaf', type: 'c' }] }] };
		expect(countLeaves(tree)).toBe(3);
		expect(treeSummary(tree, (l)=>l.type)).toBe('a；b 等 3 条');
		expect(treeSummary({ kind: 'group', children: [] }, (l)=>l.type)).toBe('');
	});
});

describe('择日页(八字为例，十家同一套壳)', ()=>{
	let pg = null;
	afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } jest.restoreAllMocks(); });
	const leafA = { ...newBaziLeaf('shensha_has') };
	const leafB = { ...newBaziLeaf('shensha_has'), joiner: 'any' };
	const tree2 = { kind: 'group', negate: false, joiner: 'all', children: [leafA, leafB] };
	const props = (over)=>pageProps({ tree: tree2, ...over });
	const open = (p)=>{ pg = mountPage('BaziZeriWorkbench'); pg.render(p); return pg; };
	const store = stores.baziZeriSchemeStore;

	test('🔴 替换选中:换条件本身，与上文的「或」留着(此前悄悄变回「且」);没点选时按不下去', ()=>{
		const p = props();
		open(p);
		expect(pg.btn('替换选中').disabled).toBe(true);
		pg.pick(1);
		pg.click(pg.all('.zr-types-scroll button[aria-pressed="false"]')[0]);
		pg.click('替换选中');
		const next = p.onTreeChange.mock.calls[0][0];
		expect(next.children.length).toBe(2);
		expect(next.children[0]).toBe(leafA);
		expect(next.children[1].type).not.toBe('shensha_has');
		expect(next.children[1].joiner).toBe('any');
	});
	test('🔴 点选一行:设定载回左边,改完替换,只动这一行', ()=>{
		const p = props({ tree: { ...tree2, children: [leafA, { ...leafB, params: { ...leafB.params, values: ['驿马'] } }] } });
		open(p);
		pg.pick(1);
		expect(pg.host.querySelector('.zr-preview').textContent).toContain('驿马');
		pg.click(pg.all('.zr-build .xq-check-item').find((x)=>x.textContent.includes('取反(NOT)')));
		pg.click('替换选中');
		const next = p.onTreeChange.mock.calls[0][0];
		expect(next.children[1]).toMatchObject({ negate: true, joiner: 'any', type: 'shensha_has', params: { values: ['驿马'] } });
		expect(next.children[0]).toBe(leafA);
		pg.render({ ...p, tree: next });
		expect(pg.cards()[1].textContent).toMatch(/^或非/);
		expect(pg.host.querySelector('.zr-card.is-not')).toBeTruthy();
	});
	test('🔴 连接门 / 取反点了马上算数,别的行不动;连着改同一条并成一步撤销', ()=>{
		const seen = [];
		const p = props({ onTreeChange: (t)=>{ seen.push(t); } });
		open(p);
		const step = (t)=>{ pg.click(t); pg.render({ ...p, tree: seen[seen.length - 1] }); };
		pg.pick(1);
		step('取反 NOT');
		expect(seen[0].children[1]).toMatchObject({ negate: true, joiner: 'any', type: 'shensha_has' });
		expect(seen[0].children[0]).toBe(leafA);
		step('异或 XOR');
		expect(seen[1].children[1]).toMatchObject({ negate: true, joiner: 'xor' });
		step('撤销修改');
		expect(seen[2]).toBe(tree2);
		expect(pg.btn('撤销修改')).toBeFalsy();
	});
	test('🔴 分组:点选一组后添加就进那一组;空分组写明怎么办;整组可取反、可删，删了能撤销', ()=>{
		const seen = [];
		const p = props({ onTreeChange: (t)=>{ seen.push(t); } });
		open(p);
		const step = (f)=>{ f(); pg.render({ ...p, tree: seen[seen.length - 1] }); };
		step(()=>pg.click('添加子分组'));
		expect(seen[0].children.length).toBe(3);
		expect(seen[0].children[2].children).toEqual([]);
		expect(pg.host.querySelector('.zr-chosen').textContent).toContain('空分组');
		expect(pg.btn('择时').disabled).toBe(true);
		pg.pick(2);
		step(()=>pg.click('添加到列表(选中组)'));
		expect(seen[1].children.length).toBe(3);
		expect(seen[1].children[2].children.map((n)=>n.type)).toEqual(['shensha_has']);
		expect(pg.btn('择时').disabled).toBe(false);
		expect(pg.btn('替换选中').disabled).toBe(true);   // 点选的是一组:没有「换掉这一条」
		step(()=>pg.click('取反 NOT'));
		expect(seen[2].children[2].negate).toBe(true);
		step(()=>pg.remove(2));
		expect(seen[3].children).toEqual([leafA, leafB]);
		step(()=>pg.click('撤销删除'));
		expect(seen[4]).toBe(seen[2]);
	});
	test('🔴 删除一行后可「撤销删除」一步回去;外面换了树撤销自动失效', ()=>{
		const p = props();
		open(p);
		pg.remove(0);
		const after = p.onTreeChange.mock.calls[0][0];
		expect(after.children).toEqual([leafB]);
		pg.render({ ...p, tree: after });
		pg.click('撤销删除');
		expect(p.onTreeChange).toHaveBeenLastCalledWith(tree2);
		pg.render({ ...p, tree: { ...after } });   // 外面换了一棵(不是这一步改出来的那棵)
		expect(pg.btn('撤销删除')).toBeFalsy();
	});
	test('🔴 撤销能连着退好几步', ()=>{
		const seen = [];
		const p = props({ onTreeChange: (t)=>{ seen.push(t); } });
		open(p);
		const step = (f)=>{ f(); pg.render({ ...p, tree: seen[seen.length - 1] }); };
		pg.pick(0);
		step(()=>pg.click('下移'));
		expect(pg.cards()[1].getAttribute('aria-pressed')).toBe('true');   // 选中的跟着那一条走
		expect(pg.btn('下移').disabled).toBe(true);
		step(()=>pg.remove(0));
		expect(seen[1].children.length).toBe(1);
		step(()=>pg.click('撤销删除'));
		expect(seen[2]).toBe(seen[0]);
		step(()=>pg.click('撤销移动'));
		expect(seen[3]).toBe(tree2);
	});
	test('🔴 清空先确认(确认后才清;清空后可撤销)', ()=>{
		const p = props();
		open(p);
		pg.click('清空全部');
		expect(p.onTreeChange).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain('清空全部 2 条条件？');
		pg.confirm('清空');
		const cleared = p.onTreeChange.mock.calls[0][0];
		expect(cleared).toEqual({ ...tree2, children: [] });
		pg.render({ ...p, tree: cleared });
		pg.click('撤销清空');
		expect(p.onTreeChange).toHaveBeenLastCalledWith(tree2);
	});
	test('🔴 保存撞同名:先确认再覆盖(点「保存方案」与回车都一样);不撞名直接存并回一句', ()=>{
		store.saveScheme('婚期', {}, tree2);
		const spy = jest.spyOn(store, 'saveScheme');
		open(props());
		pg.saveAs('婚期');
		expect(spy).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain('已有同名方案「婚期」，保存会覆盖它。');
		pg.confirm('仍然保存');
		expect(spy).toHaveBeenCalledTimes(1);
		pg.saveAs('新方案');
		expect(spy).toHaveBeenCalledTimes(2);
		expect(document.body.textContent).toContain('已保存方案「新方案」');
	});
	test('🔴 方案名回车遇撞名:打开同一个确认气泡,不直接存;输入法组字中的回车不算', ()=>{
		store.saveScheme('婚期', {}, { kind: 'group', children: [] });
		const spy = jest.spyOn(store, 'saveScheme');
		open(props());
		pg.type(pg.nameInput(), '婚期');
		pg.key(pg.nameInput(), 'Enter', { keyCode: 229, which: 229 });
		expect(document.body.textContent).not.toContain('保存会覆盖它');
		pg.key(pg.nameInput(), 'Enter', { keyCode: 13, which: 13 });
		expect(spy).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain('已有同名方案「婚期」，保存会覆盖它。');
	});
	test('没取名不给存', ()=>{
		open(props());
		expect(pg.btn('保存方案').disabled).toBe(true);
		pg.type(pg.nameInput(), '   ');
		expect(pg.btn('保存方案').disabled).toBe(true);
	});
	test('🔴 一条条件都没有时不给存空方案', ()=>{
		open(props({ tree: { kind: 'group', children: [] } }));
		pg.type(pg.nameInput(), '空的');
		expect(pg.btn('保存方案').disabled).toBe(true);
	});
	test('🔴 方案管理:删除先确认;列出存下的时间范围与地点、全部条件数；最近记录写条件摘要、可清空(先确认)', ()=>{
		store.saveScheme('甲', { cfg: { startDate: '2025-05-01', endDate: '2025-05-31' }, geo: { pos: '杭州' } }, { kind: 'group', children: [leafA, { kind: 'group', children: [leafB] }] });
		store.pushHistory({ cfg: { startDate: '2025-06-01', endDate: '2025-06-02' } }, tree2);
		open(props());
		pg.openManager();
		const rowWith = (action, text)=>pg.all('.zr-schemes button', pg.host).filter((b)=>b.textContent.replace(/\s/g, '') === action).map((b)=>b.closest('div')).find((x)=>x.textContent.includes(text));
		const row = rowWith('载入条件', '甲');
		expect(row.textContent).toContain('2025-05-01 ~ 2025-05-31');
		expect(row.textContent).toContain('杭州');
		expect([...row.children].map((x)=>x.textContent)).toContain('2');   // 条件数含分组里那条
		expect(rowWith('载入', '2025-06-01').textContent).toMatch(/· .+；.+/);     // 记录摘要写出条件
		pg.click(pg.btn('删除', row));
		expect(store.listSchemes().length).toBe(1);
		expect(document.body.textContent).toContain('删除方案「甲」？删除后无法恢复');
		pg.confirm('删除');
		expect(store.listSchemes().length).toBe(0);
		expect(pg.host.querySelector('.zr-schemes [role="status"]').textContent).toContain('已删除方案「甲」');
		pg.click('清空记录');
		expect(store.listHistory().length).toBe(1);
		pg.confirm('清空');
		expect(store.listHistory().length).toBe(0);
	});
	test('🔴 最近记录:连当时的时间地点整份载回', ()=>{
		store.pushHistory({ cfg: { startDate: '2025-06-01', endDate: '2025-06-02' }, geo: { pos: '北京', zone: '+08:00' } }, tree2);
		const p = props({ tree: { kind: 'group', children: [] } });
		open(p);
		pg.openManager();
		pg.click('载入');
		expect(p.onTreeChange.mock.calls[0][0]).toEqual(tree2);
		expect(p.onCfgChange).toHaveBeenCalledWith(expect.objectContaining({ startDate: '2025-06-01', endDate: '2025-06-02' }));
		expect(p.onGeoChange).toHaveBeenCalledWith(expect.objectContaining({ pos: '北京' }));
		expect(pg.host.querySelector('.zr-edit')).toBeTruthy();   // 载完回到条件那一块
	});
	test('底部「载入方案」点一下就载条件:时间范围与地点留当前的', ()=>{
		store.saveScheme('甲', { cfg: { startDate: '2025-05-01', endDate: '2025-05-31' }, geo: { pos: '北京' } }, tree2);
		const p = props({ tree: { kind: 'group', children: [] } });
		open(p);
		pg.menu('载入方案', '甲');
		expect(p.onTreeChange.mock.calls[0][0]).toEqual(tree2);
		expect(p.onCfgChange).not.toHaveBeenCalled();
		expect(p.onGeoChange).not.toHaveBeenCalled();
	});
	test('🔴 导入会覆盖同名的:先列出要覆盖哪些，确认后才导;取消就不动', async ()=>{
		store.saveScheme('甲', {}, tree2);
		const id = store.listSchemes()[0].id;
		const file = JSON.parse(store.exportSchemes());
		file.schemes[0].tree = { kind: 'group', children: [leafA] };
		open(props());
		pg.openManager();
		const input = pg.host.querySelector('.zr-schemes input[type="file"]');
		const choose = async ()=>{
			Object.defineProperty(input, 'files', { configurable: true, value: [new File([JSON.stringify(file)], 'a.json', { type: 'application/json' })] });
			await act(async ()=>{ input.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r)=>setTimeout(r, 50)); });
		};
		await choose();
		expect(pg.host.querySelector('.horosa-zeri-import-confirm[role="alert"]').textContent).toContain('覆盖本机同名的「甲」');
		pg.click('取消');
		expect(store.listSchemes()[0].tree.children.length).toBe(2);
		await choose();
		pg.click('确认导入');
		expect(store.listSchemes().map((x)=>[x.id, x.tree.children.length])).toEqual([[id, 1]]);
		expect(pg.host.querySelector('.zr-schemes [role="status"]').textContent).toContain('覆盖 1 个(「甲」)');
	});
	test('改名:回车存、Esc 只取消改名(不关掉方案管理);撞名先确认', ()=>{
		store.saveScheme('甲', {}, tree2);
		const p = props();
		open(p);
		pg.openManager();
		pg.click('改名');
		const find = ()=>document.querySelector('input[aria-label="方案的新名字"]');
		pg.type(find(), '甲改');
		pg.key(find(), 'Enter', { keyCode: 229, which: 229 });   // 输入法上屏的回车不算
		expect(store.listSchemes()[0].name).toBe('甲');
		pg.key(find(), 'Enter');
		expect(store.listSchemes()[0].name).toBe('甲改');
		pg.click('改名');
		pg.key(find(), 'Escape');
		expect(find()).toBe(null);
		expect(document.querySelector('.zr-schemes')).toBeTruthy();
		expect(p.onClose).not.toHaveBeenCalled();
		store.saveScheme('乙', {}, tree2);
		pg.click('← 返回条件');
		pg.openManager();
		pg.click(pg.btn('改名', pg.btn('改名').closest('.zr-schemes')));
		const other = store.listSchemes().map((x)=>x.name).find((n)=>n !== find().value);
		pg.type(find(), other);
		pg.key(find(), 'Enter');
		expect(store.listSchemes().length).toBe(2);
		expect(document.body.textContent).toContain(`已有同名方案「${other}」，改名会覆盖它。`);
	});
});
