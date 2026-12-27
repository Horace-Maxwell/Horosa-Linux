// 命盘库写过就说一声:保存、改名、删除之后,开着的清单据此重读
import { getLocalChart, removeLocalChart, upsertLocalChart } from '../localcharts';
import { LOCAL_RECORDS_CHANGED_EVENT } from '../localRecordStore';

test('🔴 存、改、删各说一声;收听方出错不影响保存', ()=>{
	window.localStorage.clear();
	const heard = [], on = (e)=>heard.push(e.detail.storageKey), bad = ()=>{ throw new Error('x'); };
	const caught = (e)=>e.preventDefault(); window.addEventListener('error', caught);   // 收听方抛的错归窗口的 error 事件,不往保存那边传
	window.addEventListener(LOCAL_RECORDS_CHANGED_EVENT, on);
	const a = upsertLocalChart({ name: '甲', birth: '1990-05-18 10:00:00', zone: '+08:00', lat: '31n38', lon: '118e27' });
	expect(heard.length).toBeGreaterThan(0); expect(heard[0]).toBe('horosa.localCharts.v1');
	const n = heard.length; upsertLocalChart({ ...a, name: '乙' }); expect(heard.length).toBeGreaterThan(n);
	window.addEventListener(LOCAL_RECORDS_CHANGED_EVENT, bad);
	const m = heard.length; removeLocalChart(a.cid); expect(heard.length).toBeGreaterThan(m);
	expect(getLocalChart(a.cid)).toBe(null);
	window.removeEventListener(LOCAL_RECORDS_CHANGED_EVENT, on); window.removeEventListener(LOCAL_RECORDS_CHANGED_EVENT, bad); window.removeEventListener('error', caught);
});
