// 天文馆:补到新的一段星历要告诉页面(升落、今夜跟着重算);没取到不算到了
jest.mock('../SkyRenderer', ()=>({ ...jest.requireActual('../SkyRenderer'), SkyRenderer: function(){ this.dispose = ()=>{}; } }));
const { SkyEngine } = require('../SkyEngine');

test('🔴 到一段告诉页面一次;取数失败不说', ()=>{
	const canvas = document.createElement('canvas'), labels = document.createElement('canvas');
	labels.getContext = ()=>({}); canvas.getContext = ()=>({});
	let n = 0;
	const e = new SkyEngine({ canvas, labels, catalog: { watch: ()=>()=>{} }, onData: ()=>{ n += 1; } });
	e.invalidate = ()=>{}; e.store.find = ()=>1;
	e.store.onChange(); expect(n).toBe(1);
	e.store.failed = { message: 'x', jd: 1, t: 0 };
	e.store.onChange(); expect(n).toBe(1);
	e.store.failed = null; e.store.onChange(); expect(n).toBe(2);
	e.alive = false; e.store.onChange(); expect(n).toBe(2);
});
