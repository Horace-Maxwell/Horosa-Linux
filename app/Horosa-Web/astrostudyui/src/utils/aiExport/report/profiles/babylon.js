// 巴比伦占星 · 导出文档。没有宫位、相位、上升:七曜实位与吉凶、三法之「位」、历日与天象是主角,放第一页;
// 目标年、微黄道随后;数理星历与历书通则只进完整档。
import { raw, num, list, join, strong, mute, table, kvs, section, subhead, trimTable, isBlankCell } from '../cells';
import { fullName } from '../natalFacts';
import { restSections } from './kit';
import { asWritten, castHead, cut, signCell } from './judgeKit';

// 快照先过 babylonPunct(登记在 sets/election.js 的 read):标点一律全角,新旧存档同一套写法
const words = (v)=>`${v || ''}`;
const NATURE = ['大吉', '小吉', '可变', '小凶', '大凶'];
// 「Ayyaru(二月)22 日」整句交给词典:英文写日在前,日文写月名在前
const monthDay = (v)=>{ const m = `${v || ''}`.trim().match(/^(\S+?（\S+?月）)(\d+) ?日$/); return m ? `${m[1]}${m[2]} 日` : ''; };
// 圆括号外的「;」才分条
function split(s, sep){
	const out = [''];
	let deep = 0;
	`${s || ''}`.split('').forEach((c)=>{
		if(c === '(' || c === '（'){ deep += 1; }else if(c === ')' || c === '）'){ deep -= 1; }
		if(c === sep && deep <= 0){ out.push(''); }else{ out[out.length - 1] += c; }
	});
	return out.map((x)=>x.trim()).filter(Boolean);
}

