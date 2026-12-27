// 神数正传 · 两派的逐年总表:铁板一百零八年条文、大定逐年推数。数由 ZhengChuanMain.getModel 算好,这里只排表。
import React from 'react';
import { SCRIPT_KEEP_CLASS as KEEP } from '../../utils/scriptMode';
import HansText from '../common/HansText';
import { dadingDeathYear } from '../../utils/zhengchuanDadingLocal';
import { addDisplayYears } from '../../utils/dateStrSafe';
import { Facts, Steps, Verse, VerseActs, has, thisYear } from './StageParts';
import LuckTable from './LuckTable';

const ageSpan = (a, b)=><span className="shus-num">{`${a}–${b} 岁`}</span>;
const yearSpan = (list)=>(list.length && list[0].year ? <span className="shus-lead-year shus-num">{`${list[0].year}–${list[list.length - 1].year}`}</span> : null);
const MISSING = '古籍原缺此格';
const Orig = ({ children })=><span className={KEEP}><HansText>{has(children) ? children : null}</HansText></span>;

// ── 铁板:一百零八年,天四声十二年一轮,一轮一段 ──
const TB_COLS = [{ k: 'age', label: '岁', num: true }, { k: 'year', label: '年', num: true }, { k: 'gz', label: '干支' }, { k: 'si', label: '天四声' }, { k: 'mark', label: '标记' }, { k: 'letter', label: '字母' }, { k: 'no', label: '条文号', num: true }, { k: 'text', label: '条文' }];
export function tiebanYears(m){
	const birth = m._birthYear || 0;
	return m.liunian.rows.map((x)=>({ ...x, year: birth ? addDisplayYears(birth, x.age - 1) : 0 }));
}
const tbRow = (x, { verse, loading, now, extra })=>({
	id: x.age, now: !!x.year && x.year === now, ...extra,
	cells: {
		age: x.age, year: x.year || '', gz: x.gz, si: <Orig>{x.tianSiSheng}</Orig>, mark: <Orig>{x.mark}</Orig>, letter: <Orig>{x.letter}</Orig>, no: x.missing ? '' : x.num,
		text: x.missing ? <span className="shus-quiet">{MISSING}</span> : (verse(x.num) ? <Verse text={verse(x.num)} /> : <span className="shus-quiet">{loading ? '…' : '这个号没有条文。'}</span>),
	},
});

function TieBanMore({ x, ln, verse, loading }){
	const text = x.missing ? '' : verse(x.num);
	return (
		<>
			<div className="shus-pair-head"><span className="shus-num">{x.year || ''}</span><span>{x.gz}</span><span>{`${x.age}岁`}</span><b>{x.missing ? '' : x.num}</b></div>
			{text ? <p className="shus-yao-verse"><Verse text={text} /></p> : <p className="shus-yao-verse is-missing">{x.missing ? MISSING : (loading ? '条文库载入中（条文号已出，正文稍候）' : '这个号没有条文。')}</p>}
			<VerseActs item={{ no: x.num, text, source: 'tieban' }} />
			<div className="shus-gap">
				<Facts wide rows={[['后天命数', ln.houTian], ['天四声', <Orig>{x.tianSiSheng}</Orig>], ['标记', <Orig>{x.mark}</Orig>], ['字母', <Orig>{x.letter}</Orig>], ['基数', x.missing ? '' : x.val], ['加数', x.missing ? '' : x.add]]} />
			</div>
		</>
	);
}

