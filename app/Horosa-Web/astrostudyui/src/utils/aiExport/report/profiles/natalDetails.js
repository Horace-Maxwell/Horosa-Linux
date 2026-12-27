// 本命星盘 · 「细节」页签。快照里一项一行、星名单字相连;这里拆成一星一行的表与逐项列表。
import { list, join, num, raw, table, kvs, subhead, inText, blockIsEmpty } from '../cells';
import { fullName, orbText, degText, SEVEN, canonSign } from '../natalFacts';

const PT = '水\\+福点|日中点|北交|南交|上升|下降|天顶|天底|中天|福点|暗月|紫气|[日月水金火木土天海冥]';
const ASP = '六合|合|刑|拱|冲|半六合|半刑|倍半刑|梅花|五分|倍五分';
const ASP_NAME = { 合: '合相' };
const asp = (v)=>ASP_NAME[v] || v;
const pt = (v)=>(/\+/.test(v) ? list(v.split('+').map(fullName), ' + ') : fullName(v));
const pts = (v)=>list(`${v || ''}`.split('、').filter(Boolean).map(pt));
// 顿号分项,括号里的不拆
export function splitTop(v, seps = '、'){
	const out = [];
	let buf = '';
	let depth = 0;
	`${v || ''}`.split('').forEach((ch)=>{
		if('（('.includes(ch)){ depth += 1; }
		if('）)'.includes(ch)){ depth = Math.max(0, depth - 1); }
		if(!depth && seps.includes(ch)){ if(buf.trim()){ out.push(buf.trim()); } buf = ''; }else{ buf += ch; }
	});
	if(buf.trim()){ out.push(buf.trim()); }
	return out;
}
const some = (v)=>v && v !== '无' && v !== '—';
const orb = (v)=>raw(orbText(v));

