// 水龙 · 平洋水法（registry 第二派）。契约见 ./registry.js。
// 🔴 snapshotLines 只回正文行；段头由 LiqiWorkspace.buildSnapshot 统一冠。
import React from 'react';
import { shuilong } from '../shuilong';
import {
	DIXING_5, SHUILONG_4JI, SHUI_8JI_ZI, SHUI_8XIONG_ZI, SHUILONG_XUE_6, SHUILONG_3GE,
	XIDAO_LOUDAO, XIU_CHI_LONG, ZHAOSHEN, SHUILONG_JIGE, SHUILONG_XIONGGE, SHUILONG_WUXING,
} from '../fengshuiShuilongData';
import ScoreStrip from '../desk/ScoreStrip';
import { PickCards } from '../desk/Chips';

const optsOf = (arr, get, blank = '没定')=>[{ value: '', label: blank }, ...arr.map(get)];
const DIXING_OPTS = DIXING_5.map((d)=>({ value: d, label: d }));
const flip = (list, v)=>{ const cur = new Set(list || []); if (cur.has(v)) { cur.delete(v); } else { cur.add(v); } return Array.from(cur); };
const tone = (jx)=>(jx === 'good' || jx === 'bad' ? jx : '');

export const defaults = {
	dixing: '平原', pingGangJianShui: true, ji: '', xuanwu: '', chanRao: 1,
	jiZi: [], xiongZi: [], xueXing: '', geKey: '', xidao: '', huanbao: 0, zhuanzhe: 0,
	xiuchi: '', houKong: null, zhaoshen: '', jiGe: '', xiongGe: '', wuxing: '',
};

export function compute(p) { return shuilong(p); }

// 水形八吉字、八凶字在中栏的卡片上点(每个字带一句说明)
export function Params({ p, patch, ui }) {
	const { sel, segField, numField, sec } = ui;
	const xidaoDef = (XIDAO_LOUDAO.find((x)=>x.name === p.xidao) || {}).def;
	return (<>
		{sec('地形', <>
			{sel('地形', p.dixing, DIXING_OPTS, (v)=>patch({ dixing: v }))}
			{p.dixing === '平冈' ? segField('平冈见不见水', p.pingGangJianShui ? 'y' : 'n', [{ value: 'y', label: '见水，归水龙' }, { value: 'n', label: '不见水，归山龙' }], (v)=>patch({ pingGangJianShui: v === 'y' })) : null}
			{sel('水龙四级', p.ji, optsOf(SHUILONG_4JI, (x)=>({ value: x.name, label: x.name })), (v)=>patch({ ji: v }))}
		</>, 'dixing')}
		{sec('水怎么走', <>
			{segField('屋后的水', p.xuanwu || 'na', [{ value: 'rao', label: '绕抱' }, { value: 'na', label: '没定' }, { value: 'ge', label: '直过反跳' }], (v)=>patch({ xuanwu: v === 'na' ? '' : v }), undefined, true)}
			{numField('枝水缠护几层', p.chanRao, (v)=>patch({ chanRao: Math.max(1, Math.min(3, +v || 1)) }), { min: 1, max: 3, precision: 0 })}
			{numField('环抱几重', p.huanbao, (v)=>patch({ huanbao: Math.max(0, Math.min(9, +v || 0)) }), { min: 0, max: 9, precision: 0 })}
			{numField('转折几次', p.zhuanzhe, (v)=>patch({ zhuanzhe: Math.max(0, Math.min(9, +v || 0)) }), { min: 0, max: 9, precision: 0 })}
			{sel('水龙五星', p.wuxing, optsOf(['金', '水', '土', '木', '火'], (x)=>({ value: x, label: `${x}星（${SHUILONG_WUXING.ji.indexOf(x) >= 0 ? '吉' : '忌'}）` })), (v)=>patch({ wuxing: v }))}
			{sel('秀龙痴龙', p.xiuchi, optsOf(XIU_CHI_LONG, (x)=>({ value: x.name, label: x.name })), (v)=>patch({ xiuchi: v }))}
		</>, 'shui')}
		{sec('穴和格局', <>
			{segField('穴后', p.houKong === true ? 'kong' : (p.houKong === false ? 'gao' : 'na'), [{ value: 'kong', label: '空，有吉水' }, { value: 'na', label: '没定' }, { value: 'gao', label: '高' }], (v)=>patch({ houKong: v === 'kong' ? true : (v === 'gao' ? false : null) }))}
			{sel('息道漏道', p.xidao, optsOf(XIDAO_LOUDAO, (x)=>({ value: x.name, label: x.name })), (v)=>patch({ xidao: v }))}
			{xidaoDef ? <div className="fsd-dim">{xidaoDef}</div> : null}
			{sel('水龙吉格', p.jiGe, optsOf(SHUILONG_JIGE, (x)=>({ value: x.name, label: `${x.name}（${x.n}图）` })), (v)=>patch({ jiGe: v }))}
			{sel('水龙凶格', p.xiongGe, optsOf(SHUILONG_XIONGGE, (x)=>({ value: x.name, label: x.name })), (v)=>patch({ xiongGe: v }))}
			{sel('照神', p.zhaoshen, optsOf(ZHAOSHEN, (x)=>({ value: x.when, label: x.when })), (v)=>patch({ zhaoshen: v }))}
		</>, 'ge')}
	</>);
}

