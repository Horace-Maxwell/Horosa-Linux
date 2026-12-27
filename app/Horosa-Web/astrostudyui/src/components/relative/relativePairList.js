// 合盘挑盘用的名单:本机存过、写了出生时间的命盘,最近打开的在前。
import { listLocalCharts } from '../../utils/localcharts';
import { parseLocalDateTimeMs } from '../../utils/dateTimeParse';

const openedAt = (r)=>parseLocalDateTimeMs(`${r.lastOpenedAt || r.updateTime || ''}`) || 0;

export function pairCandidates(){
	return listLocalCharts({}).filter((r)=>r && r.cid && r.birth).sort((a, b)=>openedAt(b) - openedAt(a));
}
export const birthText = (r)=>`${r.birth || ''}`.replace(/^(-?\d+-\d+-\d+ \d+:\d+):\d+$/, '$1');
