// 塔罗、雷诺曼一系与扑克占卜的报告。盘是牌阵:照摆放位置一张牌一行,位置问什么、翻到什么牌、正还是逆、说了什么。
// 快照里同一张牌写成「Nine of Pentacles  钱币九」,中文版只留中文名,英文版只留英文名。
import { table, kvs, para, note, section, list, join, strong, raw, trimTable, isBlankCell } from '../cells';
import { infoHead, restSections } from './kit';

const T1 = '牌阵综览';
const T2 = '逐牌详解';
const T3 = '综合断语';
const T4 = '定局';
const T5 = '对读';
const T6 = '生命牌';
const T7 = '开钥';
const T8 = '组合读法';
const NONE = /^[—-]?$/;

// 「13 Death 死神」「Nine of Pentacles  钱币九」「红桃Q」 → { num, en, zh }
export function cardName(s){
	const t = `${s || ''}`.trim();
	const m = t.match(/^(?:(\d+)\s+)?([A-Za-zÀ-ÿ][^\u4e00-\u9fff]*?)\s+([\u4e00-\u9fff].*)$/);
	if(m){ return { num: m[1] || '', en: m[2].trim(), zh: m[3].trim() }; }
	const n = t.match(/^(\d+)\s+(.+)$/);
	return n ? { num: n[1], en: '', zh: n[2] } : { num: '', en: '', zh: t };
}
const zhName = (s)=>{ const n = cardName(s); return n.num ? join([raw(n.num), n.zh], ' ') : n.zh; };
const enName = (s)=>{ const n = cardName(s); return n.en ? raw(`${n.num ? `${n.num} ` : ''}${n.en}`) : zhName(s); };
// 同一块排两份:牌名各用各的写法(钱币在托特是 Disks、在马赛是 Coins,只有原来的英文名说得准)
const both = (make)=>{ const b = make(zhName); return b ? { ...b, en: [make(enName)] } : null; };

