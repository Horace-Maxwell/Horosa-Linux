// 「这条是什么时候删的」一处判断(localRecordStore/deletionTime):回收站到期自动清理的,按当初放进回收站的时刻算,不按清理那天;
// 从日志找回、单库导入、全量恢复、影子副本对账四处都用它比先后。另:合并重复事盘时断语 / 结果不丢。
import { deletionTimeOf, autoPurged } from '../localRecordStore/deletionTime';
import { DELETED_LOG_KEY } from '../localRecordStore';
import {
	listLocalCharts, listLocalChartsTrash, restoreLocalChartFromDeletedLog, importLocalChartsBackup, exportLocalChartsBackup, upsertLocalChart,
} from '../localcharts';
import { upsertLocalCase, listLocalCases, removeLocalCase } from '../localcases';
import { mergeRecords } from '../recordRelations';
import * as ub from '../unifiedBackup';

const TRASH_KEY = 'horosa.localCharts.trash.v1';
const pad = (n)=>String(n).padStart(2, '0');
const daysAgo = (n)=>{ const d = new Date(Date.now() - n * 86400000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 12:00:00`; };
const chart = (cid, name, updatedDaysAgo, extra)=>({ cid, name, birth: '1990-01-01 08:00:00', zone: '+08:00', updateTime: daysAgo(updatedDaysAgo), createTime: daysAgo(100), ...(extra || {}) });
const setTrash = (list)=>window.localStorage.setItem(TRASH_KEY, JSON.stringify(list));
const readLog = ()=>JSON.parse(window.localStorage.getItem(DELETED_LOG_KEY) || '[]');

describe('删除时刻', ()=>{
	beforeEach(()=>{ window.localStorage.clear(); });

	it('亲手彻底删除按彻底删除那一刻;到期清理(带记号,或旧条目满了保留期)按放进回收站那一刻', ()=>{
		const rec = (d)=>({ cid: 'x', deletedAt: daysAgo(d) });
		expect(deletionTimeOf({ purgedAt: daysAgo(1), record: rec(3) })).toBe(daysAgo(1));
		expect(deletionTimeOf({ purgedAt: daysAgo(1), auto: true, record: rec(3) })).toBe(daysAgo(3));
		expect(deletionTimeOf({ purgedAt: daysAgo(0), record: rec(35) })).toBe(daysAgo(35));
		expect(autoPurged({ purgedAt: daysAgo(0), record: { cid: 'x' } })).toBe(false);
		expect(deletionTimeOf(null)).toBe('');
	});

	it('🔴 到期条目入日志带自动清理记号', ()=>{
		setTrash([chart('local-d-1', '到期甲', 40, { deletedAt: daysAgo(35) })]);
		expect(listLocalChartsTrash().length).toBe(0);
		expect(readLog()[0]).toMatchObject({ store: 'chart', auto: true, record: { cid: 'local-d-1' } });
	});

	it('🔴 从日志找回 35 天前删的旧版:20 天前删的新版仍留在回收站', ()=>{
		setTrash([
			chart('local-d-2', '新版', 21, { deletedAt: daysAgo(20) }),
			chart('local-d-2', '旧版', 40, { deletedAt: daysAgo(35) }),
		]);
		expect(listLocalChartsTrash().map((r)=>r.name)).toEqual(['新版']);
		const old = readLog().find((e)=>e.record.name === '旧版');
		expect(old).toBeTruthy();
		restoreLocalChartFromDeletedLog(old);
		expect(listLocalCharts().map((r)=>r.name)).toContain('旧版');
		expect([...listLocalChartsTrash(), ...readLog().map((e)=>e.record)].some((r)=>r.name === '新版')).toBe(true);
	});

	it('🔴 单库导入:别的机器在删除之后改过的版本带得回来,与先不先打开回收站无关', ()=>{
		const envelope = (()=>{ upsertLocalChart(chart('local-d-3', '改过', 10)); const e = exportLocalChartsBackup(); window.localStorage.clear(); return e; })();
		const run = (openFirst)=>{
			window.localStorage.clear();
			setTrash([chart('local-d-3', '原来的', 50, { deletedAt: daysAgo(35) })]);
			if(openFirst){ listLocalChartsTrash(); }
			importLocalChartsBackup(envelope);
			return listLocalCharts().map((r)=>r.name);
		};
		expect(run(false)).toEqual(['改过']);
		expect(run(true)).toEqual(['改过']);
	});

	it('🔴 全量恢复预览的删除日志条数与执行一致:本机到期的回收站条目先占日志名额', async ()=>{
		const { DELETED_LOG_CAP } = require('../localRecordStore');
		const log = (n, from, tag)=>Array.from({ length: n }, (_, i)=>({ store: 'chart', purgedAt: daysAgo(from), record: chart(`${tag}-${i}`, `${tag}${i}`, 90, { deletedAt: daysAgo(from) }) }));
		window.localStorage.setItem(DELETED_LOG_KEY, JSON.stringify(log(DELETED_LOG_CAP - 2, 5, 'mine')));
		setTrash([chart('local-e-1', '到期一', 60, { deletedAt: daysAgo(35) }), chart('local-e-2', '到期二', 60, { deletedAt: daysAgo(36) })]);
		const manifest = { format: ub.UNIFIED_BACKUP_FORMAT, version: 2, trash: { charts: '[]' }, raw: { [DELETED_LOG_KEY]: JSON.stringify(log(3, 8, 'pack')) } };
		const before = ub.previewUnifiedRestore(manifest).find((r)=>r.key === DELETED_LOG_KEY).detail;
		await ub.restoreUnifiedBackup(manifest);
		const names = readLog().map((e)=>e.record.name);
		expect(names.length).toBe(DELETED_LOG_CAP);
		expect(names.filter((n)=>/^pack/.test(n)).length).toBe(0);
		expect(names).toEqual(expect.arrayContaining(['到期一', '到期二']));
		expect(before).toContain('3');   // 三条都放不下,预览照实说
	});
});

describe('合并重复事盘:断语与结果', ()=>{
	beforeEach(()=>{ window.localStorage.clear(); });
	const seed = (cid, extra)=>upsertLocalCase({ cid, event: '问财', divTime: '2026-08-01 10:00:00', zone: '+08:00', caseType: 'liureng', updateTime: '2026-08-01 10:00:00', preserveUpdateTime: true, ...extra });
	const judgment = { text: '九月有进账', at: '2026-08-01 11:00:00' };
	const outcome = { status: 'hit', date: '2026-09-10', note: '应了', at: '2026-09-11 09:00:00', firstAt: '2026-09-11 09:00:00' };

	it('🔴 主记录没写过 → 从副记录补;副本进回收站', ()=>{
		seed('case-a', {}); seed('case-b', { judgment, outcome });
		mergeRecords('case', 'case-a', 'case-b');
		const a = listLocalCases().find((r)=>r.cid === 'case-a');
		expect(a.judgment.text).toBe('九月有进账');
		expect(a.outcome.status).toBe('hit');
		expect(a.verdictCopyOf).toBeFalsy();
	});

	it('主记录自己写过的不动', ()=>{
		seed('case-a', { judgment: { text: '不成', at: '2026-08-01 10:30:00' } }); seed('case-b', { judgment, outcome });
		mergeRecords('case', 'case-a', 'case-b');
		const a = listLocalCases().find((r)=>r.cid === 'case-a');
		expect(a.judgment.text).toBe('不成');
		expect(a.outcome.status).toBe('hit');
	});

	it('副记录是主记录的副本 → 不带副本记号;是第三条(还在库里)的副本 → 记号跟着来,那条已删就不带', ()=>{
		seed('case-a', {}); seed('case-b', { judgment, outcome, verdictCopyOf: 'case-a' });
		mergeRecords('case', 'case-a', 'case-b');
		expect(listLocalCases().find((r)=>r.cid === 'case-a').verdictCopyOf).toBeFalsy();
		seed('case-c', { judgment, outcome }); seed('case-d', {}); seed('case-e', { judgment, outcome, verdictCopyOf: 'case-c' });
		mergeRecords('case', 'case-d', 'case-e');
		expect(listLocalCases().find((r)=>r.cid === 'case-d').verdictCopyOf).toBe('case-c');
		removeLocalCase('case-c');
		seed('case-f', {}); seed('case-g', { judgment, outcome, verdictCopyOf: 'case-c' });
		mergeRecords('case', 'case-f', 'case-g');
		expect(listLocalCases().find((r)=>r.cid === 'case-f').verdictCopyOf).toBeFalsy();
	});
});
