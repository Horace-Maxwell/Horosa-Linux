// 没有出生时刻的合成盘(组合盘)各点没有速度,相位全放在「不分」一栏:连线、解读、三维盘都要取到它;
// 有时刻的盘那一栏是停在留点上的星,历来不画。四轴自己的行与行星行重复,不取。
import { ASPECT_PHASES, aspectPhasesOf, lineAspectsOf } from '../aspectLines';

const fs = require('fs');
const path = require('path');
const still = { chart: { positionsOnly: true } };
const entry = { Exact: [{ id: 'Moon' }], Applicative: [], Separative: [{ id: 'Mars' }], None: [{ id: 'Venus' }, { id: 'Saturn' }], Obvious: [{ id: 'Sun' }] };
const ids = (l)=>l.map((x)=>x.id);

test('有时刻的盘:入相、离相、正合;「不分」不取', ()=>{
	[{ chart: {} }, { chart: { positionsOnly: false } }, {}, null].forEach((c)=>{
		expect(aspectPhasesOf(c, 'Sun')).toEqual(ASPECT_PHASES);
		expect(ids(lineAspectsOf(c, 'Sun', entry))).toEqual(['Moon', 'Mars']);
	});
});
test('组合盘:「不分」一栏也取;四轴的行照旧不取;原来那份名单不被改动', ()=>{
	expect(ids(lineAspectsOf(still, 'Sun', entry))).toEqual(['Moon', 'Mars', 'Venus', 'Saturn']);
	['Asc', 'MC', 'Desc', 'IC'].forEach((a)=>expect(ids(lineAspectsOf(still, a, entry))).toEqual(['Moon', 'Mars']));
	expect(ASPECT_PHASES).toEqual(['Exact', 'Separative', 'Applicative']);
	expect(lineAspectsOf(still, 'Sun', undefined)).toEqual([]);
});
test('画连线的几处都走这一份,不各写一遍三栏名单', ()=>{
	const src = path.join(__dirname, '..', '..');
	['components/astro/chartCircle/placement.js', 'components/astro3d/astro3dMain/chartMeshes.js', 'components/astro3d/skyball/chartSky.js', 'utils/astroPatternOverview.js'].forEach((f)=>{
		const t = fs.readFileSync(path.join(src, f), 'utf8');
		expect([f, /from '[^']*aspectLines'/.test(t)]).toEqual([f, true]);
		expect([f, /\[\s*'(?:Exact|Applicative|Separative)'\s*,\s*'(?:Exact|Applicative|Separative)'\s*,\s*'(?:Exact|Applicative|Separative)'\s*\]/.test(t)]).toEqual([f, false]);
	});
});