// 三十六旬的题名,快照里是英文
const TITLE = { Dominion: '统治', Virtue: '美德', Completion: '完成', Strife: '争斗', Victory: '得胜', Valour: '勇气', Swiftness: '迅捷', Strength: '力量', Oppression: '压迫', Love: '爱', Abundance: '丰盈', Luxury: '豪奢', Disappointment: '失望', Pleasure: '愉悦', Debauch: '放荡', Indolence: '怠惰', Happiness: '幸福', Satiety: '饱足', Peace: '和平', Sorrow: '悲伤', Truce: '休战', Defeat: '挫败', Science: '科学', Futility: '徒劳', Interference: '干扰', Cruelty: '残酷', Ruin: '毁灭', Change: '变化', Works: '工作', Power: '权力', Worry: '忧虑', Success: '成功', Failure: '失败', Prudence: '审慎', Gain: '收获', Wealth: '财富' };
const body = (o)=>o.replace(/^([A-Za-z]+)\((.+)\)$/, '$2');
// 占象一格拆开:题名、行星 / 星座 / 元素、希伯来字母、路径、质点
function signsOf(v){
	const r = { theme: '', sky: '', span: '', letter: '', path: '', seph: '' };
	if(NONE.test(`${v || ''}`.trim()) || /^—/.test(v)){ return r; }
	`${v}`.split(' · ').forEach((x)=>{
		const t = x.trim();
		let m;
		if((m = t.match(/^"(.+)"$/))){ r.theme = TITLE[m[1]] || raw(m[1]); return; }
		if((m = t.match(/^\w+\((.+?)\) in \w+\((.+?)\)$/))){ r.sky = `${m[1]}在${m[2]}`; return; }
		if((m = t.match(/^占星 (.+)$/))){ r.sky = body(m[1]); return; }
		if((m = t.match(/^近代 (.+)$/))){ r.sky = list([r.sky, m[1]], '／'); return; }
		if((m = t.match(/^希伯来 (.+)$/))){ r.letter = raw(m[1].replace(/\(大陆派\)$/, '')); return; }
		if((m = t.match(/^路径 (\d+)$/))){ r.path = raw(m[1]); return; }
		if((m = t.match(/^路径连 (.+)$/))){ r.path = join([r.path, raw(m[1])], ' '); return; }
		if((m = t.match(/^元素之根 Root of (.+)$/))){ r.sky = `${{ Fire: '火', Water: '水', Air: '风', Earth: '土' }[m[1]] || m[1]}之根`; return; }
		if((m = t.match(/^([火水风土]中[火水风土]) /))){ r.sky = m[1]; return; }
		if((m = t.match(/^象限 (.+)$/))){ r.span = list(m[1].replace(/\(.*$/, '').split('–')); return; }
		if((m = t.match(/^(\d+)˚(.+?)→(\d+)˚(.+)$/))){ r.span = `${m[2]}${m[1]}˚至${m[4]}${m[3]}˚`; return; }
		if((m = t.match(/^([A-Z][a-z]+) ([\u4e00-\u9fff]+)$/))){ r.seph = m[2]; return; }
		r.span = r.span ? list([r.span, t]) : t;
	});
	return r;
}
// 同一花色快照里有时写「钱币」有时写「星币」,报告统一
const suit = (t)=>`${t || ''}`.replace(/星币/g, '钱币');
// 尊位:「弱(左邻:中立;右邻水敌对·削弱)」
function dignityOf(v){
	const m = `${v || ''}`.match(/^(.+?)\((.+)\)$/);
	return m ? join([strong(m[1]), list(m[2].split('；'), '；')], ' ') : v;
}
const between = (t, a, b)=>{ const i = t.indexOf(a); if(i < 0){ return ''; } const j = t.indexOf(b, i); return t.slice(i + a.length, j < 0 ? undefined : j); };

function overview(snap){
	const lines = snap.lines(T1);
	const m = (lines[0] || '').match(/^【(.+?)】(.*?)(?:\((种子:(.+?)|实体牌[：:].*?)\))?$/) || [];
	const set = (lines.find((l)=>/^设置[:：]/.test(l)) || '').replace(/^设置[:：]\s*/, '').split(' · ').filter(Boolean);
	const one = (k)=>(lines.find((l)=>l.indexOf(k) === 0) || '').slice(k.length).replace(/^[（(].*?[)）]/, '').replace(/^[:：]\s*/, '');
	const sw = (l)=>l.map((x)=>x.replace(/ ON$/, '开').replace(/ OFF$/, '关').replace(/^变体 (.)$/, '字母与路径变体 $1'));
	return { deck: (m[1] || '').replace(/\((\d+)[^)]*\)$/, '（$1 张）'), spread: m[2] || '', seed: m[4] || '', manual: /^实体牌/.test(m[3] || ''), set: sw(set), ask: one('所问'), sig: one('指示牌'), bottom: one('牌底牌'), cut: one('切牌'), first: one('单张逆位占卜'), selfAsk: (lines.find((l)=>/可就此牌自问/.test(l)) || '').replace(/^.*?[:：]/, '').split('；').filter(Boolean) };
}

// 「约 9 月(旬星日期段 09-02~09-11)」 → 时机、日期
function whenOf(t){
	const m = `${t || ''}`.match(/^(.+?)\(旬星日期段 (.+?)\)$/);
	const v = m ? m[1] : `${t || ''}`;
	return { when: v.replace(/^约 (\d+) 月$/, '约 $1 个月').replace(/^大牌：时机由命运定，难以精确计时$/, '难定').replace(/，具体多久说不准$/, ''), days: m ? raw(m[2].replace('~', '–')) : '' };
}

