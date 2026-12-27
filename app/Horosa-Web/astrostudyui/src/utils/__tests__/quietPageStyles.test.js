// 点按钮、开关弹窗都不往页面插样式(插一段 = 整页重算一次);水波的样子、锁滚动的效果与组件库原做法相同
import fs from 'fs';
import path from 'path';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { Button, Switch } from 'antd';
import Wave from 'antd/es/_util/wave';
import WaveLib from 'antd/lib/_util/wave';
import { installQuietWave, quietClick, quietReset, waveColorOf } from '../quietWave';
import useScrollLocker, { lockPageScroll, unlockPageScroll } from '../quietScrollLock';

global.React = React;
const ROOT = path.join(__dirname, '..', '..', '..');
const ATTR = 'ant-click-animating-without-extra-node';
let host;
beforeEach(()=>{ jest.useFakeTimers(); localStorage.clear(); document.body.removeAttribute('style'); host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.useRealTimers(); });
const styles = ()=>document.querySelectorAll('style').length;
const flush = (ms)=>act(()=>{ jest.advanceTimersByTime(ms); });
// 单测里 antd 走 lib 那一份:装到同一个原型上,测的是同一段接线
const wire = (W)=>{ const mount = W.prototype.componentDidMount; const reset = W.prototype.resetEffect; W.prototype.componentDidMount = function(){ this.onClick = quietClick; mount.call(this); }; W.prototype.resetEffect = quietReset; return ()=>{ W.prototype.componentDidMount = mount; W.prototype.resetEffect = reset; }; };
const done = (node)=>{ const e = new Event('animationend', { bubbles: true }); e.animationName = 'fadeEffect'; act(()=>{ node.dispatchEvent(e); }); };

test('🔴 点主按钮:有水波、颜色在按钮自己身上、页面不多一段样式;动画完就收干净', ()=>{
	const off = wire(WaveLib); const before = styles();
	act(()=>{ ReactDOM.render(<Button type="primary" style={{ borderTopColor: 'rgb(180, 140, 60)', borderColor: 'rgb(180, 140, 60)' }}>存</Button>, host); });
	const b = host.querySelector('button'); act(()=>{ b.click(); }); flush(5);
	expect(b.getAttribute(ATTR)).toBe('true'); expect(b.style.getPropertyValue('--antd-wave-shadow-color')).toBe('rgb(180, 140, 60)'); expect(styles()).toBe(before);
	done(b); expect(b.getAttribute(ATTR)).toBe('false'); expect(b.style.getPropertyValue('--antd-wave-shadow-color')).toBe(''); off();
});
test('开关:水波节点照旧加、收', ()=>{
	const off = wire(WaveLib); act(()=>{ ReactDOM.render(<Switch />, host); }); const s = host.querySelector('button'); act(()=>{ s.click(); }); flush(5);
	expect(s.querySelectorAll('.ant-click-animating-node').length).toBe(1); done(s); expect(s.querySelectorAll('.ant-click-animating-node').length).toBe(0); off();
});
test('白 / 灰 / 透明不上色,落回主题缺省水波色', ()=>{
	['#fff', 'rgb(255, 255, 255)', 'rgba(255, 255, 255, 1)', 'rgb(120, 120, 120)', 'rgba(10, 20, 30, 0)', 'transparent', ''].forEach((c)=>expect(waveColorOf(c)).toBe(''));
	expect(waveColorOf('rgb(180, 140, 60)')).toBe('rgb(180, 140, 60)');
});
test('装一次就够;关掉开关则不装', ()=>{
	localStorage.setItem('horosa.perf.quietPageStyles', '0'); expect(installQuietWave()).toBe(false); localStorage.clear();
	const reset = Wave.prototype.resetEffect; expect(installQuietWave()).toBe(true); expect(Wave.prototype.resetEffect).toBe(quietReset); expect(Wave.prototype.resetEffect).not.toBe(reset); expect(installQuietWave()).toBe(false);
});
test('🔴 锁滚动:写在 body 上、按记数归还,原来的内联样式不丢', ()=>{
	document.body.style.overflowY = 'scroll'; const before = styles();
	lockPageScroll(); lockPageScroll(); expect(document.body.style.overflowY).toBe('hidden'); expect(styles()).toBe(before);
	unlockPageScroll(); expect(document.body.style.overflowY).toBe('hidden'); unlockPageScroll(); expect(document.body.style.overflowY).toBe('scroll'); unlockPageScroll(); expect(document.body.style.overflowY).toBe('scroll');
});
test('钩子:开时锁、关时还、卸载时也还;关掉开关走全页样式', ()=>{
	const Box = ({ open })=>{ useScrollLocker(open); return null; }; const draw = (open)=>act(()=>{ ReactDOM.render(<Box open={open} />, host); });
	draw(true); expect(document.body.style.overflowY).toBe('hidden'); draw(false); expect(document.body.style.overflowY).toBe(''); draw(true); act(()=>{ ReactDOM.unmountComponentAtNode(host); }); expect(document.body.style.overflowY).toBe('');
	localStorage.setItem('horosa.perf.quietPageStyles', '0'); const before = styles(); draw(true); expect(styles()).toBe(before + 1); act(()=>{ ReactDOM.unmountComponentAtNode(host); }); expect(styles()).toBe(before);
});
test('🔴 接线:构建换件指向本件,组件库仍从那里取(升级后路径变了要在这里红)', ()=>{
	const rc = fs.readFileSync(path.join(ROOT, '.umirc.js'), 'utf8'); expect(rc).toContain('NormalModuleReplacementPlugin'); expect(rc).toContain('src/utils/quietScrollLock.js');
	expect(fs.readFileSync(path.join(ROOT, 'node_modules/@rc-component/portal/es/Portal.js'), 'utf8')).toMatch(/from ["']\.\/useScrollLocker["']/);
	const wave = fs.readFileSync(path.join(ROOT, 'node_modules/antd/es/_util/wave.js'), 'utf8'); ['_this.onClick(node, waveColor)', 'key: "resetEffect"', 'key: "getAttributeName"', '_this.onTransitionStart = ', '_this.onTransitionEnd = '].forEach((k)=>expect(wave).toContain(k));
	expect(fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8')).toContain('installQuietWave();');
});
