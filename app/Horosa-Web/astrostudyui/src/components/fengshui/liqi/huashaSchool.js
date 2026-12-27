// 改造化煞（registry 第三派）。契约见 ./registry.js。
// 🔴 snapshotLines 只回正文行；段头由 LiqiWorkspace.buildSnapshot 统一冠。
import React from 'react';
import { huasha } from '../huasha';
import { XINGSHA_20, BUPIAN_5 } from '../fengshuiHuashaData';
import NinePalaceBoard from '../desk/NinePalaceBoard';
import Chips from '../desk/Chips';
import { GONG_DIR, GONG_ORDER_CW } from '../desk/boardGeom';
import { GONG_GUA, SHAN_24, OPP_GONG } from '../fengshuiData';
import { oppositeShan } from '../liqiWorkspace/options';
import { flowYearNow } from '../zeri';

const GONG_OPTS = [{ value: '0', label: '没填' }, ...GONG_ORDER_CW.map((g)=>({ value: String(g), label: `${GONG_DIR[g]} ${GONG_GUA[g]}` }))];
const TRIG_OPTS = [{ value: '', label: '没填' }, { value: 'jing', label: '安静' }, { value: 'dong', label: '有门路、灶、楼梯或在动土' }, { value: 'eshan', label: '有恶山恶水' }];
const TRIG_CN = { jing: '安静', dong: '有动象', eshan: '恶山恶水' };
const JX = (jx)=>(jx === 'good' ? 'good' : (jx === 'bad' ? 'bad' : ''));
const FIRES = (x)=>(x.fires ? '这一方有动象，要赶快化解' : '这一方安静，一般不出事');

export const defaults = {
	zhaiType: 'yang', xiangShan: '午', yun: 9,
	xingSha: [], env: {}, year: flowYearNow(),
	lishiGong: 0, duTianGong: 0, anJianGong: 0,
	zuoShanForRike: '', lingXingUse: '', lingXingShangShan: false,
};

export function compute(p) { return huasha(p); }

// 阴阳宅、向首、元运、流年归「房屋」一节;八方实况由宿主按 octant 画(左栏一张表,右栏「这一宫」一行)
export function Params({ p, patch, ui }) {
	const { sel, segField, check, sec } = ui;
	const list = p.xingSha || [];
	const toggleSha = (key, on)=>patch({ xingSha: on ? list.concat({ key, gong: 0 }) : list.filter((s)=>s.key !== key) });
	const setShaGong = (key, gong)=>patch({ xingSha: list.map((s)=>(s.key === key ? { ...s, gong: Number(gong) || 0 } : s)) });
	return (<>
		{sec('看得见的形煞', <>
			<Chips label="形煞二十种" onToggle={toggleSha} items={XINGSHA_20.map((x)=>({ key: x.key, label: x.name.replace('（形煞）', ''), title: x.def, on: list.some((s)=>s.key === x.key) }))} />
			{list.map((s)=>{ const x = XINGSHA_20.find((k)=>k.key === s.key); return x ? sel(`${x.name}在哪一方`, String(s.gong || 0), GONG_OPTS, (v)=>setShaGong(x.key, v), `hsg-${x.key}`) : null; })}
		</>, 'xing')}
		{sec('令星和岁破', <>
			{p.zhaiType === 'yin'
				? segField('当令向星上山', p.lingXingShangShan ? 'y' : 'n', [{ value: 'n', label: '没有' }, { value: 'y', label: '上山了' }], (v)=>patch({ lingXingShangShan: v === 'y' }))
				: sel('当令向星那一宫作什么用', p.lingXingUse, [{ value: '', label: '没有错用' }, { value: 'zao', label: '厨房灶位' }, { value: 'wei', label: '卫生间' }, { value: 'chu', label: '储藏间' }], (v)=>patch({ lingXingUse: v }))}
			{check('查坐山犯不犯岁破', p.zuoShanForRike !== 'off' && p.zuoShanForRike !== '', (on)=>patch({ zuoShanForRike: on ? 'on' : 'off' }), 'suipo')}
		</>, 'ling')}
		{sec('自己定宫位的三煞', <>
			{sel('力士在哪一宫', String(p.lishiGong || 0), GONG_OPTS, (v)=>patch({ lishiGong: +v }), 'lishi')}
			{sel('戊己都天在哪一宫', String(p.duTianGong || 0), GONG_OPTS, (v)=>patch({ duTianGong: +v }), 'dutian')}
			{sel('暗建煞在哪一宫', String(p.anJianGong || 0), GONG_OPTS, (v)=>patch({ anJianGong: +v }), 'anjian')}
			<div className="fsd-dim">传本没写这三样怎么起，知道宫位的自己填。</div>
		</>, 'own', true)}
	</>);
}

export const octant = ({ p, patch })=>({
	title: '八方动静', opts: TRIG_OPTS, select: true,
	get: (g)=>p.env[g] || '', set: (g, v)=>patch({ env: { ...p.env, [g]: v } }),
});

