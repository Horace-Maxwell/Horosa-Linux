// 右侧竖排:二十种看法按用处分六组,一屏放下;悬停一句话说明它看什么。上下键在组与组之间直接走。
import React from 'react';
import { Tooltip } from 'antd';
import { XQTabs } from '../../xq-ui';
import { METHOD_GROUPS } from './methods';
import { SCHOOL_CN } from '../liqiWorkspace/snapshot';

export default function MethodRail({ value, onChange }){
	const items = METHOD_GROUPS.reduce((list, g)=>list.concat(
		{ key: `group-${g.key}`, disabled: true, label: <span className="fsd-rail-group">{g.label}</span> },
		g.items.map((x)=>({ key: x.key, label: <Tooltip title={x.desc} placement="left" mouseEnterDelay={0.35}><span className="fsd-rail-item">{SCHOOL_CN[x.key]}</span></Tooltip> })),
	), []);
	return <XQTabs tabPosition="right" className="xq-tabs-rail fsd-rail" activeKey={value} onChange={onChange} items={items} />;
}
