// 风水报告的版面(画布):抬头、一张盘、分节文字;二十种看法共用一份。存图片用整张长图,打印 / 存 PDF 时按 A4 在行与行之间断页。
// 画出来的字由调用方先换成界面语言。颜色是定色亮底,不随界面主题。
const W = 1080, PAD = 72, K = 2;   // K = 像素倍数
export const INK = { text: '#2b2620', soft: '#5f584c', faint: '#857c6d', gold: '#7a541c', line: 'rgba(154,106,37,.34)', paper: '#fdfbf6', good: '#18773f', bad: '#b23327' };
export const UI = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif';
export const SERIF = UI;
const CLOSERS = '，。；：、！？）」』》〉”’%°';

// 按字换行;行首不出现收尾标点,英文单词与数字不从中间断开
export function wrapText(ctx, text, max){
	const units = `${text}`.match(/[A-Za-z0-9.+\-/%°]+|\s+|[^\sA-Za-z0-9]/g) || [];
	const out = [];
	let line = '';
	units.forEach((u)=>{
		const next = line + u;
		if(!line || ctx.measureText(next).width <= max || (u.length === 1 && CLOSERS.indexOf(u) >= 0)){ line = next; return; }
		out.push(line);
		line = u.trim() ? u : '';
	});
	if(line.trim()){ out.push(line); }
	return out;
}

const toneInk = (t)=>(t === 'good' ? INK.good : (t === 'bad' ? INK.bad : (t === 'muted' ? INK.soft : INK.text)));

// 版面先走一遍量高,再走一遍画;cuts = 可以断页的高度
function layout(ctx, doc, paint){
	const inner = W - PAD * 2;
	const cuts = [];
	let y = PAD;
	const put = (text, font, lh, color, x = PAD, max = inner)=>{
		ctx.font = font;
		wrapText(ctx, text, max).forEach((ln)=>{
			cuts.push(y);
			if(paint){ ctx.font = font; ctx.fillStyle = color; ctx.fillText(ln, x, y + lh / 2); }
			y += lh;
		});
	};
	const rule = (gap)=>{ y += gap; if(paint){ ctx.strokeStyle = INK.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke(); } y += gap; };
	if(doc.eyebrow){ put(doc.eyebrow, `400 17px ${UI}`, 28, INK.soft); }
	put(doc.title, `600 40px ${SERIF}`, 58, INK.text);
	if(doc.lead){ y += 4; put(doc.lead, `400 19px ${UI}`, 33, INK.text); }
	rule(18);
	if(doc.image && doc.image.width > 0){
		const iw0 = doc.image.width, ih0 = doc.image.height;
		const k = Math.min(inner / iw0, 900 / ih0);
		const iw = iw0 * k, ih = ih0 * k;
		cuts.push(y);
		if(paint){ ctx.drawImage(doc.image, (W - iw) / 2, y, iw, ih); }
		y += ih + 14;
		cuts.push(y);
	}
	(doc.sections || []).forEach((sec)=>{
		const rows = (sec.lines || []).filter((l)=>l && l.text);
		if(!rows.length){ return; }
		y += 22;
		cuts.push(y);
		const head = cuts.length;
		put(sec.title, `600 22px ${SERIF}`, 36, INK.gold);
		y += 4;
		// 同一节里各行的值对齐在一条线上;名目太长的自己占一行
		ctx.font = `400 17px ${UI}`;
		const widths = rows.map((l)=>(l.k ? ctx.measureText(l.k).width : 0));
		const kw = Math.max(96, ...widths.filter((w)=>w <= 200)) + 20;
		rows.forEach((l, i)=>{
			if(l.k && widths[i] > 200){
				put(l.k, `400 17px ${UI}`, 28, INK.soft);
				put(l.text, `400 17px ${UI}`, 30, toneInk(l.tone));
			}else if(l.k){
				const y0 = y;
				put(l.text, `400 17px ${UI}`, 30, toneInk(l.tone), PAD + kw, inner - kw);
				if(paint){ ctx.font = `400 17px ${UI}`; ctx.fillStyle = INK.soft; ctx.fillText(l.k, PAD, y0 + 15); }
			}else{ put(l.text, `400 17px ${UI}`, 30, toneInk(l.tone)); }
			if(i === 0){ cuts.splice(head, 2); }   // 小标题不与它的头一行分在两页
		});
	});
	if(doc.foot){ rule(22); put(doc.foot, `400 15px ${UI}`, 26, INK.faint); }
	return { height: Math.ceil(y + PAD - 20), cuts };
}

export function buildReportPage(doc){
	const probe = document.createElement('canvas').getContext('2d');
	const { height } = layout(probe, doc, false);
	const cv = document.createElement('canvas');
	// 特别长的报告:降一档像素,免得超出画布上限
	const k = height * K > 16000 ? Math.max(1, 16000 / height) : K;
	cv.width = Math.round(W * k); cv.height = Math.round(height * k);
	const c = cv.getContext('2d');
	c.scale(k, k);
	c.fillStyle = INK.paper; c.fillRect(0, 0, W, height);
	c.textBaseline = 'middle';
	cv.reportCuts = layout(c, doc, true).cuts.map((y)=>y * k);
	return cv;
}

// 长图切成 A4 页:只在两行之间断。回每一页的画布;没有断点信息(或一页就够)就原样一页
export function splitPages(cv){
	const cuts = cv && cv.reportCuts;
	if(!cuts || !cv.width){ return [cv]; }
	const page = Math.floor(cv.width * 297 / 210);
	const top = Math.round(cv.width * PAD / W), room = page - top * 2;
	if(cv.height <= page){ return [cv]; }
	const out = [];
	let from = 0;
	while(from < cv.height - 4){
		const lead = from === 0 ? 0 : top;
		const limit = from + (from === 0 ? page - top : room);
		const next = limit >= cv.height ? cv.height : (cuts.filter((y)=>y > from + 40 && y <= limit).pop() || limit);
		const p = document.createElement('canvas');
		p.width = cv.width; p.height = page;
		const c = p.getContext('2d');
		c.fillStyle = INK.paper; c.fillRect(0, 0, p.width, p.height);
		c.drawImage(cv, 0, from, cv.width, next - from, 0, lead, cv.width, next - from);
		out.push(p);
		from = next;
	}
	return out;
}

// 打印用的整份网页:一页一张图
export function printPagesHtml(title, urls){
	return ['<!doctype html><html><head><meta charset="utf-8"><title>', title, '</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}img{display:block;width:100%;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>',
		...urls.map((u)=>`<img src="${u}" />`), '</body></html>'].join('');
}
