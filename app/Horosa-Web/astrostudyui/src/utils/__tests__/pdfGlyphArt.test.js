// 内嵌字体没有的字不落成方框:有等价写法的换写法,没有的用本机字体画成小图嵌进去,并写上原字(复制 / 搜索照得原字)。
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { buildExportPdfVectorBlob, pdfSafeText, pdfUndrawable } from '../aiExportPdfVector';
import { actualTextHex, embedGlyphArt, PDF_ART_MAX } from '../pdfGlyphArt';

const fontkit = require('@pdf-lib/fontkit');
const FONTS = path.join(__dirname, '../../../public/fonts');
const CS = new Set(fontkit.create(fs.readFileSync(path.join(FONTS, 'HorosaCJK-subset.ttf'))).characterSet);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// PDF 里全部内容流解压后的文字
function streams(buf){
	const out = [];
	let i = 0;
	for(;;){
		const a = buf.indexOf('stream', i);
		if(a < 0){ break; }
		const start = buf[a + 6] === 13 ? a + 8 : a + 7;
		const b = buf.indexOf('endstream', start);
		if(b < 0){ break; }
		try{ out.push(zlib.inflateSync(buf.slice(start, b)).toString('latin1')); }catch(e){ /* 字体 / 图片流 */ }
		i = b + 9;
	}
	return out.join('\n');
}
async function build(text, opts){
	const blob = await buildExportPdfVectorBlob({ tech: '六爻', text, ...(opts || {}) });
	const buf = await new Promise((res, rej)=>{ const r = new FileReader(); r.onload = ()=>res(Buffer.from(r.result)); r.onerror = rej; r.readAsArrayBuffer(blob); });
	return streams(buf);
}

describe('PDF 里字体没有的字', ()=>{
	const saved = {};
	const drawn = [];
	beforeEach(()=>{
		drawn.length = 0;
		saved.fetch = global.fetch;
		saved.create = document.createElement;
		global.fetch = async (url)=>{ const f = path.join(FONTS, `${url}`.split('/').pop()); const b = fs.readFileSync(f); return { ok: true, status: 200, arrayBuffer: async ()=>b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
		document.createElement = function create(tag, ...rest){
			if(`${tag}`.toLowerCase() !== 'canvas'){ return saved.create.call(document, tag, ...rest); }
			const ctx = { measureText: (t)=>({ width: 128 * [...t].length }), fillText: (t)=>drawn.push([t, ctx.fillStyle]) };
			return { getContext: ()=>ctx, toDataURL: ()=>PNG };
		};
	});
	afterEach(()=>{ global.fetch = saved.fetch; document.createElement = saved.create; });

	test('拉丁字母与分数换成读得出的写法,不当缺字', ()=>{
		expect(pdfSafeText('Đà Nẵng · Łódź · Gəncə · Şırnak · cœur', CS)).toBe('Dà Nang · Lódz · Ganca · Sirnak · coeur');
		expect(pdfSafeText('余 ⅓ 日 · kꜣ', CS)).toBe('余 1/3 日 · ka');
		expect([...pdfUndrawable('Đà Nẵng ⅓ kꜣ 甲子 ☉ 12˚ a\u200Db', CS)]).toEqual([]);
	});
	test('缺字按字收齐;要连写的文字整段算一个;空白与图片数据串不算', ()=>{
		expect([...pdfUndrawable('王囧 🔮 محمد Иван 王囧\u2003', CS)]).toEqual(['囧', '🔮', 'محمد', 'Иван']);
		expect(pdfUndrawable(`data:image/png;base64,${'A'.repeat(200000)}`, CS).size).toBe(0);
	});
	test('🔴 缺字嵌成图、写上原字,前后文字照写;页面上不再有方框', async ()=>{
		const t = await build('【起盘信息】\n求测人：王囧\n\n🔮 所问');
		expect(t).toContain(`/ActualText <${actualTextHex('囧')}>`);
		expect(t).toContain(`/ActualText <${actualTextHex('🔮')}>`);
		expect((t.match(/ BDC\n/g) || []).length).toBe(2);
		expect((t.match(/(?:^|\n)EMC(?:\n|$)/g) || []).length).toBe(2);
		expect(t).toMatch(/\/Image-\d+ Do/);
		expect(drawn.filter((x)=>x[0] === '囧').map((x)=>x[1])).toEqual(['#121212', '#ffffff']);   // 深色字一份、标题条白字一份
	});
	test('符号放大到与汉字相称(字体里只有半个字高),汉字照原大小', async ()=>{
		const fonts = [];
		document.createElement = function sized(tag, ...rest){
			if(`${tag}`.toLowerCase() !== 'canvas'){ return saved.create.call(document, tag, ...rest); }
			const ctx = { measureText: ()=>({ width: 60, actualBoundingBoxAscent: 64, actualBoundingBoxDescent: 0 }), fillText: (t)=>fonts.push([t, ctx.font.split('px')[0]]), strokeText(){} };
			return { getContext: ()=>ctx, toDataURL: ()=>PNG };
		};
		await embedGlyphArt({ embedPng: async ()=>({}) }, ['♄', '囧']);
		expect(fonts.filter((x)=>x[0] === '囧')[0][1]).toBe('128');
		expect(Number(fonts.filter((x)=>x[0] === '♄')[0][1])).toBeCloseTo(204.8, 1);
	});
	test('没有缺字的文件一张图都不画', async ()=>{
		const t = await build('【起盘信息】\n求测人：王平');
		expect(t).not.toContain('ActualText');
		expect(drawn).toEqual([]);
	});
	test('没有画布 = 照旧落成方框,不报错;一份文件画的字数有上限', async ()=>{
		document.createElement = function none(tag, ...rest){ return `${tag}`.toLowerCase() === 'canvas' ? { getContext: ()=>null } : saved.create.call(document, tag, ...rest); };
		await expect(build('王囧')).resolves.not.toContain('ActualText');
		document.createElement = function ok(){ return { getContext: ()=>({ measureText: ()=>({ width: 128 }), fillText(){} }), toDataURL: ()=>PNG }; };
		const many = Array.from({ length: PDF_ART_MAX + 50 }, (_, i)=>String.fromCodePoint(0x20000 + i));
		expect((await embedGlyphArt({ embedPng: async ()=>({}) }, many)).size).toBe(PDF_ART_MAX);
	});
});
