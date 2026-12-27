// 天文地占的报告。先看判官与两见证(过去、现在、未来)和成局与否,再逐宫看图形;盾盘十六图、元素、三角与图形释义在后。
// 快照里图形有的写拉丁名、有的写中文名,五行的「土」有时写成「地」,这里统一。
import { table, kvs, para, note, subhead, section, list, join, strong, raw, num, zod, trimTable, isBlankCell } from '../cells';
import { restSections } from './kit';

export const LATIN = { 道路: 'Via', 龙尾: 'Cauda Draconis', 赤子: 'Puer', 小吉: 'Fortuna Minor', 少女: 'Puella', 损失: 'Amissio', 牢狱: 'Carcer', 喜悦: 'Laetitia', 龙首: 'Caput Draconis', 会合: 'Coniunctio', 获得: 'Acquisitio', 赤红: 'Rubeus', 大吉: 'Fortuna Maior', 白: 'Albus', 忧伤: 'Tristitia', 民众: 'Populus' };
const HAN_OF = Object.keys(LATIN).reduce((a, k)=>({ ...a, [LATIN[k]]: k }), {});
const HEAD = '起卦';
const LUO = ['定局落星·甲', '定局落星·乙', '定局落星·真实星历'];
const PLAN = '行星地占盘';
const BOUND = '边界声明';
const [PAN, JIE, FA, XIAO, DUN, YUAN, CHENG, ZHUAN, GONG, TU, SHI] = ['判定', '解读技法', '法庭三角', '有效性判断', '盾面得地', '元素与寻源', '成败与福灵点', '转宫派生', '十二宫·图形入宫', '十六图形', '图形释义'];

