// 三式合一 · 导出文档。先是同一宫、同一支三家所见的合表,再分六壬、奇门、太乙三部分;三部分的零件取自各自那一门,这里只负责拼。
import { raw, gz, list, join, table, kvs, section, trimTable, isBlankCell } from '../cells';
import { readSnapshot } from '../snapshotDoc';
import { ZHI, elementOf, liuQin, relationOf } from '../ganzhi';
import { placeCell, solarCell, whenCell } from '../castInfo';
import { buildLiurengDoc } from './liureng';
import { gongCell, harmNote, hiddenStems, horseOf, keyingTable, layerItems, marksOf, patternTable, plateTable, qimenFacts, remedyBlocks, shenshaBlocks, strengthNote, topicBlocks, tradeTable, yongTable, panKind } from './qimen';
import { armyTable, baseTable, countTable, epochItems, gameSection, gejuTable, mansionTable, ringTable, taiyiFacts, taiyiZh, tyBasis, tyGong, verdictTable } from './taiyi';
import { restSections } from './kit';

const PALACE = ['正北坎宫', '东北艮宫', '正东震宫', '东南巽宫', '正南离宫', '西南坤宫', '正西兑宫', '西北乾宫'];
// 十六宫的次序;四隅与四正上写奇门(一宫一次),各支写六壬与星盘
const RING = ['子', '丑', '艮', '寅', '卯', '辰', '巽', '巳', '午', '未', '坤', '申', '酉', '戌', '乾', '亥', '中'];
const SEAT = { 子: '坎', 艮: '艮', 卯: '震', 巽: '巽', 午: '离', 坤: '坤', 酉: '兑', 乾: '乾', 中: '中' };
const none = (v)=>(/^(无|—|-)?$/.test(`${v || ''}`.trim()) ? '' : `${v}`.trim());
// 奇门、太乙的段在这份快照里带前缀
const ofQimen = (t)=>(t === '八宫详解' ? t : `奇门${t}`);
const ofTaiyi = (t)=>({ 太乙盘: '太乙', 十六宫标记: '太乙十六宫' }[t] || `太乙${t}`);

// 八个宫段:每支的六壬天盘神将、人事宫位、虚实、星盘
function branchFacts(snap){
	const out = {};
	const more = [], jiuxing = {};   // jiuxing:每宫的奇门九星(写在宫段开头)
	let at = null, ra = false;
	PALACE.forEach((title)=>snap.lines(title).forEach((l)=>{
		const h = l.match(/^「([子丑寅卯辰巳午未申酉戌亥])-(.+)」$/);
		if(h){ at = { sign: h[2], up: '', god: '', house: '', state: [], stars: [] }; out[h[1]] = at; return; }
		const dun = l.match(/^遁甲：.*九星：([^；]+)；/);
		if(dun){ jiuxing[title.charAt(2)] = dun[1]; }
		if(!at || /^遁甲：/.test(l)){ return; }
		const lr = l.match(/^六壬：天盘：(.*?)；神将：(.*)$/);
		if(lr){ at.up = none(lr[1]); at.god = none(lr[2]); return; }
		const m = l.match(/^(人事宫位|虚实|星盘)：(.+)$/);
		if(!m){ if(more.indexOf(l) < 0){ more.push(l); } return; }
		if(m[1] === '人事宫位'){ at.house = m[2].replace(/^第\s*|\s*宫$/g, ''); return; }
		if(m[1] === '虚实'){ at.state = m[2].split('；').map((x)=>x.replace(/^(虚|实)（(.+?)(?:旬空|柱地支)）$/, '$1 $2')); return; }
		at.stars = m[2].split('；').map((x)=>none(x)).filter(Boolean).map((v)=>{
			const x = v.match(/^(\S+?)\s*\((\d+)th;\s*(.*?)\)\s*(\d+)[°˚](\d+)(R?)(（赤经）)?$/);
			if(!x){ return { name: v, bare: true, rules: '' }; }   // 认不出写法的照原样留着,不丢
			if(x[7]){ ra = true; }
			return { name: x[1], house: x[2], rules: x[3].replace(/^-$/, ''), d: x[4], m: x[5], r: !!x[6] };
		});
	}));
	return { by: out, more, jiuxing, ra };
}

