// 封面题签横写时书名怎么断行(纯函数,单测直接调)。断行只落在词与词之间:词表是术数书名里不该拆开的那些词,词表里没有的字按两字一组。
const TITLE_WORDS = ('李虛中 三命 指迷賦 珞琭子 賦注 命書 滴天髓 闡微 玉照 定真經 平砂 玉尺經 雪心賦 句解 唐開元 占經 天文 大象賦 大象赋 煙波 釣叟歌 選擇部 彙編 法師 選擇記 周易 古占法 玉管 照神局 人倫 大統賦 神相 鐵關刀 月波 洞中記 '
	+ '易緯 稽覽圖 皇極 經世書 皇極經世 書解 索隱 易數 鉤隱圖 六經 天文編 新儀象 法要 乾坤 萬年歌 管氏地理 指蒙 葬法 諸經彙編 六壬 畢法正文 太乙金鏡 式經 太乙 統宗寶鑑 人道命法 奇門遁甲 統宗 御定 星歷考原 許真君 玉匣記 太素脈訣 全書 紫微斗數 '
	+ '洪範皇極 內篇 四聖真君 靈籤 玄真 靈應寶籤 關聖帝君 秤星靈臺 祕要經 重校正 地理新書 元女青囊 海角經 景祐六壬 神定經 通占大象 曆星經 太乙數 統宗大全 黃庭遁甲 緣身經 景祐遁甲 符應經 元靈經 欽定協紀 辨方書 洞玄靈寶 課中法 水鏡集 全編 大易象數 鉤深圖 '
	+ '十二杖法 與博山篇 景祐太乙 福應集要 秘笈大全 龍首經等 術數彙編 新刊圖相 是類謀等 五種 扶天廣聖 如意靈籤 洪恩靈濟 真君靈籤 玄天上帝 百字聖號 消息 三命消息 古本葬經 與青囊 奧旨 陽宅三要 地理五訣 太上六壬 明鑑 符陰經 黃帝太乙 八門 入式訣 神機妙算 達摩 一掌經 '
	+ '遺論九事 護國嘉濟 江東王 靈濟真君 注生堂 增補 星平會海 命學全書 五星捉脈 與金剛鑽 圖訣 堪輿漫興 總索 雜著 新鍥 徽郡原板 夢學全書 回谷先生 人倫廣鑒 集說 觀物外篇 衍義 遁甲日用 涓吉奇門 五總龜 射覆 掛影 拆字術 諸神 聖誕日 玉匣記等 集目錄 '
	+ '新鍥纂集 諸家全書 大成 斷易天機 祕藏通玄 變化六陰 洞微遁甲 真經 大慈好生 九天衛房 聖母元君').split(' ');
const WORDS = new Set(TITLE_WORDS);
const WORD_MAX = 5;
const DOT = /[·・]/;
// 切词:尽量用词表里的长词、散字越少越好;散字两两成组
function titleWords(chars){
	const n = chars.length;
	const best = Array(n + 1).fill(null);
	best[0] = { cost: 0, cut: [] };
	for(let i = 0; i < n; i += 1){
		if(!best[i]){ continue; }
		for(let k = 1; k <= WORD_MAX && i + k <= n; k += 1){
			const w = chars.slice(i, i + k).join('');
			const hit = WORDS.has(w);
			if(!hit && k > 2){ continue; }
			const cost = best[i].cost + (hit ? 1 : k === 2 ? 2.2 : 1.9);
			if(!best[i + k] || cost < best[i + k].cost - 1e-9){ best[i + k] = { cost, cut: best[i].cut.concat([w]) }; }
		}
	}
	return best[n].cut;
}
// 书名 → 一个个不拆开的词:大字标题里在词与词之间给断行机会。西文、数字、标点整段不切(空格处自然会折),间隔号跟在前一个词后面
export function titleChunks(main){
	const out = [];
	(`${main || ''}`.match(/[\u2E80-\u2FDF\u3400-\u9FFF\uF900-\uFAFF\uD800-\uDFFF]+|[^\u2E80-\u2FDF\u3400-\u9FFF\uF900-\uFAFF\uD800-\uDFFF]+/g) || []).forEach((run, i)=>{
		if(/^[\u2E80-\u9FFF\uD800-\uFAFF]/.test(run)){ out.push(...titleWords(Array.from(run))); }
		else if(i && /^[·・]/.test(run)){ out[out.length - 1] += run; }
		else{ out.push(run); }
	});
	return out;
}
// 书名 → 一行一行的字。四字以内一行;再长按词断成两三行(十三字以上可四行),尽量四字以内、没有一个字的孤行;间隔号落在行末就不写
export function titleLines(main){
	const text = `${main || ''}`;
	const parts = text.split(DOT).filter(Boolean);
	const len = Array.from(parts.join('')).length;
	if(len <= 4 && parts.length < 2){ return [text]; }
	const toks = [];
	parts.forEach((p, i)=>{ titleWords(Array.from(p)).forEach((w, j)=>toks.push({ w, n: Array.from(w).length, dot: i > 0 && j === 0 })); });
	const maxLines = len > 12 ? 4 : 3;
	let best = null;
	const walk = (at, lines)=>{
		if(at === toks.length){
			const ns = lines.map((l)=>l.n);
			const wide = Math.max(...ns);
			const cost = (ns.length - 1) * 1.6 + (wide > 4 ? (wide - 4) * 4 : 0) + ns.reduce((a, x)=>a + (x < 2 ? 40 : 0) + (wide - x) * .5, 0) + lines.reduce((a, l)=>a + l.dots * 1, 0);
			if(!best || cost < best.cost - 1e-9){ best = { cost, lines }; }
			return;
		}
		const t = toks[at];
		if(lines.length < maxLines){ walk(at + 1, lines.concat([{ n: t.n, s: t.w, dots: 0 }])); }
		const last = lines[lines.length - 1];
		const n = last ? last.n + t.n + (t.dot ? .5 : 0) : 0;
		if(last && n <= 6){ walk(at + 1, lines.slice(0, -1).concat([{ n, s: `${last.s}${t.dot ? '·' : ''}${t.w}`, dots: last.dots + (t.dot ? 1 : 0) }])); }
	};
	walk(0, []);
	return best ? best.lines.map((l)=>l.s) : [text];
}