export function Chart({ result, p, patch }) {
	const r = result, cur = p || defaults;
	const put = (key)=>(v, on)=>patch && patch({ [key]: on ? v : '' });
	const many = (key)=>(v)=>patch && patch({ [key]: flip(cur[key], v) });
	return (<>
		<ScoreStrip items={r.items.map((it)=>({ k: it.name, score: it.score, jx: it.jx }))} />
		<PickCards title="水形合哪几个吉字" items={SHUI_8JI_ZI.map((z)=>({ key: z.zi, label: z.zi, def: z.def, tone: 'good', on: (cur.jiZi || []).indexOf(z.zi) >= 0 }))} onToggle={many('jiZi')} />
		<PickCards title="犯哪几个凶字" items={SHUI_8XIONG_ZI.map((z)=>({ key: z.zi, label: z.zi, def: z.def, tone: 'bad', on: (cur.xiongZi || []).indexOf(z.zi) >= 0 }))} onToggle={many('xiongZi')} />
		<PickCards title="穴形" items={SHUILONG_XUE_6.map((x)=>({ key: x.name, label: x.name, def: x.def, on: cur.xueXing === x.name }))} onToggle={put('xueXing')} />
		<PickCards title="三大格" hint="定了格，右边给出立向的建议" items={SHUILONG_3GE.map((x)=>({ key: x.key, label: x.name, def: x.def, on: cur.geKey === x.key }))} onToggle={put('geKey')} />
	</>);
}

export function Panel({ result, ui }) {
	const { card, row, note = ()=>null } = ui;
	const r = result;
	return (<>
		{card('归山龙还是水龙', <>{row('结论', r.pai.label, r.pai.fa === 'shui' ? 'good' : '')}
			{row('依据', r.pai.by)}{row('先看什么', `${r.priority.text}。${r.priority.why}`)}</>)}
		{r.items.length ? card('逐项判定', r.items.map((it)=>row(it.name, `${it.verdict}（${it.score > 0 ? '+' : ''}${it.score}）`, tone(it.jx), `sl-${it.key}`))) : null}
		{r.ge ? card(`立向建议（${r.ge.name}）`, <>
			{r.lixiang.map((l, i)=>row(l.when, `${l.how}${l.note ? `——${l.note}` : ''}`, 'good', `lx-${i}`))}
			{r.ge.houyin ? row('后荫门槛', r.ge.houyin) : null}
			{r.ge.zhuyi ? row('注意', r.ge.zhuyi) : null}
		</>) : null}
		{card('葬法与穴后', <>
			{row('穴后', r.houkongRule.jue)}
			{row('离水', r.houkongRule.dist)}
			{row('葬深', `${r.zangfa.shen}；${r.zangfa.jinji}`)}
			{row('附加', r.zangfa.fujia)}
		</>, 'basis')}
		{r.ji ? card('规模大小', r.guimo.map((g)=>row(`${g.size}者`, g.jie, '', `gm-${g.size}`)), 'basis') : null}
		{card('平洋四原则', r.siYuanZe.map((y)=>row(y.name, y.pt, '', `py-${y.name}`)), 'basis')}
		{card('山水怎么分', <>{row('尺度', r.gaocun)}{row('平洋开面', r.kaimian)}{note(r.dixingEquivNote)}</>, 'basis')}
		{note(r.note, 'basis')}
	</>);
}

export function snapshotLines(r) {
	const L = [];
	L.push(`分派：${r.pai.label}（${r.pai.by}）· ${r.gaocun}`);
	if (r.items.length) { L.push('逐项：' + r.items.map((it)=>`${it.name}${it.verdict}(${it.score > 0 ? '+' : ''}${it.score})`).join('；')); }
	L.push(`总分 ${r.total} · ${r.grade.text}（合${r.goodN}·违${r.badN}）`);
	if (r.ge) { L.push(`三大格：${r.ge.name} → 立向 ${r.lixiang.map((l)=>`${l.when}宜${l.how}`).join('；')}`); }
	if (r.jiZi.length || r.xiongZi.length) { L.push(`水形字：吉[${r.jiZi.join('')}] 凶[${r.xiongZi.join('')}]`); }
	L.push(r.priority.text);
	L.push(r.note);
	return L;
}

export default { defaults, compute, Params, Chart, Panel, snapshotLines };
