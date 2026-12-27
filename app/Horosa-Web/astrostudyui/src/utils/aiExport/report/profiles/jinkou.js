// 金口诀 · 导出文档。四位一位一行(干支、神将、旺衰、空亡、神煞);生克、动象、应期各成一表;三盘与神煞按十二支合成一张。
import { raw, gz, stage, strong, list, join, table, kvs, para, subhead, bullets, section, trimTable, isBlankCell } from '../cells';
import { ZHI } from '../ganzhi';
import { genericBlocks } from './generic';
import { infoHead, restSections, ageText } from './kit';
import { cutDong, cutRelation } from './jinkouTerms';

const WEI = ['人元', '贵神', '将神', '地分'];
const none = (v)=>(/^(无|—|-)?$/.test(`${v || ''}`.trim()) ? '' : `${v}`.trim());
// 四位类象里的叫法 → 四位名
const XIANG_WEI = { 四人元: '人元', 三贵神: '贵神', 二月将: '将神', 一地分: '地分' };
// 所问 → 分类用神里的事类
const ASK = { 财: '经营求财', 官: '官途事业', 官司: '官司诉讼', 功名: '学业考试', 病: '人体疾病', 婚: '恋爱婚姻', 孕: '怀孕分娩' };
const RELS = { 生: (a, b)=>`${a}生${b}`, 被生: (a, b)=>`${b}生${a}`, 克: (a, b)=>`${a}克${b}`, 被克: (a, b)=>`${b}克${a}`, 比和: (a, b)=>`${a}与${b}比和`, 合: (a, b)=>`${a}与${b}相合` };
const JINKOU_USED = ['起盘信息', '金口诀速览', '金口诀四位', '金口诀三盘', '四位神煞', '用神强弱', '发用·五动三动', '格局', '四位生克', '应期', '太岁月建', '地支关系', '相关神煞', '专题起式', '四象所属', '四象五行', '方位神煞', '合占扣题与内外', '二遁与次客', '贵神月将象意', '分类用神', '行年', '旬日', '旺衰', '基础神煞', '干煞', '月煞', '支煞', '岁煞', '十二长生', '数理', '阴盘·六亲六神旺衰'];

// 专题起式:专题与做法、逐方位的课、断诀、测年月日,各成一块;认不出的行照原样排
function topicBlocks(lines){
	const kv = []; const rows = []; const jue = []; const notes = []; const times = []; const rest = [];
	let kind = '';
	const one = (v)=>(v.length === 1 ? gz(v) : v);
	lines.forEach((l)=>{
		let m = l.match(/^专题：(.+?)——(.+)$/);
		if(m){ kv.push({ k: '专题', v: strong(m[1]) }, { k: '做法', v: m[2] }); return; }
		m = l.match(/^(结论|待补)：(.+)$/);
		if(m){ kv.push({ k: m[1], v: m[2] }); return; }
		if(/^\|/.test(l)){ const c = l.split('|').slice(1, -1).map((x)=>x.trim()); if(c.length === 4 && ZHI.includes(c[0])){ rows.push([gz(c[0]), gz(c[1]), none(c[2]), gz(none(c[3]))]); } return; }
		m = l.match(/^断诀（(.+?)）：$/);
		if(m){ kind = m[1]; return; }
		m = l.match(/^-\s*(人元|贵神|将神|地分|二遁人元|所临之支|所乘贵神)·(\S+?)：(.+)$/);
		if(m){ if(!jue.some((r)=>r.src === l)){ jue.push(Object.assign([m[1], one(m[2]), none(m[3])], { src: l })); } return; }
		m = l.match(/^(测一.吉凶)：月将加于 (.)，数至 (.)，得将神 (.)（(.+?)）；(.+)$/);
		if(m){ times.push({ k: m[1], v: join([gz(m[4]), m[5]], ' ') }, { k: '月将加于', v: gz(m[2]) }, { k: '数至', v: gz(m[3]) }, { k: '做法', v: m[6] }); return; }
		if(/^-\s/.test(l)){ notes.push(l.replace(/^-\s*/, '')); return; }
		rest.push(l);
	});
	return [kvs(kv), rows.length ? table(['方位', '将神', '将名', '将干'], rows, { span: '6,12' }) : null,
		jue.length ? subhead(kind) : null, jue.length ? trimTable(table(['位', '所临', '断'], jue, { span: '6,12' })) : null, notes.length ? bullets(notes) : null,
		kvs(times), ...(rest.length ? genericBlocks(rest.join('\n')) : [])].filter(Boolean);
}

