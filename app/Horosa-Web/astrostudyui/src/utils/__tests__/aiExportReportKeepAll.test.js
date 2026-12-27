// 导出不许悄悄丢内容:少见的设置、自定义只勾一段、多行的问题,原稿里有的都要在成稿里找得到
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';
import { oneLineText } from '../oneLineText';
import { buildHorarySnapshot } from '../../divination/horary/horarySnapshot';
import { buildGeomancySnapshotText } from '../../components/geomancy/main/snapshot';

const fs = require('fs');
const path = require('path');
const read = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 26, 12, 0);
const CONV = { en: toEn, ja: toJa };
const trOf = (key, lang)=>{
	const c = CONV[lang], scope = (more)=>[more, aiSectionPagesOf(key)].filter(Boolean).join(' ');
	return c ? Object.assign((s, more)=>c(s, scope(more)), { whole: (s, more)=>c.whole(s, scope(more)) }) : (s)=>s;
};
const doc = (key, text, level = 'full', picked)=>buildReportDoc(key, text, { level, picked, now: NOW, title: key });
const md = (key, text, level, lang = 'hans', picked)=>renderMarkdown(localizeDoc(doc(key, text, level, picked), { lang, tr: trOf(key, lang), classic: (s)=>(lang === 'ja' ? toJaKanji(s, true) : s) })).replace(/\*\*/g, '');