export function TieBanTable({ m, verse, loading }){
	const ln = m.liunian;
	const groups = React.useMemo(()=>{
		const now = thisYear();
		const all = tiebanYears(m);
		return Array.from({ length: Math.ceil(all.length / 12) }, (_, i)=>{
			const list = all.slice(i * 12, i * 12 + 12);
			const a = list[0].age; const b = list[list.length - 1].age;
			return {
				id: `t${i}`, jump: `${a}–${b}`, now: list.some((x)=>x.year && x.year === now), since: list[0].year,
				cells: { lead: <><span className="shus-lead-age">{ageSpan(a, b)}</span>{yearSpan(list)}</> },
				rows: list.map((x)=>tbRow(x, { verse, loading, now, extra: { detail: ()=><TieBanMore x={x} ln={ln} verse={verse} loading={loading} /> } })),
			};
		});
	}, [m, ln, verse, loading]);
	return (
		<LuckTable kind="tieban" label="流年" cols={TB_COLS} stepCols={[{ k: 'lead' }]} groups={groups}
			note={<><p><span>后天命数</span> <span className="shus-num">{ln.houTian}</span></p><p><span>天四声（12 年一循环）</span> <Orig>{ln.seq.join(' ')}</Orig></p></>} />
	);
}

// ── 大定:每一年的虚岁、岁君、大运、小运都由八字的推运表出,逐年走同一条链 ──
const DD_COLS = [
	{ k: 'age', label: '岁', num: true }, { k: 'year', label: '年', num: true }, { k: 'sui', label: '岁君' }, { k: 'da', label: '大运' }, { k: 'xiao', label: '小运' },
	{ k: 'sum', label: '策积', num: true }, { k: 'r45', label: '45 除余', num: true }, { k: 'r12', label: '12 除余', num: true }, { k: 'end', label: '结论' },
];
export function DaDingTable({ m }){
	const groups = React.useMemo(()=>{
		const now = thisYear();
		const out = [];
		(m.years || []).forEach((x)=>{ const g = out[out.length - 1]; if(g && g.da === x.dayun){ g.list.push(x); }else{ out.push({ da: x.dayun, list: [x] }); } });
		return out.map((g, i)=>{
			const { list } = g;
			const a = list[0].age; const b = list[list.length - 1].age;
			return {
				id: `d${i}`, jump: `${a}–${b}`, now: list.some((x)=>x.year === now), since: list[0].year,
				cells: { lead: <><b>{g.da || '起运前'}</b><span className="shus-lead-age">{ageSpan(a, b)}</span>{yearSpan(list)}</> },
				rows: list.map((x)=>({
					id: x.year, now: x.year === now,
					cells: { age: x.age, year: x.year, sui: x.suijun, da: x.dayun || <span className="shus-ping">未行</span>, xiao: x.xiaoyun, sum: x.sum, r45: x.r45, r12: x.r12, end: x.exhausted ? <b className="shus-hit">数尽</b> : <span className="shus-ping">数未尽</span> },
					detail: ()=><DaDingMore m={m} x={x} />,
				})),
			};
		});
	}, [m]);
	return <LuckTable kind="dading" label="逐年" cols={DD_COLS} stepCols={[{ k: 'lead' }]} groups={groups} note={<p>虚岁、大运、小运、岁君都照八字盘自己出，一年一行。没起运的年份，大运拿月柱代替。</p>} />;
}

// 「丙午17+庚子22+…」拆成一柱一段,英日文才认得出干支
export const gzSum = (t)=>(/^[㐀-鿿]{2}\d+\+/.test(t) ? t.split('+').map((x, i)=><React.Fragment key={i}>{i ? ' + ' : null}<span>{x.slice(0, 2)}</span> {x.slice(2)}</React.Fragment>) : t);
const SEVEN = ['年柱', '月柱', '日柱', '时柱', '大运', '小运', '岁君'];
export function Seven({ items }){
	return <div className="shus-seven">{items.map((x, i)=>(<div key={SEVEN[i]}><span>{SEVEN[i]}</span><strong>{x.gz}</strong><b className="shus-num">{x.ce}</b></div>))}</div>;
}
function DaDingMore({ m, x }){
	const y = dadingDeathYear({ pillars: m._pillars, dayun: x.dayun || m._pillars[1], xiaoyun: x.xiaoyun, suijun: x.suijun, age: x.age });
	if(!y){ return null; }
	return (
		<>
			<Seven items={y.items} />
			<div className="shus-gap"><Steps steps={y.steps.map((s)=>({ ...s, detail: gzSum(s.detail) }))} /></div>
		</>
	);
}
