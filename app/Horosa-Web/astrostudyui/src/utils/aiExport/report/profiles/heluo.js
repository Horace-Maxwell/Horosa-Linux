// 河洛理数 · 导出文档:天地数起先后天两卦,元堂爻辞并排;大限与流年各取一爻,标出当前;元气、化工、十吉收在一处。
// 快照只写卦名与爻名,爻辞、吉凶、互覆、理数用起卦引擎现成的函数查出,与页面同一份。
import { kvs, table, quote, section, subhead, trimTable, quoteText, yao, strong } from '../cells';
import { restSections } from './kit';
import { yaoText, guaInfo, guaLines, yaoName, duiGua, periodLiShu, guaRelations, NAME_TO_TRI } from '../../../heluoLocal';
import { P, verseHead, lifeOf, birthHead, nowSection, markRow, span, luckBar, yearSpan, raw, gz, num, list, join } from './shusuanKit';

const POS = { 初: 1, 二: 2, 三: 3, 四: 4, 五: 5, 上: 6 };
const posOf = (y)=>POS[`${y || ''}`.replace(/[九六]/g, '')] || 0;
const linesOf = (name)=>{ const t = NAME_TO_TRI[name]; return t ? guaLines(t.up, t.low) : null; };
const poem = (s)=>`${s || ''}`.split('\n').map((x)=>x.trim()).filter(Boolean);
const LINE = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
const RANK = { 5: '上吉', 2: '次吉', 3: '中平', 4: '中平', 1: '下位', 6: '下位' };

// 「天元气 震(有)　地元气 離(无)」→ { 天元气:{ gua:['震'], has:true } }
function qiOf(text){
	const out = {};
	text.replace(/(反?(?:天元|地元|化工)|天元气|地元气|化工|得体)气?\s+([^\s(]+)\((有|无)(?::([^)]*))?\)/g, (m, k, g, yes)=>{ out[k.replace(/气$/, '')] = { gua: g === '—' ? [] : g.split('/'), has: yes === '有' }; return ''; });
	return out;
}
// 「水地比」→「比」:英文版的年表列多,只写卦的本名
const shortOf = (name)=>{ const t = P(name); const n = /^.[为爲]/.test(t) ? t.charAt(0) : t.slice(2); return n === '否' ? '否卦' : n; };   // 单个「否」英文会读成 No
// 理数:本卦含、互卦藏、覆卦覆的元气与化工
const liOf = (lines, jg)=>(lines && jg ? list(periodLiShu(lines, jg).map((x)=>P(x.text))) : '');
// 同一件事按六个角色分列(流年表用):一格写「含藏覆」里有的那几个
const ROLES = [['天元', false], ['地元', false], ['化工', false], ['天元', true], ['地元', true], ['化工', true]];
const LETTER = { 含: 'C', 藏: 'H', 覆: 'I' };
const liCells = (lines, jg, en)=>{ const l = lines && jg ? periodLiShu(lines, jg) : []; return ROLES.map(([role, fan])=>{ const got = ['含', '藏', '覆'].filter((k)=>l.some((x)=>x.label === k && x.role === role && x.fan === fan)); return en ? raw(got.map((k)=>LETTER[k]).join('')) : got.join(''); }); };
// 与命卦的对体:正对、反对主凶
const relOf = (lines, chart)=>(lines ? guaRelations(lines, chart).filter((r)=>r.indexOf('即') < 0).map((r)=>P(r).replace(/^本卦为?/, '').replace(/卦/g, ''))[0] || '' : '');

