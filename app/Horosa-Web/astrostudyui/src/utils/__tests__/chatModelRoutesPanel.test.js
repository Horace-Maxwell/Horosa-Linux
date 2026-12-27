// 「按任务用模型」合同:左边七槽一行一个模型下拉,点槽名在右栏改它的四项参数;每槽 × 五控件的「跟随/已覆盖」标记随键变;
// 行级重置一键清两键;方案另存/删除。锚点 data-model-route/-route-thinking/-effort/-temperature/-max-tokens/-route-profile-* 一个不动。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import ChatModelRoutesPanel from '../../components/aianalysis/chat/ChatModelRoutesPanel';
import { ROUTE_SLOTS, MODEL_ROUTES_KEY, ROUTE_OPTIONS_KEY, ROUTE_PROFILES_KEY, writeModelRoutes, writeRouteOptions, readRouteProfiles } from '../aiModelRouting';

if(!window.matchMedia){
	window.matchMedia = (q)=>({ matches: false, media: q, onchange: null, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false });
}
const profiles = [{ id: 'p1', name: '甲', enabled: true, chatModelIds: ['m1', 'm2'] }];
const setInput = (el, v)=>{ const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };

describe('路由表格', ()=>{
	let host;
	beforeEach(()=>{ window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); });

	test('七槽 × 五格全为「跟随」;行重置全禁用;打开不写三把键', ()=>{
		act(()=>{ ReactDOM.render(<ChatModelRoutesPanel providerProfiles={profiles} />, host); });
		const head = host.querySelectorAll('[data-route-grid-head="1"] > span');
		expect(Array.from(head).map((s)=>s.textContent)).toEqual(['任务槽', '模型']);
		expect(host.querySelectorAll('[data-route-cell="inherit"]').length).toBe(ROUTE_SLOTS.length * 5);
		expect(host.querySelectorAll('[data-route-cell="set"]').length).toBe(0);
		const resets = host.querySelectorAll('[data-route-row-reset]');
		expect(resets.length).toBe(ROUTE_SLOTS.length);
		resets.forEach((b)=>expect(b.disabled).toBe(true));
		['data-model-route', 'data-route-thinking', 'data-route-effort', 'data-route-temperature', 'data-route-max-tokens'].forEach((a)=>expect(host.querySelectorAll(`[${a}]`).length).toBe(ROUTE_SLOTS.length));
		expect(window.localStorage.getItem(MODEL_ROUTES_KEY)).toBe(null);
		expect(window.localStorage.getItem(ROUTE_OPTIONS_KEY)).toBe(null);
		expect(window.localStorage.getItem(ROUTE_PROFILES_KEY)).toBe(null);
	});

	test('🔴 已覆盖格带 set 标记;行重置一键清两键并回到全跟随', ()=>{
		act(()=>{ ReactDOM.render(<ChatModelRoutesPanel providerProfiles={profiles} />, host); });
		act(()=>{ writeModelRoutes({ final: 'p1::m1' }); writeRouteOptions({ final: { temperature: 0.3 }, judge: { thinking: 'high' } }); });
		expect(host.querySelectorAll('[data-route-cell="set"]').length).toBe(3);
		expect(host.querySelector('[data-route-row="final"] [data-route-col="model"]').getAttribute('data-route-cell')).toBe('set');
		expect(host.querySelector('[data-route-temperature="final"]').closest('[data-route-col="temperature"]').getAttribute('data-route-cell')).toBe('set');
		expect(host.querySelector('[data-route-thinking="judge"]').closest('[data-route-col="thinking"]').getAttribute('data-route-cell')).toBe('set');
		expect(host.querySelector('[data-route-row="final"]').textContent).toContain('温度 0.3');   // 改过的参数在槽那一行就看得到
		expect(host.querySelector('[data-route-row-reset="final"]').disabled).toBe(false);
		expect(host.querySelector('[data-route-row-reset="review"]').disabled).toBe(true);
		act(()=>{ host.querySelector('[data-route-row-reset="final"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(host.querySelectorAll('[data-route-cell="set"]').length).toBe(1);   // 只剩 judge 的思考档
		expect(window.localStorage.getItem(MODEL_ROUTES_KEY)).toBe(null);
		expect(JSON.parse(window.localStorage.getItem(ROUTE_OPTIONS_KEY))).toEqual({ judge: { thinking: 'high' } });
		act(()=>{ host.querySelector('[data-route-row-reset="judge"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(window.localStorage.getItem(ROUTE_OPTIONS_KEY)).toBe(null);
		expect(host.querySelector('[data-model-routes-panel]').getAttribute('data-active')).toBe('0');
	});

	test('方案:另存为 → active;删除 → 清 active(当前设置不动)', ()=>{
		act(()=>{ ReactDOM.render(<ChatModelRoutesPanel providerProfiles={profiles} />, host); });
		act(()=>{ writeRouteOptions({ final: { maxTokens: 555 } }); });
		const name = host.querySelector('[data-route-profile-name="1"]');
		const save = host.querySelector('[data-route-profile-save="1"]');
		expect(save.disabled).toBe(true);
		act(()=>{ setInput(name, '方案甲'); });
		expect(host.querySelector('[data-route-profile-save="1"]').disabled).toBe(false);
		act(()=>{ host.querySelector('[data-route-profile-save="1"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(readRouteProfiles().active).toBe('方案甲');
		expect(host.querySelector('[data-model-routes-panel]').getAttribute('data-route-profile-active')).toBe('方案甲');
		expect(host.querySelector('[data-route-profile-dirty="1"]')).toBe(null);
		act(()=>{ writeRouteOptions({ final: { maxTokens: 999 } }); });
		expect(host.querySelector('[data-route-profile-dirty="1"]')).toBeTruthy();
		act(()=>{ host.querySelector('[data-route-profile-remove="1"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(readRouteProfiles().active).toBe('');
		expect(JSON.parse(window.localStorage.getItem(ROUTE_OPTIONS_KEY))).toEqual({ final: { maxTokens: 999 } });
	});

	test('🔴 点槽名 → 右栏换成那一槽的参数;七份参数一直都在(不是点开才有)', ()=>{
		act(()=>{ ReactDOM.render(<ChatModelRoutesPanel providerProfiles={profiles} />, host); });
		const hidden = (slot)=>!!host.querySelector(`[data-route-thinking="${slot}"]`).closest('[hidden]');
		expect(ROUTE_SLOTS.filter((s)=>!hidden(s))).toEqual([ROUTE_SLOTS[0]]);
		const other = ROUTE_SLOTS[2];
		act(()=>{ host.querySelector(`[data-route-open="${other}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(ROUTE_SLOTS.filter((s)=>!hidden(s))).toEqual([other]);
		expect(window.localStorage.getItem(ROUTE_OPTIONS_KEY)).toBe(null);
	});
});
