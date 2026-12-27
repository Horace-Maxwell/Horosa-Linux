// 多行字的上下对齐:系统网页视图不把 text 上的 dominant-baseline 传给里面的 tspan,整段字会比画的位置高出大半行
// (太乙盘左上角第一行就这样顶出了盘边)。写了对齐的 text,里面每个 tspan 都要自己再写一遍。
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../components');
const walk = (d)=>fs.readdirSync(d, { withFileTypes: true }).reduce((a, e)=>(e.name === '__tests__' ? a : a.concat(e.isDirectory() ? walk(path.join(d, e.name)) : (/\.jsx?$/.test(e.name) ? [path.join(d, e.name)] : []))), []);

it('text 写了上下对齐,里面的 tspan 也写', ()=>{
	const bad = [];
	let seen = 0;
	walk(ROOT).forEach((f)=>{
		const s = fs.readFileSync(f, 'utf8');
		if(s.indexOf('tspan') < 0){ return; }
		const at = (i)=>`${path.relative(ROOT, f)}:${s.slice(0, i).split('\n').length}`;
		const jsx = /<text\b(?:[^>]|=>)*?ominantBaseline(?:[^>]|=>)*?>/g;
		for(let m = jsx.exec(s); m; m = jsx.exec(s)){
			const body = s.slice(m.index + m[0].length, s.indexOf('</text>', m.index));
			(body.match(/<tspan\b[^>]*/g) || []).forEach((t)=>{ seen += 1; if(!/ominantBaseline/.test(t)){ bad.push(at(m.index)); } });
		}
		const d3 = /append\('tspan'\)[^;]*;/g;
		if(/attr\('dominant-baseline'/.test(s)){ for(let m = d3.exec(s); m; m = d3.exec(s)){ seen += 1; if(m[0].indexOf("'dominant-baseline'") < 0){ bad.push(at(m.index)); } } }
	});
	expect(seen).toBeGreaterThan(8);
	expect(bad).toEqual([]);
});