export function buildHeluoDoc(snap, { now, level = 'curated', extra } = {}){
	const head0 = snap.rawLines('起命').join('　');
	const nums = head0.match(/天数(\d+)→(\S+)\s+地数(\d+)→(\S+)/);
	const pick = (k)=>{ const m = head0.match(new RegExp(`${k}：(\\S+)\\s+元堂\\s+(\\S+)`)); const l = m && linesOf(m[1]); return l ? { name: m[1], yuan: posOf(m[2]), yaoName: m[2], lines: l } : null; };
	const xian = pick('先天卦');
	const hou = pick('后天卦');
	if(!nums || !xian || !hou){ return null; }
	const fullDoc = level === 'full';
	const fate = snap.rawLines('命运篇').join('\n');
	const qi = qiOf(fate);
	const g1 = (k)=>((qi[k] || {}).gua || [])[0] || '';
	const jg = qi['天元'] ? { yuan: { tian: { gua: g1('天元') }, di: { gua: g1('地元') } }, fanYuan: { tian: { gua: g1('反天元') }, di: { gua: g1('反地元') } }, huagong: { guas: (qi['化工'] || {}).gua || [] }, fanhua: { guas: (qi['反化工'] || {}).gua || [] } } : null;
	const chart = { xian, hou };
	const more = (k)=>snap.kv('起卦详情', k);
	const test = (k)=>snap.kv('断验', k);

	const two = fate.match(/二数：天\d+\((.+?)\)\s*地\d+\((.+?)\)/) || [];
	const shuli = more('數理').match(/天數 \d+·(\S+)\s+地數 \d+·(\S+)/) || [];

	// ── 大限与流年
	const cellText = (c)=>`${c || ''}`.trim();
	const daxian = snap.tables('大限·岁运').reduce((l, t)=>l.concat(t.rows || []), []).map((r)=>{ const m = cellText(r[0]).match(/^(\d+)-(\d+)岁$/); return m ? { a: Number(m[1]), b: Number(m[2]), gua: cellText(r[1]), yao: cellText(r[2]) } : null; }).filter(Boolean);
	const years = snap.tables('流年·岁运').reduce((l, t)=>l.concat(t.rows || []), []).map((r)=>{ const m = cellText(r[1]).match(/^(?:(-?\d+)·)?(\S\S)$/); return { age: Number(cellText(r[0]).replace('岁', '')), year: m && m[1] ? Number(m[1]) : null, gz: m ? m[2] : '', gua: cellText(r[2]), yao: cellText(r[3]) }; }).filter((r)=>r.age && r.gua);
	const base = years.length && years[0].year !== null ? years[0].year - years[0].age + 1 : 0;
	const life = lifeOf(now, { base, birthText: (extra && extra.birth && extra.birth.date) || '' });
	const fill = (r)=>{ const p = posOf(r.yao); return { ...r, pos: p, lines: linesOf(r.gua), text: yaoText(r.gua, p) || {} }; };
	const dx = daxian.map(fill);
	const ly = years.map(fill);
	const curD = life.nominal ? dx.findIndex((r)=>life.nominal >= r.a && life.nominal <= r.b) : -1;
	const curY = life.nominal ? ly.findIndex((r)=>r.age === life.nominal) : -1;
	const guaYao = (r)=>join([P(r.gua), P(r.yao)], ' ');
	const nowRows = [];
	if(dx[curD]){ nowRows.push({ k: '大限', v: join([guaYao(dx[curD]), dx[curD].text.verdict || ''], ' '), hint: yearSpan(life, dx[curD].a, dx[curD].b) }, { k: '大限爻辞', v: quoteText(dx[curD].text.yaoci, { plain: true }) }); }
	if(ly[curY]){ nowRows.push({ k: '流年卦', v: join([guaYao(ly[curY]), ly[curY].text.verdict || ''], ' ') }, { k: '流年爻辞', v: quoteText(ly[curY].text.yaoci, { plain: true }) }); }
	const cike = nowSection(life, nowRows, ['大限·岁运', '流年·岁运']);

	// ── 两卦六爻并排,元堂那一爻写明
	const lineCells = (g, p)=>{ const on = p === g.yuan; const t = P(yaoName(g.lines, p)); return [yao(g.lines[p - 1]), on ? strong(join([t, '元堂'], ' ')) : t]; };
	const qiText = (t)=>`${t || ''}`.replace('/', '／');
	const rows = [6, 5, 4, 3, 2, 1].map((p)=>[LINE[p - 1], ...lineCells(xian, p), ...lineCells(hou, p)]);
	const dui = [xian, hou].map((g)=>duiGua(g.name));
	const info = [xian, hou].map((g)=>guaInfo(g.name) || {});
	const both = (k, fn)=>[k, fn(xian, 0), fn(hou, 1)];
	const facts = [
		both('管虚岁', (g)=>{ const l = daxian.filter((r)=>r.gua === g.name); return l.length ? span(l[0].a, l[l.length - 1].b) : ''; }),
		both('元堂', (g)=>join([P(g.yaoName), RANK[g.yuan]], ' ')),
		both('爻辞吉凶', (g)=>(yaoText(g.name, g.yuan) || {}).verdict || ''),
		both('卦义吉凶', (g, i)=>info[i].verdict || ''),
		both('卦气', (g, i)=>qiText(test(i ? '后天卦气' : '先天卦气'))),
		both('互卦', (g, i)=>P(dui[i].hu)),
		both('覆卦', (g, i)=>P(dui[i].fu)),
		both('理数', (g)=>liOf(g.lines, jg)),
	];
	const qiming = section('qiming', 'chart', '起卦', [
		trimTable(table(['数', '得', '本数', '比本数', '数理', '卦'], [['天数', num(nums[1]), num(25), two[1] || '', P(shuli[1]), P(nums[2])], ['地数', num(nums[3]), num(30), two[2] || '', P(shuli[2]), P(nums[4])]])),
	], { from: ['起命', '断验', '起卦详情'] });
	const pairSec = section('lianggua', 'chart', '先后天卦', [
		table(['爻', '先天卦', P(xian.name), '后天卦', P(hou.name)], rows, { widths: [18, 13, 28, 13, 28] }),
		trimTable(table(['项', '先天卦', '后天卦'], facts, { variant: 'dossier', widths: [18, 41, 41] })),
	], { from: ['起命', '断验', '命运篇', '起卦详情'] });

	// ── 元堂爻辞
	const verseOf = (g, name)=>{
		const t = yaoText(g.name, g.yuan) || {};
		return [verseHead(join([name, P(g.name), P(g.yaoName)], ' ')), quote([t.yaoci, ...poem(t.shige)].filter(Boolean), { plain: true }), t.detail ? quote([t.detail], { plain: true }) : null];
	};
	const natal = section('benming', 'chart', '元堂爻辞', verseOf(xian, '先天卦').concat(verseOf(hou, '后天卦')), { from: ['先天卦·元堂爻辞', '后天卦·元堂爻辞'] });

	// ── 命运篇
	const has = (k)=>(fate.match(new RegExp(`${k}(有|无)`)) || [])[1] || '';
	const hall = ((fate.match(/元堂：(.+)/) || [])[1] || '').split(/　+/).filter(Boolean);
	const order = ((fate.match(/顺逆：([^\s　]+)/) || [])[1] || '').split('／').map((x)=>P(x));
	const zong = (fate.match(/众宗：(\S+)/) || [])[1] || '';
	const match = /不葉/.test(fate) ? '不协' : (/葉/.test(fate) ? '协' : '');
	const qiRows = [['天元', '天元气'], ['地元', '地元气'], ['化工', '化工'], ['反天元', '反天元'], ['反地元', '反地元'], ['反化工', '反化工'], ['得体', '得体']].filter(([k])=>qi[k] && qi[k].gua.length).map(([k, n])=>[n, list(qi[k].gua.map(P)), qi[k].has ? '有' : '没有']).concat(['得势', '得时'].filter((k)=>has(k)).map((k)=>[k, '', has(k) === '有' ? '有' : '没有']));
	// 接在起卦下面,不单成一节:单成一节时第一页左栏会空出一块
	if(qiming && qiRows.length){ qiming.blocks.push(subhead('元气与化工'), table(['项', '卦', '命卦里'], qiRows, { one: true })); qiming.from.push('命运篇'); }
	const ge = more('命格').match(/^吉(\d+)\/12\s*(.*?)　凶(\d+)\/12\s*(.*)$/) || [];
	const ten = test('十吉').match(/^(\d+)\/10(?:\s*合\[(.*?)\])?(?:\s*缺\[(.*?)\])?/) || [];
	const items = (s)=>list(`${s || ''}`.split('、').filter(Boolean).map(P));
	const xing = more('五命').match(/^(..)生人・(.*?)(?:（(.+)）)?$/) || [];
	const judge = section('panduan', 'relation', '判断', kvs([
		{ k: '判格', v: match, hint: match === '协' ? '藏元气、化工' : '' },
		{ k: '吉格', v: ge[1] ? join([P(ge[2]).replace(/^—$/, ''), raw(`${ge[1]}/12`)], ' ') : '' },
		{ k: '凶格', v: ge[3] ? join([P(ge[4]).replace(/^—$/, ''), raw(`${ge[3]}/12`)], ' ') : '' },
		{ k: '十吉合', v: items(ten[2]) },
		{ k: '十吉缺', v: items(ten[3]) },
		{ k: '元堂', v: list(hall) },
		{ k: '众宗', v: P(zong) },
		{ k: '顺逆', v: list(order) },
		{ k: '数名', v: P(more('數名')).replace(/（(.+)）$/, '（$1）') },
		{ k: '简断', v: P(more('簡斷')) },
		{ k: '先后天变化', v: P(more('先後天八卦變化')) },
		{ k: '命局对体', v: P(more('命局對體')).replace(/^—$/, '') },
	]), { from: ['命运篇', '起卦详情', '断验'] });

	// ── 岁运
	const dRow = (r)=>markRow([span(r.a, r.b), yearSpan(life, r.a, r.b), P(r.gua), P(r.yao), r.text.verdict || '', quoteText(r.text.yaoci, { plain: true })], r === dx[curD]);
	const near = (l, i, a, b)=>(fullDoc || i < 0 ? l : l.slice(Math.max(0, i - a), i + b + 1));
	const dShown = near(dx, curD, 1, 1);
	const same = (a, b)=>dx.length && a.gua === b.gua;
	const limit = section('daxian', 'timeline', '大限', [
		luckBar(life, dx.map((r)=>({ name: `${P(r.yao)}爻`, a: r.a, b: r.b })), now),
		trimTable(table(['虚岁', '公历', '卦名', '动爻', '吉凶', '爻辞'], dShown.map(dRow), { span: '12', current: dShown.indexOf(dx[curD]), breaks: dShown.map((r, i)=>(i && !same(r, dShown[i - 1]) ? i : -1)).filter((i)=>i > 0) })),
	], { from: ['大限·岁运'] });
	// 英文字长:卦、爻、对体并成一格,列宽写定,Word 里年份才不会断成两截
	const yRow = (r, en)=>markRow([num(r.age), r.year === null ? '' : raw(`${r.year}`), gz(r.gz)]
		.concat(en ? [join([shortOf(r.gua), `${P(r.yao)}爻`, relOf(r.lines, chart)], ' ')] : [P(r.gua), P(r.yao)], [r.text.verdict || '', quoteText(r.text.yaoci, { plain: true })], en ? [] : [relOf(r.lines, chart)], fullDoc ? liCells(r.lines, jg, en) : []), r === ly[curY]);
	const yShown = near(ly, curY, 1, 6);
	const edge = new Set(dx.map((r)=>r.a));
	// 逐年表跨好几页,列宽写定:按内容分宽时,换页取走一行会让别的行重新折行,页尾就超出去了
	const yearTable = (en)=>{
		const li = fullDoc ? (en ? ['天', '地', '工', '反天', '反地', '反工'] : ['天元', '地元', '化工', '反天元', '反地元', '反化工']) : [];
		const heads = en ? ['岁', '公历', '干支', '卦爻', '吉凶', '爻辞'] : ['虚岁', '公历', '干支', '卦名', '动爻', '吉凶', '爻辞', '对体'];
		return trimTable(table(heads.concat(li), yShown.map((r)=>yRow(r, en)), { ...(fullDoc ? { widths: en ? [4, 5.4, 13, 17, 10.8, 24.6].concat(li.map(()=>4.2)) : [4.6, 4.6, 4.1, 6.9, 4.1, 3.6, 30.9, 8.3, 5.6, 5.6, 5.6, 5.7, 5.7, 4.6] } : {}), span: '12', current: yShown.indexOf(ly[curY]), breaks: yShown.map((r, i)=>(i && edge.has(r.age) ? i : -1)).filter((i)=>i > 0) }));
	};
	const yearSec = yShown.length ? section('liunian', 'timeline', '流年', { ...yearTable(false), en: [yearTable(true)] }, { from: ['流年·岁运'] }) : null;

	// ── 当前大限与流年那一爻讲什么;完整档再把其余大限逐条列出
	const say = (name, r)=>(r && r.text.detail ? [verseHead(join([name, guaYao(r)], ' ')), quote([r.text.detail], { plain: true }), ...(fullDoc ? [quote(poem(r.text.shige), { plain: true })] : [])] : []);
	const nowVerse = section('dangqian', 'timeline', '当前两爻', say('大限', dx[curD]).concat(say('流年', ly[curY])), { from: ['大限·岁运', '流年·岁运'] });
	const told = (r)=>[xian, hou].some((g)=>g.name === r.gua && g.yuan === r.pos);   // 元堂那两爻上面已经全文列出
	const others = fullDoc ? section('xianwen', 'source', '其余大限的爻', dx.reduce((l, r, i)=>(i === curD || !r.text.detail || told(r) ? l : l.concat([{ type: 'subhead', text: join([raw(`${r.a}–${r.b}`), guaYao(r)], ' ') }, quote([r.text.detail, ...poem(r.text.shige)], { plain: true })])), []), { level: 'full', from: ['大限·岁运'] }) : null;
	const jing = fullDoc ? section('guawen', 'source', '两卦经文', [xian, hou].reduce((l, g, i)=>l.concat([{ type: 'subhead', text: join([i ? '后天卦' : '先天卦', P(g.name)], ' ') }, quote([info[i].guaci, ...poem(info[i].meaning), ...poem(info[i].zongjue)].filter(Boolean), { plain: true })]), []), { level: 'full', from: ['起命'] }) : null;

	const basis = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '纪年', v: test('纪年').replace(/^黄帝(\d+)年/, '黄帝 $1 年').split(' · ').slice(0, 2).join(' · ') },
		{ k: '值月消息卦', v: P(more('值月消息卦')) },
		{ k: '理数', v: '本卦有为含，互卦有为藏，覆卦有为覆' },
	]), { level: 'full', from: ['断验', '起卦详情'] });

	const birthGz = xing[1] || (years[0] && years[0].age === 1 ? years[0].gz : '');
	const used = ['起命', '先天卦·元堂爻辞', '后天卦·元堂爻辞', '命运篇', '起卦详情', '大限·岁运', '流年·岁运', '断验'];
	return {
		key: 'heluo', tech: '河洛理数', title: '河洛理数', termNotes: true,
		head: [
			birthHead(life, extra),
			{ k: '生年', v: base ? join([raw(`${base}`), gz(birthGz)], ' ') : gz(birthGz) },
			{ k: '年命', v: P(xing[2]) },
			{ k: '居本位', v: xing[3] ? items(xing[3]) : '' },
			{ k: '时令', v: test('时令') },
			{ k: '气候', v: P(more('氣運')).replace(/·.*$/, '') },
		].filter((h)=>h.v && h.v !== '—'),
		sections: [cike, qiming, pairSec, natal, judge, limit, nowVerse, yearSec, jing, others, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
