// 十八种理气看法的导出:盘面图片、整份报告的长图与打印(PDF / Word 走 utils/wholeReport)。
//   盘面:九宫盘与叠图按同一份数据另画一张亮底的;没有九宫的几法取中栏里的图(二十四山环、六十四卦、罗盘)。
//   报告正文取右栏那棵解读树(卡片、一行一行、说明、引文),与屏上看到的是同一份内容,跟界面语言走。
import React from 'react';
import { toDisplayClassic, withOriginalScript } from '../../../utils/scriptMode';
import { inlineSvgComputedStyles } from '../../../utils/svgExportStyles';
import { printHtmlDocument } from '../../../utils/printHtmlDocument';
import { base64ToBlob, saveBlobSmart } from '../../../utils/fileSave';
import { announceSave } from '../../../utils/saveNotice';
import { FsCard, FsRow, FsNote, FsQuote, splitReading } from './reading';
import { say, sayDay, glue, colon } from './sayText';
import { paintBoard, paintOverlay } from './boardPaint';
import { buildReportPage, splitPages, printPagesHtml, INK } from './reportPage';

const FOOT = '方位的吉凶只作参考，还要合着住的人的命盘一起看。';
const BLOCKS = ['div', 'p', 'li', 'ul', 'section', 'tr', 'h4', 'h5'];

// 一段节点里的字:按钮、图标不算;成块的各占一截
export function textOf(node){
	if(node === null || node === undefined || typeof node === 'boolean'){ return ''; }
	if(typeof node === 'string' || typeof node === 'number'){ return say(node); }
	if(Array.isArray(node)){
		return node.reduce((t, n)=>{ const s = textOf(n); if(!s){ return t; } return t && React.isValidElement(n) && BLOCKS.indexOf(n.type) >= 0 ? `${t}　${s}` : glue(t, s); }, '');
	}
	if(!React.isValidElement(node) || node.type === 'button' || node.type === 'svg'){ return ''; }
	if(node.type === FsRow){ return colon(textOf(node.props.k), textOf(node.props.v)); }
	if(node.type === FsQuote){ return toDisplayClassic(node.props.text); }
	return typeof node.props.children === 'function' ? '' : textOf(node.props.children);
}

// 解读树 → 报告的分节:[{ title, lines: [{ k, text, tone }] }]
export function readingSections(tree){
	const out = [];
	let now = null;
	const open = (title)=>{ now = { title, lines: [] }; out.push(now); };
	const put = (line)=>{ if(!line.text){ return; } if(!now){ open(say('解读')); } now.lines.push(line); };
	const walk = (n)=>{
		if(n === null || n === undefined || typeof n === 'boolean' || n === ''){ return; }
		if(Array.isArray(n)){ n.forEach(walk); return; }
		if(!React.isValidElement(n)){ put({ text: textOf(n) }); return; }
		const p = n.props || {};
		if(n.type === FsCard){ const back = now; open(say(p.title || '')); walk(p.children); now = back; return; }
		if(n.type === FsRow){ put({ k: textOf(p.k).replace(/^　+/, ''), text: textOf(p.v), tone: p.jx === 'good' || p.jx === 'bad' ? p.jx : '' }); return; }
		if(n.type === FsNote){ put({ text: textOf(p.children), tone: 'muted' }); return; }
		if(n.type === FsQuote){ put({ k: p.title ? say(p.title) : '', text: `「${toDisplayClassic(p.text)}」${p.src ? `（${toDisplayClassic(p.src)}）` : ''}` }); return; }
		if(n.type === 'button' || n.type === 'svg'){ return; }
		if(n.type === React.Fragment || (typeof n.type === 'string' && BLOCKS.indexOf(n.type) >= 0 && !isLeaf(p.children))){ walk(p.children); return; }
		put({ text: textOf(n) });
	};
	walk(tree);
	return out.filter((s)=>s.lines.length);
}
const isLeaf = (kids)=>React.Children.toArray(kids).every((k)=>typeof k === 'string' || typeof k === 'number' || (React.isValidElement(k) && ['span', 'b', 'i', 'em', 'small', 'strong'].indexOf(k.type) >= 0));

