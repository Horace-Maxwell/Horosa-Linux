// 逐页的单页 PDF → 一份:换成标准纸张、加书签与文档信息、把部首区的字还原成常用字(否则「八」「金」搜不到)。
import { PDFDocument, PDFName, PDFString, PDFHexString, PDFArray, PDFRawStream, PDFDict, PDFRef, decodePDFRawStream } from 'pdf-lib';

// 康熙部首 → 统一汉字用兼容分解;部首补充区没有分解,逐个对照(码位 → 常用字)
const EXTRA = { 0x2E81: '厂', 0x2E83: '\u4e5a', 0x2E84: '乙', 0x2E85: '亻', 0x2E86: '冂', 0x2E88: '刀', 0x2E89: '刂', 0x2E8A: '卜', 0x2E8C: '小', 0x2E8D: '小', 0x2E8E: '兀', 0x2E8F: '\u5c23', 0x2E90: '尢', 0x2E92: '巳', 0x2E93: '幺', 0x2E94: '彑', 0x2E96: '忄', 0x2E98: '扌', 0x2E99: '攵', 0x2E9B: '旡', 0x2E9D: '月', 0x2E9E: '\u6b7a', 0x2E9F: '母', 0x2EA0: '民', 0x2EA1: '氵', 0x2EA2: '\u6c3a', 0x2EA3: '灬', 0x2EA4: '\u722b', 0x2EA5: '\u722b', 0x2EA6: '丬', 0x2EA7: '牛', 0x2EA8: '犭', 0x2EA9: '王', 0x2EAB: '目', 0x2EAC: '示', 0x2EAD: '礻', 0x2EAE: '竹', 0x2EAF: '糹', 0x2EB0: '纟', 0x2EB1: '\u7f53', 0x2EB2: '\u7f52', 0x2EB6: '羊', 0x2EB9: '\u8002', 0x2EBA: '肀', 0x2EBB: '聿', 0x2EBC: '肉', 0x2EBD: '臼', 0x2EBE: '艹', 0x2EBF: '艹', 0x2EC0: '艹', 0x2EC1: '虎', 0x2EC2: '衤', 0x2EC3: '\u8980', 0x2EC4: '西', 0x2EC5: '见', 0x2EC6: '角', 0x2EC8: '讠', 0x2EC9: '贝', 0x2ECB: '车', 0x2ECC: '辶', 0x2ECD: '辶', 0x2ECF: '邑', 0x2ED0: '钅', 0x2ED1: '長', 0x2ED3: '长', 0x2ED4: '门', 0x2ED6: '阝', 0x2ED7: '雨', 0x2ED8: '青', 0x2ED9: '韦', 0x2EDA: '页', 0x2EDB: '风', 0x2EDC: '飞', 0x2EDD: '食', 0x2EE0: '饣', 0x2EE2: '马', 0x2EE3: '骨', 0x2EE4: '鬼', 0x2EE5: '鱼', 0x2EE6: '鸟', 0x2EE7: '卤', 0x2EE8: '麦', 0x2EE9: '黄', 0x2EEA: '黾', 0x2EEB: '斉', 0x2EEC: '齐', 0x2EED: '歯', 0x2EEE: '齿', 0x2EEF: '竜', 0x2EF0: '龙', 0x2EF1: '龜', 0x2EF2: '亀', 0x2EF3: '龟' };
export function unifyRadical(ch){
	const cp = ch.codePointAt(0);
	if(cp >= 0x2F00 && cp <= 0x2FD5){ return ch.normalize('NFKC'); }
	if(cp >= 0x2E80 && cp <= 0x2EFF){ return EXTRA[cp] || ch; }
	return ch;
}
// 字形对照表里的目标码位:只改写落在部首区的
export function fixToUnicode(text){
	let n = 0;
	const out = `${text}`.replace(/<([0-9A-Fa-f]{4,})>/g, (all, hex)=>{
		if(hex.length % 4 !== 0){ return all; }
		const units = hex.match(/.{4}/g).map((h)=>String.fromCharCode(parseInt(h, 16)));
		const fixed = units.map(unifyRadical).join('');
		if(fixed === units.join('')){ return all; }
		n += 1;
		return `<${fixed.split('').map((c)=>c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`;
	});
	return n ? out : null;
}
const latin = (u8)=>{ let s = ''; for(let i = 0; i < u8.length; i += 8192){ s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); } return s; };
const bytes = (s)=>{ const u = new Uint8Array(s.length); for(let i = 0; i < s.length; i += 1){ u[i] = s.charCodeAt(i) & 255; } return u; };
export const b64ToBytes = (b)=>bytes(atob(b));

