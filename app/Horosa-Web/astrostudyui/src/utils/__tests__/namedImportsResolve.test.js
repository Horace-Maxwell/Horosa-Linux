// 源码里按名字引进来的东西,那个文件里都真有:webpack 对引不到的名字只给一句提示、照样出包,用到时才报「不是函数」或悄悄变成 undefined。
// 只看相对路径的 import / export … from;整包引入(import * as)与按 CommonJS 导出的文件不判。
import fs from 'fs';
import path from 'path';
import * as parser from '@babel/parser';

const SRC = path.join(__dirname, '..', '..');
const OPTS = { sourceType: 'module', errorRecovery: true, plugins: ['jsx', 'classProperties', 'dynamicImport', 'optionalChaining', 'nullishCoalescingOperator', 'exportDefaultFrom', 'exportNamespaceFrom', 'decorators-legacy'] };

function walk(dir, out){
	fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
		const p = path.join(dir, e.name);
		if(e.isDirectory()){ if(e.name !== '__tests__' && !e.name.startsWith('.')){ walk(p, out); } }
		else if(/\.jsx?$/.test(e.name)){ out.push(p); }
	});
	return out;
}
function resolveRel(from, spec){
	const base = path.resolve(path.dirname(from), spec);
	return [base, `${base}.js`, `${base}.jsx`, path.join(base, 'index.js')].find((c)=>fs.existsSync(c) && fs.statSync(c).isFile()) || null;
}
const memo = new Map();
function infoOf(file){
	if(memo.has(file)){ return memo.get(file); }
	const o = { names: new Set(), stars: [], opaque: !/\.jsx?$/.test(file), wants: [] };
	memo.set(file, o);
	if(o.opaque){ return o; }
	const text = fs.readFileSync(file, 'utf8');
	if(/\bmodule\.exports|\bexports\./.test(text)){ o.opaque = true; }
	const bind = (n)=>{
		if(!n){ return; }
		if(n.type === 'Identifier'){ o.names.add(n.name); }
		else if(n.type === 'ObjectPattern'){ n.properties.forEach((p)=>bind(p.value || p.argument)); }
		else if(n.type === 'ArrayPattern'){ n.elements.forEach(bind); }
		else if(n.type === 'AssignmentPattern'){ bind(n.left); }
	};
	parser.parse(text, OPTS).program.body.forEach((n)=>{
		const line = n.loc.start.line;
		if(n.type === 'ImportDeclaration'){
			n.specifiers.filter((s)=>s.type !== 'ImportNamespaceSpecifier').forEach((s)=>o.wants.push({ spec: n.source.value, name: s.type === 'ImportDefaultSpecifier' ? 'default' : (s.imported.name || s.imported.value), line }));
		}else if(n.type === 'ExportNamedDeclaration'){
			n.specifiers.forEach((s)=>{
				o.names.add(s.exported.name || s.exported.value);
				if(n.source && s.type === 'ExportSpecifier'){ o.wants.push({ spec: n.source.value, name: s.local.name, line }); }
			});
			if(n.declaration){ (n.declaration.declarations || [n.declaration]).forEach((d)=>bind(d.id)); }
		}else if(n.type === 'ExportDefaultDeclaration'){ o.names.add('default'); }
		else if(n.type === 'ExportAllDeclaration'){ o.stars.push(n.source.value); }
	});
	return o;
}
function provides(file, name, seen = new Set()){
	if(seen.has(file)){ return false; }
	seen.add(file);
	const o = infoOf(file);
	if(o.opaque || o.names.has(name)){ return true; }
	return name !== 'default' && o.stars.some((s)=>{ const r = resolveRel(file, s); return !r || provides(r, name, seen); });
}

test('🔴 源码里按名字引进来的东西都存在', ()=>{
	const files = walk(SRC, []);
	expect(files.length).toBeGreaterThan(1500);
	let checked = 0;
	const bad = [];
	files.forEach((f)=>infoOf(f).wants.forEach(({ spec, name, line })=>{
		if(!spec.startsWith('.')){ return; }
		checked += 1;
		const target = resolveRel(f, spec);
		if(!target || !provides(target, name)){ bad.push(`${path.relative(SRC, f)}:${line} ${spec} 里没有 ${name}`); }
	}));
	expect(checked).toBeGreaterThan(5000);
	expect(bad).toEqual([]);
}, 60000);
