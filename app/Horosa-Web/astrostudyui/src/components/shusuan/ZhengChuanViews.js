// 神数正传 · 五派的中栏,一派一页、内容全部铺开。数由 ZhengChuanMain.getModel 算好,这里只画;verse(号) 取条文库里的原文(库没到时是空)。
// 铁板 / 邵子出条文,大定推数,六亲推属相与动爻,心易按表查号。
import React from 'react';
import { xiangTable, xingqingTable, bakeTable, XINYI_GONG } from '../../utils/zhengchuanXinyiLocal';
import { enT2s as plain } from '../../utils/scriptConvert/enT2s';
import { SCRIPT_KEEP_CLASS as KEEP } from '../../utils/scriptMode';
import HansText from '../common/HansText';
import { Cell, Facts, Grid, GuaLines, PillarGrid, Sec, Stage, Steps as RawSteps, Strip, VerseGrid, fourPillars } from './StageParts';
import { DaDingTable, Seven, TieBanTable, gzSum } from './ZhengChuanYears';

const Pillars = ({ m })=><PillarGrid list={fourPillars(m._pillars)} />;
const Gua = ({ children })=><span data-horosa-i18n="huangji">{plain(children)}</span>;
// 引擎给的步骤里卦名等是繁体底本:先归一成简体,界面用字再按当前语言走
const stepText = (x)=>{
	const t = plain(x);
	return /^[宫商角徵羽]$/.test(t) ? `${t}音` : t;
};
export const Steps = ({ steps })=><RawSteps steps={(steps || []).map((s)=>Object.keys(s).reduce((o, k)=>{ o[k] = typeof s[k] === 'string' ? stepText(s[k]) : s[k]; return o; }, {}))} />;
const WAITING = '条文库载入中（条文号已出，正文稍候）';

// ── 铁板:本命几条 + 一百零八年流年 ──
export function tiebanItems(m){
	const items = (m.benming && m.benming.items) || {};
	return Object.keys(items).reduce((acc, k)=>{
		if(items[k].skipped){ acc.push({ id: k, head: k, missing: items[k].reason }); }
		else{ (items[k].nums || []).forEach((no)=>acc.push({ id: `${k}${no}`, head: k, no })); }
		return acc;
	}, []);
}

function TieBan({ m, verse, loading }){
	const b = m.benming;
	const items = tiebanItems(m).map((x)=>({ ...x, text: x.no ? verse(x.no) : '', missing: x.missing || (loading ? WAITING : ''), source: 'tieban' }));
	return (
		<>
			<Strip cols={4} items={[['考刻', b.ke], ['本命数', b.benMingShu], ['十二辟卦', b.biGua ? <Gua>{b.biGua}</Gua> : ''], ['辟卦基数＋序数', b.base != null ? `${b.base} ＋ ${b.xuShu}` : '']]} />
			<Pillars m={m} />
			<Sec title="本命推算流程"><Steps steps={b.steps} /></Sec>
			{items.length ? <Sec title="本命条文"><VerseGrid items={items} /></Sec> : null}
			{(b.notes || []).map((n)=><p className="shus-quiet" key={n}>{n}</p>)}
			{m.liunian ? <Sec title="流年"><TieBanTable m={m} verse={verse} loading={loading} /></Sec> : null}
		</>
	);
}

// ── 邵子:先天命卦 → 三命数 → 后天命卦 → 断本命四项 ──
export const SHAOZI_TOPICS = ['性情', '祖业', '财运', '职业'];
function ThreeGua({ m }){
	const h = m.houTian;
	const list = [
		{ key: 'x', title: '先天命卦', lines: m.xianTian.lines, name: m.xianTian.gua && m.xianTian.gua.name },
		h ? { key: 'h', title: '后天命卦', lines: h.lines, name: h.gua && h.gua.name, yuan: h.dongYao } : null,
		h ? { key: 'b', title: '变卦', lines: h.bianLines, name: h.bianGua && h.bianGua.name, yuan: h.dongYao } : null,
	].filter(Boolean);
	return (
		<div className="shus-threegua">
			{list.map((x)=>(<div key={x.key}><span>{x.title}</span><GuaLines big lines={x.lines} yuan={x.yuan} /><strong><Gua>{x.name || '—'}</Gua></strong></div>))}
		</div>
	);
}

