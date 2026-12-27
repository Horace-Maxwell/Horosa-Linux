// 条件参数表单里的字:标签与选项照注册表原来的写法;悬停说明是给人看的,不带函数名、内部说法;
// 英文 / 日文界面里单看认不出意思的一个字换成说得清的;改写表里的每一条都还对得上注册表。
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { fieldHint, fieldLabel, optionLabel, plainSegs } from '../zeriFieldWords';
const fs = require('fs');
const path = require('path');
const scriptMode = require('../../../utils/scriptMode');
const inMode = (mode, fn)=>{ const spy = jest.spyOn(scriptMode, 'currentScriptMode').mockReturnValue(mode); try{ return fn(); }finally{ spy.mockRestore(); } };

const eachField = (fn)=>SCHOOLS_FOR_TEST.forEach(({ key, school })=>Object.keys(school.types).forEach((t)=>(school.types[t].fields || []).forEach((f)=>fn(f, `${key}.${t}.${f.key}`))));

describe('表单里的字', ()=>{
	test('悬停说明不带函数名、英文字段名与半角标点', ()=>{
		const bad = [];
		eachField((f, at)=>[f.hint, ...(f.options || []).map((o)=>o.hint)].forEach((h)=>{
			const s = fieldHint(h);
			if(/[A-Za-z_]{4,}|同函数|同源|工作台|[,;()]/.test(s)){ bad.push(`${at} ${s}`); }
		}));
		expect(bad).toEqual([]);
	});
	test('中文界面:标签与选项一字不改,照注册表原来的写法(恒星另写上中国星名)', ()=>{
		const bad = [];
		let stars = 0;
		eachField((f, at)=>{
			if(fieldLabel(f.label) !== `${f.label === undefined || f.label === null ? '' : f.label}`){ bad.push(`${at} ${f.label}`); }
			(f.options || []).forEach((o)=>{
				const s = optionLabel(o.label, f.label);
				if(s === `${o.label}`){ return; }
				if(/^[\u4e00-\u9fff]+ [A-Z]/.test(s) && s.includes(`${o.label}`.replace(/\(.*$/, ''))){ stars += 1; }else{ bad.push(`${at} ${o.label} → ${s}`); }
			});
		});
		expect(bad).toEqual([]);
		expect(stars).toBeGreaterThan(0);
	});
	test('改写表没有过期的条目', ()=>{
		const live = new Set();
		const labels = new Set();
		eachField((f)=>{
			[f.hint, ...(f.options || []).map((o)=>o.hint)].forEach((h)=>{ if(h){ live.add(h); } });
			labels.add(f.label);
			labels.add(`${f.label || ''}`.replace(/\s*[（(].*$/, ''));   // 按字段列的摘要里,字段名不带括号
		});
		const src = fs.readFileSync(path.resolve(__dirname, '../zeriFieldWords.js'), 'utf8');
		const table = (name)=>{ const at = src.indexOf(`const ${name} = {`); return src.slice(at, src.indexOf('\n};', at)); };
		const hints = [...table('HINTS').matchAll(/^\t'(.*?)': '/gm)].map((m)=>m[1]);
		expect(hints.length).toBeGreaterThan(30);
		expect(hints.filter((k)=>!live.has(k))).toEqual([]);
		const short = [...table('SHORT').matchAll(/(?:^\t|, )(?:'([^']+)'|([^\s',:]+)): '/gm)].map((m)=>m[1] || m[2]);
		expect(short.length).toBeGreaterThan(20);
		expect(short.filter((k)=>!labels.has(k))).toEqual([]);
	});
	test('英文 / 日文界面:只有一个字的字段名都换成一问(单个字没法译)', ()=>{
		[scriptMode.UI_EN, scriptMode.UI_JA].forEach((mode)=>{
			const one = [];
			inMode(mode, ()=>eachField((f, at)=>{ if([...fieldLabel(f.label)].length === 1){ one.push(`${at} ${f.label}`); } }));
			expect(one).toEqual([]);
		});
	});
	test('按字段列的摘要:字段名换成一问,单字的取值写全;取值里恰好同字的不动', ()=>{
		const seg = (text)=>({ text });
		const t = (segs, type)=>plainSegs(segs, type).map((x)=>x.text).join('');
		expect(t(['星期', ' · ', '支', ': ', '六', '/', '日'].map(seg), 'week_day')).toBe('星期 · 地支: 周六/周日');
		expect(t(['七态', ' · ', '曜', ': ', '木', ' · ', '七态', ': ', '垣', '/', '庙'].map(seg), 'dignity_seven')).toBe('七态 · 看哪颗星: 木 · 七态: 入垣/庙');
		expect(t(['单星状态', ' · ', '星', ': ', '日'].map(seg), 'x')).toBe('单星状态 · 哪颗星: 日');
	});
	test('换字不换意思', ()=>{
		const label = '星名(任一;三垣派选「任意」或留空=有列宿加临即命中)';
		expect(fieldLabel(label)).toBe(label);
		expect(optionLabel('任意硬相位(0/90/180)')).toBe('任意硬相位(0/90/180)');
		expect(fieldHint('空=任意宫;转盘中宫无门')).toBe('空着就是任意宫；转盘中宫无门');
		expect(fieldHint('随便一个 someFunctionName 的说明')).toBe('');   // 带函数名又没改写过:宁可不显示
		inMode(scriptMode.UI_EN, ()=>{
			expect(fieldLabel('支')).toBe('地支');
			expect(optionLabel('≥N')).toBe('至少');
		});
		expect(optionLabel('≥N')).toBe('≥N');
	});
});
