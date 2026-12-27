// 读用户给的文字文件(txt / md / csv / json):先认编码再解码。
// BOM 优先 → UTF-8 严格解码 → 只坏了个别字节的 UTF-8 → 西欧 / 中欧编码(字母里夹着单个高位字节:Müller、François)→
// 都不是就在 GB18030 / Big5 / Shift_JIS 里挑最像的一种(各地 Windows 的表格软件「另存为 CSV」各用各的本地编码)。合法 UTF-8 文件字节不变。

// 双字节编码认哪种:按「常用字落在哪一区」计分 —— 三种编码各把最常用的字排在固定的一段,拿错编码去读,字就落到生僻区或空区。
const inRange = (v, a, b)=>v >= a && v <= b;
const isLatin = (c)=>inRange(c, 0x41, 0x5A) || inRange(c, 0x61, 0x7A);
const gbKana = (b, i)=>i >= 0 && ((b[i] === 0xA4 && inRange(b[i + 1], 0xA1, 0xF3)) || (b[i] === 0xA5 && inRange(b[i + 1], 0xA1, 0xF6)));
function scoreGb(b, i){
	const [h, l] = [b[i], b[i + 1]];
	if(!inRange(h, 0x81, 0xFE) || l === undefined){ return [1, -1]; }
	if(inRange(l, 0x30, 0x39)){                              // 四字节区:只有后两字节也对得上才算(ö ñ 这类西文字母落在这里),对不上 = 不是这种编码
		return inRange(b[i + 2], 0x81, 0xFE) && inRange(b[i + 3], 0x30, 0x39) ? [4, 0.6] : [1, -1];
	}
	if(!inRange(l, 0x40, 0xFE) || l === 0x7F){ return [1, -1]; }
	if(l < 0xA1){ return [2, inRange(h, 0x81, 0xA0) || h >= 0xAA ? -0.4 : -1]; }   // GBK 扩展字(繁体字在 GBK 里多落这里)
	if(inRange(h, 0xB0, 0xD7)){ return [2, 1]; }             // 一级字
	if(inRange(h, 0xD8, 0xF7)){ return [2, 0.3]; }
	if(h === 0xA8 && l <= 0xBF && (isLatin(b[i - 1]) || isLatin(b[i + 2]))){ return [2, 1.1]; }   // ü é à 紧贴着拉丁字母(Jürgen、José);Big5 里同一段是常用汉字
	if(gbKana(b, i)){ return [2, gbKana(b, i - 2) && gbKana(b, i - 4) ? 2.5 : 0.9]; }   // 假名(日文界面导出的表,在简体电脑上另存);三个以上连成串就是日文
	return [2, inRange(h, 0xA1, 0xA3) ? 0.6 : -0.6];         // 标点与全角字母;希腊 / 空区
}
function scoreBig5(b, i){
	const [h, l] = [b[i], b[i + 1]];
	if(!inRange(h, 0x81, 0xFE) || l === undefined || !(inRange(l, 0x40, 0x7E) || inRange(l, 0xA1, 0xFE))){ return [1, -1]; }
	if(inRange(h, 0xA4, 0xC6)){ return [2, 1]; }             // 常用字
	if(h === 0xC7 && l <= 0xF2){ return [2, 0.9]; }   // 假名
	if(inRange(h, 0xC9, 0xF9)){ return [2, 0.1]; }
	return [2, inRange(h, 0xA1, 0xA3) ? 0.6 : -0.6];
}
function scoreSjis(b, i){
	const [h, l] = [b[i], b[i + 1]];
	if(inRange(h, 0xA1, 0xDF)){ return [1, -0.6]; }          // 半角片假名:真日文表里很少,别的编码却满篇都是
	if(!(inRange(h, 0x81, 0x9F) || inRange(h, 0xE0, 0xFC)) || l === undefined || !inRange(l, 0x40, 0xFC) || l === 0x7F){ return [1, -1]; }
	if((h === 0x82 && l >= 0x9F) || h === 0x83){ return [2, 1]; }   // 假名
	if(inRange(h, 0x88, 0x97)){ return [2, 1]; }             // 第一水准
	if(h === 0x81 || h === 0x82){ return [2, 0.6]; }
	return [2, 0.1];
}
function scoreOf(bytes, step){
	const end = Math.min(bytes.length, 65536);   // 认编码看前 64 KB 足够
	let sum = 0;
	for(let i = 0; i < end;){
		if(bytes[i] < 0x80){ i++; continue; }
		const [n, s] = step(bytes, i);
		sum += s;
		i += n;
	}
	return sum;
}