function ShaoZi({ m, verse, loading }){
	const xt = m.xianTian; const h = m.houTian;
	const items = SHAOZI_TOPICS.map((k)=>({ id: k, head: k, v: m.benming && m.benming[k] })).filter((x)=>x.v)
		.map((x)=>({ id: x.id, head: x.head, no: x.v.num, text: x.v.num ? verse(x.v.num) : '', source: 'shaozi', missing: x.v.num ? (loading ? WAITING : '') : '（不可得）' }));
	const tm = (x)=>`${x.num}${x.special ? '（整除特例）' : ''}`;
	return (
		<>
			<Pillars m={m} />
			<ThreeGua m={m} />
			<Sec title="先天命卦"><Facts wide rows={[
				['天数（奇数和）', `${xt.tian} → 余 ${xt.tianRem} → ${plain(xt.tianGua)}`], ['地数（偶数和）', `${xt.di} → 余 ${xt.diRem} → ${plain(xt.diGua)}`],
				['配法', xt.groupA ? '阳男阴女：天上地下' : '阴男阳女：天下地上'], ['先天命卦', <Gua>{(xt.gua && xt.gua.name) || '—'}</Gua>],
			]} /></Sec>
			<Sec title="三命数"><Facts wide rows={[
				['天命数', tm(m.tianMing)], ['地命数', tm(m.diMing)],
				['人命数', m.renMing.num != null ? `${plain(m.renMing.gua)}${m.renMing.guaNum} ＋ ${plain(m.renMing.sound)}${m.renMing.qiNum} ＝ ${m.renMing.num}` : '—'],
			]} /></Sec>
			{h ? (
				<Sec title="后天命卦"><Facts wide rows={[
					['上卦', `${h.diCalc.sum}÷9 余${h.diCalc.rem} → ${plain(h.up)}`], ['下卦', `${h.tianCalc.sum}÷9 余${h.tianCalc.rem} → ${plain(h.lo)}`],
					['后天命卦', <Gua>{(h.gua && h.gua.name) || '—'}</Gua>], ['动爻', `人命数四位和 ${h.dongCalc.digits}÷6 余${h.dongCalc.rem} → ${h.dongYao}爻动`], ['变卦', <Gua>{(h.bianGua && h.bianGua.name) || '—'}</Gua>],
				]} /></Sec>
			) : null}
			{items.length ? <Sec title="断本命"><VerseGrid cols={2} items={items} /></Sec> : null}
			{m.dress ? <Sec title="装卦"><Facts wide rows={m.dress.yaos.slice().reverse().map(yaoRow)} /></Sec> : null}
			{(m.notes || []).map((n)=><p className="shus-quiet" key={n}>{n}</p>)}
		</>
	);
}

// ── 大定:七位策数,推某一年 ──
function DaDing({ m, opts }){
	const y = m.year; const d = m.derived || {}; const used = m.input || {}; const o = opts || {};
	const src = (auto, manual)=>(manual ? `${manual}（手订）` : (auto || '—'));
	return (
		<>
			<Strip cols={4} items={[['七位策积', y.sum], ['45 除取余', `${y.r45}${y.exhausted ? '（整除＝尽期）' : '（不满45，三因）'}`], ['12 除取余（见绝期）', y.r12], ['死月', m.month && m.month.hit ? `${lunarMonth(m.month.hit.monthNo)} ${m.month.hit.gz}` : '（未至尽数）']]} />
			<Pillars m={m} />
			<Sec title={d.year ? <><span>所推之年</span> <span className="shus-num">{d.year}</span></> : '所推之年'}>
				{d.year ? <Facts wide rows={[
					['虚岁', src(d.age, o.age)], ['大运', d.beforeQiYun ? `${used.dayun}（其时未行大运，取月柱）` : src(d.dayun, o.dayun)],
					['小运', src(d.xiaoyun, o.xiaoyun)], ['岁君', src(d.suijun, o.suijun)],
				]} /> : <p className="shus-quiet">还没选推哪一年：先拿本命四柱代替，虚岁按 40 岁算。</p>}
			</Sec>
			<Sec title="七位"><Seven items={y.items} /></Sec>
			<Sec title="起推人生死数"><Steps steps={y.steps.map((s)=>({ ...s, detail: gzSum(s.detail) }))} /></Sec>
			{m.years && m.years.length ? <Sec title="逐年"><DaDingTable m={m} /></Sec> : null}
		</>
	);
}

