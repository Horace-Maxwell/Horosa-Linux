// 按住拖动调时间:宿主自己会排节奏(主盘)时报数勤,盘面跟手;别的宿主照旧 150ms 一次。
// 两种宿主松手后的最后一份都必须是拖到的那一刻;父级追得慢也不许把正在拖的数字弹回去。
import DateTimeSelector from '../DateTimeSelector';
import DateTime from '../DateTime';
import { scheduleUnconfirmedTimeDispatch, __resetTimeDispatchScheduler } from '../../../utils/timeDispatchScheduler';

const FMT = 'YYYY-MM-DD HH:mm:ss';
const start = ()=>{ const d = new DateTime(); d.parse('2026-03-05 10:00:00', FMT); d.setZone('+08:00'); return d; };

function mount(onChange){
	const c = new DateTimeSelector({ value: start(), showAdjust: true, onChange });
	c.setState = (p)=>{ c.state = { ...c.state, ...(typeof p === 'function' ? p(c.state) : p) }; };
	c.datetime = start();
	return c;
}
const host = { querySelector: ()=>null, setPointerCapture: ()=>{}, releasePointerCapture: ()=>{} };
const down = (c)=>c.scrubDown({ button: 0, currentTarget: host, preventDefault(){}, clientX: 0, clientY: 0, pointerId: 1 }, 'm');

beforeEach(()=>{ jest.useFakeTimers('modern'); jest.setSystemTime(1000000); window.localStorage.clear(); __resetTimeDispatchScheduler(); });
afterEach(()=>{ jest.useRealTimers(); });

// 拖 ms 毫秒,每 12ms 挪一档
function drag(c, ms){
	down(c);
	let x = 0;
	for(let t = 0; t < ms; t += 12){ x += 6; c.scrubMove({ clientX: x, clientY: 0 }); jest.advanceTimersByTime(12); }
	const last = c.datetime.format(FMT);
	c.scrubUp();
	return last;
}

test('普通宿主:约 150ms 报一次,末份 = 拖到的时刻', ()=>{
	const got = [];
	const c = mount((v)=>got.push(v.value.format(FMT)));
	const last = drag(c, 1200);
	expect(got.length).toBeGreaterThanOrEqual(6);
	expect(got.length).toBeLessThanOrEqual(10);
	expect(got[got.length - 1]).toBe(last);
});

test('自排节奏的宿主:首次之后约 24ms 报一次,末份 = 拖到的时刻;关开关回到 150ms', ()=>{
	const paced = [];
	const c = mount((v)=>{ paced.push(v.value.format(FMT)); scheduleUnconfirmedTimeDispatch(()=>new Promise(()=>{}), {}); });
	const last = drag(c, 1200);
	expect(paced.length).toBeGreaterThanOrEqual(30);
	expect(paced[paced.length - 1]).toBe(last);
	const second = paced.length;
	drag(c, 240);
	expect(paced.length - second).toBeGreaterThanOrEqual(8);   // 记得上一次的宿主:第二次拖动从头就勤
	window.localStorage.setItem('horosa.perf.settlePacing', '0');
	__resetTimeDispatchScheduler();
	const old = [];
	const c2 = mount((v)=>{ old.push(v.value.format(FMT)); scheduleUnconfirmedTimeDispatch(()=>{}, {}); });
	const last2 = drag(c2, 1200);
	expect(old.length).toBeLessThanOrEqual(10);
	expect(old[old.length - 1]).toBe(last2);
});

test('父级落后很多步才追上来:正在拖的数字不弹回', ()=>{
	const sent = [];
	const c = mount((v)=>{ sent.push(v.value); scheduleUnconfirmedTimeDispatch(()=>new Promise(()=>{}), {}); });
	down(c);
	let x = 0;
	for(let i = 0; i < 400; i += 1){ x += 6; c.scrubMove({ clientX: x, clientY: 0 }); jest.advanceTimersByTime(12); }
	const now = c.datetime.format(FMT);
	expect(sent.length).toBeGreaterThan(100);
	const prev = c.props;
	c.props = { ...c.props, value: sent[1] };   // 很早发出去的那一步此刻才回来
	c.componentDidUpdate(prev);
	expect(c.datetime.format(FMT)).toBe(now);
	c.scrubUp();
});
