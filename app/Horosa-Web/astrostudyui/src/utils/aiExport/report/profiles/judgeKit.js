// 卜卦、西方择日两门共用:起盘时刻、「座 + 度」、利弊并列表、逐项打分。只排不断。
import { raw, num, list, join, table, isBlankCell } from '../cells';
import { placeCell, whenCell } from '../castInfo';
export { STAR_TERMS } from '../starTerms';

export const PLANETS = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星'];
export const SIGN = '白羊|牡羊|金牛|双子|巨蟹|狮子|处女|室女|天秤|天蝎|射手|摩羯|水瓶|宝瓶|双鱼';

// 读快照时度号统一成了「˚」;这两门的整句要拿去查译文,换回快照原来的「°」
const back = (v)=>(typeof v === 'string' ? v.replace(/˚/g, '°') : v);
export function asWritten(snap){
	const tab = (t)=>(t ? { ...t, headers: t.headers.map(back), rows: t.rows.map((r)=>r.map(back)) } : t);
	return {
		...snap,
		lines: (t)=>snap.lines(t).map(back),
		rawLines: (t)=>snap.rawLines(t).map(back),
		kvs: (t)=>snap.kvs(t).map((it)=>({ k: it.k, v: back(it.v) })),
		kv: (t, k)=>back(snap.kv(t, k)),
		tables: (t)=>snap.tables(t).map(tab),
		table: (t, sub)=>tab(snap.table(t, sub)),
	};
}

// 起盘时刻、地点:快照那一节的「时间 / 时区 / 经纬度」三行;存下来的旧快照没有这几行,调用处给了就用调用处的,都没有就不出
export function castHead(extra = {}, snap = null, title = ''){
	const place = snap ? `${snap.kv(title, '经纬度') || ''}`.trim().split(/\s+/) : [];
	const at = snap ? `${snap.kv(title, '时间') || ''}`.trim() : '';
	const c = at ? { zone: snap.kv(title, '时区'), lon: place[0], lat: place[1] } : (extra.cast || extra.birth || {});
	const when = at || (c.date ? `${c.date} ${c.time || ''}`.trim() : '');
	return [
		{ k: '时刻', top: true, v: when ? whenCell(when, c.zone) : '' },
		{ k: '地点', top: true, v: c.lon || c.lat ? placeCell(c.lon, c.lat) : (c.place ? raw(c.place) : '') },
	];
}
// 「摩羯4.0°」「金牛座 22.0°」「双鱼 18.7°」→ 座与度分开写,度数照快照的位数
export function signCell(v){
	const m = `${v || ''}`.trim().match(new RegExp(`^(${SIGN})座?\\s*(-?\\d+(?:\\.\\d+)?)\\s*[°˚]?$`));
	return m ? join([m[1], raw(`${m[2]}°`)], ' ') : v;
}
// 利与弊左右并列,一行一条;一边少的留空
export function prosCons(good, bad, heads){
	const n = Math.max(good.length, bad.length);
	return table(heads, Array.from({ length: n }, (_, i)=>[good[i] || '', bad[i] || '']));
}
export const signed = (v)=>{ const s = `${v === undefined || v === null ? '' : v}`.trim(); return s ? raw(s) : ''; };
// 「金星5、土星4」→ 金星 5、土星 4
export const scoreList = (v)=>list(`${v || ''}`.split('、').map((x)=>x.match(/^(\D+)(\d+)$/)).filter(Boolean).map((m)=>join([m[1], num(Number(m[2]))], ' ')));
export const has = (v)=>!isBlankCell(v);
// 两门同用的短词与句式:行星时的主题、月亮在燃烧之路、上升定位星逆行
export const JUDGE_TERMS = {
	强人: ['the powerful', '有力者'], 结社: ['associations', '結社'], 请求: ['petitions', '請願'], 大恐惧: ['great fear', '大きな恐怖'], 生计: ['livelihood', '生計'],
	'尤忌婚姻/女性事务/买卖/出国（保密类除外）': ['especially bad for marriage, women’s affairs, trade and travel abroad (secret matters excepted)', '特に結婚・女性の用件・売買・出国に悪い（秘密の用件を除く）'],
	'逆行（命主不可逆行）': ['retrograde, which the Ascendant ruler must not be', '逆行（アセンダント支配星は逆行してはならない）'],
};
export const JUDGE_PATTERNS = [
	[/^月亮在燃烧之路（(.+?)）：最糟阻碍之一$/, (m, t)=>`Moon in the Via Combusta (${t(m[1])}): one of the worst hindrances`, (m, t)=>`月がヴィア・コンバスタにある（${t(m[1])}）：最も悪い妨げの一つ`],
	[/^上升定位星（(\S+?)）逆行：事态反复$/, (m, t)=>`Ascendant’s dispositor (${t(m[1])}) retrograde: the matter goes back and forth`, (m, t)=>`アセンダントのディスポジター（${t(m[1])}）が逆行：事態が行きつ戻りつする`],
	[/^临近(新|满|新\/满)月(?:（日月相距 <12°）)?：.+$/, (m)=>`Near the ${{ 新: 'New', 满: 'Full', '新/满': 'New or Full' }[m[1]]} Moon: avoid important undertakings and surgery for a few days either side`, (m)=>`${{ 新: '新月', 满: '満月', '新/满': '新月・満月' }[m[1]]}が近い：重要な用件と手術は前後数日を避ける`],
];
// 空相的缘由,六档口径各一句(卜卦与择日的月亮证词同一份文字)
export const VOC_WHY = {
	容许度内没有入相的主相位: ['no applying major aspect within orb', 'オーブ内にアプライングの主要アスペクトがなく'],
	'12°30′ 内没有入相的主相位': ['no applying major aspect within 12°30′', '12°30′以内にアプライングの主要アスペクトがなく'],
	离开本座前不再成准确相位: ['no exact aspect before it leaves the sign', 'サインを出るまで正確なアスペクトがなく'],
	离开本座前不再进入任何主相位的容许度: ['it enters no major aspect’s orb before it leaves the sign', 'サインを出るまでどの主要アスペクトのオーブにも入らず'],
	'前方 30° 内没有主相位可完成': ['no major aspect perfects within the next 30°', 'この先30°以内に完成する主要アスペクトがなく'],
};
// 证词用「；」分条;括号里也会有「；」,不拆
export function splitTop(s, sep = '；'){
	const out = [];
	let deep = 0;
	let cur = '';
	`${s || ''}`.split('').forEach((c)=>{
		if(c === '（' || c === '('){ deep += 1; }
		if(c === '）' || c === ')'){ deep = Math.max(0, deep - 1); }
		if(c === sep && !deep){ out.push(cur); cur = ''; return; }
		cur += c;
	});
	return out.concat(cur).map((x)=>x.trim()).filter(Boolean);
}
// 句末的「。」去掉:进表、进条目都不带
export const cut = (s)=>`${s || ''}`.replace(/。+$/, '').trim();
// 一段里以「- 」起头的各条
export const itemsOf = (snap, title)=>snap.lines(title).filter((l)=>/^- /.test(l)).map((l)=>l.slice(2).trim());

// 快照在星名两边留了空格(「月亮 刚从 金星 出相位」),中文版去掉;「土星 凶星临角宫」这类留着,去掉就分不清主语
const HAN_GAP = /([一-鿿）」]) (?=([一-鿿（「]{1,2}))/g;
export const tightZh = (s)=>`${s}`.replace(HAN_GAP, (a, p, next)=>(p === '星' && /^[吉凶]星$/.test(next) ? a : p));
