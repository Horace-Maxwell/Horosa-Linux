// 八字格局:一副四柱一份笔记。四柱选齐自动读出记过的;换四柱或离开时,没存的先存下来。
import { useEffect, useRef, useState } from 'react';
import { XQPopconfirm } from '../xq-ui';
import XQIcon from '../xq-icons';
import RichEditor from '../RichEditor';
import { matchesUserQuery } from '../../utils/scriptMode';
import { Choices, CopyButton, Field, GanZhi, PillarRow, ToolActions, UseChartButton } from './parts';
import { PILLAR_KEYS, pillarsReady, samePillars } from './calc/pillars';
import { useChartPillars } from './useChartPillars';
import { blankRecord, isBlank, listPatterns, loadPattern, PATTERN_ATTRS, PATTERN_CODES, PATTERN_DONE, PATTERN_LEVEL, readDraft, removePattern, sameRecord, savePattern, writeDraft } from './patternStore';

const GENDERS = [{ value: -1, label: '不区分' }, { value: 1, label: '男' }, { value: 0, label: '女' }];
const opts = (list)=>list.map(([value, label])=>({ value, label }));
const labelOf = (list, v)=>(list.find((x)=>x[0] === v) || ['', ''])[1];
const genderText = (g)=>(g === -1 ? '男女通用' : (g === 1 ? '男' : '女'));

