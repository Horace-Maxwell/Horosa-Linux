// 奇门遁甲 · 导出文档。八宫的各段(方盘、旺衰、六害、格局、克应)并成一宫一行;三式合一的奇门部分用同一套零件。
import { raw, gz, list, join, table, kvs, subhead, section, trimTable, quoteText, isBlankCell, onPaper, inText } from '../cells';
import { GAN, ZHI, xunOf } from '../ganzhi';
import { infoHead, inlinePairs, restSections } from './kit';

const GUA = { 坎: [1, '正北'], 坤: [2, '西南'], 震: [3, '正东'], 巽: [4, '东南'], 中: [5, ''], 乾: [6, '西北'], 兑: [7, '正西'], 艮: [8, '东北'], 离: [9, '正南'] };
const ORDER = Object.keys(GUA).sort((a, b)=>GUA[a][0] - GUA[b][0]);
const DOOR = { 休: '休门', 生: '生门', 伤: '伤门', 杜: '杜门', 景: '景门', 死: '死门', 惊: '惊门', 开: '开门' };
const GOD = { 符: '值符', 蛇: '螣蛇', 阴: '太阴', 合: '六合', 虎: '白虎', 玄: '玄武', 地: '九地', 天: '九天', 勾: '勾陈', 雀: '朱雀', 常: '太常' };
const HOME = { 子: '坎', 丑: '艮', 寅: '艮', 卯: '震', 辰: '巽', 巳: '巽', 午: '离', 未: '坤', 申: '坤', 酉: '兑', 戌: '乾', 亥: '乾' };
const STEM = `[${GAN.join('')}]`;
const SIX_YI = { 子: '戊', 戌: '己', 申: '庚', 午: '辛', 辰: '壬', 寅: '癸' };
const guaOf = (v)=>(`${v || ''}`.match(/([坎坤震巽中乾兑艮离])[1-9]?宫/) || [])[1] || '';
export const gongName = (g)=>(GUA[g] ? `${g}${GUA[g][0]}宫` : '');
export const gongCell = (g)=>(GUA[g] ? join([gongName(g), GUA[g][1]], ' ') : '');
export const dirOfGua = (g)=>(GUA[g] || [])[1] || '';
const bare = (v)=>(v === '—' || v === '-' ? '' : `${v || ''}`);
// 「庚巽4宫」「庚未现」一类连写:名目 + 干 + 落宫
const placed = (text)=>`${text || ''}`.split(/\s+/).map((x)=>x.match(new RegExp(`^(.+?)(${STEM})(..?宫|.\\d宫|未现)$`))).filter(Boolean).map((m)=>({ name: m[1], gan: m[2], g: guaOf(m[3]) }));

