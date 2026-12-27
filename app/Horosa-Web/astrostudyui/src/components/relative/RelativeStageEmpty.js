import React from 'react';
import BlankWheel from '../astro/BlankWheel';

// 合盘各盘面子页「还没排盘」时的中栏:画一张空盘,盘心一句短话。
export default function RelativeStageEmpty({ height, children }){
	return (
		<div className="horosa-relative-stage-empty" style={{ height: height, minHeight: 160, display: 'flex' }}>
			<BlankWheel>{children}</BlankWheel>
		</div>
	);
}
