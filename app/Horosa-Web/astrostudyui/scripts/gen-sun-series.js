#!/usr/bin/env node
// 均时差用的太阳黄经级数与 ΔT 表:从 lunar-javascript 抽出前 60 项,写成 Java 与 Python 各一份 ——
// 前端(timeFrame.js)、Java(RealSunTimeOffset)、Python(realsuntime.py)三处用同一张表,算出来逐位相同。
// 用法:node scripts/gen-sun-series.js [--check]
const fs = require('fs');
const path = require('path');
const { ShouXingUtil: S } = require('lunar-javascript');

const TERMS = 60;
const root = path.join(__dirname, '..', '..');
const series = [];
const X = S.XL0;
const n0All = X[2] - X[1];
for(let i = 0; i < 6; i++){
	const from = Math.floor(X[1 + i]);
	const to = Math.floor(X[2 + i]);
	let end = from;
	if(to > from){
		end = Math.min(to, Math.floor((3 * TERMS * (to - from) / n0All + 0.5) + from) + (i ? 3 : 0));
	}
	const row = [];
	for(let j = from; j < end; j += 3){ row.push(X[j], X[j + 1], X[j + 2]); }
	series.push(row);
}
const deltaT = S.DT_AT;
const wrap = (list, tab)=>{
	const out = [];
	const nums = list.map((x)=>(Number.isInteger(x) ? `${x}.0` : `${x}`));
	for(let i = 0; i < nums.length; i += 12){ out.push(tab + nums.slice(i, i + 12).join(', ')); }
	return out.join(',\n');
};
const NOTE = '由 astrostudyui/scripts/gen-sun-series.js 生成,勿手改(--check 核对)。';
const java = `package spacex.astrostudy.model;

/** 太阳黄经级数(地心,前 ${TERMS} 项)与 ΔT 表。${NOTE} */
final class SunSeries {
	private SunSeries() {
	}

	static final double SCALE = ${X[0]}.0;
	/** 每一行是时间的一个幂次;三个数一组:振幅、初相、频率。 */
	static final double[][] LON = {
${series.map((r)=>(r.length ? `		{\n${wrap(r, '\t\t\t')}\n		}` : '		{}')).join(',\n')}
	};
	/** 五个数一组:起始年、三次多项式系数;最后两个数是表尾年份与那一年的值。 */
	static final double[] DELTA_T = {
${wrap(deltaT, '\t\t')}
	};
}
`;
const py = `# -*- coding: utf-8 -*-
"""太阳黄经级数(地心,前 ${TERMS} 项)与 ΔT 表。${NOTE}"""

SCALE = ${X[0]}.0
# 每一行是时间的一个幂次;三个数一组:振幅、初相、频率
LON = (
${series.map((r)=>(r.length ? `    (\n${wrap(r, '        ')},\n    )` : '    ()')).join(',\n')},
)
# 五个数一组:起始年、三次多项式系数;最后两个数是表尾年份与那一年的值
DELTA_T = (
${wrap(deltaT, '    ')},
)
`;
const targets = [
	[path.join(root, 'astrostudysrv/astrostudy/src/main/java/spacex/astrostudy/model/SunSeries.java'), java],
	[path.join(root, 'astropy/astrostudy/jieqi/sun_series.py'), py],
];
if(process.argv.includes('--check')){
	const stale = targets.filter(([f, text])=>!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text).map(([f])=>path.relative(root, f));
	if(stale.length){ console.error(`与排历库不一致,重跑 node scripts/gen-sun-series.js:${stale.join('、')}`); process.exit(1); }
	console.log('太阳级数两份表与排历库一致');
}else{
	targets.forEach(([f, text])=>fs.writeFileSync(f, text));
	console.log(series.map((r)=>r.length / 3).join(' '), 'ΔT', deltaT.length);
}
