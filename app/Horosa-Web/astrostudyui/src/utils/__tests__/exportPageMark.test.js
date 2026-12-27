// 导出中途换了页或换了人,盘图就不放:标记随页、时刻、地点、性别变;同一张盘重取一遍不变。
import { exportPageMark } from '../aiExport/pageMark';
import { getStore } from '../storageutil';

jest.mock('../storageutil', ()=>({ ...jest.requireActual('../storageutil'), getStore: jest.fn() }));
const dt = (s, zone)=>({ zone, format: ()=>s });
const astro = (o = {})=>({ currentTab: 'bazi', currentSubTab: null, fields: { date: { value: dt('1990/05/18 10:00:00', '+08:00') }, time: { value: dt('1990/05/18 10:00:00', '+08:00') }, lat: { value: '31n38' }, lon: { value: '118e27' }, gender: { value: 1 }, ...(o.fields || {}) }, ...(o.top || {}) });
const mark = (o)=>{ getStore.mockReturnValue({ astro: astro(o) }); return exportPageMark(); };

test('同一页同一张盘:不变', ()=>{ expect(mark()).toBe(mark({ top: { chartObj: { chartId: '重取' } } })); });
test('换页、换时刻、换时区、换地点、换性别:都变', ()=>{
	const base = mark();
	const others = [{ top: { currentTab: 'ziwei' } }, { top: { currentSubTab: 'x' } }, { fields: { time: { value: dt('1990/05/18 10:04:00', '+08:00') } } }, { fields: { date: { value: dt('1990/05/18 10:00:00', '-05:00') } } }, { fields: { lat: { value: '40n43' } } }, { fields: { gender: { value: 0 } } }];
	others.forEach((o)=>expect(mark(o)).not.toBe(base));
});
test('还没有盘也不出错', ()=>{ getStore.mockReturnValue(null); expect(typeof exportPageMark()).toBe('string'); });
