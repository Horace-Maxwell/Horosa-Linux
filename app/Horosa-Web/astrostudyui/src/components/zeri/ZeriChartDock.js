// 结果旁边那一格:鼠标(或键盘焦点)停在哪一行,就画那一行那一刻的盘,盘下面逐条写设定与实际。
// 换行只重画这一格(peek 小仓订阅),不重画整张表;停稳了再换,一路划过去不逐行排盘。
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { XQButton, XQIconButton, XQSegmented } from '../xq-ui';
import ZeriExplain from './zeriExplainView';
import { ZeriMiniPan } from './ZeriMiniPanPopup';
import { rowMoment } from './zeriHostUtils';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';

const SETTLE_MS = 110;
// 各家盘面的高(随这一格的宽);派描述里自带 panHeight 的(奇门、黄历)照它
// 圆盘按这个边长画好再整张缩到这一格:字与线的疏密跟大图一样,不挤成一团
const DRAW_AT = { tianxing: 700, qizheng: 720, india: 640, taiyi: 640, liureng: 600, sanshi: 600 };	// 三式表头三块并排要 560 才放得下
const PAN_HEIGHT = { bazi: 'auto', ziwei: (w)=>w * 1.12, liureng: (w)=>w * 1.12, taiyi: (w)=>w * 1.04, sanshi: (w)=>w * 1.45 };

// 正看哪一行:{ i };换行时通知订阅的人。shown = 旁边那一格此刻画着的 { i, which }(没画 = null),导出时按它起盘
export function createPeek(){
	let at = -1;
	const subs = new Set();
	return {
		shown: null,
		get: ()=>at,
		set: (i)=>{ if(i !== at){ at = i; subs.forEach((f)=>f(i)); } },
		reset: ()=>{ at = -1; },   // 换了一批结果:只清掉,不通知(接着就会摆上新的第一行)
		subscribe: (f)=>{ subs.add(f); return ()=>{ subs.delete(f); }; },
	};
}

export default function ZeriChartDock({ school, peek, rows, epoch, dayGrain, vocab, panProps, page, leaves, explainMap, onNeed, onPick, onEnlarge }){
	const [at, setAt] = useState({ i: peek.get(), which: 'start' });
	const [width, setWidth] = useState(0);
	const timer = useRef(null);
	const observer = useRef(null);
	useEffect(()=>{
		const off = peek.subscribe((i)=>{
			clearTimeout(timer.current);
			timer.current = setTimeout(()=>setAt({ i, which: 'start' }), SETTLE_MS);
		});
		setAt((s)=>(s.i === peek.get() ? s : { i: peek.get(), which: 'start' }));
		return ()=>{ clearTimeout(timer.current); off(); };
	}, [peek, epoch]);
	const setBox = useCallback((el)=>{
		if(observer.current){ observer.current.disconnect(); observer.current = null; }
		if(!el){ return; }
		const measure = ()=>{ if(el.clientWidth > 0){ setWidth(el.clientWidth); } };
		measure();
		observer.current = createDeferredResizeObserver(measure);
		if(observer.current){ observer.current.observe(el); }
	}, []);
	const row = rows[at.i] || null;
	const which = row && at.which === 'end' ? 'end' : 'start';
	const key = `${epoch}:${at.i}${which === 'end' ? ':end' : ''}`;
	useEffect(()=>{ if(row){ onNeed(row, at.i, which); } }, [key, !!row]);	// eslint-disable-line react-hooks/exhaustive-deps
	useEffect(()=>{ peek.shown = row ? { i: at.i, which } : null; return ()=>{ peek.shown = null; }; }, [peek, key, !!row]);	// eslint-disable-line react-hooks/exhaustive-deps
	if(!row){ return <aside className="zr-dock" aria-label="这一刻的盘"><div className="zr-dock-pan" ref={setBox} /></aside>; }
	const shown = { ...row, pick: rowMoment(row, which) };
	const height = school.panHeight || PAN_HEIGHT[school.tech] || ((w)=>w);
	const base = DRAW_AT[school.key] > width ? DRAW_AT[school.key] : 0;
	const high = (w)=>(typeof height === 'function' && w ? Math.round(height(w)) : 0);
	const px = high(width);
	const pan = !width ? null : (typeof school.pan === 'function' ? school.pan({ row: shown, props: panProps, w: base || width, h: high(base || width) }) : (
		<ZeriMiniPan tech={school.tech} row={shown} geo={panProps.previewGeo || panProps.geo} techOptions={panProps.previewOptions || panProps.options} boardSize={(base || width) - 16} flow={height === 'auto'} />	/* 冻结地点与参数优先:盘面口径 = 扫描口径 */
	));
	const hasEnd = !!row.end && row.end !== row.start;
	return (
		<aside className="zr-dock" aria-label="这一刻的盘">
			<header className="zr-dock-head">
				<b className="zr-dock-time">{dayGrain ? shown.pick.slice(0, -9) : shown.pick}</b>
				{hasEnd ? (
					<XQSegmented size="small" name={`zr-dock-${school.key}`} aria-label="看这一段的哪一头" value={which} options={[{ value: 'start', label: '开始' }, { value: 'end', label: '结束' }]}
						onChange={(e)=>setAt({ i: at.i, which: e.target.value })} />
				) : null}
				<span className="zr-dock-acts">
					<XQIconButton size="small" type="text" iconName="fullscreen" aria-label="放大" title="放大" onClick={()=>onEnlarge(shown)} />
					<XQButton size="small" type="primary" onClick={()=>onPick(row, at.i, which)}>{vocab.board}</XQButton>
				</span>
			</header>
			<div className="zr-dock-scroll">
				<div className={`zr-dock-pan${height === 'auto' ? ' is-auto' : ''}`} ref={setBox} style={px ? { height: px } : undefined} data-pan={school.key} data-horosa-i18n={page}>
					{base ? <div className="zr-pan-scaled" style={{ width: base, height: high(base), transform: `scale(${width / base})` }}>{pan}</div> : pan}
				</div>
				<ZeriExplain explain={explainMap[key]} leaves={leaves} school={school} />
			</div>
		</aside>
	);
}
