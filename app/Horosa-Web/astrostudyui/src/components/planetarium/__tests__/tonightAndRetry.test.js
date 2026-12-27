// 今夜面板在极昼极夜时怎么说;计算服务没回应时不许一帧接一帧地重取
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TonightPanel } from '../PlanetariumParts';
import { SkyEngine } from '../sky/SkyEngine';

global.React = React;   // 正式构建里由打包器补上

const night = (Sun)=>({ bodies: { Sun, Moon: { state: 'up', rise: null, set: null } }, twilight: { astronomical: { state: Sun.state || null, dusk: null, dawn: null } }, planets: [], moonAge: 90, moonLit: 0.5 });
const text = (Sun)=>renderToStaticMarkup(<TonightPanel night={night(Sun)} nameOf={()=>''} events={[]} base={{ zone: 0 }} from={2461000} />).replace(/<[^>]+>/g, ' ');

test('🔴 极夜说太阳整天在地平以下,极昼说整天在地平以上,不再两种都写成「不落、不升」', ()=>{
	const down = text({ state: 'down', rise: null, set: null }); const up = text({ state: 'up', rise: null, set: null });
	expect(down).toContain('整天在地平以下'); expect(up).toContain('整天在地平以上');
	[down, up].forEach((s)=>expect(s).not.toMatch(/日落|日出|不落|不升 /));
});

test('🔴 没有天象时:失败以后停住等人点,没失败才去取', ()=>{
	const at = (failed)=>{ const e = { alive: true, awake: true, dead: false, view: { width: 800 }, jd: 2461000, rate: 0, scene: null, lookUp: ()=>{}, store: { failed }, need: jest.fn() }; SkyEngine.prototype.frame.call(e, 16); return e.need.mock.calls.length; };
	expect([at({ message: 'x' }), at(null)]).toEqual([0, 1]);
});
