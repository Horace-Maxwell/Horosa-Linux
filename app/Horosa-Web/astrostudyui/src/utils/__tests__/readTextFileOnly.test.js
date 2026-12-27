// 用户给的文字文件一律经 decodeText.readTextFile / decodeTextSmart 读(先认编码);readAsText 恒按 UTF-8,GBK / Big5 / Shift_JIS 的表格会成乱码。
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../..');
const walk = (dir)=>fs.readdirSync(dir, { withFileTypes: true }).reduce((out, e)=>{
	const p = path.join(dir, e.name);
	if(e.isDirectory()){ return /^(\.umi.*|__tests__|test|node_modules)$/.test(e.name) ? out : out.concat(walk(p)); }
	return /\.js$/.test(e.name) ? out.concat(p) : out;
}, []);

test('源码里没有 readAsText( 调用', ()=>{
	const hit = walk(SRC).filter((f)=>/\breadAsText\s*\(/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''))).map((f)=>path.relative(SRC, f));
	expect(hit).toEqual([]);
});