// 西文字母里夹着的高位字节:西欧(1252)与中欧(1250)两种编码里,带符号的字母都是一个字节,前后是普通字母。
// 中日文的双字节编码里高位字节成对成串,夹在拉丁字母中间的单个字极少
function westernOf(bytes){
	const end = Math.min(bytes.length, 65536);
	const isLetter = (c)=>inRange(c, 0x41, 0x5A) || inRange(c, 0x61, 0x7A);
	let high = 0;
	let single = 0;
	let central = 0;
	for(let i = 0; i < end; i++){
		const c = bytes[i];
		if(c < 0x80){ continue; }
		high += 1;
		const at = (k)=>(k >= 0 && k < bytes.length ? bytes[k] : 0x20);
		const [a, b] = [at(i - 1), at(i + 1)];
		const isAccent = (v)=>v >= 0xC0 && v !== 0xD7 && v !== 0xF7;
		const letter = isAccent(c);
		const extra = [0x8A, 0x8C, 0x8D, 0x8E, 0x8F, 0x9A, 0x9C, 0x9D, 0x9E, 0x9F, 0xA3, 0xA5, 0xAA, 0xAF, 0xB3, 0xB9, 0xBA, 0xBC, 0xBE, 0xBF].indexOf(c) >= 0;
		const pair = isAccent(b) && isLetter(at(i + 2)) && ((letter && isLetter(a)) || extra);   // 两个带符号的字母连着(Núñez、Łódź)
		const touch = isLetter(a) || isLetter(b);
		if(a < 0x80 && b < 0x80 && ((letter || extra) && (touch || letter))){ single += 1; }
		else if(pair){ high += 1; single += 2; }
		if((touch || pair) && [0x8D, 0x8F, 0x9D, 0x9F, 0xA3, 0xA5, 0xAF, 0xB3, 0xB9, 0xBC, 0xBE, 0xBF].indexOf(c) >= 0){ central += 1; }   // Ł ł Ż ż ą ź ť:在 1252 里是 £ ³ ¯ 这类符号,不会贴着字母
		if(pair){ i += 1; }
	}
	if(!high || single / high < 0.9){ return ''; }
	return central ? 'windows-1250' : 'windows-1252';
}
// 只坏了个别字节的 UTF-8(截断、拼接过的文件):成对成串的合法多字节远多于坏字节 → 仍按 UTF-8 读,坏的那几个显示成 �
function mostlyUtf8(bytes){
	const end = Math.min(bytes.length, 65536);
	let good = 0;
	let bad = 0;
	for(let i = 0; i < end;){
		const c = bytes[i];
		const n = c < 0x80 ? 1 : (inRange(c, 0xC2, 0xDF) ? 2 : (inRange(c, 0xE0, 0xEF) ? 3 : (inRange(c, 0xF0, 0xF4) ? 4 : 0)));
		if(n === 1){ i += 1; continue; }
		let k = 1;
		while(n && k < n && i + k < end && inRange(bytes[i + k], 0x80, 0xBF)){ k += 1; }
		if(n && k === n){ good += 1; i += n; }else if(n && i + k >= end){ break; }else{ bad += 1; i += 1; }   // 末尾半个字(截断)不算
	}
	// 字太少时不认:GB18030 的字有一部分恰好也是合法的两字节 UTF-8,只有三五个字的文件会被认错
	return good >= 10 && bad <= good * 0.1;
}

export function decodeTextSmart(arrayBuffer){
	const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer || new ArrayBuffer(0));
	const tryDecode = (label, fatal)=>{
		try{
			return new TextDecoder(label, { fatal: !!fatal }).decode(bytes);
		}catch(e){ return null; }
	};
	if(bytes.length >= 2){
		if(bytes[0] === 0xFF && bytes[1] === 0xFE){ const t = tryDecode('utf-16le', false); if(t !== null){ return { text: t, encoding: 'utf-16le' }; } }
		if(bytes[0] === 0xFE && bytes[1] === 0xFF){ const t = tryDecode('utf-16be', false); if(t !== null){ return { text: t, encoding: 'utf-16be' }; } }
	}
	const utf8 = tryDecode('utf-8', true);
	if(utf8 !== null){ return { text: utf8, encoding: 'utf-8' }; }
	if(mostlyUtf8(bytes)){ const t = tryDecode('utf-8', false); if(t !== null){ return { text: t, encoding: 'utf-8' }; } }
	const west = westernOf(bytes);
	if(west){ const t = tryDecode(west, false); if(t !== null){ return { text: t, encoding: west }; } }
	const guesses = [['gb18030', scoreGb], ['big5', scoreBig5], ['shift_jis', scoreSjis]]
		.map(([label, step], k)=>({ label, k, s: scoreOf(bytes, step) }))
		.sort((a, b)=>b.s - a.s || a.k - b.k);   // 同分按 GB18030 在前
	for(let i = 0; i < guesses.length; i++){
		const t = tryDecode(guesses[i].label, false);
		if(t !== null){ return { text: t, encoding: guesses[i].label }; }
	}
	return { text: tryDecode('utf-8', false) || '', encoding: 'utf-8-lossy' };
}

// 选好的文件读成文字(先认编码)。onText(文字, 文件);读不出走 onError
export function readTextFile(file, onText, onError){
	const reader = new FileReader();
	reader.onload = ()=>{
		const r = reader.result;
		onText(typeof r === 'string' ? r : decodeTextSmart(r).text, file);
	};
	if(onError){ reader.onerror = ()=>onError(reader.error); }
	reader.readAsArrayBuffer(file);
}
