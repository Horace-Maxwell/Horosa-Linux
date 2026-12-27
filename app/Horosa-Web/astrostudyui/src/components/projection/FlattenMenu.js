// 「化成盘」:天文馆与 3D 星盘共用的一个菜单,选一张盘就把眼前的天球投影过去。
import React from 'react';
import { XQDropdown } from '../xq-ui';
import { FLAT_CHARTS } from './index';

export function FlattenMenu({ onPick, placement = 'topLeft', children }){
	return (
		<XQDropdown trigger={['click']} placement={placement} autoFocus overlayClassName="horosa-quick-menu" menu={{ items: FLAT_CHARTS.map((c)=>({ key: c.key, label: c.label })), onClick: ({ key })=>onPick(key) }}>
			{children}
		</XQDropdown>
	);
}