export function buildTarotDoc(snap, { level } = {}){
	const rows = snap.table(T2) ? snap.table(T2).rows : [];
	if(!rows.length){ return null; }
	const curated = level === 'curated';
	const o = overview(snap);
	const tarotLike = rows.some((r)=>/ of (Wands|Cups|Swords|Pentacles|Disks|Coins)/.test(r[2]) || /占星|希伯来/.test(r[4]));
	const head = infoHead({ ...snap, kvs: ()=>snap.kvs(T1).filter((it)=>it.k === '起卦时间') }, { from: T1, when: '起卦时间' }).concat([
		{ k: '所问', v: raw(o.ask) },
		{ k: '牌组', v: o.deck },
		{ k: '牌阵', v: o.spread },
		{ k: '指示牌', v: o.sig ? zhName(o.sig) : '' },
	]).filter((it)=>!isBlankCell(it.v));
	const all = snap.lines(T4);
	const find = (k)=>all.find((l)=>l.indexOf(k) === 0) || '';

	// ── 牌阵:一张牌一行
	const cards = rows.map((r)=>{
		const p = r[0].match(/^位置(\d+)\((.+)\)$/) || [];
		return { n: p[1] || '', at: p[2] || r[0], ask: r[1], name: r[2], face: r[3], sky: r[4], say: r[5], dig: r[6], over: '' };
	});
	const sameAsk = cards.length > 3 && cards.every((c)=>c.ask === cards[0].ask);
	const place = (c)=>(c.at === c.n || /^位\d+$/.test(c.at) ? raw(c.n) : (c.at.indexOf(`${c.n} `) === 0 ? c.at.replace(/^(\d+) [A-Za-z]+ /, '$1 ') : (cards.length > 1 ? join([raw(c.n), c.at], ' ') : c.at)));
	const allUp = cards.every((c)=>c.face === '正位');
	const timing = find('计时(');
	const timeKind = between(timing, '计时(', ')');
	const timeParts = timing.replace(/^计时\(.*?\):/, '').split(' ｜ ').filter(Boolean);
	const perCard = timeParts.length === cards.length && timeParts.every((x)=>/ → /.test(x)) && !/^另取|^翻牌/.test(timeParts[0]);
	const times = perCard ? timeParts.map((x)=>whenOf(x.split(' → ').slice(1).join(' → '))) : [];
	const hasTime = times.some((x)=>!isBlankCell(x.when));
	const spread = section('paizhen', 'chart', '牌阵', [
		both((nm)=>trimTable(table(['位置', '位置含义', '牌', '正逆', '要义', '尊位'].concat(curated && hasTime ? ['时机'] : []), cards.map((c, i)=>[
			place(c), sameAsk ? '' : c.ask.replace(/·元素(.)$/, '，宜$1'), strong(nm(c.name)), allUp ? '' : c.face, c.say, NONE.test(c.dig) ? '' : dignityOf(c.dig),
		].concat(curated && hasTime ? [times[i].when] : []))))),
		sameAsk ? note(/宫义/.test(cards[0].ask) ? '第几张就落在第几宫，牌义与宫义合看。' : cards[0].ask) : null,
		both((nm)=>kvs([
			{ k: '牌底牌', v: o.bottom ? join([nm(o.bottom.replace(/\([^)]*\)——.*$/, '')), (o.bottom.match(/\((正位|逆位)\)/) || [])[1]], ' ') : '', hint: '全局的基调' },
			{ k: '切牌', v: o.cut ? join([nm(o.cut.replace(/\([^)]*\)——.*$/, '')), (o.cut.match(/\((正位|逆位)\)/) || [])[1]], ' ') : '', hint: '问卜者的心态' },
		])),
		both((nm)=>{
			const over = snap.lines(T2).map((l)=>l.match(/^加盖：位置(\d+) (.+?) → 盖 (.+?)\((正位|逆位)\)：(.+)$/)).filter(Boolean);
			return over.length ? table(['被盖的大牌', '盖上的牌', '正逆', '要义'], over.map((m)=>[m[2], strong(nm(m[3])), m[4], m[5]])) : null;
		}),
		o.first ? firstBlock(o) : null,
	], { from: [T1, T2] });

	// ── 定局
	const yes = find('Yes/No=');
	const ym = yes.match(/^Yes\/No=(.+?)\((.+?),score (-?[\d.]+)\)/) || [];
	const quint = ((yes.match(/精华牌 (.+)$/) || [])[1] || '').replace(/\(愚人廿二口径\)$/, '');
	// 是与否、精华牌是全盘的结论,写在题头:牌阵再长也留在第一页
	head.push(
		{ k: '是与否', v: ym[1] ? join([strong(ym[1].replace(/^(?:YES|NO|MAYBE) /, '')), ym[2], join([raw(ym[3].replace('-', '−')), '分'], ' ')], ' · ') : '' },
		{ k: '精华牌', v: quint ? zhName(quint) : '' },
	);
	const omen = all.filter((l)=>l.indexOf('征象:') === 0).map((l)=>{ const m = l.match(/^征象:(.+?)\((.+?)\)——(.+)$/); return m ? { k: m[1], cards: m[2].split('、'), say: m[3] } : null; }).filter(Boolean);
	const courts = all.filter((l)=>l.indexOf('宫廷指认') === 0).map((l)=>l.match(/^宫廷指认：(.+?)=(.+?\))；(.+?)(?:;(.+?))?\(先人物解/)).filter(Boolean);
	const guards = all.filter((l)=>/^护栏：/.test(l)).map((l)=>l.replace(/^护栏：/, ''));
	const add = find('数值加法').replace(/^数值加法：/, '').split(' · ').filter(Boolean).map((x)=>x.match(/^(底层|外显|左\/承受|右\/主动) (.+)$/)).filter((m)=>m && !NONE.test(m[2]));
	const clar = find('澄清牌:').replace(/^澄清牌:/, '').split(' — ');
	const verdict = section('dingju', 'pattern', '定局', [
		both((nm)=>kvs([
			{ k: '澄清牌', v: clar[0] ? nm(clar[0]) : '', hint: clar[1] || '' },
			...add.map((m)=>({ k: `数值加法 ${m[1]}`, v: nm(m[2]) })),
			...(perCard ? [] : timeParts.map((x)=>({ k: `计时（${timeKind}）`, v: x }))),
		])),
		omen.length ? table(['征象', '牌', '说明'], omen.map((x)=>[strong(x.k), list(x.cards.map(suit)), x.say])) : null,
		guards.length ? note(guards.join('')) : null,
		courts.length ? table(['宫廷牌', '代表的人', '外貌', '星座'], courts.map((m)=>[suit(m[1]), m[2], looks(m[3]), (m[4] || '').replace(/^单座制约/, '').replace(/^伴牌检测：更似/, '更像')])) : null,
		courts.length ? note('宫廷牌先当人物看，对不上再当事件看。') : null,
	], { from: [T4] });

	// ── 综合
	const sum = summary(snap, tarotLike);
	// ── 牌与牌的关系
	const relation = pairs(snap, all, cards, curated);
	// ── 占象与时机
	const sky = cards.map((c)=>signsOf(c.sky));
	const detail = section('zhanxiang', 'detail', hasTime ? '占象与时机' : '占象', both((nm)=>trimTable(table(['牌', '题名', '星象', '度数段', '希伯来字母', '路径', '质点', '时机', '旬日期'], cards.map((c, i)=>[
		nm(c.name), sky[i].theme, sky[i].sky, sky[i].span, sky[i].letter, sky[i].path, sky[i].seph, perCard ? times[i].when : '', perCard ? times[i].days : '',
	])))), { level: 'full', from: [T2, T4] });
	const shown = sky.some((x)=>Object.keys(x).some((k)=>!isBlankCell(x[k]))) || hasTime;

	const used = [T1, T2, T3, T4, T5, T6, T7, T8];
	return {
		key: 'tarot', tech: '塔罗', title: '塔罗', head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [spread, relation, verdict, sum, lenormand(snap), life(snap), key(snap), shown ? detail : null,
			...restSections(snap, used), glossary(o, tarotLike, { cards, perCard, timeKind, hasTime })].filter(Boolean),
	};
}

