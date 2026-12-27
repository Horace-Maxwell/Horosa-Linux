// 开机恢复上次那张盘:盘的结果从哪来。
// 快照保留 7 天,结果缓存对一般请求只认 24 小时 —— 隔天再开,盘的参数还在、结果却要等服务起来才算得出。
// 这里让「开机恢复」这一处先用同一引擎版本、7 天之内的旧结果把盘画上,并标明它是旧的(BOOT_STALE_KEY);
// 模型层画上之后按正常请求核对一次,不同才换上(models/astro.js 的 revalidateBootChart)。
import { ServerRoot } from './constants';
import { fetchChart } from '../services/astro';
import { readStalePersisted } from './requestDedupe';
import { bootStaleRestoreEnabled } from './perfFlags';
import { MAX_AGE_MS } from './bootChartRestore';

export const BOOT_STALE_KEY = '__bootStaleMs';

/** 开机恢复肯用多久之内的本机结果(null = 按一般请求的新鲜窗)。 */
export function bootAnswerMaxAgeMs(){
	return bootStaleRestoreEnabled() ? MAX_AGE_MS : null;
}

/** 开机恢复用的取盘:有旧结果先给旧结果(带 BOOT_STALE_KEY = 几毫秒前算的),没有就是普通的 fetchChart。 */
export async function fetchRestoredChart(param){
	if(bootStaleRestoreEnabled()){
		const row = await readStalePersisted(`${ServerRoot}/chart`, JSON.stringify(param), MAX_AGE_MS);
		if(row && row.value && row.value.Result && row.value.Result.params){
			return { ...row.value, [BOOT_STALE_KEY]: row.ageMs };
		}
	}
	return fetchChart(param);
}
