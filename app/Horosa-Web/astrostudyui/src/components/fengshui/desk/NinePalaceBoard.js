// 风水 · 九宫盘:各法共用的一张盘。各法只交数据(每宫一个主字、一行小注、吉凶),版面在这里。
//   方位只写一次(「东南 · 巽」);外圈二十四山,坐、向两山标金;吉凶只用字色,不铺色块。两星同宫的盘另用一道细边标这一对合不合(字色留给每颗星)。
//   点一格 = 看这一宫;右边栏里指到某一宫,这一格跟着亮,反过来也一样。
import React from 'react';
import { cellsOf, shanSpots, GONG_DIR } from './boardGeom';
import { GONG_GUA } from '../fengshuiData';

const BAND = 6.4;   // 外圈二十四山占整盘边长的 %
const toneClass = (t)=>(t === 'good' ? ' is-good' : (t === 'bad' ? ' is-bad' : (t === 'wang' ? ' is-wang' : (t === 'dim' ? ' is-dim' : ''))));

export function CellFace({ cell }){
	const mains = cell.mains || (cell.main !== undefined && cell.main !== '' ? [{ t: cell.main, tone: cell.tone }] : []);
	const lines = (cell.lines || []).filter(Boolean);
	const word = mains.length === 1 && typeof mains[0].t !== 'number';   // 写的是词不是数:英文的词长,字号另定
	return (
		<>
			{mains.length ? (
				<span className={`fsd-cell-main${mains.length > 1 ? ' is-pair' : ''}${cell.mainSize === 'small' ? ' is-small' : (word ? ' is-word' : '')}`}>
					{mains.map((m, i)=>(
						<span key={m.label || i} className={`fsd-cell-word${toneClass(m.tone)}`}>
							{m.label ? <i>{m.label}</i> : null}<b>{m.t}</b>
						</span>
					))}
				</span>
			) : null}
			<span className={`fsd-cell-notes${lines.length > 3 ? ' is-many' : ''}`}>
				{cell.sub ? <span className="fsd-cell-sub">{cell.sub}</span> : null}
				{lines.map((t, i)=><span key={i} className={`fsd-cell-line${toneClass(t.tone)}`}>{t.t || t}</span>)}
			</span>
		</>
	);
}

export default function NinePalaceBoard({ data, view, orient = 'south', size = 560, picked = 0, hover = 0, onPick, onHover, label = '九宫盘' }){
	const cells = cellsOf(orient, view.gXiang);
	const spots = shanSpots(orient, view.gXiang, BAND);
	const cell = size * (100 - 2 * BAND) / 300;
	const style = { width: size, height: size, '--fsd-cell': `${Math.round(cell)}px`, '--fsd-band': `${BAND}%` };
	// 外面这一层是导出找盘用的记号(报告、交互网页都按它取图);宫格是按钮画的,一并留在图里
	return (
		<div data-horosa-export-root="fengshui" data-figure-keep="1" className="fsd-figure">
		<div className={`fsd-board${cell < 134 ? ' is-tight' : ''}`} style={style} role="group" aria-label={label}>
			{spots.map((s)=>{
				const role = s.shan === view.zuo ? '坐' : (s.shan === view.xiang ? '向' : '');
				return (
					<span key={s.shan} className={`fsd-shan${role ? ' is-axis' : ''}${s.y < 10 || s.y > 90 ? ' is-flat' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
						{role ? <i>{role}</i> : null}<b>{s.shan}</b>
					</span>
				);
			})}
			<div className="fsd-board-cells">
				{cells.map(({ gong })=>{
					if(gong === 5){
						const c = data.center || {};
						const inner = <CellFace cell={c} />;
						return c.pick
							? <button type="button" key={5} className={`fsd-cell is-center${picked === 5 ? ' is-picked' : ''}`} aria-pressed={picked === 5} onClick={()=>onPick && onPick(5)}>{inner}</button>
							: <div key={5} className="fsd-cell is-center">{inner}</div>;
					}
					const c = (data.cells || {})[gong] || {};
					const cls = `fsd-cell${c.mains ? toneClass(c.tone) : ''}${picked === gong ? ' is-picked' : ''}${hover === gong ? ' is-hover' : ''}`;
					return (
						<button type="button" key={gong} className={cls} aria-pressed={picked === gong} onClick={()=>onPick && onPick(gong)}
							onMouseEnter={()=>onHover && onHover(gong)} onMouseLeave={()=>onHover && onHover(0)}>
							<span className={`fsd-cell-dir${gong === view.gZuo || gong === view.gXiang ? ' is-axis' : ''}`}><b>{GONG_DIR[gong]}</b><i>{GONG_GUA[gong]}</i></span>
							{gong === view.gZuo || gong === view.gXiang ? <span className="fsd-cell-axis">{gong === view.gZuo ? '坐方' : '向方'}</span> : null}
							<CellFace cell={c} />
						</button>
					);
				})}
			</div>
		</div>
		</div>
	);
}
