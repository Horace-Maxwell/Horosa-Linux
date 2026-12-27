// 盘面左栏改一项(时间 / 地点 / 黄道 / 宫制 / 流派全维…)→ 写进 fields。主页 changeCond 真改时用它,
// 停在选项上预取时也用它(utils/optionIntent):同一段代码出同一份请求体,预取才对得上。只改传进来的这份 flds,不碰别处。
// horosa_change_cond_no_mutate_v1(R4-B5,FE-18)—— 就地变异根治。
// 旧写法 `{...fields}` **只拷了顶层**:`flds.date` 与 `fields.date` 是同一个对象,
// `flds.date.value = x` 改的是 state 里那个对象本身 ⇒ 「旧 fields」与「新 fields」的
// 嵌套对象引用完全相同,任何按引用比较的 React.memo / shouldComponentUpdate 都会判
// 「没变」而跳过重渲(或反过来:整树重渲,因为顶层引用永远是新的)。这正是渲染
// 优化的**前提** —— 不修它,后面加多少 memo 都是白加。
// setFld 一律产出**新对象**;`{...(prev || {name:[name]})}` 保留原有 name 数组与其它
// 键,value 立即覆盖 ⇒ 与旧代码那几处「不存在则以默认值新建再赋值」逐字段等价。
const setFld = (obj, name, value) => {
	obj[name] = { ...(obj[name] || { name: [name] }), value };
	return obj[name];
};

// 显式白名单:不在此登记的键会被静默丢弃(选档后该维不生效)。
export function applyCondToFields(flds, values){
	if(values.tm !== undefined && values.tm != null){
		let birth = values.tm;
		setFld(flds, 'date', birth.clone());
		setFld(flds, 'time', birth.clone());
		setFld(flds, 'ad', birth.ad);
		// zone 兜底链:DateTime 缺 zone 时保留原 fields 值,双双缺失落 +08:00 ——
		// 任何一环 undefined 直写会让请求丢 zone 键(Java miss.zone)且污染持久 fields。
		setFld(flds, 'zone', birth.zone || (flds.zone && flds.zone.value) || '+08:00');
	}

	if(values.hsys !== undefined && values.hsys !== null){
		setFld(flds, 'hsys', values.hsys);
	}
	if(values.zodiacal !== undefined && values.zodiacal !== null){
		setFld(flds, 'zodiacal', values.zodiacal);
	}
	if(values.siderealAyanamsa !== undefined && values.siderealAyanamsa !== null){
		setFld(flds, 'siderealAyanamsa', values.siderealAyanamsa);
	}
	if(values.termsVariant !== undefined && values.termsVariant !== null){
		// 界系：流派预设(G20)一次性带入界 → 写 fields.termsVariant，由 fieldsToParams 条件透传(0 不下发，零回归)。
		// 同时同步 app.termsVariant(界系 UI 记忆，与 ChartDisplaySelector 单改一致)。
		setFld(flds, 'termsVariant', values.termsVariant);
	}
	if(values.triplicity !== undefined && values.triplicity !== null){
		// 三分集(G20-P2)：流派预设带入 → 写 fields.triplicity，由 fieldsToParams 条件透传(Dorothean 不下发，零回归)。
		// 后端 push_request_trip 据此换尊贵表;同步 app.tripSystem(三分显示，与 G14 选择器一致)。
		setFld(flds, 'triplicity', values.triplicity);
	}
	// 流派全维分化三项(P1-D1)：预设一次性带入 → 写 fields，由 fieldsToParams 条件透传(默认值不下发，零回归)。
	// 🔴 changeCond 是显式白名单：不在此登记的键会被静默丢弃(选档后该维不生效)。
	if(values.lotReversal !== undefined && values.lotReversal !== null){
		setFld(flds, 'lotReversal', values.lotReversal);
	}
	if(values.sectBuffer !== undefined && values.sectBuffer !== null){
		setFld(flds, 'sectBuffer', values.sectBuffer);
	}
	if(values.orbs !== undefined){
		// 相位模型：degree 档写 moiety 容许度差异项；whole 档传 null ⇒ 据实清空(回默认表、不下发)。
		// 🔴 传 undefined 会被本行 !==undefined 判定跳过 → 切回默认档时 moiety 残留、流派反查误判。
		setFld(flds, 'orbs', values.orbs === null ? undefined : values.orbs);
	}
	if(values.lotsDocReverse !== undefined){
		// 点公式文档口径(婚姻男女/子女/朋友/疾病)：不反转档带 1；其余档显式 0 ⇒ fieldsToParams 不下发。
		setFld(flds, 'lotsDocReverse', values.lotsDocReverse);
	}
	if(values.lon !== undefined && values.lon !== null){
		setFld(flds, 'lon', values.lon);
		setFld(flds, 'lat', values.lat);
		setFld(flds, 'gpsLon', values.gpsLon);
		setFld(flds, 'gpsLat', values.gpsLat);
	}
	if(values.pos !== undefined){
		// 经纬度查找选点带回的地名 → 写 fields.pos(显示于「地点」+ 随盘储存 + 进 AI 快照);
		// 空串=据实清空(地图裸点逆地理失败/手输经纬无地名),不带 pos 键=仅改时区不动地名。
		setFld(flds, 'pos', `${values.pos || ''}`);
	}
	if(values.southchart !== undefined && values.southchart !== null){
		setFld(flds, 'southchart', values.southchart);
	}
	if(flds.lat && flds.lat.value >= 0){
		let lat = flds.lat.value;
		if(lat.toLowerCase().indexOf('n') >= 0){
			setFld(flds, 'southchart', 0);
		}
	}
	return flds;
}
