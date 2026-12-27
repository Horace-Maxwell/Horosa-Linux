// 占星地图页面:平面 / 地球切换、落点只认最后一次、图层与选线改了 AI 正文跟着换。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { message } from 'antd';
import DateTime from '../../comp/DateTime';
import request from '../../../utils/request';
import * as snapshot from '../../../utils/acgSnapshot';
import { openSkyMoment } from '../../../utils/skyMoment';
import chart from '../../../utils/__tests__/fixtures/acgLondon1990.json';
import { getAllLines, getPlanetLines } from '../AcgHelper';
import AstroAcg, { ACG_PAGE_SETTINGS } from '../AstroAcg';
import AstroLinesSelector from '../AstroLinesSelector';
import { AstroLines } from '../AcgHelper';
import { labelMomentOfCivilDateStr } from '../../../utils/civilMoment';

jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn() }));
jest.mock('../../../utils/skyMoment', ()=>({ ...jest.requireActual('../../../utils/skyMoment'), openSkyMoment: jest.fn() }));

global.React = React;
window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
// 测试环境的 SVG 没有尺寸接口,d3 的缩放要用
Object.defineProperty(SVGElement.prototype, 'viewBox', { configurable: true, get(){ return { baseVal: { x: 0, y: 0, width: 900, height: 450 } }; } });
const report = (lat, lon)=>({ lat, lon, orb: 2, hits: [], hsys: 'P' });
const wait = (ms = 0)=>act(()=>new Promise((r)=>setTimeout(r, ms)));
let host, page, points;

function makeFields(){
	const at = new DateTime();
	at.zone = '+01:00';
	at.parse('1990-06-22 13:00:00', 'YYYY-MM-DD HH:mm:ss');
	const day = at.clone(); day.hour = 0; day.minute = 0; day.second = 0;
	const f = (value)=>({ value });
	return { date: f(day), time: f(at), zone: f('+01:00'), lat: f('51n30'), lon: f('0w08'), gpsLat: f(51.5), gpsLon: f(-0.1333), name: f('甲'), pos: f('伦敦'), ad: f(1) };
}
async function mount(){
	host = document.createElement('div');
	document.body.appendChild(host);
	await act(async ()=>{ ReactDOM.render(<AstroAcg ref={(c)=>{ if(c){ page = c; } }} fields={makeFields()} />, host); });
	await wait();
}

beforeEach(()=>{
	localStorage.clear();
	ACG_PAGE_SETTINGS.save({ projection: 'equirect', flatProjection: 'equirect' });
	points = [];
	request.mockImplementation((url)=>{
		if(/acgpoint/.test(url)){ return new Promise((res)=>points.push(res)); }
		return Promise.resolve({ Result: chart });
	});
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.restoreAllMocks(); request.mockReset(); });

it('进来仍是平面图;左上角的钟点取时间栏(不是日期栏的 00:00)', async ()=>{
	await mount();
	expect(host.querySelector('.horosa-acg-d3-map svg path')).toBeTruthy();
	expect(host.querySelector('.acg-globe')).toBeNull();
	expect(host.querySelector('.acg-when').textContent).toContain('1990-06-22 13:00:00');
	expect(Array.from(host.querySelectorAll('.acg-switch .ant-radio-button-wrapper')).map((x)=>x.textContent)).toEqual(['平面图', '地球仪']);
});

it('画不了 3D 的电脑:切到地球 → 说一句,退回原来那种平面图,页面照常能用', async ()=>{
	const say = jest.spyOn(message, 'info').mockImplementation(()=>{});
	await mount();
	act(()=>page.setFlatProjection('mercator'));
	const tryGlobe = async ()=>{
		await act(async ()=>{ Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get(){ return 900; } }); page.setView('globe'); });
		for(let i = 0; i < 100 && page.state.projection === 'orthographic'; i += 1){ await wait(30); }
		delete HTMLElement.prototype.clientWidth;
	};
	await tryGlobe();
	expect(page.state.projection).toBe('mercator');
	expect(say).toHaveBeenCalledWith('这台电脑不支持 3D 画面，已改用平面地图');
	expect(host.querySelector('.horosa-acg-d3-map').style.visibility).toBe('');
	await tryGlobe();                                                              // 再点一次:照样说一句,不是点了没反应
	expect(page.state.projection).toBe('mercator');
	expect(say).toHaveBeenCalledTimes(2);
});

it('连点两处:慢到的那一次不盖掉后点的', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	act(()=>{ page.onMapClick(35, 135, '京都'); });
	await act(async ()=>{ points[1]({ Result: report(35, 135) }); });
	await act(async ()=>{ points[0]({ Result: report(10, 20) }); });
	expect(page.state.pointReport.lat).toBe(35);
	expect(page.state.clickMarker).toEqual({ lat: 35, lon: 135, name: '京都' });
	expect(page.state.pointLoading).toBe(false);
});

