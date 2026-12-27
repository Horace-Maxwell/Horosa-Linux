// 样式里 content 写死的汉字,界面语言的显示层转换够不着:缺省写简体,繁体 / 日文 / 英文各要有自己的一份;
// 字形本来就相同的语言不必另写,登记在 SAME。
import fs from 'fs';
import path from 'path';

const SRC = path.resolve(__dirname, '../..');
const walk = (dir, out)=>{ fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
	if(e.name === '__tests__' || e.name === 'node_modules' || e.name.startsWith('.umi')){ return; }
	const p = path.join(dir, e.name);
	if(e.isDirectory()){ walk(p, out); }else if(/\.(less|css)$/.test(e.name)){ out.push(p); }
}); return out; };
const bare = (s)=>s.replace(/\/\*[\s\S]*?\*\//g, (m)=>m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
const SAME = { 令: ['hant', 'ja'], 到: ['hant'] };

// 一份样式 → [{ text, sel(去掉语言前缀的末段选择器), lang }]
export function contentRules(src){
	const out = [], stack = [];
	let buf = '';
	const flush = ()=>{
		const m = /content\s*:\s*(['"])(.*?)\1/.exec(buf);
		if(m){
			const full = stack.join(' ');
			const lang = /data-horosa-script='(\w+)'/.exec(full);
			out.push({ text: m[2], lang: lang ? lang[1] : '', sel: full.replace(/\s+/g, ' ').split(' ').filter((x)=>!/data-horosa-script|^:global$|workspace-shell/.test(x)).join(' ') });
		}
		buf = '';
	};
	Array.from(bare(src)).forEach((c)=>{
		if(c === '{'){ stack.push(buf.trim()); buf = ''; }
		else if(c === '}'){ flush(); stack.pop(); }
		else if(c === ';'){ flush(); }
		else{ buf += c; }
	});
	return out;
}

describe('样式里写死的汉字', ()=>{
	test('每一处都有繁体 / 日文 / 英文的写法', ()=>{
		const bad = []; let seen = 0;
		walk(SRC, []).forEach((f)=>{
			const rules = contentRules(fs.readFileSync(f, 'utf8'));
			rules.filter((r)=>!r.lang && /[\u3400-\u9fff]/.test(r.text)).forEach((r)=>{
				seen += 1;
				['hant', 'ja', 'en'].filter((l)=>(SAME[r.text] || []).indexOf(l) < 0).forEach((l)=>{
					if(!rules.some((x)=>x.lang === l && x.sel === r.sel)){ bad.push(`${path.relative(SRC, f)} 「${r.text}」缺 ${l}`); }
				});
			});
		});
		expect(bad).toEqual([]);
		expect(seen).toBeGreaterThan(0);
	});
	test('判别力', ()=>{
		expect(contentRules(".a { .b::before { content: '从'; } }\n:root[data-horosa-script='en'] .a .b::before { content: 'From' }\n// content: '无'")).toEqual([
			{ text: '从', lang: '', sel: '.a .b::before' }, { text: 'From', lang: 'en', sel: '.a .b::before' },
		]);
	});
});
