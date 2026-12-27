// 全量恢复里「已删记录与人生事件」的合并:回收站、删除日志、人生事件及其删除记录,各按条目并集、本机优先。
// 由 utils/unifiedBackup.js(门面)调用;本文件不回头 import 门面。
import { getLocalChart } from '../localcharts';
import { getLocalCase } from '../localcases';
import { safeLocalStorageGet, safeLocalStorageSet, archiveCorruptStorageValue } from '../safeStorage';
import { trashEntryLive, supersededInTrash, TRASH_CAP, DELETED_LOG_CAP, deletionTimeOf, sameRecordVersion } from '../localRecordStore';
import { mirrorShadowWrite } from '../shadowMirror';
import { capLocalFirst } from './listMerge';
import { nowStr } from '../localRecordStore/recordShape';

export const LIFE_EVENTS_KEY = 'horosa.lc.lifeEvents.v1';
// 人生事件删除记录 { 事件 id: 删除时刻毫秒 }:恢复备份时你删过的事件不再从备份带回;本键按条目并集合并
export const LIFE_EVENTS_TOMBSTONE_KEY = 'horosa.lc.lifeEvents.deleted.v1';
export const DELETED_LOG_KEY = 'horosa.deleted.log.v1';   // 删除日志:按条目并集合并(与回收站同为可找回的已删记录,不整值替换)
const DELETED_LOG_MAX = 500;
export const TRASH_KEYS = {
	charts: 'horosa.localCharts.trash.v1',
	cases: 'horosa.localCases.trash.v1',
};

// 并集合并的结果 { status, dropped }:status 'ok' = 已写;MERGE_SHAPE = 包里这一项形状不对(跳过,本机不动);
// MERGE_QUOTA = 合并好了却写不进(空间不足)。dropped = 备份里被容量上限挡下、没并进来的条数(结果行如实写出)
export const MERGE_OK = 'ok';
export const MERGE_SHAPE = 'shape';
export const MERGE_QUOTA = 'quota';
// 本机这一项现在读不出来(坏了)、又没能原样另存一份留档(空间不足):不合并,本机原串不动
export const MERGE_LOCAL_UNARCHIVED = 'local-unarchived';
export const mergeStatus = (status, dropped)=>({ status, dropped: dropped || 0 });
export const WRITE_FAILED_DETAIL = '没能保存（可能是存储空间不足）';
const LOCAL_UNARCHIVED_DETAIL = '本机这一项现在读不出来，又没能原样另存一份留档（可能是存储空间不足），没有合并，本机原样留着；腾出空间后再恢复一次';
// 合并行的附加说明:各成整句(以「。」收尾),显示时一句一个节点 —— 此前以「；」接在后面,英日整行对不上
const LOCAL_ARCHIVED_NOTE = '本机原来那份读不出来，已原样另存一份留档（「存储健康」里可导出）再按备份写入。';
const LOCAL_CORRUPT_PREVIEW_NOTE = '本机现在这份读不出来，恢复时先原样另存一份留档再写入。';
export function mergeResultDetail(r, okDetail){
	if(r && r.status === MERGE_OK){
		const notes = `${r.dropped ? `备份里 ${r.dropped} 条超出上限未并入。` : ''}${r.localArchived ? LOCAL_ARCHIVED_NOTE : (r.localCorrupt ? LOCAL_CORRUPT_PREVIEW_NOTE : '')}`;
		return notes ? `${/[。！？]$/.test(okDetail) ? okDetail : `${okDetail}。`}${notes}` : okDetail;
	}
	if(r && r.status === MERGE_LOCAL_UNARCHIVED){ return LOCAL_UNARCHIVED_DETAIL; }
	return r && r.status === MERGE_QUOTA ? WRITE_FAILED_DETAIL : '数据格式不对，已跳过';
}
export const isPlainObj = (v)=>!!v && typeof v === 'object' && !Array.isArray(v);
// 合并前读本机现值:读不出 / 形状不对 = 坏值。照读端单源的「坏值留档」做法(safeStorage.archiveCorruptStorageValue,留档键 horosa.corrupt.<原键>.<时刻>,
// 注册表已登记):执行时先把坏原串原样另存一份再当空合并;留不成档(空间不足)就不合并 —— 这一项跳过、本机原串不动,结果行写明。
// 预览只读、不留档(只在结果里注明)。此前读不出就当空、合并结果直接写回,本机那份坏原串一份留档都没有
export function readLocalForMerge(key, shapeOk, dryRun){
	const text = safeLocalStorageGet(key);
	if(typeof text !== 'string' || text === ''){ return { value: null }; }
	let v;
	let bad = false;
	try{ v = JSON.parse(text); }catch(e){ bad = true; }
	if(!bad && (v === null || shapeOk(v))){ return { value: v }; }
	if(dryRun){ return { value: null, corrupt: true }; }
	return archiveCorruptStorageValue(key, text) ? { value: null, corrupt: true, archived: true } : { value: null, corrupt: true, unarchived: true };
}
export const withLocalNote = (st, lr)=>(lr && lr.corrupt ? { ...st, ...(lr.archived ? { localArchived: true } : { localCorrupt: true }) } : st);

