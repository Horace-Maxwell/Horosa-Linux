// 界面上的中文句子一律用全角标点(，；：！？)。半角标点夹在两个汉字中间 = 排版露怯,四种语言里中文与日文都看得出来。
// 普查 src 里每一个字面量(字符串 / 模板串 / JSX 文字),命中即红;下面几类不进界面或必须照原样,登记理由。
const fs = require('fs');
const path = require('path');
const { parse } = require('@babel/parser');

const SRC = path.join(__dirname, '../..');
const HALF = /[㐀-鿿][,;:!?][㐀-鿿]/;

const EXEMPT = [
	[/[sS]napshot/, '挂载 / 导出给 AI 的正文:段头与行式是消费方认的格式,改字会让旧存档对不上'],
	[/^utils\/(aiAnalysis|aiExport|aiReview|aiBestOfN|dianjiAskThreads|aiAgent\/(protocol|textProtocol)|aiTools\/prompts)/, '提示词、导出管线与控制台日志'],
	[/^utils\/(perfCoverageManifest|techniqueOnboardingContract)\.js$/, '开发用登记表,不上屏'],
	[/shaders\.js$/, '显卡程序里的注释'],
	[/^components\/guolao\/guolaoData\.js$/, '庙旺表的「支:档」是数据键'],
	[/^components\/liureng\/LRZhanDuanDoc\.js$/, '占断表的「类:值」是查表的键'],
	[/^components\/(guice\/GuiceControls|yanqin\/YanQinBranchPanel)\.js$/, '要照着打的写法(平,去,平,上)与笔画键'],
	[/^components\/help\/(JieqiHelpDoc|AIAnalysisHelpDoc)\.js$|^utils\/techniqueMountSettings\/schema\.js$/, '要照着打的格式(时:分:秒、名字:标签=默认值、午:母:female 子)'],
	[/^components\/zeri\/zeriSkyReading\.js$|^divination\/zeri\/\w+ConditionTypes\.js$/, '择日引擎的实测值文本,读数页按这个格式拆'],
];

function walk(dir){
	return fs.readdirSync(dir, { withFileTypes: true }).reduce((out, e)=>{
		const p = path.join(dir, e.name);
		if(e.isDirectory()){ return /^(__tests__|\.umi.*)$/.test(e.name) ? out : out.concat(walk(p)); }
		return /\.js$/.test(e.name) && !/\.test\.js$/.test(e.name) ? out.concat(p) : out;
	}, []);
}

function halfWidthLiterals(code){
	const ast = parse(code, { sourceType: 'module', tokens: true, plugins: ['jsx', 'classProperties', 'optionalChaining', 'nullishCoalescingOperator', 'dynamicImport', 'objectRestSpread'] });
	return ast.tokens.filter((t)=>typeof t.value === 'string' && t.type !== 'CommentLine' && t.type !== 'CommentBlock' && HALF.test(t.value))
		.map((t)=>`${t.loc.start.line} ${t.value.match(/.{0,10}[㐀-鿿][,;:!?][㐀-鿿].{0,10}/)[0]}`);
}

describe('中文标点的宽度', ()=>{
	it('认得出三种写法里的半角标点;注释、英文与数字之间的不算', ()=>{
		expect(halfWidthLiterals("const a = '先看这里,再看那里';")).toHaveLength(1);
		expect(halfWidthLiterals('const a = `共 ${n} 条;点一下展开`;')).toHaveLength(1);
		expect(halfWidthLiterals('const a = <p>还没起盘:先选命盘</p>;')).toHaveLength(1);
		expect(halfWidthLiterals("// 说明:只在这里\nconst a = '08:00, 09:30 之间';")).toHaveLength(0);
	});
	it('界面源码里没有夹在汉字中间的半角标点', ()=>{
		const bad = [];
		const used = new Set();
		walk(SRC).forEach((file)=>{
			const code = fs.readFileSync(file, 'utf8');
			if(!HALF.test(code)){ return; }
			const rel = path.relative(SRC, file).split(path.sep).join('/');
			const hits = halfWidthLiterals(code);
			if(!hits.length){ return; }
			const why = EXEMPT.findIndex(([re])=>re.test(rel));
			if(why >= 0){ used.add(why); return; }
			hits.forEach((h)=>bad.push(`${rel}:${h}`));
		});
		expect(bad).toEqual([]);
		expect(EXEMPT.filter((_, i)=>!used.has(i)).map(([re])=>`${re}`)).toEqual([]);   // 已经没有命中的登记要删掉
	});
});
