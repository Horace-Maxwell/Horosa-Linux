// 姓名页:两种来源的输入(整名一个框)、逐字选择随命盘记录存(自己填不写命盘)、比名候选、预览、AI 快照与四个页签都渲染得出。
var mockSnaps = [];
jest.mock('../../../utils/moduleAiSnapshot', () => {
	const actual = jest.requireActual('../../../utils/moduleAiSnapshot');
	return { __esModule: true, ...actual, saveModuleAISnapshot: (m, t) => { mockSnaps.push([m, t]); } };
});
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import XingMingMain, { resetXingmingSession } from '../XingMingMain';
import { upsertLocalChart, getLocalChart } from '../../../utils/localcharts';
import { XINGMING_TABS, XINGMING_SECTIONS, xingmingInputFromRecord, buildXingmingSnapshotText, buildXingmingSnapshotLines, compareCandidates, normalizeXingmingRecord } from '../xingmingSnapshot';
import { analyzeName, GE_KEYS } from '../core/xingmingEngine';

const chartFields = (cid, name, gender)=>({ cid: { value: cid }, name: { value: name }, gender: { value: gender } });
const mk = (props)=>{
	const i = new XingMingMain({ fields: null, ...props });
	i.setState = (st, cb)=>{ i.state = { ...i.state, ...(typeof st === 'function' ? st(i.state) : st) }; if(cb){ cb(); } };
	return i;
};