// 问题、问类写在第一个段名之前,给它们补一个段名
export const geomancyRead = (text)=>(/^\s*\[/.test(`${text || ''}`) ? text : `[${HEAD}]\n${text}`);
// 图形一格:带记号,各语言各写各的名字(「大吉」「小吉」在这里是图名,不是吉凶)
const fig = (v)=>{ const t = `${v || ''}`.trim(); const zh = HAN_OF[t] || (LATIN[t] ? t : ''); return zh ? `图形${zh}` : t; };
const el = (v)=>`${v || ''}`.replace(/^地$/, '土');
const OLD_NAME = { 红色: '赤红', 失去: '损失', 群众: '民众' };   // 五则里用的旧译名,与全文别处统一
const ruleName = (k)=>fig(OLD_NAME[k] || k);
const latinIn = (s)=>`${s || ''}`.replace(/(?:Cauda|Caput) Draconis|Fortuna (?:Maior|Minor)|[A-Z][a-z]+/g, (x)=>HAN_OF[x] || x);
const after = (l)=>l.replace(/^[^:：]*[:：]\s*/, '');

const STAR = { 日: '太阳', 月: '月亮', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 龙头: '北交点', 龙尾: '南交点' };
const STAR_OF = { Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星' };
const houseOf = (n)=>({ k: 'house', v: Number(n) });
// 三种落星法并成一张:一星一行,各法落在哪一宫
function placements(snap){
	const got = LUO.map((title)=>{
		const at = {};
		(snap.lines(title).find((l)=>/→\d+宫/.test(l)) || '').split('；').forEach((x)=>{ const m = x.match(/^(.+?)→(.+)$/); if(m){ at[m[1]] = m[2].split('/').map((y)=>Number(y.replace('宫', ''))); } });
		return { title, at };
	}).filter((x)=>Object.keys(x.at).length);
	if(!got.length){ return []; }
	const real = snap.lines(LUO[2]).join('；').replace(/˚/g, '°');
	const erect = real.match(/真实星历盘：上升 (\S+?)(?: ([\d.]+)°)?(?:；中天黄经 ([\d.]+)°)?；(.+?)；/) || [];
	const HEADS = { [LUO[0]]: '所主之图', [LUO[1]]: '另起点数', [LUO[2]]: '真实星历' };
	const rows = Object.keys(STAR).filter((s)=>got.some((g)=>g.at[s])).map((s)=>[STAR[s]].concat(got.map((g)=>(g.at[s] ? list(g.at[s].map((n)=>num(n)), ', ') : ''))));
	const absent = (snap.lines(LUO[0]).join('').match(/缺席：(.+?) ——/) || [])[1];
	return [section('luoxing', 'detail', '各星落宫', [
		trimTable(table(['行星'].concat(got.map((g)=>HEADS[g.title])), rows, { span: '6,12' })),
		kvs([
			{ k: '未入盘', v: absent ? list(absent.split('、').map((s)=>STAR[s] || s)) : '', hint: '所主之图没有落进十二宫' },
			{ k: '上升', v: erect[1] ? (erect[2] ? zod(erect[1], Math.floor(Number(erect[2])), Math.floor((Number(erect[2]) % 1) * 60 + 1e-6)) : erect[1]) : '' },
			{ k: '中天黄经', v: erect[3] ? raw(`${erect[3]}°`) : '' },
			{ k: '分宫', v: (erect[4] || '').replace(/^象限分宫用/, '') },
		]),
		real ? note('真实星历落宫不是传本之法，是本软件另备的一式。') : null,
	], { from: LUO })].filter(Boolean);
}
// 行星地占盘:自成一盘,上升取首图之星座,各星以报数落宫
function planetChart(snap){
	const t = snap.table(PLAN);
	if(!t){ return null; }
	const m = (snap.lines(PLAN).find((l)=>/^上升：/.test(l)) || '').match(/^上升：(.+?)\(首图 (.+?) 定上升.*星座表=(.+?)\)$/) || [];
	return section('xingpan', 'detail', PLAN, [
		kvs([{ k: '上升', v: m[1] }, { k: '首图', v: m[2] ? fig(m[2]) : '' }, { k: '星座表', v: m[3] }]),
		table(['行星', '落宫', '报数'], t.rows.map((r)=>[r[0], houseOf((r[1].match(/\d+/) || [0])[0]), /\d/.test(r[2]) ? raw(r[2]) : r[2]]), { span: '6,12' }),
		note('这一盘与盾盘各自独立：宫里没有盾盘的图形。'),
	], { from: [PLAN] });
}
// 只作结构对照的一派:不出任何判读
function structureDoc(snap, info, head){
	const l = snap.lines(BOUND);
	const m = l.join('\n').match(/^结构对照：(.+?)(\(主形\))?;右列 (.+?)→(.+?)、左列 (.+?)→(.+?)\(自右向左读\)$/m) || [];
	return {
		key: 'geomancy', tech: '天文地占', title: '天文地占', head,
		sections: [
			section('duizhao', 'chart', '结构对照', m[1] ? [kvs([{ k: '主形', v: raw(m[1]), hint: m[2] ? '左右两列相同' : '' }]), table(['列', '奥杜', '地占图形'], [['右列', raw(m[3]), strong(fig(m[4]))], ['左列', raw(m[5]), strong(fig(m[6]))]], { span: '6,12' })] : null, { from: [BOUND] }),
			section('bianjie', 'glossary', BOUND, [para(l.find((x)=>!/^结构对照|^※/.test(x)) || '')], { from: [BOUND] }),
			glossary(info, { curated: true, dun: 0, elems: 0, tri: 0, only: true }),
		].filter(Boolean),
	};
}

export function buildGeomancyDoc(snap, { level } = {}){
	const court = snap.lines(PAN).map((l)=>{ const m = l.match(/^(判官|调和者|右证|左证)\((.+?)\)：(.+)$/); return m ? { who: m[1], what: m[2], p: m[3].split(' · ') } : null; }).filter(Boolean);
	const houseT = snap.table(GONG);
	if(!court.length && !houseT && !snap.has(BOUND)){ return null; }
	const curated = level === 'curated';
	const info = {};
	snap.lines(HEAD).forEach((l)=>{ const m = l.match(/^([^：]+)：(.*)$/); if(m){ info[m[1]] = m[2].trim(); } });
	const asc = `${info['上升图形'] || ''}`.match(/^(.*?)（上升星座 (.*)）$/) || [];
	const main = (snap.lines(PAN).find((l)=>/^主宫/.test(l)) || '').match(/\d+/);
	const head = [
		{ k: '所问', v: info['问题'] ? raw(info['问题'].replace(/^—$/, '')) : '' },
		{ k: '问类', v: info['问类'] },
		{ k: '所问之宫', v: main ? { k: 'house', v: Number(main[0]) } : '' },
		{ k: '上升图形', v: asc[1] ? join([fig(asc[1]), asc[2]], ' · ') : '' },
	].filter((it)=>!isBlankCell(it.v));

	if(!court.length && !houseT){ return structureDoc(snap, info, head); }

	const tech = {};
	const extra = [];
	const joins = [];
	snap.lines(JIE).forEach((l)=>{ const m = l.match(/^([^：]+)：(.+)$/); if(!m){ extra.push(l); }else if(m[1] === '联合方向'){ joins.push(m[2]); }else if(tech[m[1]]){ extra.push(l); }else{ tech[m[1]] = m[2]; } });
	const unions = joins.map((v)=>{ const m = v.match(/^(事主之图|对象之图)现于第 (\d+) 宫\((.+?)\) —— (.+)$/); return { k: '联合方向', v: m ? join([m[1], houseOf(m[2]), m[3]], ' · ') : v, hint: m ? m[4] : '' }; });
	const fa = snap.lines(FA);
	const toneOf = {};
	fa.forEach((l)=>{ const m = l.match(/^(右证|法官|左证)\(.+?\)：(.+?)\((.+?)\)$/); if(m){ toneOf[m[1] === '法官' ? '判官' : m[1]] = m[3]; } });

	// ── 判官、见证
	const ORDER = [['右证', '过去、问者'], ['判官', '现在、总方向'], ['左证', '未来、所问之事'], ['调和者', '最后的宣判']];
	const verdict = (fa.find((l)=>/^合断/.test(l)) || '').replace(/^合断：/, '').replace(/\(传本表未载.*$/, '');
	const chengbai = snap.lines(CHENG).find((l)=>/^成败/.test(l)) || '';
	const cb = after(chengbai).match(/^(有|无)精准相位 → .+?;事主(.)·对象(.) → (.+)$/) || [];
	const halted = snap.lines(PAN).some((l)=>/首母中止/.test(l));
	const pt = (tech['点数是否'] || '').match(/^总 (\d+) 点·(.)→(.+?)（取样 (.+?)）$/) || [];
	const qty = (tech['数量'] || '').match(/^(.+?)\(总 (\d+) 点·域 (.+)\)$/) || [];
	const when = (tech['应期'] || '').match(/^(速|迟)·以「(.+)」计$/) || [];
	const panel = section('panduan', 'chart', '判官与见证', [
		halted ? note('首母为赤红或龙尾，按传统应中止这一占，另择时再问；以下只作参考。') : null,
		court.length ? trimTable(table(['位', '看什么', '图形', '吉凶', '要义', '行星', '元素'], ORDER.map(([w, see])=>{
			const c = court.find((x)=>x.who === w);
			if(!c){ return []; }
			const planet = (c.p.find((x)=>/^行星/.test(x)) || '').replace(/^行星/, '');
			const at = c.p.findIndex((x)=>/^[火水风地土]$/.test(x));
			return [w, see, strong(fig(c.p[0])), toneOf[w] || '', c.p.slice(at + 1).join(' · '), planet, el(c.p[at])];
		}).filter((r)=>r.length))) : null,
	], { from: [PAN, FA] });

	const score = ([].concat(...[ZHUAN, CHENG, PLAN].concat(LUO).map((x)=>snap.lines(x))).find((l)=>/^判官之数/.test(l)) || '').match(/^判官之数：(\d+)（([^:：（）]+)(?:[:：](.+))?）$/) || [];
	const cheng = section('duan', 'pattern', '成败与应期', kvs([
		{ k: '合断', v: verdict && !/未载/.test(verdict) ? strong(verdict) : verdict },
		{ k: '判官特例', v: after(fa.find((l)=>/^法官特例/.test(l)) || '').replace(/^法官/, '判官') },
		{ k: '成局', v: tech['完美'], hint: cb[1] ? (cb[1] === '有' ? '事会发生' : '事不会发生') : '' },
		{ k: '双方', v: cb[2] ? list([`问者图${cb[2]}`, `所问图${cb[3]}`]) : '', hint: cb[4] },
		{ k: '相位', v: tech['相位'] },
		{ k: '阻碍', v: tech['阻碍'] },
		{ k: '点数', v: pt[1] ? join([join([raw(pt[1]), '点'], ' '), pt[3]], ' · ') : tech['点数是否'], hint: /不具判别力/.test(tech['点数是否'] || '') ? '该取样恒为偶数，不能据以判断' : (pt[1] ? '偶为是、奇为否' : '') },
		{ k: '应期', v: when[1] ? join([when[1] === '速' ? '快' : '慢', `以${when[2]}计`], ' · ') : tech['应期'] },
		{ k: '数量', v: qty[1] ? qty[1].replace(/^中$/, '中等') : tech['数量'], hint: qty[1] ? `总点 ${qty[2]}，范围 ${qty[3]}` : '' },
		{ k: '点之路', v: tech['点之路'] },
		{ k: '同三方之宫', v: (tech['黄道宫三方'] || '').replace(/^宫 /, '').replace(/（(.)三方）/, '') ? raw((tech['黄道宫三方'] || '').replace(/^宫 /, '').replace(/（.*$/, '').split('/').join(', ')) : '', hint: ((tech['黄道宫三方'] || '').match(/（(.)三方）/) || [])[1] ? `${el(((tech['黄道宫三方'] || '').match(/（(.)三方）/) || [])[1])}象三方` : '' },
		{ k: '共同指示星', v: tech['自然共主'] },
		...unions,
		...['传递知晓', '突变线索'].map((k)=>({ k, v: tech[k] })),
		...extra.map((l)=>({ k: l.split('：')[0], v: l.split('：').slice(1).join('：') })),
		{ k: '判官之数', v: score[1] ? num(Number(score[1])) : '', hint: score[2] ? (score[3] ? join([score[2], STAR_OF[score[3]] || raw(score[3])], ' · ') : score[2]) : '' },
	]), { from: [JIE, FA, CHENG] });

	// ── 逐宫
	const dun = snap.table(DUN) ? snap.table(DUN).rows : [];
	const sixteen = snap.table(TU) ? snap.table(TU).rows : [];
	const grade = (i)=>(dun[i] ? dun[i][4] : '');
	const HH = houseT ? houseT.headers : [];
	const at = (r, k)=>{ const i = HH.indexOf(k); return i < 0 ? '' : r[i]; };
	const parsed = (houseT ? houseT.rows : []).map((r, i)=>{
		const say = at(r, '断语');
		const m = say.match(/^(.+?)：(.+?)综合基调：(.+?)；倾向：(.+?)。?$/) || [];
		return { n: Number((at(r, '宫').match(/\d+/) || [i + 1])[0]), latin: at(r, '宫名'), bhava: at(r, '支名'), role: at(r, '角色').replace(/[【】]|^—$/g, ''), f: at(r, '图形'), graha: at(r, '曜'), rule: m[1] || '', say: m[2] || say, tone: m[3] || '', lean: m[4] || '' };
	});
	// 图形按盾盘次序入宫时,宫与盾位一一对应,得地直接写进宫表
	const inOrder = parsed.length === 12 && dun.length >= 12 && parsed.every((h, i)=>h.f === (HAN_OF[dun[i][1]] || dun[i][1]));
	const houses = section('shiergong', 'chart', '十二宫', trimTable(table(['宫', '所主', '图形', '得地', '断语', '吉凶', '倾向', '支名', '曜'], parsed.map((h, i)=>{
		const c = [join([raw(h.n), /^[A-Z]/.test(h.latin) ? raw(h.latin) : h.latin], ' '), join([h.rule, h.role ? strong(h.role) : ''], ' · '), strong(fig(h.f)), inOrder ? grade(i) : '', h.say, h.tone, h.lean, h.bhava, h.graha];
		return h.role ? c.map(strong) : c;
	}))), { from: [GONG, DUN] });

	// ── 有效性
	const rules = snap.lines(XIAO).filter((l)=>/^[一二三四五] /.test(l)).map((l)=>{ const m = l.match(/^. (.+?)：(.+?)(?:\((传本自注.+)\))?$/); return m ? { k: m[1], v: m[2], note: (m[3] || '').replace(/^传本自注：/, '') } : null; }).filter(Boolean);
	const hit = rules.filter((x)=>x.v !== '不成立');
	const valid = section('youxiao', 'pattern', '这一占可不可用', [
		hit.length ? kvs(hit.map((x)=>({ k: ruleName(x.k), v: strong(x.v) }))) : (rules.length ? para('五则都没有触犯，可以判。') : null),
		curated || !rules.length ? null : kvs([{ k: '未触犯', v: list(rules.filter((x)=>x.v === '不成立').map((x)=>{ const k = ruleName(x.k); return x.note ? join([k, `（${x.note}）`], '') : k; })) }]),
	], { from: [XIAO] });

	// ── 盾盘
	const shield = section('dunpan', 'detail', '盾盘十六图', trimTable(table(['位', '图形', '行星', '元素', '本位元素', '得地'], (sixteen.length ? sixteen : dun).map((r, i)=>[
		sixteen.length ? r[0].replace(/^调和$/, '调和者') : r[0].replace(/^\d+ /, ''), strong(fig(r[1])), sixteen.length ? r[2] : '', el(sixteen.length ? r[3] : (dun[i] || [])[3]), el((dun[i] || [])[2]), (dun[i] || [])[4],
	]))), { level: 'full', from: [TU, DUN] });

	// ── 三角
	const tri = fa.map((l)=>l.match(/^第(\d)三角 (.+?) ⊕ (.+?) → (.+?)\((.+?)\)：近代传本作「(.+?)」;弗卢德古本作「(.+?)」$/)).filter(Boolean);
	const triangles = section('sanjiao', 'detail', '四组三角', tri.length ? table(['底边两图', '顶上之图', '吉凶', '看什么（近代传本）', '看什么（弗卢德古本）'], tri.map((m)=>[list([fig(m[2]), fig(m[3])], ' + '), strong(fig(m[4])), m[5], m[6], m[7] === m[6] ? '同左' : m[7]])) : null, { level: 'full', from: [FA] });

	// ── 元素
	const elems = snap.lines(YUAN).map((l)=>{
		const m = l.match(/^([火风水土])\((.+?)\)：(.+?)(?:;女卦 (.+?) 阳爻 (\d) → (.+?)(?:\(.+?\))?)?(?:;(元素.+))?$/);
		if(!m){ return null; }
		const way = m[3].replace(/^法官此行阴爻.*$/, '不可寻源').replace(/^贯通至盾位(\d+)\((我方|对方).*$/, (a, n, s)=>`通到盾位 ${n}（${s}）`);
		return [m[1], m[2], way, m[4] ? fig(m[4]) : '', m[5] ? raw(m[5]) : '', (m[6] || '').replace(/^相对/, ''), (m[7] || '').replace(/^元素/, '')];
	}).filter(Boolean);
	const elements = section('yuansu', 'detail', '元素与寻源', elems.length ? trimTable(table(['元素', '主什么', '寻源', '所看女图', '单点行', '充沛', '来路'], elems)) : null, { level: 'full', from: [YUAN] });

	// ── 福点灵点、转宫
	const point = (k)=>{ const m = after(snap.lines(CHENG).find((l)=>l.indexOf(k) === 0) || '').match(/^第 (\d+) 宫\((.+?)\) —— (.+)$/); return m ? { k, v: { k: 'house', v: Number(m[1]) }, hint: m[3] } : null; };
	const xuan = after(snap.lines(CHENG).find((l)=>/^宣判/.test(l)) || '').match(/^.+?·(\d+) 点·(.+?)\(据/) || [];
	const turn = snap.lines(ZHUAN);
	const tv = (turn[0] || '').match(/^以第 (\d+) 宫为新命宫：新命宫 (\d+) → 所问宫 (\d+)$/) || [];
	const turned = tv[1] && tv[1] !== '1';
	const points = section('fuling', 'relation', turned ? '福点、灵点与转宫' : '福点与灵点', kvs([
		point('福点'), point('灵点'),
		{ k: '宣判虚实', v: xuan[2], hint: xuan[1] ? join(['调和者', join([raw(xuan[1]), '点'], ' ')], ' ') : '' },
		turned ? { k: '转宫', v: join([join(['新命宫', { k: 'house', v: Number(tv[1]) }], ' '), join(['所问', { k: 'house', v: Number(tv[3]) }], ' ')], ' · ') } : null,
		turned ? { k: '转宫后成局', v: after(turn.find((l)=>/^派生完美/.test(l)) || '') } : null,
		turned ? { k: '转宫所得图形', v: fig(after(turn.find((l)=>/^派生宫图/.test(l)) || '').replace(/^—$/, '')) } : null,
	]), { from: [CHENG, ZHUAN] });

	const cat = catalogue(snap);
	const inPlay = court.map((c)=>c.p[0]).concat(parsed.filter((h)=>h.role).map((h)=>h.f)).map((x)=>HAN_OF[x] || x);
	const known = [HEAD, PAN, JIE, FA, XIAO, DUN, YUAN, CHENG, ZHUAN, GONG, TU, SHI, PLAN].concat(LUO);
	return {
		key: 'geomancy', tech: '天文地占', title: '天文地占', head,
		sections: [panel, houses, points, cheng, valid, ...meanings(cat, curated ? inPlay : null), shield, triangles, elements, ...placements(snap), planetChart(snap), ...restSections(snap, known), glossary(info, { curated, dun: dun.length, elems: elems.length, tri: tri.length })].filter(Boolean),
	};
}

// ── 图形释义:一图一行
const DOMAIN = ['是否', '时机', '爱情', '财富', '事业', '健康', '诉讼', '旅行', '失物'];
function catalogue(snap){
	const out = [];
	snap.lines(SHI).forEach((l)=>{
		const h = l.match(/^◆ (.+?)(?:（(吉|凶|中)）)?(?: ([^·]+?))?(?: · (\d+)点)?$/);
		if(h){ out.push({ name: h[1], tone: h[2] || '', points: h[4] || '', d: {}, names: {}, attr: [], body: {} }); return; }
		const c = out[out.length - 1];
		if(!c){ return; }
		if(/^象意：/.test(l)){ c.sense = after(l); return; }
		if(/^(阿|希|伯):/.test(l)){ l.split('　').forEach((x)=>{ c.names[x.charAt(0)] = x.slice(2); }); return; }
		if(/^外元素|(^| · )身体/.test(l)){ l.split(' · ').forEach((x)=>{ if(/^外元素/.test(x)){ c.body.outer = x.slice(3); }else if(/^身体/.test(x)){ c.body.part = x.slice(2); }else{ c.body.color = x; } }); return; }
		if(/：/.test(l)){ l.split('；').forEach((x)=>{ const i = x.indexOf('：'); if(i > 0){ c.d[x.slice(0, i)] = x.slice(i + 1); } }); return; }
		c.attr = l.split(' · ');
	});
	return out;
}
function meanings(cat, only){
	const l = only ? cat.filter((c)=>only.indexOf(c.name) >= 0) : cat;
	if(!l.length){ return []; }
	const day = section('tushi', 'pattern', only ? '判官、见证与所问之宫的图形' : '十六图形逐事断', trimTable(table(['图形'].concat(DOMAIN), l.map((c)=>[strong(fig(c.name))].concat(DOMAIN.map((k)=>(k === '时机' && c.d[k] === '中' ? '中等' : c.d[k] || '')))))), { from: [SHI] });
	if(only){ return [day]; }
	return [{ ...day, part: 'source' },
		section('tuxing', 'source', '十六图形象意', [
			trimTable(table(['图形', '吉凶', '要义', '总性'], l.map((c)=>[strong(fig(c.name)), c.tone, c.sense || '', c.d['总性'] || '']))),
			subhead('图形的配属与异名'),
			trimTable(table(['图形', '点数', '行星', '元素', '星座', '外元素', '身体', '颜色', '阿拉伯名', '希腊名', '希伯来名'], l.map((c)=>[fig(c.name), c.points ? raw(c.points) : '', c.attr[0] || '', el(c.attr[1]), c.attr[2] || '', el(c.body.outer), c.body.part || '', c.body.color || '', raw(c.names['阿'] || ''), raw(c.names['希'] || ''), raw(c.names['伯'] || '')]))),
		], { level: 'full', from: [SHI] })];
}

function glossary(info, { curated, dun, elems, tri, only }){
	const set = `${info['传本设置'] || ''}`.split('、').filter((x)=>x && x !== '落星=不落(仅图形入宫)');
	const said = { k: '传本设置', v: set.length ? list(set.map((x)=>latinIn(x).replace('=', '：'))) : '' };
	if(only){ return section('koujing', 'glossary', '计算口径', kvs([said]), { from: [BOUND] }); }
	return section('koujing', 'glossary', '词义与口径', kvs([
		said,
		{ k: '成局', v: '问者之图与所问之图能连上：入主是同一图占两宫，会合是相邻，互变是在别处相邻，传递是中间有图相接。' },
		{ k: '得地', v: '图形与所在位的元素相比：全同最强，冷热同为辅助，干湿同为停滞，全异无力。' },
		curated ? null : { k: '一段时间的吉凶', v: tri ? '分成三段看：右证是前段，判官是中段，左证是后段。' : '' },
		curated || !elems ? null : { k: '元素', v: '有无、多少都不是吉凶，要与盾盘合看。' },
		{ k: '成败', v: '只判事成不成，好坏顺逆看判官。' },
	]), { from: [dun ? DUN : GONG] });
}
