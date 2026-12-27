// 回收站行为锁:删除进栈/先恢复后出栈(quota 零丢失)/30 天惰性清理/上限 FIFO/
// trash 写失败不阻断删除主流程/主列表读端零波及。
import {
	upsertLocalChart, listLocalCharts, removeLocalChart,
	listLocalChartsTrash, restoreLocalChartFromTrash, purgeLocalChartTrashItem, clearLocalChartsTrash,
} from '../localcharts';
import { upsertLocalCase, removeLocalCase, listLocalCasesTrash } from '../localcases';

const TRASH_KEY = 'horosa.localCharts.trash.v1';
const CHARTS_KEY = 'horosa.localCharts.v1';

function seedChart(cid, name, updateTime){
	upsertLocalChart({ cid, name, birth: '1990-01-01 08:00:00', zone: '+08:00', updateTime, preserveUpdateTime: true });
}

describe('回收站', ()=>{
	beforeEach(()=>{
		window.localStorage.clear();
		jest.restoreAllMocks();
	});

	it('🔴 删除进回收站(带 deletedAt),主列表消失、读端零波及', ()=>{
		seedChart('local-t-1', '回收甲', '2026-08-01 10:00:00');
		removeLocalChart('local-t-1');
		expect(listLocalCharts().length).toBe(0);
		const trash = listLocalChartsTrash();
		expect(trash.length).toBe(1);
		expect(trash[0].cid).toBe('local-t-1');
		expect(trash[0].name).toBe('回收甲');
		expect(trash[0].deletedAt).toBeTruthy();
	});

	it('🔴 恢复:回到主列表(updateTime 刷新浮到最前)、trash 出栈', ()=>{
		seedChart('local-t-1', '回收甲', '2026-08-01 10:00:00');
		seedChart('local-t-2', '常驻乙', '2026-08-09 10:00:00');
		removeLocalChart('local-t-1');
		const restored = restoreLocalChartFromTrash('local-t-1');
		expect(restored && restored.cid).toBe('local-t-1');
		expect(restored.deletedAt).toBeUndefined();
		const names = listLocalCharts().map((r)=>r.name);
		expect(names[0]).toBe('回收甲');           // updateTime 刷新 → 最前
		expect(names).toContain('常驻乙');
		expect(listLocalChartsTrash().length).toBe(0);
	});

	it('先恢复后出栈:恢复撞 quota 抛错时,该条仍在回收站(零丢失)', ()=>{
		seedChart('local-t-1', '回收甲', '2026-08-01 10:00:00');
		removeLocalChart('local-t-1');
		const real = Storage.prototype.setItem;
		jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function(key, val){
			if(key === CHARTS_KEY){
				const e = new Error('quota exceeded');
				e.name = 'QuotaExceededError';
				throw e;
			}
			return real.call(this, key, val);
		});
		expect(()=>restoreLocalChartFromTrash('local-t-1')).toThrow('local.chart.save.failed');
		jest.restoreAllMocks();
		expect(listLocalChartsTrash().length).toBe(1);
	});

	it('彻底删除单条/清空(返回条数);30 天过期惰性清理;上限 FIFO 挤掉最旧', ()=>{
		seedChart('local-t-1', '回收甲', '2026-08-01 10:00:00');
		seedChart('local-t-2', '回收乙', '2026-08-02 10:00:00');
		removeLocalChart('local-t-1');
		removeLocalChart('local-t-2');
		purgeLocalChartTrashItem('local-t-1');
		expect(listLocalChartsTrash().map((r)=>r.cid)).toEqual(['local-t-2']);
		expect(clearLocalChartsTrash()).toBe(1);
		expect(listLocalChartsTrash().length).toBe(0);
		// 过期清理:手工注入 31 天前删除的条目
		const old = new Date(Date.now() - 31 * 24 * 3600 * 1000);
		const pad = (n)=>String(n).padStart(2, '0');
		const oldStr = `${old.getFullYear()}-${pad(old.getMonth() + 1)}-${pad(old.getDate())} 00:00:00`;
		// 「新鲜」条目也按相对日期(昨天)注入:此前写死 2026-08-13,到 2026-09-12 恰满 30 天变过期,测试按墙钟自然腐烂
		const fresh = new Date(Date.now() - 1 * 24 * 3600 * 1000);
		const freshStr = `${fresh.getFullYear()}-${pad(fresh.getMonth() + 1)}-${pad(fresh.getDate())} 00:00:00`;
		window.localStorage.setItem(TRASH_KEY, JSON.stringify([
			{ cid: 'local-expired', name: '过期', deletedAt: oldStr },
			{ cid: 'local-fresh', name: '新鲜', deletedAt: freshStr },
		]));
		expect(listLocalChartsTrash().map((r)=>r.cid)).toEqual(['local-fresh']);
	});

	it('回收站写不进时删除照样生效,这条直接记进删除日志(删除永不抛;不再整次拒删)', ()=>{
		seedChart('local-t-1', '回收甲', '2026-08-01 10:00:00');
		const real = Storage.prototype.setItem;
		jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function(key, val){
			if(key === TRASH_KEY){
				throw new Error('boom');
			}
			return real.call(this, key, val);
		});
		let r = null;
		expect(()=>{ r = removeLocalChart('local-t-1'); }).not.toThrow();
		expect(r).toMatchObject({ persisted: true, trashFailure: 'storage-error', keptIn: 'log' });
		expect(listLocalCharts().length).toBe(0);   // 主库已删
		const log = JSON.parse(window.localStorage.getItem('horosa.deleted.log.v1') || '[]');
		expect(log.map((e)=>e.record && e.record.cid)).toEqual(['local-t-1']);   // 仍可从删除日志找回
	});

	it('事盘侧同款接线(内核一份实现)', ()=>{
		upsertLocalCase({ cid: 'local-case-t-1', event: '回收课', caseType: 'liuyao', divTime: '2026-01-01 10:00:00', zone: '+08:00', updateTime: '2026-08-01 09:00:00', preserveUpdateTime: true });
		removeLocalCase('local-case-t-1');
		const trash = listLocalCasesTrash();
		expect(trash.length).toBe(1);
		expect(trash[0].event).toBe('回收课');
	});
});

