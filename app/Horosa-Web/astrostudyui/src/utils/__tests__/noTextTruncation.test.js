// 界面上的文字写全:不用省略号、不限行数、不设「展开全文」。放不下就折行、加高、换排法。
// 例外只有一种:卡片 / 搜索结果上的预览,点进去就是全文 —— 逐条登记在 PREVIEW;详情页、盘面、表格、控件一律不许截。
// 列表同理:详情里不许只画前几条就停;要么全画,要么界面上写明还有多少、在哪看 —— 逐条登记在 FIRST_N。
// 样式:不许 text-overflow: ellipsis / line-clamp;代码:不许把文字切短再接「…」、不许表格列 ellipsis、不许行内 textOverflow / WebkitLineClamp。
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../..');
const walk = (dir, out)=>{ fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
	if(e.name === '__tests__' || e.name === 'node_modules' || e.name.startsWith('.umi')){ return; }
	const p = path.join(dir, e.name);
	if(e.isDirectory()){ walk(p, out); }else if(/\.(js|less)$/.test(e.name)){ out.push(p); }
}); return out; };

const bare = (src)=>src.replace(/\/\*[\s\S]*?\*\//g, (m)=>m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

export function lessHits(src){
	return bare(src).split('\n').map((l, i)=>[i + 1, l]).filter(([, l])=>/text-overflow\s*:\s*ellipsis|line-clamp\s*:\s*\d/.test(l)).map(([n])=>n);
}
export function jsHits(src){
	return bare(src).split('\n').map((l, i)=>[i + 1, l]).filter(([, l])=>(
		/textOverflow\s*:\s*['"]ellipsis|WebkitLineClamp|[{,\s]ellipsis\s*:\s*(true|\{)/.test(l)
		|| /(slice|substr|substring)\([^)]*\)(\.join\([^)]*\))?\s*\}?\s*(\+\s*['"]|)(…|\.\.\.)/.test(l)
	)).map(([n])=>n);
}

// 不是给人在界面上读的整段文字:[文件, 理由]。组件里只留指纹一类;其余都是发给模型 / 外部工具 / 日志的上限
const ALLOW = [
	['components/commtools/calc/formula.js', '小数位数极长的结果:显示 25 位小数,复制得到的是全部位数'],
	['components/dianji/DianJiReader.js', '复制摘要那一档的格式(摘 24 字 + 出处),旁边另有复制整段'],
	['components/dianji/reader/useNoteStudy.js', '发给模型的上文摘录'],
	['components/verify/VerifyMain.js', '命题指纹(64 位十六进制)只写前 16 位'],
	['utils/', '发给模型 / 外部工具 / 日志 / 诊断的长度上限,不是页面文字'],
];

// 卡片与搜索结果上的预览:[文件, 那一行样式里的选择器, 全文在哪]
const PREVIEW = [
	['components/astrodata/astrodata.less', '.adb-card .adb-card-bio', '点开卡片,详情里的「生平」'],
	['components/xuanshi/xuanshiTheme.less', '.xuanshi-preview', '点开卡片,条目自己那一页'],
	['components/xuanshi/xuanshiTheme.less', '.is-medium .xuanshi-evrow-sum', '列表密度「中」;「摘」整段展开,点标题进详情'],
	['components/xuanshi/xuanshiTheme.less', '.xuanshi-cityold', '城市榜一行,点开那座城全部写出来'],
	['components/dianji/dianjiTheme.less', 'button:first-child > span', '划线摘录,点一下翻到书里那一段'],
];
const previewLine = (file, line)=>PREVIEW.some(([f, sel])=>f === file && line.indexOf(sel) >= 0 && !/text-overflow/.test(line));

// 只画前几条的地方:[文件, 那一行里的片段, 为什么可以]。帮助文档与测试不算
const FIRST_N = [
	['components/astrodata/RollCards.js', 'TAGS_ON_CARD', '卡片预览,点开是全部标签'],
	['components/astrodata/RollIndex.js', 'kids.slice(0, 60)', '下一行写明还有多少处、怎么找'],
	['components/calendar/HuangLiMain.js', 'hd.yi.slice(0, 2)', '月历小格的预览,点那天看全部'],
	['components/calendar/HuangLiMain.js', 'hd.ji.slice(0, 2)', '同上'],
	['components/dianji/reader/DianJiEntityCard.js', 'DIST_BOOKS', '下一行写明其余多少本'],
	['components/guolao/GuoLaoElectionTable.js', 'MOIRA_PLANET_DEFS.slice(0, 7)', '只要七政,后面四个是四余'],
	['components/relative/RelativePairStage.js', 'LIST_MAX', '下一行写明其余多少张、在顶上找'],
	['components/user/ChartList.js', 'parsed.errors.slice(0, 8)', '导入出错的例子,条数另写'],
	['components/user/ChartList.js', 'parsed.errors.slice(0, 5)', '同上'],
	['components/xuanshi/XuanShiEvents.js', 'techs.slice(0, 3)', '列表预览,点标题进详情'],
	['components/xuanshi/XuanShiFigures.js', 'splitList(e.techniques).slice(0, 2)', '卡片预览'],
	['components/xuanshi/XuanShiMain.js', 'figs.slice(0, 6)', '首页几张卡,旁边有「全部」'],
	['components/xuanshi/XuanShiMicro.js', 'MICRO_RENDER_LIMIT', '下面写明只画前多少条'],
];
export function firstNHits(src){
	const lines = bare(src).split('\n');
	return lines.map((l, i)=>[i + 1, l]).filter(([n, l])=>[...l.matchAll(/\.slice\(0, ?(\d+|[A-Z][A-Z_]+)\)(\.map\(|\})/g)].some((m)=>{
		const tail = l.slice(m.index + m[0].length), head = l.slice(0, m.index);
		if(m[2] === '}'){ return /rows=\{[^}]*$/.test(head); }
		return /<[A-Za-z>]/.test(tail) || /rows=\{[^}]*$/.test(head) || (/(\(|\{|=>)\s*$/.test(l) && lines.slice(n, n + 3).some((x)=>/<[A-Za-z]/.test(x)));
	})).map(([n])=>n);
}

const FILES = walk(SRC, []);
const rel = (f)=>path.relative(SRC, f).split(path.sep).join('/');

describe('文字一律写全', ()=>{
	test('样式里没有省略号与限行,登记过的预览除外', ()=>{
		const bad = [];
		FILES.filter((f)=>f.endsWith('.less')).forEach((f)=>{
			const src = fs.readFileSync(f, 'utf8');
			const lines = src.split('\n');
			lessHits(src).filter((n)=>!previewLine(rel(f), lines[n - 1])).forEach((n)=>bad.push(`${rel(f)}:${n}`));
		});
		expect(bad).toEqual([]);
	});

	test('代码里不把文字切短再接「…」', ()=>{
		const bad = [];
		FILES.filter((f)=>f.endsWith('.js')).forEach((f)=>{
			const r = rel(f);
			if(ALLOW.some(([p])=>r.startsWith(p))){ return; }
			jsHits(fs.readFileSync(f, 'utf8')).forEach((n)=>bad.push(`${r}:${n}`));
		});
		expect(bad).toEqual([]);
	});

	test('列表画全:只画前几条的都登记过,且界面上交代得清', ()=>{
		const bad = [], used = new Set();
		FILES.filter((f)=>f.endsWith('.js') && /components\//.test(rel(f)) && !/\/help\//.test(rel(f))).forEach((f)=>{
			const src = fs.readFileSync(f, 'utf8'), lines = src.split('\n');
			firstNHits(src).forEach((n)=>{
				const at = FIRST_N.findIndex(([p, mark])=>p === rel(f) && lines[n - 1].indexOf(mark) >= 0);
				if(at < 0){ bad.push(`${rel(f)}:${n}`); }else{ FIRST_N.forEach(([p, mark], i)=>{ if(p === rel(f) && lines[n - 1].indexOf(mark) >= 0){ used.add(i); } }); }
			});
		});
		expect(bad).toEqual([]);
		expect(FIRST_N.filter((x, i)=>!used.has(i))).toEqual([]);
	});

	test('名单不过期:登记的文件还在、还用得着', ()=>{
		PREVIEW.forEach(([f, sel, where])=>{
			const src = fs.readFileSync(path.join(SRC, f), 'utf8');
			const lines = src.split('\n');
			expect([f, sel, where.length > 4, lessHits(src).some((n)=>lines[n - 1].indexOf(sel) >= 0)]).toEqual([f, sel, true, true]);
		});
		ALLOW.forEach(([p, why])=>{
			expect([p, why.length > 4]).toEqual([p, true]);
			expect([p, FILES.some((f)=>rel(f).startsWith(p) && f.endsWith('.js') && jsHits(fs.readFileSync(f, 'utf8')).length > 0)]).toEqual([p, true]);
		});
	});

	test('判别力', ()=>{
		expect(lessHits('.a { text-overflow: ellipsis; }\n.b { -webkit-line-clamp: 2; }\n/* text-overflow: ellipsis */\n.c { text-overflow: clip; }')).toEqual([1, 2]);
		expect(firstNHits("{list.slice(0, 5).map((x)=><li key={x}>{x}</li>)}\n<T rows={list.slice(0, MAX)} />\n{list.slice(0, 4).map((x)=>(\n  <li>{x}</li>\n))}\nconst top = list.slice(0, 3).map((x)=>x.name);\n// {list.slice(0, 5).map((x)=><li />)}")).toEqual([1, 2, 3]);
		expect(jsHits("const a = `${t.slice(0, 20)}…`;\nconst b = t.slice(0, 9) + '…';\nconst c = chars.slice(0, n).join('') + '…';\nconst d = { ellipsis: true };\nconst e = <p style={{ WebkitLineClamp: 2 }} />;\n// t.slice(0, 2)…\nconst f = list.slice(0, 3);\nconst g = '计算中…';")).toEqual([1, 2, 3, 4, 5]);
	});
});