describe('姓名页', ()=>{
	beforeEach(()=>{ window.localStorage.clear(); mockSnaps = []; });

	test('当前命盘:读档案姓名与性别，复姓按《百家姓》自动拆', ()=>{
		const i = mk({ fields: chartFields('', '欧阳修', 1) });
		const inp = i.input();
		expect(inp).toMatchObject({ surname: '欧阳', given: '修', gender: 'male' });
	});

	test('🔴 当前命盘已存档:改繁体 / 手填笔画 / 比名候选写进该命盘记录;命盘名与性别不动', ()=>{
		upsertLocalChart({ cid: 'xm-1', name: '叶后', birth: '1990-01-01 12:00:00', gender: 0 });
		const i = mk({ fields: chartFields('xm-1', '叶后', 0) });
		i.loadChartX();
		i.setTrad('given', '后', '后');
		i.setOverride('surname', '叶', 13);
		i.addCandidate('薇');
		const rec = getLocalChart('xm-1');
		expect(rec.xingming).toEqual({ trad: { 'g:后': '后' }, overrides: { 's:叶': 13 }, candidates: ['薇'] });
		expect(rec.name).toBe('叶后');
		expect(rec.gender).toBe(0);
		// 换繁体时原先手填的笔画作废
		i.setTrad('surname', '叶', '叶');
		expect(getLocalChart('xm-1').xingming.overrides).toBeUndefined();
		i.removeCandidate('薇');
		expect(getLocalChart('xm-1').xingming.candidates).toBeUndefined();
	});

	test('自己填:在姓名框里一改就转成自己填；输入与逐字选择只在页面里,不写任何命盘记录', ()=>{
		upsertLocalChart({ cid: 'xm-2', name: '张伟', birth: '1990-01-01 12:00:00', gender: 1 });
		const i = mk({ fields: chartFields('xm-2', '张伟', 1) });
		i.loadChartX();
		i.typeName('荒木貞夫');
		expect(i.state.source).toBe('free');
		expect(i.input()).toMatchObject({ surname: '荒', given: '木貞夫', gender: 'male' });
		i.setSplit('2');
		i.setOverride('given', '夫', 5);
		i.addCandidate('正夫');
		expect(i.input()).toMatchObject({ surname: '荒木', given: '貞夫', overrides: { 'g:夫': 5 }, candidates: ['正夫'] });
		expect(getLocalChart('xm-2').xingming).toBeUndefined();
	});

	test('AI 快照:模块名 xingming,六段齐全(有候选时)', ()=>{
		const i = mk({ fields: null });
		i.typeName('荒木貞夫');
		i.setSplit('2');
		i.addCandidate('正夫');
		const [mod, text] = mockSnaps[mockSnaps.length - 1];
		expect(mod).toBe('xingming');
		XINGMING_SECTIONS.forEach((sec)=>expect(text).toContain(`[${sec}]`));
		expect(text).toMatch(/天格 16.*\n人格 13.*\n地格 13.*\n外格 16.*\n总格 29/);
	});

	test('四个页签与两种来源都渲染得出(含没有名、日文假名、预览中、连着事盘的情形)', ()=>{
		const cases = [
			{ source: 'free', free: { name: '荒木貞夫', split: 2, gender: 'male', trad: {}, overrides: {}, candidates: ['正夫'] } },
			{ source: 'free', free: { name: '荒木貞夫', split: 2, gender: 'male', trad: {}, overrides: {}, candidates: ['正夫'] }, preview: '正夫' },
			{ source: 'free', free: { name: '王', gender: '', trad: {}, overrides: {}, candidates: [] } },
			{ source: 'free', free: { name: '田中さくら', gender: 'female', trad: {}, overrides: {}, candidates: [] } },
			{ source: 'free', free: { name: '张伟', gender: '', trad: {}, overrides: {}, candidates: [] }, linkedCid: 'gone', caseMsg: 'write' },
			{ source: 'chart' },
		];
		XINGMING_TABS.forEach((t)=>{
			cases.forEach((c)=>{
				const i = mk({ fields: chartFields('', '原敬', 1) });
				i.state = { ...i.state, ...c, tab: t.key };
				const html = renderToStaticMarkup(i.render());
				expect(html).toContain('horosa-xingming-page');
				if(c.preview){ expect(html).toContain('horosa-xingming-preview-bar'); }
			});
		});
	});

	test('预览:比名表点列头 = 中栏换成那个名;点当前的名 / 与当前同名不算预览', ()=>{
		const i = mk({ fields: null });
		i.typeName('张伟');
		i.addCandidate('子轩');
		i.setPreview('子轩');
		expect(i.state.preview).toBe('子轩');
		const html = renderToStaticMarkup(i.renderCenter(i.input(), analyzeName(i.input())));
		expect(html).toContain('张子轩');
		expect(html).toContain('已在候选');
		i.setPreview('伟');
		expect(i.state.preview).toBe('');
		i.setPreview('明');
		i.removeCandidate('明');
		i.setPreview('子轩');
		i.removeCandidate('子轩');
		expect(i.state.preview).toBe('');
	});

	test('星号是开关:不在候选里点了加进去,已在候选里再点拿掉;预览一直开着;已在候选时按钮不禁用、标 aria-pressed', ()=>{
		const i = mk({ fields: null });
		i.typeName('张伟');
		i.setPreview('子轩');
		const center = ()=>renderToStaticMarkup(i.renderCenter(i.input(), analyzeName(i.input())));
		expect(center()).toContain('aria-pressed="false"');
		i.toggleCandidate('子轩');
		expect(i.input().candidates).toEqual(['子轩']);
		const on = center();
		expect(on).toContain('aria-pressed="true"');
		expect(on).toContain('已在候选');
		expect(on).not.toMatch(/<button[^>]*horosa-xingming-star[^>]*disabled/);
		i.toggleCandidate('子轩');
		expect(i.input().candidates).toEqual([]);
		expect(i.state.preview).toBe('子轩');
	});

	test('姓名框:清空 = 重新来(选择与候选清掉、性别留着);换了姓,手选的「复姓」不沿用', ()=>{
		const i = mk({ fields: null });
		i.typeName('荒木貞夫');
		i.setSplit('2');
		i.setGender('female');
		i.addCandidate('正夫');
		i.typeName('荒木貞');
		expect(i.input()).toMatchObject({ surname: '荒木', given: '貞', candidates: ['正夫'] });
		i.typeName('张小明');
		expect(i.input()).toMatchObject({ surname: '张', given: '小明', candidates: ['正夫'] });
		i.typeName('');
		expect(i.state.free).toMatchObject({ name: '', gender: 'female', candidates: [] });
		expect(i.state.free.split).toBeUndefined();
	});

	test('用当前命盘的姓名:回到命盘来源', ()=>{
		const i = mk({ fields: chartFields('', '欧阳修', 1) });
		i.typeName('张伟');
		expect(i.input().fullName).toBe('张伟');
		i.useChartName();
		expect(i.state.source).toBe('chart');
		expect(i.input()).toMatchObject({ surname: '欧阳', given: '修' });
	});

	test('起名:点一种笔画后按笔画列字,点字即预览,星号加进比名', ()=>{
		const i = mk({ fields: null });
		i.typeName('张伟');
		i.state.tab = 'qiming';
		// 照真点:工作台交出来的回调就是按钮的 onClick;字的次序从渲染出来的按钮里读
		const bench = ()=>i.renderQiming(i.input(), analyzeName(i.input())).props;
		const chips = ()=>{ const out = []; const html = renderToStaticMarkup(i.renderQiming(i.input(), analyzeName(i.input()))); const re = /class="horosa-xingming-chip[^"]*"[^>]*>([^<]+)</g; let m = re.exec(html); while(m){ out.push(m[1]); m = re.exec(html); } return out; };
		expect(chips()).toEqual([]);
		bench().onRow(0);
		const html = renderToStaticMarkup(i.render());
		expect(html).toContain('horosa-xingming-chip');
		// 双名:先列第一字、再列第二字 —— 点第一组的头一个、第二组的末一个
		const first = chips()[0];
		bench().onChar('a', first);
		expect(i.state.pickA).toBe(first);
		expect(i.state.preview).toBe('');   // 双名只点了一个字,还不预览
		const last = chips().pop();
		bench().onChar('b', last);
		expect(i.state.pickB).toBe(last);
		expect(i.state.preview).toBe(`${first}${last}`);
		expect(renderToStaticMarkup(i.render())).toContain('horosa-xingming-preview-bar');
		// 姓的笔画 / 性别 / 选项一变,表换了,旧的点选作废(不再列字)
		i.state.free = { ...i.state.free, gender: 'female' };
		expect(renderToStaticMarkup(i.render())).not.toContain('horosa-xingming-chip');
		i.addCandidate('子轩');
		expect(i.input().candidates).toEqual(['子轩']);
	});

	test('起名按五行筛:只留人格或地格带这个五行的组合；换了五行,旧的点选作废;筛空时说得出原因', ()=>{
		const i = mk({ fields: null });
		i.typeName('张伟');
		i.state.tab = 'qiming';
		const bench = ()=>i.renderQiming(i.input(), analyzeName(i.input())).props;
		const all = bench().total;
		bench().onRow(0);
		expect(bench().sel).not.toBeNull();
		let sum = 0;
		['木', '火', '土', '金', '水'].forEach((wx)=>{
			bench().onWx(wx);
			const p = bench();
			expect(p.sel).toBeNull();
			expect(p.total).toBeLessThan(all);
			p.list.forEach((c)=>expect([c.sancai.ren, c.sancai.di]).toContain(wx));
			if(!p.total){ expect(p.emptyText).toContain(wx); }
			sum += p.total;
		});
		expect(sum).toBeGreaterThanOrEqual(all);
		// 三才不落凶的排在前面
		bench().onWx('');
		const ok = bench().list.map((c)=>c.sancaiOk);
		expect(ok.lastIndexOf(true)).toBeLessThan(ok.indexOf(false) < 0 ? ok.length : ok.indexOf(false));
	});

	test('还没有名字时:写一个姓就能起名，两个字的复姓按复姓算', ()=>{
		const i = mk({ fields: null });
		i.startQiming('欧阳');
		expect(i.state.tab).toBe('qiming');
		expect(i.input()).toMatchObject({ surname: '欧阳', given: '' });
		expect(i.renderQiming(i.input(), analyzeName(i.input())).props.surnameStrokes).toHaveLength(2);
		i.startQiming('李');
		expect(i.input()).toMatchObject({ surname: '李', given: '' });
	});
	test('🔴 真浏览器里一次点击的几处 setState 攒到最后才写:复姓照样分得对,不动命盘、不丢刚写的姓', ()=>{
		// 与 React 事件里的批量更新一样:处理完才把每一笔并进去
		const click = (i, run)=>{
			const own = i.setState; const queue = [];
			i.setState = (patch, done)=>queue.push([patch, done]);
			run(); i.setState = own;
			queue.forEach(([patch])=>own.call(i, patch)); queue.forEach(([, done])=>{ if(done){ done(); } });
		};
		const a = mk({ fields: null }); a.persistChartX = jest.fn();
		click(a, ()=>a.startQiming('欧阳'));
		expect(a.input()).toMatchObject({ surname: '欧阳', given: '' });
		expect(a.state.tab).toBe('qiming');
		expect(a.persistChartX).not.toHaveBeenCalled();
		const b = mk({ fields: null }); b.typeName('张'); b.typeName('');
		click(b, ()=>b.startQiming('司马'));
		expect(b.input()).toMatchObject({ surname: '司马', given: '' });
	});
});