// 快照 → 一宫一条。of(段名) 把奇门自己的段名换成这份快照里的写法(三式合一带「奇门」前缀)
// stars = { 坎: '天符', … }:只排门与星、不出九宫方盘的几种盘(日家古籍),宫位照「八宫详解」立起来,星由调用方给,门取自八门克应
export function qimenFacts(snap, of = (t)=>t, { stars } = {}){
	const plate = snap.table(of('九宫方盘'));
	const bareOnly = (!plate || !plate.rows.length) && !!stars;
	if(!bareOnly && (!plate || !plate.rows.length)){ return null; }
	const cells = {};
	if(bareOnly){
		let g = '';
		snap.lines(of('八宫详解')).forEach((l)=>{
			const h = l.match(/^([坎坤震巽中乾兑艮离])宫：$/);
			if(h){ g = h[1]; cells[g] = { g, tian: '', god: '', door: '', star: stars[g] || '', di: '', harm: [], ji: [], xiong: [], ke: {} }; return; }
			const d = g && l.match(/^八门克应（人(.)加地/);
			if(d){ cells[g].door = DOOR[d[1]] || d[1]; }
		});
		if(!Object.keys(cells).length){ return null; }
	}
	(bareOnly ? [] : plate.rows).forEach((r)=>{
		const g = guaOf(r[0]);
		if(!g){ return; }
		cells[g] = { g, tian: bare(r[1]), god: GOD[bare(r[2])] || bare(r[2]), door: DOOR[bare(r[3])] || bare(r[3]), star: bare(r[4]) ? `天${bare(r[4])}` : '', di: bare(r[5]), harm: [], ji: [], xiong: [], ke: {}, gua: '', doorEl: '', starEl: '', gongEl: '' };
	});
	const strength = snap.table(of('旺相休囚死·月令能量'));
	(strength ? strength.rows : []).forEach((r)=>{
		const c = cells[guaOf(r[0])];
		if(c){ c.starEl = `${bare(r[2])}${bare(r[3])}`; c.doorEl = `${bare(r[5])}${bare(r[6])}`; c.gongEl = `${bare(r[7])}${bare(r[8])}`; }
	});
	const harm = snap.table(of('六害总览'));
	(harm ? harm.rows : []).forEach((r)=>{ const c = cells[guaOf(r[1])]; if(c){ c.harm.push(r[0]); } });
	const patterns = [];
	let at = null;
	let kind = '';
	snap.lines(of('八宫详解')).forEach((l)=>{
		const head = l.match(/^([坎坤震巽中乾兑艮离])宫：$/);
		if(head){ at = cells[head[1]] || null; kind = ''; return; }
		if(!at){ return; }
		const k = l.match(/^奇门([吉凶])格：(.*)$/);
		if(k){ kind = k[1]; return; }
		const p = l.match(/^- (.+?)：(.+)$/);
		if(p){
			at[kind === '吉' ? 'ji' : 'xiong'].push(p[1]);
			const hit = patterns.find((x)=>x.name === p[1] && x.kind === kind);
			if(hit){ hit.at.push(at.g); }else{ patterns.push({ name: p[1], kind, text: p[2], at: [at.g] }); }
			return;
		}
		const ke = l.match(/^(十干克应|八门克应|奇仪主应|八神加八门|奇门演卦)（(.*?)）：(.+)$/);
		if(!ke){ return; }
		if(ke[1] === '奇门演卦'){ at.gua = ke[3] === '无' ? '' : ke[3]; }else{ at.ke[ke[1]] = /^文中未列该.*组合。$/.test(ke[3]) ? '' : ke[3]; }
	});
	// 用神所在
	const yong = snap.lines(of('用神分论')).join('\n');
	const spot = (re)=>{ const m = yong.match(re); return m ? { gan: m[1] || '', g: guaOf(m[2]) } : null; };
	const line = (k)=>(yong.match(new RegExp(`^${k}:(.+)$`, 'm')) || [])[1] || '';
	return {
		cells, patterns, hasStrength: !!strength, bare: bareOnly,   // bare = 没排干,也没有值符值使:用神无从说起
		harmOf: (g)=>(cells[g] ? cells[g].harm : []),
		zhiFu: guaOf((yong.match(/值符([^/\n]+)/) || [])[1]), zhiShi: guaOf((yong.match(/值使([^/\n]+)/) || [])[1]),
		ganHe: spot(new RegExp(`干合/配偶:(${STEM})\\(([^)]+)\\)`)),
		kin: placed(line('六亲')),
		staff: placed((snap.lines(of('事业七要')).map((l)=>l.match(/^诸干:(.+)$/)).filter(Boolean)[0] || [])[1]),
	};
}
const harmCell = (f, g)=>list(f.harmOf(g));

