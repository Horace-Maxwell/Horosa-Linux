// 阳宅判断与选择（registry 第四派）。契约见 ./registry.js。
// 🔴 snapshotLines 只回正文行；段头由 LiqiWorkspace.buildSnapshot 统一冠。
import React from 'react';
import { zhaiduan } from '../zhaiduan';
import { XIONGGE_10, NEI_JU_5, NEIJU_XINGXING_10, NEIJU_LIQI_2, WAI_LIUSHI_YAO, ZHAI_XING_8 } from '../fengshuiZhaiduanData';
import { SHAN_24, OPP_GONG, GONG_GUA } from '../fengshuiData';
import { YANGZHAI_30, YANGZHAI_30_NOTE } from '../fengshuiDuanyuData';
import { oppositeShan } from '../liqiWorkspace/options';
import NinePalaceBoard from '../desk/NinePalaceBoard';
import Chips from '../desk/Chips';
import { GONG_DIR, GONG_ORDER_CW } from '../desk/boardGeom';
import { flowYearNow } from '../zeri';

const GONG_OPTS = [{ value: '0', label: '没填' }, ...GONG_ORDER_CW.map((g)=>({ value: String(g), label: `${GONG_DIR[g]} ${GONG_GUA[g]}` }))];
const WAI_OPTS = [{ value: '', label: '没填' }, { value: 'shan', label: '高（山、楼）' }, { value: 'shui', label: '低（水、路）' }];
const JX = (jx)=>(jx === 'good' ? 'good' : (jx === 'bad' ? 'bad' : ''));
const okTone = (ok)=>(ok === null ? '' : (ok ? 'good' : 'bad'));
const ALL_NEI = NEIJU_XINGXING_10.concat(NEIJU_LIQI_2);
const CONF_CN = { high: '高', medium: '中', low: '低' };

export const defaults = {
	xiangShan: '午', yun: 9, isCity: true,
	waiJu: {}, qiaoGong: 0, neiJu: {}, xiongGe: [], neiXiong: {}, year: flowYearNow(),
};

// env.geo 由宿主自画布现取（含 gongAt 函数），不入存档；无画布时 geo 为 null → 几何检测整块不判。
export function compute(p, env) { return zhaiduan({ ...p, geo: (env && env.geo) || null }); }

// 向首、元运、流年归「房屋」一节;八方见山见水由宿主按 octant 画
export function Params({ p, patch, ui }) {
	const { sel, segField, check, sec } = ui;
	const toggleGe = (k)=>{
		const cur = new Set(p.xiongGe || []);
		if (cur.has(k)) { cur.delete(k); } else { cur.add(k); }
		patch({ xiongGe: Array.from(cur) });
	};
	const toggleAtom = (ck, i)=>{
		const cur = new Set((p.neiXiong || {})[ck] || []);
		if (cur.has(i)) { cur.delete(i); } else { cur.add(i); }
		patch({ neiXiong: { ...(p.neiXiong || {}), [ck]: Array.from(cur).sort((a, b)=>a - b) } });
	};
	const n = ALL_NEI.reduce((a, c)=>a + ((p.neiXiong || {})[c.key] || []).length, 0);
	return (<>
		{sec('五处在哪一方', NEI_JU_5.map((x)=>sel(x.name, String((p.neiJu || {})[x.key] || 0), GONG_OPTS, (v)=>patch({ neiJu: { ...(p.neiJu || {}), [x.key]: +v } }), `zdn-${x.key}`)), 'nei', false, 'houses')}
		{sec('外面的环境', <>
			{segField('在哪里', p.isCity ? 'city' : 'country', [{ value: 'city', label: '城市' }, { value: 'country', label: '农村' }], (v)=>patch({ isCity: v === 'city' }))}
			<div className="fsd-dim">{p.isCity ? '城市里街道、马路当虚水看。' : '农村重来龙、来水和去水。'}</div>
			{sel('峤星在哪一宫', String(p.qiaoGong || 0), GONG_OPTS, (v)=>patch({ qiaoGong: +v }), 'qiao')}
		</>, 'wai')}
		{sec(`宅外凶格${(p.xiongGe || []).length ? `（${p.xiongGe.length}）` : ''}`, XIONGGE_10.map((x)=>check(`${x.name}：${x.def}`, (p.xiongGe || []).indexOf(x.key) >= 0, ()=>toggleGe(x.key), `zdg-${x.key}`)), 'xiongge', true, 'list')}
		{sec(`室内凶局${n ? `（${n}）` : ''}`, ALL_NEI.map((c)=>(
			<div key={`zdx-${c.key}`} className="fsd-group">
				<div className="fsd-subhead">{c.name}</div>
				{c.atoms.map((a, i)=>check(a, ((p.neiXiong || {})[c.key] || []).indexOf(i) >= 0, ()=>toggleAtom(c.key, i), `zdx-${c.key}-${i}`))}
			</div>)), 'neixiong', true, 'list')}
	</>);
}

