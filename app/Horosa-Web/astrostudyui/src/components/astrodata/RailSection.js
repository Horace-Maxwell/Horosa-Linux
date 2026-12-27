// 名人录左栏的一节:图标 + 名字 + 已选的值,点一下收起或展开。
// 收起时里面不渲染 —— 目录里的人数要把近六万人数一遍,没打开的不数。开合记在全站左栏共用的那一份里。
import React, { useState } from 'react';
import XQIcon from '../xq-icons';
import { SIDE_COLLAPSE_STORE_KEY } from '../xq-ui';
import { safeJsonParseFromStorage, safeJsonStringifyToStorage } from '../../utils/safeStorage';

const readAll = ()=>{ const m = safeJsonParseFromStorage(SIDE_COLLAPSE_STORE_KEY); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };

export default function RailSection({ id, icon, title, value, scope, defaultOpen = false, children }){
	const key = `astrodata.${id}`;
	const [open, setOpen] = useState(()=>{ const stored = readAll()[key]; return typeof stored === 'boolean' ? stored : defaultOpen; });
	const toggle = ()=>{ setOpen(!open); safeJsonStringifyToStorage(SIDE_COLLAPSE_STORE_KEY, { ...readAll(), [key]: !open }); };
	return (
		<section className={open ? 'adb-block is-open' : 'adb-block'}>
			<button type="button" className="adb-section-head" aria-expanded={open} onClick={toggle}>
				<XQIcon name={icon} className="adb-section-icon" />
				<span className="adb-section-name">{title}</span>
				{value ? <span className="adb-section-value" data-horosa-i18n={scope}>{value}</span> : null}
				<XQIcon name={open ? 'chevronUp' : 'chevronDown'} className="adb-section-arrow" />
			</button>
			{open ? <div className="adb-section-body">{children()}</div> : null}
		</section>
	);
}