// 九宫总表:一宫一行
export function plateTable(f, { marks = {}, hidden = {}, pair = {}, extra = [] } = {}){
	const rows = ORDER.filter((g)=>f.cells[g]).map((g)=>{
		const c = f.cells[g];
		return [join([gongCell(g), c.gongEl], ' '), gz(c.tian), gz(c.di), gz(hidden[g] || ''), gz(pair[g] || ''), join([c.door, c.doorEl], ' '), join([c.star, c.starEl], ' '), c.god, list(c.harm), list(c.ji), list(c.xiong), list(marks[g] || []), ...extra.map((x)=>x.of(g))];
	});
	const heads = ['宫', '天盘干', '地盘干', '暗干', '五合', '八门', '九星', '八神', '六害', '吉格', '凶格', '落此宫者'].concat(extra.map((x)=>x.head));
	const drop = (l)=>l.filter((x, i)=>i < 9 || i > 11);
	// 英文一格要两三行,十二栏放不下:吉凶格与诸用神的宫位在后两张表里已逐条写明,这里让出三栏
	return { ...trimTable(table(heads, rows)), en: [trimTable(table(drop(heads), rows.map(drop)))] };
}
export function patternTable(f){
	const rank = (p)=>(p.kind === '吉' ? 0 : 1);
	const all = f.patterns.slice().sort((a, b)=>rank(a) - rank(b));
	const make = (name, opts)=>table(['格局', '吉凶', '所在宫', '主'], all.map((p)=>[p.name, p.kind, p.at.length > 7 ? '八宫' : list(p.at.map(name)), p.text]), opts);
	return { ...make(gongName), en: [make((g)=>`${g}${GUA[g][0]}`, { widths: [22, 10, 13, 55] })] };
}
// 克应:干、门两格前面写明是谁加谁;八神加八门是歌诀,句中自带神与门的名字
export function keyingTable(f){
	const say = (a, b, v)=>(v ? (a && b ? `${a}加${b}：${v}` : v) : '');
	const d = (v)=>`${v || ''}`.replace(/门$/, '');
	const base = { 坎: '休', 艮: '生', 震: '伤', 巽: '杜', 离: '景', 坤: '死', 兑: '惊', 乾: '开' };
	const rows = ORDER.filter((g)=>f.cells[g] && Object.keys(f.cells[g].ke).length).map((g)=>{
		const c = f.cells[g];
		return [gongName(g), say(c.tian, c.di, c.ke['十干克应']), say(d(c.door), base[g], c.ke['八门克应']), say(d(c.door), c.tian, c.ke['奇仪主应']), quoteText(c.ke['八神加八门'] || ''), c.gua];
	});
	const heads = ['宫', '十干克应', '八门克应', '奇仪主应', '八神加八门', '演卦（门方）'];
	const no = (l)=>l.filter((x, i)=>i !== 4);
	// 英文歌诀一格十来行,单独成表
	return { ...trimTable(table(heads, rows, { widths: [7, 24, 19, 16, 22, 12] })), en: [subhead('八神加八门'), trimTable(table(['宫', '歌诀'], rows.map((r)=>[r[0], r[4]]))), subhead('干与门'), trimTable(table(no(heads), rows.map(no), { widths: [11, 29, 24, 21, 15] }))] };
}

// 用神:日时干、符使、六亲、职场共用一张表,各自落在哪一宫
export function yongTable(f, snap, of, pillars){
	const roleOf = {};
	const more = [];
	(snap.table(of('八门化气大阵')) || { rows: [] }).rows.forEach((r)=>{
		const m = `${r[0]}`.match(/^(日干|时干|生年干|意象)·(.+?)(?:\((.)\))?$/) || `${r[0]}`.match(/^(值符|值使)（(.+?)）(?:\((.)\))?$/);
		if(!m){ more.push([r[0], '', gongCell(guaOf(r[1])), harmCell(f, guaOf(r[1])), '', '']); return; }
		if(m[1] === '生年干' || m[1] === '意象'){ more.push([m[1], gz(m[3] || ''), gongCell(guaOf(r[1])) || r[1], harmCell(f, guaOf(r[1])), m[1] === '生年干' ? raw(m[2]) : m[2], '']); return; }
		roleOf[m[1]] = m[2];
	});
	const find = (l, i, gan)=>{ const x = l[i]; return x && x.gan === gan ? x : (l.find((y)=>y.gan === gan) || x || {}); };
	const stems = ['年干', '月干', '日干', '时干'].map((n, i)=>{
		const gan = `${pillars[i] || ''}`.charAt(0);
		const kin = find(f.kin, i, gan);
		const job = { 年干: 0, 月干: 1, 时干: 2 }[n];
		return { n, gan, g: kin.g || '', who: list([roleOf[n], kin.name]), job: job === undefined ? '' : (f.staff[job] || {}).name || '' };
	});
	const rows = [2, 3, 0, 1].map((i)=>stems[i]).filter((s)=>s.gan).map((s)=>[s.n, gz(s.gan), gongCell(s.g) || '未现', harmCell(f, s.g), s.who, s.job]);
	const fu = (n, g, job)=>[n, gz(g && f.cells[g] ? f.cells[g].tian : ''), gongCell(g), harmCell(f, g), roleOf[n] || '', job];
	rows.push(fu('值符', f.zhiFu, '一把手'), fu('值使', f.zhiShi, '二把手'));
	if(f.ganHe){ rows.splice(2, 0, ['干合', gz(f.ganHe.gan), gongCell(f.ganHe.g) || '未现', harmCell(f, f.ganHe.g), '配偶', '']); }
	const all = trimTable(table(['用神', '干', '落宫', '六害', '所主', '职场'], rows.concat(more)));
	return all.headers.length === 6 ? { ...all, en: [{ ...all, widths: [15, 7, 19, 27, 20, 12] }] } : all;
}
export function marksOf(f, pillars, horse){
	const out = {};
	const add = (g, n)=>{ if(g){ (out[g] = out[g] || []).push(n); } };
	['年干', '月干', '日干', '时干'].forEach((n, i)=>{ const gan = `${pillars[i] || ''}`.charAt(0); const hit = f.kin.find((x)=>x.gan === gan); if(hit){ add(hit.g, n); } });
	add(f.zhiFu, '值符'); add(f.zhiShi, '值使');
	if(horse && horse.g){ add(horse.g, horse.name); }
	return out;
}