export function readDetails(snap){
	const d = {};
	snap.kvs('盘面细节').forEach((it)=>{ const c = it.k.match(/^中点\((.+?)[，,]/); if(c){ d.midCoord = c[1]; } d[it.k.replace(/\(.*$/, '')] = it.v; });
	return d;
}

export function detailBlocks(snap){
	const d = readDetails(snap);
	const by = {};
	const put = (name, key, v)=>{ const n = fullName(name); by[n] = by[n] || {}; by[n][key] = v; };
	const each = (key, re, fn, seps)=>splitTop(d[key], seps || '、').forEach((x)=>{ const m = x.match(re); if(m){ fn(m); } });
	each('偶然尊贵总分', new RegExp(`^(${PT}) ([+-]?\\d+)$`), (m)=>put(m[1], 'acc', m[2]));
	each('波斯尊贵总分', new RegExp(`^(${PT}) ([+-]?\\d+)$`), (m)=>put(m[1], 'per', m[2]));
	each('AstroDynes 力量', new RegExp(`^(${PT}) ([\\d.]+)\\((.+?)\\)$`), (m)=>{ put(m[1], 'dyn', m[2]); put(m[1], 'dynp', m[3]); });
	each('AstroDynes 和谐', new RegExp(`^(${PT}) ([+-]?[\\d.]+)$`), (m)=>put(m[1], 'har', m[2]));
	each('与日相位', new RegExp(`^(${PT}) (.+)$`), (m)=>put(m[1], 'sun', m[2]));
	each('度数性质', new RegExp(`^(${PT}) (.+)$`), (m)=>put(m[1], 'deg', m[2]), '；');
	each('行星细节', new RegExp(`^(${PT}) 高度 (-?[\\d.]+)[˚°]、速度为均值 ([\\d.]+)%(?:\\(在(加速|减速)\\))?$`), (m)=>{ put(m[1], 'alt', m[2]); put(m[1], 'pace', m[3]); put(m[1], 'acce', m[4] || ''); }, '；');
	const order = SEVEN.concat(['天王星', '海王星', '冥王星', '北交', '南交', '上升', '福点']).filter((n)=>by[n]);
	const N = (v)=>(v === undefined || v === '' ? '' : raw(v));
	const power = table(['星', '偶然尊贵总分', '波斯尊贵总分', 'AstroDynes 力量', '占比', '和谐'], order.filter((n)=>by[n].acc !== undefined || by[n].dyn !== undefined).map((n)=>[n, N(by[n].acc), N(by[n].per), N(by[n].dyn), N(by[n].dynp), N(by[n].har)]), { aligns: ['left', 'right', 'right', 'right', 'right', 'right'] });
	const state = table(['星', '高度', '速度占均值', '快慢变化', '与日相位', '度数性质'], order.filter((n)=>by[n].alt !== undefined || by[n].deg || by[n].sun).map((n)=>[n, by[n].alt !== undefined ? raw(`${by[n].alt}°`) : '', by[n].pace !== undefined ? raw(`${by[n].pace}%`) : '', by[n].acce || '', by[n].sun || '', by[n].deg || '']), { aligns: ['left', 'right', 'right'] });

	const relRe = new RegExp(`^(${PT})(${ASP})(${PT})\\(差 ([\\d.]+)[˚°]\\)$`);
	const ratio = splitTop(d['世俗相位']).map((x)=>x.match(relRe)).filter(Boolean).map((m)=>join([pt(m[1]), asp(m[2]), pt(m[3]), orb(m[4])], ' '));
	const cusp = splitTop(d['近宫头相位']).map((x)=>x.match(new RegExp(`^(${PT})(${ASP})(\\d+)宫头$`))).filter(Boolean).map((m)=>join([pt(m[1]), asp(m[2]), { k: 'cusp', v: Number(m[3]) }], ' '));
	const mid = splitTop(d['中点合星']).map((x)=>x.match(new RegExp(`^(${PT})=(${PT})/(${PT})\\(([\\d.]+)[˚°]\\)$`))).filter(Boolean).map((m)=>join([pt(m[1]), '=', list([pt(m[2]), pt(m[3])], ' / '), orb(m[4])], ' '));
	// 中点坐标不选黄经时,原文列的是前 15 组中点本身(日/月 123.45°)
	const midList = splitTop(d['中点']).map((x)=>x.match(new RegExp(`^(${PT})/(${PT}) (-?[\\d.]+)[˚°]$`))).filter(Boolean).map((m)=>join([list([pt(m[1]), pt(m[2])], ' / '), raw(`${m[3]}°`)], ' '));
	const part = splitTop(d['部分相位']).map((x)=>x.match(new RegExp(`^(${PT})(${ASP})(${PT})\\(同在第 (\\d+) 度\\)$`))).filter(Boolean).map((m)=>join([pt(m[1]), asp(m[2]), pt(m[3]), raw(`${m[4]}°`)], ' '));
	const patt = splitTop(d['相位格局'], '；').map((x)=>x.match(/^(.+?)\((.+)\)$/)).filter(Boolean).map((m)=>[m[1], list(m[2].split(' / ').map((c)=>pt(c.trim())), ' – ')]);
	const pattBy = [];
	patt.forEach(([n, c])=>{ const hit = pattBy.find((x)=>x[0] === n); if(hit){ hit[1].push(c); }else{ pattBy.push([n, [c]]); } });
	const perfect = splitTop(d['成相表']).map((x)=>x.match(new RegExp(`^(${PT})(${ASP})(${PT}) (-?\\d{1,5}-\\d\\d-\\d\\d)(?:\\((.+)\\))?$`))).filter(Boolean).map((m)=>[pt(m[1]), asp(m[2]), pt(m[3]), raw(m[4]), m[5] || '']);
	const hour = splitTop(d['广义时位相位'], '；').map((x)=>x.match(new RegExp(`^(${PT})、(${PT}) (\\S+?)\\(差 ([\\d.]+) 时\\)$`))).filter(Boolean).map((m)=>[pt(m[1]), asp(m[3]), pt(m[2]), raw(m[4])]);
	const mutual = splitTop(d['互容'], '；').map((x)=>x.match(new RegExp(`^(\\S+) (${PT})、(${PT})$`))).filter(Boolean).map((m)=>[m[1], pt(m[2]), pt(m[3])]);
	const topics = splitTop(d['专题主星'], '；').map((x)=>x.match(/^(.+) ([日月水金火木土天海冥、]+)$/)).filter(Boolean).map((m)=>[m[1], pts(m[2])]);
	const hyleg = splitTop(d['寿主'], '；').map((x)=>x.match(/^(.+?) (\S+?)\(寿主星 (.+?)\)$/)).filter(Boolean).map((m)=>[m[1], pt(m[2]), pt(m[3])]);
	const crit = (v)=>(some(v) ? list(/；/.test(v) ? splitTop(v, '；') : splitTop(v, '、')) : '');
	const slave = `${some(d['奴役判据成立']) ? d['奴役判据成立'] : ''}`.split(/(?:\)[、；])/).map((x)=>x.replace(/\)$/, '').match(/^(.+)\(([^(]+)$/)).filter(Boolean).map((m)=>join([m[1], pts(m[2])], ' · '));
	const rel = {};
	splitTop(d['行星关系'], '；').forEach((x)=>{ const m = x.match(/^(.+?) ([日月水金火木土天海冥、→]+)$/); if(m && !/^无/.test(m[2]) && !(m[1] === '喜乐之位' && some(d['喜乐之位']))){ rel[m[1]] = /→/.test(m[2]) ? list(m[2].split('、').map((y)=>list(y.split('→').map(pt), ' → '))) : pts(m[2]); } });
	const hel = `${d['希腊化主星'] || ''}`.match(/^(\S+?)，三分主 (.+?)，界主 (.+)$/);
	const day = `${d['月亮日'] || ''}`.match(/第 (\S+) 日(?:\((.+?)\))?,(\S+ \S+) 至 (\S+ \S+)/);
	const temper = `${d['气质'] || ''}`.match(/^(.+?)\(热冷 (.+?)，湿干 (.+?)\)$/);
	const stat = splitTop(d['统计'], '；').map((x)=>x.match(/^(\S+) (.+)$/)).filter(Boolean).map((m)=>({ k: m[1], v: list(m[2].split('、').map((y)=>{ const z = y.match(/^(.+?) (\d+)$/); return z ? join([m[1] === '元素' ? `${z[1]}象` : z[1], num(z[2])], ' ') : y; })) }));

	const curated = [
		inText(power), inText(state),
		kvs([
			{ k: '气质', v: temper ? temper[1] : d['气质'], hint: temper ? list([join(['热冷', raw(temper[2])], ' '), join(['湿干', raw(temper[3])], ' ')]) : '' },
			{ k: '最终定位星', v: some(d['最终定位星']) ? pts(d['最终定位星']) : '' },
			{ k: '喜乐之位', v: some(d['喜乐之位']) ? pts(d['喜乐之位']) : '' },
			{ k: '失位', v: some(d['失位']) ? pts(d['失位']) : '' },
			{ k: '互容', v: list(mutual.map((r)=>join([r[0], list([r[1], r[2]], ' – ')], ' ')), '；') },
			{ k: '希腊化主星', v: hel ? pt(hel[1]) : '' },
			{ k: '三分主', v: hel ? pts(hel[2]) : '' },
			{ k: '界主', v: hel ? pt(hel[3]) : '' },
			...Object.keys(rel).map((k)=>({ k, v: rel[k] })),
			{ k: '月亮日', v: day ? join([{ k: 'nth', v: Number(day[1]), u: '日' }, day[2] || ''], ' · ') : '', hint: day ? raw(`${day[3]} – ${day[4]}`) : '' },
			{ k: '名望判据', v: crit(d['名望判据成立']) },
			{ k: '判前考量', v: crit(d['判前考量成立']) },
			{ k: '奴役判据', v: list(slave, '；') },
		]),
		subhead('寿主诸法'), table(['法', '生命主', '寿主星'], hyleg),
		subhead('专题主星'), table(['事', '主星'], topics),
		subhead('相位格局'), table(['格局', '组成'], pattBy.map(([n, c])=>[n, list(c, '；')]), { widths: [22, 78] }),
		subhead('成相日期'), table(['星', '相位', '星', '日期', '说明'], perfect),
		subhead('精细相位'),
		kvs([
			{ k: '近宫头（2° 内）', v: list(cusp, '；') },
			{ k: '同度投照', v: list(part, '；') },
			{ k: '世俗相位（比例）', v: list(ratio, '；') },
			{ k: '中点（1.5° 内）', v: list(mid, '；') },
			{ k: '中点', v: midList.length ? join([d.midCoord, list(midList, '；')], '：') : '' },
		]),
		subhead('分布统计'), kvs(stat),
	];
	const dates = (key, re, fn)=>splitTop(d[key]).map((x)=>x.match(re)).filter(Boolean).map(fn);
	const fertile = dates('受孕期', /^(\S+ \S+) (男|女)$/, (m)=>[raw(m[1]), m[2]]);
	const crisis = dates('危机日', /^(\d+)[˚°] (\S+ \S+)\((.+)\)$/, (m)=>[raw(`${m[1]}°`), raw(m[2]), m[3]]);
	const limbs = splitTop(`${d['人体对应'] || ''}`.split('；')[0]).map((x)=>x.match(new RegExp(`^(${PT})落(..)\\((.+)\\)$`))).filter(Boolean).map((m)=>[pt(m[1]), canonSign(m[2]), list(m[3].split('、'))]);
	const sixth = `${d['人体对应'] || ''}`.match(/；六宫头在(..)\((.+)\)$/);
	if(sixth){ limbs.push(['六宫头', canonSign(sixth[1]), list(sixth[2].split('、'))]); }
	const extra = [
		{ title: '广义时位相位', block: table(['星', '相位', '星', '相差（时）'], hour, { aligns: ['left', 'left', 'left', 'right'] }) },
		{ title: '危机日', block: table(['月行', '时刻', '性质'], crisis, { aligns: ['right'] }) },
		{ title: '受孕期', block: table(['时刻', '性别'], fertile) },
		{ title: '星座对应的身体部位', block: table(['星', '星座', '部位'], limbs) },
	].filter((x)=>x.block);
	const fixed = (blocks)=>blocks.filter((b)=>!blockIsEmpty(b)).filter((b, i, a)=>b.type !== 'subhead' || (a[i + 1] && a[i + 1].type !== 'subhead'));
	return { by, curated: fixed(curated), extra: fixed([].concat(...extra.map((x)=>[subhead(x.title), x.block]))), calibre: degText(d['口径'] || '') };
}
