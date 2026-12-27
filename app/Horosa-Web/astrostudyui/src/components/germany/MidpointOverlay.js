// 盖在中点盘上的一层:右栏点中一对,盘上两颗星套金圈、中点落在黄道圈的哪一处画一根穿过盘心的金线。
// 不改盘面本身:位置从画好的盘上量(readChartAnchors),盘的转角用几颗星的「黄经 ↔ 屏幕角度」对出来。
import React from 'react';
import { readChartAnchors } from '../../utils/chartBodyMarks';
import { pointerToLocal } from '../../utils/zoomDomain';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { norm360 } from './uranianDialShared';

const RAD = Math.PI / 180;
const signed = (d) => { const x = norm360(d); return x > 180 ? x - 360 : x; };

// 黄经 0° 在屏幕上的角度(逆时针,正右为 0):上升点放正左时就是 180 − 上升黄经;盘若按别的方式摆放,用各星实量的平均
export function wheelOffset(samples, asc){
	const exact = Number.isFinite(asc) ? norm360(180 - asc) : NaN;
	if (!samples.length) return exact;
	const x = samples.reduce((n, s) => n + Math.cos((s.angle - s.lon) * RAD), 0);
	const y = samples.reduce((n, s) => n + Math.sin((s.angle - s.lon) * RAD), 0);
	const fitted = norm360(Math.atan2(y, x) / RAD);
	return Number.isFinite(exact) && Math.abs(signed(fitted - exact)) < 6 ? exact : fitted;
}

export default function MidpointOverlay({ mark, lonOf, asc }){
	const ref = React.useRef(null);
	const [geo, setGeo] = React.useState(null);
	React.useEffect(() => {
		const layer = ref.current;
		const board = layer && layer.parentElement && layer.parentElement.parentElement;
		if (!board || !mark){ setGeo(null); return undefined; }
		const read = () => {
			const found = readChartAnchors(board);
			if (!found || !found.ring){ setGeo(null); return; }
			const at = (x, y) => pointerToLocal({ clientX: x, clientY: y }, board);
			const c = at(found.ring.x, found.ring.y);
			const samples = Object.keys(found.bodies).filter((id) => Number.isFinite(lonOf(id))).map((id) => {
				const b = found.bodies[id];
				return { lon: lonOf(id), angle: Math.atan2(found.ring.y - b.y, b.x - found.ring.x) / RAD };
			});
			const offset = wheelOffset(samples, asc);
			const stars = mark.ids.filter((id) => found.bodies[id]).map((id) => { const p = at(found.bodies[id].x, found.bodies[id].y); return { id, x: p.x, y: p.y }; });
			// 轮上不画的点(八颗虚星、白羊点):标在黄道圈上它那一度
			const loose = mark.ids.filter((id) => !found.bodies[id] && Number.isFinite(lonOf(id))).map((id) => ({ id, lon: lonOf(id) }));
			setGeo({ x: c.x, y: c.y, r: found.ring.r * c.kx, offset, stars, loose });
		};
		read();
		const ro = createDeferredResizeObserver(read);
		if (ro) ro.observe(board);
		return () => { if (ro) ro.disconnect(); };
	}, [mark, lonOf, asc]);
	const spot = (lon, k) => [geo.x + geo.r * k * Math.cos((lon + geo.offset) * RAD), geo.y - geo.r * k * Math.sin((lon + geo.offset) * RAD)];
	const gold = 'var(--horosa-accent)';
	return (
		<div className="xq-ger-overlay" aria-hidden="true"><svg ref={ref}>
			{geo && mark ? (
				<g stroke={gold} fill="none">
					{Number.isFinite(mark.lon) ? (() => {
						const [x1, y1] = spot(mark.lon, 1), [x2, y2] = spot(mark.lon + 180, 1);
						return (
							<>
								<line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="1.4" strokeDasharray="5 5" />
								<circle cx={x1} cy={y1} r="7" fill={gold} stroke="none" />
								<circle cx={x2} cy={y2} r="5" strokeWidth="1.6" fill="var(--horosa-surface-solid)" />
							</>
						);
					})() : null}
					{geo.loose.map((s) => { const [cx, cy] = spot(s.lon, 1); return <circle key={s.id} cx={cx} cy={cy} r="9" strokeWidth="1.8" fill="var(--horosa-accent-soft)" />; })}
					{geo.stars.map((s) => <circle key={s.id} cx={s.x} cy={s.y} r="15" strokeWidth="1.8" />)}
				</g>
			) : null}
		</svg></div>
	);
}