export const octant = ({ p, patch })=>({
	title: '外面八方', opts: WAI_OPTS, select: true,
	get: (g)=>(p.waiJu || {})[g] || '', set: (g, v)=>patch({ waiJu: { ...(p.waiJu || {}), [g]: v } }),
});

export function board(result) {
	const r = result, cells = {};
	const starsAt = (g)=>{ const s = (r.stars || []).find((x)=>x.gong === g); return s ? `山星 ${s.shan}　向星 ${s.xiang}` : ''; };
	GONG_ORDER_CW.forEach((g)=>{
		const w = r.waiRows.find((x)=>x.gong === g);
		const ns = r.neiRows.filter((x)=>x.gong === g);
		const qiao = !!(r.qiao && r.qiao.gong === g);
		const oks = [w ? w.ok : null, ...ns.map((n)=>n.ok)];
		cells[g] = {
			main: ns.length ? ns[0].name : (w ? (w.kind === 'shan' ? '高' : '低') : ''), mainSize: 'small',
			tone: oks.indexOf(false) >= 0 ? 'bad' : (oks.indexOf(true) >= 0 ? 'good' : ''),
			sub: [...ns.slice(1).map((n)=>n.name), qiao ? '峤星' : ''].filter(Boolean).join('、') || starsAt(g),
			lines: [w ? { t: w.kind === 'shan' ? `外面高，山星 ${w.star || '—'}` : `外面低，向星 ${w.star || '—'}`, tone: okTone(w.ok) } : ''],
		};
	});
	return { cells, center: r.xiangShou ? { main: r.xiangShou.star || '—', sub: '向首的向星' } : {} };
}

export function Chart({ result }) {
	const g = SHAN_24[result.xiangShan] ? SHAN_24[result.xiangShan][0] : 9;
	return <NinePalaceBoard data={board(result)} view={{ zuo: oppositeShan(result.xiangShan), xiang: result.xiangShan, gZuo: OPP_GONG[g], gXiang: g }} />;
}

export function Palace({ result, gong, ui, p, patch }) {
	const { card, row } = ui;
	const r = result, neiJu = (p && p.neiJu) || {};
	const w = r.waiRows.find((x)=>x.gong === gong);
	const ns = r.neiRows.filter((x)=>x.gong === gong);
	return (<>
		{card('这一方放的是', <Chips label="这一方放的是" items={NEI_JU_5.map((n)=>({ key: n.key, label: n.name, on: Number(neiJu[n.key]) === gong }))} onToggle={(k, on)=>patch({ neiJu: { ...neiJu, [k]: on ? gong : 0 } })} />)}
		{ns.map((n)=><React.Fragment key={n.key}>{card(n.name, <>{row('合不合', n.verdict, okTone(n.ok))}{row('讲究', n.text)}</>)}</React.Fragment>)}
		{w ? card('外面', row('合不合', w.text, okTone(w.ok))) : null}
		{r.qiao && r.qiao.gong === gong ? card('峤星', <>{row('判定', r.qiao.verdict.text, JX(r.qiao.verdict.jx))}{row('意思', r.qiao.note)}</>) : null}
	</>);
}