it('这一处没取到:不留着上一处的报告,也不一直转圈', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	await act(async ()=>{ points[0]({ Result: report(10, 20) }); });
	act(()=>{ page.onMapClick(35, 135); });
	await act(async ()=>{ points[1](undefined); });
	expect([page.state.pointReport, page.state.pointLoading, page.state.pointFailed]).toEqual([null, false, true]);
});

it('一键只看十大行星:四十条线,虚点与小行星都不在内', ()=>{
	const lines = getPlanetLines();
	expect(lines).toHaveLength(40);
	expect(new Set(lines.map((x)=>x.split(':')[0])).size).toBe(10);
	expect(lines.every((x)=>getAllLines().includes(x))).toBe(true);
});

it('福点、寻宝图、选线改了:AI 正文用的那一份跟着换', async ()=>{
	await mount();
	const spy = jest.spyOn(snapshot, 'setAcgSnapshot');
	act(()=>page.toggle('showLots'));
	expect(spy.mock.calls.pop()[1].showLots).toBe(true);
	act(()=>page.toggle('showTreasure'));
	expect(spy.mock.calls.pop()[1].showTreasure).toBe(true);
	act(()=>page.changeLines(['Sun:MC']));
	expect(spy.mock.calls.pop()[1].lines).toEqual(['Sun:MC']);
});

it('换了口径:开着的落点按新口径重算;只改时间地图不重算', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	await act(async ()=>{ points[0]({ Result: report(10, 20) }); });
	await act(async ()=>{ page.changeCcg({ ccgMix: 'transit' }); });
	await wait();
	expect(points).toHaveLength(1);
	await act(async ()=>{ page.changeCalc({ mode: 'zodiac' }); });
	await wait();
	expect(points).toHaveLength(2);
});

it('选中一颗星:再点一次取消;取消勾选它的线也取消;Esc 先关面板再取消', async ()=>{
	await mount();
	act(()=>page.pick('Sun')); expect(page.state.picked).toBe('Sun');
	act(()=>page.pick('Sun')); expect(page.state.picked).toBeNull();
	act(()=>page.pick('Moon'));
	act(()=>page.changeLines(['Sun:MC']));
	expect(page.state.picked).toBeNull();
	act(()=>{ page.pick('Sun'); page.setState({ pointOpen: true }); });
	const esc = ()=>act(()=>{ host.querySelector('.acg-stage').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
	esc(); expect([page.state.pointOpen, page.state.picked]).toEqual([false, 'Sun']);
	esc(); expect(page.state.picked).toBeNull();
});

it('看这里的天空:同一时刻、换成那个地方的钟面', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(35.0116, 135.7681, '京都'); });
	act(()=>page.seeSky());
	const { name, fields } = openSkyMoment.mock.calls.pop()[0];
	expect(name).toBe('甲');
	expect(fields.time.value.format('YYYY-MM-DD HH:mm:ss')).toBe('1990-06-22 21:00:00');
	expect(fields.zone.value).toBe('+09:00');
	expect([fields.gpsLat.value, fields.gpsLon.value, fields.pos.value]).toEqual([35.0116, 135.7681, '京都']);
});

it('关掉落点:焦点从收起的面板交回地图,方向键接着能用', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	await act(async ()=>{ points[0]({ Result: report(10, 20) }); });
	await wait(50);
	document.querySelector('.ant-drawer').focus();
	act(()=>page.closePoint());
	expect(document.activeElement).toBe(host.querySelector('.acg-stage'));
});

it('方位罗盘:南北交点写中文名,与图上同一份', async ()=>{
	await mount();
	act(()=>page.setState({ lsDialOpen: true }));
	const text = host.querySelector('.horosa-acg-dial-panel').textContent;
	expect(text).toContain('北交点');
	expect(text).not.toMatch(/Node/);
});

it('切去别的页签:落点面板收着,回来再现', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	const shown = ()=>!!document.querySelector('.ant-drawer-right.ant-drawer-open');
	expect(shown()).toBe(true);
	act(()=>page.onStage());                                                       // 测试环境里图的宽就是 0 = 页面被藏起
	expect([shown(), page.state.pointOpen]).toEqual([false, true]);
	Object.defineProperty(page.stage, 'clientWidth', { configurable: true, value: 900 });
	act(()=>page.onStage());
	expect(shown()).toBe(true);
});

