// 统摄法的报告,一页看完:左卦论思想、右卦论实践,一爻一行(爻位、纳甲、世应、对两方的五行关系、取舍);四象所观、派生卦、五友与大局在旁。
import { table, kvs, section, list, join, strong, gzEl, yao, trimTable, isBlankCell, quoteText } from '../cells';
import { restSections } from './kit';
import { elementOf } from '../ganzhi';

const [BEN, LIU, CANG, QIN, WEI, GUAN, SHI, WU, YOU, JU] = ['本卦', '六爻', '潜藏', '亲和', '爻位', '三十二观', '世应', '五行关系', '五友', '大局与动变'];
const FRIENDS = [
	['鬼', '压力与拘束', '使人服从、顾忌，难以轻易越界。'],
	['爱', '心之所向', '人希望得到、亲近或成就的方向。'],
	['制', '我所欲控', '被看作可掌控、可支配、可调用的资源。'],
	['同', '竞争关系', '目标相近，可共利同行，也可能同类相争。'],
	['义', '恩人贵人', '助力、保护与恩惠之源，给人力量。'],
];
// 现代说法的短句,不是术语:外文版只写译文,不附原文
const phrase = (v)=>quoteText(v, { ink: true });
const NAME = ['', '初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export function buildTongshefaDoc(snap){
	// 「左卦(风雷益):」下面两行是上下卦
	const pair = (title)=>{
		const t = snap.lines(title).join('\n');
		const one = (s)=>{ const m = t.match(new RegExp(`${s}（(.+?)）：\\n上卦（.+?）：(.+)\\n下卦（.+?）：(.+)`)); return m ? { name: m[1], up: m[2], down: m[3] } : null; };
		return { left: one('左卦'), right: one('右卦') };
	};
	const ben = pair(BEN);
	if(!ben.left || !ben.right){ return null; }
	const main = {};
	const who = { 左: {}, 右: {} };
	const slot = (s, n)=>{ who[s][n] = who[s][n] || {}; return who[s][n]; };
	let host = '';
	let side = '';
	snap.lines(LIU).forEach((l)=>{
		const h = l.match(/^「(左|右)卦（(.)；.+?；(.+?)）为主」$/);
		if(h){ host = h[1]; main[h[1]] = { el: h[2], house: h[3] }; return; }
		const s = l.match(/^(左|右)卦：$/);
		if(s){ side = s[1]; return; }
		const m = l.match(/^([1-6])爻：(阴|阳)·(.)(.?)$/);
		if(m && host && side){ const y = slot(side, m[1]); y.yang = m[2] === '阳'; y.zhi = m[3]; y[host] = m[4]; }
	});
	side = '';
	snap.lines(WEI).forEach((l)=>{
		const s = l.match(/^(左|右)卦（.*?）· .+：$/);
		if(s){ side = s[1]; return; }
		const m = l.match(/^([1-6])爻（(.+?)）为(?:阴|阳)（(认|否)）。我(看重|蔑视)【(.+?)】/);
		if(m && side){ Object.assign(slot(side, m[1]), { role: m[2], take: m[4], target: m[5] }); }
	});
	snap.lines(YOU).join('、').replace(/(左|右)([1-6])（(.+?)·(.)(.)）/g, (a, s, n, role)=>{ const y = slot(s, n); y.role = y.role || role; return a; });
	(snap.table(WU) ? snap.table(WU).rows : []).forEach((r)=>{ const n = (r[0].match(/\d/) || [])[0]; ['左', '右'].forEach((s, i)=>{ const m = `${r[i + 1]}`.match(/（(世|应)）/); if(n && m){ slot(s, n).at = m[1]; } }); });
	const lines = (s)=>table(['爻', '卦画', '爻位', '纳甲', '世应', '对思想', '对实践', '取舍'], [6, 5, 4, 3, 2, 1].map((n)=>{
		const y = who[s][n] || {};
		return [NAME[n], y.zhi ? yao(y.yang) : '', y.role, y.zhi ? gzEl(y.zhi, elementOf(y.zhi)) : '', y.at ? strong(y.at) : '', y['左'], y['右'], y.take ? join([y.take, phrase(y.target)], ' ') : ''];
	}));
	const board = (s, id, title)=>section(id, 'chart', title, trimTable(lines(s)), { from: [BEN, LIU, WEI, WU, SHI] });

	const wx = snap.lines(WU);
	const mr = (wx.find((l)=>/^主关系/.test(l)) || '').match(/^主关系：(.+?)（(.*?)）$/) || [];
	const hexCell = (h, m)=>join([h.name, m && m.house ? house(m.house) : '', m ? m.el : ''], ' · ');
	const head = [
		{ k: '左卦（思想）', v: hexCell(ben.left, main['左']) },
		{ k: '右卦（实践）', v: hexCell(ben.right, main['右']) },
		{ k: '主关系', v: mr[1] ? strong(mr[2] || mr[1]) : '' },
	].filter((it)=>!isBlankCell(it.v));

	// ── 四象所观
	const obs = snap.lines(GUAN).map((l)=>l.match(/^(.+?)·(.+?)·([☰-☷]?)(.+?):(.+?)：(.+)$/)).filter(Boolean);
	const observe = section('siguan', 'pattern', '四象所观', obs.length ? table(['位', '卦', '所问', '所观'], obs.map((m)=>[join([m[1], m[2]], ' · '), strong(m[4]), m[5], m[6]])) : null, { from: [GUAN, BEN] });

	// ── 派生卦
	const cang = pair(CANG);
	const qin = pair(QIN);
	const derived = section('paisheng', 'relation', '派生卦', table(['层次', '左卦（思想）', '右卦（实践）'], [['本卦', ben], ['潜藏', cang], ['亲和', qin]].filter((x)=>x[1].left).map(([k, p])=>[k, p.left.name, p.right.name])), { from: [BEN, CANG, QIN] });

	// ── 五友
	const pos = (h, rel)=>list(['左', '右'].reduce((a, s)=>a.concat([1, 2, 3, 4, 5, 6].filter((n)=>(who[s][n] || {})[h] === rel).map((n)=>(who[s][n].role ? join([`${s}${n}`, who[s][n].role], ' ') : `${s}${n}`))), []));
	const friends = section('wuyou', 'pattern', '五友', table(['关系', '以思想为主', '以实践为主', '意思'], FRIENDS.map(([k, t, d])=>[strong(join([k, t], ' · ')), pos('左', k), pos('右', k), d]).filter((r)=>!isBlankCell(r[1]) || !isBlankCell(r[2]))), { from: [YOU, LIU] });

	// ── 大局、升降、爻变
	const ju = snap.lines(JU);
	const cut = (a, b)=>{ const i = ju.indexOf(a); const j = b ? ju.indexOf(b) : ju.length; return i < 0 ? [] : ju.slice(i + 1, j < 0 ? undefined : j); };
	const big = cut('◆ 大局', '◆ 升降');
	const rise = cut('◆ 升降', '◆ 爻变');
	const change = cut('◆ 爻变').join('；').split('；').map((x)=>x.match(/^(\d)爻有变$/)).filter(Boolean).map((m)=>NAME[Number(m[1])]);
	const bigOf = (s)=>{ const m = (big.find((l)=>l.indexOf(`${s}卦（`) === 0) || '').match(/^.+?：(.+?)；(.+)$/); return m ? { type: m[1], pairs: m[2].split('，').map((x)=>x.replace(/^\d\/\d:/, '')) } : null; };
	const L = bigOf('左');
	const R = bigOf('右');
	const up = (s)=>((rise.find((l)=>l.indexOf(`${s}卦（`) === 0) || '').replace(/^.+?：/, '')).split('；').map((x)=>{ const m = x.match(/^(\d)爻击([\d、]+)爻$/); return m ? { from: Number(m[1]), to: m[2].split('、').map(Number) } : null; }).filter(Boolean);
	const upCell = (s)=>list(up(s).map((x)=>phrase(`${NAME[x.from]}击至${NAME[x.to[x.to.length - 1]]}`)), '；');
	const say = (t)=>({ 六穿: '各层面互相战斗、互不相让、互相否定，要分出一个胜者。穿是锋芒、战斗与一击致命的意象。', 六合: '有混元一切的倾向。对事实、行为、遭遇一口吞下，平等看待，以为万物一体，混同你我。' })[t] || '';
	const whole = section('daju', 'pattern', '大局与动变', [
		table(['看什么', '左卦（思想）', '右卦（实践）'], [
			L && R ? ['大局', L.type === '无' ? '不成局' : strong(L.type), R.type === '无' ? '不成局' : strong(R.type)] : null,
			L && R ? ['对爻', list(L.pairs), list(R.pairs)] : null,
			(L && say(L.type)) || (R && say(R.type)) ? ['大局之意', L ? say(L.type) : '', R ? say(R.type) : ''] : null,
			['升降', upCell('左'), upCell('右')],
		].filter((r)=>r && !(isBlankCell(r[1]) && isBlankCell(r[2])))),
		ju.length ? kvs([{ k: '左右不同之爻', v: change.length === 6 ? '六爻全异' : (change.length ? list(change) : '六爻全同') }]) : null,
	], { from: [JU] });

	const used = [BEN, LIU, CANG, QIN, WEI, GUAN, SHI, WU, YOU, JU];
	return {
		key: 'tongshefa', tech: '统摄法', title: '统摄法', termNotes: true, head,
		sections: [board('左', 'zuo', '左卦 · 思想'), board('右', 'you', '右卦 · 实践'), observe, derived, friends, whole, ...restSections(snap, used),
			section('ciyi', 'glossary', '词义', kvs([
				{ k: '世应', v: '世是着眼点，应是吸引点。' },
				{ k: '取舍', v: '阴爻为认，看重其事；阳爻为否，蔑视其事。' },
				{ k: '对思想、对实践', v: '以左卦或右卦的五行为主，看这一爻是鬼、爱、制、同、义哪一种。' },
				{ k: '升降', v: '阳爻向上击阴爻，到下一个阳爻之前为止。' },
				{ k: '派生卦', v: '潜藏是互卦，亲和是错卦。' },
			]), { from: [SHI, WU, WEI] })].filter(Boolean),
	};
}
const house = (v)=>{ const m = `${v}`.match(/^([乾兑离震巽坎艮坤])(.)$/); return m ? `${m[1]}宫${{ 本: '本卦', 六: '游魂', 七: '归魂' }[m[2]] || `${m[2]}世`}` : v; };
