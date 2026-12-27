// 全局「更新中」徽标常驻:请求来去只切它自己的显隐,不挂载 / 卸载节点(挂卸会让外壳的首子 / 独子选择器翻转、整页样式重算)。
// 从主页外壳源码取出这一段,照原样在小宿主里跑:节点身份不变、闲时不显示不留字、请求中下一帧量位置并显示,当帧就回来的请求不亮;关开关回到挂卸。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import path from 'path';
import { updatingBadgeKeepEnabled } from '../perfFlags';

const { readSource } = require('./helpers/sourceSet');
const SRC = readSource(path.resolve(__dirname, '../../pages/index.js'));

test('外壳里徽标只有这一处,常驻档与旧档都在,定位函数共用', ()=>{
	expect(SRC.match(/className="horosa-workspace-updating"/g).length).toBe(2);
	expect(SRC).toContain('const UPDATING_BADGE_IDLE = { display: \'none\' };');
	expect(SRC).toMatch(/\{keepUpdatingBadge\s*\n\s*\? <div className="horosa-workspace-updating" ref=\{updatingBadgeRef\} style=\{UPDATING_BADGE_IDLE\}>\{loading \? \(tip \|\| '更新中…'\) : null\}<\/div>/);
	expect(SRC).toMatch(/: \(loading \? <div className="horosa-workspace-updating" ref=\{positionUpdatingBadge\}>\{tip \|\| '更新中…'\}<\/div> : null\)\}/);
	expect(SRC).toMatch(/if\(!loading\)\{\s*if\(el\.style\.display !== 'none'\)\{ el\.style\.display = 'none'; \}\s*return undefined;\s*\}/);
	expect(SRC).toMatch(/const frame = requestAnimationFrame\(\(\)=>positionUpdatingBadge\(el\)\);\s*return \(\)=>cancelAnimationFrame\(frame\);/);
});

// 与外壳同一段逻辑的小宿主
const IDLE = { display: 'none' };
function Shell({ loading, tip, position }){
	const keep = updatingBadgeKeepEnabled();
	const ref = React.useRef(null);
	React.useLayoutEffect(()=>{
		const el = ref.current;
		if(!keep || !el){ return undefined; }
		if(!loading){
			if(el.style.display !== 'none'){ el.style.display = 'none'; }
			return undefined;
		}
		const frame = requestAnimationFrame(()=>position(el));
		return ()=>cancelAnimationFrame(frame);
	});
	return (
		<div>
			{keep ? <div className="badge" ref={ref} style={IDLE}>{loading ? tip : null}</div>
				: (loading ? <div className="badge" ref={(el)=>{ if(el){ position(el); } }}>{tip}</div> : null)}
			<main>盘</main>
		</div>
	);
}

describe('显隐切换', ()=>{
	let box;
	const position = jest.fn((el)=>{ el.style.display = ''; el.style.setProperty('top', '10px'); });
	const show = (loading)=>act(()=>{ ReactDOM.render(<Shell loading={loading} tip="载入中" position={position} />, box); });
	const nextFrame = ()=>new Promise((done)=>requestAnimationFrame(done));
	beforeEach(()=>{ window.localStorage.clear(); position.mockClear(); box = document.createElement('div'); document.body.appendChild(box); });
	afterEach(()=>{ ReactDOM.unmountComponentAtNode(box); box.remove(); });

	test('常驻:十次请求来去,外壳子节点增删 0 次;闲时隐藏且无字', async()=>{
		show(false);
		const el = box.querySelector('.badge');
		let childChanges = 0;
		const mo = new MutationObserver((ms)=>{ ms.forEach((m)=>{ childChanges += m.addedNodes.length + m.removedNodes.length; }); });
		mo.observe(box.firstChild, { childList: true });
		for(let i = 0; i < 10; i += 1){
			show(true);
			await nextFrame();
			expect(box.querySelector('.badge')).toBe(el);
			expect(el.style.display).toBe('');
			expect(el.textContent).toBe('载入中');
			show(false);
			expect(el.style.display).toBe('none');
			expect(el.textContent).toBe('');
		}
		await Promise.resolve();
		mo.disconnect();
		expect(childChanges).toBe(0);
		expect(position).toHaveBeenCalledTimes(10);
	});

	test('当帧就回来的请求:徽标不亮、也不量位置', async()=>{
		show(false);
		show(true);
		show(false);
		await nextFrame();
		expect(box.querySelector('.badge').style.display).toBe('none');
		expect(position).not.toHaveBeenCalled();
	});

	test('关开关:每次请求都挂载 / 卸载(旧行为)', async()=>{
		window.localStorage.setItem('horosa.perf.updatingBadgeKeep', '0');
		show(false);
		expect(box.querySelector('.badge')).toBe(null);
		show(true);
		expect(box.querySelector('.badge').textContent).toBe('载入中');
		show(false);
		expect(box.querySelector('.badge')).toBe(null);
		expect(position).toHaveBeenCalledTimes(1);
	});
});
