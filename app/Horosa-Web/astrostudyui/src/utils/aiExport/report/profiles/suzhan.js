// 宿占 · 导出文档。宿盘在前,每颗星落哪一宿、几度、第几宫一张表;十二宫一张表;外圈开着时另给所管宿与所落的星。
import { raw, gz, strong, list, join, table, kvs, section, trimTable } from '../cells';
import { artHead } from './xiaoshuKit';

const T = '起盘信息';
const SU = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸';
// 二十八宿依次配木金土日月火水,七宿一象
const LORD = '木金土日月火水';
const BEAST = ['青龙', '玄武', '白虎', '朱雀'];
const ORDER = ['日', '月', '木', '火', '土', '金', '水', '北交', '南交', '上升', '中天', '福点'];
const dm = (d, m)=>`${d}°${`${m}`.padStart(2, '0')}′`;
const rank = (n)=>{ const i = ORDER.indexOf(n); return i < 0 ? ORDER.length : i; };
// 「鲁徐州」是列国与州连写,「西之北」是方位
const ringName = (v)=>{ const m = `${v}`.match(/^(吴越|[鲁赵魏秦周楚郑宋燕齐卫])(.州|三河)$/); return m ? join([m[1], m[2]], ' · ') : (/^[子丑寅卯辰巳午未申酉戌亥]$/.test(`${v}`) ? gz(v) : v); };

export function buildSuZhanDoc(snap){
	const S = '宿盘宫位与二十八宿星曜';
	const main = snap.table(S);
	if(!main){ return null; }
	const houses = [];
	const stars = [];
	main.rows.forEach((r)=>{
		const m = `${r[0]}`.match(/^(.)—(.+?)—(.+?)—第(\d+)宫$/);
		if(!m){ return; }
		const h = { zhi: m[1], area: m[2].replace('实沉', '实沈'), sign: m[3], no: Number(m[4]), stars: [] };
		houses.push(h);
		`${r[2] || ''}`.split('、').forEach((x)=>{
			const s = x.trim().match(/^(.+?) (\d+)˚(.+?)(\d+)分$/);
			if(!s){ return; }
			// 井宿宽三十余度,原表按三十度一段写,过了三十度的少写三十;午宫里的井宿必在末几度
			const deg = s[3] === '井' && h.zhi === '午' && Number(s[2]) < 4 ? Number(s[2]) + 30 : Number(s[2]);
			const one = { n: s[1], su: s[3], at: dm(deg, s[4]), h };
			h.stars.push(one); stars.push(one);
		});
	});
	if(houses.length !== 12){ return null; }

	stars.sort((a, b)=>rank(a.n) - rank(b.n));
	const lodge = section('xingsu', 'chart', '星曜落宿', table(['星', '落宿', '度', '宿属', '四象', '宫'], stars.map((x)=>{
		const i = SU.indexOf(x.su);
		return [strong(x.n), i < 0 ? x.su : strong(`${x.su}宿`), raw(x.at), i < 0 ? '' : LORD[i % 7], i < 0 ? '' : BEAST[Math.floor(i / 7)], `第${x.h.no}宫`];
	})), { from: [S] });
	const twelve = section('gongwei', 'chart', '十二宫', table(['宫', '支', '十二次', '星座', '星曜'], houses.map((h)=>[raw(h.no), gz(h.zhi), h.area, h.sign, list(h.stars.map((x)=>x.n))])), { from: [S] });

	// ── 外圈:名目、所管的宿、落在里头的星
	let ring = null;
	const name = `${snap.kv(T, '外盘')}`;
	const outer = snap.tables(S).slice(1).find((t)=>`${t.headers[0]}` === '外盘');
	if(outer){
		const signed = outer.headers.length > 2;
		const rows = outer.rows.map((r)=>({ n: r[0], su: `${r[1]}`.split('、').filter(Boolean), sign: signed ? r[2] : '' }));
		const owner = (x)=>{ const l = rows.filter((r)=>r.su.indexOf(x.su) >= 0); return l.length > 1 ? (l.find((r)=>r.sign === x.h.sign) || l[0]) : l[0]; };
		ring = section('waipan', 'relation', /^.{2}外盘$/.test(name) ? name : '外盘', trimTable(table(['外盘', '所管宿', '所落星曜'], rows.map((r)=>[ringName(r.n), list(r.su.map((s)=>`${s}宿`)), list(stars.filter((x)=>owner(x) === r).map((x)=>x.n))]))), { from: [S] });
	}
	const at = `${snap.kv(T, '经纬度')}`.match(/^(\d+)([ew])(\d+)\s+(\d+)([ns])(\d+)$/i);
	const way = `${snap.kv(T, '上升取法')}`;
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '宿法', v: snap.kv(T, '宿法') },
		{ k: '十二宫起法', v: snap.kv(T, '人事十二宫起盘') },
		{ k: '上升取法', v: way ? (/^经典/.test(way) ? (/实际按真赤经/.test(way) ? '本盘缺东点黄经，按真赤经' : '按东点黄经') : '按真赤经') : '' },
		{ k: '外盘', v: ring || /无外盘/.test(name) ? '' : name },
		{ k: '盘型', v: snap.kv(T, '盘型') },
	]), { from: [T] });
	const head = artHead({ kv: (t, k)=>(k === '日期' ? `${snap.kv(T, '日期')}${snap.kv(T, '时区') ? `(${snap.kv(T, '时区')})` : ''}` : snap.kv(t, k)) }, T, [
		{ k: '地点', top: true, v: at ? raw(`${at[4]}°${at[6]}′${at[5].toUpperCase()} ${at[1]}°${at[3]}′${at[2].toUpperCase()}`) : raw(snap.kv(T, '经纬度')) },
	]);
	return {
		key: 'suzhan', tech: '宿占', title: '宿占', termNotes: true, head,
		sections: [lodge, twelve, ring, basis].filter(Boolean),
	};
}