it('双击已选中的星下点(keep):仍选中,不当成取消', async ()=>{
	await mount();
	act(()=>page.pick('Sun'));
	act(()=>page.pick('Sun', true));
	expect(page.state.picked).toBe('Sun');
});

it('落点还在算时换了口径:旧口径那一次作废,按新口径重取', async ()=>{
	await mount();
	act(()=>{ page.onMapClick(10, 20); });
	await act(async ()=>{ page.changeCalc({ mode: 'zodiac' }); });
	await wait();
	expect(points).toHaveLength(2);
	await act(async ()=>{ points[0]({ Result: report(1, 1) }); });
	expect(page.state.pointReport).toBeNull();
	await act(async ()=>{ points[1]({ Result: report(10, 20) }); });
	expect(page.state.pointReport.lat).toBe(10);
});

it('时间地图播放(到点才取的旧走法):切去别的页面就停在这一月,回来接着走;图上写着走到哪一刻', async ()=>{
	localStorage.setItem('horosa.perf.acgSteadyMap', '0');
	const every = jest.spyOn(window, 'setInterval');
	await mount();
	await act(async ()=>{ page.changeCcg({ ccgDate: labelMomentOfCivilDateStr('2030-06-01') }); });
	act(()=>page.setState({ acgData: { ...chart, ccg: { date: '2030/06/01', time: '12:00:00', mix: 'mixed', planets: {} } } }));
	expect(host.querySelector('.acg-notes').textContent).toBe('时间地图 · 混合 · 2030-06-01 12:00:00');
	every.mockClear();
	act(()=>page.toggleCcgPlay());
	const tick = every.mock.calls.pop()[0], day = ()=>page.state.ccgDate.format('YYYY-MM-DD');
	page.away = true; await act(async ()=>{ tick(); }); expect(day()).toBe('2030-06-01');
	page.away = false; await act(async ()=>{ tick(); }); expect(day()).toBe('2030-07-01');
	act(()=>page.toggleCcgPlay());
});

it('平面图上点一条四角线 = 选中那颗星,不当成点了地面', async ()=>{
	await mount();
	act(()=>page.changeLines(['Sun:Asc', 'Moon:MC']));
	const paths = Array.from(host.querySelectorAll('.horosa-acg-d3-map path')).filter((x)=>x.style.cursor === 'pointer');
	const hit = paths.map((x)=>{
		act(()=>{ x.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		const r = [page.state.picked, page.state.pointOpen];
		act(()=>page.setState({ picked: null, pointOpen: false }));
		return r;
	}).filter((x)=>x[0]);
	expect(new Set(hit.map((x)=>x[0]))).toEqual(new Set(['Sun', 'Moon']));
	expect(hit.some((x)=>x[1])).toBe(false);
});

it('平面图:查到的地方在面板底下就往左挪出来,收起面板挪回;其间自己拖过就不动', async ()=>{
	await mount();
	const map = page.flat, at = ()=>map.placement(), xOf = (lon)=>at().x + lon * Math.PI / 180 * at().scale;
	const w = map.size.w, was = at().x;
	map.show(35, 100, { cover: 0, instant: true }); expect(at().x).toBe(was);
	map.show(-34, 151, { cover: w * 0.4, instant: true });
	expect(xOf(151)).toBeLessThan(w * 0.6 - 40);
	const home = jest.spyOn(map, 'moveTo').mockImplementation(()=>{});
	map.unshow();
	expect(home.mock.calls.pop()[0].x).toBe(0);
	map.unshow(); expect(home).not.toHaveBeenCalled();                              // 只还一次
});

it('选线表:一颗星一行四格;点星名整行、点列名整列,别的行列不动', ()=>{
	const box = document.createElement('div'); let got = [];
	const put = (value)=>act(()=>{ ReactDOM.render(<AstroLinesSelector value={value} onChange={(v)=>{ got = v; }} />, box); });
	const press = (el)=>{ act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); put(got); };
	document.body.appendChild(box); put(['Mars:MC']);
	const [head, sun] = box.querySelectorAll('.acg-picks-row');
	expect(sun.textContent).toContain('太阳');
	press(sun.querySelector('button')); expect(got.slice().sort()).toEqual(['Mars:MC', 'Sun:Asc', 'Sun:Desc', 'Sun:IC', 'Sun:MC']);
	press(sun.querySelector('button')); expect(got).toEqual(['Mars:MC']);
	press(head.querySelectorAll('button')[2]); expect(got).toHaveLength(AstroLines.length); expect(got.every((x)=>/:MC$/.test(x))).toBe(true);
	press(box.querySelector('[aria-label="太阳 中天"]')); expect(got).not.toContain('Sun:MC');
	ReactDOM.unmountComponentAtNode(box); box.remove();
});