// 两个设置项各档的语义(选项语义合同的锚;五格按《最新姓名学》第 42–43 页:单姓 / 单名各补假数 1,外格 = 总格 − 人格 + 假数)
describe('姓名设置语义', ()=>{
	const grids = (inp)=>{ const r = analyzeName(inp); return GE_KEYS.map((k)=>r.ge[k].value); };
	test('复姓识别 auto:欧阳修按《百家姓》复姓拆成 欧阳 + 修,五格 天32 人27 地11 外16 总42', ()=>{
		const inp = xingmingInputFromRecord({ name: '欧阳修', gender: 1 }, { surnameMode: 'auto' });
		expect([inp.surname, inp.given]).toEqual(['欧阳', '修']);
		expect(grids(inp)).toEqual([32, 27, 11, 16, 42]);
	});
	test('复姓识别 single:欧阳修一律按单姓拆成 欧 + 阳修,五格 天16 人32 地27 外11 总42', ()=>{
		const inp = xingmingInputFromRecord({ name: '欧阳修', gender: 1 }, { surnameMode: 'single' });
		expect([inp.surname, inp.given]).toEqual(['欧', '阳修']);
		expect(grids(inp)).toEqual([16, 32, 27, 11, 42]);
	});
	test('释义 brief:只给四格断语，不附吉凶依据与特别数,天格不列释义', ()=>{
		const t = buildXingmingSnapshotText({ surname: '九条', given: '武子', gender: 'female' }, { detail: 'brief' });
		expect(t).toContain('人格 19:凶');
		expect(t).not.toContain('吉凶依据');
		expect(t).not.toContain('特别数');
		expect(t).not.toMatch(/天格 20:不论吉凶/);
	});
	test('释义 full:各格附吉凶依据与特别数(人格 19 为短命数),天格也列释义并注明不论吉凶', ()=>{
		const t = buildXingmingSnapshotText({ surname: '九条', given: '武子', gender: 'female' }, { detail: 'full' });
		expect(t).toMatch(/人格 19:凶 —— [^\n]*;吉凶依据：第 44 页吉凶数表明列;特别数：短命数\(第 44 页\)/);
		expect(t).toContain('天格 20:不论吉凶(第 43 页)');
	});
});

