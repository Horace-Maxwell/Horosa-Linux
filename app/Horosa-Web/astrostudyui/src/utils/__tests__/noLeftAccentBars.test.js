// 界面里不用左侧彩色竖条表示「这一块是什么」:吉凶 / 类别用标题前的小圆点或标签的颜色,引文用浅底,层级用 1px 中性细线。
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '..', '..');
// 真是在画图形的:箭头、旗杆、图例里的竖线、盘上的连线
const DRAWN = {
	'components/xingming/xingming.less': '连线末端的箭头',
	'layouts/app/03-bazi.less': '四柱细盘的连线与箭头',
	'layouts/app/19-cnx-divination.less': '罗盘 / 签筒上的三角',
};
const walk = (dir, out = [])=>{
	fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
		if(e.name === '__tests__' || e.name.indexOf('.umi') === 0){ return; }
		const p = path.join(dir, e.name);
		if(e.isDirectory()){ walk(p, out); } else if(/\.(less|js)$/.test(e.name)){ out.push(p); }
	});
	return out;
};
const code = (s)=>s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
// 宽 2px 起、不是透明、不是给三角形让位的左边线;或往里压的左侧阴影条
function leftBars(src){
	const out = [];
	code(src).split('\n').forEach((line)=>{
		const m = /border-?[lL]eft(?:-width|Width)?\s*:\s*['"`]?\s*([\d.]+)px([^;,}]*)/.exec(line);
		if(m && Number(m[1]) >= 2 && !/transparent/.test(m[2])){ out.push(line.trim().slice(0, 120)); }
		if(/box-?[sS]hadow\s*:\s*['"`]?\s*inset\s+[2-9](?:\.\d+)?px\s+0\s+0\b/.test(line)){ out.push(line.trim().slice(0, 120)); }
	});
	return out;
}
// 用 2~6px 宽的实心小方块拼出来的竖条(::before 或行内 span),同样算
function blockBars(src){
	const out = [];
	const text = code(src);
	const solid = (w, h, body)=>w >= 2 && w <= 6 && h >= 10 && h <= 40 && /background/.test(body);
	const less = /([^{}]*)\{([^{}]*)\}/g;
	for(let m = less.exec(text); m; m = less.exec(text)){
		const body = m[2];
		if(!/content\s*:/.test(body)){ continue; }
		const w = /(?:^|[^-\w])width\s*:\s*([\d.]+)px/.exec(body);
		const h = /(?:^|[^-\w])height\s*:\s*([\d.]+)px/.exec(body);
		const stretched = /(?:^|[^-\w])top\s*:/.test(body) && /(?:^|[^-\w])bottom\s*:/.test(body) && /(?:^|[^-\w])left\s*:\s*0/.test(body);
		if(w && solid(Number(w[1]), h ? Number(h[1]) : (stretched ? 20 : 0), body)){ out.push(body.replace(/\s+/g, ' ').trim().slice(0, 120)); }
	}
	const inline = /style=\{\{([^}]*)\}\}\s*\/>/g;
	for(let m = inline.exec(text); m; m = inline.exec(text)){
		const w = /(?:^|[^-\w])width\s*:\s*([\d.]+)\b/.exec(m[1]);
		const h = /(?:^|[^-\w])(?:minHeight|height)\s*:\s*([\d.]+)\b/.exec(m[1]);
		if(w && h && solid(Number(w[1]), Number(h[1]), m[1])){ out.push(m[1].trim().slice(0, 120)); }
	}
	return out;
}

describe('不画左侧彩色竖条', ()=>{
	it('判别力:竖条认得出,箭头让位的透明边 / 1px 细线不误报', ()=>{
		expect(leftBars('.a { border-left: 3px solid var(--horosa-gold); }')).toHaveLength(1);
		expect(leftBars('.a { border-left-width: 3px; }')).toHaveLength(1);
		expect(leftBars("style={{ borderLeft: `3px solid ${col}` }}")).toHaveLength(1);
		expect(leftBars('.a { box-shadow: inset 3px 0 0 var(--horosa-cinnabar); }')).toHaveLength(1);
		expect(leftBars('.a { border-left: 8px solid transparent; }\n.b { border-left: 1px solid var(--horosa-border); }\n// border-left: 3px solid red')).toEqual([]);
	});

	it('判别力:小方块拼的竖条认得出,圆点 / 横线 / 图标不误报', ()=>{
		expect(blockBars(".a { &::before { content: ''; width: 3px; height: 13px; background: var(--horosa-gold); } }")).toHaveLength(1);
		expect(blockBars(".a::before { content: ''; position: absolute; left: 0; top: 3px; bottom: 3px; width: 3px; background: gold; }")).toHaveLength(1);
		expect(blockBars('<span style={{ width: 3, height: 14, background: ACC }} />')).toHaveLength(1);
		expect(blockBars(".dot::before { content: ''; width: 6px; height: 6px; background: gold; }\n.line::after { content: ''; height: 2px; width: 40px; background: gold; }")).toEqual([]);
	});

	it('全站没有新的竖条', ()=>{
		const bad = [];
		walk(SRC).forEach((p)=>{
			const rel = path.relative(SRC, p).split(path.sep).join('/');
			if(DRAWN[rel]){ return; }
			const src = fs.readFileSync(p, 'utf8');
			leftBars(src).concat(blockBars(src)).forEach((line)=>bad.push(`${rel}: ${line}`));
		});
		expect(bad).toEqual([]);
	});

	it('登记不过期', ()=>{
		Object.keys(DRAWN).forEach((rel)=>{ expect([rel, leftBars(fs.readFileSync(path.join(SRC, rel), 'utf8')).length > 0]).toEqual([rel, true]); });
	});
});