export function buildJinkouDoc(snap, { level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const four = snap.table('金口诀四位');
	if(!four || !four.rows.length){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const quick = (k)=>none(snap.kv('金口诀四位', k)) || none(snap.kv('金口诀速览', k));
	const row = {};
	four.rows.forEach((r)=>{ row[r[0]] = { gan: none(r[1]), v: none(r[2]), god: none(r[3]), power: none(r[4]), kong: none(r[5]), nayin: none(r[6]) }; });
	const gzOf = (w)=>(row[w] ? gz(`${row[w].gan}${row[w].v}`) : '');
	const judge = snap.kv('金口诀四位', '用爻判定');
	const yong = ((none(snap.kv('金口诀速览', '用爻')) || (judge.match(/取(.+)$/) || [])[1] || '').match(/^(人元|贵神|将神|地分)/) || [])[1] || '';

	// ── 题头
	const sect = info('贵人体系').replace(/（[^（）]*[a-z]+\s*([^（）]*)）/i, (m, x)=>(x ? `（${x}）` : ''));
	const nian = none(snap.kv('行年', '行年干支'));
	const base = infoHead(snap, { from: '起盘信息', skip: ['贵人体系', '十二长生五行', '十二长生', '昼夜', '问测人性别'],
		value: { 四柱: (v)=>join(v.split(/\s+/).map((x)=>({ k: 'gzu', v: x.slice(0, 2), u: x.slice(2) })), ' ') } });
	const map = {};
	snap.lines('旺衰').forEach((l)=>{ const m = l.match(/^(.)：(.)/); if(m){ map[m[1]] = m[2].replace('王', '旺'); } });
	const head = base.concat([
		{ k: '昼夜', v: info('昼夜').replace(/（.*）$/, '') },
		{ k: '月将', v: join([gz(quick('月将').charAt(0)), quick('月将').split('·')[1]], ' ') },
		{ k: '占时', v: gz(quick('占时')) },
		{ k: '地分', v: gz(quick('地分')) },
		{ k: '旬空', v: gz(quick('空亡')) },
		{ k: '四大空亡', v: quick('四大空亡') },
		{ k: '用爻', v: yong && row[yong] ? join([yong, join([gzOf(yong), row[yong].god], ' '), row[yong].power, row[yong].kong], ' · ') : '' },
		{ k: '行年', v: gz(nian) },
		{ k: '性别', v: info('问测人性别') },
	]);

	// ── 四位
	const shen = {};
	snap.kvs('四位神煞').forEach(({ k, v })=>{ if(none(v)){ shen[k.replace(/神煞$/, '')] = v.split('、'); } });
	const taixuan = {};
	snap.kvs('数理').forEach(({ k, v })=>{ const m = v.match(/太玄数\s*(\d+)/); if(m){ taixuan[k] = m[1]; } });
	const weiCell = (w)=>(w === yong ? strong(join([w, '用爻'], ' · ')) : w);
	const siwei = section('siwei', 'chart', '四位', trimTable(table(['位', '干支', '神将', '旺衰', '空亡', '纳音', '神煞', '太玄数'], WEI.filter((w)=>row[w]).map((w)=>[
		weiCell(w), gzOf(w), row[w].god, row[w].power, row[w].kong, row[w].nayin, list(shen[w] || []), fullDoc && taixuan[w] ? raw(taixuan[w]) : '',
	]), { variant: 'grid' }), [0, 1]), { from: ['金口诀速览', '金口诀四位', '四位神煞', '数理'] });

	// ── 用神:强弱、内外、扣题的一串
	const he = snap.lines('合占扣题与内外');
	const pos = (he.join('\n').match(/取用：(人元|贵神|将神|地分)　/) || [])[1] || '';
	const ask = (he.join('\n').match(/所问：(\S+)/) || [])[1] || '';
	const chain = he.map((l)=>l.match(/^-\s*(取事|时段|取用|动象|神煞|内外)：(.+)$/)).filter(Boolean);
	// 没有限定所问而「取用」与用爻不是同一位:这一串与四位表对不上,只在完整档照登,不放进给 AI 看的那一份
	const odd = !!(pos && yong && pos !== yong && !ask);
	const chainItems = chain.filter((m)=>!(m[1] === '取事' && /^未限定/.test(m[2])) && !(m[1] === '时段' && /^未限定/.test(m[2]) && !fullDoc)).map((m)=>({ k: m[1], v: m[1] === '取用' && pos && row[pos] && !row[pos].kong ? m[2].replace('，落空亡', '') : m[2] }));   // 空亡以四位表为准
	const sides = (he.map((l)=>l.match(/^课分内外：(.+)$/)).filter(Boolean)[0] || [])[1] || '';
	const inOut = ['内', '外'].map((s)=>({ k: s === '内' ? '居内' : '居外', v: list(sides.split('　').filter((x)=>x.charAt(0) === s).map((x)=>x.slice(2).replace(/[(（=].*$/, ''))) }));
	const strength = snap.lines('用神强弱').filter((l)=>none(l)).join('');
	const yongshen = section('yongshen', 'chart', '用神', kvs([
		{ k: '强弱', v: strength },
		...(ask ? [{ k: '所问', v: ASK[ask] || ask }] : []),
		...(odd ? [] : chainItems.filter((it)=>it.k !== '神煞' || !row[pos])),
		...inOut,
	]), { from: ['用神强弱', '合占扣题与内外'] });
	const kouti = odd && fullDoc ? section('kouti', 'detail', '合占扣题', kvs(chainItems), { from: ['合占扣题与内外'], level: 'full' }) : null;

	// ── 生克、同类、动象
	const cut = (text, re)=>`${text || ''}`.replace(re, '');
	const relRows = ((snap.table('四位生克') || {}).rows || []).map((r)=>{
		const name = (RELS[r[1]] || ((a, b)=>`${a}${r[1]}${b}`))(r[0], r[2]);
		return [name, cutRelation(r[3])];
	});
	snap.lines('四位生克').forEach((l)=>{ const m = l.match(/^([合正近远次]比)（([^）]+)）：(.+)$/); if(m){ relRows.push([join([m[1], m[2]], ' · '), m[3]]); } });
	const shengke = section('shengke', 'relation', '四位生克', table(['生克', '断'], relRows), { from: ['四位生克'] });
	const dong = section('dong', 'relation', '五动三动', trimTable(table(['动象', '起落', '逢空', '断'], ((snap.table('发用·五动三动') || {}).rows || []).map((r)=>{
		return [r[0], join([r[1].split('→')[0], r[1].split('→')[1]], ' → '), none(r[2]), cutDong(r[3])];
	})), [0]), { from: ['发用·五动三动'] });
	const group = [];
	snap.lines('地支关系').forEach((l)=>{
		const m = l.match(/^(\S+?)([子丑寅卯辰巳午未申酉戌亥]) (冲|合|三合|害|破|刑) (\S+?)([子丑寅卯辰巳午未申酉戌亥])(?:：(.+))?$/);
		if(!m){ return; }
		const it = join([join([m[1], gz(m[2])], ' '), join([m[4], gz(m[5])], ' ')], ' – ');
		const hit = group.find((g)=>g.t === m[3]);
		if(hit){ hit.l.push(it); }else{ group.push({ t: m[3], l: [it], d: m[6] || '' }); }
	});
	const zhiRel = section('dizhi', 'relation', '地支关系', table(['关系', '所在', '断'], group.map((g)=>[g.t === '合' ? '相合' : g.t, list(g.l), g.d])), { from: ['地支关系'] });

	// ── 格局、应期、岁月日
	const geju = section('geju', 'pattern', '格局', table(['格局', '断'], snap.kvs('格局').map((it)=>[it.k, cut(it.v, /^四位会成三合局为三合全身，/)])), { from: ['格局'] });
	const yq = snap.lines('应期').map((l)=>l.match(/^([^：（]+)(?:（([^）]+)）)?：(.+)$/)).filter(Boolean);
	const dayCell = (v)=>{ const m = `${v || ''}`.match(/^([甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{1,2})(日)?$/); return m ? (m[2] ? { k: 'gzu', v: m[1], u: '日' } : gz(m[1])) : v || ''; };
	const yingqi = section('yingqi', 'timeline', '应期', trimTable(table(['应法', '应于', '断'], yq.map((m)=>[m[1], dayCell(m[2]), m[3]])), [0]), { from: ['应期'] });
	const ty = (snap.table('太岁月建') || {}).rows || [];
	const taisui = section('taisui', 'relation', '太岁月建', trimTable(table(['名', '支', '入课', '断'], ty.filter((r)=>fullDoc || none(r[2])).map((r)=>[none(r[2]) ? strong(r[0]) : r[0], gz(r[1]), none(r[2]), r[3]])), [0]), { from: ['太岁月建'] });
	const jishi = snap.kv('太岁月建', '忌时');

	// ── 神煞与临课神将
	const why = [];
	snap.lines('相关神煞').forEach((l)=>{
		const m = l.match(/^(人元|贵神|将神|地分)·([^：]+)：(.*)$/);
		if(!m){ return; }
		const hit = why.find((x)=>x.n === m[2]);
		if(hit){ hit.w.push(m[1]); }else{ why.push({ n: m[2], w: [m[1]], d: m[3] }); }
	});
	why.sort((a, b)=>WEI.indexOf(a.w[0]) - WEI.indexOf(b.w[0]));
	const shensha = section('shensha', 'pattern', '四位神煞', [
		table(['神煞', '所临', '断'], why.map((x)=>[x.n, list(x.w), x.d])),
		kvs(snap.kvs('方位神煞').map((it)=>{ const [f, d] = it.v.split('——'); return { k: it.k, v: d ? join([f, d], ' · ') : f }; })),
	], { from: ['相关神煞', '方位神煞'] });
	const xiang = section('xiangyi', 'pattern', '神将象意', table(['位', '神将', '断'], snap.lines('贵神月将象意').map((l)=>{
		const m = l.match(/^(贵神|将神)·([^（：]+)(?:（(.*?)）)?：(.+)$/);
		return m ? [m[1], m[2], fullDoc && m[3] ? list([m[3], m[4]], '；') : m[4]] : null;
	}).filter(Boolean)), { from: ['贵神月将象意'] });

	// ── 四位所主
	const more = {};
	(snap.kv('金口诀四位', '四位类象') || '').split('；').forEach((x)=>{ const [k, v] = x.split('='); if(XIANG_WEI[k]){ more[XIANG_WEI[k]] = `${v || ''}`.split('、'); } });
	const shu = snap.table('四象所属');
	const shuRows = shu ? shu.rows.map((r)=>{ const had = r.slice(2).join(''); return [r[0]].concat(r.slice(2), list((more[r[0]] || []).filter((x)=>x.split('').some((c)=>had.indexOf(c) < 0)))); }) : WEI.map((w)=>[w, list(more[w] || [])]);
	const suozhu = section('suozhu', 'detail', '四位所主', trimTable(table(shu ? ['位'].concat(shu.headers.slice(2), '又主') : ['位', '所主'], shuRows)), { from: ['四象所属', '金口诀四位'] });
	const wx = snap.table('四象五行');
	const byEl = [];
	(wx ? wx.rows : []).forEach((r)=>{ const w = r[0].replace(/·空$/, ''); const hit = byEl.find((x)=>x.el === r[1]); if(hit){ hit.w.push(w); }else{ byEl.push({ el: r[1], w: [w], r }); } });
	const wuxing = section('wuxing', 'detail', '四位五行取象', [
		wx ? table(['五行', '位'].concat(wx.headers.slice(2)), byEl.map((x)=>[{ k: 'text', v: x.el, el: x.el }, list(x.w)].concat(x.r.slice(2)))) : null,
		kvs([{ k: '主象', v: join(`${snap.kv('四象五行', '主象')}`.split('　').filter(Boolean), ' · ') }]),
	], { from: ['四象五行'], level: 'full' });

	const yp = '阴盘·六亲六神旺衰';
	const ypt = snap.table(yp);
	const yinpan = section('yinpan', 'chart', '阴盘六亲六神', ypt ? [
		trimTable(table(ypt.headers, ypt.rows.map((r)=>[r[0], { k: 'text', v: r[1], el: r[1] }, r[2], r[3], r[4], raw(r[5]), list(`${none(r[6])}`.split('、').filter(Boolean))])), [0]),
		kvs([{ k: '我', v: ((x)=>(x ? join([gz(x[1]), x[2]], ' ') : ''))(snap.lines(yp).join('\n').match(/以日干 (.)（(.)）为我/)) }, { k: '分值', v: (snap.lines(yp).join('\n').match(/为我；(.+)/) || [])[1] || '' }]),
	] : [], { from: [yp] });

	// ── 行年与专题
	const topic = snap.lines('专题起式');
	const aged = ageText(snap.kv('行年', '年龄'));   // 没填生年时是 0 岁,旬法那一行也只是占位
	const xn = (topic.map((l)=>l.match(/^金口诀行年（旬法）：(?:.·)?(\d+)岁 → 行年 (..)（.）；生年 (..) 属 (..) 旬，一岁起 (..)。$/)).filter(Boolean)[0]) || [];
	const ge = (topic.map((l)=>l.match(/^-\s*灾福歌：(.+)$/)).filter(Boolean)[0] || [])[1] || '';
	const restTopic = topic.filter((l)=>!/^金口诀行年（旬法）：.+?岁 → 行年 .+。$/.test(l) && !/^-\s*灾福歌：/.test(l));
	const zhuanti = section('zhuanti', 'detail', '专题起式', topicBlocks(restTopic), { from: ['专题起式'] });
	const xingnian = section('xingnian', 'detail', '行年', kvs([
		{ k: '行年', v: join([gz(nian), aged].filter(Boolean), ' · ') },
		{ k: '旬法行年', v: xn[2] && (xn[2] !== nian || aged) ? join([gz(xn[2]), aged ? ageText(`${xn[1]}岁`) : ''].filter(Boolean), ' · ') : '' },
		{ k: '生年', v: xn[3] ? join([gz(xn[3]), xn[4] ? `${xn[4]}旬` : ''], ' · ') : '' },
		{ k: '一岁起', v: xn[5] ? gz(xn[5]) : '' },
		{ k: '灾福歌', v: ge },
	]), { from: ['行年', '专题起式'] });

	// ── 十二支:三盘 + 长生 + 全部神煞,一支一行
	const pan = snap.table('金口诀三盘');
	const phase = {};
	((snap.table('十二长生') || {}).rows || []).forEach((r)=>{ phase[r[1]] = r[0]; });
	const at = {}; const stems = [];
	[['基础神煞', 0], ['干煞', 0], ['支煞', 0], ['月煞', 1], ['岁煞', 2]].forEach(([title, i])=>snap.kvs(title).forEach(({ k, v })=>{
		if(title === '干煞' && k === '长生'){ return; }
		const zs = `${v}`.split('').filter((c)=>ZHI.includes(c));
		if(!zs.length){ if(none(v)){ stems.push({ k, v: gz(v) }); } return; }
		zs.forEach((z)=>{ at[z] = at[z] || [[], [], []]; if(!at[z][i].includes(k)){ at[z][i].push(k); } });
	}));
	const panRow = {};
	(pan ? pan.rows : []).forEach((r)=>{ panRow[r[0]] = r; });
	const ring = section('sanpan', 'detail', '十二位神将与神煞', [
		trimTable(table(['地分', '月将', '贵神', '十二长生', '日月神煞', '年神煞'], ZHI.map((z)=>{
			const r = panRow[z] || []; const s = at[z] || [[], [], []];
			return [z === quick('地分') ? strong(gz(z)) : gz(z), r[1] ? join([gz(r[1]), r[2]], ' ') : '', r[3] ? join([gz(r[3]), r[4]], ' ') : '', phase[z] ? stage(phase[z]) : '', list(s[0].concat(s[1])), list(s[2])];
		})), [0]),
		kvs(stems),
		pan ? null : para(snap.lines('金口诀三盘').filter((l)=>none(l)).join('')),
	], { from: ['金口诀三盘', '十二长生', '基础神煞', '干煞', '月煞', '支煞', '岁煞'], level: 'full' });

	// ── 次客与分类用神
	const erdun = (snap.lines('二遁与次客').join('\n').match(/^二遁人元：原人元 (\S+) → 二遁 (\S+)、三遁 (\S+)；衣色 (\S+)、住宅物象 (\S+)。$/m)) || [];
	const cike = section('cike', 'detail', '二遁与次客', [
		kvs([{ k: '二遁人元', v: gz(none(erdun[2])) }, { k: '三遁人元', v: gz(none(erdun[3])) }, { k: '衣色', v: none(erdun[4]) }, { k: '住宅物象', v: none(erdun[5]) }]),
		table(['法', '所得', '取法'], snap.lines('二遁与次客').map((l)=>{
			const m = l.match(/^-\s*([^：]+)：(.+?)(?:（([^（）]*[＝][^（）]*|前日干[^（）]*)）)?$/);
			if(!m){ return null; }
			const got = `${m[3] || ''}`.split(/[；]|、(?=后日干)/).filter(Boolean).map((x)=>{ const p = x.split(/＝| /); const zs = `${p[1] || ''}`.split('、'); return join([p[0], zs.every((z)=>/^[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]$/.test(z)) ? list(zs.map((z)=>gz(z))) : p[1]], ' '); });
			return [m[1], list(got), m[2].replace(/^换星法：/, '')];
		}).filter(Boolean)),
	], { from: ['二遁与次客'], level: 'full' });
	const cats = [];
	snap.lines('分类用神').forEach((l)=>{
		const h = l.match(/^([^-（]+)（用神：(.+)）$/);
		if(h){ cats.push({ n: h[1], y: h[2], t: [] }); return; }
		const b = l.match(/^-\s*(?:([^：，；。]{2,10})：)?(.+)$/);
		if(b && cats.length){ cats[cats.length - 1].t.push(b[1] ? [1, 2].map((side)=>({ k: 'half', v: b[side], full: `${b[1]}：${b[2]}`, side })) : ['', b[2]]); }
	});
	const asked = cats.filter((c)=>ASK[ask] === c.n);
	const showCats = fullDoc ? cats : asked;
	const fenlei = section('fenlei', 'detail', '分类用神', table(['占事', '看', '断'], showCats.reduce((a, c)=>a.concat([[strong(c.n), '用神', c.y]], c.t.map((x)=>['', x[0], x[1]])), []), { widths: [12, 14, 74] }), { from: ['分类用神'], ...(asked.length ? {} : { level: 'full' }) });

	const xunKv = snap.tableMap('旬日');
	snap.kvs('旬日').forEach((it)=>{ xunKv[it.k] = it.v; });
	const koujing = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '贵人体系', v: sect },
		{ k: '用爻取法', v: (judge.match(/([^\sa-zA-Z由]+规则)判定/) || [])[1] || (judge.match(/^(.+)；取/) || [])[1] || '' },
		{ k: '分昼夜', v: (info('昼夜').match(/（(.*)）$/) || [])[1] || '' },
		{ k: '十二长生五行', v: info('十二长生') || info('十二长生五行') },
		{ k: '五行旺衰', v: list(['木', '火', '土', '金', '水'].filter((e)=>map[e]).map((e)=>`${e}${map[e]}`)) },
		...(fullDoc ? ['旬首', '旬尾', '旬丁'].map((k)=>({ k, v: gz(none(xunKv[k])) })) : []),
		{ k: '忌时', v: jishi },
	]), { from: ['起盘信息', '旺衰', '旬日', '太岁月建'] });

	return {
		key: 'jinkou', tech: '金口诀', title: '金口诀', termNotes: true,
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [siwei, yinpan, yongshen, shengke, dong, geju, yingqi, zhiRel, shensha, xiang, taisui, xingnian, suozhu, wuxing, zhuanti, kouti, ring, cike, fenlei].concat(restSections(snap, JINKOU_USED, { level: '' }), koujing).filter(Boolean),
	};
}
