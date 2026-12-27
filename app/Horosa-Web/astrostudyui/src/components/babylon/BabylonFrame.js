// 巴比伦八页同一副三栏:左栏时间与地点、本页要选的、派系;中间图;右栏读数。与量化盘同一套外框(GermanyKit)。
import { GermanyShell } from '../germany/GermanyKit';

export default function BabylonFrame({ frame, tools, right, foot, children }){
	return (
		<GermanyShell title="巴比伦设置" navLabel="巴比伦各页" views={frame.views} view={frame.view} onView={frame.onView} className="xq-bab"
			left={<>{frame.time}{tools || null}{frame.scheme}</>}
			foot={foot}
			right={<div className="xq-ger-pane horosa-babylon-readout">{right}</div>}>
			{children}
		</GermanyShell>
	);
}
