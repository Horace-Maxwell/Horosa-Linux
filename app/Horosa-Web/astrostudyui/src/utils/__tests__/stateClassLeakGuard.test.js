// 状态小类名(.is-xx / .has-xx)不许单独成一条规则:它们全站都在用(方向、选中、忙、空……),
// 某一页写一条光秃秃的 `.is-down { color: 红 }`,别的页同名的元素就跟着变红。
// 由来:某一页的 .is-up / .is-down 漏到全站,把竖排页签条底下「还有 N 项」染成了红字。
// 写法:前面带上本页自己的类名(.lcv-table .is-down),或与自己的类连写(.xq-tab-rail-more.is-down)。
const fs = require('fs');
const path = require('path');
const { compileLessFile } = require('../../../scripts/legacy-engine-floor');

const SRC = path.join(__dirname, '..', '..');
const STATE = /^(is|has)-/;

function lessFiles(dir, out = []){
	fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
		const p = path.join(dir, e.name);
		if(e.isDirectory()){ if(!/^(\.umi|node_modules|__tests__)/.test(e.name)){ lessFiles(p, out); } }
		else if(e.name.endsWith('.less')){ out.push(p); }
	});
	return out;
}
// 按逗号拆选择器,括号里的逗号(:not(.a, .b))不算
const parts = (head)=>{ let d = 0, cur = ''; const out = []; Array.from(head).forEach((c)=>{ if(c === '('){ d += 1; } if(c === ')'){ d -= 1; } if(c === ',' && d === 0){ out.push(cur); cur = ''; } else { cur += c; } }); return out.concat(cur); };
// 编出来的样式里,一个类名都不属于某一页的选择器
export function bareStateSelectors(css){
	const out = [];
	css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{/g, (_m, head)=>{
		if(/^\s*@/.test(head)){ return ''; }
		parts(head).forEach((s)=>{
			const sel = s.trim();
			const classes = (sel.match(/\.[A-Za-z_][\w-]*/g) || []).map((c)=>c.slice(1));
			if(classes.length && classes.every((c)=>STATE.test(c)) && !/\[class|#[A-Za-z]/.test(sel)){ out.push(sel); }
		});
		return '';
	});
	return out;
}

describe('状态小类名不许单独成规则', ()=>{
	it('判据自证', ()=>{
		expect(bareStateSelectors('.is-down{color:red}')).toEqual(['.is-down']);
		expect(bareStateSelectors(":root[data-horosa-script='en'] td.is-up, .a .is-up{color:red}")).toEqual([":root[data-horosa-script='en'] td.is-up"]);
		expect(bareStateSelectors("@media (min-width:1px){.lcv-table .is-down{color:red}} [class*='lcv-'] .is-up{color:red} .xq-more.is-down{top:0}")).toEqual([]);
	});
	it('全站样式里没有', async ()=>{
		const bad = [];
		for(const f of lessFiles(SRC)){
			const css = await compileLessFile(f);
			[...new Set(bareStateSelectors(css))].forEach((s)=>bad.push(`${path.relative(SRC, f)}: ${s}`));
		}
		expect(bad).toEqual([]);
	});
});