// 本机库 / 回收站 / 删除日志里「这条记录的去向」(合并回收站与删除日志共用)。sim:预览时模拟随本包导入的记录与回收站
// (预览发生在导入之前,不模拟则预览与结果的条数对不上)
function recordWhereabouts(sim){
	const extraLib = (sim && sim.library) || { chart: new Set(), case: new Set() };
	const inLibrary = (store, cid)=>{
		if((store === 'case' ? extraLib.case : extraLib.chart).has(`${cid}`)){ return true; }
		try{ return store === 'case' ? !!getLocalCase(cid) : !!getLocalChart(cid); }catch(err){ return false; }
	};
	const now = Date.now();
	const liveTrashCids = (key, extra)=>{
		let t = [];
		try{ const cur = JSON.parse(safeLocalStorageGet(key) || '[]'); t = cur instanceof Array ? cur : []; }catch(err){ t = []; }
		return new Set([...t, ...(extra || [])].filter((r)=>r && r.cid && trashEntryLive(r, now)).map((r)=>`${r.cid}`));
	};
	const simTrash = (sim && sim.trash) || {};
	const inTrash = { chart: liveTrashCids(TRASH_KEYS.charts, simTrash.chart), case: liveTrashCids(TRASH_KEYS.cases, simTrash.case) };
	let log = [];
	try{ const cur = JSON.parse(safeLocalStorageGet(DELETED_LOG_KEY) || '[]'); log = cur instanceof Array ? cur : []; }catch(err){ log = []; }
	// 每个 (库, cid) 最晚一次删除的时刻与那一刻删掉的各版(到期自动清理的按当初放进回收站的时刻,见 deletionTimeOf)
	const latestPurge = {};
	log.forEach((e)=>{
		if(!e || !e.record || !e.record.cid){ return; }
		const k = `${e.store}|${e.record.cid}`;
		const t = deletionTimeOf(e);
		const cur = latestPurge[k];
		if(cur === undefined || t > cur.t){ latestPurge[k] = { t, records: [e.record] }; }else if(t === cur.t){ cur.records.push(e.record); }
	});
	return {
		inLibrary,
		// 回收站只认没过期的(与回收站清理同一判据 trashEntryLive):已过期的下次打开回收站就被清掉,不算「还在」
		inLiveTrash: (store, cid)=>(store === 'case' ? inTrash.case : inTrash.chart).has(`${cid}`),
		// 比 when 更晚删过,或同一时刻删的正是同一版(同一次删除:一边已到期入账、另一边还躺在回收站 / 日志里)
		purgedAfter: (store, cid, when, rec)=>{
			const p = latestPurge[`${store}|${cid}`];
			if(p === undefined){ return false; }
			return p.t > `${when || ''}` || (p.t === `${when || ''}` && !!rec && p.records.some((r)=>sameRecordVersion(r, rec)));
		},
	};
}