// ── 六亲:夫妻属相、父母属相、妻家姓氏、玄机卦动爻 ──
const KIN = [['spouse', '夫妻'], ['parent', '父母']];
function LiuQin({ m }){
	const sx = m.shengxiao; const xs = m.xingshi; const xj = m.xuanji;
	const dun = (k)=>{ const it = sx && sx.items[k]; return (it && it.dun) || null; };
	const names = xs && !xs.missing ? (xs.candidates || []) : [];
	return (
		<>
			<Pillars m={m} />
			<Grid cols={4}>
				{KIN.map(([k, label])=><Cell key={k} label={label}><strong className="shus-cell-value">{dun(k) ? `属${dun(k).shengxiao}` : '—'}</strong><em>{dun(k) ? dun(k).hitGz : '（不可得）'}</em></Cell>)}
				<Cell label="妻家姓氏"><strong className={`shus-cell-value ${KEEP}`}><HansText>{names.length ? names.map((c)=>c.name).join('、') : '—'}</HansText></strong><em>{names.length ? `${xs.ganRow} 行` : (xs && xs.missing ? '本格不推' : '此格无合者')}</em></Cell>
				<Cell label="玄机卦"><strong className="shus-cell-value">{xj && xj.dongYao ? `${xj.dongYao} 爻动` : '—'}</strong><em>{xj ? <><span>{`${xj.askHourZhi}时`}</span> <span>{xj.env}</span></> : ''}</em></Cell>
			</Grid>
			{sx ? <Sec title="十二宫与六亲宫"><Steps steps={sx.steps} /></Sec> : null}
			{sx ? <Sec title="旬遁断属相"><Facts rows={KIN.map(([k, label])=>{ const it = sx.items[k]; const d = dun(k); return [`${label}宫`, d ? <><span>{`${it.gz} → ${d.ganUsed} 居 ${plain(d.p0Gua)}${d.p0} → 起 ${d.xunShou} 顺数 ${d.k} 位落 ${plain(d.pGua)}${d.p} → ${d.dunGan} → ${d.hitGz}`}</span> → <span>{`属${d.shengxiao}`}</span></> : '（不可得）']; })} /></Sec> : null}
			{xs ? (
				<Sec title="秘音断妻姓氏" note={xs.missing || ''}>
					{xs.missing ? null : <Facts rows={[
						['先天／后天五行', `${xs.xianTianWuxing || '—'}／${xs.houTianWuxing || '—'}`], ['入谱', `第 ${xs.tableNo} 表 ${xs.ganRow} 行`],
						['合者', surnames(names)], ['条文号', xs.chengShuNote],
					]} />}
					<Steps steps={xs.steps} />
				</Sec>
			) : null}
			{xj ? <Sec title="玄机卦动爻"><Steps steps={xj.steps} /></Sec> : null}
		</>
	);
}

// ── 心易:查询。所得三项 + 三张秘数表 ──
// 十六声写成「日声」「开声」:单一个「日」「开」读不出是声音
export const soundText = (x)=>`${plain(x)}声`;

// 「水 父母 世」分开写,英日文各认各的
export const yaoRow = (y)=>[<><span>{`${y.pos}爻`}</span> <span>{y.gz}</span></>, <><span>{y.wuxing}</span> <span>{y.liuqin}</span>{y.shiYing ? <> <b className="shus-hit">{y.shiYing}</b></> : null}</>];

// 这一派还缺什么:原典没有写的地方,说人话
const GAP_TEXT = {
	'姓氏偏旁五行之判据': ['姓氏归哪一行', '古籍只说「偏旁带木的」，没有列表。照它的算例看，偏旁就是木、火、土、金、水本字的才算，草头、竹头、禾旁都不算。271 个姓里只有 36 个合得上，所以多数格没有姓氏可对。'],
	'铁算心法·上卦': ['铁算心法的上卦', '要靠默念秘咒来定，秘咒的内容古籍没有写。上卦求不出，只列出各时辰的心法次序。'],
	'范围秘音·成数序': ['范围秘音的条文号', '要先查「六十四卦谱」，看姓氏入哪一卦，书里没有这张谱。推得出姓氏，推不出条文号。'],
	'八门法断生肖': ['八门法断生肖', '两张盘转多少、取哪一门，古籍没有写，所以这一法没有做。'],
	'起数入口': ['从生辰怎么起数', '「声音」「卦气」「余数」怎么从八字或玄机卦得来，古籍没有写，原作者也说暂不公开。所以这里要自己选，照表查号。'],
	'条文正文': ['条文的正文', '古籍只留下秘数表，没有留下条文。它的条文号和别派的号码段相同，内容却完全不同，不能拿别派的条文来配。'],
	'命运/财运/福德/喜忌/祖坟 五项': ['命运、财运、福德、喜忌、祖坟', '这五项的秘数表古籍没有给出，所以没有列。'],
};
export const gapRows = (meta)=>((meta && meta.gaps) || []).map((g)=>GAP_TEXT[g.item] || [g.item, g.reason]);

