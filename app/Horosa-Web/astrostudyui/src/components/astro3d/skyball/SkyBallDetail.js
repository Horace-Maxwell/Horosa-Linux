// 浑天仪 · 右栏「细目」:点到什么,就把它此刻的数目一行一行写出来。每行一个大字的数,一句小字说明。
import React, { useMemo } from 'react';
import { SCRIPT_KEEP_CLASS } from '../../../utils/scriptMode';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { XQButton } from '../../xq-ui';
import { detailOf, centreDetail } from './detail';
import { kindOf } from './refs';
import { useBall } from './SkyBall';

const clsOf = (x)=>(x && x.glyph ? 'skyball-glyph' : (x && x.keep ? SCRIPT_KEEP_CLASS : undefined));
const Piece = ({ x })=>(Array.isArray(x) ? <span className="skyball-pair">{x.map((y, i)=><Piece key={i} x={y} />)}</span> : <span className={clsOf(x)}>{typeof x === 'object' ? x.t : x}</span>);

function Line({ r, onPick }){
	const body = <strong>{r.value.map((x, i)=><Piece key={i} x={x} />)}</strong>;
	// 没有行名的 = 名单(成相的星、落在这一宫的星 …),整行可点
	if(!r.label){
		return (
			<li><button type="button" onClick={()=>onPick(r.ref)}>{body}{r.tail ? <em>{r.tail}</em> : null}{r.note ? <i>{r.note}</i> : null}</button></li>
		);
	}
	return <div className="skyball-row"><dt>{r.label}</dt><dd>{body}{r.note ? <small>{r.note}</small> : null}</dd></div>;
}

export default function SkyBallDetail({ engine }){
	const mode = useUiScriptMode();
	useBall(engine, ['pick', 'tick', 'data', 'set']);
	const ref = engine ? engine.pick : null, now = engine ? engine.now : null, about = engine ? engine.around : null, day = engine ? engine.day : null, field = !!(engine && engine.field);   // day 每算好一张就是一个新对象:换了地点、日期没变也认得出
	const d = useMemo(()=>{ if(!engine || !now){ return null; } return engine.centreKey === 'geo' ? detailOf(engine, ref, mode) : centreDetail(engine, ref); }, [engine, ref, now, about, mode, day, field]);   // eslint-disable-line react-hooks/exhaustive-deps
	if(!d){ return <div className="skyball-detail" />; }
	const pick = (r)=>engine.goTo(r), canTurn = engine.centreKey === 'geo' && !!engine.where(ref);
	return (
		<div className="skyball-detail">
			<div className="horosa-info-card skyball-head">
				{d.glyph || d.number ? <span className={`skyball-mark${d.glyph ? ' skyball-glyph' : ''}`} aria-hidden="true">{d.glyph || d.number}</span> : null}
				<div className="skyball-names">
					{d.pair ? <h3>{d.pair.map((p)=><button type="button" key={p.ref} onClick={()=>pick(p.ref)}>{p.glyph ? <span className="skyball-glyph">{p.glyph}</span> : null}<span>{p.name}</span></button>)}</h3> : <h3 className={d.said ? SCRIPT_KEEP_CLASS : undefined}>{d.title}</h3>}
					<p>{d.type}</p>
				</div>
				{canTurn && kindOf(ref) !== 'c' ? <XQButton size="small" onClick={()=>engine.goTo(ref)}>转过去</XQButton> : null}
				{d.names.length ? <p className={`skyball-alias ${SCRIPT_KEEP_CLASS}`}>{d.names.map((x)=><span key={x}>{x}</span>)}</p> : null}
				{d.say ? <p className="skyball-say">{d.say}</p> : null}
				{d.belongs ? <p className="skyball-say"><button type="button" className="skyball-link" onClick={()=>pick(d.belongs.ref)}><span className={d.belongs.said ? SCRIPT_KEEP_CLASS : undefined}>{d.belongs.text}</span></button></p> : null}
			</div>
			{d.groups.map((g)=>(
				<div key={g.title} className="horosa-info-card skyball-group">
					<div className="horosa-info-card-title">{g.title}</div>
					{g.rows[0].label ? <dl>{g.rows.map((r)=><Line key={r.label} r={r} />)}</dl> : <ul>{g.rows.map((r, i)=><Line key={`${r.ref}${i}`} r={r} onPick={pick} />)}</ul>}
				</div>
			))}
		</div>
	);
}