// 删除日志并集:本机条目全留、优先;包里的条目按 (库, 删除时刻, cid) 去重,且本机对这个 cid 已有更权威去向的不带回 ——
// 已在对应库里(已找回 / 随本包导入)、正躺在本机回收站里、本机日志里同 (库, cid) 有更晚的删除(找回过又删了)。
// 此前整值替换:本机彻底删除过的记录从此找不回,包里已找回过的条目又回来、再点只多一条副本。上限 500 条,本机条目先占。
export function mergeDeletedLogRaw(incomingRaw, opts){
	let incoming;
	try{ incoming = JSON.parse(`${incomingRaw}`); }catch(e){ return mergeStatus(MERGE_SHAPE); }
	if(!(incoming instanceof Array)){ return mergeStatus(MERGE_SHAPE); }
	const dry = !!(opts && opts.dryRun);
	const lr = readLocalForMerge(DELETED_LOG_KEY, Array.isArray, dry);
	if(lr.unarchived){ return mergeStatus(MERGE_LOCAL_UNARCHIVED); }
	// 执行时回收站先合并、到期条目已在日志里;预览时由 sim 补上(同样按上限截)
	const simExpired = (dry && opts.sim && opts.sim.expiredLog) || [];
	const local = [...simExpired, ...(Array.isArray(lr.value) ? lr.value : [])].slice(0, simExpired.length ? DELETED_LOG_MAX : undefined);
	const valid = (e)=>e && typeof e === 'object' && e.record && typeof e.record === 'object' && e.record.cid;
	const idOf = (e)=>`${e.store}|${e.purgedAt}|${e.record.cid}`;
	const where = recordWhereabouts(opts && opts.sim);
	const seen = new Set(local.filter(valid).map(idOf));
	// 判过就记进 seen:包里自带的重复条目也只进一条
	const added = incoming.filter((e)=>{
		if(!valid(e) || seen.has(idOf(e))){ return false; }
		const cid = e.record.cid;
		// 回收站里有同一条不再拦(否则日志条目的寿命被回收站 30 天截短);两边同一条的去重在找回动作时做(回收站恢复摘日志、日志找回摘回收站)
		if(where.inLibrary(e.store, cid) || where.purgedAfter(e.store, cid, deletionTimeOf(e), e.record)){ return false; }
		seen.add(idOf(e));
		return true;
	});
	const merged = [...local, ...added]
		.map((e, i)=>({ e, i }))
		.sort((a, b)=>{
			const ta = `${(a.e && a.e.purgedAt) || ''}`; const tb = `${(b.e && b.e.purgedAt) || ''}`;
			return ta === tb ? a.i - b.i : (ta < tb ? 1 : -1);
		})
		.map((x)=>x.e);
	const capped = capLocalFirst(merged, local, DELETED_LOG_MAX);
	if(dry){ return withLocalNote(mergeStatus(MERGE_OK, capped.dropped), lr); }
	return safeLocalStorageSet(DELETED_LOG_KEY, JSON.stringify(capped.list)) ? withLocalNote(mergeStatus(MERGE_OK, capped.dropped), lr) : mergeStatus(MERGE_QUOTA);
}

// 人生事件删除记录 { id: 删除时刻 }(本机的 + 包里的):包里这些 id 的事件不带回
function lifeEventTombstones(extraRaw){
	const out = {};
	const add = (txt)=>{
		try{
			const o = JSON.parse(txt || '{}');
			if(o && typeof o === 'object' && !Array.isArray(o)){
				Object.keys(o).forEach((id)=>{ const t = Number(o[id]) || 0; if(!(id in out) || t > out[id]){ out[id] = t; } });
			}
		}catch(e){ /* 坏了当没有 */ }
	};
	add(safeLocalStorageGet(LIFE_EVENTS_TOMBSTONE_KEY));
	if(extraRaw !== undefined){ add(extraRaw); }
	return out;
}

