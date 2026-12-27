// 把星历库(astronomy-engine)级数求和的 for…of / 解构循环改写成按下标取:打包时那种写法会被编译成逐项走迭代器的辅助函数,
// 一次求位置要走上千项,慢一倍多。只换循环头,求和次序不变 —— 结果逐位相同(astronomyPlainLoops.test.js 对拍)。
// 库升级后循环的写法变了就直接报错,不静默退回慢的那份。
const TRIPLE = /for \(let \[(\w+), (\w+), (\w+)\] of ([\w.]+)\)/g;
const SERIES = /for \(let series of formula\)/g;
function rewrite(source){
	let triples = 0; let series = 0;
	const out = source
		.replace(TRIPLE, (m, a, b, c, list)=>{ triples += 1; return `for (let $i = 0, $q, ${a}, ${b}, ${c}; $i < ${list}.length && ($q = ${list}[$i], ${a} = $q[0], ${b} = $q[1], ${c} = $q[2], true); ++$i)`; })
		.replace(SERIES, ()=>{ series += 1; return 'for (let $j = 0, series; $j < formula.length && (series = formula[$j], true); ++$j)'; });
	if(triples < 6 || series < 2){ throw new Error(`astronomy-engine 的级数循环写法变了(认到 ${triples} 处三元、${series} 处外层),scripts/plain-loops-loader.js 要跟着改`); }
	return out;
}
module.exports = function plainLoops(source){ return rewrite(String(source)); };
module.exports.rewrite = rewrite;
