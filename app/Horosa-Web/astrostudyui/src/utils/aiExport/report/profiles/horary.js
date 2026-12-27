// 卜卦盘 · 导出文档。第一页:裁决与六问、征象星、完成分析、利弊证词并列、月亮行程、命中的判前考量;
// 其后七星尊贵与映点、接纳、恒星、同题断法,全部考量与口径放最后。
import { raw, num, list, join, strong, table, kvs, bullets, para, section, trimTable, isBlankCell } from '../cells';
import { fullName } from '../natalFacts';
import { restSections } from './kit';
import { asWritten, castHead, cut, itemsOf, signCell, prosCons, signed, scoreList, splitTop } from './judgeKit';

const P7 = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星'];
const ASPECT = { 合相: '合相', 六合: '六合', '四分(刑)': '刑', 三合: '拱', '对分(冲)': '冲' };
const aspectOf = (v)=>ASPECT[`${v || ''}`.trim()] || `${v || ''}`.trim();
const items = itemsOf;
// 「约 10.1 月」是月数,不是月份
const span = (v)=>`${v || ''}`.replace(/^约 ([\d.]+) 月/, '约 $1 个月').replace(/^约 ([\d.]+) (年|周|天|小时)/, '约 $1 $2');

// ◆ 金星（问卜者）：力量 +1 / 落 天蝎座 · 第1宫 · 角宫·有力 · 尊贵平平 / - 证词
function readForces(snap){
	const out = [];
	snap.lines('征象力量').forEach((l)=>{
		const h = l.match(/^◆ (\S+?)(?:（(.+)）)?：力量 ([+-]?\d+)$/);
		if(h){ out.push({ star: h[1], roles: (h[2] || '').split(' / ').filter(Boolean), score: h[3], notes: [] }); return; }
		const cur = out[out.length - 1];
		if(!cur){ return; }
		const at = l.match(/^落 (\S+?)座 · 第(\d+|\?)宫 · (.+)$/);
		if(at){
			const p = at[3].split(' · ');
			cur.house = at[2] === '?' ? '' : Number(at[2]);
			cur.angle = `${p[0] || ''}`.split('·')[0];
			cur.state = p[1] || '';
			cur.flags = `${p[2] || ''}`.split('/').filter(Boolean);
		}else if(/^- /.test(l)){ cur.notes.push(l.slice(2).replace(new RegExp(`^${cur.star} `), '')); }
	});
	return out;
}

// 专题段:「角色＝几宫主 某星（状态）」拆成表,危象日程拆成表,其余一句一条
function readTopic(lines){
	const out = { rows: [], who: '', days: [], rest: [] };
	const state = (v)=>(v ? list(v.split('·'), ' · ') : '');
	const lordCell = (n)=>num(Number(n));
	const pair = /^(.+?)（(\d+)宫）（(\S+?)·(.+?)） 对 (.+?)（(\d+)宫）（(\S+?)·(.+?)） → (.+)$/;
	const one = /^(.+?)(?:＝| = )(?:7之2＝本盘)?(\d+)宫主 ([^\s（＋→]+)(?:（(.+?)）)?(?:\s*(?:→|＋)\s*(.+))?$/;
	lines.map(cut).forEach((l)=>{
		const m = l.match(pair);
		if(m){
			out.rows.push([m[1], lordCell(m[2]), m[3], state(m[4]), ''], [m[5], lordCell(m[6]), m[7], state(m[8]), '']);
			out.who = m[9].replace(/（\d+宫）/, '');
			return;
		}
		const crisis = l.match(/^危象日程（(.+?)）：(.+?)。(.+)$/);
		if(crisis){
			splitTop(crisis[2]).forEach((x)=>{ const d = x.match(/^(\d+)°≈第([\d.]+)天\((.+)\)$/); if(d){ out.days.push([raw(`${d[1]}°`), raw(d[2]), d[3]]); } });
			out.rest.push(crisis[1], crisis[3]);
			return;
		}
		const debt = l.match(/^讨债\/借贷：债务人＝7宫主 (\S+?)，其钱＝7之2＝本盘8宫主 (\S+?)（转宫口径）$/);
		if(debt){ out.rows.push(['债务人', lordCell(7), debt[1], '', '讨债或借贷'], ['债务人的钱', lordCell(8), debt[2], '', '7 宫起第 2 宫']); return; }
		splitTop(l).forEach((x)=>{
			const r = x.match(one);
			if(r){ out.rows.push([r[1], lordCell(r[2]), r[3], state(r[4]), r[5] || '']); }
			else{ out.rest.push(x); }
		});
	});
	return out;
}

