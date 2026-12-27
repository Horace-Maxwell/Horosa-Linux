// 结论右边的「导出」:盘面图片、整份报告(PDF / Word 与顶栏「AI 导出」同一份,另可存成长图、打印)。二十种看法同一个入口。
import React from 'react';
import { XQDropdown, XQButton } from '../../xq-ui';

const ITEMS = [
	{ key: 'board', label: '盘面图片' },
	{ key: 'pdf', label: '整份报告，存 PDF' },
	{ key: 'word', label: '整份报告，存 Word' },
	{ key: 'report', label: '整份报告，存成图片' },
	{ key: 'print', label: '整份报告，打印' },
];
export default function ExportMenu({ onExport, disabled, noBoard }){
	return (
		<XQDropdown trigger={['click']} placement="bottomRight" disabled={disabled} autoFocus
			menu={{ items: noBoard ? ITEMS.slice(1) : ITEMS, onClick: ({ key })=>onExport(key) }}>
			<XQButton className="fsd-export" variant="ghost" iconName="download" disabled={disabled} aria-haspopup="menu">导出</XQButton>
		</XQDropdown>
	);
}