export function buildBabylonDoc(snap0, { level = 'curated', extra = {} }){
	if(!snap0.has('七曜按宫') && !snap0.has('位三法')){ return null; }
	const fullDoc = level === 'full';
	const snap = asWritten(snap0);
	const L = (t)=>snap.lines(t);
	const first = (t, re)=>L(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const after = (t, k)=>{ const l = L(t).find((x)=>x.indexOf(`${k}：`) === 0); return l ? l.slice(k.length + 1).trim() : ''; };

	// ── 历日
	const I = '起盘信息';
	const setup = first(I, /^技法：(.+?)；坐标：(.+?)；派系：(.+?)；分至规范：(.+?)。$/);
	const era = after(I, '纪元');
	const born = first(I, /^出生历日（算术历）：(?:S\.E\.)?(\d+) ?年 (\S+?（\S+?）)(\d+) ?日；19 年周期第 (\d+) 年；该月(满|缺)（(\d+) 日）/);
	const dayKind = L('吉日历').map((l)=>l.match(/出生日：第 \d+ 日（(.+?)）/)).filter(Boolean)[0];
	const D = '分至天狼星';
	const season = first(D, /^该年图式方案（19 年周期）：春分 (.+?)；夏至 (.+?)；秋分 (.+?)；冬至 (.+?)。$/);
	const sirius = first(D, /^天狼星：偕日升 (\S+?（\S+?月）\d+ ?日|—)；偕日没 (\S+?（\S+?月）\d+ ?日|—)（(.+)）。$/);
	const moons = first(D, /^出生前最近满月：(\S+?)（月在(\S+?)）(?:，该日 NA（日出→月落）≈ ([\d.]+) UŠ)?；最近新月：([^，。]+)(?:，残月晨 KUR（月出→日出）≈ ([\d.]+) UŠ)?。$/);
	const eclipses = after(D, '出生邻近之食').replace(/。$/, '').split('；').map((x)=>x.match(/^(\S+) (日食|月食)(?:·(.+?))?(?:（食分 ([\d.]+) 指）)?（(生前|生后)）$/)).filter(Boolean);
	const calendar = section('liri', 'now', '出生历日与天象', kvs([
		{ k: '历日', v: born[2] ? join([era || raw(`S.E.${born[1]}`), monthDay(`${born[2]}${born[3]} 日`)], ' · ') : '', hint: born[6] ? join([born[5] === '满' ? '大月' : '小月', `${born[6]} 日`], ' ') : '' },
		{ k: '月相所示', v: dayKind ? dayKind[1] : '' },
		{ k: '周期年', v: born[4] ? join([num(born[4]), raw('/ 19')], ' ') : '' },
		{ k: '最近满月', v: moons[1] ? raw(moons[1]) : '', hint: moons[1] ? join([join(['月在', signCell(moons[2])], ' '), moons[3] ? join(['NA 日出至月落', raw(`${moons[3]} UŠ`)], ' ') : ''], ' · ') : '' },
		{ k: '最近新月', v: moons[4] && moons[4] !== '—' ? raw(moons[4]) : '', hint: moons[5] ? join(['KUR 月出至日出', raw(`${moons[5]} UŠ`)], ' ') : '' },
		{ k: '邻近之食', v: list(eclipses.map((m)=>join([raw(m[1]), join([m[2], m[3]], ' '), m[4] ? `食分 ${m[4]} 指` : '', m[5]], ' · ')), '；') },
		{ k: '分至', v: list([['春分', season[1]], ['夏至', season[2]], ['秋分', season[3]], ['冬至', season[4]]].map(([k, v])=>(v && v !== '—' ? join([k, monthDay(v)], ' ') : '')), '；') },
		{ k: '天狼星', v: list([['偕日升', sirius[1]], ['偕日没', sirius[2]]].map(([k, v])=>(v && v !== '—' ? join([k, monthDay(v)], ' ') : '')), '；') },
	]), { from: [I, D, '吉日历'], lead: true });

	// ── 七曜:位置、宫名、吉凶、所行之道并一张
	const S = '天象实算';
	const paths = {};
	after(S, '七曜所行之道（赤纬 ±17° 内为 Anu 道）').split('；').forEach((x)=>{ const m = x.match(/^(.) (\S+) (\S+ 道（.）) 距道界 ([\d.]+)°$/); if(m){ paths[fullName(m[1])] = m; } });
	const gods = {};
	L('行星神性').forEach((l)=>{ const m = l.match(/^(\S+?)：(.+?)(?:（圣数 (\d+)）)? · (\S+) · (.*)$/); if(m){ gods[fullName(m[1])] = m; } });
	const rows = L('七曜按宫').map((l)=>l.match(/^(\S+?)：(\S+) (\S+?)\((.+)\)；([^；]+?)(?:；(.+))?$/)).filter(Boolean).map((m)=>({ n: fullName(m[1]), sign: m[2], pos: m[3], cune: m[4], nature: m[5], marks: m[6] ? m[6].split('；') : [] }));
	const planets = section('qiyao', 'chart', '七曜所在', trimTable(table(['星', '位置', '楔文宫名', '吉凶', '状态', '所行之道', '赤纬', '距道界'], rows.map((r)=>{
		const p = paths[r.n] || [];
		return [strong(r.n), join([signCell(r.sign), raw(r.pos)], ' '), raw(r.cune), /^大/.test(r.nature) ? strong(r.nature) : r.nature, list(r.marks), p[3] || '', p[2] ? raw(p[2]) : '', p[4] ? raw(`${p[4]}°`) : ''];
	}), { aligns: ['left', 'left', 'left', 'left', 'left', 'left', 'right', 'right'] })), { from: ['七曜按宫', S], lead: true });
	const divine = section('shenxing', 'pattern', '行星之神', trimTable(table(['星', '神', '圣数', '所主'], (rows.length ? rows.map((r)=>r.n) : Object.keys(gods)).filter((n)=>gods[n]).map((n)=>{ const g = gods[n]; return [n, raw(g[2]), g[3] ? num(g[3]) : '', words(g[5])]; }), { aligns: ['left', 'left', 'right'] })), { from: ['行星神性'] });

	// ── 位三法
	const W = '位三法';
	const w1 = first(W, /^① 近生分至月三分主：(\S+?)（组 (.+?)）。$/);
	const w2 = first(W, /^② 行星实宫三分：(.+?)。$/);
	const w3 = first(W, /^③ 生日日段主：第 (\S+) 日 → (\S+?)星?段。$/);
	const own = w2[1] && !/^本盘无/.test(w2[1]) ? w2[1].split('——') : null;
	const land = L('行星神性').map((l)=>l.match(/^出生月所主之国（月食地理）：(.+?)(?:（([东南西北])方）)?。$/)).filter(Boolean)[0];
	const nature = (n)=>{ const r = rows.find((x)=>x.n === n); return r ? r.nature : ''; };
	const place = section('wei', 'now', '「位」三法', kvs([
		{ k: '近生分至月三分主', v: w1[1] && w1[1] !== '—' ? list(w1[1].split(/[和+]/).map((x)=>join([strong(fullName(x)), nature(fullName(x))], ' · '))) : '', hint: w1[2] ? list(w1[2].split('–').map((x)=>signCell(x === '狮' ? '狮子' : (x === '水' ? '水瓶' : x)))) : '' },
		{ k: '行星居本三分', v: own ? list(own[0].split('、').map((x)=>strong(fullName(x)))) : (w2[1] ? '无' : ''), hint: own ? own[1] : '' },
		{ k: '生日日段主', v: w3[2] && w3[2] !== '—' ? join([strong(fullName(w3[2])), nature(fullName(w3[2]))], ' · ') : '', hint: w3[1] ? { k: 'nth', v: Number(w3[1]), u: '日' } : '' },
		{ k: '出生月所主之国', v: land ? join([land[1], land[2] && land[1].indexOf(`${land[2]}方`) < 0 ? `${land[2]}方` : ''], ' · ') : '' },
		{ k: '七曜吉凶', v: list(NATURE.map((k)=>{ const l = rows.filter((r)=>r.nature.split('/')[0] === k).map((r)=>r.n); return l.length ? join([k, list(l)], ' ') : ''; }), '；') },
	]), { from: [W, '行星神性', '七曜按宫'], lead: true });

	// ── 周期现象、星钟
	const phen = (L(S).find((l)=>/^周期现象/.test(l)) || '').replace(/^周期现象（.+?）：(?=. )/, '');
	const events = split(phen, '；').map((x)=>x.match(/^(.) (.+?)，前 (.+?)，后 (.+)$/)).filter(Boolean);
	const event = (v)=>{ const m = `${v}`.match(/^(.+?)(（高纬推迟）)? (-?\d+-\d+-\d+)$/); return m ? [m[2] ? join([m[1], mute('高纬推迟')], ' ') : m[1], raw(m[3])] : ['', '']; };
	const cycles = section('xianxiang', 'timeline', '出生前后的见伏留合', trimTable(table(['星', '出生时', '自', '前一现象', '日期', '后一现象', '日期', '附注'], events.map((m)=>{
		const v = m[2].match(/^出生时(可见|不可见)（自 (-?\d+-\d+-\d+ \d+:\d+)(；.+?)?）(?:；(.+))?$/);
		return [fullName(m[1]), v ? strong(v[1]) : m[2], v ? raw(v[2]) : '', ...event(m[3]), ...event(m[4]), v ? list([v[3] ? v[3].slice(1) : '', v[4]], '；') : ''];
	}))), { from: [S] });
	const clock = first(S, /^ziqpu 星钟：最近过中天 (?:(.+?)（(.+?)）已过 (.+?\))|—)；下一颗 (?:(.+?)（(.+?)）还有 (.+?\))，约 (.+)|—)/);
	const STAR = (v)=>(v === '双子' ? '双子之星' : v);          // 与双子座分开
	const span = (v)=>{ const m = `${v}`.match(/^(\d+) bēru (\d+) UŠ\((\d+)h(\d+)m\)$/); return m ? raw(`${m[1]} bēru ${m[2]} UŠ (${m[3]}:${m[4]})`) : raw(v); };
	const ziqpu = section('xingzhong', 'chart', 'ziqpu 星钟', kvs([
		{ k: '刚过中天', v: clock[1] ? join([STAR(clock[1]), raw(clock[2])], ' ') : '', hint: clock[3] ? span(clock[3]) : '' },
		{ k: '将过中天', v: clock[4] ? join([STAR(clock[4]), raw(clock[5])], ' ') : '', hint: clock[6] ? join([span(clock[6]), raw(clock[7])], ' · ') : '' },
	]), { from: [S] });

	// ── 目标年:周期、档案年与实算差并一张
	const Y = '年历预测';
	const goal = {};
	((snap.table(Y) || { rows: [] }).rows).forEach((r)=>{ goal[fullName(r[0])] = r; });
	const files = {};
	const fileLine = L(Y).find((l)=>/^本盘目标年取数/.test(l)) || '';
	fileLine.replace(/^.+?）：/, '').split('；').forEach((x)=>{ const m = x.match(/^(\S+) ← (.+?) 年之档案$/); if(m){ files[fullName(m[1])] = m[2].split(' 与 ').map((y)=>y.trim()); } });
	const seYear = Number((fileLine.match(/S\.E\.(\d+)/) || [])[1]);
	const gone = after(S, '目标年取数').split('；').map((x)=>x.match(/^(.) −(\d+) (年|月)（(.+?)）黄经差 (-?[\d.]+)° 距日差 (-?[\d.]+)°$/)).filter(Boolean).map((m)=>({ n: fullName(m[1]), back: Number(m[2]), unit: m[3], date: m[4], dl: m[5], de: m[6] }));
	const goalRows = [];
	['月亮', '水星', '金星', '火星', '木星', '土星'].forEach((n)=>{
		const g = goal[n];
		const calc = gone.filter((x)=>x.n === n);
		const years = g ? `${g[1]}`.split(' / ').map(Number) : [];
		const all = calc.length ? calc : years.map((y)=>({ n, back: y, unit: '年' }));
		all.forEach((c, i)=>{
			const y = c.unit === '月' ? 18 : c.back;
			const f = (files[n] || []).find((x)=>x === `S.E.${seYear - y}`) || '';
			goalRows.push([i ? '' : strong(n), c.unit === '月' ? `${c.back} 个月` : `${c.back} 年`, f ? raw(f) : '', c.date ? raw(c.date) : '', c.dl ? raw(`${c.dl}°`) : '', c.de ? raw(`${c.de}°`) : '', !i && g && g[2] !== '—' ? raw(g[2]) : '', !i && g ? words(g[3].replace(/^= ?/, '')) : '']);
		});
	});
	const target = section('mubiao', 'relation', '目标年取数', trimTable(table(['星', '回推', '档案年', '对应日', '黄经差', '距日差', '±1 日精度', '周期要点'], goalRows, { aligns: ['left', 'right', 'left', 'left', 'right', 'right', 'right', 'left'] })), { from: [Y, S] });

	// ── 微黄道
	const M = '微黄道';
	const micro = section('weihuangdao', 'relation', '微黄道', table(['点', '位置', '×12 微宫', '×13 图式月位', '×277 历日'], L(M).map((l)=>l.match(/^(\S+?)：(.+?) → ×12 微宫 (\S+?)；×13 图式月位 (.+?)；×277 历日 第(\d+)月第(\d+)日。$/)).filter(Boolean).map((m)=>{ const p = (v)=>{ const x = v.match(/^(\S+) (\S+)$/); return x ? join([signCell(x[1]), raw(x[2])], ' ') : v; }; return [fullName(m[1]), p(m[2]), signCell(m[3]), p(m[4]), `第${m[5]}月第${m[6]}日`]; })), { from: [M] });

	// ── 数理星历
	const E = '数理星历';
	const blocks = [];
	snap.tables(E).forEach((t)=>{
		const m = t.sub.replace(/˚/g, '°').match(/^(\S+?)（(.+?)）(?:；周期 Π=(\d+) 现象·Z=(\d+) 黄道回·Y=(\d+) 年；均会合弧 (.+?)\(=([\d.]+)°\))?(?:；日期常数 c=(\S+) tithi·整月基数 (\d+) 月)?$/) || [];
		const moon = /^月亮多列/.test(t.sub);
		blocks.push(subhead(moon ? '月亮星历（逐朔望）' : (m[1] || t.sub)));
		if(!moon){ blocks.push(kvs([{ k: '算法', v: m[2] ? list(m[2].split('·')) : '' }, { k: '周期', v: m[3] ? raw(`Π = ${m[3]}, Z = ${m[4]}, Y = ${m[5]}`) : '' }, { k: '均会合弧', v: m[6] ? raw(m[6].replace(/˚/g, '°')) : '', hint: m[7] ? raw(`${m[7]}°`) : '' }, { k: '日期常数 c', v: m[8] ? raw(`${m[8]} tithi`) : '', hint: m[9] && m[9] !== '0' ? `另加 ${m[9]} 个整月` : '' }])); }
		const heads = moon ? ['行', 'Φ', '太阳黄经 B', '太阳月速', '昼长 C', 'C′', '月速 F'] : ['次', '黄经', '宫位', '会合弧', '间隔（月 + tithi）'];
		blocks.push(table(heads, t.rows.map((r)=>r.map((c, i)=>{
			if((moon && i === 2) || (!moon && i === 2)){ const x = `${c}`.match(/^(\S+) (\S+)$/); return x ? join([signCell(x[1]), raw(x[2])], ' ') : c; }
			const gap = `${c}`.match(/^(\d+) 月 \+ (\S+) t$/);
			if(gap){ return raw(`${gap[1]} + ${gap[2]}`); }
			return c === '—' ? '' : raw(c);
		})), { aligns: moon ? ['right', 'right', 'left', 'right', 'right', 'right', 'right'] : ['right', 'right', 'left', 'right', 'right'] }));
	});
	const ephem = section('shulixingli', 'detail', '数理星历', blocks, { from: [E], level: 'full' });

	// ── 历书通则
	const H = '吉日历';
	const order = after(H, '十二月序').split('；');
	const book = section('lishu', 'source', '历书与吉日通则', [
		table(['次', '月名'], (order[0] || '').split(' ').map((x)=>x.match(/^(\d+)·(\S+)$/)).filter(Boolean).map((m)=>(born[2] && born[2].indexOf(m[2]) === 0 ? [strong(num(m[1])), strong(raw(m[2]))] : [num(m[1]), raw(m[2])])), { aligns: ['right', 'left'] }),
		kvs([
			{ k: '置闰', v: list(order.slice(1).map((x)=>words(cut(x)).replace(/闰：周期/, '闰，周期')), '；') },
			{ k: '月之起讫', v: words((first(H, /^出生月：.+?日(?:（.+?）)?。(月始于.+)。$/)[1] || '')) },
			...L(H).map((l)=>l.match(/^(月宜忌汇编|逐日吉凶历|诞生月吉凶|医疗吉日链)(?:（.+?）)?：(.+)$/)).filter(Boolean).map((m)=>({ k: m[1], v: words(m[2].replace(/^逐日吉凶历：/, '').replace(/（逐日全年表未.+）$/, '')).replace(/。；/g, '；') })),
		]),
	], { from: [H], level: 'full' });
	const six = after(Y, 'Lunar Six（朔望六时距，单位 UŠ）');
	const sixNote = (six.match(/（单位 UŠ。(.+)）$/) || [])[1] || '';
	const saros = after(Y, '月与食（Saros）');
	const lunar = section('shuowang', 'source', '朔望六时距与食', [
		table(['时距', '时节', '起讫'], split(six.replace(/（单位 UŠ。.+）$/, ''), '；').map((x)=>x.match(/^(\S+?)（(新月|满月)）：(.+)$/)).filter(Boolean).map((m)=>[raw(m[1]), m[2], m[3]])),
		kvs([{ k: '用法', v: words(sixNote) }, { k: 'Saros', v: words(saros).replace(/。$/, '') }, { k: '目标年法', v: (first(Y, /^（目标年周期法：(.+)）$/)[1] || '') }]),
	], { from: [Y], level: 'full' });

	const variant = first(M, /^十二分变体：(.+?)；(微段.+)。$/);
	const calibre = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '体系', v: setup[1] || '' }, { k: '坐标', v: setup[2] || '' }, { k: '派系', v: setup[3] || '' }, { k: '分至规范', v: setup[4] || '' },
		{ k: '解读所凭', v: L(I).some((l)=>/^本体系无十二宫位/.test(l)) ? '无十二宫、无相位、无上升；凭「位」与行星神性断吉凶' : '' },
		{ k: '十二分', v: variant[1] || '', hint: words(variant[2]) },
		...(fullDoc ? [
			{ k: '历日', v: '算术历，与逐月观测的实历可差一两日' }, { k: '「位」', v: L(W).some((l)=>/^「位」为/.test(l)) ? '三分加日段，不是希腊宫位；楔文旺位只给宫，度数是希腊人加的' : '' },
			{ k: '天狼星', v: words(sirius[3]) }, { k: '数理星历', v: words(first(E, /^（(.+?)。月亮多列.+）$/)[1]) },
			{ k: '所行之道', v: Object.keys(paths).length ? '赤纬正负十七度之内为 Anu 道，以北 Enlil 道，以南 Ea 道' : '' },
		] : []),
	]), { from: [I, M] });

	const used = [I, '七曜按宫', D, W, '行星神性', M, E, H, Y, S];
	return {
		key: 'babylon', tech: '巴比伦占星', title: '巴比伦星盘',
		head: castHead(extra).concat([{ k: '纪元', v: era }, { k: '坐标', v: setup[2] ? '恒星黄道（毕宿锚）' : '' }, { k: '派系', v: setup[3] || '' }]).filter((it)=>!isBlankCell(it.v)),
		sections: [place, planets, calendar, cycles, divine, target, micro, ziqpu, ephem, lunar, book, ...restSections(snap, used), calibre].filter(Boolean),
	};
}