function firstBlock(o){
	const m = o.first.match(/^翻至第(\d+)张现逆位\((.+?)\)——(.+)$/);
	return kvs([
		{ k: '首张逆位', v: m ? join([{ k: 'nth', v: Number(m[1]), u: '张' }, m[2]], ' · ') : o.first, hint: m ? m[3] : '' },
		{ k: '可就此牌自问', v: list(o.selfAsk.map((x)=>x), ' ') },
	]);
}

const DIGIT = '一二三四五六七八九十';
const COUNT = /^([\u4e00-\u9fff]+?)\s*[×]?(\d+)$/;
const counts = (t)=>list(t.split(/\s+/).map((x)=>{ const m = x.match(COUNT); return m ? join([m[1], raw(m[2])], ' ') : x; }));
// 「星座聚集:处女×2(勤谨挑剔)、金牛×2(沉稳固执)」
const groups = (t)=>list(t.split('、').map((x)=>{ const m = x.match(/^(.+?)×(\d+)(?:\((.+)\))?$/); return m ? join([join([m[1], raw(`×${m[2]}`)], ' '), m[3] ? `（${m[3]}）` : ''], '') : x; }));

// 「发深」写全成「头发深」:单写一个「发」,繁体会转成「發」
const looks = (v)=>`${v || ''}`.replace(/^发/, '头发').replace(/([,，])眼/, '，眼睛');
function summary(snap, tarotLike){
	const text = snap.lines(T3).join('；');
	if(!text || !tarotLike){ return null; }
	const KEYS = ['花色', '元素', '主导元素', '正逆', '逆位诊断', '极性', '大牌占比', '重复数字', '三态', '行星主题线', '星座聚集', '四要素互动(简法)'];
	const parts = text.split(new RegExp(`；(?=(?:${KEYS.map((k)=>k.replace(/[()]/g, '\\$&')).join('|')}|全为小牌|大牌超常态比)(?:：|——|\\())`));
	const get = (k)=>(parts.find((p)=>p.indexOf(`${k}：`) === 0) || '').slice(k.length + 1);
	const [suits, big] = get('花色').split(' | ');
	const major = (big || '').match(/大牌(\d+) 宫廷(\d+)/) || [];
	const dom = get('主导元素').match(/^(.)\((.+)\)$/) || [];
	const pol = get('极性').match(/^阳\(火风\)(\d+) 阴\(水土\)(\d+)→(.+)$/) || [];
	const mode = get('三态').match(/^(.+?)→偏(.+?)\((.+)\)$/) || [];
	const pct = get('大牌占比').match(/^(\d+%)(?:\((.+)\))?$/) || [];
	const mix = get('四要素互动(简法)').split('；').filter(Boolean);
	const extra = parts.filter((p)=>/^(全为小牌|大牌超常态比)/.test(p));
	const total = (suits || '').match(/\d+/g) || [];
	return section('zongduan', 'pattern', '综合', kvs([
		{ k: '花色', v: total.some((n)=>Number(n)) ? counts(suits) : '' },
		{ k: '大牌', v: major[1] ? raw(major[1]) : '', hint: list([pct[1] ? raw(pct[1]) : '', extra[0] || (pct[2] ? '大牌多，事关命运或重大主题' : '')]) },
		{ k: '宫廷牌', v: major[2] && major[2] !== '0' ? raw(major[2]) : '' },
		{ k: '元素', v: total.some((n)=>Number(n)) ? counts(get('元素')) : '' },
		{ k: '主导元素', v: dom[1], hint: dom[2] },
		{ k: '正逆', v: counts(get('正逆')) },
		{ k: '逆位诊断', v: get('逆位诊断') },
		{ k: '阴阳', v: pol[1] ? list([join(['阳（火风）', raw(pol[1])], ' '), join(['阴（水土）', raw(pol[2])], ' ')]) : '', hint: pol[3] },
		{ k: '三态', v: mode[1] ? counts(mode[1]) : '', hint: mode[2] ? list([`偏${mode[2]}`, mode[3]]) : '' },
		{ k: '重复数字', v: get('重复数字') ? list(get('重复数字').split('、').map((x)=>{ const m = x.match(/^(.+?)×(\d+)$/); return m ? join([raw(DIGIT.indexOf(m[1]) + 1 || m[1]), `（${m[2]} 张）`], '') : x; })) : '' },
		{ k: '行星主题', v: get('行星主题线') ? groups(get('行星主题线')) : '' },
		{ k: '星座聚集', v: get('星座聚集') ? groups(get('星座聚集')) : '' },
		...mix.map((x)=>{
			const m = x.match(/^(?:同类同现|异类同现) (.+?)=(.+)$/);
			const miss = x.match(/^缺(.+?)=/);
			if(miss){ return { k: '所缺元素', v: list(miss[1].split('、')) }; }
			return m ? { k: m[2] === '气机相生' ? '相助的元素' : '相制的元素', v: list(m[1].split('/')) } : { k: '元素配合', v: x };
		}),
	]), { from: [T3] });
}

