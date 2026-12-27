/* eslint-disable no-console */
// 单字拼音表 builder(构建期算好写成静态 JSON;pinyin-pro 只在 devDependencies,不进运行时 —— 与 build-technique-pinyin.js 同一做法)。
// 收 GB2312 全部汉字 + Big5 常用字(档案名可能是繁体)。输出:src/data/pinyinChars.json → { "zi": "子字自…" };多音字在每个读音下各列一次。
// 用处:搜索框按拼音 / 首字母找技法、动作、命盘、事盘(utils/pinyinMatch)。运行:cd Horosa-Web/astrostudyui && node scripts/build-pinyin-chars.js
const fs = require('fs');
const path = require('path');
const { pinyin } = require('pinyin-pro');

const OUT = path.join(__dirname, '..', 'src', 'data', 'pinyinChars.json');
const HAN = /[一-鿿]/;

function charsOf(encoding, hiFrom, hiTo, loRanges){
	const dec = new TextDecoder(encoding);
	const out = [];
	for(let hi = hiFrom; hi <= hiTo; hi += 1){
		loRanges.forEach(([a, b])=>{ for(let lo = a; lo <= b; lo += 1){ const c = dec.decode(Uint8Array.from([hi, lo])); if(c.length === 1 && HAN.test(c)){ out.push(c); } } });
	}
	return out;
}

function build(){
	const chars = Array.from(new Set(charsOf('gb2312', 0xB0, 0xF7, [[0xA1, 0xFE]]).concat(charsOf('big5', 0xA4, 0xC6, [[0x40, 0x7E], [0xA1, 0xFE]])))).sort();
	const table = {};
	chars.forEach((c)=>{
		const readings = pinyin(c, { multiple: true, toneType: 'none', type: 'array' }) || [];
		Array.from(new Set(readings.map((r)=>`${r}`.toLowerCase().replace(/ü/g, 'v').replace(/[^a-z]/g, '')).filter(Boolean))).forEach((r)=>{ table[r] = (table[r] || '') + c; });
	});
	const sorted = {};
	Object.keys(table).sort().forEach((k)=>{ sorted[k] = table[k]; });
	return sorted;
}

if(require.main === module){
	const table = build();
	fs.writeFileSync(OUT, `${JSON.stringify(table)}\n`);
	console.log(`pinyinChars.json: ${Object.keys(table).length} 个音节 → ${fs.statSync(OUT).size} 字节`);
}

module.exports = { build };
