// 跟着本命时间走的页(印占、辅盘各子页):登记的步进预取与页面真取用同一个函数出请求体;只备当前子页;关开关不备。
const sent = [];
jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn((url, opt)=>{ sent.push({ path: url.replace(/^https?:\/\/[^/]+/, ''), body: opt.body, opt }); return Promise.resolve({ Result: { jyotish: { yogas: [] }, chart: null } }); }) }));

import IndiaChartMain from '../IndiaChartMain';
import { newEmptyFields } from '../../../models/astro/fields';
import DateTime from '../../comp/DateTime';
import { getStepPrefetcher } from '../../../utils/stepPrefetch';
import { __buildStepPrefetchTasksForTest } from '../../../models/astro';
import { registerAuxStepPrefetch, registerLab } from '../../auxchart/labStepPrefetch';
import AstroHarmonicLab from '../../auxchart/AstroHarmonicLab';
import AstroDraconicLab from '../../auxchart/AstroDraconicLab';
import AstroTransformLab from '../../auxchart/AstroTransformLab';
import AstroZodiacLab from '../../auxchart/AstroZodiacLab';
import AstroRelocationLab from '../../auxchart/AstroRelocationLab';
import * as service from '../../../services/astro';

const flush = async ()=>{ for(let i = 0; i < 20; i += 1){ await Promise.resolve(); } };
const at = (str)=>{ const d = new DateTime(); d.parse(str, 'YYYY-MM-DD HH:mm:ss'); d.setZone('+08:00'); return d; };
const fieldsAt = (str)=>({ ...newEmptyFields(), date: { value: at(str) }, time: { value: at(str) }, zone: { value: '+08:00' }, ad: { value: 1 }, lat: { value: '39n54' }, lon: { value: '116e24' } });

beforeEach(()=>{ window.localStorage.clear(); sent.length = 0; });

test('印占:预取与真取的请求体逐字相同,且真取直接命中、不再发请求', async ()=>{
	const main = new IndiaChartMain({ fields: fieldsAt('2001-02-03 04:05:06'), hook: {} });
	main._mounted = true;
	main.setState = function set(p, cb){ this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; if(cb){ cb(); } };
	const next = fieldsAt('2001-02-04 04:05:06');
	const [task] = main.indiaStepTasks(next);
	expect(task.path).toBe('/india/chart');
	await task.run(); await flush();
	expect(sent.length).toBe(1);
	expect(sent[0].opt.priority).toBe('prefetch');
	main.props.hook.fun(next); await flush();
	expect(sent.length).toBe(1);   // 真取命中
	const other = fieldsAt('2001-02-05 04:05:06');
	main.props.hook.fun(other); await flush();
	const real = sent[1].body;
	expect(sent[1].opt.priority).toBeUndefined();
	expect(real).toBe(sent[0].body.replace('2001/02/04', '2001/02/05'));
	window.localStorage.setItem('horosa.perf.pageStepPrefetch', '0');
	expect(main.indiaStepTasks(next)).toEqual([]);
});

const chartOf = (date)=>({ params: { birth: `${date} 04:05:06`, ad: 1, zone: '+08:00', lat: '39n54', lon: '116e24', hsys: 1, zodiacal: 0 } });
test.each([['harmonic', AstroHarmonicLab], ['draconic', AstroDraconicLab], ['transformchart', AstroTransformLab], ['zodiacsystems', AstroZodiacLab], ['relocation', AstroRelocationLab]])(
	'辅盘 %s:先备那一刻的主盘,再按它的回包备本子页;请求体与真取相同', async (key, Lab)=>{
	const spy = jest.spyOn(service, 'fetchChart').mockImplementation((p)=>Promise.resolve({ Result: chartOf(p.date.replace(/\//g, '-')) }));
	const lab = new Lab({ value: chartOf('2001-02-03'), fields: fieldsAt('2001-02-03 04:05:06') });
	lab._mounted = true;
	lab.setState = function set(p, cb){ this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; if(cb){ cb(); } };
	const off = registerLab(key, { path: `/astroextra/${key}`, bodyOf: (c)=>lab.requestBody(c) });
	let tab = key;
	const offAux = registerAuxStepPrefetch(()=>tab);
	const tasks = __buildStepPrefetchTasksForTest(fieldsAt('2001-02-03 04:05:06'), { unit: 'd', dir: 1 }, { predictHook: {}, currentTab: 'auxchart', currentSubTab: key });
	expect(tasks[0].path).toBe(`/astroextra/${key}`);
	await tasks[0].run(); await flush();
	const pre = sent.filter((r)=>r.path === `/astroextra/${key}`).map((r)=>r.body);
	expect(pre.length).toBe(1);
	sent.length = 0;
	lab.props = { ...lab.props, value: chartOf('2001-02-04') };
	lab.load(); await flush();
	expect(sent[0].body).toBe(pre[0]);
	tab = 'horary';   // 自由起盘的子页不备
	expect(getStepPrefetcher('auxchart')(null, null, { loadChart: ()=>Promise.resolve({}) })).toEqual([]);
	tab = key;
	window.localStorage.setItem('horosa.perf.pageStepPrefetch', '0');
	expect(getStepPrefetcher('auxchart')(null, null, { loadChart: ()=>Promise.resolve({}) })).toEqual([]);
	offAux(); off(); spy.mockRestore();
});