const here = (t)=>t.replace(/\(同阵相会!\)$/, '（同在阵中）');
function pairs(snap, all, cards, curated){
	const read = {};
	const big = [];
	const mate = [];
	snap.lines(T5).forEach((l)=>{
		let m;
		if((m = l.match(/^配偶对 (.+?)×(.+?)：(.+)$/))){ mate.push([list([m[1], m[2]], ' × '), m[3]]); return; }
		if((m = l.match(/^([^:×]+?)×([^:×]+?):(.+)$/))){ read[`${m[1]}×${m[2]}`] = m[3].split('；').filter((x)=>!/直视观者/.test(x)); if(/直视观者/.test(m[3])){ m[3].split('；').filter((x)=>/直视观者/.test(x)).forEach((x)=>{ const w = x.replace(/直视观者.*$/, ''); if(big.every((b)=>b.front !== w)){ big.push({ front: w }); } }); } return; }
		if((m = l.match(/^(.+?):((?:十进对|和21补牌)=.+)$/))){ const g = (k)=>((m[2].match(new RegExp(`${k}=([^；]+)`)) || [])[1] || ''); big.push({ name: m[1], ten: g('十进对'), sum: g('和21补牌') }); }
	});
	// 逐牌详解写「钱币九」、对读写「星币九」,对的时候统一
	const same = (s)=>cardName(s).zh.replace(/^星币/, '钱币').replace(/侍从|公主/, '侍');
	const near = Object.keys(read).map((k)=>({ k: k.split('×').map(same).join('×'), v: read[k] }));
	const list2 = cards.slice(0, -1).map((c, i)=>({ a: c.name, b: cards[i + 1].name, n: i + 1, say: (near.find((x)=>x.k === `${same(c.name)}×${same(cards[i + 1].name)}`) || {}).v || [] }));
	// 相邻串就是牌阵的次序,两张之间没有话可说的不列
	const rows = list2.filter((x)=>x.say.length);
	const line = (k)=>(all.find((l)=>l.indexOf(k) === 0) || '').replace(/^[^:：]*[:：]\s*/, '');
	const mirror = line('镜像对').split('　').filter(Boolean).map((x)=>x.split('×'));
	const chain = line('计数链').split(' → ').filter(Boolean);
	const named = big.filter((b)=>b.name);
	const fronts = big.filter((b)=>b.front).map((b)=>b.front);
	return section('paiji', 'relation', '牌与牌', [
		both((nm)=>(rows.length ? table(['相邻两牌', '关系'], rows.map((x)=>[list([nm(x.a), nm(x.b)], ' × '), list(x.say.map(suit), '；')])) : null)),
		both((nm)=>kvs([
			{ k: '首尾呼应', v: mirror[0] ? list(mirror[0].map(nm), ' × ') : '' },
			{ k: '镜像对', v: mirror.length > 1 && !curated ? list(mirror.slice(1).map((p)=>list(p.map(nm), ' × ')), '；') : '' },
			{ k: '计数链', v: chain.length ? list(chain.map(nm), ' → ') : '' },
			{ k: '面向观者', v: fronts.length ? list(fronts) : '', hint: '请人自省，讯息指向问者本人' },
		])),
		named.length ? trimTable(table(['大牌', '十进对', '和为 21 的补牌'], named.map((b)=>[strong(b.name), here(b.ten), here(b.sum)]))) : null,
		mate.length ? table(['配偶牌', '说明'], mate) : null,
	], { from: [T4, T5] });
}