// 落在各宫的煞:形煞、日课、理气、令星合在一起
function atGong(r, g) {
	const list = [];
	const put = (x, kind, bad)=>{ if (x.gong === g) { list.push({ name: x.name, kind, bad, x }); } };
	r.xingSha.forEach((x)=>put(x, 'xing', true));
	r.qiShaRike.filter((x)=>x.hit !== false).forEach((x)=>put(x, 'rike', x.fires));
	r.qiShaLiqi.forEach((x)=>put(x, 'liqi', x.fires));
	if (r.lingXing && r.lingXing.hit) { put({ ...r.lingXing, name: '令星煞' }, 'ling', true); }
	return list;
}

export function board(result, p) {
	const env = (p && p.env) || {};
	const cells = {};
	GONG_ORDER_CW.forEach((g)=>{
		const list = atGong(result, g);
		cells[g] = {
			main: list.length ? list[0].name : '', mainSize: 'small', tone: list.some((x)=>x.bad) ? 'bad' : '',
			sub: list.length ? '' : '没有煞',
			lines: [...list.slice(1).map((x)=>({ t: x.name, tone: x.bad ? 'bad' : '' })), TRIG_CN[env[g]] || ''],
		};
	});
	return { cells, center: { main: result.total, sub: '项煞' } };
}

export function Chart({ result, p }) {
	const g = SHAN_24[result.xiangShan] ? SHAN_24[result.xiangShan][0] : 9;
	return <NinePalaceBoard data={board(result, p)} view={{ zuo: oppositeShan(result.xiangShan), xiang: result.xiangShan, gZuo: OPP_GONG[g], gXiang: g }} />;
}

const fixText = (list)=>(list.length > 1 ? list.map((f, i)=>`${i + 1}. ${f}`).join('　') : list.join(''));
// 接连几项用同一套化解的,第二项起只说同上
const fixOf = (list, i)=>{
	const t = fixText(list[i].fixList);
	for (let k = i - 1; k >= 0; k -= 1) { if (list[k].hit !== false) { return fixText(list[k].fixList) === t && t.length > 12 ? '同上' : t; } }
	return t;
};
function shaCard(ui, title, x, kind) {
	const { card, row } = ui;
	if (kind === 'xing') {
		return card(title, <>{row('样子', x.def)}{row('主', x.harm, 'bad')}{x.ying ? row('应在谁', x.ying) : null}{row('化解', fixText(x.fixList), 'good')}</>);
	}
	if (kind === 'rike') {
		return card(title, <>{row('今年', x.detail || x.def)}{x.hit === false ? null : row('要不要紧', FIRES(x), x.fires ? 'bad' : '')}{x.note ? row('取法', x.note) : null}{x.hit === false ? null : row('化解', fixText(x.fixList), 'good')}</>);
	}
	if (kind === 'ling') {
		return card(title, <>{row('结论', x.verdict.text, 'bad')}{row('主', x.harm, 'bad')}{row('化解', fixText(x.fixList), 'good')}</>);
	}
	return card(title, <>{row('星', `山${x.stars.shan} 向${x.stars.xiang} 运${x.stars.yun}（${x.label}）`)}{row('要不要紧', FIRES(x), x.fires ? 'bad' : '')}{row('主', x.harm)}{x.conflict ? row('存疑', x.conflict) : null}{row('化解', fixText(x.fixList), 'good')}</>);
}

export function Palace({ result, gong, ui }) {
	const list = atGong(result, gong);
	if (!list.length) { return ui.card('煞', <>{ui.row('这一方', '没有查到煞')}</>); }
	return <>{list.map((x, i)=><React.Fragment key={`${x.kind}-${i}`}>{shaCard(ui, x.name, x.x, x.kind)}</React.Fragment>)}</>;
}