describe('过期清掉的条目也记进删除日志(与上限挤出同口径)', ()=>{
	const { pruneTrash } = require('../localRecordStore/trashOps');
	test('evicted 含过期条目;没有 cid 的坏条目不记', ()=>{
		const old = '2000-01-01 00:00:00';
		const fresh = new Date().toISOString().replace('T', ' ').slice(0, 19);
		const { kept, evicted } = pruneTrash({ TRASH_MAX: 10 }, [
			{ cid: 'live', deletedAt: fresh },
			{ cid: 'gone', deletedAt: old },
			{ deletedAt: old },
		]);
		expect(kept.map((x)=>x.cid)).toEqual(['live']);
		expect(evicted.map((x)=>x.cid)).toEqual(['gone']);
	});
});

describe('导入 / 恢复与回收站、断事日志', ()=>{
	const { importLocalChartsBackup, getLocalChart } = require('../localcharts');
	const env = (charts)=>({ format: 'horosa-local-charts', version: 1, charts });
	const base = { birth: '1990-01-01 08:00:00', zone: '+08:00', lat: '39n54', lon: '116e23' };
	beforeEach(()=>{ window.localStorage.clear(); });

	it('🔴 带回库里的那条:回收站里删除得更早的同 cid 旧版摘掉(不留「恢复」重影),删除得更晚的留着', ()=>{
		seedChart('x', '甲', '2026-01-01 10:00:00');
		removeLocalChart('x');
		seedChart('y', '乙', '2026-01-01 10:00:00');
		removeLocalChart('y');
		// x:包里那版比本机删除时刻新 → 回收站里的 x 是旧版;y:包里那版更旧(删除更晚)→ 回收站的 y 留着
		// 日期取近几天(回收站只留 30 天,写死的日期过些日子就过期了)
		const ago = (d)=>{ const t = new Date(Date.now() - d * 86400000); const p = (n)=>`${n}`.padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} 10:00:00`; };
		const trash = JSON.parse(window.localStorage.getItem(TRASH_KEY));
		trash.forEach((t)=>{ t.deletedAt = t.cid === 'x' ? ago(5) : ago(1); });
		window.localStorage.setItem(TRASH_KEY, JSON.stringify(trash));
		const r = importLocalChartsBackup(env([
			{ ...base, cid: 'x', name: '甲新', updateTime: ago(3) },
			{ ...base, cid: 'y', name: '乙旧', updateTime: ago(3) },
		]));
		expect(r.imported).toBe(2);
		expect(listLocalChartsTrash().map((t)=>t.cid)).toEqual(['y']);
		// 摘掉的旧版挪进删除日志(带着本机才有的改动时仍可按副本找回),不无声抹掉
		const log = JSON.parse(window.localStorage.getItem('horosa.deleted.log.v1') || '[]');
		expect(log.map((e)=>e.record && e.record.cid)).toContain('x');
	});

	it('🔴 再删一次:回收站里同 cid 的旧版被新删的这版顶掉时先记进删除日志,不无声抹掉', ()=>{
		seedChart('g', '旧版', '2026-01-01 10:00:00');
		removeLocalChart('g');
		seedChart('g', '新版', '2026-02-01 10:00:00');   // 同 cid 又出现在库里(回收站那版成了重影)
		removeLocalChart('g');
		expect(listLocalChartsTrash().map((t)=>t.name)).toEqual(['新版']);
		const log = JSON.parse(window.localStorage.getItem('horosa.deleted.log.v1') || '[]');
		expect(log.map((e)=>e.record && e.record.name)).toContain('旧版');
	});

	it('🔴 裸字符串标签(外来 NDJSON 写 "group":"家人")在标签下拉、筛选、CSV 导出里都算一个标签', ()=>{
		const { listLocalChartTags } = require('../localcharts');
		const { recordsToCsv } = require('../recordExportLite');
		upsertLocalChart({ ...base, cid: 'bt', name: '裸标签', group: '家人' });
		expect(listLocalChartTags()).toContain('家人');
		expect(listLocalCharts({ tag: '家人' }).map((r)=>r.cid)).toEqual(['bt']);
		expect(recordsToCsv([getLocalChart('bt')], 'chart')).toMatch(/家人/);
	});

	it('🔴 同 cid「较新者胜出」:标签与关系边同断事日志一样两边并集(这两项写入不刷新更新时间)', ()=>{
		upsertLocalChart({ ...base, cid: 'k', name: '本机', updateTime: '2026-05-01 10:00:00', preserveUpdateTime: true, group: JSON.stringify(['家人']), relations: [{ cid: 'p', type: 'family' }] });
		importLocalChartsBackup(env([{ ...base, cid: 'k', name: '新包', updateTime: '2026-09-01 10:00:00', group: JSON.stringify(['客户']), relations: [{ cid: 'q', type: 'friend' }, { cid: 'p', type: 'other' }] }]));
		let rec = getLocalChart('k');
		expect(rec.name).toBe('新包');
		expect(JSON.parse(rec.group).sort()).toEqual(['客户', '家人'].sort());
		expect(rec.relations.map((e)=>`${e.cid}:${e.type}`)).toEqual(['p:family', 'q:friend']);
		// 本机较新:保留本机,包里多出的标签 / 边并进来,更新时间不变
		importLocalChartsBackup(env([{ ...base, cid: 'k', name: '旧包', updateTime: '2026-01-01 10:00:00', group: JSON.stringify(['同事']), relations: [{ cid: 'r', type: 'friend' }] }]));
		rec = getLocalChart('k');
		expect(rec.name).toBe('新包');
		expect(rec.updateTime).toBe('2026-09-01 10:00:00');
		expect(JSON.parse(rec.group)).toContain('同事');
		expect(rec.relations.map((e)=>e.cid)).toContain('r');
	});

	it('🔴 同 cid「较新者胜出」:两边的断事日志都留(本机较新保留本机时并进包里多的条目;包里较新时并进本机的)', ()=>{
		upsertLocalChart({ ...base, cid: 'j', name: '本机', updateTime: '2026-05-01 10:00:00', preserveUpdateTime: true, journal: [{ at: '2026-04-01 09:00', text: '本机记的' }] });
		importLocalChartsBackup(env([{ ...base, cid: 'j', name: '旧包', updateTime: '2026-01-01 10:00:00', journal: [{ at: '2026-03-01 09:00', text: '别处记的' }] }]));
		let rec = getLocalChart('j');
		expect(rec.name).toBe('本机');
		expect(rec.updateTime).toBe('2026-05-01 10:00:00');
		expect(rec.journal.map((x)=>x.text)).toEqual(['本机记的', '别处记的']);
		importLocalChartsBackup(env([{ ...base, cid: 'j', name: '新包', updateTime: '2026-09-01 10:00:00', journal: [{ at: '2026-08-01 09:00', text: '新包记的' }, { at: '2026-03-01 09:00', text: '别处记的' }] }]));
		rec = getLocalChart('j');
		expect(rec.name).toBe('新包');
		expect(rec.journal.map((x)=>x.text)).toEqual(['新包记的', '本机记的', '别处记的']);
	});

	it('🔴 存储将满:先写缩小后的回收站再记删除日志(过期条目腾出的空间先让出来);日志写不进则回收站退回原样', ()=>{
		seedChart('a', '甲', '2026-01-01 10:00:00');
		removeLocalChart('a');
		const trash = JSON.parse(window.localStorage.getItem(TRASH_KEY));
		trash[0].deletedAt = '2000-01-01 00:00:00';   // 已过期
		window.localStorage.setItem(TRASH_KEY, JSON.stringify(trash));
		seedChart('b', '乙', '2026-01-01 10:00:00');
		const order = [];
		const real = Storage.prototype.setItem;
		jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function(k, v){ order.push(k); return real.call(this, k, v); });
		removeLocalChart('b');
		const ti = order.indexOf(TRASH_KEY);
		const li = order.indexOf('horosa.deleted.log.v1');
		expect(ti).toBeGreaterThanOrEqual(0);
		expect(li).toBeGreaterThan(ti);
		expect(listLocalChartsTrash().map((t)=>t.cid)).toEqual(['b']);
		const log = JSON.parse(window.localStorage.getItem('horosa.deleted.log.v1') || '[]');
		expect(log.map((e)=>e.record && e.record.cid)).toContain('a');
	});
});