// 财 / 事 / 情:各一张「用神 → 落宫」
const itemRows = (f, t)=>(t ? t.rows : []).map((r)=>[r[0], gongCell(guaOf(r[1])) || r[1], harmCell(f, guaOf(r[1]))]);
const lineOf = (snap, title, re)=>snap.lines(title).map((l)=>l.match(re)).filter(Boolean)[0] || null;
export function topicBlocks(f, snap, of, fullDoc){
	const T = ['用神', '落宫', '六害'];
	const money = itemRows(f, snap.table(of('财富七要')));
	const cai = lineOf(snap, of('财富七要'), /^干财:(.+)$/);
	placed(cai && cai[1]).forEach((x)=>money.push([join([x.name, gz(x.gan)], ' '), gongCell(x.g), harmCell(f, x.g)]));
	const month = lineOf(snap, of('财富七要'), /^月令:(.)\((.)\) (.*)$/);
	const work = itemRows(f, snap.table(of('事业七要')));
	const love = [];
	snap.lines(of('恋爱姻缘')).forEach((l)=>{
		const m = l.match(/^(干合·正缘|六合·人缘)（(.+?)）:(.?)(..宫|未现)$/);
		if(m){ love.push([`${m[1]}（${m[2]}）`, gongCell(guaOf(m[4])) || m[4], harmCell(f, guaOf(m[4]))]); return; }
		const q = l.match(/^三奇桃花:(.+)$/);
		if(q){ q[1].split(/\s+/).forEach((x)=>love.push([join(['三奇桃花', gz(x.charAt(0))], ' '), gongCell(guaOf(x)) || '未现', harmCell(f, guaOf(x))])); return; }
		const y = l.match(/^沐浴位:(.)\((.+?)\)$/);
		if(y){ love.push([join(['沐浴位', gz(y[1])], ' '), gongCell(guaOf(y[2])), harmCell(f, guaOf(y[2]))]); }
	});
	const trouble = lineOf(snap, of('恋爱姻缘'), /^情感不顺:(.+)$/);
	const cut = lineOf(snap, of('恋爱姻缘'), /^斩桃花（守正缘）：(.+)$/);
	const guGua = snap.lines(of('孤辰寡宿')).join('；').split('；').map((x)=>x.match(/^(孤辰|寡宿)\((.)\):于 (.)·(..) (.+)$/)).filter(Boolean);
	const tbl = (rows)=>trimTable(table(T, rows, { one: true }), [0, 1]);
	return [
		subhead('求财'), tbl(money), kvs([{ k: '月令', v: month ? join([gz(month[1]), month[3]], ' · ') : '' }]),
		subhead('事业'), tbl(work),
		subhead('婚恋'), tbl(love), kvs([
			{ k: '情感不顺', v: trouble ? list(trouble[1].split(/ (?=\S+：)/), ' ') : '' },
			...(fullDoc ? guGua.map((m)=>({ k: m[1], v: join([gz(m[2]), gongCell(m[3]), m[5]], ' · ') })) : []),
			{ k: '斩桃花', v: fullDoc && cut ? cut[1] : '' },
		]),
	];
}
// 行业取象:象落在哪一宫一并写上
export function tradeTable(f, snap, of){
	const pick = (title)=>{ const m = lineOf(snap, of(title), /^行业取象：(.+)$/); return m ? m[1].replace(/。$/, '').split('、').map((x)=>x.split('＝')).filter((x)=>x.length === 2) : []; };
	const all = pick('事业七要');
	pick('财富七要').forEach((x)=>{ if(!all.some((y)=>y[0] === x[0] || y[0].indexOf(x[0]) === 0)){ all.push(x); } });
	const where = (s)=>{
		const v = /^[休生伤杜景死惊开]$/.test(s) ? `${s}门` : s;
		return ORDER.filter((g)=>f.cells[g]).find((g)=>{ const c = f.cells[g]; return c.door === v || c.star === v || (v === '天内' && c.star === '天芮') || c.god === v || (v.length === 1 && c.tian === v); });
	};
	return all.length ? table(['行业', '取象', '落宫'], all.map(([a, b])=>{ const l = b.split('/'); const cell = (x)=>(new RegExp(`^${STEM}$`).test(x) ? gz(x) : (DOOR[x] || x)); return [a, list(l.map(cell), ' / '), list(l.map((x)=>gongName(where(x)) || '未现').filter((x, i, arr)=>arr.indexOf(x) === i), ' / ')]; })) : null;
}

