// 名人录这一页 → 导出文档:一行一人(姓名、身份、出生、地点、日月升、等级),有简介的另列一节。c = 报告的单元格与块
import { bornClock, bornDate, personName, placeText, signName } from './rollText';
import { briefText } from './RollCards';

export function rollDoc(c, { store, index, rows, briefs, original, lang, total, from, asked, tags }){
	if(!rows.length){ return null; }
	const { columns: k, text } = store, zh = lang === 'zh' && !original;
	const say = (t)=>(zh ? t : c.raw(t));   // 中文名、中文简介跟着简繁走;原名、外文照登
	const who = (i)=>{ const n = personName(store, i, original); return say([n.main, lang === 'zh' ? n.sub : ''].filter(Boolean).join('　')); };
	const sign = (col, i, ok)=>(ok && k[col][i] < 12 ? signName(k[col][i]) : '');
	const bios = rows.map((i)=>({ i, t: briefText(briefs.get(i), zh).text })).filter((x)=>x.t);
	return {
		title: '名人库',
		head: [
			{ k: '人数', v: c.num(total.toLocaleString('en-US')), top: true }, { k: '本页', v: c.num(`${from + 1}–${from + rows.length}`), top: true },
			{ k: '关键词', v: c.raw(asked) }, { k: '条件', v: c.list(tags) },
		],
		sections: [
			c.section('list', 'chart', '名录', [c.trimTable(c.table(['姓名', '身份', '出生', '时刻', '地点', '太阳', '月亮', '上升', '等级'], rows.map((i)=>{
				const lead = index.leadOf(i), timed = k.time[i] === 1;
				return [who(i), lead ? lead.zh : '', say(bornDate(text.birth[i], lang)), c.num(timed ? bornClock(text.birth[i]) : ''), say(placeText(text.pos[i], text.posZh[i], zh ? 'zh' : 'en')), sign('sunSign', i, true), sign('moonSign', i, true), sign('ascSign', i, timed), k.aa[i] ? 'AA' : 'A'];
			})))], { pages: 'astrodata' }),
			c.section('bio', 'detail', '简介', [c.kvs(bios.map((x)=>({ k: who(x.i), v: say(x.t) })))], { pages: 'astrodata' }),
		],
	};
}

// 一个人 → 导出文档:盘与星体位置、出生资料、生平照页面取,亲属与年表排成表
export function personDoc(c, { el, name, lead, zh, kin, events }){
	const say = (t)=>(zh ? t : c.raw(t));
	const wheel = el.querySelector('.adb-wheel');
	return {
		title: c.raw(name.main),
		figure: wheel ? ()=>c.figureOf(wheel) : null,
		head: [{ k: '姓名', v: c.raw([name.main, name.sub].filter(Boolean).join('　')), top: true }, { k: '身份', v: lead ? lead.zh : '', top: true }],
		sections: [
			...c.domSections(el, { firstTitle: '出生资料', skip: '.adb-kin, .adb-years' }),
			c.section('kin', 'relation', '亲属与往来', [c.trimTable(c.table(['关系', '姓名', '身份', '出生'], kin.map((r)=>[r.label, say(r.name), r.job, say(r.born)])))]),
			c.section('years', 'timeline', '大事年表', [c.trimTable(c.table(['年', '岁', '事', '月日', '行运', '说明'], events.map((e)=>[c.num(e.year), c.num(e.age), e.what, say(e.day), e.mark, c.raw(e.note)])))]),
			c.section('kinbio', 'detail', '这些人的简介', [c.kvs(kin.filter((r)=>r.brief).map((r)=>({ k: say(r.name), v: say(r.brief) })))]),
		],
	};
}
