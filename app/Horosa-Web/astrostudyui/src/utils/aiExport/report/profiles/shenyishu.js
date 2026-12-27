// 神易数 · 导出文档。结论、主客与兵占三位先出,四柱数码与长生一柱一行,神煞一行一个。
import { gz, num, list, join, table, kvs, section, strong, trimTable, alias } from '../cells';
import { artHead, simp } from './xiaoshuKit';

// 归藏卦、神煞落处有的写卦名、有的写卦象(山、水、地),统一成卦名;认不准的照写
const IMAGE = { 天: '乾', 泽: '兑', 火: '离', 雷: '震', 风: '巽', 水: '坎', 山: '艮', 地: '坤' };
const tri = (v)=>IMAGE[simp(v)] || simp(v);
const guizang = (v)=>({ 金: '兑', 木: '震' }[simp(v)] || tri(v));
const gods = (v)=>simp(v).split(/[、,，]/).map((x)=>x.trim()).filter(Boolean);

export function buildShenYiShuDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const seats = [['主将', '百位'], ['我兵', '十位'], ['贼寇', '个位']].map(([k])=>{ const m = simp(snap.kv('兵占', k)).match(/^(..) (\d) → (.)，(.)数$/); return m ? { k, at: m[1], n: m[2], gua: m[3], yy: m[4] } : null; }).filter(Boolean);
	const pillars = ['年柱', '月柱', '日柱', '时柱'].map((k)=>{ const m = simp(snap.kv('干支与五行', k)).match(/^(..)（(.)(.)，数码 (\d+)）$/); return m ? { k, gz: m[1], els: [m[2], m[3]], n: m[4], stages: gods(snap.kv('长生', k)) } : null; }).filter(Boolean);
	if(!seats.length || !pillars.length){ return null; }
	const luck = (k)=>simp(snap.kv('吉凶', k));

	// ── 断
	const verdict = simp(snap.kv('主客判断', '结论'));
	const main = section('duan', 'chart', '卦与断', [
		kvs([
			{ k: '结论', v: strong(luck('结论')), hint: join([luck('等级'), luck('评分') ? `评分 ${luck('评分')}` : ''], ' · ') },
			{ k: '主客', v: strong(verdict.split(' - ').join('；')) },
			{ k: '所据', v: list(gods(snap.kv('主客判断', '分析'))) },
			{ k: '理由', v: list(gods(luck('理由'))) },
		]),
		table(['兵占', '位', '数', '卦', '阴阳'], seats.map((x)=>[x.k, x.at, num(x.n), x.gua, `${x.yy}数`]), { aligns: ['', '', 'right'] }),
	], { from: ['吉凶', '主客判断', '兵占'] });
	const each = simp(snap.kv('神卦', '逐数取卦')).split('、').map((x)=>x.split('→')).filter((x)=>x.length === 2);
	const gua = section('shengua', 'chart', '神卦', [
		kvs([
			{ k: '连山卦', v: tri(snap.kv('神卦', '连山卦')) }, { k: '归藏卦', v: guizang(snap.kv('神卦', '归藏卦')) },
			{ k: '八卦', v: each.length ? list(each.map((x)=>join([num(x[0]), tri(x[1])], ' '))) : list(gods(snap.kv('神卦', '八卦')).map(tri)) },
			{ k: '总数', v: num(snap.kv('神卦', '总数')) },
		]),
	], { from: ['神卦'] });

	// ── 四柱
	const four = section('sizhu', 'chart', '四柱数码', trimTable(table(['柱', '干支', '五行', '数码', '十二长生'], pillars.map((x)=>[x.k, gz(x.gz), list(x.els.map((e)=>({ k: 'text', v: e, el: e }))), num(x.n), list(x.stages.map((s)=>({ k: 'stage', v: s })))]).concat([['总数', '', '', strong(num(snap.kv('神卦', '总数'))), '']]), { aligns: ['', '', '', 'right'] })), { from: ['干支与五行', '长生', '神卦'] });

	// ── 神煞:落卦的一行一个,不成的合成一句
	const stars = snap.kvs('神煞').map((x)=>({ k: simp(x.k), v: simp(x.v) })).filter((x)=>x.k !== '年干');
	const on = stars.filter((x)=>!/^(否|原表未载|—)$/.test(x.v));
	const off = stars.filter((x)=>x.v === '否').map((x)=>x.k);
	const none = stars.filter((x)=>x.v === '原表未载').map((x)=>x.k);
	const shensha = section('shensha', 'relation', '神煞', [
		table(['神煞', '落卦'], on.map((x)=>[x.k, x.v === '是' ? '成' : alias(x.v.split('/').map(tri))]), { widths: [55, 45] }),
		kvs([{ k: '不成', v: full ? list(off) : '' }, { k: '原表未载', v: full ? list(none) : '' }]),
	], { from: ['神煞'] });

	// ── 五行
	const season = simp(snap.kv('起盘', '季令')).match(/^(.)（(.+)）$/) || [];
	const strength = simp(snap.kv('五行法则', '季令旺衰')).split('、').map((x)=>x.split('：')).filter((x)=>x.length === 2);
	const wuxing = section('wuxing', 'relation', '五行旺衰', table(strength.map((x)=>x[0]), [strength.map((x)=>({ k: 'text', v: x[1], el: x[1] }))]), { from: ['五行法则'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '季令', v: season[1] ? join([season[1], season[2]], ' · ') : '' },
		{ k: '入式小时', v: `${snap.kv('起盘', '入式小时')}`, hint: simp(snap.kv('起盘', '计时')) },
		full ? { k: '相生', v: simp(snap.kv('五行法则', '相生')) } : null,
		full ? { k: '相克', v: simp(snap.kv('五行法则', '相克')) } : null,
	]), { from: ['起盘', '五行法则'] });
	return {
		key: 'shenyishu', tech: '神易数', title: '神易数', termNotes: true, ownChart: true,
		head: artHead(snap, '起盘', []),
		sections: [main, gua, four, shensha, wuxing, basis].filter(Boolean),
	};
}
