import { createSteadyFrame } from '../steadyFrame';

describe('steadyFrame:重算期间保持原画面', ()=>{
	let t;
	beforeEach(()=>{ jest.useFakeTimers(); t = 0; jest.spyOn(performance, 'now').mockImplementation(()=>t); });
	afterEach(()=>{ jest.restoreAllMocks(); jest.useRealTimers(); });
	const go = (ms)=>{ t += ms; jest.advanceTimersByTime(ms); };

	it('忙的时候给同一个引用、也不去算新的;忙完换新', ()=>{
		const f = createSteadyFrame(()=>{}, 100);
		const a = f.pick(false, ()=>({ n: 'A' }));
		const half = jest.fn(()=>({ n: '半张' }));
		expect(f.pick(true, half)).toBe(a);
		expect(f.isHeld()).toBe(true);
		expect(half).not.toHaveBeenCalled();
		expect(f.pick(false, ()=>({ n: 'B' })).n).toBe('B');
		expect(f.isHeld()).toBe(false);
	});

	it('等得太久就露出真实状态,并叫宿主重渲一次', ()=>{
		const expire = jest.fn();
		const f = createSteadyFrame(expire, 100);
		f.pick(false, ()=>'A');
		expect(f.pick(true, ()=>'排盘中')).toBe('A');
		go(101);
		expect(expire).toHaveBeenCalledTimes(1);
		expect(f.pick(true, ()=>'排盘中')).toBe('排盘中');
	});

	it('连着拨:每换一份重新计时,连着忙到四倍时限才露', ()=>{
		const f = createSteadyFrame(()=>{}, 100);
		f.pick(false, ()=>'A');
		for(let i = 1; i <= 4; i++){ go(80); expect(f.pick(true, ()=>'半张', { token: i })).toBe('A'); }
		go(160);
		expect(f.pick(true, ()=>'半张', { token: 9 })).toBe('半张');
	});

	it('换了盘式不留旧画面;从没画齐过先放占位', ()=>{
		const f = createSteadyFrame(()=>{}, 100);
		expect(f.pick(true, ()=>'半张', { key: 'x', first: ()=>'占位' })).toBe('占位');
		f.pick(false, ()=>'A', { key: 'x' });
		expect(f.pick(true, ()=>'另一盘式', { key: 'y' })).toBe('另一盘式');
	});

	it('失败(不忙但没有盘)立刻换成当前状态,不拿旧画面顶着', ()=>{
		const f = createSteadyFrame(()=>{}, 100);
		f.pick(false, ()=>'A');
		f.pick(true, ()=>'x');
		expect(f.pick(false, ()=>'没有盘')).toBe('没有盘');
	});
});