// 结论里教人怎么操作的话(点盘上一格、左边选 …)不进报告
const HOWTO = /点盘上|左边|左右方向键|还没填|没填命主|没定的/;
export function reportHead(head){
	const title = say(head.title || '');
	const lead = [head.lead, head.more && head.more.t, head.warn].filter((t)=>t && !HOWTO.test(t)).map(say).reduce(glue, '');
	return { title, lead };
}

const loadImage = (src)=>new Promise((resolve)=>{ const img = new Image(); img.onload = ()=>resolve(img); img.onerror = ()=>resolve(null); img.src = src; });

// 中栏里的大图(svg):按亮色取一遍颜色,序列化成图片。取色时根上的亮暗标记临时切成亮色,同一段同步代码里切回来,屏上一帧都不会变
function serializeSvgs(host){
	const root = document.documentElement, was = root.getAttribute('data-horosa-appearance');
	const list = Array.from(host.querySelectorAll('svg')).filter((s)=>s.getBoundingClientRect().width > 260);
	root.setAttribute('data-horosa-appearance', 'light');
	try{
		return list.slice(0, 2).map((svg)=>{
			const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
			const box = svg.getBoundingClientRect();
			const w = vb[2] || box.width || 700, h = vb[3] || box.height || 700;
			const copy = svg.cloneNode(true);
			inlineSvgComputedStyles(svg, copy);
			copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
			copy.setAttribute('width', Math.round(w * 2)); copy.setAttribute('height', Math.round(h * 2));
			copy.removeAttribute('class'); ['width', 'height', 'max-width'].forEach((k)=>copy.style.removeProperty(k));
			return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
		});
	}finally{ if(was === null){ root.removeAttribute('data-horosa-appearance'); }else{ root.setAttribute('data-horosa-appearance', was); } }
}
function stackImages(imgs){
	const W = Math.max(...imgs.map((i)=>i.width)), gap = 48;
	const cv = document.createElement('canvas');
	cv.width = W; cv.height = imgs.reduce((h, i)=>h + i.height, 0) + gap * (imgs.length - 1);
	const c = cv.getContext('2d');
	c.fillStyle = INK.paper; c.fillRect(0, 0, cv.width, cv.height);
	let y = 0;
	imgs.forEach((i)=>{ c.drawImage(i, (W - i.width) / 2, y); y += i.height + gap; });
	return cv;
}

// 中栏现在画的是什么:回一张画布;没有图的(形势、水龙)回 null
async function picture({ board, host }){
	if(board && board.plan){
		const img = await loadImage(board.plan.src);
		if(img){ return paintOverlay({ ...board, img }); }
	}
	if(board){ return paintBoard(board); }
	if(!host){ return null; }
	const imgs = (await Promise.all(serializeSvgs(host).map(loadImage))).filter(Boolean);
	return imgs.length ? stackImages(imgs) : null;
}

// spec = { method, place, head, tree, board: { data, view, orient, opts, north, plan } | null, host }。kind = board / report / print。回 'none' = 这一法没有图可存
export async function exportMethod(kind, spec){
	// 字都在各处换好了界面语言再画:画的时候画布那一层不再换第二遍(日文换两遍会串字)
	const image = await withOriginalScript(()=>picture(spec));
	if(kind === 'board' && !image){ return 'none'; }
	const { title, lead } = reportHead(spec.head);
	const now = new Date();
	const parts = splitReading(spec.tree);
	const method = say(spec.method);
	const doc = {
		eyebrow: [kind === 'board' ? '' : `${say('星阙')} · ${say('风水')}`, method, ...spec.place.map(say), kind === 'board' ? '' : sayDay(now)].filter(Boolean).join('　'),
		title: title || method, lead, image,
		sections: kind === 'board' ? [] : readingSections(parts.all).concat(readingSections(parts.basis)),
		foot: kind === 'board' ? '' : say(FOOT),
	};
	const name = `${method}-${say(spec.place[0])}`;
	const cv = await withOriginalScript(()=>buildReportPage(doc));
	if(kind === 'print'){ await printHtmlDocument(printPagesHtml(`${name}-${say('报告')}`, splitPages(cv).map((p)=>p.toDataURL('image/png')))); return ''; }
	await announceSave(saveBlobSmart(`${name}-${say(kind === 'board' ? '盘面' : '报告')}.png`, base64ToBlob(cv.toDataURL('image/png'), 'image/png')), '已导出图片');
	return '';
}