function life(snap){
	const l = snap.lines(T6);
	const m = (l[0] || '').match(/^人格 (.+?) · 灵魂 (.+)$/) || [];
	const y = (l[1] || '').match(/^(\d+) 流年牌[:：](.+)$/) || [];
	return section('shengming', 'timeline', '生命牌', both((nm)=>kvs([
		{ k: '人格牌', v: m[1] ? nm(m[1]) : '' }, { k: '灵魂牌', v: m[2] ? nm(m[2]) : '' }, { k: y[1] ? `${y[1]} 年流年牌` : '流年牌', v: y[2] ? nm(y[2]) : '' },
	])), { from: [T6] });
}

function key(snap){
	const l = snap.lines(T7);
	const ops = l.map((x)=>x.match(/^操作(\d+) (.+?)→落「(.+?)」\(堆(\d+)张\)；计数链：(.+)$/)).filter(Boolean);
	const rest = l.filter((x)=>!/^操作\d|^（单张牌阵|^收束/.test(x));
	return section('kaiyao', 'detail', '开钥五操作', [
		both((nm)=>(ops.length ? table(['步', '分法', '指示牌落在', '堆中张数', '计数链'], ops.map((m)=>[raw(m[1]), m[2], strong(m[3].replace(/\(.*\)$/, '')), raw(m[4]), NONE.test(m[5]) ? '' : list(m[5].split(' → ').map(nm), ' → ')])) : null)),
		...rest.map((x)=>para(x)),
	], { from: [T7] });
}

