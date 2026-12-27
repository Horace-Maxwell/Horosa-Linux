// 命盘列表 / 回收站的「出生时间」格:不知道时辰的只写日期并注明,不把占位的正午当成出生时间
import React from 'react';
import { datePartOf } from '../../utils/dateStrSafe';
import { isBirthTimeUnknown } from '../../utils/birthTimeKnown';

export function renderBirthCell(text, record){
	if(!text || !isBirthTimeUnknown(record)){ return text; }
	return <span><span>{datePartOf(`${text}`)}</span> <span className="horosa-record-unnamed">时辰不详</span></span>;
}

export default renderBirthCell;
