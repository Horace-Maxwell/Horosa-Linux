// 导出整份报告:同一时间只跑一份 —— 结果多的页要排半分钟,再点一次不另起一份、不弹第二个保存框;超过半秒给一句进度。
// 正在导出时再点,交回 null。
import { message } from 'antd';

const KEY = 'horosa-export-busy';
const SHOW_AFTER_MS = 500;
let running = false;

export async function oneExport(job){
	if(running){ return null; }
	running = true;
	const t = setTimeout(()=>message.loading({ content: '正在导出…', key: KEY, duration: 0 }), SHOW_AFTER_MS);
	try{ return await job(); }finally{ running = false; clearTimeout(t); message.destroy(KEY); }
}
