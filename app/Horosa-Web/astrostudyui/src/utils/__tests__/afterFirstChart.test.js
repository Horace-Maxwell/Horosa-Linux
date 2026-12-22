// 首屏让路:后台子系统等首个命盘提交后再起;没有盘时到点也要放行
import { afterFirstChart, noteFirstChart, __resetAfterFirstChartForTest } from '../afterFirstChart';

const flush = async ()=>{ for(let i = 0; i < 6; i++){ await Promise.resolve(); } };

describe('afterFirstChart', ()=>{
	let ran;
	beforeEach(()=>{
		jest.useFakeTimers();
		__resetAfterFirstChartForTest();
		window.requestIdleCallback = (fn)=>{ fn(); return 1; };
		ran = false;
	});
	afterEach(()=>{ jest.useRealTimers(); delete window.requestIdleCallback; });

	it('命盘提交之前不放行,提交之后立刻放行', async ()=>{
		afterFirstChart().then(()=>{ ran = true; });
		jest.advanceTimersByTime(2000);
		await flush();
		expect(ran).toBe(false);
		noteFirstChart();
		await flush();
		expect(ran).toBe(true);
	});

	it('一直没有命盘:最多等 2.5 秒', async ()=>{
		afterFirstChart().then(()=>{ ran = true; });
		jest.advanceTimersByTime(2500);
		await flush();
		expect(ran).toBe(true);
	});
});