// 六壬:把这份快照里的各段换成独立六壬快照的段名与表头,交给六壬那一门去排
function liurengText(snap, b, pillars){
	const dayGan = `${pillars[2] || ''}`.charAt(0);
	const L = [];
	const put = (title, lines)=>{ if(lines.length){ L.push(`[${title}]`, ...lines, ''); } };
	const course = (snap.lines('六壬大格').join('；').match(/当前课式：([^；]+)/) || [])[1] || '';
	put('起盘信息', [`日期：${snap.kv('起盘信息', '直接时间')}`, `四柱：${pillars.map((x, i)=>`${x}${'年月日时'.charAt(i)}`).join(' ')}`]);
	put('十二地盘/十二天盘/十二贵神对应', ['| 序 | 地盘 | 天盘 | 贵神 |', '| --- | --- | --- | --- |'].concat(ZHI.filter((z)=>b.by[z] && b.by[z].up).map((z, i)=>`| ${i + 1} | ${z} | ${b.by[z].up} | ${b.by[z].god} |`)));
	const ke = snap.lines('大六壬').map((l)=>l.match(/^([一二三四]课)：(.)(.)(.*)$/)).filter(Boolean);
	const year = (snap.lines('年命上神').join('；').match(/行年(.)——/) || [])[1];
	put('行年', year ? [`行年干支：${year}`] : []);
	put('四课', ke.map((m)=>`${m[1]}：地盘=${m[2]}，天盘=${m[3]}，贵神=${m[4]}`));
	const chuan = snap.lines('大六壬').map((l)=>l.match(/^(.传)：(\S+?)(?:（(.+)）)?$/)).filter((m)=>m && /[初中末]传/.test(m[1]));
	const zhiAt = (v)=>v.split('').filter((c)=>ZHI.includes(c)).pop() || '';
	put('三传', (course ? [`课式：${course}`] : []).concat(['| 传 | 干支 | 六亲 | 天将 |', '| --- | --- | --- | --- |'], chuan.map((m)=>`| ${m[1]} | ${m[2]} | ${liuQin(dayGan, zhiAt(m[2]))} | ${m[3] || ''} |`)));
	// 旺衰以月令五行推:当令者旺、我生者相、生我者休、克我者囚、我克者死
	const ling = (`${strengthNote(snap, ofQimen('旺相休囚死·月令能量'))}`.match(/（(.)令）/) || [])[1] || elementOf(`${pillars[1] || ''}`.charAt(1));
	const state = { 同我: '旺', 我生: '相', 生我: '休', 克我: '囚', 我克: '死' };
	put('旺衰', ling ? ['| 五行 | 旺衰 |', '| --- | --- |'].concat(['木', '火', '土', '金', '水'].map((e)=>`| ${e} | ${state[relationOf(ling, e)] || ''} |`)) : []);
	put('三传旺衰', snap.rawLines('三传旺衰'));
	[['六壬大格', '大格'], ['六壬小局', '小局'], ['六壬参考', '参考'], ['六壬概览', '概览']].forEach(([from, to])=>put(to, snap.rawLines(from).map((l)=>l.replace(/旬仪：—；/, ''))));
	['十二盘式', '常用神煞', '年月神煞', '课体结构', '空亡真假', '旬空落点', '遁干特殊', '年命上神', '毕法（已命中）', '占断向导', '取象'].forEach((t)=>put(t, snap.rawLines(t)));
	put('七政', snap.rawLines('七政'));
	// 天德、月德落在天干上,六壬那一门从月煞表里取
	const de = snap.kvs('年月神煞').filter((x)=>/^[天月]德$/.test(x.k));
	put('月煞', de.length ? ['| 神煞 | 干 |', '| --- | --- |'].concat(de.map((x)=>`| ${x.k} | ${x.v.replace(/（入课传）$/, '')} |`)) : []);
	return { text: L.join('\n'), course };
}
const LR_FROM = {
	sanchuan: ['大六壬', '课体结构', '三传旺衰', '空亡真假'], sike: ['大六壬'], tiandipan: ['大六壬', '常用神煞', '年月神煞'].concat(PALACE), geju: ['六壬大格', '六壬小局', '六壬概览', '课体结构', '旬空落点', '遁干特殊'],
	bifa: ['毕法（已命中）'], zhanduan: ['占断向导', '年命上神'], shensha: ['常用神煞', '年月神煞'], qizheng: ['七政'], quxiang: ['取象'], yuanwen: ['六壬大格', '六壬小局', '六壬参考', '六壬概览'],
};
// 「陷空」两支已在天地盘的「落空地」一栏标出
const USED = ['起盘信息', '概览', '陷空', '太乙', '太乙主客定算', '太乙八门与宿曜', '太乙断法', '太乙七大兵法', '太乙博弈', '太乙命法', '太乙命宫行限', '太乙十六宫', '大六壬', '三传旺衰', '十二盘式', '神煞', '八宫详解', '紫微四化',
	'奇门九宫方盘', '奇门旺相休囚死·月令能量', '奇门六害总览', '奇门化解方案', '奇门八门化气大阵', '奇门用神分论', '奇门财富七要', '奇门事业七要', '奇门恋爱姻缘', '奇门孤辰寡宿'].concat(PALACE, ...Object.keys(LR_FROM).map((k)=>LR_FROM[k]));

