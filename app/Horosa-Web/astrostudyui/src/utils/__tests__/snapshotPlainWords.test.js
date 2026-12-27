// 各技法写给 AI 与导出的快照里只有盘面的话:程序怎么分工、数据有没有采、照着什么规矩写,不进正文。
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const DIRS = ['components', 'divination', 'utils/aiAnalysisContext', 'utils/astroAiSnapshot'];
const BAD = /后端|纯前端|权威源|臆造|待校|未采[^纳用信]|故不实现/;

function walk(dir, out = []){
	fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
		if(e.name === '__tests__' || e.name === 'help'){ return; }
		const full = path.join(dir, e.name);
		if(e.isDirectory()){ walk(full, out); }
		else if(/snapshot/i.test(e.name) && /\.js$/.test(e.name)){ out.push(full); }
	});
	return out;
}
// 行注释与块注释不算
const codeOf = (text)=>text.replace(/\/\*[\s\S]*?\*\//g, (m)=>m.replace(/[^\n]/g, ' ')).split('\n').map((l)=>l.replace(/(^|[\s;,{}()])\/\/.*$/, '$1'));

test('写快照的文件里,字符串没有开发用语', ()=>{
	const files = DIRS.reduce((l, d)=>l.concat(walk(path.join(ROOT, d))), []);
	expect(files.length).toBeGreaterThan(40);
	const hits = [];
	files.forEach((f)=>codeOf(fs.readFileSync(f, 'utf8')).forEach((l, i)=>{
		(l.match(/'[^']*'|"[^"]*"|`[^`]*`/g) || []).forEach((s)=>{ if(BAD.test(s)){ hits.push(`${path.relative(ROOT, f)}:${i + 1} ${s.slice(0, 80)}`); } });
	}));
	expect(hits).toEqual([]);
});