function repairFonts(pdf){
	pdf.context.enumerateIndirectObjects().forEach(([, obj])=>{
		const dict = obj instanceof PDFDict ? obj : null;
		if(!dict || dict.get(PDFName.of('Type')) !== PDFName.of('Font')){ return; }
		const ref = dict.get(PDFName.of('ToUnicode'));
		const st = ref instanceof PDFRef ? pdf.context.lookup(ref) : null;
		if(!(st instanceof PDFRawStream)){ return; }
		try{
			const fixed = fixToUnicode(latin(decodePDFRawStream(st).decode()));
			if(fixed){ pdf.context.assign(ref, pdf.context.flateStream(bytes(fixed))); }
		}catch(_){ /* 对照表读不懂就保持原样,文字照样看得见 */ }
	});
}
function addOutline(pdf, marks){
	const pages = pdf.getPages();
	const list = (marks || []).filter((m)=>m && m.t && pages[m.p]);
	if(!list.length){ return; }
	const rootRef = pdf.context.nextRef();
	const refs = list.map(()=>pdf.context.nextRef());
	list.forEach((m, i)=>{
		const dest = PDFArray.withContext(pdf.context);
		[pages[m.p].ref, PDFName.of('XYZ'), pdf.context.obj(null), pdf.context.obj(null), pdf.context.obj(null)].forEach((x)=>dest.push(x));
		const d = pdf.context.obj({});
		d.set(PDFName.of('Title'), PDFHexString.fromText(m.t));
		d.set(PDFName.of('Parent'), rootRef);
		d.set(PDFName.of('Dest'), dest);
		if(i){ d.set(PDFName.of('Prev'), refs[i - 1]); }
		if(i < list.length - 1){ d.set(PDFName.of('Next'), refs[i + 1]); }
		pdf.context.assign(refs[i], d);
	});
	const root = pdf.context.obj({ Type: 'Outlines', Count: list.length });
	root.set(PDFName.of('First'), refs[0]);
	root.set(PDFName.of('Last'), refs[refs.length - 1]);
	pdf.context.assign(rootRef, root);
	pdf.catalog.set(PDFName.of('Outlines'), rootRef);
}

export async function mergeReportPages(pages, { marks = [], size = [595.28, 841.89], title = '', lang = 'zh-Hans', author = '' } = {}){
	const out = await PDFDocument.create();
	for(let i = 0; i < pages.length; i += 1){
		const one = await PDFDocument.load(b64ToBytes(pages[i]));
		// Linux 一次给一份多页的,macOS 每页一份
		(await out.copyPages(one, one.getPageIndices())).forEach((p)=>{
			const { width, height } = p.getSize();
			p.scaleContent(size[0] / width, size[1] / height);
			p.setSize(size[0], size[1]);
			out.addPage(p);
		});
	}
	repairFonts(out);
	addOutline(out, marks);
	out.setTitle(title, { showInWindowTitleBar: true });
	if(author){ out.setAuthor(author); out.setCreator(author); }
	out.catalog.set(PDFName.of('Lang'), PDFString.of(lang));
	const data = await out.save();
	return new Blob([data], { type: 'application/pdf' });
}
