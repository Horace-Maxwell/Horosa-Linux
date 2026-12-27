// 八字 · 导出文档。数据取自八字快照:神煞并入各柱,大运流年带十神并标出此刻。
import { gz, list, join, num, raw, strong, table, kvs, bullets, para, subhead, section, isBlankCell, trimTable, inText } from '../cells';
import { splitItems } from '../snapshotDoc';
import { GAN, tenGod, tenGodOfZhi, TEN_GOD_FULL, elementOf } from '../ganzhi';
import { placeCell, whenCell, solarCell, basisCell } from '../castInfo';
import { parseYmd, fullAge, addYmd, isBefore, nowParts, pillarsOfNow, ymdText } from '../nowInfo';

const PILLARS = ['年柱', '月柱', '日柱', '时柱'];
const full = (s)=>TEN_GOD_FULL[s] || s;

// 「整柱=福星贵人、月德贵人；天干=无；地支=无；太岁=无」→ 逐项,天干 / 地支 / 太岁单有的注明
function godsOf(line){
	const out = [];
	`${line || ''}`.split('；').forEach((part)=>{
		const m = part.match(/^(整柱|天干|地支|太岁)=(.*)$/);
		if(!m){ return; }
		splitItems(m[2]).forEach((g)=>{ if(!out.includes(g)){ out.push(g); } });
	});
	return out;
}

// 「干合：丁（时） 丁（身） 壬（胎）→丁壬合木；…」
const REL_KIND = { 干合: '天干五合', 干冲: '天干相冲', 支合: '地支六合', 支拱: '地支三合', 支会: '地支三会', 支刑: '地支相刑', 支冲: '地支六冲', 支穿: '地支相害', 支破: '地支相破' };
const REL_ORDER = ['天干五合', '天干相冲', '地支三会', '地支三合', '地支六合', '地支六冲', '地支相刑', '地支相害', '地支相破'];
function relationRows(snap, everyone){
	const rows = [];
	snap.kvs('干支合冲').forEach(({ k, v })=>{
		v.split('；').forEach((x)=>{
			const [left, res] = x.split('→');
			const parts = [];
			(left || '').replace(/([一-鿿])（(.)）/g, (all, c, p)=>{ parts.push({ c, p }); return all; });
			if(!parts.length || !res){ return; }
			const main = parts.filter((it)=>'年月日时'.includes(it.p));
			const kinds = new Set(parts.map((it)=>it.c)).size;
			// 只靠四柱就成立的归精选;要借胎元、命宫、身宫才成立的归完整
			const byMain = new Set(main.map((it)=>it.c)).size === kinds && main.length >= 2;
			const shown = byMain && !everyone ? main : parts;
			rows.push({ kind: REL_KIND[k] || k, byMain, one: join([list(shown.map((it)=>({ k: 'gzu', v: it.c, u: { 胎: '胎元', 命: '命宫', 身: '身宫' }[it.p] || it.p })), ' '), res.trim()], ' → '), row: [REL_KIND[k] || k, list(shown.map((it)=>it.c).filter((c, i, a)=>a.indexOf(c) === i).map((c)=>gz(c, elementOf(c)))), list(shown.map((it)=>({ 年: '年柱', 月: '月柱', 日: '日柱', 时: '时柱', 胎: '胎元', 命: '命宫', 身: '身宫' })[it.p] || it.p)), res.trim()] });
		});
	});
	return rows.sort((a, b)=>REL_ORDER.indexOf(a.kind) - REL_ORDER.indexOf(b.kind));
}