// 删除记录并集(同 id 取较晚的删除时刻);坏形状跳过不写
export function mergeLifeEventTombstonesRaw(incomingRaw){
	let incoming = null;
	try{ incoming = JSON.parse(incomingRaw); }catch(e){ return mergeStatus(MERGE_SHAPE); }
	if(!incoming || typeof incoming !== 'object' || Array.isArray(incoming)){ return mergeStatus(MERGE_SHAPE); }
	const lr = readLocalForMerge(LIFE_EVENTS_TOMBSTONE_KEY, isPlainObj, false);
	if(lr.unarchived){ return mergeStatus(MERGE_LOCAL_UNARCHIVED); }
	const merged = lifeEventTombstones(incomingRaw);
	return safeLocalStorageSet(LIFE_EVENTS_TOMBSTONE_KEY, JSON.stringify(merged)) ? withLocalNote(mergeStatus(MERGE_OK), lr) : mergeStatus(MERGE_QUOTA);
}

// 人生事件 per-出生签名 id-并集(同 id 保本机);本机删过的事件(删除记录里有)不再从备份带回;坏形状跳过不写(诚实上报)。
// tombRaw:包里的删除记录原串(与本机的合并后一起判)
export function mergeLifeEventsRaw(incomingRaw, tombRaw){
	let incoming = null;
	try{
		incoming = JSON.parse(incomingRaw);
	}catch(e){
		return mergeStatus(MERGE_SHAPE);
	}
	if(!incoming || typeof incoming !== 'object' || Array.isArray(incoming)){
		return mergeStatus(MERGE_SHAPE);
	}
	const lr = readLocalForMerge(LIFE_EVENTS_KEY, isPlainObj, false);
	if(lr.unarchived){ return mergeStatus(MERGE_LOCAL_UNARCHIVED); }
	const local = isPlainObj(lr.value) ? lr.value : {};
	const tomb = lifeEventTombstones(tombRaw);
	Object.keys(incoming).forEach((sig)=>{
		const inList = Array.isArray(incoming[sig]) ? incoming[sig] : [];
		const curList = Array.isArray(local[sig]) ? local[sig] : [];
		const seen = new Set(curList.map((e)=>(e && e.id) || null).filter(Boolean));
		const merged = curList.slice();
		inList.forEach((e)=>{
			if(e && e.id && !seen.has(e.id) && !Object.prototype.hasOwnProperty.call(tomb, e.id)){
				merged.push(e);
				seen.add(e.id);
			}
		});
		local[sig] = merged;
	});
	return safeLocalStorageSet(LIFE_EVENTS_KEY, JSON.stringify(local)) ? withLocalNote(mergeStatus(MERGE_OK), lr) : mergeStatus(MERGE_QUOTA);
}

