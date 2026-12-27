// 3D 星盘换中心:在途的那一份回来得晚,已经又换了中心(包括换回地心),就不许再把画面换过去。
const mockWait = [];
jest.mock('../../../services/astro3d', ()=>({ __esModule: true, fetchChart3DState: jest.fn(()=>new Promise((resolve)=>{ mockWait.push(resolve); })) }), { virtual: false });
const Main = require('../AstroChartMain3D').default;

function make(){
	const calls = [];
	const inst = Object.create(Main.prototype);
	inst.state = { centerMode: 'geo' };
	inst.setState = (patch)=>Object.assign(inst.state, patch);
	inst.chart3dRef = { astro3d: { setCenterMode: (c)=>calls.push(c) } };
	inst.buildChart3DParams = (center)=>({ center });
	return { inst, calls };
}
const flush = async ()=>{ for(let i = 0; i < 6; i += 1){ await Promise.resolve(); } };
const reply = { Result: { bodies: [{ id: 'Sun' }] } };

test('🔴 选了日心又换回地心:晚到的日心盘作废', async ()=>{
	const { inst, calls } = make();
	inst.changeCenterMode('helio');
	inst.changeCenterMode('geo');
	mockWait.shift()(reply);
	await flush();
	expect(calls).toEqual(['geo']);
});
test('没有再换:照常换过去', async ()=>{
	const { inst, calls } = make();
	inst.changeCenterMode('helio');
	mockWait.shift()(reply);
	await flush();
	expect(calls).toEqual(['helio']);
});