export function Panel({ result, ui, p, patch }) {
	const { card, row, note = (t)=>t, quote = (t)=>t } = ui;
	const r = result;
	// 采纳＝把该条写进左栏「室内凶局」勾选；写入后方计入内局违数与总断（机器不代人下判）。
	const adopt = (ck, i)=>{
		if (typeof patch !== 'function') { return; }
		const cur = new Set(((p || {}).neiXiong || {})[ck] || []);
		cur.add(i);
		patch({ neiXiong: { ...((p || {}).neiXiong || {}), [ck]: Array.from(cur).sort((a, b)=>a - b) } });
	};
	return (<>
		{card('内外合参', <>
			{row('结论', r.verdict.text, JX(r.verdict.jx))}
			{r.xiangShou ? row('先看向首', `向首在${GONG_DIR[r.xiangShou.gong] || '—'}，向星 ${r.xiangShou.star || '—'}`
				+ `${r.xiangShou.deLing === null ? '' : (r.xiangShou.deLing ? '，乘元得令' : '，未得令')}；格局 ${r.xiangShou.ge || '—'}`,
			r.xiangShou.deLing ? 'good' : (r.xiangShou.deLing === false ? 'bad' : ''), undefined, undefined, r.xiangShou.gong) : null}
			{row('内外合参', r.neiWaiNote)}
		</>)}
		{card('屋里五处', <>
			{r.neiRows.map((n)=>row(`${n.name}${n.gong ? `　${GONG_DIR[n.gong]}` : ''}`, n.verdict, okTone(n.ok), `zdnr-${n.key}`, undefined, n.gong))}
			{row('小计', `合 ${r.neiOk}，违 ${r.neiBad}`)}
		</>)}
		{r.waiRows.length || r.qiao ? card('屋外八方', <>
			{r.waiRows.map((x)=>row(GONG_DIR[x.gong], x.text, okTone(x.ok), `zdwr-${x.gong}`, undefined, x.gong))}
			{r.qiao ? row('峤星', `${r.qiao.note}　${r.qiao.verdict.text}`, JX(r.qiao.verdict.jx), undefined, undefined, r.qiao.gong) : null}
			{row('小计', `合 ${r.waiOk}，违 ${r.waiBad}`)}
		</>) : null}
		{r.ge.length ? card(`宅外凶格 ${r.ge.length} 项`, r.ge.map((x)=>row(x.name, `${x.def}——${x.harm}`, 'bad', `zdge-${x.key}`))) : null}
		{r.neiXiongRows.length ? card(`室内凶局 ${r.neiXiongN} 项`, r.neiXiongRows.map((x)=>(
			<React.Fragment key={`zdnx-${x.key}`}>
				{row(x.name, x.hits.join('、'), 'bad', `zdnxh-${x.key}`)}
				{row('　为什么', x.text, '', `zdnxt-${x.key}`)}
			</React.Fragment>
		))) : null}
		{r.geoScan ? card(`户型图几何自动检测（检出 ${r.geoScan.hits.length}，未判 ${r.geoScan.skipped.length}）`, <>
			{row('总述', r.geoScan.verdict.text, JX(r.geoScan.verdict.jx))}
			{r.geoScan.rows.map((x, i)=>(
				<div key={`zdgs-${x.key}-${x.idx}`} className="fsd-adopt">
					{row(`${x.taken ? '已采纳' : '待核'}　${x.name}`, x.label, x.taken ? 'bad' : '', `zdgsr-${i}`)}
					{row('　凭据', `${x.evidence}（可信度 ${CONF_CN[x.confidence] || x.confidence}）`, '', `zdgse-${i}`)}
					{x.taken ? null : <button type="button" className="horosa-fengshui-liqi-adopt" onClick={()=>adopt(x.key, x.idx)}>采纳此条，记进室内凶局</button>}
				</div>
			))}
			{r.geoScan.skipped.length ? row('未判之项', r.geoScan.skipped.map((s)=>`${s.name}（缺${s.missing}）`).join('；'), '') : null}
			{note(r.geoScan.note)}
		</>) : null}
		{r.keXing ? card(`${r.keXing.ganZhi}年的客星`, <>
			{row('大门', `${r.keXing.menGong ? `${GONG_DIR[r.keXing.menGong]}——` : ''}${r.keXing.menWarn.text}`, JX(r.keXing.menWarn.jx), undefined, undefined, r.keXing.menGong)}
			{row('太岁', r.keXing.taisui.dir, '', undefined, undefined, r.keXing.taisui.gong)}
			{row('岁破', r.keXing.suipo.dir, 'bad', undefined, undefined, r.keXing.suipo.gong)}
			{row('年五黄', `${r.keXing.wuHuang.dir || '中宫'}　${r.keXing.wuHuangRule}`, 'bad', undefined, undefined, r.keXing.wuHuang.gong === 5 ? 0 : r.keXing.wuHuang.gong)}
			{r.keXing.feiTaiSui ? row('飞太岁', `${r.keXing.feiTaiSui.text}　${r.keXing.feiTaiSui.rule}`, '', undefined, undefined, r.keXing.feiTaiSui.gong === 5 ? 0 : r.keXing.feiTaiSui.gong) : null}
			{note(r.keXing.zhuCi)}
		</>) : null}
		{r.keXing ? card('客星歌诀与用法', <>
			{r.keXing.jue.map((j)=>quote(j))}
			{r.keXing.shengKe.map((k, i)=>row(k.when, k.rule, JX(k.jx), `zdk-${i}`))}
			{note(r.keXing.zhuCi2)}
			{note(r.keXing.teShu)}
		</>, 'basis') : null}
		{card('判断的三重点', r.duan3.map((d)=>row(d.name, d.text, '', `zdd-${d.key}`)), 'basis')}
		{note(r.neiJuNote, 'basis')}
		{card('外六事的基本要求', WAI_LIUSHI_YAO.map((w)=>row(w.name, <><div>{w.gist}</div>{w.items.map((t)=><div key={t}>{t}</div>)}</>, '', `zdy-${w.key}`)), 'basis')}
		{card('自身宅形之讲究（八条）', ZHAI_XING_8.map((t, i)=>row(`${i + 1}`, t, '', `zdz-${i}`)), 'basis')}
		{card('外局六类看法', r.waiJuKinds.map((w)=>row(w.name, w.text, '', `zdk6-${w.key}`)), 'basis')}
		{card('选宅五原则', r.xuanZhai5.map((x)=>row(x.name, x.text, '', `zdx5-${x.key}`)), 'basis')}
		{card('应避开的特殊场所（十）', r.biKai10.map((t, i)=>row(`${i + 1}`, t, '', `zdb-${i}`)), 'basis')}
		{card(`阳宅三十则（${YANGZHAI_30.length} 则全录）`, <>
			{YANGZHAI_30.map((x)=>quote(x.text, '', '', `yz-${x.no}`, `${x.no}. ${x.title}`))}
			{note(YANGZHAI_30_NOTE)}
		</>, 'basis')}
		{note(r.note, 'basis')}
	</>);
}

