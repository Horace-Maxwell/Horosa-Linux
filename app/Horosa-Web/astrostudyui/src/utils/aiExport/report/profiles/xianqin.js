// 演禽(万化仙禽)· 导出文档:三宫三星 → 十二宫与宫星 → 格局 → 限运 → 演法;二十八宿的规则合成一张对照。
import { raw, gz, list, join, num, strong, table, kvs, quote, section, trimTable, isBlankCell, onPaper, inText, quoteText } from '../cells';
import { whenCell } from '../castInfo';
import { nowParts, ymdText } from '../nowInfo';
import { lunarYearOf, restSections } from './eastKit';
import { enT2s } from '../../../scriptConvert/enT2s';

// 快照里繁简混写(「遷移星」「壁水貐」),先归成一种再取数
export const readXianqin = (text)=>enT2s(`${text || ''}`);

const HEADS = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸';
const PALACES = ['命宫', '财帛宫', '兄弟宫', '田宅宫', '子女宫', '奴仆宫', '夫妻宫', '疾厄宫', '迁移宫', '官禄宫', '福德宫', '相貌宫'];
const STAR_OF = { 财帛宫: '财帛星', 兄弟宫: '兄弟星', 田宅宫: '田宅星', 子女宫: '子息星', 奴仆宫: '奴仆星', 夫妻宫: '妻妾星', 疾厄宫: '疾厄星', 迁移宫: '迁移星', 官禄宫: '官禄星', 福德宫: '福德星', 相貌宫: '相貌星' };
const pairs = (snap, t)=>snap.lines(t).map((l)=>l.match(/^(.+?)[：:]\s*(.*)$/)).filter(Boolean).map((m)=>[m[1].trim(), m[2].trim()]);
const mapOf = (snap, t)=>pairs(snap, t).reduce((a, [k, v])=>({ ...a, [k]: v }), {});
const branchOf = (v)=>`${v || ''}`.charAt(0);
// 「名(干支)」「名〔禽〕:条件」逐条拆开
const gridOf = (v)=>`${v || ''}`.split('、').map((x)=>x.trim().match(/^(.+?)(?:\((.*?)\))?$/)).filter((m)=>m && m[1] !== '—').map((m)=>[m[1], m[2] || '']);
const lifeOf = (v)=>`${v || ''}`.split(/、(?=[^、〔]{2,6}〔)/).map((x)=>x.trim().match(/^(.+?)〔(.+?)〕[:：]?(.*)$/)).filter(Boolean).map((m)=>[m[1], m[2].split('/'), m[3]]);
// 干支条件「丙辰甲辰壬午丁亥」逐柱断开;「乙丑春」「戊午乙」这类带季节、单字的照留
const splitGz = (v)=>{ const out = []; `${v || ''}`.replace(/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]?|[子丑寅卯辰巳午未申酉戌亥]|[^甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]+/g, (x)=>{ out.push(x); return x; }); return out; };