// 财、事、情各自成节:三家的节混排在一起,小标题脱了本节就认不出是哪一家
const TOPIC_FROM = { 求财: ['qiucai', ['奇门财富七要']], 事业: ['shiye', ['奇门事业七要']], 婚恋: ['hunlian', ['奇门恋爱姻缘', '奇门孤辰寡宿']] };
function topicSections(blocks){
	const out = [];
	blocks.forEach((x)=>{ if(x.type === 'subhead'){ out.push({ name: x.text, blocks: [] }); }else if(out.length){ out[out.length - 1].blocks.push(x); } });
	return out.map((x)=>section(TOPIC_FROM[x.name][0], 'detail', x.name, x.blocks, { from: TOPIC_FROM[x.name][1] }));
}

export function buildSanshiDoc(snap, { level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const b = branchFacts(snap);
	const f = qimenFacts(snap, ofQimen, { stars: b.jiuxing });
	if(!f && !Object.keys(b.by).length){ return null; }
	const t = taiyiFacts(snap, ofTaiyi);
	const info = (k)=>none(snap.kv('起盘信息', k));
	const look = (k)=>none(snap.kv('概览', k));
	const pillars = info('四柱').split(/[/\s]+/).map((x)=>x.replace(/[年月日时]$/, '')).filter(Boolean);
	const { text, course } = liurengText(snap, b, pillars);
	const lr = buildLiurengDoc(readSnapshot(text), { level });
	const part = (id, title, from, sec, at)=>(sec ? { ...sec, id: `${id}_${sec.id}`, title: `${title}·${sec.title}`, from: sec.from || from, ...(at ? { part: at } : {}) } : null);

	// ── 题头
	const ty = (k)=>none(snap.kv('太乙', k));
	const ju = taiyiZh(ty('局式')).match(/^(.+?)（(.*)）$/) || [];
	const win = ty('主客胜负').match(/^(.+?) — /);
	const horse = horseOf(snap, '概览');
	const lrHead = (k)=>((lr ? lr.head : []).find((x)=>x.k === k) || {}).v;
	const xun = look('本旬').match(/^(..)(..)(..)$/);
	const plateLine = snap.lines('十二盘式').join('；');
	const direct = info('直接时间');
	const head = [
		{ k: '时刻', top: true, v: whenCell(direct, info('时区')) },
		{ k: '地点', top: true, v: info('经纬度') ? placeCell(...info('经纬度').split(/\s+/)) : '' },
		{ k: '农历', top: true, v: info('农历') },
		{ k: '真太阳时', v: solarCell(info('真太阳时'), direct) },
		{ k: '四柱', v: join(pillars.map((x, i)=>({ k: 'gzu', v: x, u: '年月日时'.charAt(i) })), ' ') },
		{ k: '旬空', v: list([look('旬空') ? join(['日空', gz(look('旬空'))], ' ') : '', look('时空') ? join(['时空', gz(look('时空'))], ' ') : '']) },
		{ k: '旬首', v: list([look('旬仪') ? join(['时旬', gz(look('旬仪').slice(0, 2)), gz(look('旬仪').slice(2))], ' ') : '', xun ? join(['日旬', gz(xun[1]), '至', gz(xun[3])], ' ') : '']) },
		{ k: '月将', v: join([gz(info('月将')), (plateLine.match(/占时：(.)/) || [])[1] ? join(['占时', gz(plateLine.match(/占时：(.)/)[1])], ' ') : ''], ' · ') },
		{ k: '本命', v: lrHead('本命') || gz(info('年命')) },
		{ k: '行年', v: lrHead('行年') },
		{ k: horse ? horse.name : '日马', v: horse ? join([gz(horse.zhi), gongCell(horse.g)], ' · ') : '' },
		{ k: '六壬课体', v: lrHead('课体') || course },
		{ k: '六壬盘式', v: fullDoc ? join([(plateLine.match(/盘式：([^；]+)/) || [])[1], (plateLine.match(/位序：([^；]+)/) || [])[1]].filter(Boolean), ' · ') : '' },
		{ k: '奇门局', v: look('局数') },
		{ k: '伏吟反吟', v: f ? panKind(snap, ofQimen('六害总览')) : '' },
		{ k: '值符', v: join([look('值符'), f ? gongCell(f.zhiFu) : ''].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '值使', v: join([look('值使'), f ? gongCell(f.zhiShi) : ''].filter((x)=>!isBlankCell(x)), ' · ') },
		{ k: '太乙局', v: join([ju[1] || ty('局式'), ju[2], ty('盘式')].filter(Boolean), ' · ') },
		{ k: '太乙', v: t ? tyGong(t.home) : (ty('未排') ? `未排：${ty('未排')}` : '') },
		{ k: '主客胜负', v: win ? win[1] : '' },
	];

	// ── 同宫三家:十六宫一行一处,奇门写在宫上,六壬与星盘写在支上
	const star = (x)=>(x.bare ? x.name : join([x.name, x.r ? `${x.d}°${x.m}′ 逆` : raw(`${x.d}°${x.m}′`)], ' '));
	const cell = (p)=>{
		const c = f && f.cells[SEAT[p]];
		const z = b.by[p] || { state: [], stars: [] };
		const at = (sep)=>(ZHI.includes(p) ? join([gz(p), gongCell(SEAT[p])].filter((x)=>!isBlankCell(x)), sep) : gongCell(SEAT[p]));
		// 拼音连着写分不清支与神,英文表里用间隔号
		return { p, c, z, place: at(' '), placeEn: at(' · '), lr: z.up ? join([gz(z.up), z.god], ' ') : '', lrEn: z.up ? join([gz(z.up), z.god], ' · ') : '', ty: t ? list(t.marks[p] || []) : '', house: z.house ? raw(z.house) : '', state: list(z.state, '；'), stars: list(z.stars.map(star)) };
	};
	const rows = RING.map(cell).filter((x)=>x.c || x.z.up || !isBlankCell(x.ty));
	const heads = ['宫', '天盘干', '地盘干', '八门', '九星', '八神', '六壬', '太乙', '人事宫', '虚实', '星盘'];
	const one = trimTable(table(heads, rows.map((x)=>[x.place, x.c ? gz(x.c.tian) : '', x.c ? gz(x.c.di) : '', x.c ? x.c.door : '', x.c ? x.c.star : '', x.c ? x.c.god : '', x.lr, x.ty, x.house, x.state, x.stars])), [0]);
	const wide = trimTable(table(['宫', '奇门', '六壬', '太乙', '人事宫', '虚实', '星盘'], rows.map((x)=>[x.placeEn, x.c ? join([join([gz(x.c.tian), gz(x.c.di)].filter((y)=>!isBlankCell(y)), ' / '), list([x.c.door, x.c.star, x.c.god])].filter((y)=>!isBlankCell(y)), ' · ') : '', x.lrEn, x.ty, x.house, x.state, x.stars])), [0]);
	const together = section('tonggong', 'chart', '同宫三家', [{ ...one, en: [wide.headers.length === 7 ? { ...wide, widths: [11, 23, 13, 20, 7, 13, 13] } : wide] }, kvs(b.more.map((l)=>{ const m = l.match(/^([^：]{1,12})：(.+)$/); return m ? { k: m[1], v: m[2] } : null; }))], { from: PALACE.concat('奇门九宫方盘', '太乙十六宫', '大六壬'), lead: true });

	// ── 六壬
	// 格局与毕法各占一整行:挤在题头旁边会把「同宫三家」顶到第二页
	const broad = (s)=>(/^(geju|bifa)$/.test(s.id) ? { ...s, blocks: s.blocks.map((x)=>(x && x.type === 'table' ? { ...x, span: '12' } : x)) } : s);
	const lrSecs = (lr ? lr.sections : []).filter((s)=>s.id !== 'ciyi').map((s)=>part('lr', '六壬', LR_FROM[s.id] || ['大六壬'], broad(s)));
	const late = lrSecs.filter((s)=>s.level === 'full');

	// ── 奇门
	const Q = '奇门';
	const isLayer = (x)=>/^(暗干|寄干|天禽|推演 · |十二建星|四柱空亡|刻序)/.test(x.k);
	const layers = layerItems(snap.kvs('概览').filter(isLayer));
	const qm = f ? [
		section('jiugong', 'chart', '九宫', plateTable(f, { marks: marksOf(f, pillars, horse), hidden: hiddenStems(look('暗干分布')) }), { from: ['奇门九宫方盘', '奇门旺相休囚死·月令能量', '奇门六害总览', '八宫详解'] }),
		f.bare ? null : section('yongshen', 'chart', '用神', yongTable(f, snap, ofQimen, pillars), { from: ['奇门用神分论', '奇门八门化气大阵', '奇门事业七要'] }),
		section('fuzhu', 'chart', '附加层', kvs(layers.items), { from: ['概览'] }),
		section('geju', 'pattern', '成立的格局', patternTable(f), { from: ['八宫详解'] }),
		section('keying', 'pattern', '八宫克应', keyingTable(f), { from: ['八宫详解'] }),
		...topicSections(topicBlocks(f, snap, ofQimen, fullDoc)),
		section('shensha', 'detail', '神煞', shenshaBlocks(snap.kvs('神煞').map((x)=>[x.k, x.v])), { from: ['神煞'] }),
		section('hangye', 'detail', '行业取象', tradeTable(f, snap, ofQimen), { level: 'full', from: ['奇门财富七要', '奇门事业七要'] }),
		section('huajie', 'detail', '化解', remedyBlocks(snap, '奇门化解方案'), { level: 'full', from: ['奇门化解方案'] }),
	].filter(Boolean).map((s)=>part('qm', Q, ['概览'], s)) : [];

	// ── 太乙:神将已在合表里,这里只留门、旺衰、金函
	const T = '太乙';
	const ring = t ? ringTable(t) : null;
	const gods = ring ? ring.headers.indexOf('神将') : -1;
	const drop = (l)=>l.filter((x, i)=>i !== gods);
	const doors = ring && gods >= 0 && ring.headers.length > 3 ? table(drop(ring.headers), ring.rows.map(drop).filter((r)=>r.slice(1).some((x)=>!isBlankCell(x)))) : null;
	const life = snap.kvs('太乙命法').map(({ k, v })=>({ k, v: /卦$/.test(k) ? taiyiZh(v).replace(/[\u4dc0-\u4dff]/g, '') : tyGong(taiyiZh(v)) }));
	const tyi = t ? [
		section('zhuke', 'chart', '主客定算', countTable(t, snap, ofTaiyi), { from: ['太乙主客定算', '太乙'] }),
		section('geju', 'pattern', '格局', gejuTable(t), { from: ['太乙'] }),
		section('duanfa', 'pattern', '断法', verdictTable(t, snap, ofTaiyi), { from: ['太乙断法', '太乙'] }),
		section('suyao', 'detail', '宿曜', mansionTable(snap, ofTaiyi), { from: ['太乙八门与宿曜'] }),
		section('zhushen', 'detail', '诸神之算', baseTable(t), { from: ['太乙'] }),
		section('bamen', 'detail', '八门与金函', doors, { from: ['太乙八门与宿曜'] }),
		section('jiyuan', 'detail', '太岁与限运', kvs([{ k: '纪元', v: ty('纪元') }, { k: '积数', v: raw(ty('积数')) }, { k: '值使门', v: ty('值使门') }].concat(epochItems(t))), { from: ['太乙'] }),
		life.length ? section('mingfa', 'detail', '命法', kvs(life), { from: ['太乙命法'] }) : null,
		section('bingfa', 'detail', '七大兵法', armyTable(snap, ofTaiyi), { level: 'full', from: ['太乙七大兵法'] }),
		gameSection(snap, '太乙博弈'),
	].map((s)=>part('ty', T, ['太乙'], s)) : [];

	// ── 紫微四化、行星、口径
	const hua = snap.lines('紫微四化').map((l)=>l.match(/^◆\s*(.+?)四化（(.+?)）：(.+)$/)).filter(Boolean).map((m)=>{
		const at = (h)=>{ const x = m[3].split('；').map((y)=>y.match(/^化?([禄权科忌])(.+?)·(.+)$/)).filter(Boolean).find((y)=>y[1] === h); return x ? join([x[2], x[3]], ' ') : ''; };
		return [m[1], list(m[2].split(/　+/).map((x)=>(/^[甲乙丙丁戊己庚辛壬癸]$/.test(x) ? gz(x) : x)), ' '), at('禄'), at('权'), at('科'), at('忌')];
	});
	const huaNote = snap.lines('紫微四化').filter((l)=>!/^◆/.test(l)).join('');
	const sihua = section('sihua', 'detail', '紫微四化', [hua.length ? trimTable(table(['层', '干支', '禄', '权', '科', '忌'], hua)) : null, huaNote ? kvs([{ k: '取表', v: huaNote }]) : null], { from: ['紫微四化'] });
	const planets = ZHI.reduce((a, z)=>a.concat(((b.by[z] || {}).stars || []).map((x)=>(x.bare ? [x.name, gz(z), b.by[z].sign, '', '', ''] : [x.name, gz(z), b.by[z].sign, x.r ? `${x.d}°${x.m}′ 逆` : raw(`${x.d}°${x.m}′`), raw(x.house), list((x.rules.match(/\d+/g) || []).map((n)=>raw(n)))]))), []);
	const sky = section('xingpan', 'detail', '星盘', trimTable(table(['星体', '支', '星座', '度数', '宫位', '主管宫'], planets), [0]), { level: 'full', from: PALACE });
	const koujing = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '时间', v: info('时间算法') }, { k: '换日', v: info('换日') }, { k: '星盘度数', v: b.ra ? '按赤经' : '' },
		...(t ? tyBasis(snap, ofTaiyi, '太乙') : []),
		{ k: '太乙宫数', v: t ? '乾一、离二、艮三、震四、中五、兑六、坤七、坎八、巽九；奇门用洛书宫数。' : '' },
		...['年月计交界', '日计积日', '五子元'].map((k)=>({ k, v: taiyiZh(ty(k)) })),
		{ k: '虚实', v: Object.keys(b.by).some((z)=>b.by[z].state.length) ? '四柱旬空所落为虚，四柱地支所在为实。' : '' },
		{ k: '年神', v: (snap.lines('年月神煞').join('').match(/（年神＝(.+?)）/) || [])[1] || '' },
		...snap.kvs('概览').filter((x)=>/封局/.test(x.k)),
		...layers.rules,
		{ k: '旺衰', v: strengthNote(snap, ofQimen('旺相休囚死·月令能量')) },
		{ k: '六害', v: harmNote(snap, ofQimen('六害总览')) },
		{ k: '天内', v: f && Object.keys(f.cells).some((g)=>f.cells[g].star === '天内') ? '即天芮。' : '' },
	]), { from: ['起盘信息', '概览', '太乙', '奇门旺相休囚死·月令能量', '奇门六害总览'] });

	return {
		key: 'sanshiunited', tech: '三式合一', title: '三式合一', termNotes: true, head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [together].concat(lrSecs.filter((s)=>s.level !== 'full'), qm, tyi, sihua, sky, late, restSections(snap, USED), koujing).filter(Boolean),
	};
}
