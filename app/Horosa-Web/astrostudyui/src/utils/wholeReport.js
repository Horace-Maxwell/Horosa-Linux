// 整份报告的 PDF / Word:与顶栏「AI 导出」同一份内容、同一套版式,跟界面语言走
import { message } from 'antd';
import { oneExport } from './exportBusy';

export const isWholeReport = (kind)=>kind === 'pdf' || kind === 'word';
export async function saveWholeReport(kind){
	const { runAIExport } = await import('./aiExport');
	const r = await oneExport(()=>runAIExport(kind));
	if(r && r.message){ message[r.ok ? 'success' : 'warning'](r.message); }
	return r;
}
