// 标题旁的「?」:口径写在里面,点开看(版面上不铺说明句)。左栏分节里用 XQSideNote,右栏 / 中栏的卡片标题用这个。
import React from 'react';
import { XQPopover } from '../xq-ui';
import XQIcon from '../xq-icons';

export default function Hint({ children }){
	return (
		<XQPopover content={<div className="xq-side-note-item">{children}</div>} ariaLabel="说明" placement="bottomRight" overlayClassName="xq-side-note-pop">
			<button type="button" className="xq-side-note-btn" aria-label="说明" title="说明"><XQIcon name="help" /></button>
		</XQPopover>
	);
}
