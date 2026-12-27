// 「看盘」左栏的入口板块(十家同一个样子):「××择日…」点开就是小窗口(与「择日」整页同一份条件、同一份结果)。
// 左栏永不放长段文字,只留入口按钮;说明在帮助分册。盘面由宿主交给共用壳画,按钮在各技法内嵌页的左栏插槽里(renderLeftExtra),经 context 找到壳。
import React, { useContext } from 'react';
import { XQButton, XQSideSection } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';

export const ZeriWindowContext = React.createContext(null);   // { open, label, button }

export function ZeriEntry(){
	const win = useContext(ZeriWindowContext);
	return win ? (
		<XQSideSection iconName={sideSectionIcon('search')} title={win.label} collapsible={false}>
			<div className="zr-entry"><XQButton type="primary" onClick={win.open}>{win.button}</XQButton></div>
		</XQSideSection>
	) : null;
}
// 各内嵌页的 renderLeftExtra 都传这一个(引用不变,不触发内嵌页重画)
export function renderZeriEntry(){
	return <ZeriEntry />;
}
