// 删除日志里的一条「是什么时候删的」:找回 / 导入 / 全量恢复 / 影子副本对账比先后都用这一处(只依赖日期解析,各处都能引)。
//   用户亲手彻底删除、清空回收站 → 按彻底删除的那一刻(purgedAt);
//   回收站到期自动清理、满了自动挤出 → 用户删它的时刻是当初放进回收站那一刻(record.deletedAt),清理那天谁也没有动过它。
//   此前一律拿 purgedAt 比:35 天前删、今天才被清理的旧版显得比 20 天前删的新版还晚 —— 从日志找回旧版会把回收站里的新版抹掉,
//   别的机器在删除之后改过的版本也因「先打开过一次回收站」而带不回来。
import { parseLocalDateTimeMs } from '../dateTimeParse';

// 回收站保留期(命盘 / 事盘同):见 trashLog.js 的 trashEntryLive
export const TRASH_RETENTION_DAYS = 30;

// 自动清理的条目带 auto: true;没有这个标记的旧条目按时长认 —— 进回收站满了保留期才入账的,只会是到期清理
// (打开回收站时到期的先被清掉,用户亲手删不到它)
export function autoPurged(entry){
	const del = parseLocalDateTimeMs((entry && entry.record && entry.record.deletedAt) || '') || 0;
	const purged = parseLocalDateTimeMs((entry && entry.purgedAt) || '') || 0;
	if(!del || !purged || del > purged){ return false; }
	return entry.auto === true || purged - del >= TRASH_RETENTION_DAYS * 24 * 3600 * 1000;
}
export function deletionTimeOf(entry){
	return `${(autoPurged(entry) ? entry.record.deletedAt : (entry && entry.purgedAt)) || ''}`;
}
