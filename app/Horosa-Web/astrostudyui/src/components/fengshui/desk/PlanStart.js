// 还没有图时的画布:上面一条可以拖进来、也可以点的地方;下面是整张盘,先看清哪里是哪里。
import React from 'react';
import { XQButton } from '../../xq-ui';
import PlanIcon from './planIcons';

export default function PlanStart({ onPickImage, onBlank, busy, disc }){
	return (
		<div className="fsd-plan-start">
			<div className={`fsd-drop${busy ? ' is-busy' : ''}`}>
				<span className="fsd-drop-hit" aria-hidden="true" onClick={onPickImage} />
				<PlanIcon name="image" />
				<h3>{busy ? '正在打开…' : '把户型图拖进来，或者粘贴'}</h3>
				<button type="button" className="fsd-link" onClick={onBlank}>先用空白方格练手</button>
				<XQButton type="primary" disabled={busy} onClick={onPickImage}>选一张户型图</XQButton>
			</div>
			{disc}
		</div>
	);
}