// 化解:灭象、布阵、时机分列;同一条注意事项只写一次
const TOMB_RULE = '只可移、不可扔送（入墓乃机遇/三奇，不可丢）；若用对宫，该宫须无四害。';
export function remedyBlocks(snap, title){
	const t = snap.table(title);
	if(!t){ return []; }
	const notes = [];
	const NOTE_KEY = [[/^击刑/, '击刑'], [/^乾·西北/, '庚'], [/^入墓/, '入墓'], [/^空亡/, '空亡'], [/^龙\/蛇\/虎/, '替代物']];
	const rows = t.rows.map((r)=>{
		const [main, tail = ''] = `${r[3]}`.replace(/（只可移、不可扔送（.*?））/g, '（只可移）').split('｜');
		const m = main.match(/^(?:灭象：(.*?))?\s*(?:布阵：(.*?))?\s*时机:(.*)$/) || [];
		tail.split(/。\s*/).filter(Boolean).forEach((n)=>{
			const key = (NOTE_KEY.find(([re])=>re.test(n)) || [])[1] || '注意';
			// 「只可移、不可扔送」每行都带一遍,收进这一条;格子里只留「只可移」
			const sub = key === '替代物' ? n.replace(/^.*?：/, '').split('、') : [key === '入墓' && n.indexOf('不可扔送') > 0 ? TOMB_RULE : `${key === '空亡' ? n.replace(/^空亡(?=若)/, '') : n}。`];
			let hit = notes.find((x)=>x.k === key);
			if(!hit){ hit = { k: key, l: [] }; notes.push(hit); }
			sub.forEach((x)=>{ if(hit.l.indexOf(x) < 0){ hit.l.push(x); } });
		});
		const when = `${m[3] || ''}`.split(' 对宫').map((x, i)=>x.replace(/^本宫/, '').replace(/^/, i ? '对宫 ' : '本宫 ').replace(/·/g, '、').replace('/', ' ')).filter((x)=>/[\u4e00-\u9fff]日 \d/.test(x));
		return [gongCell(guaOf(r[0])), list(`${r[1]}`.split('+')), gz(r[2]), list(`${m[1] || ''}`.split(/(?:。|^)\s*(?=拆走|移走|找出)/).map((x)=>x.replace(/。$/, '')).filter(Boolean), '；'), list(`${m[2] || ''}`.split('；').filter(Boolean), '；'), list(when, '；')];
	});
	const remedy = trimTable(table(['宫', '六害', '天盘干', '灭象', '布阵', '时机'], rows, { widths: [9, 11, 6, 32, 27, 15] }));
	// 英文一格里字多,六栏挤在一行每行拉得很高:拆成「灭象」「布阵」两张
	const has = (i)=>rows.some((r)=>!isBlankCell(r[i]));
	const en = has(3) && has(4) ? [subhead('灭象'), table(['宫', '六害', '天盘干', '灭象'], rows.map((r)=>r.slice(0, 4)), { widths: [18, 17, 9, 56] }), subhead('布阵'), table(['宫', '布阵', '时机'], rows.filter((r)=>!isBlankCell(r[4])).map((r)=>[r[0], r[4], r[5]]), { widths: [18, 46, 36] })] : [remedy];
	return [{ ...remedy, en }, kvs(notes.map((x)=>({ k: x.k, v: x.k === '替代物' ? list(x.l) : list(x.l, ' ') })))];
}

// 神煞按支排:版面上一支一列,文字档一支一行
export function shenshaBlocks(pairs){
	const by = {};
	pairs.forEach(([n, v])=>`${v}`.split('').filter((z)=>ZHI.includes(z)).forEach((z)=>{ (by[z] = by[z] || []).push(n); }));
	const rest = pairs.filter(([, v])=>!`${v}`.split('').some((z)=>ZHI.includes(z)));
	const zs = ZHI.filter((z)=>by[z]);
	if(!zs.length){ return []; }
	return [
		inText(table(['支', '宫', '神煞'], zs.map((z)=>[gz(z), gongName(HOME[z]), list(by[z])]))),
		{ ...onPaper(table(['支'].concat(ZHI.map((z)=>gz(z))), [['宫'].concat(ZHI.map((z)=>HOME[z])), ['神煞'].concat(ZHI.map((z)=>list(by[z] || [], ' ')))], { variant: 'matrix', span: '12' })), en: [table(['支', '宫', '神煞'], zs.map((z)=>[gz(z), gongName(HOME[z]), list(by[z])]))] },
		kvs(rest.map(([n, v])=>({ k: n, v }))),
	];
}
const shenshaOf = (text)=>`${text || ''}`.split(/\s+/).map((x)=>x.split('-')).filter((x)=>x.length === 2);

