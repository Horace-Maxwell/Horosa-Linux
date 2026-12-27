// 数字相位推运 · 导出文档。此刻激活哪些星 → 各星挂钩的数与接下来的激活岁 → 近年 → 一百二十岁全表 → 规则。
import { raw, num, join, list, section, table, note, onPaper, inText } from '../cells';
import { fullName } from '../natalFacts';
import { addCivilYears } from '../../../dateStrSafe';
import { birthOf, periodTable, nowSection, span, methodItems, ruleSection } from './timelordKit';

const BASE = ['起盘信息'];
const SEG = '数字相位推运';
const stars = (v)=>`${v || ''}`.split('·').map((x)=>x.trim()).filter((x)=>x && x !== '-').map(fullName);

export function buildKeypointsDoc(snap, { now, level = 'curated', extra = {} }){
	const t = snap.table(SEG);
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const rows = t.rows.map((r)=>({ age: Number(r[0]), factor: r[1], place: stars(r[2]), minor: stars(r[3]) })).filter((r)=>r.age > 0);
	const last = rows.length ? rows[rows.length - 1].age : 0;
	const line = snap.lines(SEG).find((l)=>/^星位挂钩：/.test(l)) || '';
	const hooks = line.replace(/^星位挂钩：/, '').split('，').map((x)=>x.match(/^(\S+?)=第(\d+)座\(小年(\d+)\)$/)).filter(Boolean).map((m)=>({ name: fullName(m[1]), k: Number(m[2]), minor: Number(m[3]) }));
	const age = birth.full;
	const FROM = [SEG, '当前时点'];
	const at = (n)=>rows.find((r)=>r.age === n);
	const from = (n)=>(birth.ymd ? addCivilYears(birth.ymd, n) : '');
	const count = (r)=>new Set(r.place.concat(r.minor)).size;
	const R = age ? at(age) : null;
	// 接下来几个激活岁
	const next = (n)=>{ const out = []; for(let a = Math.floor((age || 0) / n) * n + n; out.length < 5 && a <= last; a += n){ out.push(num(a)); } return list(out, ', '); };
	const both = R ? hooks.map((h)=>h.name).filter((x)=>R.place.includes(x) && R.minor.includes(x)) : [];
	// 往后十二年里激活星最多的一年
	const ahead = age === null ? [] : rows.filter((r)=>r.age > age && r.age <= age + 12);
	const most = ahead.slice().sort((a, b)=>count(b) - count(a) || a.age - b.age)[0];

	const nowSec = R ? nowSection([
		{ k: '周岁', v: num(R.age) }, { k: '起止', v: span(from(R.age), from(R.age + 1)) },
		{ k: '位置激活', v: R.place.length ? list(R.place) : '本年没有' }, { k: '小年激活', v: R.minor.length ? list(R.minor) : '本年没有' }, { k: '两样都激活', v: list(both) },
		{ k: '十二年内激活最多', v: most ? join([{ k: 'age', v: most.age }, raw(from(most.age))], ' · ') : '' },
	].map((x)=>[x]), FROM) : null;
	const hook = hooks.length ? section('guagou', 'now', '各星挂钩的数', table(['星', '自释放点起', '位置激活岁', '小年', '小年激活岁'], hooks.map((h)=>[h.name, num(h.k), next(h.k), num(h.minor), next(h.minor)]), { aligns: ['left', 'right', 'left', 'right', 'left'] }), { from: [SEG] }) : null;

	const factor = (v)=>(v === '-' ? '' : (/^\d/.test(v) ? raw(v.replace(/\//g, ', ')) : v));
	const body = (l)=>periodTable(['年龄', '起', '因数', '位置激活', '小年激活'], l.map((r)=>[num(r.age), raw(from(r.age)), factor(r.factor), list(r.place), list(r.minor)]), l.findIndex((r)=>r.age === age), { aligns: ['left'] });
	const near = age === null ? null : section('jinnian', 'now', '近年', body(rows.filter((r)=>r.age >= age - 2 && r.age <= age + 12)), { from: FROM });
	// 一百二十岁:版面上一星一列打点,文字档写星名
	const mark = (r, x)=>{ const p = r.place.includes(x), m = r.minor.includes(x); return p && m ? raw('◉') : (p ? raw('●') : (m ? raw('○') : '')); };
	const short = { 太阳: '日', 月亮: '月', 水星: '水', 金星: '金', 火星: '火', 木星: '木', 土星: '土' };
	const least = (v)=>(/^\d/.test(v) ? raw(v.split('/').map((x)=>x.split('×')[0]).join(', ')) : factor(v));   // 每组只写较小的一个,两栏才摆得下
	const names = hooks.length ? hooks.map((h)=>h.name) : ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星'];
	const grid = periodTable(['年龄', '年'].concat(names.map((x)=>short[x] || x), '因数'), rows.map((r)=>[num(r.age), raw((from(r.age).match(/^-?\d+/) || [''])[0])].concat(names.map((x)=>mark(r, x)), least(r.factor))), rows.findIndex((r)=>r.age === age), { aligns: ['left', 'left'].concat(names.map(()=>'center'), 'left'), span: '12' });
	const all = full || age === null ? section('quanbiao', 'timeline', '逐岁激活', [onPaper(note('● 位置激活　○ 小年激活　◉ 两样都激活')), onPaper(grid), inText(body(rows))], { from: [SEG] }) : null;

	const mode = (snap.lines(SEG).find((l)=>/^释放点=/.test(l)) || '').match(/^释放点=(.+?)。/);
	const rules = ruleSection([{ k: '释放点', v: mode ? mode[1] : '' }], methodItems(snap), birth, [SEG, '方法说明'].concat(BASE), { full: true });

	return {
		key: 'keypoints', tech: '数字相位推运', title: '数字相位推运',
		head: birth.head,
		sections: [nowSec, hook, near, all, rules].filter(Boolean),
		from: BASE,
	};
}
