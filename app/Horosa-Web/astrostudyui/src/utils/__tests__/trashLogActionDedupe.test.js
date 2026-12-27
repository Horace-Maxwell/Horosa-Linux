// 回收站与删除日志的去重改在「找回」动作时做:全量恢复合并删除日志不再拿「回收站里有同一条」拦条目(日志寿命不被回收站 30 天截短);
// 从回收站恢复摘掉删除日志里同 (库, cid) 的旧条目,从日志找回摘掉回收站里同 cid 的条目 —— 三步序列下每个 cid 恰一份。
jest.mock('../ziweiCustomTablesPersist', ()=>({
	mirrorZiweiCustomTable: jest.fn(()=>Promise.resolve(null)),
	restoreZiweiCustomTablesOnce: jest.fn(()=>Promise.resolve([])),
}));
import { restoreUnifiedBackup, UNIFIED_BACKUP_FORMAT } from '../unifiedBackup';
import { upsertLocalChart, removeLocalChart, listLocalCharts, listLocalChartsTrash, restoreLocalChartFromTrash, restoreLocalChartFromDeletedLog } from '../localcharts';
import { DELETED_LOG_KEY } from '../localRecordStore';

const log = ()=>JSON.parse(window.localStorage.getItem(DELETED_LOG_KEY) || '[]');
const copies = (cid)=>listLocalCharts({ includeArchived: true }).filter((r)=>r.cid === cid || `${r.name}`.indexOf('(恢复)') >= 0).length
	+ listLocalChartsTrash().filter((r)=>r.cid === cid).length
	+ log().filter((e)=>e.record && e.record.cid === cid).length;
const pkgWithLog = (entries)=>({ format: UNIFIED_BACKUP_FORMAT, version: 2, raw: { [DELETED_LOG_KEY]: JSON.stringify(entries) } });
const old = { store: 'chart', purgedAt: '2026-01-01 00:00:00', record: { cid: 'X', name: '甲', birth: '1990-01-01 00:00:00' } };

beforeEach(()=>{ window.localStorage.clear(); });

test('🔴 本机回收站里有 X、备份日志里也有 X:恢复后日志收下;从回收站恢复 → 日志里的 X 摘掉;再恢复备份 → 不再带回', async ()=>{
	upsertLocalChart({ cid: 'X', name: '甲', birth: '1990-01-01 00:00:00', zone: '+08:00' });
	removeLocalChart('X');
	expect(listLocalChartsTrash().some((r)=>r.cid === 'X')).toBe(true);
	await restoreUnifiedBackup(pkgWithLog([old]));
	expect(log().some((e)=>e.record.cid === 'X')).toBe(true);   // 不再被回收站拦下
	restoreLocalChartFromTrash('X');
	expect(listLocalCharts().some((r)=>r.cid === 'X')).toBe(true);
	expect(log().some((e)=>e.record.cid === 'X')).toBe(false);
	await restoreUnifiedBackup(pkgWithLog([old]));
	expect(log().some((e)=>e.record.cid === 'X')).toBe(false);   // 已在库里
	expect(copies('X')).toBe(1);
});