export function buildXianqinDoc(snap, { now, level = 'curated' }){
	const fullDoc = level === 'full';
	const base = mapOf(snap, '起盘');
	const gong = mapOf(snap, '三宫');
	const three = mapOf(snap, '三星·元辰');
	const derived = mapOf(snap, '衍生星');
	if(!three['胎星'] && !three['命星']){ return null; }
	const used = ['起盘'];
	const from = (...t)=>{ t.forEach((x)=>used.push(x)); return t.filter((x)=>snap.has(x)); };
	const nature = mapOf(snap, '情性赋全表');
	const elOf = pairs(snap, '二十八宿禽').reduce((a, [k, v])=>{ const m = v.match(/^(.+?)\s*·\s*(.)$/); return m ? { ...a, [k]: { bird: m[1], el: m[2] } } : a; }, {});
	const bird = (h)=>(elOf[h] || {}).bird || h;
	const el = (b)=>{ const e = (elOf[branchOf(b)] || {}).el; return e ? `行·${e}` : ''; };
	const mood = (b)=>(nature[b] ? `性·${nature[b]}` : '');
	const rel = {};
	pairs(snap, '吞啖合战').forEach(([k, v])=>{ const m = k.match(/vs (.+?)\(/); if(m){ rel[m[1]] = `关系·${v}`; } });

	// ── 三宫三星
	const starRow = (star, palace)=>(three[star] || rel[star] ? [star, strong(three[star] || ''), el(three[star]), mood(three[star]), palace ? join([gz(branchOf(gong[palace])), palace], ' ') : '', rel[star] || ''] : null);
	const JQ = '情性与格局';
	const judge = snap.kv(JQ, '判语').split('；').map((x)=>x.replace(/^(福禄上格|中格|贫贱下格)：/, '')).filter(Boolean);
	const starRows = [starRow('胎星', '胎宫'), starRow('命星', '命宫'), starRow('身星', '身宫'), starRow('元辰禽')].filter(Boolean);
	// 英文版六列在盘旁边放不下:五行并进禽名,宫只写支(宫名与星名同)
	const starsEn = starRows.map((r)=>[r[0], isBlankCell(r[2]) ? r[1] : join([r[1], r[2]], ' · '), r[3], r[4] ? r[4].v[0] : '', r[5]]);
	const stars = section('sanxing', 'chart', '三宫三星与格局', [
		{ ...trimTable(table(['星', '禽', '五行', '情性', '所在宫', '与胎星'], starRows)), en: [trimTable(table(['星', '禽', '情性', '所在宫', '与胎星'], starsEn))] },
		kvs([{ k: '格局', v: snap.kv(JQ, '格局') ? strong(`格·${snap.kv(JQ, '格局')}`) : '' }, { k: '判语', v: list(judge, '；') }, { k: '四季得时', v: base['季令'] ? list([['胎星', three['胎星']], ['命星', three['命星']]].map(([k, b])=>{ const at = pairs(snap, '四季得时').find(([, v])=>v.split('、').indexOf(b) >= 0); return at ? join([k, at[0] === base['季令'] ? '当令得时' : join([`季·${at[0]}`, '得时'], ' ')], ' ') : ''; }).filter(Boolean), '；') : '' }]),
	], { from: from('三宫', '三星·元辰', JQ) });

	// ── 限运
	const limits = pairs(snap, '大限').map(([k, v])=>{ const m = k.match(/^(\d+)-(\d+)岁$/); return m ? { a: Number(m[1]), b: Number(m[2]), palace: branchOf(v) } : null; }).filter(Boolean);
	const pal = mapOf(snap, '十二宫');
	const palOf = (b)=>PALACES.find((p)=>branchOf(pal[p]) === b) || '';
	const starAt = (p)=>(p === '命宫' ? three['命星'] : derived[STAR_OF[p]]) || '';
	const lun = lunarYearOf(now);
	const age = lun && Number(base['农历年']) ? lun.no - Number(base['农历年']) + 1 : 0;
	const alive = age > 0 && age < 130;
	const li = alive ? limits.findIndex((x)=>age >= x.a && age <= x.b) : -1;
	const small = pairs(snap, '流年小限').map(([k, v])=>{ const m = k.match(/^(\d+)岁$/); return m ? [Number(m[1]), v] : null; }).filter(Boolean);
	const smallAt = (n)=>(small.length ? (small[(n - 1) % 28] || [])[1] || '' : '');   // 二十八宿一轮
	const limitCell = (x)=>(x ? join([gz(x.palace), palOf(x.palace), starAt(palOf(x.palace))], ' ') : '');
	const birthHead = `${base['起盘时间'] || ''}`;
	const nowSec = alive ? section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(nowParts(now))) }, { k: '虚岁', v: num(age), hint: gz(lun.gz) },
		{ k: '大限', v: limitCell(limits[li]), hint: limits[li] ? raw(`${limits[li].a}–${limits[li].b}`) : '' },
		{ k: '下一大限', v: limitCell(limits[li + 1]), hint: limits[li + 1] ? raw(`${limits[li + 1].a}–${limits[li + 1].b}`) : '' },
		{ k: '小限', v: smallAt(age), hint: mood(smallAt(age)) },
	], { variant: 'now' }), { from: from('大限', '流年小限') }) : null;

	// ── 十二宫:宫位、宫星、与胎星的吞啖战合、大限年龄合成一张
	const SHA = snap.has('神煞·待校') ? '神煞·待校' : '神煞';   // 旧快照的段名
	const sha = mapOf(snap, SHA);
	const marksAt = (b)=>list([['胎宫', gong['胎宫']], ['身宫', gong['身宫']], ['孤辰', sha['孤辰']], ['寡宿', sha['寡宿']]].filter(([, v])=>v && branchOf(v) === b).map(([k])=>k));
	const palRows = PALACES.filter((p)=>pal[p]).map((p)=>{
		const b = branchOf(pal[p]);
		const s = starAt(p);
		const i = limits.findIndex((x)=>x.palace === b);
		const c = [p, gz(b), s, el(s), mood(s), rel[p === '命宫' ? '命星' : STAR_OF[p]] || '', limits[i] ? raw(`${limits[i].a}–${limits[i].b}`) : '', marksAt(b)];
		return i >= 0 && i === li ? c.map((v)=>(isBlankCell(v) ? v : strong(v))) : c;
	});
	const extra = ['科名星', '寿星'].filter((k)=>derived[k]).map((k)=>[k === '寿星' ? '寿数星' : k, '', derived[k], el(derived[k]), mood(derived[k]), rel[k] || '', '', '']);
	const palaces = palRows.length ? section('shiergong', 'chart', '十二宫与宫星', trimTable(table(['宫', '地支', '宫星', '五行', '情性', '与胎星', '大限（虚岁）', '同宫'], palRows.concat(extra))), { from: from('十二宫', '衍生星', '吞啖合战', SHA) }) : null;

	const LQ = '大限';
	const tens = Array.from({ length: Math.ceil(small.length / 10) }, (_, i)=>small.slice(i * 10, i * 10 + 10));
	const smallRows = tens.filter((r)=>fullDoc || !alive || r.some(([n])=>n >= age - 9 && n <= age + 9));
	// 大限各宫的年龄已列在十二宫表里,这里只说起法
	const yearly = small.length || limits.length ? section('xianyun', 'timeline', '大限与流年小限', [
		kvs([{ k: '起运虚岁', v: num(snap.kv(LQ, '起运虚岁')) }, { k: '行限方向', v: snap.kv(LQ, '行限方向') }, { k: '命宫天干', v: gz(snap.kv(LQ, '命宫天干')) }, { k: '小限起法', v: small.length ? '胎星起一岁，一年一宿' : '' }]),
		smallRows.length ? table(['小限虚岁'].concat(Array.from({ length: 10 }, (_, i)=>raw(`${i + 1}`))), smallRows.map((r)=>[raw(`${r[0][0]}–${r[r.length - 1][0]}`)].concat(Array.from({ length: 10 }, (_, i)=>(r[i] ? (r[i][0] === age ? strong(r[i][1]) : r[i][1]) : '')))), { variant: 'matrix', span: '12' }) : null,
	], { from: from(LQ, '流年小限') }) : null;

	// ── 贵贱格:本命各禽名下的格,括号里是成格所需的干支
	const needs = (w, sep)=>list(splitGz(w).map((x)=>(/^[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{1,2}$/.test(x) ? gz(x) : `候·${x}`)), sep);
	const geCell = (x)=>(x ? [`格名·${x[0]}`, needs(x[1])] : ['', '']);
	const good = gridOf(snap.kv(JQ, '贵格'));
	const poor = gridOf(snap.kv(JQ, '贱格'));
	const lives = lifeOf(snap.kv(JQ, '福禄上格')).map((x)=>['福禄上格'].concat(x)).concat(lifeOf(snap.kv(JQ, '贫贱下命')).map((x)=>['贫贱下命'].concat(x)));
	const xt = snap.kv(JQ, '相胎赋');
	const ge = section('guijian', 'pattern', '胎命二星的贵贱格', [
		lives.length ? table(['类', '格', '禽', '条件'], lives.map((x)=>[x[0], `格名·${x[1]}`, list(x[2]), quoteText(x[3])]), { span: '5,6,7,12' }) : null,
		onPaper(good.length || poor.length ? table(['贵格', '所需干支', '贱格', '所需干支'], Array.from({ length: Math.max(good.length, poor.length) }, (_, i)=>geCell(good[i]).concat(geCell(poor[i]))), { span: '5,6,7,12' }) : null),
		inText(kvs([{ k: '贵格', v: list(good.map(([n, w])=>join([`格名·${n}`, w ? needs(w, '/') : ''], ' '))) }, { k: '贱格', v: list(poor.map(([n, w])=>join([`格名·${n}`, w ? needs(w, '/') : ''], ' '))) }])),
		xt && xt !== '—' ? quote([xt]) : null,
	], { from: from(JQ) });

	// ── 演法:起禽、我彼、择日、投胎
	const cast = snap.lines('演法·起禽').join('');
	const six = (cast.split(/[;；]/)[1] || '').split('、').map((x)=>x.match(/^(年禽|月禽|日禽|时禽|翻禽|倒将|活曜)(.+)$/)).filter(Boolean);
	const dayBits = (cast.split(/[;；]/)[0] || '').split('·').map((x)=>x.trim());
	const pick = snap.lines('演法·择日').join('').match(/^值日宿 (.+?)\((.+?)\)[;；]宜(.*?)\/忌(.*)$/) || [];
	const oracle = snap.lines('演法·占卜').join('');
	const me = oracle.match(/我(.+?)\/彼(.+?) → (.+?)(?:[;；]|$)/) || [];
	const stress = (oracle.match(/断法重心：(.+?)。?$/) || [])[1] || '';
	const womb = snap.lines('演法·投胎').join('').match(/^农历(\d+)月(.)时 → (.+)$/) || [];
	const things = (v)=>list(`${v || ''}`.split('、').filter((x)=>x && x !== '—').map((x)=>`事·${x}`));
	// 哪个是我、哪个是彼随流派:「翻禽=我/倒将=彼」
	const way = `${snap.lines('演法·流派').join('').split(/[;；]/)[1] || ''}`;
	const roleOf = (k)=>{ const x = { 翻禽: '[翻番]禽', 倒将: '[倒到]将', 时禽: '时禽' }[k]; const m = x ? way.match(new RegExp(`${x}=(我|彼)`)) : null; return m ? `占·${m[1]}` : ''; };
	const method = section('yanfa', 'chart', '演法：起禽与占断', [
		trimTable(table(['禽位', '禽', '五行', '情性', '我彼'], six.map((m)=>[m[1], m[2], el(m[2]), mood(m[2]), roleOf(m[1])]))),
		kvs([
			{ k: '日柱', v: dayBits[0] ? gz(dayBits[0].replace(/日$/, '')) : '', hint: dayBits.length > 2 ? list([dayBits[1], dayBits[2]]) : '' },
			{ k: '我彼胜负', v: me[3] ? `胜负·${me[3]}` : '' }, { k: '断法重心', v: stress ? list(stress.replace(/ 并用$/, '').replace(/^(?:广东|江西)派 —— /, '重心·').split(' + ')) : '' },
			{ k: '值日宿', v: pick[1] ? join([pick[1], pick[2]], ' · ') : '' }, { k: '宜', v: things(pick[3]) }, { k: '忌', v: things(pick[4]) },
			{ k: '投胎', v: womb[3] ? `胎兽·${womb[3]}` : '', hint: womb[1] ? join([`农历${womb[1]}月`, gz(womb[2])], ' ') : '' },
		]),
	], { from: from('演法·起禽', '演法·占卜', '演法·择日', '演法·投胎') });

	// ── 宿曜:由使用者指定的本命宿,配出业、胎两宿,再与对方的本命宿相较
	const XY = '演法·宿曜';
	const xy = snap.lines(XY).join('').match(/^本命宿 (.)\(用户指定\)· 业 (.) · 胎 (.)(?:[;；]对方本命宿 (.) → 相性 (?:距 (\d+) 宿|(.))\((.+?)\))?$/);
	const mansion = (h)=>(h ? `宿名·${h}` : '');
	const xiuyao = xy ? section('xiuyao', 'pattern', '宿曜相性', kvs([
		{ k: '本命宿', v: mansion(xy[1]), hint: '由使用者指定' }, { k: '业宿', v: mansion(xy[2]) }, { k: '胎宿', v: mansion(xy[3]) },
		{ k: '对方本命宿', v: mansion(xy[4]) }, { k: '相性', v: xy[5] ? `宿距·${xy[5]}` : (xy[6] ? `三九·${xy[6].replace('業', '业')}` : ''), hint: xy[5] ? '命、业、胎三位以外只给距离' : (xy[6] ? '难遇的强缘' : '') },
	]), { from: from(XY) }) : null;

	// ── 二十八宿对照:七段规则按宿合成一行一宿
	const pairOf = mapOf(snap, '合宿表');
	const season = pairs(snap, '四季得时');
	const era = pairs(snap, '三元起宿');
	const ke = pairs(snap, '科名月宿');
	const image = pairs(snap, '二十八宿正像');
	const here = [three['胎星'], three['命星'], three['身星'], three['元辰禽']];
	const allRows = Object.keys(elOf).length ? HEADS.split('').map((h)=>{
		const b = bird(h);
		const at = season.find(([, v])=>v.split('、').indexOf(b) >= 0);
		const c = [b, el(b), mood(b), pairOf[h] ? bird(pairOf[h]) : '', at ? `季·${at[0]}` : '', list(era.filter(([, v])=>v.split('、').indexOf(h) >= 0).map(([k])=>`元·${k}`)), list(ke.filter(([, v])=>v === h).map(([k])=>num(k.replace(/月$/, '')))), list(image.filter(([, v])=>v === b).map(([k])=>gz(k)))];
		return here.indexOf(b) >= 0 ? [strong(b)].concat(c.slice(1)) : c;
	}) : [];
	const mansions = allRows.length ? section('ershibaxiu', 'detail', '二十八宿对照', trimTable(table(['禽', '五行', '情性', '合宿', '得时', '三元起宿', '科名月', '正像'], allRows), [0]), { level: 'full', from: from('二十八宿禽', '合宿表', '四季得时', '三元起宿', '科名月宿', '二十八宿正像', '情性赋全表', '十二宫顺序') }) : null;
	const fights = pairs(snap, '吞啖合战规则').map(([k, v])=>{ const by = {}; v.split('；').forEach((x)=>{ const m = x.match(/^(.+?)：(.)$/); if(m){ (by[m[2]] = by[m[2]] || []).push(m[1]); } }); return [here.indexOf(k) >= 0 ? strong(k) : k, list(by.吞 || []), list(by.啖 || []), list((by.战 || []).concat((by.合 || []).map((x)=>join(['关系·合', x], ' '))))]; });   // 全表只有一处「合」,不单开一列
	const rules = fights.length ? section('tundan', 'detail', '吞啖战合规则', trimTable(table(['禽', '关系·吞', '关系·啖', '关系·战'], fights)), { level: 'full', from: from('吞啖合战规则') }) : null;

	const fu = pairs(snap, '贵贱赋摘要');
	const jx = (sha['鉴形赋'] || '').replace(/中段逐字待纸本核。?/, '').trim();
	const verse = fu.length || jx ? section('fu', 'source', '贵贱赋与鉴形赋', [fu.length ? quote(fu.map(([k, v])=>`${k}：${v}`), { plain: true }) : null, jx ? quote([`鉴形赋：${jx}`]) : null], { level: 'full', from: from('贵贱赋摘要') }) : null;

	const school = snap.lines('演法·流派').join('').split(/[;；]/).map((x)=>x.trim());
	const dir = snap.kv(LQ, '方向说明').replace(/·待校/g, '');
	const caliber = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '入式历法', v: base['入式历法'] }, { k: '行限顺逆', v: dir ? list(dir.split('；').map((x)=>x.replace(/^(万化仙禽|三僚作)[:：]?/, '$1 '))) : '' },
		{ k: '演法流派', v: school[0] }, { k: '我彼取法', v: school[1] ? school[1].replace(/\(.+\)$/, '') : '' }, { k: '演法设置', v: school[2] ? list(school[2].split('、').map((x)=>x.replace(/^月禽口诀(.)版$/, '月禽口诀 $1 版').replace(/^活曜(off|fanqin|fanqin2)$/, (a, v)=>({ off: '不用活曜', fanqin: '活曜取番禽系', fanqin2: '活曜取翻禽系' }[v])).replace(/^旬头位移加$/, '加旬头位移').replace(/^旬头位移不加$/, '不加旬头位移').replace(/^禽星五行/, '禽星五行 '))) : '' },
	]), { from: from('演法·流派') });

	const head = [
		{ k: '时刻', top: true, v: whenCell(birthHead, '') }, { k: '性别', top: true, v: base['性别'] },
		{ k: '农历', v: base['农历年'] ? `农历${base['农历年']}年${base['农历月']}月${base['农历日']}日` : '' }, { k: '三元', v: base['三元'] }, { k: '昼夜', v: base['昼夜'] }, { k: '季令', v: base['季令'] ? `季·${base['季令']}` : '' },
	];
	return {
		key: 'xianqin', tech: '演禽', title: '演禽命盘', termNotes: true, head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, stars, palaces, method, xiuyao, ge, yearly, mansions, rules, verse].concat(restSections(snap, used), [caliber]).filter(Boolean),
	};
}
