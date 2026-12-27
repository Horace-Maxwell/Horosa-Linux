#!/usr/bin/env node
// 日文界面的「汉字回落」字形表:繁体(界面繁体档的写法)→ 日本新字体,逐字一对一。
// 生成 src/utils/scriptConvert/ja/kanji.json(生成物,不手改;改这里再跑一遍)。
//
// 用处:日文档里还没有日文译文的字,先经繁体转换器转成繁体,再按本表逐字换成日本通行字形
// (「气 → 氣 → 気」「择日 → 擇日 → 択日」)。逐字等长,盘面逐字出图的地方也能用。
// 底表 = opencc-js 自带的 JPVariants(MIT),再按术数界面的实际用字补几条、去几条:
//   · 补:台湾字形里日本另有通行写法的(值 → 値、佔 → 占、裡 → 裏、煞 → 殺 …)
//   · 去:日本术数书里通常保留旧字形的(龍:青龍、龍脈;豫:卦名雷地豫、地名豫州 —— 换成「予」就成了别的字。「犹豫」另有整词译文)
//   · 去:底表方向反了的(濾 → 沪 是「沪」= 上海;遥 → 遙 把常用字换成旧字,另补 遙 → 遥)
const fs = require('fs');
const path = require('path');

const UI = path.resolve(__dirname, '..');
const DICT = path.join(UI, 'node_modules', 'opencc-js', 'dist', 'esm-lib', 'dict', 'JPVariants.js');
const OUT = path.join(UI, 'src', 'utils', 'scriptConvert', 'ja', 'kanji.json');

const SUPPLEMENT = {
	值: '値', 佔: '占', 啟: '啓', 眾: '衆', 沉: '沈', 佈: '布', 俱: '倶', 歧: '岐', 丟: '丢', 銳: '鋭',
	賬: '帳', 樑: '梁', 剝: '剥', 拋: '抛', 姊: '姉', 豔: '艶', 僱: '雇', 汙: '汚', 屢: '屡', 韌: '靭',
	麵: '麺', 檯: '台', 侷: '局', 譭: '毀', 弒: '弑', 嵗: '歳', 隂: '陰', 煞: '殺', 裡: '裏', 礦: '鉱',
	豬: '猪', 灶: '竈', 綫: '線', 臺: '台', 癒: '癒', 遙: '遥',
};
const KEEP = new Set(['龍', '豫', '濾', '遥']);

function main(){
	const src = fs.readFileSync(DICT, 'utf8');
	const body = src.slice(src.indexOf('"') + 1, src.lastIndexOf('"'));
	const map = {};
	body.split('|').forEach((pair)=>{
		const [from, to] = pair.split(' ');
		if(!from || !to || KEEP.has(from) || [...from].length !== 1 || [...to].length !== 1){ return; }
		map[from] = to;
	});
	Object.keys(SUPPLEMENT).forEach((k)=>{ if(k !== SUPPLEMENT[k]){ map[k] = SUPPLEMENT[k]; } });
	const sorted = {};
	Object.keys(map).sort().forEach((k)=>{ sorted[k] = map[k]; });
	const text = `${JSON.stringify(sorted, null, 0)}\n`;
	if(process.argv.includes('--check')){
		const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
		if(cur !== text){ console.error('ja/kanji.json 与生成器不一致:跑 node scripts/build-ja-kanji.js'); process.exit(1); }
		console.log(`ja/kanji.json 一致(${Object.keys(sorted).length} 字)`);
		return;
	}
	fs.mkdirSync(path.dirname(OUT), { recursive: true });
	fs.writeFileSync(OUT, text);
	console.log(`写出 ${path.relative(UI, OUT)}(${Object.keys(sorted).length} 字)`);
}

main();