export function snapshotLines(r) {
	const L = [];
	L.push(`${r.isCity ? '城市' : '农村'}阳宅 ${r.xiangShan ? `向${r.xiangShan} ` : ''}${r.yun}运 · ${r.verdict.text}`);
	if (r.xiangShou) { L.push(`首重向首：向首在${r.xiangShou.dir}，向星${r.xiangShou.star}${r.xiangShou.deLing ? '乘元得令' : '未得令'}；格局${r.xiangShou.ge}`); }
	if (r.ge.length) { L.push('峦头凶格：' + r.ge.map((x)=>`${x.name}(${x.harm})`).join('；')); }
	if (r.waiRows.length) { L.push('外局：' + r.waiRows.map((x)=>`${x.dir}${x.kind === 'shan' ? '山' : '水'}${x.star}${x.ok ? '合' : '违'}`).join(' ')); }
	if (r.qiao) { L.push(`峤星：${r.qiao.dir}（强化对宫${r.qiao.oppDir}）——${r.qiao.verdict.text}`); }
	L.push('内局：' + r.neiRows.map((n)=>`${n.name}${n.dir ? `(${n.dir})` : ''}${n.ok === null ? '未录' : (n.ok ? '合' : '违')}`).join(' '));
	if (r.neiXiongRows.length) { L.push('室内凶局：' + r.neiXiongRows.map((x)=>`${x.name}[${x.hits.join('、')}]`).join('；')); }
	// 🔴 未采纳的机器建议须**明标其为未经人工确认**，且与已确认者分行——
	//    否则模型会把机器所疑当作已定之事写死。
	if (r.geoScan) {
		const pend = r.geoScan.rows.filter((x)=>!x.taken);
		if (pend.length) {
			L.push('【待核·机器建议，未经人工确认，不可作已定之事】户型图几何检出：'
				+ pend.map((x)=>`${x.name}·${x.label}`).join('；'));
		}
		if (r.geoScan.skipped.length) {
			// 不用整行【…】:那会被 AI 导出/挂载的段头正则当成一段,自定义过段的用户后续「客星/大门/主辞/内外合参」全被静默删。
			L.push(`（几何检测未判 ${r.geoScan.skipped.length} 项——缺相应标记；「未检出」不等于「无此凶局」）`);
		}
	}
	if (r.keXing) {
		L.push(`客星（${r.keXing.ganZhi}）：太岁${r.keXing.taisui.dir}/岁破${r.keXing.suipo.dir}/年五黄${r.keXing.wuHuang.dir || '中'}`
			+ (r.keXing.feiTaiSui ? `/飞太岁${r.keXing.feiTaiSui.dir}` : ''));
		L.push(`大门：${r.keXing.menWarn.text}`);
		L.push(`🔴 ${r.keXing.zhuCi}`);
	}
	L.push(`内外合参：${r.neiWaiNote}`);
	return L;
}

export default { defaults, compute, Params, Chart, Panel, snapshotLines, board, octant, Palace };
