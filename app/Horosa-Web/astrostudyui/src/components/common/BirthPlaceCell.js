// 命盘列表 / 星盘搜索表的「出生地」格(两处同一份):地名一行,经纬度两段各自不折行 ——
// 栏窄时只在两段之间换行(此前整串一起折,会断成「纬 / 度」)。英文在这一格写 Lon / Lat(分区 placecell),「Longitude: 118e27」比列还宽。
import React from 'react';

const ROW = { display: 'inline-flex', flexWrap: 'wrap', columnGap: '0.8em', color: 'var(--horosa-text-soft)', fontSize: 'var(--horosa-fs-small)' };
const UNIT = { whiteSpace: 'nowrap' };

export function renderBirthPlaceCell(text, record){
	const r = record || {};
	const coord = (
		<span style={ROW} data-horosa-i18n='placecell'>
			<span style={UNIT}>经度：{r.lon}</span>
			<span style={UNIT}>纬度：{r.lat}</span>
		</span>
	);
	if(!text){ return coord; }
	return (
		<div>
			<div>{text}</div>
			{coord}
		</div>
	);
}

export default renderBirthPlaceCell;
