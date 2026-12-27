// 还没起课时的中栏(六壬 / 遁甲 / 三式 / 小六壬 / 小成图 / 飞宫小奇门 / 皇极轨策 / 地占共用):
// 照这一法的盘式画一张空盘(board,见 CastBoard),起课按钮落在盘上。
// 出错时(起课失败 / 输入不全)把原因写在按钮上方,按钮照旧可以再点。
// alt = 按钮下面的一条文字链(「此刻起课」一类:不用左栏填的时间,直接按当下);不给就只有主按钮。
import React from 'react';
import { XQButton as Button } from '../xq-ui';
import CastBoard from './CastBoard';
import './castStart.less';

export default function CastStart({ title, action, onStart, alt, onAlt, error, disabled, board }){
	return (
		<CastBoard board={board} title={title} error={error}>
			<Button type="primary" className="horosa-cast-act" disabled={disabled} onClick={onStart}>{action}</Button>
			{alt ? <button type="button" className="xq-hall-link" disabled={disabled} onClick={onAlt}>{alt}</button> : null}
		</CastBoard>
	);
}
