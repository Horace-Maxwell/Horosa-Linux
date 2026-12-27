/**
 * LESS 会把「数 / 数」当除法算:grid-column: 4 / -1 编译成 -4,那一格落到倒数第四条线上 ——
 * 参评总表窄栏里「还没起运…」一句因此压在年份上(2026-12-26)。
 * 网格线写成「数 / 数」时必须用 ~"…" 包起来(或 start / end 分写);「2 / span 3」不受影响。
 */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '../..');
const lessFiles = (dir)=>fs.readdirSync(dir, { withFileTypes: true }).flatMap((e)=>{
	const p = path.join(dir, e.name);
	if(e.isDirectory()){ return /^(\.umi|node_modules)/.test(e.name) ? [] : lessFiles(p); }
	return e.name.endsWith('.less') ? [p] : [];
});
const BAD = /grid-(?:row|column|area)(?:-start|-end)?\s*:\s*-?\d+\s*\/\s*-?\d+/g;

test('网格线的「数 / 数」没有裸写的', ()=>{
	const files = lessFiles(SRC);
	expect(files.length).toBeGreaterThan(60);
	const hits = files.flatMap((f)=>(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').match(BAD) || []).map((m)=>`${path.relative(SRC, f)}: ${m}`));
	expect(hits).toEqual([]);
	expect('grid-column: 4 / -1;'.match(BAD)).toBeTruthy();
	expect('grid-column: ~"4 / -1";'.match(BAD)).toBeNull();
});
