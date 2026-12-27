// 壳启动窗口收到「可以进界面了」:提前进界面的地址(early=1)立刻走;其余地址照旧停 450 毫秒让人看完进度。
// 两种都去同一个地址、画面状态改动也相同。跑的是启动窗口脚本里的原函数,不另抄一份。
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.resolve(__dirname, '../../../../../../Horosa_Desktop_Installer/web/app.js'), 'utf8');
const START = 'window.__horosaReady = function (url) {';
const at = SRC.indexOf(START);
const FN = SRC.slice(at, SRC.indexOf('\n  };\n', at) + 5);

function ready(url){
	const log = [];
	const win = { location: { replace: (u)=>log.push(['go', u]) } };
	const names = ['hideErrorPanel', 'applyMode', 'applyTone', 'setProgress', 'pushLine'];
	const heroTitle = { set textContent(t){ log.push(['title', t]); } };
	// eslint-disable-next-line no-new-func
	new Function('window', 'heroTitle', 'setTimeout', ...names, `let currentStatePayload, hasExplicitState;\n${FN}`)(
		win, heroTitle, setTimeout, ...names.map((n)=>(...a)=>log.push([n, ...a]))
	);
	win.__horosaReady(url);
	return log;
}

describe('壳启动窗口 → 主界面', ()=>{
	beforeEach(()=>jest.useFakeTimers());
	afterEach(()=>jest.useRealTimers());
	const EARLY = 'http://127.0.0.1:7998/index.html?srv=http%3A%2F%2F127.0.0.1%3A9999&sid=a&rv=3.17.0-runtime1&early=1&boot=1790000000000&shellZoom=1';
	const LATE = EARLY.replace('&early=1', '');

	test('提前进界面:当场就走,不留定时器', ()=>{
		const log = ready(EARLY);
		expect(log[log.length - 1]).toEqual(['go', EARLY]);
		expect(jest.getTimerCount()).toBe(0);
	});
	test('非提前:停 450 毫秒再走同一个地址', ()=>{
		const log = ready(LATE);
		expect(log.some(([k])=>k === 'go')).toBe(false);
		jest.advanceTimersByTime(449);
		expect(log.some(([k])=>k === 'go')).toBe(false);
		jest.advanceTimersByTime(1);
		expect(log[log.length - 1]).toEqual(['go', LATE]);
	});
	test('画面状态的改动两种相同;别的参数里带 early 字样不算', ()=>{
		const a = ready(EARLY).filter(([k])=>k !== 'go');
		expect(a).toEqual(ready(LATE).filter(([k])=>k !== 'go'));
		expect(a.length).toBeGreaterThan(4);
		expect(ready('http://127.0.0.1:1/index.html?notearly=1').some(([k])=>k === 'go')).toBe(false);
		expect(ready('http://127.0.0.1:1/index.html?early=10').some(([k])=>k === 'go')).toBe(false);
	});
});