// 选了才有的层(暗干、寄干、推演、十二建星、四柱空亡、报数……):取值留在图旁,取法说明放进口径
export function layerItems(items){
	const out = [];
	const rules = [];
	items.forEach(({ k, v })=>{
		if(/^推演 · /.test(k)){ const kind = k.replace(/^推演 · /, ''); v.split('；').forEach((x)=>{ const m = x.match(/^(\S+?) (.+)$/); if(m){ out.push({ k: m[1] === kind ? kind : m[1], v: m[2] }); } }); return; }
		if(k === '四柱空亡'){ out.push({ k, v: list(v.split('、').map((x)=>x.match(/^(.空)(.+)$/)).filter(Boolean).map((m)=>join([m[1], gz(m[2])], ' '))) }); return; }
		const star = k === '十二建星' && v.match(/^(.+?）)（(.+)）$/);
		if(star){ out.push({ k, v: list(star[1].split('、')) }); rules.push({ k, v: star[2] }); return; }
		const num = k === '阴盘起局' && v.match(/^报数 (\d+)，各位求和 (\d+)，除9\(余0作9\)定局数；用神宫 (\d+) 宫（(.)·(..)；(.+?)）。(.+)$/);
		if(num){
			out.push({ k: '报数', v: num[1] }, { k: '各位求和', v: num[2] }, { k: '用神宫', v: gongCell(num[4]) || `${num[3]} 宫` });
			rules.push({ k, v: `各位求和，除9(余0作9)定局数；${num[6]}。${num[7]}` });
			return;
		}
		if(k !== '暗干分布'){ out.push({ k, v }); }
	});
	return { items: out, rules };
}
export const hiddenStems = (v)=>{ const out = {}; `${v || ''}`.split('、').forEach((x)=>{ const m = x.match(/^([坎坤震巽中乾兑艮离])(.{1,2})$/); if(m){ out[m[1]] = m[2]; } }); return out; };
// 「巽4宫庚合乙、…」:天盘干各自的五合之干
export const pairStems = (v)=>{ const out = {}; `${v || ''}`.split('、').forEach((x)=>{ const m = x.match(/^(.)\d宫.合(.)$/); if(m){ out[m[1]] = m[2]; } }); return out; };
export const horseOf = (snap, title)=>{ const n = ['日马', '时马'].find((k)=>snap.kv(title, k)); if(!n){ return null; } const v = snap.kv(title, n); return v === '无' ? null : { name: n, zhi: v.charAt(0), g: guaOf(v) || HOME[v.charAt(0)] || '' }; };
export const strengthNote = (snap, title)=>{ const m = lineOf(snap, title, /^月令：(.+)$/); return m ? m[1] : ''; };
export const harmNote = (snap, title)=>{ const m = lineOf(snap, title, /^危害递减：(.+)$/); return m ? m[1] : ''; };
export const panKind = (snap, title)=>{ const m = lineOf(snap, title, /^盘型：(伏吟|反吟)局——(.+)$/); return m ? m[2] : ''; };

export const QIMEN_USED = ['起盘信息', '盘型', '全局速览', '盘面要素', '奇门演卦', '八宫详解', '八宫克应', '九宫方盘', '旺相休囚死·月令能量', '六害总览', '化解方案', '八门化气大阵', '用神分论', '财富七要', '事业七要', '恋爱姻缘', '孤辰寡宿'];

