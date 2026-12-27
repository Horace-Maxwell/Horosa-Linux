// 去掉 antd 里两处逼浏览器当场排版的探测(WebKitGTK 上一次 4~55 毫秒):
// · detectFlexGapSupported:往 body 里塞节点量高度,看引擎认不认 flex 的 gap。Linux 版最低的 WebKitGTK 2.36 一律认。
// · Wave 点击波纹的 isHidden:每次点按钮都读 offsetParent。看不见的按钮点不到,只留 hidden 属性这一条。
// 幂等;antd 升级后对不上就报错停下。挂在 package.json 的 build / build:file。
const fs = require('fs');
const path = require('path');

const EDITS = [
	{ file: '_util/styleChecker.js', find: 'if (flexGapSupported !== undefined) {', to: 'flexGapSupported = true;\n  if (flexGapSupported !== undefined) {' },
	{ file: '_util/wave.js', find: 'return !element || element.offsetParent === null || element.hidden;', to: 'return !element || element.hidden;' },
];

let patched = 0;
['es', 'lib'].forEach((dir)=>EDITS.forEach(({ file, find, to })=>{
	const full = path.resolve(__dirname, '../node_modules/antd', dir, file);
	const src = fs.readFileSync(full, 'utf8');
	if(src.includes(to)){ return; }
	if(src.split(find).length !== 2){
		console.error(`[patch-antd-layout-reads] ❌ ${dir}/${file} 对不上,antd 可能升级了`);
		process.exit(1);
	}
	fs.writeFileSync(full, src.replace(find, to));
	patched += 1;
}));
console.log(`[patch-antd-layout-reads] patched=${patched}`);