// 回收站并集:按 cid 保本机;两边都只算没过期的(与回收站清理同一判据);备份里的条目,这条记录已在对应库里(已找回 / 随本包导入)、
// 或本机删除日志里之后又彻底删过的不带回(此前带回 → 点「恢复」只多一张副本);合并后按 deletedAt 降序,本机条目先占容量
export function mergeTrashRaw(trashKey, incomingRaw, opts){
	let incoming = null;
	try{
		incoming = JSON.parse(incomingRaw);
	}catch(e){
		return mergeStatus(MERGE_SHAPE);
	}
	if(!Array.isArray(incoming)){
		return mergeStatus(MERGE_SHAPE);
	}
	const dry = !!(opts && opts.dryRun);
	const lr = readLocalForMerge(trashKey, Array.isArray, dry);
	if(lr.unarchived){ return mergeStatus(MERGE_LOCAL_UNARCHIVED); }
	const store = trashKey === TRASH_KEYS.cases ? 'case' : 'chart';
	// 预览在导入之前:真恢复时记录先进库,回收站里同号的旧条目已经让位(记进删除日志),这里先照样摘掉
	const revived = dry && opts.sim && opts.sim.revived ? opts.sim.revived[store] : null;
	const all = Array.isArray(lr.value) ? lr.value : [];
	const local = revived ? all.filter((r)=>!supersededInTrash(r, revived)) : all;
	const now = Date.now();
	const where = recordWhereabouts(opts && opts.sim);
	// 本机条目与回收站清理(pruneTrash)同一判据:按保留期判,缺删除时刻 / 坏时刻 / null 一律算过期 —— 不占容量、不挡包里同 cid 的条目
	// (打开回收站时它们本来就被清掉;没 cid 但删除时刻还在期内的条目清理也留着,这里同样留着、同样占位)
	const localLive = local.filter((r)=>trashEntryLive(r, now));
	// cid 一律按字符串比(与 recordWhereabouts 的 inLibrary / inLiveTrash 同一个键;手改包里 12 与 '12' 是同一条)
	const cidKey = (r)=>(r && r.cid !== undefined && r.cid !== null && `${r.cid}` !== '' ? `${r.cid}` : null);
	const seen = new Set(localLive.map(cidKey).filter(Boolean));
	const merged = localLive.slice();
	incoming.forEach((r)=>{
		const ck = cidKey(r);
		if(!ck || seen.has(ck) || !trashEntryLive(r, now)){ return; }
		if(where.inLibrary(store, r.cid) || where.purgedAfter(store, r.cid, r.deletedAt, r)){ return; }
		merged.push(r);
		seen.add(ck);
	});
	merged.sort((a, b)=>`${(b && b.deletedAt) || ''}`.localeCompare(`${(a && a.deletedAt) || ''}`));
	const capped = capLocalFirst(merged, localLive, TRASH_CAP);
	const localExpired = local.filter((r)=>r && r.cid !== undefined && r.cid !== null && `${r.cid}` !== '' && !trashEntryLive(r, now));
	if(dry){
		const localSet = new Set(localLive);
		return { ...withLocalNote(mergeStatus(MERGE_OK, capped.dropped), lr), kept: capped.list.filter((r)=>!localSet.has(r)), expired: localExpired.concat(revived ? all.filter((r)=>supersededInTrash(r, revived)) : []) };
	}
	// 本机已过期、还没被清理的条目:与回收站清理(pruneTrash)同口径,先记进删除日志再从回收站摘掉 ——
	// 此前合并结果只放没过期的、整值写回,这几条哪里都不留痕,之后再导入一份更早的备份,本机删过的记录又回到库里。
	// 日志记不进就原样留在回收站里(下次打开回收站照常清理、照常记日志),不无声抹掉。
	// 次序同记录库(moveToTrash / purgeTrashItem):先写缩小后的回收站腾出空间,再追加日志 —— 回收站写不进时日志没动过,
	// 不会出现「行报失败、日志里却已多了一份、下次清理再记一份」的重影
	let text = JSON.stringify(capped.list);
	if(!safeLocalStorageSet(trashKey, text)){ return mergeStatus(MERGE_QUOTA); }
	if(localExpired.length && !appendExpiredTrashToDeletedLog(store, localExpired)){
		const back = JSON.stringify(capped.list.concat(localExpired));
		if(safeLocalStorageSet(trashKey, back)){ text = back; }
	}
	try{ mirrorShadowWrite(trashKey, text); }catch(e){ /* 影子副本写不进:主键已写成,下次回收站写入再补 */ }
	return withLocalNote(mergeStatus(MERGE_OK, capped.dropped), lr);
}

// 回收站里过期清掉的条目记进删除日志(条目形状与记录库的 appendDeletedLog 一致:{ store, purgedAt, auto, record },新的在前,上限 500)。
// 日志解析不出(坏串)时不动它、返回 false(坏串的留档与改写交给记录库自己的写入路径)
export const expiredLogEntry = (store, r)=>({ store, purgedAt: nowStr(), auto: true, record: r });
function appendExpiredTrashToDeletedLog(store, entries){
	let log = [];
	const prev = safeLocalStorageGet(DELETED_LOG_KEY);
	if(prev !== null && prev !== undefined && `${prev}`.trim() !== '' && `${prev}`.trim() !== 'null'){
		try{ log = JSON.parse(prev); }catch(e){ return false; }
		if(!Array.isArray(log)){ return false; }
	}
	const next = entries.map((r)=>expiredLogEntry(store, r)).concat(log).slice(0, DELETED_LOG_CAP);
	return safeLocalStorageSet(DELETED_LOG_KEY, JSON.stringify(next));
}
