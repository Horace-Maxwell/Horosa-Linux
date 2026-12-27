// 嵌着星体符号的说明行:源码里每一句都有英文与日文整句译文,符号一个不少;简繁界面照中文原样画
import React from 'react';
import fs from 'fs';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import GlyphLine from '../GlyphLine';
import { toDisplayPattern, applyScriptMode, __resetScriptModeForTest } from '../../../utils/scriptMode';

const ROOT = path.resolve(__dirname, '../..');
const files = [];
(function walk(d){ fs.readdirSync(d, { withFileTypes: true }).forEach((e)=>{
	const p = path.join(d, e.name);
	if(e.isDirectory()){ if(e.name !== '__tests__'){ walk(p); } }
	else if(/\.js$/.test(e.name)){ files.push(p); }
}); }(ROOT));
const LINES = [...new Set(files.flatMap((f)=>{
	const s = fs.readFileSync(f, 'utf8');
	const whole = [...s.matchAll(/<GlyphLine scope="(\w+)" text="([^"]+)"/g)].map((m)=>`${m[1]}\t${m[2]}`);
	// 句尾是查表来的几种(「{0} 凌驾 {1}，三分压制」):表里每一种都拼出来查
	const tabled = [...s.matchAll(/<GlyphLine scope="(\w+)" text=\{`([^`$]+)\$\{(\w+)\[/g)].flatMap((m)=>{
		const t = s.match(new RegExp(`const ${m[3]} = \\{([^}]*)\\}`));
		return [...((t && t[1]) || '').matchAll(/'([^']*[\u4e00-\u9fff][^']*)'/g)].map((x)=>`${m[1]}\t${m[2]}${x[1]}`);
	});
	return whole.concat(tabled);
}))].map((x)=>x.split('\t'));

afterEach(()=>{ __resetScriptModeForTest(); });

test('源码里找得到这些句子', ()=>{ expect(LINES.length).toBeGreaterThan(9); });

test.each(['en', 'ja'])('%s:每句都有整句译文,占位一个不少', async (mode)=>{
	await applyScriptMode(mode);
	LINES.forEach(([scope, text])=>{
		const out = toDisplayPattern(text, scope);
		const want = (text.match(/\{\d\}/g) || []).sort();
		expect([text, (`${out}`.match(/\{\d\}/g) || []).sort()]).toEqual([text, want]);
		if(mode === 'en'){ expect(out).not.toMatch(/[㐀-鿿]/); }
		const n = want.length;
		const html = renderToStaticMarkup(<GlyphLine scope={scope} text={text} parts={Array.from({ length: n }, (_, i)=><b key={i}>{`#${i}`}</b>)}><i>原句</i></GlyphLine>);
		for(let i = 0; i < n; i += 1){ expect(html).toContain(`<b>#${i}</b>`); }
		expect(html).not.toContain('原句');
	});
});

test('简体照原句画', async ()=>{
	await applyScriptMode('hans');
	expect(renderToStaticMarkup(<GlyphLine scope="astrochart" text="{0} 自 {1} 传光予 {2}" parts={['a', 'b', 'c']}><i>原句</i></GlyphLine>)).toBe('<i>原句</i>');
});
