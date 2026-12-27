// 诸方杂术 · 导出文档:玛雅历与十三月亮历、人类图、灵名字母。
import { Solar } from 'lunar-javascript';
import { raw, list, join, num, strong, table, kvs, section, trimTable } from '../cells';
import { nowParts, ymdText } from '../nowInfo';
import { whenCell } from '../castInfo';
import { birthCell, restSections } from './eastKit';
import { mayanDate, gregorianToJdn, dreamspell, HD_CENTER_CN, MAYAN_CORRELATIONS } from '../../../zhufangArts';
import { HD_CHANNEL, HD_GATE } from '../../../../components/zhufang/zhufangText';

const all = (snap, t, re)=>snap.lines(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];
const CENTERS = ['head', 'ajna', 'throat', 'g', 'heart', 'solar', 'sacral', 'spleen', 'root'];
// 「6 Manik' 鹿」→ 数、日名、字面
const dayName = (v)=>{ const m = `${v || ''}`.trim().match(/^(\S+)(?:\s+(.+))?$/); return m ? join([raw(m[1]), m[2] ? `日名·${m[2]}` : ''], ' ') : ''; };
const letterOf = (v)=>{ const m = `${v || ''}`.match(/(\S+) ([A-Z][A-Za-z']+)(?:\((\d+)\))?/); return m ? [raw(`${m[1]} ${m[2]}`), m[3] ? num(m[3]) : ''] : ['', '']; };

// 长历日数 → 儒略日 → 公历日期(1600 年以后)
const LONG = [144000, 7200, 360, 20, 1];
const jdnOf = (long, corr)=>long.split('.').reduce((a, v, i)=>a + Number(v) * LONG[i], Number(corr));
function dayOfJdn(jdn){
	const s = Solar.fromJulianDay(jdn);
	return s.getYear() >= 1600 ? s.toYmd() : '';
}

export function buildZhufangDoc(snap, { now, extra }){
	if(!['玛雅历', '十三月亮历', '人类图', '灵名字母'].some((t)=>snap.lines(t).length)){ return null; }
	const used = [];
	const from = (...t)=>{ t.forEach((x)=>used.push(x)); return t.filter((x)=>snap.has(x)); };

	// ── 玛雅历、十三月亮历:出生日与今天同列
	const M = '玛雅历';
	const long = all(snap, M, /^长历 ([\d.]+)\(关联常数 (\d+)\)/);
	const tz = all(snap, M, /卓尔金 (\d+) (.+?)；/);
	const hb = all(snap, M, /哈布 (\d+) (.+?)；/);
	const lord = all(snap, M, /九夜神 G(\d)/);
	const tre = all(snap, M, /十三日组 (.+?) 第 (\d+) 日/);
	const D = '十三月亮历';
	const kin = all(snap, D, /^Kin (\d+)：(.+?)调性 (\d+) · (.+?)；波符 (.+?)；(.+)$/);
	const p = nowParts(now);
	const jdn = gregorianToJdn(p.y, p.m, p.d);
	const mm = MAYAN_CORRELATIONS.indexOf(Number(long[2])) >= 0 ? mayanDate(jdn, Number(long[2])) : null;
	const dd = kin[1] ? dreamspell(p.y, p.m, p.d) : null;
	const moon = (v)=>{ const m = `${v || ''}`.match(/^(\d+) 年第 (\d+) 月第 (\d+) 日$/); return m ? `月历·${v}` : v; };
	const calendar = section('mayan', 'chart', '玛雅历与十三月亮历', [trimTable(table(['历', '出生日', '今日'], [
		long[1] ? ['长历', raw(long[1]), mm ? raw(mm.longCountText) : ''] : null,
		tz[1] ? ['卓尔金', strong(join([num(tz[1]), dayName(tz[2])], ' ')), mm ? join([num(mm.tzolkin.number), dayName(mm.tzolkin.name)], ' ') : ''] : null,
		hb[1] ? ['哈布', join([num(hb[1]), raw(hb[2])], ' '), mm ? join([num(mm.haab.day), raw(mm.haab.name)], ' ') : ''] : null,
		lord[1] ? ['九夜神', raw(`G${lord[1]}`), mm ? raw(`G${mm.lordOfNight}`) : ''] : null,
		tre[1] ? ['十三日组', join([dayName(tre[1]), `第 ${tre[2]} 日`], ' · '), mm && mm.trecena ? join([dayName(mm.trecena.name), `第 ${mm.trecena.day} 日`], ' · ') : ''] : null,
		kin[1] ? ['Kin', strong(join([num(kin[1]), `Kin·${kin[2]}·${kin[4]}`], ' ')), dd ? join([num(dd.kin), `Kin·${dd.toneName}·${dd.sealName}`], ' ') : ''] : null,
		kin[3] ? ['银河调性', join([num(kin[3]), `调性·${kin[2]}`], ' '), dd ? join([num(dd.tone), `调性·${dd.toneName}`], ' ') : ''] : null,
		kin[5] ? ['波符', kin[5], dd ? dd.wavespell.sealName : ''] : null,
		kin[6] ? ['十三月亮历日期', moon(kin[6]), dd ? (dd.moonDate.special || `月历·${dd.year} 年第 ${dd.moonDate.moon} 月第 ${dd.moonDate.day} 日`) : ''] : null,
	].filter(Boolean))), kvs([{ k: '玛雅关联常数', v: raw(long[2] || '') }])], { from: from(M, D) });
	const nowSec = mm || dd ? section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(p)) }, { k: '卓尔金', v: mm ? join([num(mm.tzolkin.number), dayName(mm.tzolkin.name)], ' ') : '' }, { k: 'Kin', v: dd ? join([num(dd.kin), `Kin·${dd.toneName}·${dd.sealName}`], ' ') : '' },
	], { variant: 'now' }), { from: [M, D].filter((x)=>snap.has(x)) }) : null;

	// ── 人类图
	const H = '人类图';
	const kind = all(snap, H, /^类型 (.+?) · 内在权威 (.+?) · 人生角色 (\d)\/(\d)\((.+?) \/ (.+?)\) · (.+)$/);
	const cross = all(snap, H, /^轮回交叉 (\d+)\/(\d+) \| (\d+)\/(\d+)；交点 (.+)$/);
	const defined = snap.kv(H, '有定义中心').split('、').filter(Boolean);
	const lineOf = (re)=>(all(snap, H, re)[1] || '').split(' · ').map((x)=>x.trim().match(/^(\S+) (\d+)\.(\d)$/)).filter(Boolean).reduce((a, m)=>({ ...a, [m[1]]: [Number(m[2]), m[3]] }), {});
	const birth = lineOf(/^个人\(出生\)：(.+)$/);
	const design = lineOf(/^设计\(.+?\)：(.+)$/);
	const points = Object.keys(birth).length ? Object.keys(birth) : Object.keys(design);
	const gate = (g)=>(g ? join([raw(`${g[0]}.${g[1]}`), HD_GATE[g[0]] ? `门名·${HD_GATE[g[0]][0]}` : ''], ' ') : '');
	const channels = snap.kv(H, '通道').split('、').map((x)=>x.trim().match(/^(\d+)-(\d+)$/)).filter(Boolean).map((m)=>{
		const c = HD_CHANNEL.find((x)=>(x[0] === Number(m[1]) && x[1] === Number(m[2])) || (x[1] === Number(m[1]) && x[0] === Number(m[2])));
		return [raw(m[0]), c ? c[4] : '', c ? list([HD_CENTER_CN[c[2]], HD_CENTER_CN[c[3]]], ' – ') : '', c ? c[5] : ''];
	});
	const shift = all(snap, H, /^设计\((.+?)\)：/)[1] || '';
	const has = (n)=>defined.indexOf(n) >= 0;
	const names = CENTERS.map((k)=>HD_CENTER_CN[k]);
	const hdMain = section('renleitu', 'chart', '人类图', [
		kvs([
			{ k: '类型', v: kind[1] ? strong(kind[1]) : '' }, { k: '内在权威', v: kind[2] ? `权威·${kind[2]}` : '' }, { k: '人生角色', v: kind[3] ? join([raw(`${kind[3]}/${kind[4]}`), list([kind[5], kind[6]], ' / ')], ' ') : '' }, { k: '定义', v: kind[7] },
			{ k: '轮回交叉', v: cross[1] ? raw(`${cross[1]}/${cross[2]} | ${cross[3]}/${cross[4]}`) : '' },
			{ k: '有定义中心', v: list(names.filter(has)) }, { k: '开放中心', v: defined.length ? list(names.filter((n)=>!has(n))) : '' },
			{ k: '人类图交点', v: cross[5] }, { k: '设计时刻', v: /88/.test(shift) ? '太阳前移 88°' : shift },
		]),
		channels.length ? trimTable(table(['通道', '名', '连接', '意思'], channels)) : null,
	], { from: from(H) });
	const activations = points.length ? section('zhamen', 'chart', '人类图：各星闸门', trimTable(table(['星', '个人（出生）', '设计（出生前）'], points.map((n)=>[n, gate(birth[n]), gate(design[n])]))), { from: [H] }) : null;

	// ── 灵名字母
	const S = '灵名字母';
	const five = (snap.kv(S, '五要点') || '').split(/[;；]/).map((x)=>x.trim().match(/^(太阳|月亮|上升|福点|产前朔望之月) (.+)$/)).filter(Boolean);
	const ruler = all(snap, S, /^十一宫度数主星 (\S+?)\((\S+) ([\d.]+)˚\)→ (.+)$/);
	const quad = all(snap, S, /^象限 (\d)：(.+)$/);
	const corners = (quad[2] || '').split(/[;；]/).map((x)=>x.trim().match(/^(\d+) 宫 (\S+?)\((\d+) 分\)→ (.+)$/)).filter(Boolean);
	const spirit = section('lingming', 'chart', '灵名字母', [
		five.length ? table(['五要点', '字母', '序'], five.map((m)=>[m[1], strong(letterOf(m[2])[0]), letterOf(m[2])[1]]), { aligns: ['left', 'left', 'right'] }) : null,
		corners.length ? table(['宫', '宫头主星', '分', '字母'], corners.map((m)=>[{ k: 'house', v: Number(m[1]) }, m[2], num(m[3]), strong(letterOf(m[4])[0])]), { aligns: ['left', 'left', 'right', 'left'] }) : null,
		kvs([{ k: '十一宫度数主星', v: ruler[1] ? join([ruler[1], ruler[2], raw(`${ruler[3]}°`), '→', letterOf(ruler[4])[0]], ' ') : '' }, { k: '灵名四宫取法', v: quad[1] ? `象限 ${quad[1]}` : '' }]),
	], { from: from(S) });

	// 认不出格式的一段(公元前不排、没算出来)照原话放在后面
	const day = long[1] ? jdnOf(long[1], long[2]) : 0;
	const born = day ? birthCell(extra, (t)=>gregorianToJdn(t.y, t.m, t.d) === day) || whenCell(dayOfJdn(day), '') : '';
	const read = { [M]: long[1], [D]: kin[1], [H]: kind[1] || points.length, [S]: five.length || ruler[1] };
	return {
		key: 'zhufang', tech: '诸方杂术', title: '诸方杂术', termNotes: false, head: born ? [{ k: '出生', top: true, v: born }] : [],
		sections: [nowSec, hdMain, activations, calendar, spirit].concat(restSections(snap, used.filter((t)=>read[t]))).filter(Boolean),
	};
}
