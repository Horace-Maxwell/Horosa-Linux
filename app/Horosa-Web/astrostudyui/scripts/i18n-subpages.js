// 子页名 → 它所在的主页签。界面按主页签取对照(utils/scriptModeScope.js 的分区只到主页签),
// 批次与术语表里却常按子页名登记(「一掌经」「铁板」),照原样写出去界面永远查不到。
// 生成对照时把子页那份并进主页签那份:主页签自己登记过的以主页签为准;单个的字不并(干支、吉凶这类单字换一页就是别的意思);子页那份照旧留着(导出文档按子页名查)。
const SUB_PAGES = {
	shusuan: ['shaozi', 'tieban', 'fendjing', 'beiji', 'nanji', 'chunzi', 'canping', 'heluo', 'zhengchuan'],
	mingother: ['cetian', 'dongya', 'yizhangjing', 'yanqin', 'zhufang'],
	cnyibu: ['feigong', 'suzhan', 'tongshefa', 'taixuan', 'guice', 'xiaoliuren', 'xiaochengtu', 'jingjue', 'shenyishu', 'geomancy', 'jinkou'],
	auxchart: ['germanytech', 'mundane', 'babylon'],
};
const MAIN_OF = {};
Object.keys(SUB_PAGES).forEach((main)=>SUB_PAGES[main].forEach((sub)=>{ MAIN_OF[sub] = main; }));

function foldSubPages(scoped, others){
	const has = (o, k)=>!!o && Object.prototype.hasOwnProperty.call(o, k);
	let n = 0;
	Object.keys(MAIN_OF).forEach((sub)=>{
		const main = MAIN_OF[sub];
		Object.keys(scoped[sub] || {}).forEach((zh)=>{
			if(Array.from(zh).length < 2 || has(scoped[main], zh) || (others && has(others[main], zh))){ return; }
			(scoped[main] = scoped[main] || {})[zh] = scoped[sub][zh]; n += 1;
		});
	});
	return n;
}
module.exports = { SUB_PAGES, MAIN_OF, foldSubPages };