export function buildBaziDoc(snap, { now, level = 'curated' }){
	const fullDoc = level === 'full';
	const t4 = snap.table('四柱与三元');
	if(!t4 || !t4.rows.length){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const infoLines = snap.lines('起盘信息');
	const cols = {};
	t4.rows.forEach((r)=>{ cols[r[0]] = r; });
	const H = (name)=>t4.headers.indexOf(name);
	const pick = (r, name)=>(H(name) >= 0 ? r[H(name)] : '');
	const dayGan = `${pick(cols['日柱'] || [], '干支')}`.charAt(0);
	const godLine = (name)=>godsOf(snap.kv('神煞（四柱与三元）', name));

	const clock = infoLines.map((l)=>l.match(/^钟表时间：(.+?)　真太阳时：(.+)$/)).filter(Boolean)[0];
	const birthText = info('日期');
	const jie = infoLines.map((l)=>l.match(/^(.+?)； 调候：(.+)$/)).filter(Boolean)[0];
	const birth = parseYmd(clock ? clock[1] : birthText);
	const sex = info('命造');
	const head = [
		{ k: '出生', top: true, v: whenCell(birthText, info('时区')) },
		{ k: '地点', top: true, v: placeCell(...info('经纬度').split(/\s+/)) },
		{ k: '真太阳时', v: clock ? solarCell(clock[2], birthText) : '' },
		{ k: '农历', v: info('农历') === '未知' ? '' : info('农历') },
		{ k: '节令', v: jie ? jie[1] : '' },
		{ k: '命造', v: sex || info('性别') },
		{ k: '生肖', v: info('生肖') },
		{ k: '时间算法', v: info('时间算法') },
		{ k: '换日', v: (info('时间基准').match(/23 点换日：(是|否)/) || [])[1] === '否' ? '零点换日' : '23 点换日' },
		{ k: '交节比较', v: info('交节比较').replace(/（.*$/, '') },
		{ k: '节气修正', v: info('节气修正') === '不调整节气' ? '' : info('节气修正') },
		{ k: '说明', v: info('本域说明') || info('本盘说明') },
	];

	// ── 四柱。完整档把纳音坐支、各柱卦象都并进来,不另抄一遍干支
	const guaOf = {};
	snap.lines('卦释').map((l)=>l.match(/^(..) (..)：本卦 (.+?) · 互卦 (.+?) · 旁通 (.+)$/)).filter(Boolean).forEach((m)=>{ guaOf[m[1]] = m.slice(3); });
	const rows = PILLARS.filter((n)=>cols[n]).map((n)=>{
		const r = cols[n];
		const g = `${pick(r, '干支')}`;
		const gan = g.charAt(0);
		const zhi = g.charAt(1);
		const cang = splitItems(pick(r, '藏干')).map((x)=>join([gz(x.charAt(0)), full(x.slice(1))], ' '));
		return [n, join([gz(gan), n === '日柱' ? '日主' : tenGod(dayGan, gan)], ' '), gz(zhi), list(cang), join([pick(r, '星运'), pick(r, '自坐')], ' / '), pick(r, '纳音'), gz(pick(r, '空亡')), ...(fullDoc ? [pick(r, '纳音长生'), (guaOf[n] || [])[0], (guaOf[n] || [])[1], (guaOf[n] || [])[2]] : []), list(godLine(n))];
	});
	const hasGua = fullDoc && ['胎元', '命宫', '身宫'].some((n)=>guaOf[n]);
	const sanyuan = ['胎元', '命宫', '身宫'].map((n)=>{
		const line = snap.kv('四柱与三元', n);
		const g = line.slice(0, 2);
		if(GAN.indexOf(g.charAt(0)) < 0){ return null; }
		return [n, gz(g), tenGod(dayGan, g.charAt(0)), tenGodOfZhi(dayGan, g.charAt(1)), ...(hasGua ? [0, 1, 2].map((i)=>(guaOf[n] || [])[i]) : []), list(godLine(n))];
	}).filter(Boolean);
	const mg = (snap.kv('四柱与三元', '命宫').match(/（起法：([^（）]+(?:（[^（）]*）)?)）/) || [])[1];
	const chart = section('sizhu', 'chart', '四柱', [
		trimTable(table(['柱', '天干', '地支', '藏干', '星运 / 自坐', '纳音', '空亡', ...(fullDoc ? ['纳音长生', '本卦', '互卦', '旁通'] : []), '神煞'], rows, { variant: 'pillars', span: '7,8,12' })),
	]);
	const san = section('sanyuan', 'chart', '胎元、命宫、身宫', [
		trimTable(table(['名', '干支', '天干十神', '地支十神', ...(hasGua ? ['本卦', '互卦', '旁通'] : []), '神煞'], sanyuan)),
		kvs([{ k: '十二串宫', v: snap.kv('四柱与三元', '十二串宫') }, { k: '命宫起法', v: mg && mg !== '通行版' ? mg : '' }, { k: '南半球月令', v: snap.kv('四柱与三元', '南半球月令') }, { k: '三奇排布', v: list(snap.kv('神煞（四柱与三元）', '三奇排布').replace(/（《三命通会》〈论三奇〉）$/, '').split(/；(?=年月日|月日时)/).filter(Boolean), '；') }]),
	]);

	// ── 五行与强弱
	const wx = snap.table('五行力量');
	const dm = snap.lines('五行力量').map((l)=>l.match(/^日主(.)：(.+?)（同党印比 (.+?) · 异党 (.+?)）$/)).filter(Boolean)[0];
	const dim = (k)=>(snap.lines('五行力量').map((l)=>l.match(new RegExp(`^· ${k}：(.+)$`))).filter(Boolean)[0] || [])[1] || '';
	// 三维分列:先说得没得(失令 / 不得地 / 得势),再说凭什么
	const verdicts = `${snap.kv('五行力量', '三维分列')}`.split('·').map((x)=>x.replace(/[(（].*$/, ''));
	const dimCell = (k, i)=>{ const why = dim(k); return why ? join([verdicts[i] || '', why], ' · ') : ''; };
	const element = section('wuxing', 'chart', '五行力量与日主强弱', [
		wx ? table(['五行', '占比'], wx.rows.map((r)=>[{ k: 'text', v: r[0], el: r[0] }, raw(r[1])]), { variant: 'bars', aligns: ['left', 'right'] }) : null,
		kvs([
			{ k: '日主', v: dm ? join([gz(dayGan), dm[2]], ' ') : '' },
			{ k: '印比占比', v: dm ? raw(dm[3]) : '' }, { k: '异党占比', v: dm ? raw(dm[4]) : '' },
			{ k: '得令', v: dimCell('得令', 0) }, { k: '得地', v: dimCell('得地', 1) }, { k: '得势', v: dimCell('得势', 2) },
		]),
	]);

	// ── 格局与用神
	const gy = snap.lines('格局·用神');
	const ge = snap.kv('格局·用神', '格局');
	const cb = snap.kv('格局·用神', '成败').replace(/（按透干十神.*?）$/, '');
	const schools = snap.table('格局·用神');
	// 疑似变格「· 类·名（条件）→ 若成立用X、忌Y；说明」,杂格「· 名【真·破因】（条件）：说明」:拆成一行一格
	const bian = [];
	const za = [];
	const loose = [];
	let grab = '';
	gy.forEach((l)=>{
		if(/^(疑似变格|杂格)/.test(l)){ grab = l; return; }
		if(!grab || !/^· /.test(l)){ return; }
		const x = l.replace(/^· /, '');
		const b = x.match(/^(.+?)·(.+?)（(.+)）→ 若成立用(.+?)、忌(.+?)；(.+)$/);
		const z = x.match(/^(.+?格)(?:【(.+?)】)?（(.+)）：(.+)$/);
		if(b){ bian.push([join([b[1], b[2]], ' · '), b[3], b[4], b[5], b[6]]); }
		else if(z){ const [q, why] = `${z[2] || ''}`.split('·'); za.push([z[1], q ? join([q, why ? list(splitItems(why)) : ''], ' · ') : '', z[3], z[4]]); }
		else{ loose.push(para(x)); }
	});
	const extraLines = [
		...(bian.length ? [subhead('疑似变格'), table(['变格', '条件', '若成立用', '忌', '说明'], bian)] : []),
		...(za.length ? [subhead('杂格'), trimTable(table(['杂格', '判定', '条件', '说明'], za))] : []),
		...loose,
	];
	const pattern = section('geju', 'pattern', '格局与用神', [
		kvs([
			{ k: '格局', v: ge }, { k: '成败', v: cb.replace('——', '：') }, { k: '调候用神', v: jie && jie[2] !== '无' ? list(splitItems(jie[2]).map((x)=>gz(x))) : '' },
			{ k: '禄刃定格', v: snap.kv('格局·用神', '禄刃定格') }, { k: '主用流派', v: snap.kv('格局·用神', '当前主用流派').replace(/（.*$/, '') },
		]),
		schools ? table(['取用方法', '喜用', '忌', '依据'], schools.rows.map((r)=>[r[0], list(r[1].split('·')), list(r[2].split('·')), r[3]]), { widths: [18, 12, 12, 58] }) : null,
		...extraLines,
	]);

	// ── 干支关系
	const rel = relationRows(snap, fullDoc);
	// 按关系种类归行,每个字带着它在哪一柱。完整档连胎元、命宫、身宫一起列
	const byKind = [];
	rel.filter((x)=>fullDoc || x.byMain).forEach((x)=>{ const hit = byKind.find((r)=>r[0] === x.kind); if(hit){ hit[1].push(x.one); }else{ byKind.push([x.kind, [x.one]]); } });
	const relation = section('guanxi', 'relation', '干支关系', table(['关系', '干支与结果'], byKind.map(([k, l])=>[k, list(l, '；')])));

	// ── 大运、流年、此刻
	const luck = (snap.tables('大运').find((t)=>t.headers.includes('起运年')) || { rows: [] }).rows.filter((r)=>GAN.indexOf(`${r[2]}`.charAt(0)) >= 0);
	const small = snap.tables('大运').find((t)=>t.headers.includes('小运'));
	// 「约6年」「不足1年」是整数精度:没有月日,推不出交运那一天,只写起运年
	const offText = `${snap.kv('大运', '起运')}`;
	const offM = /约|不足/.test(offText) ? null : offText.match(/(\d+)年(?:(\d+)个月)?(?:(\d+)天)?/);
	const start = birth && offM ? addYmd(birth, Number(offM[1]), Number(offM[2] || 0), Number(offM[3] || 0)) : null;
	const stepStart = (i)=>(start ? addYmd(start, i * 10, 0, 0) : null);
	const today = nowParts(now);
	let cur = -1;
	luck.forEach((r, i)=>{ const s = stepStart(i) || { y: Number(r[1]), m: 2, d: 4 }; if(!isBefore(today, s)){ cur = i; } });
	if(cur === luck.length - 1 && cur >= 0){ const e = stepStart(cur + 1); if(e && !isBefore(today, e)){ cur = -1; } }
	const ageOf = (y)=>(birth ? Number(y) - birth.y + 1 : null);
	const luckRow = (r, i)=>{
		const g = r[2];
		const c = [num(i + 1), raw(r[1]), num(ageOf(r[1])), gz(g), tenGod(dayGan, g.charAt(0)), tenGodOfZhi(dayGan, g.charAt(1)), i === cur ? '此刻' : ''];
		return i === cur ? c.map(strong) : c;
	};
	const luckTable = table(['步', '起始年', '虚岁', '干支', '天干十神', '地支十神', '标记'], luck.map(luckRow), { aligns: ['right', 'right', 'right'], current: cur });
	const luckKv = kvs([{ k: '起运', v: snap.kv('大运', '起运').replace(/起运$/, '') }, { k: '交运日', v: start ? join([raw(ymdText(start)), '每十年一换'], ' · ') : '' }]);
	const pn = pillarsOfNow(now);
	const yearRow = (r)=>{
		const c = [raw(r[0]), num(Number(r[1])), gz(r[3]), tenGod(dayGan, r[3].charAt(0)), tenGodOfZhi(dayGan, r[3].charAt(1)), gz(r[2])];
		return pn && Number(r[0]) === pn.yearNo ? c.map(strong) : c;
	};
	const smallRows = small ? small.rows : [];
	// 岁数那一列照快照写的是哪一种(八字页「年龄」可选周岁)
	const ageWord = small && small.headers.includes('周岁') ? '周岁' : '虚岁';
	const yHead = ['流年', ageWord, '干支', '天干十神', '地支十神', '小运'];
	const near = pn ? smallRows.filter((r)=>Number(r[0]) >= pn.yearNo - 2 && Number(r[0]) <= pn.yearNo + 9) : [];
	// 一列一步大运、一行一个年尾数:全部流年、虚岁、十神、小运都在一页里
	const base = luck.length ? Number(luck[0][1]) : NaN;
	const early = smallRows.filter((r)=>Number(r[0]) < base);
	const lateCols = luck.map((r, i)=>({ from: Number(r[1]), head: { no: num(i + 1), from: raw(r[1]), gz: gz(r[2]), gods: join([tenGod(dayGan, r[2].charAt(0)), tenGodOfZhi(dayGan, r[2].charAt(1))], ' · '), age: { k: 'age', v: ageOf(r[1]) } } }));
	// 起运比出生晚过十年的,起运前要两列才放得下出生那一年
	const before = early.length ? Math.ceil((base - Math.min(...early.map((r)=>Number(r[0])))) / 10) : 0;
	const gridCols = Array.from({ length: before }, (_, i)=>({ from: base - 10 * (before - i), head: { no: '起运前' } })).concat(lateCols);
	const gridCell = (y)=>{
		const r = smallRows.find((x)=>Number(x[0]) === y);
		return r ? { year: raw(r[0]), age: num(Number(r[1])), gz: gz(r[3]), god: tenGodOfZhi(dayGan, r[3].charAt(1)), small: gz(r[2]), now: !!pn && y === pn.yearNo } : null;
	};
	const grid = fullDoc && smallRows.length && Number.isFinite(base) ? {
		type: 'luckgrid', on: 'paper', current: cur >= 0 ? cur + before : -1,
		cols: gridCols.map((c)=>c.head),
		rows: Array.from({ length: 10 }, (_, n)=>{
			const any = smallRows.find((r)=>(Number(r[0]) - base) % 10 === n && Number(r[0]) >= base);
			const g = any ? any[3].charAt(0) : '';
			return { stem: gz(g), god: tenGod(dayGan, g), cells: gridCols.map((c)=>gridCell(c.from + n)) };
		}),
		legend: `每格：左上流年，右上${ageWord}；中间流年干支；右侧地支十神、小运。流年天干与它的十神写在行首。`,
	} : null;
	const timeline = section('dayun', 'timeline', grid ? '大运、流年与小运' : '大运', [grid ? inText(luckTable) : luckTable, grid, luckKv]);
	const years = grid ? null : section('liunian', 'timeline', '近年流年', table(yHead, near.map(yearRow)));
	const yearsAll = section('liunian2', 'detail', '全部流年与小运', table(yHead, smallRows.map(yearRow)), { level: 'full', ...(grid ? { on: 'text' } : {}) });

	const age = fullAge(birth, now);
	const curLuck = cur >= 0 ? luck[cur] : null;
	const nextLuck = luck[cur + 1];
	const nowSec = age === null || !pn ? null : section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(today)) },
		{ k: '周岁', v: num(age), hint: '' },
		{ k: '虚岁', v: num(ageOf(pn.yearNo)) },
		{ k: '大运', v: curLuck ? join([gz(curLuck[2]), join([tenGod(dayGan, curLuck[2].charAt(0)), tenGodOfZhi(dayGan, curLuck[2].charAt(1))], ' · ')], ' ') : (luck.length && isBefore(today, stepStart(0) || { y: Number(luck[0][1]), m: 2, d: 4 }) ? '未起运，行小运' : ''), hint: curLuck && stepStart(cur) ? raw(`${ymdText(stepStart(cur))} – ${ymdText(stepStart(cur + 1))}`) : '' },
		{ k: '流年', v: join([gz(pn.year), join([tenGod(dayGan, pn.year.charAt(0)), tenGodOfZhi(dayGan, pn.year.charAt(1))], ' · ')], ' '), hint: raw(`${pn.yearNo}`) },
		{ k: '流月', v: join([gz(pn.month), join([tenGod(dayGan, pn.month.charAt(0)), tenGodOfZhi(dayGan, pn.month.charAt(1))], ' · ')], ' ') },
		{ k: '下一步大运', v: nextLuck ? join([gz(nextLuck[2]), join([tenGod(dayGan, nextLuck[2].charAt(0)), tenGodOfZhi(dayGan, nextLuck[2].charAt(1))], ' · ')], ' ') : '', hint: nextLuck && stepStart(cur + 1) ? raw(ymdText(stepStart(cur + 1))) : '' },
	], { variant: 'now', span: '12' }));

	const period = section('duoyunxian', 'timeline', '指定时段', bullets(snap.lines('多运限·指定时段')));

	// ── 完整档
	const mpKv = snap.kvs('盲派结构').filter((it)=>it.k === '宾主' || it.k === '做功' || it.k === '废神');
	const mang = section('mangpai', 'detail', '盲派结构', [kvs(mpKv.map((it)=>({ k: it.k, v: it.k === '宾主' ? list(it.v.split(/\s+/).map((x)=>{ const m = x.match(/^(.+?)\((..)\)$/); return m ? join([m[1], gz(m[2])], ' ') : x; })) : it.v }))), bullets(snap.lines('盲派结构').filter((l)=>/^· /.test(l)).map((l)=>l.replace(/^· /, '')))], { level: 'full' });
	const fen = section('fenye', 'detail', '月令司令', kvs(snap.lines('月令司令（分野）').map((l)=>{ const m = l.match(/^(节后 .+? 日)，当令：(.+)$/); return m ? { k: '当令', v: join([m[2], m[1]], ' · ') } : null; }).concat(snap.kvs('月令司令（分野）').filter((it)=>it.k !== '当令' && !/节后/.test(it.k)).map((it)=>({ k: it.k, v: it.k === '轮值' ? list(it.v.split(' → ').map((x)=>{ const m = x.match(/^(.)(余气|中气|本气)(\d+)日$/); return m ? join([gz(m[1]), `${m[2]}${m[3]}日`], ' ') : x; }), ' → ') : it.v }))).filter(Boolean)), { level: 'full' });
	const more = section('koujing', 'detail', '计算口径', kvs([
		{ k: '配卦', v: snap.kv('卦释', '配卦') },
		{ k: '天医口径', v: snap.kv('神煞（四柱与三元）', '天医口径') },
		{ k: '节气修正', v: info('节气修正') },
		{ k: '交节比较', v: info('交节比较') },
		{ k: '时间基准', v: basisCell(info('时间基准')) },
		{ k: '成败判定', v: (snap.kv('格局·用神', '成败').match(/（(按透干十神.*?)。?）$/) || [])[1] || '' },
		{ k: '五行权重', v: (snap.lines('五行力量')[0] || '').replace(/^（|）$/g, '') },
	]), { level: 'full' });

	const glossary = section('ciyi', 'glossary', '词义', kvs([
		{ k: '星运', v: '日干在该柱地支的十二长生。' },
		{ k: '自坐', v: '该柱天干在本柱地支的十二长生。' },
		{ k: '空亡', v: '该柱所在旬轮不到的两支。' },
		{ k: '地支十神', v: '按地支本气天干取。' },
		{ k: '虚岁', v: '出生当年为 1 岁，过立春加 1 岁。' },
	]));

	return {
		key: 'bazi', tech: '八字', title: '八字命盘', termNotes: true, ownChart: true,
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, chart, element, fen, san, relation, pattern, timeline, years, period, mang, yearsAll, more, glossary].filter(Boolean),
	};
}
