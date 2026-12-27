// 首帧到首盘之间主线程只留给排盘:AI 助手接线与任务中心铃铛等首张盘画完再加载;等不到首盘也必须放行。
import { readSource } from './helpers/sourceSet';
import { afterFirstChart, signalFirstChart, MAX_WAIT_MS, __resetAfterFirstChartForTest } from '../afterFirstChart';

const flush = async ()=>{ for(let i = 0; i < 4; i += 1){ await Promise.resolve(); } };

describe('afterFirstChart', ()=>{
	beforeEach(()=>{ jest.useFakeTimers(); __resetAfterFirstChartForTest(); });
	afterEach(()=>{ jest.useRealTimers(); });

	it('首盘信号之前不放行,信号后隔一拍放行;不留等待定时器', async ()=>{
		const done = jest.fn();
		afterFirstChart().then(done);
		jest.advanceTimersByTime(MAX_WAIT_MS - 100); await flush();
		expect(done).not.toHaveBeenCalled();
		signalFirstChart();
		await flush(); expect(done).not.toHaveBeenCalled();
		jest.advanceTimersByTime(120); await flush();
		expect(done).toHaveBeenCalledTimes(1);
		expect(jest.getTimerCount()).toBe(0);
	});

	it('首盘一直没来(后端没起 / 停在没有盘的页面):到上限照常放行', async ()=>{
		const done = jest.fn();
		afterFirstChart().then(done);
		jest.advanceTimersByTime(MAX_WAIT_MS); await flush();
		expect(done).toHaveBeenCalledTimes(1);
	});

	it('首盘之后才来等的,直接放行', async ()=>{
		signalFirstChart(); signalFirstChart();
		const done = jest.fn();
		afterFirstChart().then(done);
		jest.advanceTimersByTime(120); await flush();
		expect(done).toHaveBeenCalledTimes(1);
	});

	it('信号与启动账本的首盘段同一处发出', ()=>{
		const src = readSource(require('path').resolve(__dirname, '../../pages/index.js'));
		expect(src).toMatch(/markWebLedger\('web\.first_chart_paint'\); signalFirstChart\(\);/);
	});
});