test('从日志找回 → 回收站里同 cid、删得不晚于这条日志条目的摘掉', async ()=>{
	const pad = (n)=>`${n}`.padStart(2, '0');
	const stamp = (msAgo)=>{ const d = new Date(Date.now() - msAgo); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
	window.localStorage.setItem('horosa.localCharts.trash.v1', JSON.stringify([{ cid: 'X', name: '甲', birth: '1990-01-01 00:00:00', zone: '+08:00', deletedAt: stamp(2 * 86400000) }]));
	await restoreUnifiedBackup(pkgWithLog([{ ...old, purgedAt: stamp(86400000) }]));
	const entry = log().find((e)=>e.record.cid === 'X');
	restoreLocalChartFromDeletedLog(entry);
	expect(listLocalCharts().some((r)=>r.cid === 'X')).toBe(true);
	expect(listLocalChartsTrash().some((r)=>r.cid === 'X')).toBe(false);
	expect(copies('X')).toBe(1);
});

test('从日志找回较旧那版 → 回收站里删得更晚的那版留着(更新的一版不无声抹掉;之后从回收站按副本找回)', async ()=>{
	upsertLocalChart({ cid: 'X', name: '甲', birth: '1990-01-01 00:00:00', zone: '+08:00' });
	removeLocalChart('X');
	await restoreUnifiedBackup(pkgWithLog([old]));
	const entry = log().find((e)=>e.record.cid === 'X');
	restoreLocalChartFromDeletedLog(entry);
	expect(listLocalCharts().some((r)=>r.cid === 'X')).toBe(true);
	expect(listLocalChartsTrash().some((r)=>r.cid === 'X')).toBe(true);
	expect(log().some((e)=>e.record.cid === 'X')).toBe(false);
});

// 回收站里的旧版被新删的这版顶进删除日志:两版同一时刻入账、内容不同 —— 从哪一边找回,另一边那版都留着(此前互相抹掉)
describe('同 cid 两版(日志里旧版、回收站里新版)不互相抹掉', ()=>{
	const setup = ()=>{
		upsertLocalChart({ cid: 'X', name: '旧版', birth: '1990-01-01 00:00:00', zone: '+08:00' });
		removeLocalChart('X');
		upsertLocalChart({ cid: 'X', name: '新版', birth: '1990-01-01 00:00:00', zone: '+08:00' });
		removeLocalChart('X');
		const entry = log().find((e)=>e.record.cid === 'X');
		expect(entry && entry.record.name).toBe('旧版');
		const t = listLocalChartsTrash().find((r)=>r.cid === 'X');
		expect(t && t.name).toBe('新版');
		expect(entry.purgedAt).toBe(t.deletedAt);   // 同一动作同一时刻入账
		return entry;
	};
	test('从日志找回旧版 → 回收站里的新版留着', ()=>{
		const entry = setup();
		restoreLocalChartFromDeletedLog(entry);
		expect(listLocalChartsTrash().some((r)=>r.cid === 'X' && r.name === '新版')).toBe(true);
	});
	test('从回收站恢复新版 → 日志里的旧版留着', ()=>{
		setup();
		restoreLocalChartFromTrash('X');
		expect(log().some((e)=>e.record.cid === 'X' && e.record.name === '旧版')).toBe(true);
	});
});

test('全量恢复合并回收站:回收站写不进时删除日志不动(先写缩小的回收站、再记日志),不留重影', async ()=>{
	const pad = (n)=>`${n}`.padStart(2, '0');
	const d = new Date(Date.now() - 40 * 86400000);
	const old = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 00:00:00`;
	const TK = 'horosa.localCharts.trash.v1';
	window.localStorage.setItem(TK, JSON.stringify([{ cid: 'Z', name: '过期', birth: '1990-01-01 00:00:00', deletedAt: old }]));
	const orig = Storage.prototype.setItem;
	const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function(k, v){
		if(k === TK){ const e = new Error('quota'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
		return orig.call(this, k, v);
	});
	try{
		await restoreUnifiedBackup({ format: UNIFIED_BACKUP_FORMAT, version: 2, trash: { charts: '[]' } });
	}finally{ spy.mockRestore(); }
	expect(log().filter((e)=>e.record && e.record.cid === 'Z').length).toBe(0);
	listLocalChartsTrash();   // 之后打开回收站照常清理:记一次
	expect(log().filter((e)=>e.record && e.record.cid === 'Z').length).toBe(1);
});

test('只读看回收站(备份清单在内存模式下用)不清理、不写回', ()=>{
	const { peekLocalChartsTrash } = require('../localcharts');
	const TK = 'horosa.localCharts.trash.v1';
	const raw = JSON.stringify([{ cid: 'Z', name: '过期', birth: '1990-01-01 00:00:00', deletedAt: '2000-01-01 00:00:00' }]);
	window.localStorage.setItem(TK, raw);
	expect(peekLocalChartsTrash()).toEqual([]);
	expect(window.localStorage.getItem(TK)).toBe(raw);
	expect(log().length).toBe(0);
});