export function buildQimenDoc(snap, { level = 'curated' } = {}){
	if(snap.has(JINHAN)){ return buildJinhan(snap); }
	const fullDoc = level === 'full';
	const of = (t)=>t;
	const f = qimenFacts(snap, of);
	if(!f){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const type = (k)=>snap.kv('盘型', k);
	const look = (k)=>snap.kv('全局速览', k);
	const pillars = `${info('干支')}`.split(/\s+/).map((x)=>x.replace(/^[年月日时]/, '')).filter(Boolean);
	const horse = horseOf(snap, '盘面要素');
	const marks = marksOf(f, pillars, horse);
	const hourXun = xunOf(pillars[3]);
	const dayXun = xunOf(pillars[2]);
	const six = (name, x)=>(x ? join([name, gz(x.head), gz(SIX_YI[x.head.charAt(1)] || '')], ' ') : '');
	const styles = snap.lines('盘型')[0] || '';
	const pan = (styles.match(/（(.+)）/) || [])[1] || '';
	const jie = snap.lines('起盘信息').filter((l)=>/^\S+[前后]第\d+天$/.test(l))[0] || '';
	// 日空、时空并标时四个支连写,拆开注明
	const both = `${info('空亡')}`.length === 4;
	const kong = both ? list([join(['日空', gz(info('空亡').slice(0, 2))], ' '), join(['时空', gz(info('空亡').slice(2))], ' ')]) : join([gz(info('空亡')), type('空亡方式')].filter((x)=>!isBlankCell(x)), ' · ');
	const dingju = type('节气').replace(/[上中下]元$/, '');
	const count = (k)=>f.patterns.filter((p)=>p.kind === k).reduce((n, p)=>n + p.at.length, 0);
	const spread = look('六害分布');
	const head = infoHead(snap, { skip: ['直接时间', '计算基准', '农历', '干支', '空亡', '旬首'] }).concat([
		{ k: '农历', top: true, v: info('农历') },
		{ k: '四柱', v: join(pillars.map((x, i)=>({ k: 'gzu', v: x, u: '年月日时'.charAt(i) })), ' ') },
		{ k: '节气', v: join([jie, dingju && !jie.startsWith(dingju) ? `定局取${dingju}` : ''].filter(Boolean), ' · ') },
		{ k: '局', v: join([type('局数'), pan, type('定局法')].filter(Boolean), ' · ') },
		{ k: '盘类', v: look('盘类').replace(/（.*$/, '') },
		{ k: '值符', v: join([type('值符'), gongCell(f.zhiFu)].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '值使', v: join([type('值使'), gongCell(f.zhiShi)].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '旬首', v: list([six('时旬', hourXun), six('日旬', dayXun)].filter((x)=>!isBlankCell(x))) },
		{ k: '空亡', v: kong },
		{ k: horse ? horse.name : '日马', v: horse ? join([gz(horse.zhi), gongCell(horse.g)], ' · ') : '' },
		{ k: '成格', v: `吉格 ${count('吉')}、凶格 ${count('凶')}` },
		{ k: '六害', v: spread && spread !== '本局未现' ? list(spread.split('·').filter((x)=>!/0$/.test(x))) : spread },
		{ k: '伏吟反吟', v: panKind(snap, '六害总览') },
		{ k: '符使演卦', v: snap.kv('奇门演卦', '值符值使演卦') },
		{ k: '性别', v: type('命式') },
	]);
	const hidden = hiddenStems(type('暗干分布'));
	const plate = section('jiugong', 'chart', '九宫', plateTable(f, { marks, hidden, pair: fullDoc ? pairStems(snap.kv('盘面要素', '五合配干')) : {} }), { from: ['九宫方盘', '旺相休囚死·月令能量', '六害总览', '八宫详解', '盘面要素'] });
	const yong = section('yongshen', 'chart', '用神', yongTable(f, snap, of, pillars), { from: ['用神分论', '八门化气大阵', '事业七要'] });
	const isLayer = (x)=>/^(暗干|寄干|天禽|推演 · |十二建星|四柱空亡|刻序|阴盘起局)/.test(x.k);
	const layers = layerItems(snap.kvs('盘型').filter(isLayer));
	const layer = section('fuzhu', 'chart', '附加层', kvs(layers.items), { from: ['盘型'] });
	const pattern = section('geju', 'pattern', '成立的格局', patternTable(f), { from: ['八宫详解', '全局速览'] });
	const ke = section('keying', 'pattern', '八宫克应', keyingTable(f), { from: ['八宫详解', '八宫克应'] });
	const topics = section('zhuanti', 'detail', '求财、事业、婚恋', topicBlocks(f, snap, of, fullDoc), { from: ['财富七要', '事业七要', '恋爱姻缘', '孤辰寡宿'] });
	const trade = section('hangye', 'detail', '行业取象', tradeTable(f, snap, of), { level: 'full', from: ['财富七要', '事业七要'] });
	const shen = section('shensha', 'detail', '神煞', shenshaBlocks(shenshaOf(snap.kv('盘面要素', '神煞全量') || snap.kv('盘面要素', '神煞概览'))), { from: ['盘面要素'] });
	const remedy = section('huajie', 'detail', '化解', remedyBlocks(snap, '化解方案'), { level: 'full', from: ['化解方案'] });
	const shown = ['命式', '节气', '局数', '定局法', '空亡方式', '值符', '值使', '时间算法'];
	const basis = snap.kvs('盘型').filter((x)=>shown.indexOf(x.k) < 0 && !isLayer(x));
	const settings = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '时间', v: info('计算基准') || type('时间算法') },
		...basis.filter((x)=>fullDoc || !/^(移星|奇门封局|驿马方式)$/.test(x.k) || !/^(原宫|未封局|日马)$/.test(x.v)),
		{ k: '符头', v: fullDoc ? gz(snap.kv('盘面要素', '符头')) : '' },
		...layers.rules,
		{ k: '旺衰', v: strengthNote(snap, '旺相休囚死·月令能量') },
		{ k: '六害', v: harmNote(snap, '六害总览') },
		{ k: '天内', v: Object.keys(f.cells).some((g)=>f.cells[g].star === '天内') ? '即天芮。' : '' },
	]), { from: ['盘型', '起盘信息', '旺相休囚死·月令能量', '六害总览'] });
	return {
		key: 'qimen', tech: '奇门遁甲', title: '奇门遁甲', termNotes: true, head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [plate, yong, layer, pattern, ke, topics, shen, remedy, trade].concat(restSections(snap, QIMEN_USED), [settings]).filter(Boolean),
	};
}

