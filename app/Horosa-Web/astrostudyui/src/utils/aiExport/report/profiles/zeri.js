// 择日十门:天星、奇门、老黄历、八字、太乙、紫微、六壬、三式、七政、印度。搜索三段由 zeriKit 排,盘的部分交给各门自己的版式。
import { gz, raw, list, join, stage } from '../cells';
import { GAN, TEN_GOD_FULL } from '../ganzhi';
import { readSnapshot } from '../snapshotDoc';
import { innerText, natalSections, basisOf } from './auxKit';
import { fullName } from '../natalFacts';
import { REPORT_PARTS } from './parts';
import { tianxingReading } from '../../../../components/zeri/zeriSkyReading';
import { zeriDoc, withoutSearch, readSearch, weekOf } from './zeriKit';
import { word } from './almanacKit';
import { buildBaziDoc } from './bazi';
import { buildLiurengDoc } from './liureng';
import { buildQimenDoc } from './qimen';
import { buildTaiyiDoc } from './taiyi';
import { buildSanshiDoc } from './sanshiunited';
import { buildZiweiDoc } from './ziwei';
import { buildGuolaoDoc } from './guolao';
import { buildIndiaDoc } from './indiachart';
import { NAKSHATRAS } from './indiachartMath';
import { buildHuangliDoc } from './huangli';

