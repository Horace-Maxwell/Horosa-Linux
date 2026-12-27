// 天星择日双轮里的炁与天 / 海 / 冥取自流年盘:流年盘在路上时不许先取(会缺这几颗,或用上一个时刻的位置),到了只取一次。
import { electionMethods } from '../main/election';

const host = (over)=>({ ...electionMethods, unmounted: false, _transitDue: false, requestElectionData: jest.fn(), ...over });
const tick = ()=>Promise.resolve();

describe('择日双轮等流年盘', ()=>{
	it('同一批更新里后登记的流年盘也算数:先不取,到了取一次', async ()=>{
		const h = host();
		h.queueElection();          // componentDidUpdate
		h._transitDue = true;       // 紧跟着的回调里 requestGuolaoBundle 登记
		await tick();
		expect(h.requestElectionData).not.toHaveBeenCalled();
		h._transitDue = false;      // 流年盘到了
		h.queueElection();
		h.settleElection();
		await tick();
		expect(h.requestElectionData).toHaveBeenCalledTimes(1);
	});

	it('没有流年盘在路上(只改立命时刻 / 拖动中未确认)→ 立即取一次', async ()=>{
		const h = host();
		h.queueElection(); h.queueElection();
		await tick(); await tick();
		expect(h.requestElectionData).toHaveBeenCalledTimes(1);
	});

	it('没人要就不取;页面关了不取', async ()=>{
		const h = host();
		h.settleElection();
		expect(h.requestElectionData).not.toHaveBeenCalled();
		h.queueElection(); h.unmounted = true;
		await tick();
		expect(h.requestElectionData).not.toHaveBeenCalled();
	});
});