export default function BaziPattern({ fields }){
	const first = useRef(null);
	if(!first.current){
		const d = readDraft();
		const kept = pillarsReady(d.pillars) ? loadPattern(d.pillars, d.gender) : { rec: null, split: false };
		first.current = { ...d, base: kept.rec || blankRecord(), split: kept.split, rec: isBlank(d.rec) && kept.rec ? kept.rec : d.rec };
	}
	const [pillars, setPillars] = useState(first.current.pillars);
	const [gender, setGender] = useState(first.current.gender);
	const [rec, setRec] = useState(first.current.rec);
	const [base, setBase] = useState(first.current.base);      // 本机上存着的那份,用来判断有没有没存的改动
	const [split, setSplit] = useState(first.current.split);
	const [note, setNote] = useState('');
	const [saved, setSaved] = useState(listPatterns);
	const [q, setQ] = useState('');
	const [hint, setHint] = useState('');
	const chart = useChartPillars(fields);
	const ready = pillarsReady(pillars);
	const dirty = ready && !sameRecord(rec, base);
	const live = useRef(null);
	live.current = { pillars, gender, rec, dirty, split };

	useEffect(()=>{ writeDraft(pillars, gender, rec); }, [pillars, gender, rec]);
	// 离开这一件时把没存的存下来
	useEffect(()=>()=>{ const s = live.current; if(s.dirty){ savePattern(s.pillars, s.gender, s.rec, s.split); } }, []);

	// 一律认最新的一份(取当前命盘的四柱要等一下,这段时间里写的也要存上)
	const keep = ()=>{
		const s = live.current;
		if(!s.dirty){ return true; }
		const ok = savePattern(s.pillars, s.gender, s.rec, s.split);
		setSaved(listPatterns());
		return ok;
	};
	const show = (p, g)=>{
		const next = pillarsReady(p) ? loadPattern(p, g) : { rec: null, split: false };
		setPillars(p); setGender(g); setRec(next.rec || blankRecord()); setBase(next.rec || blankRecord()); setSplit(next.split);
	};
	const move = (p, g, after = '')=>{ const was = live.current.dirty; const ok = keep(); show(p, g); setHint(after); setNote(was ? (ok ? '刚才那份已经存下来了' : '本机空间满了，刚才那份没存上') : ''); };
	const change = (k, v)=>{ setNote(''); setRec((r)=>({ ...r, [k]: v })); };
	const save = ()=>{
		const ok = savePattern(pillars, gender, rec, false);
		setBase(rec); setSplit(false); setSaved(listPatterns());
		setNote(ok ? '已存在这台电脑上' : '本机空间满了，这份没存上');
	};
	const fromChart = ()=>chart.load((c)=>{ const g = c.bazi && c.bazi.gejuYongShen && c.bazi.gejuYongShen.geju; move(c.pillars, c.gender, g && g.name ? g.name : ''); });
	const drop = (row)=>{
		removePattern(row.pillars, row.gender); setSaved(listPatterns());
		if(!samePillars(row.pillars, pillars)){ return; }
		const seen = split ? 1 : gender;   // 男女记得不一样时,「不区分」看的是男的那份
		if(row.gender === -1 || seen === -1 || row.gender === seen){ show(pillars, gender); return; }
		setSplit(loadPattern(pillars, gender).split);   // 删的是另一性别那份:正在写的不动
	};
	const text = ()=>[
		`${PILLAR_KEYS.map((k)=>pillars[k]).join(' ')}（${genderText(gender)}）`,
		[labelOf(PATTERN_CODES, rec.格局码), labelOf(PATTERN_DONE, rec.格局成立), labelOf(PATTERN_LEVEL, rec.格局级别)].filter((x)=>x && x !== '未知').join('，'),
		rec.格局,
		PATTERN_ATTRS.filter(([k])=>rec[k] !== -1).map(([k, list])=>`${k}：${labelOf(list, rec[k])}`).join('，'),
		`${rec.描述 || ''}`.replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\n{2,}/g, '\n').trim(),
	].filter(Boolean).join('\n');
	const query = q.trim();
	const rows = query ? saved.filter((r)=>matchesUserQuery(`${r.id} ${labelOf(PATTERN_CODES, r.rec.格局码)} ${r.rec.格局}`, query)) : saved;
	const saveButton = <button type="button" className="ctl-main" disabled={!dirty && !split} onClick={split && gender === -1 ? undefined : save}>存下来</button>;
	return (
		<div className="ctl-pattern">
			<ToolActions>
				<UseChartButton fields={fields} onUse={fromChart} />
				<CopyButton text={text} label="复制这份" disabled={!ready} />
			</ToolActions>
			<div className="ctl-pattern-top">
				<PillarRow value={pillars} onChange={(p)=>move(p, gender)} />
				<Field label="性别"><Choices label="性别" value={gender} options={GENDERS} onChange={(g)=>move(pillars, g)} /></Field>
			</div>
			{chart.note ? <p className="ctl-note">{chart.note}</p> : null}
			{!ready ? <p className="ctl-empty">四柱还没选齐</p> : (
				<div className="ctl-pattern-body">
					{hint ? <p className="ctl-note">八字页给这张盘定的是<b>{hint}</b></p> : null}
					{split && gender === -1 ? <p className="ctl-note">这副四柱男女记得不一样，现在看的是男的那份。</p> : null}
					<Field label="格局">
						<Choices label="格局" value={rec.格局码} options={opts(PATTERN_CODES)} onChange={(v)=>change('格局码', v)} />
						<input type="text" className="ctl-q is-full" value={rec.格局} placeholder="用一句话说清这个格局" aria-label="用一句话说清这个格局" onChange={(e)=>change('格局', e.target.value)} />
					</Field>
					<div className="ctl-pattern-pair">
						<Field label="成不成"><Choices label="成不成" value={rec.格局成立} options={opts(PATTERN_DONE)} onChange={(v)=>change('格局成立', v)} /></Field>
						<Field label="级别"><Choices label="级别" value={rec.格局级别} options={opts(PATTERN_LEVEL)} onChange={(v)=>change('格局级别', v)} /></Field>
					</div>
					<div className="ctl-pattern-attrs">
						{PATTERN_ATTRS.map(([k, list])=><Field key={k} label={k}><Choices label={k} value={rec[k]} options={opts(list)} onChange={(v)=>change(k, v)} /></Field>)}
					</div>
					<Field label={<>细说<small>从哪里看出来的，应在什么事上</small></>}><RichEditor key={`${PILLAR_KEYS.map((k)=>pillars[k]).join('')}${gender}`} height={280} value={rec.描述} placeholder="" onChange={(v)=>{ if(`${v || ''}` !== `${live.current.rec.描述 || ''}`){ change('描述', v || ''); } }} /></Field>
					<div className="ctl-pattern-save">
						{split && gender === -1 ? <XQPopconfirm title="男女两份记得不一样，存下来会一起改成现在这份。" okText="一起改" cancelText="先不存" onConfirm={save}>{saveButton}</XQPopconfirm> : saveButton}
						<span className="ctl-quiet" role="status">{note || (dirty ? '有改动还没存' : '')}</span>
					</div>
				</div>
			)}
			{saved.length ? (
				<section className="ctl-sec">
					<div className="ctl-sec-head"><h3>{`记过的 ${saved.length} 份`}</h3>{saved.length > 6 ? <input type="text" className="ctl-q" value={q} placeholder="搜四柱或格局" aria-label="搜四柱或格局" onChange={(e)=>setQ(e.target.value)} /> : null}</div>
					<ul className="ctl-list">
						{rows.map((r)=>{
							const on = samePillars(r.pillars, pillars) && (r.gender === gender || (r.gender === -1 && gender === -1));
							return (
								<li key={r.id} className={on ? 'is-on' : ''}>
									<button type="button" className="ctl-list-main" onClick={()=>move(r.pillars, r.gender)}>
										<span className="ctl-gzs">{PILLAR_KEYS.map((k)=><GanZhi key={k} gz={r.pillars[k]} />)}</span>
										<span className="ctl-quiet">{genderText(r.gender)}</span>
										<span className="ctl-list-text">{[labelOf(PATTERN_CODES, r.rec.格局码), r.rec.格局].filter((x)=>x && x !== '未知').map((x, i)=><span key={i}>{x}</span>)}</span>
									</button>
									<XQPopconfirm title="删掉这份笔记？删了就找不回来。" okText="删掉" cancelText="留着" onConfirm={()=>drop(r)}>
										<button type="button" className="ctl-icon" aria-label="删掉这份笔记"><XQIcon name="delete" /></button>
									</XQPopconfirm>
								</li>
							);
						})}
					</ul>
					{rows.length ? null : <p className="ctl-empty">没有搜到。</p>}
				</section>
			) : null}
		</div>
	);
}
