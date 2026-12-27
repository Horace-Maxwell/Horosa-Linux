// 后端(Python / Java)写好整句直接给界面看的中文,英文 / 日文靠「整句对整句」换译文:源句标点是半角、译文表的键是全角
// (或反过来),那一句就静静地留在中文。普查后端源码里的字面量:只差标点宽度就能对上译文键的,一律报出来。
const fs = require('fs');
const path = require('path');
const { enT2s } = require('../scriptConvert/enT2s');
const phrases = require('../scriptConvert/en/phrases.json');

const ROOT = path.join(__dirname, '../../../..');
const FULL = { ',': '，', ';': '；', ':': '：', '!': '！', '?': '？' };
const HAN_MARK = /([㐀-鿿)）」』】])([,;:!?])(?=[㐀-鿿「『]|$)/g;
const widen = (s)=>s.replace(HAN_MARK, (m, head, mark)=>head + FULL[mark]);

function sources(dir, ext){
	return fs.readdirSync(dir, { withFileTypes: true }).reduce((out, e)=>{
		const p = path.join(dir, e.name);
		if(e.isDirectory()){ return /^(tests?|target|__pycache__|node_modules|\..*)$/.test(e.name) ? out : out.concat(sources(p, ext)); }
		return e.name.endsWith(ext) ? out.concat(p) : out;
	}, []);
}
// 同一行里相邻的几段、括号里换行接着写的几段,各自成句也要认:整串与逐段都查
function literalsOf(code){
	const one = [...code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)];
	const out = [];
	let run = null;
	one.forEach((m)=>{
		const text = m[1] !== undefined ? m[1] : m[2];
		const joined = run && /^\s*$/.test(code.slice(run.end, m.index));
		run = joined ? { text: run.text + text, end: m.index + m[0].length } : { text, end: m.index + m[0].length };
		out.push(text);
		if(joined){ out.push(run.text); }
	});
	return out;
}
export function keysMissedByWidth(code, table){
	return Array.from(new Set(literalsOf(code))).filter((s)=>s.length > 4 && s.search(HAN_MARK) >= 0).map(enT2s)
		.filter((s)=>!Object.prototype.hasOwnProperty.call(table, s) && Object.prototype.hasOwnProperty.call(table, widen(s)));
}

describe('后端句子与译文键的标点同宽', ()=>{
	it('认得出只差标点宽度的句子(单行、分行接写都认);对得上的不报', ()=>{
		const table = { '寅午戌三宫为得地，科甲之宿': 'x', '先看这里；再看那里，最后看这': 'y', '只有半角,才对得上': 'z' };
		expect(keysMissedByWidth('note = "寅午戌三宮為得地,科甲之宿"', table)).toHaveLength(1);
		expect(keysMissedByWidth('note = ("先看這裡;"\n    "再看那裡,最後看這")', { '先看这里；再看那里，最后看这': 'y' }).length).toBeGreaterThan(0);
		expect(keysMissedByWidth('a = "只有半角,才對得上"\nb = "寅午戌三宮為得地，科甲之宿"', table)).toHaveLength(0);
	});
	it('普查 Python 引擎、内置引擎与 Java 服务', ()=>{
		const files = [...sources(path.join(ROOT, 'astropy'), '.py'), ...sources(path.join(ROOT, 'vendor'), '.py'), ...sources(path.join(ROOT, 'astrostudysrv'), '.java')];
		expect(files.length).toBeGreaterThan(300);
		const bad = files.reduce((out, f)=>out.concat(keysMissedByWidth(fs.readFileSync(f, 'utf8'), phrases).map((s)=>`${path.relative(ROOT, f)}: ${s}`)), []);
		expect(bad).toEqual([]);
	});
});