// 古籍金函系日家:一段到底,八方一行一方
const JINHAN = '日家占方（古籍金函系）';
function buildJinhan(snap){
	const kv = (k)=>snap.kv(JINHAN, k);
	const rows = kv('八方星门').split('；').map((x)=>x.match(/^(.+?):(.+?)\((.)\)(.)门\((.)\)(.*)$/)).filter(Boolean).map((m)=>[m[1], m[2], m[3], DOOR[m[4]] || m[4], m[5], list(m[6].split('·').filter(Boolean))]);
	if(!rows.length){ return null; }
	const when = kv('日期').match(/^(\S+ ?[\d:]*)（(.+)）$/);
	const fang = inlinePairs(snap.lines(JINHAN).filter((l)=>/^喜神方：/.test(l))[0]);
	const star = layerItems(snap.kvs(JINHAN).filter((x)=>x.k === '十二建星'));
	const day = kv('日干支').match(/^(..)（(阴盘|阳盘)·(.+)）$/);
	const centre = kv('中宫星').match(/^(\S+?)（([吉凶平])）$/);
	// 「甲子天牢黑道。丙寅司命黄道。…大吉时为：寅、辰、巳、亥时。」一时一行
	const hours = [];
	kv('十二时辰黄黑道').split('。').forEach((x)=>{ const m = x.match(/^(..)(..)(黄道|黑道)(?:，(.+))?$/); if(m){ hours.push([m[1], m[2], m[3], list((m[4] || '').split('，').filter(Boolean))]); }else if(/^(贵人|截空|五不遇)$/.test(x) && hours.length){ hours[hours.length - 1][3] = x; } });
	const best = kv('大吉时').replace(/时$/, '').split('、').filter(Boolean);
	hours.forEach((r)=>{ r.push(best.indexOf(r[0].charAt(1)) >= 0 ? '大吉' : ''); r[0] = gz(r[0]); });
	return {
		key: 'qimen', tech: '奇门遁甲', title: '奇门遁甲', termNotes: true,
		head: [{ k: '时刻', top: true, v: raw(when ? when[1].replace(/:00$/, '') : kv('日期')) }, { k: '农历', top: true, v: when ? when[2] : '' }, { k: '日干支', v: day ? join([gz(day[1]), day[2]], ' · ') : '' }, { k: '中宫星', v: centre ? join([centre[1], centre[2]], ' · ') : kv('中宫星') }].concat(fang, star.items).filter((it)=>!isBlankCell(it.v)),
		sections: [
			section('bafang', 'chart', '八方星门', trimTable(table(['方位', '九星', '星吉凶', '八门', '门吉凶', '标记'], rows)), { from: [JINHAN] }),
			section('shike', 'chart', '十二时辰', hours.length ? trimTable(table(['时辰', '神', '黄黑道', '标记', '大吉时'], hours)) : null, { from: [JINHAN] }),
			section('koujing', 'glossary', '计算口径', kvs([{ k: '八门排法', v: kv('八门排法') }, { k: '阴阳盘', v: day ? day[3] : '' }, { k: '吉凶判则', v: kv('吉凶判则（书定）') }, ...star.rules]), { from: [JINHAN] }),
		].filter(Boolean),
	};
}