export function buildHoraryDoc(snap0, { level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	if(!snap0.has('征象星指派') || !snap0.has('裁决')){ return null; }
	const snap = asWritten(snap0);
	const kv = (t, k)=>snap.kv(t, k);
	const line = (t, re)=>snap.lines(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];

	// ── 起盘
	const school = line('起卦信息', /^判读流派：(.+?)（(.+)）$/);
	const question = line('定盘考量', /^所问之事：[“"](.+)[”"]$/)[1];
	const camp = kv('定盘考量', '起盘阵营');
	const hourRuler = kv('起卦信息', '时主星（活跃征象）');
	const head = [
		...castHead(extra, snap, '起卦信息'),
		{ k: '所问之事', v: question ? raw(question) : '' },
		{ k: '问题类别', v: kv('起卦信息', '问题类别') === '事项' ? '综合占' : kv('起卦信息', '问题类别') },
		{ k: '流派', v: school[1] || kv('起卦信息', '判读流派') },
		{ k: '起盘阵营', v: camp },
		{ k: '时主星', v: hourRuler },
	];

	// ── 征象星:职名、所在、强弱合一表
	const assign = snap.lines('征象星指派');
	const roleOf = {};
	const put = (star, word)=>{ if(P7.includes(star)){ roleOf[star] = (roleOf[star] || []).concat(word); } };
	const q = assign.map((l)=>l.match(/^问卜者 = (.+)$/)).filter(Boolean)[0];
	const qText = q ? q[1] : '';
	const lord = qText.match(/^1宫主 (\S+?)(?:（兼共同征象）)?(?: ＋ 月亮)?$/);
	const viaMoon = qText.match(/^月亮（同主一星法 D：1宫主 (\S+?) 让给所问之事）$/);
	const about = assign.map((l)=>l.match(/^([^=：]{1,12}) = (?:(\d+)宫主 |(\d+)?宫头总管 )?(\S+?)(?:（自然征象星 (.+?)）)?$/)).filter((m)=>m && m[1] !== '问卜者')[0] || [];
	if(lord){ put(lord[1], '1 宫主'); }
	if(about[4]){ put(about[4], about[2] ? `${about[2]} 宫主` : (about[3] ? `${about[3]} 宫头胜主` : '')); }
	const forces = readForces(snap);
	const dig = {};
	items(snap, '尊贵明细').forEach((l)=>{ const m = l.match(/^(\S+?)：(\S+?°)，(.+?)，计分 ([+-]?\d+)$/); if(m){ dig[m[1]] = { pos: signCell(m[2]), why: m[3].split('+'), score: m[4] }; } });
	const acc = {};
	items(snap, '偶然尊贵满分表').forEach((l)=>{ const m = l.match(/^(\S+?) 合计 ([+-]?\d+)：(.+)$/); if(m){ acc[m[1]] = { total: m[2], items: splitTop(m[3]) }; } });
	const mark = (f)=>f.roles.map((r)=>(/^共同征象/.test(r) ? '共同征象' : r));
	const sigRows = forces.map((f)=>{
		const d = dig[f.star] || {};
		// 尊贵、燃烧、逆行在前面几列已有,证词只留别处没有的
		const more = f.notes.filter((x)=>!/^(必备尊贵有力|落陷\/失势|落角宫|落果宫|落续宫|偶然尊贵满分表合计|游走（)/.test(x));
		return [strong(f.star), list(mark(f).concat((roleOf[f.star] || []).filter(Boolean)), ' · '), d.pos || '', f.house ? num(f.house) : '', f.angle, d.why ? list(d.why) : f.state, signed(d.score), acc[f.star] ? signed(acc[f.star].total) : '', list(f.flags || []), list(more), signed(f.score)];
	});
	const natural = `${about[5] || ''}`;
	const turned = line('征象星指派', /^转宫：第 (\d+) 宫人的第 (\d+) 宫事 → 本盘第 (\d+) 宫/);
	const promote = line('征象星指派', /^自然征象星升 co-quesited：(.*)$/)[1];
	const inside = line('征象星指派', /^用事宫内驻星（.+?）：(.+)$/)[1];
	const significators = section('zhengxiang', 'chart', '征象星', [
		trimTable(table(['星', '职', '位置', '宫', '角续果', '本质尊贵', '得分', '偶然尊贵', '状态', '另见', '力量'], sigRows, { aligns: ['left', 'left', 'left', 'right', 'left', 'left', 'right', 'right', 'left', 'left', 'right'] })),
		kvs([
			{ k: '问卜者', v: viaMoon ? join(['月亮', `${viaMoon[1]}让给所问之事（同主一星）`], ' · ') : '' },
			{ k: about[1] && !about[4] ? about[1] : '', v: '' },
			{ k: '自然征象星', v: natural },
			{ k: '用事宫内的星', v: inside ? list(inside.split('、')) : '' },
			{ k: '转宫', v: turned[1] ? `第 ${turned[1]} 宫人的第 ${turned[2]} 宫事，本盘第 ${turned[3]} 宫` : '' },
			{ k: '自然征象星升格', v: promote ? promote.replace(/\b(sun|moon|mercury|venus|mars|jupiter|saturn)\b/g, (w)=>fullName(w)).replace(/ → 自然征象星升 co-quesited$/, '') : '' },
		]),
	], { from: ['征象星指派', '征象力量', '尊贵明细', '偶然尊贵满分表'], lead: true });

	// ── 裁决与六问
	const V = snap.lines('裁决');
	const lean = cut((line('裁决', /^(?:倾向|裁决（全证词池）)：(.+)$/)[1] || '').replace(/^倾向：/, '').replace(/（(?:仍请结合实际|建议另择时再问).*?）$/, '').replace(/——(?:仍请结合实际|建议另择时再问).*$/, '').replace(/ → 建议.*$/, ''));
	const again = /建议(补充信息或)?另择时/.test(V.join('')) ? '宜另择时再问' : '';
	const why = V.map((l)=>l.match(/^条件式结论：(.+)$/)).filter(Boolean)[0];
	const guard = V.some((l)=>/^结构护栏：/.test(l));
	const ask = {};
	snap.lines('六类问法').forEach((l)=>{ const m = l.match(/^[①-⑥] (.+?)：(.*)$/); if(m){ ask[m[1]] = cut(m[2]); } });
	const Q3 = V.map((l)=>l.match(/^Query：①能否成事=(.*?) ②好坏=(.*?) ③真假=(.*)$/)).filter(Boolean)[0] || [];
	const answer = (k, i)=>cut(ask[k] || Q3[i] || '');
	const timing = snap.lines('应期方位')[0] || '';
	const cutAt = timing.lastIndexOf('；方位：');
	const whenText = cut(cutAt >= 0 ? timing.slice(0, cutAt) : timing);
	const whereText = cutAt >= 0 ? timing.slice(cutAt + 4) : '';
	const wh = whenText.match(/^(约 [\d.]+ \S+?)（(.+?)）(?:（(.+?)）)?$/);
	const place = whereText.match(/^(.+?)（(.+?)），(.+)$/);
	const verdictWord = line('定盘考量', /^总判（考量硬度：(.+?)）：(.+?) —— (.+)$/);
	const rootOk = snap.lines('根本性')[0] || '';
	const warns = /^有警告/.test(rootOk) ? rootOk.replace(/^有警告（不阻断）：/, '').split(/。；|。$/).map(cut).filter(Boolean) : [];
	const verdict = section('caijue', 'now', '裁决', kvs([
		{ k: '倾向', v: strong(lean || '—'), hint: again },
		{ k: '条件', v: why ? join(splitTop(why[1]), '；') : '' },
		{ k: '能否成事', v: answer('能否成事', 1) },
		{ k: '事情好坏', v: answer('事情好坏', 2) },
		{ k: '消息真假', v: answer('消息真假', 3) },
		{ k: '应期', v: wh ? span(wh[1]) : whenText, hint: wh && wh[3] ? wh[3] : '' },
		{ k: '方位', v: place ? join([place[1], place[3]], ' · ') : cut(whereText), hint: place ? place[2] : '' },
		{ k: '结局', v: answer('结局如何', 9) },
		{ k: '可判性', v: verdictWord[2] || (warns.length ? '' : cut(rootOk)), hint: verdictWord[3] || '' },
	], { variant: 'now' }), { from: ['裁决', '六类问法', '应期方位', '根本性', '定盘考量'], lead: true });

	// ── 利弊证词
	const testi = (re)=>{ const m = V.map((l)=>l.match(re)).filter(Boolean)[0]; return m ? splitTop(m[1].replace(/月亮·月亮/g, '月亮')) : []; };
	const good = testi(/^有利证词：(.+)$/);
	const bad = testi(/^不利证词：(.+)$/);
	const testimony = section('zhengci', 'now', '利弊证词', good.length || bad.length ? prosCons(good, bad, ['有利', '不利']) : null, { from: ['裁决'], lead: true });

	// ── 完成
	const DONE = snap.lines('完成分析');
	const safe = line('完成分析', /^完成度三分：安全征象 (\d+)\/(\d+) → (\S+?)(?:（(.+)）)?$/);
	const chain = items(snap, '应期修正链');
	const fixed = line('应期修正链', /^修正后数目：(.+)$/)[1];
	const shift = chain.map((l)=>l.match(/^副应期（换座）：入相星距出本座 ([\d.]+)°，按当前速度约 ([\d.]+) 天后换座/)).filter(Boolean)[0];
	const perfection = section('wancheng', 'relation', '完成分析', [
		bullets(DONE.filter((l)=>/^- /.test(l)).map((l)=>cut(l.slice(2)))),
		kvs([
			{ k: '完成度', v: safe[1] ? join([raw(`${safe[1]}/${safe[2]}`), '征象星安全'], ' ') : '', hint: safe[4] || '' },
			{ k: '应期折算', v: wh ? join(wh[2].split('；'), '；') : '' },
			{ k: '修正后应期', v: fixed ? span(fixed) : '' },
			{ k: '换座', v: shift ? `距出本座 ${shift[1]}°，约 ${shift[2]} 天后换座` : '', hint: shift ? '事态换阶段' : '' },
			{ k: '应期修正', v: join(chain.filter((l)=>!/^副应期/.test(l)).map(cut), '；') },
		]),
	], { from: ['完成分析', '应期修正链', '应期方位'], lead: true });

	// ── 月亮
	const moonRows = [];
	const seen = new Set();
	const moonNote = [];
	items(snap, '月亮的故事').forEach((l)=>{
		const m = l.match(/^月(刚离开|接下来会) (\S+?)（(.+?)，(?:已过|还差) ([\d.]+)°(，月亮换座后才成)?）/);
		if(m){ moonRows.push([m[1] === '刚离开' ? '离相' : '入相', m[2], aspectOf(m[3]), raw(`${m[4]}°`), m[5] ? '月亮换座后才成' : '']); seen.add(`${m[2]}|${aspectOf(m[3])}|${m[4]}`); return; }
		if(!/^月亮那一栏相位表/.test(l)){ moonNote.push(l); }
	});
	const noNext = items(snap, '月亮的故事').some((l)=>/^月亮那一栏相位表/.test(l));
	(line('月亮实测相位', /^(?:后端|星历)实测紧密相位（.+?）：(.+)$/)[1] || '').split('；').forEach((x)=>{ const m = x.match(/^(\S+) (\S+) 差([\d.]+)°$/); if(m && !seen.has(`${m[1]}|${aspectOf(m[2])}|${m[3]}`)){ moonRows.push(['实测', m[1], aspectOf(m[2]), raw(`${m[3]}°`), '']); } });
	const voc = moonNote.map((l)=>l.match(/^空亡判定（按「(.+)」口径）：月亮(不?空亡)。?$/)).filter(Boolean)[0];
	const last = line('月亮实测相位', /^月亮本座终局相位：与 (\S+) 成(.+?)（约 ([\d.]+) 天后精确）→ 事之收尾(偏[吉凶])。?$/);
	const moon = section('yueliang', 'relation', '月亮行程', [
		trimTable(table(['入离', '星', '相位', '相距', '何时成'], moonRows, { aligns: ['left', 'left', 'left', 'right'] })),
		kvs([
			{ k: '入相', v: noNext ? '容许度内没有入相的主相位' : '' },
			{ k: '空亡', v: voc ? (voc[2] === '空亡' ? '已空亡' : '不空亡') : '', hint: voc ? voc[1] : '' },
			{ k: '本座最后一相', v: last[1] ? join([last[1], aspectOf(last[2]), `约 ${last[3]} 天后`], ' · ') : '', hint: last[4] ? `收尾${last[4]}` : '' },
		]),
	], { from: ['月亮的故事', '月亮实测相位'] });

	// ── 判前考量:精选只列命中的;全部 19 条进完整档
	const ALL = items(snap, '定盘考量').map((l)=>l.match(/^(\d+)\. (.+)：(未命中|命中(?:·已救济)?|不可用)(（本档不计）)?(?:（可救济：(.+)）)?$/)).filter(Boolean);
	const consider = (l)=>trimTable(table(['条', '考量', '结果', '可救济'], l.map((m)=>{
		const hit = /^命中/.test(m[3]) && !m[4];
		const row = [num(Number(m[1])), m[2], join([m[3], m[4] ? '本档不计' : ''], ' · '), m[5] || ''];
		return hit ? row.map((c)=>(isBlankCell(c) ? '' : strong(c))) : row;
	}), { aligns: ['right'], widths: undefined }));
	const agree = line('定盘考量', /^时主与命主一致（正面根基确认）：(.+)$/)[1];
	const disagree = snap.lines('定盘考量').some((l)=>/^时主与命主不合/.test(l));
	const grounds = kvs([
		{ k: '时主与命主', v: agree ? '一致' : (disagree ? '不合' : ''), hint: agree ? join(splitTop(agree), '；') : '' },
		{ k: '考量硬度', v: verdictWord[1] || '' },
		{ k: '警示', v: join(warns, '；') },
	]);
	const hits = ALL.filter((m)=>/^命中/.test(m[3]));
	const considerations = section('kaoliang', 'pattern', '判前考量', [grounds, fullDoc ? consider(ALL) : consider(hits)], { from: ['定盘考量', '根本性'] });

	// ── 相位
	const aspects = section('xiangwei', 'relation', '全盘相位', table(['星', '相位', '星', '入离', '误差'], (snap.table('相位全览') || { rows: [] }).rows.map((r)=>[r[0], aspectOf(r[1]), r[2], /^入相/.test(r[3]) ? '入相' : '离相', raw(`${r[4] || ''}`.replace(/^差 /, '').replace('·正相位', '')), /正相位/.test(r[4] || '') ? '正合' : '']).map((r)=>(r[5] ? r.slice(0, 3).concat(['正合', r[4]]) : r.slice(0, 5))), { aligns: ['left', 'left', 'left', 'left', 'right'] }), { from: ['相位全览'] });

	// ── 七星:尊贵与映点合一表
	const anti = {};
	items(snap, '映点对映点').forEach((l)=>{ const m = l.match(/^(\S+?)：映点 (\S+?)(?:（命中 (.+?)≈合）)?；对映点 (\S+?)(?:（命中 (.+?)≈冲）)?$/); if(m){ anti[m[1]] = { a: signCell(m[2]), ah: m[3], c: signCell(m[4]), ch: m[5] }; } });
	const hitWord = (v)=>(v ? list(v.split('、').map((x)=>{ const h = x.match(/^(\d+)宫头$/); return h ? { k: 'cusp', v: Number(h[1]) } : x; })) : '');
	const seven = section('qizheng', 'chart', '行星尊贵与映点', trimTable(table(['星', '位置', '本质尊贵', '得分', '映点', '映点合', '反映点', '映点冲'], P7.filter((n)=>dig[n] || anti[n]).map((n)=>{ const d = dig[n] || {}; const a = anti[n] || {}; return [n, d.pos || '', d.why ? list(d.why) : '', signed(d.score), a.a || '', hitWord(a.ah), a.c || '', hitWord(a.ch)]; }), { aligns: ['left', 'left', 'left', 'right'] })), { from: ['尊贵明细', '映点对映点'] });

	// ── 接纳、互容、围攻
	const rec = [];
	items(snap, '古典接纳').forEach((l)=>{
		const m = l.match(/^(正接纳|邪接纳)(?:（.+?）)?：(\S+) 被 (\S+) 接纳（(.+?)）( · 拒绝)?$/);
		if(m){ rec.push([m[5] ? '接纳（拒绝）' : m[1], `${m[3]} 纳 ${m[2]}`, list(m[4].split('+'))]); return; }
		const x = l.match(/^(正互容|邪互容)：(\S+?)（(.+?)） 与 (\S+?)（(.+?)） 互容$/);
		if(x){ rec.push([x[1], `${x[2]} 与 ${x[4]}`, join([list(x[3].split('+')), list(x[5].split('+'))], ' / ')]); }
	});
	const reception = section('jiena', 'relation', '接纳与互容', table(['关系', '两方', '凭据'], rec.sort((a, b)=>Number(/互容/.test(b[0])) - Number(/互容/.test(a[0])))), { from: ['古典接纳'] });
	const pairOf = (x)=>{ const m = x.match(/^(\S+?)（(.+?) 差([\d.]+|—)°(·逆)?）$/); return m ? join([m[1], aspectOf(m[2]), raw(`${m[3]}°`), m[4] ? '逆行' : ''], ' ') : x; };
	const siege = section('weigong', 'relation', '围攻', trimTable(table(['居中', '形式', '性质', '两侧', '协防'], items(snap, '围攻详断').map((l)=>l.match(/^(\S+) (围攻|围荣|围耀)（(.+?)）：(.+?)(?:；协防：(.+))?$/)).filter(Boolean).map((m)=>[m[1], m[2], list(m[3].split('·').map((x)=>({ 被围者逆行: '被围者逆行' }[x] || x)), ' · '), list(m[4].split('＋').map(pairOf), ' – '), m[5] ? list(splitTop(m[5], '、').map((x)=>{ const y = x.match(/^(\S+?)（(.+?)解(\S+?)侧(·有力)?）$/); return y ? join([y[1], aspectOf(y[2]), `护${y[3]}一侧`, y[4] ? '有力' : ''], ' ') : x; })) : '']))), { from: ['围攻详断'] });

	// ── 恒星
	const pointOf = (v)=>{ const p = v.split('·').filter((x, i, arr)=>arr.indexOf(x) === i); return p.length > 1 ? join(p, ' · ') : p[0]; };
	const starRows = items(snap, '恒星会合').map((l)=>l.match(/^(.+?) 会合 (.+?)（(.+)）(·王者)?·(凶性|增益)$/)).filter(Boolean).map((m)=>[pointOf(m[1]), m[2], '', m[3], list([m[4] ? '王者恒星' : '', m[5]], ' · ')]);
	(line('恒星会合', /^(?:后端|星历)实测（.+?）：(.+)$/)[1] || '').split('；').forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); (m ? m[2].split('、') : []).forEach((y)=>{ const z = y.match(/^(.+?)（差([\d.]+)°\)$/); if(z){ starRows.push([pointOf(m[1]), z[1], raw(`${z[2]}°`), '', '']); } }); });
	const stars = section('hengxing', 'relation', '恒星会合', trimTable(table(['点', '恒星', '相距', '含义', '性质'], starRows, { aligns: ['left', 'left', 'right'] })), { from: ['恒星会合'] });

	// ── 所问之事的形貌、专题、盗窃、同主一星
	const desc = items(snap, '描述').map((l)=>{ const m = l.match(/^(.+?)：(\S+?)（(.+?)）(?:（(.+?)）)? (.+)$/); return m ? [m[1], P7.includes(m[2]) ? m[2] : m[3], m[4] || '', cut(m[5])] : null; }).filter(Boolean);
	const looks = section('miaoshu', 'pattern', '形貌与性情', trimTable(table(['指谁', '星', '气质', '形貌与性情'], desc)), { from: ['描述'] });
	const topicTitle = snap.titles.find((t)=>/^专题深化·/.test(t));
	const T = topicTitle ? readTopic(items(snap, topicTitle)) : null;
	const topic = T ? section('zhuanti', 'pattern', topicTitle.replace(/^专题深化·/, '').replace(/·B\d+(?=）)/, '').replace(/（.*）$/, ''), [
		trimTable(table(['角色', '宫主', '星', '状态', '另见'], T.rows, { aligns: ['left', 'right'] })),
		kvs([{ k: '强弱对照', v: T.who }]),
		table(['月行', '第几天', '性质'], T.days, { aligns: ['right', 'right'] }),
		bullets(T.rest),
	], { from: [topicTitle] }) : null;
	const THEFT = snap.lines('盗窃研判');
	const theft = THEFT.length ? section('daoqie', 'pattern', '盗窃研判', kvs((`${THEFT[0]}`.match(/^失主＝(.+?)；盗贼＝(.+?)；赃物＝(.+?)；藏匿地＝(.+?)。?$/) || []).slice(1).map((v, i)=>({ k: ['失主', '盗贼', '赃物', '藏匿地'][i], v: cut(v) })).concat(items(snap, '盗窃研判').map((l)=>l.match(/^[①-⑪] (.+?)：(.+)$/)).filter((m)=>m && !/^见(?:右栏)?「/.test(m[2])).map((m)=>({ k: m[1], v: cut(m[2]) })))), { from: ['盗窃研判'] }) : null;
	const SAME = snap.lines('同主一星');
	const shared = SAME.length ? section('tongzhu', 'pattern', '同主一星', [kvs([{ k: '共用星', v: (SAME[0].match(/^共用星＝(\S+?)（/) || [])[1] || '' }, { k: '裁决法', v: (SAME[0].match(/（(?:法)?(.+?)）$/) || [])[1] || '' }]), ...SAME.slice(1).map((l)=>para(cut(l)))], { from: ['同主一星'] }) : null;
	const N1 = line('自然象征', /^(\S+?) \S+：人物＝(.+)$/);
	const N2 = line('自然象征', /^事物＝(.+)$/)[1];
	const nature = N1[1] ? section('ziran', 'pattern', '自然征象', kvs([{ k: '星', v: N1[1] }, { k: '人物', v: list(N1[2].split('、')) }, { k: '事物', v: N2 ? list(splitTop(N2)[0].split('、')) : '' }, { k: '另有', v: N2 && splitTop(N2)[1] ? cut(splitTop(N2)[1]) : '' }]), { from: ['自然象征'] }) : null;

	// ── 点、胜主、行星时
	const lotRows = [];
	const lotKind = line('应期方位', /^阿拉伯点（(.+?)）：福点/)[1] || '';
	const two = line('应期方位', /^阿拉伯点（.+?）+：福点 (\S+座) ([\d.]+)°(?:·定位星(\S+?))?；精神点 (\S+座) ([\d.]+)°/);
	items(snap, '阿拉伯点全集').forEach((l)=>{ const m = l.match(/^(.+?)：(\S+座) ([\d.]+)°(?:·定位星(\S+?))?（(.+)）$/); if(m){ lotRows.push([m[1], signCell(`${m[2]} ${m[3]}°`), m[4] || '', list(m[5].split('·'))]); } });
	if(!lotRows.length && two[1]){ lotRows.push(['福点', signCell(`${two[1]} ${two[2]}°`), two[3] || '', ''], ['精神点', signCell(`${two[4]} ${two[5]}°`), '', '']); }
	const lots = section('dianwei', 'chart', '阿拉伯点', trimTable(table(['点', '位置', '定位星', '主题'], lotRows)), { from: ['应期方位', '阿拉伯点全集'] });
	const alm = (re)=>{ const m = line('Almuten', re); return m[1] ? join([list(m[1].split('/')), scoreList(m[2])], ' · ') : ''; };
	const almuten = section('shengzhu', 'chart', '胜主', kvs([
		{ k: '上升度', v: alm(/^命度 almuten＝(.+?)（(.+)）$/) }, { k: '事项宫头', v: alm(/^事项宫头 almuten＝(.+?)（(.+)）$/) },
		{ k: '月亮升为主征象', v: list(cut(line('Almuten', /^月亮升格条件命中：(.+)$/)[1]).split('、').filter(Boolean)) },
	]), { from: ['Almuten'] });
	const HM = snap.lines('行星时').join('\n');
	const order = (re)=>{ const m = HM.match(re); return m ? list(m[1].split(' ').map(fullName), ' → ') : ''; };
	const theme = (HM.match(/本时象征：(.+)/) || [])[1];
	const hours = section('xingxingshi', 'chart', '行星时', [
		kvs([{ k: '日主星', v: (HM.match(/日主星＝(\S+?)[；\n]/) || [])[1] || '' }, { k: '时主星', v: (HM.match(/当前时主星＝(\S+?)(?:；|\n|$)/) || [])[1] || hourRuler }, { k: '本时主题', v: theme ? list(theme.split(/ \/ |\//).map((x)=>x.trim())) : '' }]),
		fullDoc ? kvs([{ k: '昼时', v: order(/昼时序（日出起）：(.+)/) }, { k: '夜时', v: order(/夜时序（日落起）：(.+)/) }]) : null,
	], { from: ['行星时', '起卦信息'] });

	// ── 断法、口径
	const guideTitle = snap.kvs('断法要点');
	const guide = section('duanfa', 'glossary', '断法要点', kvs(guideTitle.slice(0, 1).map((it)=>({ k: it.k, v: cut(it.v) })).concat([
		{ k: '吉征', v: cut(line('断法要点', /^吉征：(.+?)；凶征：/)[1]) }, { k: '凶征', v: cut(line('断法要点', /；凶征：(.+)$/)[1]) },
	])), { level: 'full', from: ['断法要点'] });
	const accSec = section('ouran', 'detail', '偶然尊贵', table(['星', '合计', '构成'], Object.keys(acc).map((n)=>[n, signed(acc[n].total), join(acc[n].items, '；')]), { aligns: ['left', 'right'] }), { level: 'full', from: ['偶然尊贵满分表'] });
	const orb = (line('映点对映点', /命中≤([\d.]+)°/) || [])[1];
	const caliber = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '流派', v: school[2] ? cut(school[2]) : '' },
		{ k: '点的昼夜', v: lotKind },
		{ k: '三分制', v: kv('古典接纳', '三分制口径') },
		{ k: '判据', v: guard ? '完成与破坏为结构性证词，分数不越过它' : '' },
	].concat(fullDoc ? [
		{ k: '映点', v: anti['太阳'] ? '以二至点为轴的镜像，作用近于合相；反映点是映点的对冲' : '', hint: orb ? raw(`≤ ${orb}°`) : '' },
		{ k: '接纳', v: rec.length ? '正接纳：受方自身不在陷、弱，可化解凶相；邪接纳：受方自身落陷或入弱；受方所在的座正是供方的陷、弱，记「拒绝」；互容尤吉' : '' },
		{ k: '力量', v: forces.length ? '入庙旺有力；落陷、游走、燃烧、逆行无力或受损；角宫快而有力，果宫弱而拖延' : '' },
	] : [])), { from: ['起卦信息', '古典接纳', '映点对映点', '征象力量'] });

	const USED = ['起卦信息', '根本性', '征象星指派', '完成分析', '月亮的故事', '相位全览', '裁决', '应期方位', '描述', '古典接纳', '征象力量', '定盘考量', 'Almuten', '映点对映点', '行星时', '尊贵明细', '偶然尊贵满分表', '阿拉伯点全集', '围攻详断', '月亮实测相位', '断法要点', '六类问法', '恒星会合', '同主一星', '自然象征', '盗窃研判', '应期修正链'].concat(topicTitle || []);
	return {
		key: 'horary', tech: '卜卦盘', title: '卜卦盘',
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [verdict, significators, testimony, perfection, moon, topic, theft, shared, considerations, aspects, looks, seven, reception, siege, stars, nature, lots, almuten, hours, accSec, ...restSections(snap, USED), guide, caliber].filter(Boolean),
	};
}
