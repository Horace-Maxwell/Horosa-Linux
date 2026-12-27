// 全量备份里「单独住在一个 IndexedDB 库里的用户资产」:包里一段 idb = { 库名: [条目…] },库名就是登记表里的键。
// 每一处交三样:key(登记表里的库名,显示名取自那里)、dump()(整库读出;读不出回 null)、
// merge(list)(按条目并集,同一条保留本机的,回 { ok, added, kept, dropped })。
// 备份、校验和、预览、恢复都只认这张清单,新增一个库只在这里加一行。

export const IDB_BACKUP_SECTIONS = [
];
const isObj = (v)=>!!v && typeof v === 'object' && !Array.isArray(v);
export const idbRowKey = (key)=>`idb.${key}`;

// 整库读出;回 { idb, missed }:idb 只列有内容的库(都没有 = null),missed = 这一次读不出来的库
export async function collectIdbSections(sections = IDB_BACKUP_SECTIONS){
	const idb = {};
	const missed = [];
	for(let i = 0; i < sections.length; i++){
		const s = sections[i];
		let list = null;
		try{
			// eslint-disable-next-line no-await-in-loop
			list = await s.dump();
		}catch(e){ list = null; }
		if(!Array.isArray(list)){ missed.push(s.key); }
		else if(list.length){ idb[s.key] = list; }
	}
	return { idb: Object.keys(idb).length ? idb : null, missed };
}
// 包里认得的那几段(别的版本写的、本版没有对应库的不动)
export function idbSectionsIn(manifest, sections = IDB_BACKUP_SECTIONS){
	const idb = manifest && isObj(manifest.idb) ? manifest.idb : {};
	return sections.filter((s)=>Array.isArray(idb[s.key])).map((s)=>({ ...s, list: idb[s.key] }));
}
// 各句以「。」收尾(显示时按句切开,各成一个文字节点)
export function idbPreviewDetail(list){ return `共 ${list.length} 份。同一份保留本机的。`; }
export function idbResultDetail(r){
	if(!r.ok){ return '没有写进（可能是存储空间不足，或本机的数据库打不开）。'; }
	return [`写入 ${r.added} 份。`, r.kept ? `本机已有保留 ${r.kept} 份。` : '', r.dropped ? `本机已存满，${r.dropped} 份没有带回。` : ''].join('');
}