describe('审查回归(页面与记录)', ()=>{
	beforeEach(()=>{ window.localStorage.clear(); mockSnaps = []; });

	test('比名候选沿用当前姓的逐字选择:叶改选「叶」后,候选的天格与当前名一样,快照同口径', ()=>{
		const input = { surname: '叶', given: '伟', gender: 'male', trad: { 's:叶': '叶' }, overrides: {}, candidates: ['明'] };
		const cur = analyzeName(input);
		const [c] = compareCandidates(input, input.candidates);
		expect(cur.ge.tian.value).toBe(6);
		expect(c.result.ge.tian.value).toBe(cur.ge.tian.value);
		const t = buildXingmingSnapshotText(input, {});
		expect(t).toContain(`叶明:人 ${c.result.ge.ren.value} `);
		// 名里的选择不带进候选(候选名按缺省繁体,与选名列字同一口径)
		const [c2] = compareCandidates({ ...input, trad: { 'g:发': '髮' } }, ['发']);
		expect(c2.result.givenChars[0].trad).toBe('發');
	});

	test('姓里的字手填过,候选也能算', ()=>{
		const input = { surname: '𫖯', given: '明', gender: '', trad: {}, overrides: { 's:𫖯': 15 }, candidates: ['华'] };
		expect(analyzeName(input).ok).toBe(true);
		expect(compareCandidates(input, input.candidates)[0].result.ok).toBe(true);
	});

	test('扩展区的字:手填笔画存得进命盘记录', ()=>{
		expect(normalizeXingmingRecord({ overrides: { 'g:𫖯': 15 }, trad: { 'g:𫖯': '𫖯' } })).toEqual({ overrides: { 'g:𫖯': 15 }, trad: { 'g:𫖯': '𫖯' } });
		upsertLocalChart({ cid: 'xm-astral', name: '赵孟𫖯', birth: '1990-01-01 12:00:00', gender: 1 });
		const i = mk({ fields: chartFields('xm-astral', '赵孟𫖯', 1) });
		i.loadChartX();
		i.setOverride('given', '𫖯', 15);
		expect(getLocalChart('xm-astral').xingming.overrides).toEqual({ 'g:𫖯': 15 });
		expect(analyzeName(i.input()).ok).toBe(true);
	});

	test('叠字名:逐字行的 key 各不相同', ()=>{
		const i = mk({ fields: null });
		i.typeName('王丽丽');
		const r = analyzeName(i.input());
		const keys = [...r.surnameChars, ...r.givenChars].map((c, n)=>i.renderCharRow(c, n).key);
		expect(new Set(keys).size).toBe(3);
	});

	test('候选与当前的名相同:不加', ()=>{
		const i = mk({ fields: null });
		i.typeName('王丽');
		i.addCandidate('丽');
		expect(i.input().candidates || []).toEqual([]);
	});

	test('两张未存档的命盘之间切换:逐字选择不串过去', ()=>{
		const i = mk({ fields: chartFields('', '王小明', 1) });
		i.loadChartX();
		i.persistChartX({ ...i.state.chartX, split: 2 });
		expect(i.input().surname).toBe('王小');
		const prev = i.props;
		i.props = { ...prev, fields: chartFields('', '李小龙', 1) };
		i.componentDidUpdate(prev);
		expect(i.input()).toMatchObject({ surname: '李', given: '小龙' });
	});

	test('🔴 没存过的盘上做的选择:切走再回来还在;存成命盘就跟进新的那条,同名的旧命盘不受影响', ()=>{
		resetXingmingSession();
		upsertLocalChart({ cid: 'xm-old', name: '王小明', birth: '1970-01-01 12:00:00', gender: 1 });
		const i = mk({ fields: chartFields('', '王小明', 1) });
		i.loadChartX();
		i.persistChartX({ ...i.state.chartX, candidates: ['小鸣', '晓明'] });
		const again = mk({ fields: chartFields('', '王小明', 1) });
		again.loadChartX();
		expect(again.state.chartX.candidates).toEqual(['小鸣', '晓明']);
		// 打开同名的旧命盘:不带过去
		const old = mk({ fields: chartFields('xm-old', '王小明', 1) });
		old.loadChartX();
		expect(old.state.chartX.candidates || []).toEqual([]);
		// 这张盘存成新的一条
		upsertLocalChart({ cid: 'xm-new', name: '王小明', birth: '1990-01-01 12:00:00', gender: 1 });
		const prev = again.props;
		again.props = { ...prev, fields: chartFields('xm-new', '王小明', 1) };
		again.componentDidUpdate(prev);
		expect(again.state.chartX.candidates).toEqual(['小鸣', '晓明']);
		expect(getLocalChart('xm-new').xingming.candidates).toEqual(['小鸣', '晓明']);
		expect((getLocalChart('xm-old').xingming || {}).candidates || []).toEqual([]);
		// 已经跟过去了:再开一张同名没存的盘是空的
		const fresh = mk({ fields: chartFields('', '王小明', 1) });
		fresh.loadChartX();
		expect(fresh.state.chartX.candidates || []).toEqual([]);
	});

	test('命盘名里有日文假名:整名不算,不出快照', ()=>{
		const inp = xingmingInputFromRecord({ name: '田中さくら', gender: 0 }, {});
		expect(analyzeName(inp)).toMatchObject({ ok: false, reason: 'foreign' });
		expect(buildXingmingSnapshotLines(inp, {})).toEqual([]);
		// 带拼音的命盘名照常算
		expect(analyzeName(xingmingInputFromRecord({ name: '李小龙 Bruce Lee', gender: 1 }, {})).ok).toBe(true);
	});
});