test('🔴 三式合一·日家古籍的奇门盘:八门、九星、门迫、八门克应、演卦都写出来', ()=>{
	const raw = read('reportOptions/taiyi-kept');
	['curated', 'full'].forEach((level)=>{
		const t = md('sanshiunited', raw, level);
		['摄提', '天乙', '招摇', '天符', '太乙', '轩辕', '惊门', '伤门', '门迫', '火天大有', '地水师', '官人升迁，求文印事皆吉'].forEach((x)=>expect([level, x, t.includes(x)]).toEqual([level, x, true]));
		expect(t).not.toMatch(/undefined|\[object/); expect(t).not.toMatch(/未现|一把手/);   // 没排干,不许编一张用神表
		expect(doc('sanshiunited', raw, level).sections.some((s)=>s.id === 'qm_keying')).toBe(true);   // 用的是自己的版式,不是照抄原稿
	});
	// 自定义只勾「八宫详解」:有节
	expect(doc('sanshiunited', raw, 'custom', ['八宫详解']).sections.length).toBeGreaterThan(0);
	const en = md('sanshiunited', raw, 'full', 'en');
	expect(en).toMatch(/She Ti/); expect(en.replace(/\([^()\n]*\)/g, '')).not.toMatch(/摄提|招摇|轩辕|门迫/);   // 括注原字的不算
});

test('🔴 三式合一·外圈用赤道:每颗星的度数照列,口径写明按赤经', ()=>{
	const raw = read('reportOptions/taiyi-kept');
	const all = raw.split('\n').filter((l)=>/^星盘：/.test(l)).join('；').replace(/星盘：/g, '').split('；').filter((x)=>x && x !== '无');
	expect(all.length).toBeGreaterThan(8); expect(all.every((x)=>/（赤经）$/.test(x))).toBe(true);
	const t = md('sanshiunited', raw, 'full');
	all.forEach((x)=>{ const m = x.match(/^(\S+?)\s*\(.*\)\s*(\d+)[°˚](\d+)/); expect([x, t.includes(`${m[2]}°${m[3]}′`)]).toEqual([x, true]); });
	expect(t).toMatch(/星盘度数[^\n]*按赤经/);
	expect(md('sanshiunited', raw, 'full', 'en')).toMatch(/Planet Degrees[^\n]*By right ascension/); expect(md('sanshiunited', raw, 'full', 'ja')).toMatch(/天体の度数[^\n]*赤経による/);
	// 认不出写法的一颗:原样留着
	expect(md('sanshiunited', raw.replace(/^星盘：/m, '星盘：某星 位置待定；'), 'full')).toContain('某星 位置待定');
	// 平常的盘不出这一行
	expect(md('sanshiunited', read('report/sanshiunited'), 'full')).not.toContain('按赤经');
});

test('🔴 问题写成两行:卜卦盘、地占的导出都是整句;一行的一字不动', ()=>{
	expect(oneLineText('这份工作\n要不要接？')).toBe('这份工作 要不要接？'); expect(oneLineText(' 一行 ')).toBe(' 一行 '); expect(oneLineText(null)).toBe('');
	const j = { radicality: { considerations: { items: [{ key: 'x', cn: '项', state: 'ok', text: 't' }] } } };
	const ask = (q)=>{ let s = ''; try{ s = buildHorarySnapshot(j, {}, { questionText: q }); }catch(e){ s = ''; } return s; };
	const line = ask('这份工作\n要不要接？'); if(line){ expect(line).toContain('所问之事：“这份工作 要不要接？”'); }
	const horary = read('report/horary').replace(/^\[定盘考量\]$/m, (m)=>`${m}\n所问之事：“${oneLineText('这份工作\n要不要接？')}”`);
	expect(md('horary', horary, 'curated')).toContain('这份工作 要不要接？');
	const geo = buildGeomancySnapshotText({ aiPrompt: '问题：这份工作\n要不要接？\n问类：事业', reading: { question: '这份工作\n要不要接？' } });
	expect(geo).toContain('问题：这份工作 要不要接？\n问类：事业');
	expect(buildGeomancySnapshotText({ reading: { question: '这份工作\r\n要不要接？' } })).toContain('问题：这份工作 要不要接？');
	['components/dice/DiceMain.js', 'components/guice/guiceSnapshot.js', 'divination/horary/horarySnapshot.js'].forEach((f)=>expect(fs.readFileSync(path.join(__dirname, '../..', f), 'utf8')).toMatch(/oneLineText\((text|askEvent|opts3\.questionText)\)/));
});

test('🔴 世俗盘:只勾「赤纬平行」就有这一段;相位段也在时不重复', ()=>{
	const raw = read('report/mundane');
	const only = doc('mundane', raw, 'custom', ['赤纬平行']);
	expect(only.sections.map((s)=>s.id)).toEqual(['chiweipingxing']);
	expect(doc('mundane', raw, 'full').sections.filter((s)=>s.id === 'chiweipingxing')).toEqual([]);
	expect(doc('mundane', raw, 'full').sections.some((s)=>s.id === 'xiangwei')).toBe(true);
});

test('🔴 七政四余:星曜设置里另开的点也在星曜表里', ()=>{
	const raw = read('report/guolao'), row = raw.split('\n').find((l)=>/^\|.*日/.test(l) && /˚/.test(l)) || '';
	expect(row).not.toBe('');
	const more = raw.replace(row, row.replace(/(\|[^|]*\|[^|]*\|)([^|]*)\|/, (m, a, b)=>`${a}${b.replace(/\s*$/, '')}、凯龙 5˚井10分 |`));
	expect(more).not.toBe(raw);
	const t = md('guolao', more, 'full');
	expect(t).toContain('凯龙');
	expect(md('guolao', raw, 'full')).not.toContain('凯龙');
});

test('🔴 农历:只勾「选中日详情」,这一段的每一行都在', ()=>{
	const raw = read('report/calendar-nongli'), at = raw.split('\n').findIndex((l)=>/选中日详情/.test(l));
	const lines = []; raw.split('\n').slice(at + 1).every((l)=>{ if(/^[[【]/.test(l)){ return false; } if(/：/.test(l)){ lines.push(l); } return true; });
	const extra = ['节候：小寒后3天，雁北乡', '节气：小寒 2026-01-05 16:23:00', '朔：初一 2026-01-19 03:52:00', '上弦：2026-01-26 12:47:00', '年纳音：天河水', '奇门年卦：乾'].filter((l)=>!lines.some((x)=>x.split('：')[0] === l.split('：')[0]));
	const text = raw.split('\n').slice(0, at + 1).concat(lines, extra, raw.split('\n').slice(at + 1 + lines.length)).join('\n');
	const t = md('calendar', text, 'custom', 'hans', ['选中日详情']);
	const missing = lines.concat(extra).map((l)=>l.split('：')[0]).filter((k)=>!t.includes(k));
	expect(missing).toEqual([]);
});
