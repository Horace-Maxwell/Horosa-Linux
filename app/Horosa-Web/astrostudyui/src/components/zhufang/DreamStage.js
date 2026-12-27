// 十三月亮历中栏:上面是这一天的 Kin,下面是 260 格方阵(二十个图腾走十三遍),再下面七天条;view='wheel' 时方阵换成圆盘。
import React, { useEffect } from 'react';
import { DREAMSPELL_SEALS } from '../../utils/zhufangArts';
import { useUiScriptMode } from '../../utils/uiEnglish';
import useBoxWidth from '../../utils/useBoxWidth';
import DayGlyph from './DayGlyph';
import { DayStrip } from './stageParts';
import { dreamOf, nearestKin, FIRST_JDN } from './dayMath';
import { kinText } from './zhufangText';
import { dreamDate, sealTone } from './dreamText';
import DreamWheel from './DreamWheel';

export default function DreamStage({ jdn, birth, onGo, view }){
	const [grid, w] = useBoxWidth();
	const mode = useUiScriptMode();
	const ds = dreamOf(jdn);
	const tight = !!w && w < 480;   // 二十列排不下:方阵自己横向滚,眼下这一格滚到中间
	useEffect(()=>{
		const g = grid.current;
		const b = tight && g ? g.querySelector('.is-now') : null;
		if(b){ g.scrollLeft = b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2; }
	}, [tight, ds.kin, grid]);
	const key = (e)=>{
		const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 20, ArrowUp: -20 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const to = ((ds.kin - 1 + d) % 260 + 260) % 260 + 1;
		onGo(nearestKin(jdn, to));
		const b = grid.current && grid.current.querySelector(`[data-kin="${to}"]`);
		if(b){ b.focus(); }
	};
	const strip = (
		<DayStrip jdn={jdn} birth={birth} min={FIRST_JDN} onGo={onGo} cell={(j)=>{
			const x = dreamOf(j);
			return <><DayGlyph sign={x.seal - 1} size={26} className={sealTone(x.seal)} /><span className="zfx-day-name">{`Kin ${x.kin}`}</span><span className="zfx-day-sub">{x.sealName}</span></>;
		}} />
	);
	if(view === 'wheel'){ return <><DreamWheel ds={ds} jdn={jdn} onGo={onGo} />{strip}</>; }
	return (
		<>
			<div className="zfx-kin">
				<DayGlyph sign={ds.seal - 1} size={84} className={sealTone(ds.seal)} />
				<div className="zfx-kin-no"><span>Kin</span><strong>{ds.kin}</strong></div>
				<div className="zfx-kin-text">
					<div className="zfx-kin-name">{kinText(ds, mode)}</div>
					<div className="zfx-kin-date">{dreamDate(ds)}</div>
				</div>
			</div>
			<div className={`zfx-tzgrid${w && w < 620 ? ' is-narrow' : ''}${tight ? ' is-tight' : ''}`} role="group" aria-label="260 天方阵" ref={grid} onKeyDown={key}>
				{DREAMSPELL_SEALS.map((name, i)=><span key={name} className={`zfx-tzgrid-head ${sealTone(i + 1)}${i + 1 === ds.seal ? ' is-on' : ''}`} title={name}><DayGlyph sign={i} size={22} /></span>)}
				{Array.from({ length: 260 }, (_, i)=>{
					const kin = i + 1;
					const now = kin === ds.kin;
					const wave = kin >= ds.wavespell.kin && kin < ds.wavespell.kin + 13;
					return <button type="button" key={kin} data-kin={kin} className={`zfx-cell${now ? ' is-now' : ''}${wave ? ' is-wave' : ''}`} tabIndex={now ? 0 : -1} aria-current={now ? 'date' : undefined} onClick={()=>onGo(nearestKin(jdn, kin))}>{kin}</button>;
				})}
			</div>
			{strip}
		</>
	);
}
