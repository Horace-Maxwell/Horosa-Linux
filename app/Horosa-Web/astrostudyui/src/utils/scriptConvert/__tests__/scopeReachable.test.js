// 分页的译文规则要挂在界面真会用到的分区上:主页签名,或源码里写明的 data-horosa-i18n / i18nScope。
// 只写子页名(「yizhangjing」「heluo」)的规则界面上永远不生效 —— 单测给它子页名时却是绿的,看不出来。
const fs = require('fs');
const path = require('path');
const { SUB_PAGES, MAIN_OF, foldSubPages } = require('../../../../scripts/i18n-subpages');

const UI = path.resolve(__dirname, '../../../..');
const CONV = path.join(UI, 'src/utils/scriptConvert');
const read = (f)=>fs.readFileSync(path.join(CONV, f), 'utf8');

// 源码里真写在界面上的分区名(个别子页给自己的一块写了 data-horosa-i18n,如「babylon auxchart」)
const written = new Set();
(function walk(d){ fs.readdirSync(d, { withFileTypes: true }).forEach((e)=>{
	const p = path.join(d, e.name);
	if(e.isDirectory()){ if(e.name !== '__tests__'){ walk(p); } return; }
	if(!/\.js$/.test(e.name)){ return; }
	(fs.readFileSync(p, 'utf8').match(/(?:data-horosa-i18n|i18nScope|scope)=["']([A-Za-z0-9 ]+)["']/g) || []).forEach((m)=>m.replace(/^.*?=["']|["']$/g, '').split(' ').forEach((x)=>written.add(x)));
}); }(path.join(UI, 'src/components')));

test('按子页名挂的规则都带上了主页签', ()=>{
	const files = fs.readdirSync(path.join(CONV, 'catalog')).filter((f)=>/\.js$/.test(f)).map((f)=>`catalog/${f}`)
		.concat(fs.readdirSync(CONV).filter((f)=>/Ja\.js$/.test(f)));
	const bad = [];
	files.forEach((f)=>{
		(read(f).match(/\[(?:'[A-Za-z0-9]+'(?:, )?)+\](?=\]|;)/g) || []).forEach((a)=>{
			const names = a.match(/[A-Za-z0-9]+/g);
			const subs = names.filter((x)=>MAIN_OF[x] && !written.has(x));
			if(subs.length && !names.some((x)=>SUB_PAGES[x] || !MAIN_OF[x] || written.has(x))){ bad.push(`${f} ${a}`); }
		});
	});
	expect(bad).toEqual([]);
});

test('生成好的对照里,子页名下的词主页签那份也查得到', ()=>{
	['en', 'ja'].forEach((L)=>{
		const scoped = JSON.parse(read(`${L}/scoped.json`));
		const miss = [];
		Object.keys(MAIN_OF).forEach((sub)=>Object.keys(scoped[sub] || {}).forEach((zh)=>{
			if(Array.from(zh).length > 1 && !(zh in (scoped[MAIN_OF[sub]] || {}))){ miss.push(`${L} ${sub} ${zh}`); }
		}));
		expect(miss).toEqual([]);
	});
});

test('并入主页签:已有的不动、单字不并', ()=>{
	const t = { heluo: { 卦义: 'A', 大限: 'B', 旺: 'C' }, shusuan: { 大限: 'own' } };
	expect(foldSubPages(t)).toBe(1);
	expect(t.shusuan).toEqual({ 大限: 'own', 卦义: 'A' });
});