function lenormand(snap){
	const l = snap.lines(T8);
	if(!l.length){ return null; }
	const get = (k)=>(l.find((x)=>x.indexOf(k) === 0) || '').slice(k.length).replace(/^[（(].*?[)）]/, '').replace(/^[:：]/, '');
	const cards = (t, sep)=>{ const a = `${t || ''}`.split(sep || '·').filter((x)=>x && !NONE.test(x)); return a.length ? list(a) : ''; };
	const who = (l.find((x)=>/^男（/.test(x)) || '').split('　').map((x)=>x.match(/^(男|女)（(.+?)）：(.+)$/)).filter(Boolean);
	const seat = (t)=>{ const m = t.match(/^行(\d+) 列(\d+)$/); return m ? `第 ${m[1]} 行第 ${m[2]} 列` : t; };
	const mean = (l.find((x)=>/^显意/.test(x)) || '').split('　').map((x)=>x.replace(/^.*?：/, ''));
	const house = l.map((x)=>x.match(/^(\d+)\. (.+)$/)).filter(Boolean);
	return section('zuhe', 'pattern', '组合读法', [
		kvs([
			{ k: '成句', v: get('◆ 成句(名词×修饰)') || get('◆ 成句') },
			{ k: '焦点', v: get('焦点') }, { k: '环绕', v: cards(get('环绕'), '、') },
			...who.map((m)=>({ k: m[1] === '男' ? '男方所在' : '女方所在', v: join([m[2], seat(m[3])], ' · ') })),
			{ k: '过去', v: cards(get('过去')) }, { k: '未来', v: cards(get('未来')) },
			{ k: '显于外（上）', v: cards(mean[0]) }, { k: '藏于内（下）', v: cards(mean[1]) },
			{ k: '男方跳马', v: cards(get('男·跳马')) }, { k: '四角结论', v: cards(get('四角')) },
		]),
		house.length ? table(['宫位', '叠读'], house.map((m)=>[raw(m[1]), m[2]])) : null,
	], { from: [T8] });
}

function glossary(o, tarotLike, { cards, perCard, timeKind, hasTime }){
	const has = (f)=>cards.some(f);
	return section('koujing', 'glossary', '读法与口径', [
		kvs([
			{ k: '设置', v: list(o.set) },
			{ k: '抽牌', v: o.manual ? '实体牌，按报出的牌面成阵' : (/^真随机/.test(o.seed) ? '真随机' : '') },
			{ k: '种子', v: o.manual || /^真随机/.test(o.seed) ? '' : raw(o.seed) },
			has((c)=>c.face === '横置') ? { k: '横置', v: '横压在第一张牌上，不分正逆，按正位读。' } : null,
			has((c)=>!NONE.test(c.dig)) ? { k: '尊位', v: '看左右相邻的牌：同元素最强，火风、水土相助，火水、风土相克。' } : null,
			perCard && hasTime && timeKind === '花色单位' ? { k: '时机', v: '权杖以日计，圣杯以周计，宝剑以时辰计，钱币以月计；大牌难定时日。' } : null,
			tarotLike && has((c)=>/^"/.test(c.sky)) ? { k: '旬日期', v: '数字牌对应的十度旬，太阳每年经过它的日子。' } : null,
		]),
	], { from: [T1] });
}