// 大定按节令月排,一月就是正月(寅月)
const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
export const lunarMonth = (n)=>`${MONTHS[n - 1] || n}月`;

// 妻家姓氏:姓照底本的字(简体界面折成简体),后面注在表里哪一栏
export const surnames = (list)=>(list && list.length ? list.map((c, i)=><React.Fragment key={`${c.name}${c.zhi}`}>{i ? '、' : null}<span className={KEEP}><HansText>{c.name}</HansText></span><span>{`（${c.zhi} 栏）`}</span></React.Fragment>) : '此格无合者');

export const numText = (x)=>(typeof x === 'number' ? `${x}` : `${x.mark ? `${x.mark} ` : ''}${x.num}`);
function XinYi({ m }){
	const q = m.input || {};
	const t = q.item ? xiangTable(q.item) : null;
	const xqRow = q.xqZhi ? xingqingTable().find((r)=>r.zhi === q.xqZhi) : null;
	const hit = (on, x)=>(on ? <b className="shus-hit">{x}</b> : x);
	return (
		<>
			<Grid cols={3}>
				{m.bake ? <Cell label="八刻分命"><strong className="shus-cell-value"><Gua>{m.bake.gua || '—'}</Gua></strong><em><span>{m.bake.ke}</span> <span>{`${plain(m.bake.gong)}宫`}</span></em></Cell> : null}
				{m.xiang ? <Cell label={plain(m.xiang.item)}><strong className="shus-cell-value shus-num">{m.xiang.picked.map((x)=>x.num).join('、') || '—'}</strong><em>{soundText(m.xiang.sound)}</em></Cell> : null}
				{m.xingqing ? <Cell label="性情"><strong className="shus-cell-value shus-num">{m.xingqing.nums.join('、') || '—'}</strong><em><span>{m.xingqing.zhi}</span> <span>{`余 ${m.xingqing.yushu}`}</span></em></Cell> : null}
			</Grid>
			<Sec title="本支体例"><Facts rows={[
				['性质', '只能查号：古籍只写了部分口诀和秘数表，没有写从生辰怎么起数'],
				['条文正文', '古籍没有留下这一支的条文，所以只给条文号'],
				m.xiang ? ['本格全数', m.xiang.all.map(numText).join('、')] : null, m.xiang ? ['取值之别', m.xiang.pickNote] : null, m.xiang ? ['括号之注', m.xiang.bracketNote, { orig: true }] : null,
				m.xingqing && m.xingqing.ambiguous ? ['存疑', m.xingqing.ambiguous] : null,
			]} /></Sec>
			<Sec title="八刻分命表">
				<table className="shus-table">
					<thead><tr><th aria-label="刻" />{XINYI_GONG.map((g)=><th key={g} scope="col" className={g === q.gong ? 'is-on' : ''}>{plain(g)}</th>)}</tr></thead>
					<tbody>{bakeTable().map((r)=>(<tr key={r.ke}><th scope="row" className={r.ke === q.ke ? 'is-on' : ''}>{r.ke}</th>{r.guas.map((g, i)=><td key={XINYI_GONG[i]} className={r.ke === q.ke && XINYI_GONG[i] === q.gong ? 'is-hit' : ''}><Gua>{g}</Gua></td>)}</tr>))}</tbody>
				</table>
			</Sec>
			{t ? <Sec title={<><span>{plain(t.item)}</span> <span>秘数表</span></>}><Facts wide rows={[...t.rowsA, ...t.rowsB].map((r)=>[hit(r.sound === q.sound, soundText(r.sound)), hit(r.sound === q.sound, r.cell.map(numText).join('、'))])} /></Sec> : null}
			{xqRow ? <Sec title={<><span>性情秘数表</span> <span>{xqRow.zhi}</span></>}><Facts wide rows={xqRow.cells.map((c, i)=>{ const on = `${i + 1}` === `${q.xqYushu}`; return [hit(on, `余 ${i + 1}`), hit(on, c.join('、'))]; })} /></Sec> : null}
		</>
	);
}

const PAGES = { tieban: TieBan, shaozi: ShaoZi, dading: DaDing, liuqin: LiuQin, xinyi: XinYi };

export function ZhengChuanCenter({ m, label, verse, loading, opts }){
	const Page = PAGES[m.school] || TieBan;
	return <Stage title="神数正传" sub={label}><Page m={m} verse={verse} loading={loading} opts={opts} /></Stage>;
}
