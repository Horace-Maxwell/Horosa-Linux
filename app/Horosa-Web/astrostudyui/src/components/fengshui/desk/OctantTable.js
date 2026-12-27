// 八方实况:一方一行,点一下就填(见砂见水、来水去水、有山有路 …)。左栏整张列出;右栏「这一宫」只列眼前这一方。
//   spec = { title, opts, get(key), set(key, value), rows?, select? };rows 缺省 = 八方(自正北顺时针)。
import React from 'react';
import { XQSegmented, XQSelect } from '../../xq-ui';
import { GONG_GUA } from '../fengshuiData';
import { GONG_ORDER_CW, GONG_DIR } from './boardGeom';

export const octantRows = ()=>GONG_ORDER_CW.map((g)=>({ key: g, gong: g, label: GONG_DIR[g], sub: GONG_GUA[g] }));

export default function OctantTable({ spec, only, hover, onHover }){
	const rows = (spec.rows || octantRows()).filter((r)=>!only || r.gong === only);
	if(!rows.length){ return null; }
	return (
		<div data-horosa-i18n="fsland fengshui" className={`fsd-octants${rows.some((r)=>`${r.label}${r.sub || ''}`.length > 3) ? ' is-wide' : ''}`}>
			{rows.map((r)=>{
				const v = spec.get(r.key) || '';
				const name = `${r.label}${r.sub ? ` ${r.sub}` : ''}`;
				return (
					<div key={r.key} className={`fsd-octant${v && v !== 'flat' ? ' is-set' : ''}${hover && hover === r.gong ? ' is-hover' : ''}`}
						onMouseEnter={()=>onHover && r.gong && onHover(r.gong)} onMouseLeave={()=>onHover && onHover(0)}>
						<span className="fsd-octant-name"><b>{r.label}</b>{r.sub ? <i>{r.sub}</i> : null}</span>
						{spec.select
							? <XQSelect value={v} options={spec.opts} aria-label={name} dropdownMatchSelectWidth={false} onChange={(x)=>spec.set(r.key, x)} />
							: <XQSegmented value={v} options={spec.opts} aria-label={name} onChange={(e)=>spec.set(r.key, e.target.value)} />}
					</div>
				);
			})}
		</div>
	);
}