const I = '起盘信息';
// 八字的读数逐柱连写:「年比肩 月正官 日日元 时食神」「年丁、己 月癸」「年死 月养」「日空戌亥」「时壁上土 月钗钏金」,只看一柱时「时柱:食神」;旧存档的十神是一字简称「年比 月官」
const STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const godName = (x)=>TEN_GOD_FULL[x] || (Object.keys(TEN_GOD_FULL).some((k)=>TEN_GOD_FULL[k] === x) ? x : '');
function baziFact(text, { want = '' } = {}){
	// 「年柱支午·日柱支亥」:哪两柱条件里已经写着,这里只写两个字
	const two = text.match(/^([年月日时])柱([干支])(.)·([年月日时])柱\2(.)$/);
	if(two && [two[1], two[4]].every((x)=>`${want || ''}`.indexOf(`${x}柱`) >= 0)){ return join([gz(two[3]), gz(two[5])], ' · '); }
	const hid = text.match(/^藏干[:：](\S+)$/);
	if(hid && hid[1].split('').every((x)=>GAN.indexOf(x) >= 0)){ return join(['藏干', list(hid[1].split('').map((x)=>gz(x)), ' ')], ' '); }
	const l = text.split(' ').map((x)=>x.match(/^([年月日时])(?:柱[:：])?(.+)$/));
	if(l.some((m)=>!m)){ return text; }
	const v = l.map((m)=>m[2]);
	const each = v.map((x)=>x.split(/[、,]/));
	const own = /^支十神/.test(want) ? '支' : (/^藏十神/.test(want) ? '支藏' : '干');
	if(each.every((a)=>a.every((x)=>x === '—' || godName(x)))){ return list(l.map((m, i)=>join([`${m[1]}${own}`, list(each[i].map((x)=>(x === '—' ? '无' : godName(x))), ' ')], ' '))); }
	if(each.every((a)=>a.every((x)=>x === '—' || GAN.indexOf(x) >= 0))){ return list(l.map((m, i)=>join([`${m[1]}支藏`, list(each[i].map((x)=>(x === '—' ? '无' : gz(x))), ' ')], ' '))); }
	if(v.every((x)=>STAGES.indexOf(x) >= 0)){ return list(l.map((m)=>join([`${m[1]}柱`, stage(m[2])], ' '))); }
	if(v.every((x)=>/^空..$/.test(x))){ return list(l.map((m)=>`${m[1]}柱空亡 ${m[2].slice(1)}`)); }
	if(v.every((x)=>/^..[金木水火土]$/.test(x))){ return list(l.map((m)=>join([`${m[1]}柱`, m[2]], ' '))); }
	return text;
}
// 太乙的将、参、基写成全名
const TAIYI_NAME = { 主大: '主大将', 主参: '主参将', 客大: '客大将', 客参: '客参将', 定大: '定大将', 定参: '定参将' };
// 「格局:客参将格」「主算数理:长数」:名目条件里已经写着的不重复
const taiyiOwn = (text, want)=>text.replace(/^(格局|([主客定]算)数理)[:：](?=.)/, (m, a, b)=>(`${want || ''}`.indexOf(b || a) >= 0 ? '' : m));
const taiyiFact = (text, { want } = {})=>{
	const era = text.match(/^三元:(.元)\(((?:年计)?第.纪第.元)\)$/);
	if(era){ return join([`三元:${era[1]}`, era[2]], ' · '); }
	const own = taiyiOwn(text, want);
	const s = taiyiFull(own);
	return own !== text && s.indexOf('、') > 0 ? list(s.split('、')) : s;
};
const taiyiFull = (text)=>text.replace(/([主客定][大参])(?=、|；|;|$)/g, (m)=>TAIYI_NAME[m] || m).replace(/^主(\d+)·客(\d+)·定(\d+)$/, '主算$1·客算$2·定算$3').replace(/^主将(\d+)·客将(\d+)·定将(\d+)$/, '主将$1宫·客将$2宫·定将$3宫').replace(/^(.宫):空$/, '$1:无').replace(/^三元:(.元)\(\?\)$/, '三元:$1');
// 奇门:「命中 丙@坎1宫/兑7宫(未足全部在场)」「青龙回首@坤2宫；飞鸟跌穴:无」「巽4宫=驿马+门迫、中5宫=—」拆成一项项(旧存档写「驿马门迫」)
const MARKS = /空亡|驿马|击刑|入墓|庚\/虎|门迫|门克宫|宫克门|门生宫|宫生门|比和/g;
function qimenOne(x){
	const part = /\(未足全部在场\)$/.test(x) ? '部分在场' : '';
	const v = x.replace(/\(未足全部在场\)$/, '');
	const at = v.match(/^(.+?)@(.+)$/);
	if(at){ return join([at[1], list(at[2].split('/')), part], ' · '); }
	const eq = v.match(/^(.\d宫)=(.*)$/);
	if(eq){ const l = eq[2].match(MARKS); return join([eq[1], eq[2] === '—' ? '无' : (l && l.join('') === eq[2].replace(/\+/g, '') ? list(l) : eq[2])], ' '); }
	const no = v.match(/^([^:]+):无$/);
	return no ? join([no[1], '未出现'], ' ') : v;
}
function qimenFact(text){
	const v = `${text}`.replace(/^命中 /, '');
	if(!/[@]|.\d宫=|:无(?:；|$)/.test(v)){ return text; }
	const semi = v.split('；');
	const all0 = semi.length > 1 ? semi : v.split('、');
	// 几样里只写出现的;一样都没有才写未出现
	const here = all0.filter((x)=>!/:无$/.test(x));
	const all = here.length ? here : all0;
	return all.length > 1 ? list(all.map(qimenOne), '；') : qimenOne(all[0]);
}
// 「青龙回首/飞鸟跌穴」几样任一:分开译,斜线两边留空
const qimenWant = (v)=>(/@.\d宫/.test(v) ? qimenOne(v) : (/^[^:：()（）/]+(?:\/[^:：()（）/]+)+$/.test(v) ? list(v.split('/'), ' / ') : v));
// 三式的条件前面带着是哪一式
const sanshiFact = (text, leaf)=>(leaf.school === '奇门' ? qimenFact(text) : (leaf.school === '太乙' ? taiyiFact(text, leaf) : text));
// 老黄历的冲煞写成「冲猪(辛亥) 煞东」,旧存档是「冲猪((辛亥)猪) 煞东」
const huangliFact = (text)=>text.replace(/^冲(.)\(\(?(..)\)?.?\) ?煞(.)$/, '冲$1($2)·煞$3').replace(/^(.+?)([:：].+?)[(（]\1[)）]$/, '$1$2');
// 天星的读数是引擎的一行紧凑写法,页面上已有拆成短话的读法,照它的
const SKY = [
	[/ 角距 .+·/, 'aspect'], [/在 \d+ 宫$/, 'in_house'], [/位含/, 'reception'], [/庙主=/, 'rulership'], [/ 尊贵[:：]/, 'dignity_state'], [/^月速/, 'considerations'], [/ 前=/, 'besieged'],
	[/^盘面七政/, 'chart_shape'], [/与点角距|^赤纬/, 'point_relation'], [/与点差/, 'fixed_star'], [/^\S+ [A-Za-z]+ = /, 'numeric'], [/^当地时刻/, 'day_window'], [/第一西没=/, 'royal_attendance'],
	[/得时档=|\(喜乐宫|[昼夜]盘$/, 'sect_joy'], [/单度主=/, 'degree_state'], [/第\d+旬/, 'decan_state'], [/^(龙脉|联结|木星|后天凶星|有情联结|孤月|非孤月)/, 'pattern_overview'], [/^终极主宰/, 'dispositor_cycle'],
	[/题主星=|^盘主=/, 'almuten_is'], [/^(Chol|Hot)/, 'temperament'], [/偶然分=/, 'accidental_score'], [/^命中[:：]/, 'classical_pattern'], [/^显赫 /, 'eminence_level'], [/^生命主=/, 'lifespan_state'],
	[/^映点 /, 'antiscia'], [/此刻非?值/, 'planetary_hour'], [/该学说记录|^[a-z0-9]+=/, 'light_dynamics'], [/在.+ \d+°/, 'in_sign'],
];
// 界面用英文、日文时,读法里的尊贵与相位换了长写(给界面的译文表认的);文档一律用同一套短写,译名由自己的词表管
const plainWords = (x)=>x.replace(/([庙旺陷弱])宫/g, '$1').replace(/三分位/g, '三分').replace(/([界面])位/g, '$1').replace(/三分相/g, '拱').replace(/四分相/g, '刑').replace(/六分相/g, '六合');
const skyWord = (x)=>(x === '生命主受克' ? '生命主受到克伤' : plainWords(x));
const LIGHT = [[/^mover=/, 'translation'], [/^collector=/, 'collection'], [/^blocker=/, 'prohibition'], [/^frustrated=/, 'frustration'], [/^a=/, 'aversion'], [/^planet=[^·]+·at=/, 'bending'], [/^planet=[^·]+·to=/, 'refranation'], [/./, 'void']];
const DEGREE = [[/月站/, 'mansion'], [/单度/, 'monomoiria'], [/Darijan/, 'darijan'], [/./, 'quality']];
function skyFact(text, { want }){
	// 现在的快照已经写成话;旧存档是引擎的紧凑写法,往下照旧拆
	if(text.indexOf('；') >= 0 && !/尊贵[:：]/.test(text)){ return list(text.split('；').map(skyWord), '；'); }
	const kind = SKY.find((x)=>x[0].test(text));
	if(!kind){ return /^分布实况/.test(text) ? '' : text; }
	const w = `${want || ''}`;
	const item = kind[1] === 'light_dynamics' ? LIGHT.find((x)=>x[0].test(text))[1] : (kind[1] === 'degree_state' ? DEGREE.find((x)=>x[0].test(w))[1] : '');
	const said = tianxingReading(kind[1], { item }, text);
	return said && said.length ? list(said.map(skyWord), '；') : text;
}

// 盘的时刻,统一成「2026-12-25 15:13:00」
const stamp = (v)=>{ const m = `${v || ''}`.replace(/\//g, '-').match(/-?\d{1,6}-\d{1,2}-\d{1,2}(?: \d{1,2}:\d{2}(?::\d{2})?)?/); return m ? m[0] : ''; };
const castOf = (snap, keys)=>{ const l = snap.lines(I); const hit = keys.map((k)=>stamp(snap.kv(I, k))).filter(Boolean)[0]; return hit || stamp(l.find((x)=>/^\d{1,6}-\d{1,2}-\d{1,2} \d/.test(x))); };
const pillar = (v, u)=>{ const m = `${v}`.match(new RegExp(`(\\S\\S)${u}`)); return m ? gz(m[1]) : ''; };
const split = (v)=>{ const l = `${v || ''}`.split('·').map((x)=>x.trim()); return (i)=>(l[i] && l[i] !== '—' ? l[i] : ''); };

// 「时家奇门·置闰·转盘（排宫）·空亡日空·驿马日马·真太阳时·23点算第二天·置闰·超神满9天即闰（默认·主流）」
const QIMEN_KEYS = ['盘别', '起局', '排法', '空亡', '驿马', '时间', '换日'];
function qimenBasis(info){
	const l = `${info['参数'] || ''}`.replace(/[（(](?:默认|主流)[^（()）]*[)）]/g, '').split('·').filter(Boolean);
	const out = QIMEN_KEYS.map((k, i)=>({ k, v: `${l[i] || ''}`.replace(/^(空亡|驿马)(?=.)/, '') }));
	const rest = l.slice(QIMEN_KEYS.length).filter((x, i)=>i || x !== '置闰');
	return out.concat(rest.length ? [{ k: '置闰', v: list(rest, '；') }] : []);
}

// 搜索用的紫微设置与这张盘不同时逐项列出:「甲=A(工作台)≠B(显示盘)、……」
function ziweiBasis(info){
	const v = info['扫描口径'] || '';
	if(!v){ return []; }
	const diff = v.split(' —— ')[0].split('、').map((x)=>x.match(/^(.+?)=(.+?)\(工作台\)≠(.+?)\(显示盘\)$/)).filter(Boolean);
	return diff.length ? diff.map((m)=>({ k: m[1], v: join([join(['搜索用', m[2]], ' '), join(['本盘用', m[3]], ' ')], ' · ') })) : [{ k: '紫微设置', v: '与本盘相同' }];
}

// 印度:那一刻的五要素写在这一段的行上;旧存档是每条条件的读数都带一遍 —— 都收到入选表里写一遍,条件底下只留它自己的(宿足、落宫、五忌)
const LIMBS = /^(?:起时：)?Tithi (\d+)（(上|下)弦第(\d+)日）(?:·(周.))?·月宿 ([^·]+)·Yoga (\d+)·上升 ([^·]+)(?:·(.+))?$/;
const BODY = { Sun: '太阳', Moon: '月亮', Mars: '火星', Mercury: '水星', Jupiter: '木星', Venus: '金星', Saturn: '土星', Rahu: '罗睺', Ketu: '计都', Asc: '上升' };
const SIGN_AS = { 室女: '处女', 牡羊: '白羊', 宝瓶: '水瓶', 人马: '射手' };      // 与盘里的写法一致
// 月宿与盘里写法一致(中文带对应的宿名);Yoga 只有序号,补上通行的名字
const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
const nakName = (name)=>{ const n = NAKSHATRAS.find((x)=>x.name === name); return n ? `${n.zh}宿 ${n.name}` : name; };
const yogaName = (n)=>raw(YOGAS[n - 1] ? `${n} ${YOGAS[n - 1]}` : n);
function indiaLimbs(h){
	const m = [h.info].concat(h.got.map((g)=>g && g.got)).map((x)=>`${x || ''}`.match(LIMBS)).filter(Boolean)[0];
	return m ? [join([raw(m[1]), `${m[2]}弦第 ${m[3]} 日`], ' · '), word(m[4] || ''), nakName(m[5]), yogaName(m[6]), SIGN_AS[m[7]] || m[7]] : ['', '', '', '', ''];
}
function indiaFact(text){
	const m = text.match(LIMBS);
	if(!m){ return text; }
	return `${m[8] || ''}`.replace(/^([A-Z][a-z]+)宿足(\d)$/, (x, b, n)=>`${BODY[b] || b}在第 ${n} 足`).replace(/^([A-Z][a-z]+)落第(\d+)宫$/, (x, b, n)=>`${BODY[b] || b}落第 ${n} 宫`).replace(/^panchaka余(\d+)\((.+)\)$/, 'Panchaka 余 $1（$2）');
}

const KINDS = {
	bazizeri: {
		title: '八字择日', figure: false, cast: ['日期'], base: buildBaziDoc, fact: baziFact,
		infoHeads: ['年柱', '月柱', '日柱', '时柱'], info: (t)=>['年', '月', '日', '时'].map((u)=>pillar(t, u)),
	},
	taiyizeri: { title: '太乙择日', cast: ['日期'], base: buildTaiyiDoc, fact: taiyiFact, infoHeads: ['局', '太乙'], info: (t)=>{ const p = split(t); return [p(0), p(1).replace(/^太乙/, '')]; } },
	ziweizeri: {
		title: '紫微择日', cast: ['日期'], base: buildZiweiDoc, basis: ziweiBasis, fact: (t)=>t.replace(/^命宫在(.)[(（]命宫[)）]$/, '命宫在$1'),
		infoHeads: ['命宫', '命宫主星', '五行局', '年干四化'],
		seen: (got, info)=>{ const at = got.match(/^命宫在(.)$/); const m = got.match(/^命宫正曜[:：](.+)$/); return !!((at && info.indexOf(`命宫${at[1]}·`) === 0) || (m && split(info)(1) === m[1].replace(/、/g, ''))); },
		info: (t)=>{
			if(/年四化/.test(t)){ const p = split(t); return ['', '', '', list([p(0)].concat(p(1).split(' ')), ' ')]; }
			const p = split(t);
			const stars = p(1);
			return [stars ? gz(p(0).replace('命宫', '')) : '', stars === '空宫' ? '空宫' : list(stars.match(/天机|太阳|武曲|天同|廉贞|天府|太阴|贪狼|巨门|天相|天梁|七杀|破军|紫微/g) || [stars]), p(2), ''];
		},
	},
	liurengzeri: {
		title: '六壬择日', cast: ['日期', '直接时间'], base: buildLiurengDoc,
		infoHeads: ['课体', '三传'], info: (t)=>{ const p = split(t); return [p(0) ? `课·${p(0)}` : '', join(p(1).split('→').filter(Boolean).map((x)=>(x.charAt(0) === '空' ? join(['空', gz(x.slice(1))], ' ') : gz(x))), ' → ')]; },
	},
	sanshizeri: {
		title: '三式择日', cast: ['直接时间', '日期'], base: buildSanshiDoc, fact: sanshiFact, want: qimenWant,
		infoHeads: ['六壬课体', '奇门局', '太乙局'],
		info: (t)=>{ const l = `${t}`.split('·').filter((x)=>x && x !== '—'); const lr = l.filter((x)=>/课$|卦$/.test(x))[0]; const ty = l.filter((x)=>/[^元]局$/.test(x))[0]; const qm = l.filter((x)=>x !== lr && x !== ty); return [lr ? `课·${lr}` : '', list(qm, ' '), ty || '']; },
	},
	qizhengzeri: { title: '七政择日', cast: ['日期'], base: buildGuolaoDoc },
	indiazeri: { title: '印度择日', cast: [], base: buildIndiaDoc, fact: indiaFact, want: (v)=>v.replace(/^([A-Z][a-z]+)[:：](?=\w)/, '$1: ').replace(/室女|人马|宝瓶/g, (s)=>SIGN_AS[s]), seen: (got, info)=>!!got && `${info}`.indexOf(got) >= 0, infoHeads: ['Tithi 月相日', '星期', '月宿', 'Yoga', '上升'], info: (t, h)=>indiaLimbs(h) },
	huanglizeri: {
		title: '老黄历择日', figure: false, cast: ['公历'], base: buildHuangliDoc, fact: huangliFact, day: true, hitTitle: '入选日子',
		infoHeads: ['星期', '建除', '值宿', '黄黑道'], info: (t, h)=>{ const l = `${t}`.split('·'); const at = (re)=>l.find((x)=>re.test(x)) || ''; return [weekOf(h.from) ? word(weekOf(h.from)) : '', at(/^.日$/), at(/宿$/), word(at(/^[黄黑]道$/))]; },
	},
	qimenzeri: { title: '奇门择日', cast: ['日期'], base: buildQimenDoc, fact: qimenFact, want: qimenWant, infoHeads: ['局'], info: (t)=>[t], basis: qimenBasis },
	tianxing: { title: '天星择日', cast: ['时间'], base: skyBase, fact: skyFact, plain: true, baseFrom: ['选中时刻星盘'], basis: (info)=>[{ k: '搜索盘面', v: info['搜索盘面'] ? list(info['搜索盘面'].split(' · ').map((x)=>x.replace(/^宫制[：:]/, ''))) : '' }] },
};
const PAGE = { bazizeri: 'bazi', taiyizeri: 'taiyi', ziweizeri: 'ziwei', liurengzeri: 'liureng', sanshizeri: 'sanshiunited', qizhengzeri: 'guolao', indiazeri: 'indiachart', huanglizeri: 'calendar', qimenzeri: 'dunjia', tianxing: 'astrochart' };

// 天星:整张星盘收在一段里,段内用「· 段名」分开
const SKY_KEEP = { xingyao: true, liangguang: true, xiangwei: true, gongwei: true, jiena: true, weigong: true };
function skyBase(snap, ctx){
	const at = '选中时刻星盘';
	if(!snap.has(at)){ return null; }
	const text = `[${I}]\n${innerText(snap, at)}`;
	const parts = natalSections(text, { level: ctx.level, now: ctx.now || new Date(2000, 0, 1), extra: ctx.extra, from: [at] });
	const inner = readSnapshot(text);
	const base = basisOf(inner);
	const ids = Object.keys(parts).filter((id)=>id !== 'cike' && id !== 'ciyi');
	return {
		head: [
			{ k: '时刻', v: raw(stamp(snap.kv(I, '时间'))) }, { k: '昼夜', v: base.sect }, { k: '黄道', v: base.zodiac }, { k: '宫制', v: base.house },
			{ k: '真太阳时', v: base.solar ? raw(base.solar) : '' }, { k: '命主星', v: base.lord }, { k: '日主星', v: fullName(inner.kv(I, '日主星')) }, { k: '时主星', v: fullName(inner.kv(I, '时主星')) },
		],
		sections: ids.map((id)=>(SKY_KEEP[id] || id === 'koujing' ? parts[id] : { ...parts[id], level: 'full' })).filter((s)=>ctx.level === 'full' || s.level !== 'full'),
	};
}
// 第一页先放条件、入选时刻与选中时刻,盘里各节排在后面。命主一生的流转(大运、流年)对选时刻没有用:精选不出,完整档照列。「此刻」是按今天另算的(快照里没有),也用不上
const life = (s)=>(s.part === 'timeline' ? { level: 'full' } : {});
export const zeriBuild = (key)=>(snap, { now, level = 'curated', extra } = {})=>{
	if(!readSearch(snap)){ return null; }
	const kind = KINDS[key];
	const fullDoc = level === 'full';
	const own = (REPORT_PARTS[PAGE[key]] || { sections: {} }).sections;      // 六壬、八字的节来自哪几段,登记在 parts.js
	const rest = withoutSearch(snap);
	let base = null;
	if(rest.titles.length){
		try{ base = kind.base(rest, { now, level, extra }); }catch(e){ console.error(`[aiExport] ${key} 的盘没排出来:`, e); }
	}
	if(base){ base = { ...base, sections: base.sections.filter((s)=>s && s.id !== 'cike').map((s)=>({ ...s, lead: false, from: s.from || own[s.id] || [I], ...life(s) })).filter((s)=>fullDoc || s.level !== 'full') }; }
	return zeriDoc(snap, { key, title: kind.title, cfg: { ...kind, pages: `zeri ${PAGE[key]} glyphtext` }, base, castAt: castOf(snap, kind.cast), level });
};