export function Panel({ result, ui }) {
	const { card, row, note = ()=>null } = ui;
	const r = result;
	const where = (x)=>(x.gong ? `${GONG_DIR[x.gong]}　${x.name}` : x.name);
	return (<>
		{card('总断', <>{row('结论', r.verdict.text, JX(r.verdict.jx))}
			{r.lingXing ? row('令星', r.lingXing.gong ? `当令向星 ${r.lingXing.wangXiangStar} 在${GONG_DIR[r.lingXing.gong]}。${r.lingXing.verdict.text}` : r.lingXing.verdict.text, JX(r.lingXing.verdict.jx), undefined, undefined, r.lingXing.gong) : null}</>)}
		{r.xingSha.length ? card(`形煞 ${r.xingSha.length} 项`, r.xingSha.map((x, i)=>(
			<React.Fragment key={`hp-${x.key}`}>
				{row(where(x), x.def, 'bad', `hpd-${x.key}`, undefined, x.gong)}
				{row('　主', x.harm, '', `hph-${x.key}`)}
				{x.ying ? row('　应在谁', x.ying, '', `hpy-${x.key}`) : null}
				{row('　化解', fixOf(r.xingSha, i), 'good', `hpf-${x.key}`)}
			</React.Fragment>
		))) : null}
		{r.qiShaRike.length ? card(`${r.year ? `${r.year} 年` : '本年'}的气煞（来得猛，去得快）`, r.qiShaRike.map((x, i)=>(
			<React.Fragment key={`hr-${x.key}-${i}`}>
				{row(where(x), `${x.detail || x.def}${x.hit === false ? '' : `。${FIRES(x)}`}`, x.hit === false ? '' : (x.fires ? 'bad' : ''), `hrd-${x.key}`, undefined, x.gong)}
				{x.note ? row('　取法', x.note, '', `hrn-${x.key}`) : null}
				{x.hit === false ? null : row('　化解', fixOf(r.qiShaRike, i), 'good', `hrf-${x.key}`)}
			</React.Fragment>
		))) : null}
		{r.qiShaLiqi.length ? card(`飞星带来的气煞 ${r.qiShaLiqi.length} 项（来得慢，力量大）`, r.qiShaLiqi.map((x, i)=>(
			<React.Fragment key={`hl-${x.key}-${x.gong}-${i}`}>
				{row(where(x), `${x.label}，山${x.stars.shan} 向${x.stars.xiang} 运${x.stars.yun}。${FIRES(x)}`, x.fires ? 'bad' : '', `hld-${x.key}-${x.gong}`, undefined, x.gong)}
				{row('　主', x.harm, '', `hlh-${x.key}-${x.gong}`)}
				{x.conflict ? row('　存疑', x.conflict, '', `hlc-${x.key}-${x.gong}`) : null}
				{row('　化解', fixOf(r.qiShaLiqi, i), 'good', `hlf-${x.key}-${x.gong}`)}
			</React.Fragment>
		))) : null}
		{r.lingXing ? card('令星煞', <>
			{row('说的是', r.lingXing.def)}
			{r.lingXing.hit ? row('主', r.lingXing.harm, 'bad') : null}
			{r.lingXing.hit ? row('化解', fixText(r.lingXing.fixList), 'good') : null}
		</>, r.lingXing.hit ? undefined : 'basis') : null}
		{r.wupin.length ? card('化解要用的东西', r.wupin.map((w)=>row(w.name, w.use, '', `hw-${w.key}`))) : null}
		{card('补偏救弊五法', BUPIAN_5.map((b)=>row(b.name, `【${b.when}】${b.how}`, '', `hb-${b.key}`)), 'basis')}
		{card('远近和轻重', <>{row('远近之限', r.yuanJin)}{r.weiHai3.map((w)=>row(w.level, w.text, '', `wh-${w.level}`))}</>, 'basis')}
		{card('形煞之物四类', r.leibie.map((l)=>row(l.name, l.items, '', `hlb-${l.name}`)), 'basis')}
		{note(r.qiShaNote, 'basis')}
		{note(r.note, 'basis')}
	</>);
}

export function snapshotLines(r) {
	const L = [];
	L.push(`${r.isYin ? '阴宅' : '阳宅'} ${r.xiangShan ? `向${r.xiangShan} ` : ''}${r.yun}运 · ${r.verdict.text}`);
	if (r.xingSha.length) {
		L.push('形煞：' + r.xingSha.map((x)=>`${x.name}${x.dir ? `(${x.dir})` : ''}—${x.harm}`).join('；'));
		L.push('形煞化解：' + r.xingSha.map((x)=>`${x.name}→${x.fixList.join('／')}`).join('；'));
	}
	const rk = r.qiShaRike.filter((x)=>x.hit !== false);
	if (rk.length) {
		L.push('气煞·日课：' + rk.map((x)=>`${x.name}${x.dir ? `(${x.dir})` : ''}${x.fires ? '·有动象须化' : '·静无灾'}`).join('；'));
	}
	// 坐山正犯岁破单列一句(登记坐山且犯才出)。
	if (r.zuoSuiPo && r.zuoSuiPoText) { L.push(`坐山岁破：${r.zuoSuiPoText}`); }
	if (r.qiShaLiqi.length) {
		L.push('气煞·理气：' + r.qiShaLiqi.map((x)=>`${x.dir}${x.name}(山${x.stars.shan}向${x.stars.xiang}运${x.stars.yun})${x.fires ? '·有动象须化' : '·静无灾'}`).join('；'));
	}
	if (r.lingXing && r.lingXing.hit) { L.push(`令星煞：${r.lingXing.verdict.text}（当令向星 ${r.lingXing.wangXiangStar} 居 ${r.lingXing.dir}）`); }
	if (r.wupin.length) { L.push('化解用品：' + r.wupin.map((w)=>w.name).join('、')); }
	L.push(`口径：${r.qiShaNote}`);
	return L;
}

export default { defaults, compute, Params, Chart, Panel, snapshotLines, board, octant, Palace };
