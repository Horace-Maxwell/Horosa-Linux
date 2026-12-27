// 后端给的是繁体星名、宫名、段文:简体界面整盘整栏折成简体,其余界面原样;排序、着色、配色照旧认原字。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import renderCetianSectionList from '../CetianSections';
import { hansDeep } from '../../../utils/hansDisplay';
import { applyScriptMode, SCRIPT_HANS, SCRIPT_HANT, __resetScriptModeForTest } from '../../../utils/scriptMode';

const PAN = { yiyu: {
	yunxian: { shun: true, daxian: [{ start: 1, range: '1~10', branch_name: '未', palace: '命宮', xian_name: '鸞限', buwei: '本位' }], buwei_note: '', xiongxian: [{ stars: ['紅鸞'], hit: '會照命宮', text: '主驚險' }] },
	liunian: { xu_sui: 3, liunian_year: 2026, branch: 6, zhuxu: { 天貴: 1 }, feiku: 2, xiaoku: 3, hongluan: 4, tianxi: 5 },
	duanjue: [{ group: '諸星格', title: '貴人格', text: '貴', source: '移語' }, { group: '太元賦', title: '論命', text: '命', source: '移語' }],
} };
const show = async (mode)=>{
	await applyScriptMode(mode);
	const box = document.createElement('div');
	box.innerHTML = renderToStaticMarkup(<div>{renderCetianSectionList(['运限', '凶限提示', '流年飞星', '断诀'].map((title)=>({ title, rows: [] })), PAN, ()=>null)}</div>);
	return { text: box.textContent, groups: [...box.querySelectorAll('.horosa-cetian-dj-group')].map((n)=>n.getAttribute('data-group')), zhao: box.querySelectorAll('.horosa-cetian-xiong-card.is-zhao').length };
};
afterEach(()=>__resetScriptModeForTest());

describe('策天飞星:简体界面显示简体', ()=>{
	it('简体界面零繁体字;繁体界面原字照出', async ()=>{
		const hans = await show(SCRIPT_HANS), hant = await show(SCRIPT_HANT);
		['命宫', '鸾限', '红鸾', '天贵', '飞哭', '会照命宫', '诸星格', '贵人格'].forEach((s)=>expect([s, hans.text.includes(s)]).toEqual([s, true]));
		expect(hans.text).not.toMatch(/[宮鸞貴飛會諸驚險語]/);
		['命宮', '鸞限', '紅鸞', '天貴', '飛哭', '會照命宮', '諸星格'].forEach((s)=>expect([s, hant.text.includes(s)]).toEqual([s, true]));
	});
	it('断诀的先后与着色、凶限的轻重两种界面一样', async ()=>{
		const hans = await show(SCRIPT_HANS), hant = await show(SCRIPT_HANT);
		expect(hans.groups).toEqual(['太元賦', '諸星格']);
		expect(hans.groups).toEqual(hant.groups);
		expect([hans.zhao, hant.zhao]).toEqual([1, 1]);
	});
	it('整份数据逐层折,键也折;别的界面原对象交出去', async ()=>{
		await applyScriptMode(SCRIPT_HANS);
		expect(hansDeep({ 紅鸞: ['天貴', 1, null], n: { a: '宮' } })).toEqual({ 红鸾: ['天贵', 1, null], n: { a: '宫' } });
		await applyScriptMode(SCRIPT_HANT);
		const o = { a: '宮' }; expect(hansDeep(o)).toBe(o);
	});
});
