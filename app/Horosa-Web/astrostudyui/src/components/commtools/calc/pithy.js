// 八字规则的分节与取舍:计算服务给的整份口诀 → 一节一节(标题、排法、条目)。
import { GANS, ZHIS } from './pillars';
import { cnPunct } from '../../../utils/cnPunct';
import { twoTextOneLine } from '../../../utils/helper';

const GROUPS = [
	['干支口诀', ['三字诀', '四字诀', '纳音断运', '五行颠倒']],
	['格局用神', ['从格', '从儿格', '格局', '去寡（去官杀）', '寒暖调候', '顺逆', '清浊', '清浊层次']],
	['六亲人事', ['父母(出生层次)', '子息', '兄弟', '婚姻', '喜用两伤男命', '喜用两伤女命', '兵卒', '牢狱', '流年']],
];
// 两句一行排的几节(原来就是对句)
const PAIRED = ['子息', '格局', '顺逆', '清浊'];
const clean = (t)=>cnPunct(`${t || ''}`.replace(/\uFE0F/g, '').trim());

export function pithySections(pithy){
	if(!pithy){ return []; }
	const out = [];
	const add = (group, id, title, kind, items, sub)=>{ if(items.length){ out.push({ group, id, title, kind, items, sub }); } };
	const one = (group, key)=>{
		const v = pithy[key];
		if(!v){ return; }
		if(key === '三字诀'){
			add(group, '三字诀干', '三字诀 天干', 'gan', GANS.map((g)=>({ head: g, text: clean(v[g]) })).filter((x)=>x.text), '四柱加三垣');
			add(group, '三字诀支', '三字诀 地支', 'zhi', ZHIS.map((g)=>({ head: g, text: clean(v[g]) })).filter((x)=>x.text), '四柱加三垣');
		}else if(key === '四字诀'){
			add(group, key, '四字诀 天干', 'gan4', GANS.map((g)=>({ head: g, text: clean(v[g]) })).filter((x)=>x.text), '四柱加三垣');
		}else if(key === '纳音断运'){
			add(group, key, '日柱纳音见大运地支', 'el', Object.keys(v).map((k)=>({ head: k, text: clean(v[k]) })));
		}else if(key === '五行颠倒'){
			const els = Object.keys(v).filter((k)=>k !== '速记');
			add(group, key, key, 'flip', els.map((k)=>({ head: k, cells: v[k].map(clean) })).concat(v['速记'] ? [{ head: '', cells: v['速记'].map(clean) }] : []));
		}else if(key === '从格'){
			Object.keys(v).forEach((k)=>add(group, `从格${k}`, `从格 ${k}`, 'list', twoTextOneLine(v[k], 2).map((t)=>({ text: clean(t) }))));
		}else{
			add(group, key, cnPunct(key), 'list', (PAIRED.indexOf(key) >= 0 ? twoTextOneLine(v, 2) : v).map((t)=>({ text: clean(t) })));
		}
	};
	const known = [];
	GROUPS.forEach(([g, keys])=>keys.forEach((k)=>{ known.push(k); one(g, k); }));
	Object.keys(pithy).filter((k)=>known.indexOf(k) < 0 && Array.isArray(pithy[k])).forEach((k)=>one('其他', k));
	return out;
}

// 四柱加三垣(胎元 / 命宫 / 身宫)里每个干支字出现几次
export function countChars(fourColumns){
	const n = {};
	['year', 'month', 'day', 'time', 'tai', 'ming', 'shen'].forEach((k)=>{ const gz = fourColumns && fourColumns[k] && fourColumns[k].ganzi; `${gz || ''}`.split('').forEach((c)=>{ n[c] = (n[c] || 0) + 1; }); });
	return n;
}
// 这一条口诀当前命盘用不用得上:三字诀 = 正好三个(地支没有四字诀,三个起算),四字诀 = 四个起
export function applies(kind, ch, counts){
	const n = (counts && counts[ch]) || 0;
	if(kind === 'gan'){ return n === 3; }
	if(kind === 'zhi'){ return n >= 3; }
	return kind === 'gan4' && n >= 4;
}
