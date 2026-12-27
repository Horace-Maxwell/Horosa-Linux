// 西方择日盘 · 导出文档。第一页:总评、用事宜忌、红线、征象星;其后分项评分、月亮、考量;
// 尊贵、点位、交映这些全表与口径放后。
import { raw, num, list, join, strong, table, kvs, bullets, para, section, trimTable, isBlankCell } from '../cells';
import { restSections } from './kit';
import { asWritten, castHead, cut, itemsOf, signCell, signed, splitTop, PLANETS } from './judgeKit';

const STAR = PLANETS.join('|');
const ASPECT = { 0: '合相', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
const NAMES_ZH = { Cancer: '巨蟹', Taurus: '金牛', Pisces: '双鱼', Capricorn: '摩羯', Saturn: '土星' };
const LEVEL = { critical: '必避', high: '重', medium: '中', low: '轻', info: '仅注记' };
// 快照现在写页面徽标上的词,存下来的旧快照写的是代号
const LEVEL_KEY = { '严重·红线': 'critical', 较重: 'high', 中等: 'medium', 轻微: 'low', 注记: 'info' };
const ORDER = ['critical', 'high', 'medium', 'low', 'info'];

// 「北落师门 升 与 土星 升 交映（差 0.2 分钟）——改变/不定/…（不安定性强，最好不用）」
function readParans(bits){
	const rows = [];
	const warn = '凶星交映日/月/用事星须防';
	bits.forEach((x)=>{
		const m = x.match(/^(.+?) (升|落|中天|天底) 与 (\S+) (升|落|中天|天底) 交映（差 ([\d.]+) 分钟）——(.+)$/);
		if(m){
			const n = m[6].match(/^(.+?)（((?:[^（）]|（[^（）]*）)*)）$/);
			rows.push([m[1], m[2], m[3], m[4], raw(m[5]), n ? n[1] : m[6], n ? n[2] : '']);
			return;
		}
		// 上一颗的附言被「；」隔开了
		const more = x.match(/^凶星交映日\/月\/用事星须防(?:（(.+)）)?$/);
		if(more && rows.length){ const r = rows[rows.length - 1]; r[6] = join([warn, more[1] || r[6]].filter(Boolean), '；'); return; }
		rows.push([x, '', '', '', '', '', '']);
	});
	return rows;
}

export function buildElectionDoc(snap0, { level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	if(!snap0.has('总评') || !snap0.has('分项')){ return null; }
	const snap = asWritten(snap0);
	const lines = (t)=>snap.lines(t);
	const line = (t, re)=>lines(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const topicName = snap.kv('起盘信息', '用事类型');

	// ── 分项:标题 → { 分, 各条 }
	const parts = ((snap.table('分项') || { rows: [] }).rows).map((r)=>({ title: r[0], score: `${r[1]}`.replace(/\/100$/, ''), bits: r[2] === '—' ? [] : splitTop(r[2]).map(cut) }));
	const part = (re)=>parts.find((p)=>re.test(p.title)) || { bits: [] };
	const used = new Set();
	const take = (re)=>{ const p = part(re); if(p.title){ used.add(p.title); } return p.bits; };

	// ── 总评
	const score = line('总评', /^(\d+)\/100\s+(.+)$/);
	const cost = lines('总评').map((l)=>l.match(/^.+?择日：.+?（\d+ 分）。(主要代价|命中红线)：(.+?)。?$/)).filter(Boolean)[0];
	const met = line('用事专属', /^（满足 (\d+)\/(\d+)）$/);
	const verdict = line('择前考量', /^可判性：(.+?)（命中 (\d+) 条）$/);
	const hour = take(/^行星时/);
	const now = hour.map((x)=>x.match(/^现值 (\S+) 之时、(\S+) 之日$/)).filter(Boolean)[0] || [];
	const winner = line('尊贵强弱', /^胜利星：(.+?)（(\d+) 分·(.)命点）/);
	const advice = itemsOf(snap, '建议').map(cut);
	const overview = section('zongping', 'now', '总评', kvs([
		{ k: '评分', v: score[1] ? join([strong(raw(`${score[1]}/100`)), strong(score[2])], ' ') : '' },
		{ k: cost ? cost[1] : '', v: cost ? list(cost[2].split('、')) : '' },
		{ k: '用事宜忌', v: met[1] ? join(['满足', raw(`${met[1]}/${met[2]}`)], ' ') : '' },
		{ k: '可判性', v: verdict[1] || '', hint: verdict[2] ? `命中 ${verdict[2]} 条考量` : '' },
		{ k: '胜利星', v: winner[1] ? list(winner[1].split('、')) : '', hint: winner[2] ? `${winner[2]} 分` : '' },
		{ k: '行星时', v: now[1] ? join([`${now[1]}时`, `${now[2]}日`], ' · ') : '' },
		{ k: '以何时为准', v: cut(snap.kv('起盘信息', '起盘时刻')) },
		{ k: '建议', v: join(advice, '；') },
	], { variant: 'now', span: '5,6' }), { from: ['总评', '建议', '起盘信息'], lead: true });

	// ── 宜忌、红线
	const pack = itemsOf(snap, '用事专属').map((l)=>l.match(/^([✓✗]) (宜|忌)：(.+)$/)).filter(Boolean);
	const packRow = (m)=>{ const w = m[3].match(/^([^（）]+)（([^（）]+)）$/); const row = [m[2], w ? w[1] : m[3], w ? w[2] : '', m[1] === '✓' ? '符合' : '不符']; return m[1] === '✗' ? row.map((c)=>(isBlankCell(c) ? '' : strong(c))) : row; };
	// 要旨里夹着英文座名星名,换成中文;「不写人名」那半句是写作时的自注,不进报告
	const notes = lines('用事专属').filter((l)=>/^注：/.test(l)).map((l)=>cut(l.replace(/^注：/, '').replace(/^要旨：/, '').replace(/。?注：示例.*$/, '').replace(/^之诫|；之诫/, (x)=>x.replace('之诫', '诫')).replace(/对沖/g, '对冲').replace(/戒：/, '诫：').replace(/室女/g, '处女').replace(/ Transits /, '行运').replace(/命宫尤 Taurus /, '命宫尤以金牛').replace(/ ?(Cancer|Taurus|Pisces|Capricorn|Saturn) ?/g, (a, w)=>NAMES_ZH[w])));
	const fit = section('yiji', 'now', '用事宜忌', [
		trimTable(table(['宜忌', '条件', '取义', '合否'], pack.map(packRow))),
		kvs(notes.map((x)=>({ k: '要旨', v: x }))),
	], { from: ['用事专属'], lead: true });
	const flags = itemsOf(snap, '红线').map((l)=>l.match(/^\[([^\]]+)\] (.+)$/)).filter(Boolean).map((m)=>[m[0], LEVEL_KEY[m[1]] || m[1], m[2]]).sort((a, b)=>ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]));
	const flagRow = (m)=>{ const row = [LEVEL[m[1]] || m[1], cut(m[2])]; return ['critical', 'high'].includes(m[1]) ? row.map((c)=>strong(c)) : row; };
	const red = section('hongxian', 'now', '红线', flags.length ? table(['轻重', '事项'], flags.map(flagRow)) : para(lines('红线')[0] || ''), { from: ['红线'], lead: true });

	// ── 尊贵:点阵改成一列文字
	const tabs = snap.tables('尊贵强弱');
	const dignity = tabs.find((t)=>t.headers.includes('本质小计'));
	const NAMES = ['庙', '旺', '三分', '界', '面', '陷', '弱', '外来'];
	const digOf = {};
	(dignity ? dignity.rows : []).forEach((r)=>{ digOf[r[0]] = { pos: signCell(r[1]), why: NAMES.map((n, i)=>{ const v = `${r[i + 2] || ''}`.trim(); return v ? (v === '共' ? '共治三分' : n) : ''; }).filter(Boolean), ess: r[10], acc: r[11] }; });
	const dig = section('zungui', 'chart', '尊贵强弱', [
		trimTable(table(['星', '位置', '本质尊贵', '本质', '偶然'], Object.keys(digOf).map((n)=>[n, digOf[n].pos, list(digOf[n].why), signed(digOf[n].ess), digOf[n].acc === '—' ? '' : signed(digOf[n].acc)]), { aligns: ['left', 'left', 'left', 'right', 'right'] })),
	], { from: ['尊贵强弱'] });

	// ── 征象星:命主、自然征象、宫主、胜利星、时主日主,一星一行
	const roles = {};
	const role = (star, name, state)=>{ if(!star){ return; } const r = roles[star] = roles[star] || { names: [], states: [] }; if(name && !r.names.includes(name)){ r.names.push(name); } if(state && !r.states.includes(state)){ r.states.push(state); } };
	take(/^命主星/).forEach((x)=>{ const m = x.match(new RegExp(`^命主星 (${STAR}) (.+)$`)); if(m){ role(m[1], '命主星', m[2]); return; } const lordStar = Object.keys(roles).find((s)=>roles[s].names.includes('命主星')); role(lordStar || '', '', x.replace(/^命主星/, '')); });
	take(/^征象星/).forEach((x)=>{ const m = x.match(new RegExp(`^(自然征象星|(\\d+)宫主) (${STAR}) (.+)$`)); if(m){ role(m[3], m[2] ? `${m[2]} 宫主` : m[1], m[4]); } });
	hour.forEach((x)=>{ const a = x.match(new RegExp(`^(时主|值日星|用事星|凶星) (${STAR}) (.+)$`)); if(a){ role(a[2], a[1] === '时主' ? '时主' : (a[1] === '值日星' ? '日主星' : ''), ['时主', '值日星'].includes(a[1]) ? a[3] : cut(x.replace(new RegExp(` (${STAR}) `), ' '))); } });
	if(now[1]){ role(now[1], '时主'); role(now[2], '日主星'); }
	const win = take(/^胜利星/);
	(winner[1] || '').split('、').filter(Boolean).forEach((s)=>{ const w = win.map((x)=>x.match(new RegExp(`^胜利星 ${s} (.+)$`))).filter(Boolean); role(s, '胜利星', w[0] ? w[0][1] : ''); w.slice(1).forEach((m)=>role(s, '', m[1])); });
	const theme = hour.map((x)=>x.match(/^此时主题：(.+)$/)).filter(Boolean)[0];
	const sig = section('zhengxiang', 'chart', '征象星', [trimTable(table(['星', '职', '位置', '本质', '偶然', '状态'], PLANETS.filter((n)=>roles[n] && roles[n].names.length).map((n)=>{ const d = digOf[n] || {}; return [strong(n), list(roles[n].names, ' · '), d.pos || '', signed(d.ess), d.acc === '—' ? '' : signed(d.acc), list(roles[n].states.map((x)=>x.replace(/\(([+-]\d+)\)$/, '（$1）')))]; }), { aligns: ['left', 'left', 'left', 'right', 'right'] })), fullDoc && theme ? kvs([{ k: '此时主题', v: list(theme[1].split(/ \/ |\//).map((x)=>x.trim())) }]) : null], { from: ['分项', '尊贵强弱'], lead: true });

	// ── 月亮:机制、月宿、应期
	const mech = take(/^月相机制/);
	const mansion = take(/^月宿/);
	const m28 = (mansion.map((x)=>x.match(/^月在第 (\d+) 宿 (.+?)（(.+?)）：(.+?)。用途：(.+)$/)).filter(Boolean)[0]) || [];
	const useful = mansion.filter((x)=>!/^月在第/.test(x) && !/^(本宿|月增光|月亏光)/.test(x));
	const judge28 = mansion.filter((x)=>/^(本宿|月增光|月亏光)/.test(x));
	const moonTab = (snap.table('应期') || { rows: [] }).rows.map((r)=>{ const a = `${r[0]}`.match(/(\d+)°/); return [a ? (ASPECT[a[1]] || raw(`${a[1]}°`)) : r[0], r[1], raw(`${r[2]}`.replace(/^误差 /, '').replace(/，.*$/, ''))]; });
	const moon = section('yueliang', 'relation', '月亮', [
		table(['月亮将成的相位', '星', '误差'], moonTab, { aligns: ['left', 'left', 'right'] }),
		moonTab.length ? null : para(cut(lines('应期')[0] || '')),
		bullets(mech),
		kvs([
			{ k: '月宿', v: m28[1] ? join([{ k: 'nth', v: Number(m28[1]), u: '宿' }, raw(m28[2])], ' · ') : '', hint: m28[3] || '' },
			{ k: '宿性', v: m28[4] || '' },
			{ k: '用途', v: m28[5] ? [m28[5]].concat(useful).join('；') : '' },
			{ k: '于本用事', v: join(judge28, '；') },
		]),
	], { from: ['应期', '分项'] });

	// ── 恒星交映、吉凶化
	const parans = readParans(take(/^恒星交映/));
	const paranSec = section('jiaoying', 'detail', '恒星交映', trimTable(table(['恒星', '恒星在', '星', '星在', '相差分钟', '含义', '用事取舍'], fullDoc ? parans : parans.slice(0, 6), { aligns: ['left', 'left', 'left', 'left', 'right'] })), { from: ['分项'] });
	const affect = take(/^吉化/).map((x)=>{
		const S = `(${STAR})`;
		let m = x.match(new RegExp(`^${S} 自优位(四分凌制|三分投光) ${S}(?:（.+?）)?——(.+)$`));
		if(m){ return [m[4].startsWith('凶') ? '凶化' : '吉化', m[1], `优位${m[2]}`, m[3], m[4].replace(/^(吉化|凶化)/, '')]; }
		m = x.match(new RegExp(`^${S} 与其定位星 ${S} 互处背离（第 (\\d+) 座，无法相见相助）$`));
		if(m){ return ['背离', m[1], '与定位星不相见', m[2], `相距第 ${m[3]} 座`]; }
		return ['', '', cut(x), '', ''];
	});
	const affectSec = section('jixiong', 'relation', '吉化与凶化', trimTable(table(['吉凶', '星', '关系', '对方', '轻重'], affect)), { from: ['分项'] });

	// ── 点位:分项里只有「谁拱谁刑」是表里没有的
	const lotAsp = {};
	let lotName = '';
	take(/^阿拉伯点/).forEach((x)=>{ const m = x.match(/^(.+?) 落 .+?宫(?:（定位星 .+?）)?$/); if(m){ lotName = m[1]; return; } if(/^受/.test(x) && lotName){ lotAsp[lotName] = (lotAsp[lotName] || []).concat(x); } });
	const lotRows = (snap.table('阿拉伯点') || { rows: [] }).rows.map((r)=>{ const mine = /（本用事）$/.test(r[0]); const n = r[0].replace(/（本用事）$/, ''); const row = [n, signCell(r[1]), r[2] === '—' ? '' : num(Number(r[2])), r[3], lotAsp[n] ? list(lotAsp[n]) : '']; return { mine: mine || ['福点', '精神点'].includes(n), row: mine ? row.map((c)=>(isBlankCell(c) ? '' : strong(c))) : row }; });
	const lots = section('dianwei', 'detail', '阿拉伯点', trimTable(table(['点', '位置', '宫', '定位星', '受相'], lotRows.filter((r)=>fullDoc || r.mine).map((r)=>r.row), { aligns: ['left', 'left', 'right'] })), { from: ['阿拉伯点', '分项'] });

	// ── 接纳、胜利星
	const rec = itemsOf(snap, '尊贵强弱').map((l)=>l.match(/^接纳：(\S+) 接纳 (\S+)（(\S+?)\((.+?)\)）(?:——(.+))?$/)).filter(Boolean).map((m)=>[m[1], m[2], m[3], m[4], m[5] ? (/可救援/.test(m[5]) ? '可救援硬相' : '主人自处陷弱，反为害') : '']);
	const recSec = section('jiena', 'relation', '接纳', trimTable(table(['接纳方', '受纳方', '凭', '等级', '效用'], rec)), { from: ['尊贵强弱'] });
	const alm = tabs.find((t)=>t.headers[0] === '命点');
	const almSec = section('shengli', 'detail', '胜利星计分', [
		alm ? table(alm.headers, alm.rows.map((r)=>r.map((c, i)=>(i ? (`${c}`.trim() ? num(Number(c)) : '') : c)).map((c, i, a)=>(a[0] === '合计' && !isBlankCell(c) ? strong(c) : c))), { aligns: ['left'].concat(alm.headers.slice(1).map(()=>'right')) }) : null,
		kvs([{ k: '胜利星', v: winner[1] ? list(winner[1].split('、')) : '', hint: winner[2] ? `${winner[2]} 分` : '' }, { k: '次位', v: (win.map((x)=>x.match(/^次位：(.+)$/)).filter(Boolean)[0] || ['', ''])[1] ? list(win.map((x)=>x.match(/^次位：(.+)$/)).filter(Boolean)[0][1].split('、').map((x)=>{ const m = x.match(/^(\S+?)\((\d+)\)$/); return m ? join([m[1], num(Number(m[2]))], ' ') : x; })) : '' }]),
	], { level: 'full', from: ['尊贵强弱', '分项'] });

	// ── 考量:精选只列犯了的
	const cons = itemsOf(snap, '择前考量').map((l)=>l.match(/^([✓✗·]) (.+)$/)).filter(Boolean).map((m)=>{ const t = m[2].match(/^(.+?\)?)（(.+)）$/); return { hit: m[1] === '✗', info: m[1] === '·', what: (t ? t[1] : m[2]).replace(/^[①-⑩] /, '月亮'), real: t ? t[2] : '' }; });
	const consRow = (c)=>{ const row = [c.what, c.info ? '提示' : (c.hit ? '犯' : '不犯'), c.real]; return c.hit ? row.map((x)=>(isBlankCell(x) ? '' : strong(x))) : row; };
	const judgeBits = take(/^可判性/);
	const consider = section('kaoliang', 'pattern', '择前考量', [
		table(['考量', '判定', '实况'], cons.filter((c)=>fullDoc || c.hit).map(consRow)),
		kvs([{ k: '起盘可判性', v: join(judgeBits, '；') }, { k: '提醒', v: lines('择前考量').some((l)=>/^⚠/.test(l)) ? '第 7 宫代表占星师，受扰则判读存疑' : '' }]),
	], { from: ['择前考量', '分项'] });

	// ── 分项评分:另有专节的、没有要点的只留分数
	const POINT = parts.filter((p)=>!used.has(p.title) && p.bits.length);
	const REST = parts.filter((p)=>!POINT.includes(p));
	const cell = (p)=>{ const s = Number(p.score); return s < 50 ? strong(raw(p.score)) : raw(p.score); };
	const nameOf = (p)=>p.title.replace(/（(第.考量|纳吉排凶|自然\+宫主|盘之可靠|昼夜派|隐合\/隐冲)）$/, '');
	const scoring = section('fenxiang', 'pattern', '分项评分', [
		trimTable(table(['分项', '分', '要点'], POINT.map((p)=>[nameOf(p), cell(p), join(p.bits, '；')]), { aligns: ['left', 'right'], widths: [15, 6, 79] })),
		table(['其余分项', '分'], REST.map((p)=>[nameOf(p), cell(p)]), { aligns: ['left', 'right'] }),
	], { from: ['分项'] });

	// ── 合参
	const MARK = { '✓': '利', '✗': '弊', '▲': '利', '▼': '弊', '·': '参考' };
	const pros = (t)=>itemsOf(snap, t).map((l)=>l.match(/^([✓✗▲▼·]) (.+)$/)).filter(Boolean).map((m)=>[MARK[m[1]], cut(m[2])]);
	const natal = section('benming', 'relation', '本命合参', table(['利弊', '内容'], pros('本命合参')), { from: ['本命合参'] });
	const pd = itemsOf(snap, '回归与主限').map((l)=>l.match(/^(-?\d+-\d+-\d+)（([+-]?\d+) 日）：(\S+) ← (\S+?)(?: (\d+)°)?(?:（(.+)）)?$/)).filter(Boolean);
	const returns = section('huigui', 'relation', '回归盘与主限', [
		table(['利弊', '内容'], pros('回归与主限')),
		trimTable(table(['主限日期', '距择日', '应星', '许星', '相位', '方法'], pd.map((m)=>[raw(m[1]), raw(`${m[2]}`), m[3], m[4], m[5] !== undefined ? (ASPECT[m[5]] || raw(`${m[5]}°`)) : '', m[6] || '']), { aligns: ['left', 'right'] })),
	], { from: ['回归与主限'] });
	const mundane = section('shishi', 'relation', '时势合参', table(['利弊', '内容'], pros('时势合参')), { from: ['时势合参'] });
	const crisis = section('weixiang', 'timeline', '危象日', kvs([].concat(...lines('危象日参照').map((l)=>{
		const m = l.match(/^自病始（(.+?)）月已行 ([\d.]+)°；最近危象点 (\d+)°（(.+?)），相距 ([\d.]+)°。八点全谱：大危象 (.+?)°，小危象 (.+?)°。?$/);
		if(!m){ return [{ k: '', v: '' }]; }
		return [{ k: '起病', v: m[1] === '—' ? '' : raw(m[1]) }, { k: '月已行', v: raw(`${m[2]}°`) }, { k: '最近危象点', v: join([raw(`${m[3]}°`), m[4].replace(/·第\d大危象.*$/, '')], ' · '), hint: `相距 ${m[5]}°` }, { k: '大危象', v: raw(`${m[6].split('/').join('° · ')}°`) }, { k: '小危象', v: raw(`${m[7].split('/').join('° · ')}°`) }];
	}))), { from: ['危象日参照'] });

	// ── 口径
	const caliber = section('koujing', 'glossary', '计算口径', kvs(itemsOf(snap, '流派口径').map((l)=>l.match(/^(.+?)：(.+)$/)).filter(Boolean).map((m)=>({ k: m[1].replace(/\(判读层\)$/, ''), v: /视角$/.test(m[2]) ? list(splitTop(m[2], '·'), ' · ') : m[2] })).concat(fullDoc ? [{ k: '本质计分', v: '庙 5、旺 4、三分 3、界 2、面 1；陷 −5、弱 −4、外来 −5' }] : [])), { from: ['流派口径', '尊贵强弱'] });

	const USED = ['起盘信息', '流派口径', '总评', '红线', '分项', '用事专属', '尊贵强弱', '阿拉伯点', '择前考量', '危象日参照', '应期', '本命合参', '回归与主限', '时势合参', '建议'];
	return {
		key: 'election', tech: '择日盘', title: '择日盘',
		head: castHead(extra, snap, '起盘信息').concat([{ k: '用事', top: true, v: topicName ? strong(topicName) : '' }, { k: '流派', v: snap.kv('起盘信息', '西方流派') }]).filter((it)=>!isBlankCell(it.v)),
		sections: [overview, fit, red, sig, scoring, moon, consider, affectSec, natal, returns, mundane, recSec, crisis, dig, lots, almSec, paranSec, ...restSections(snap, USED), caliber].filter(Boolean),
	};
}
