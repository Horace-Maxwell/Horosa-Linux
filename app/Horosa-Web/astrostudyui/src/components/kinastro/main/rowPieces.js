// 一格里连着写的许多条,拆成一段一段的文字:四种语言各译各的一段,中文显示与原来一字不差。
//   贵格 / 贱格 / 福禄上格 / 贫贱下命:「格名(所需干支)」「格名〔禽星〕:条件」,条与条之间是顿号
//   判语 / 亮度(「天贯：乐；天刑：庙」):几条之间是分号
const LIST_ROW = /^(贵格|贱格|福禄上格|贫贱下命)$/;
const ITEM = /^([^(〔:]+)(\([^)]*\))?(〔[^〕]*〕)?(:)?([\s\S]*)$/;

export function rowPieces(label, text){
	const t = `${text}`;
	if(label === '判语' || label === '亮度'){ return t.split(/(；)/).filter(Boolean); }
	if(!LIST_ROW.test(label)){ return [t]; }
	const items = t.split('、');
	return items.reduce((all, item, i)=>{
		const m = ITEM.exec(item) || [item, item];
		const parts = [m[1], m[2], `${m[3] || ''}${m[4] || ''}`, m[5]].filter(Boolean);
		return all.concat(parts, i < items.length - 1 ? ['、'] : []);
	}, []);
}

// 这一格先到哪一处找译法:「卦名」走卦名分区(单独一个「否」是否卦);二十八宿的单字走宿名分区(「女」是女宿,不是性别);
// 吞啖合战的一个字走它自己的分区(「合」是相合,不是合相)
export function rowScopes(title, label){
	if(label === '卦名'){ return { value: 'huangji' }; }
	if(title === '二十八宿禽'){ return { label: 'xiu mingother' }; }
	if(title === '吞啖合战'){ return { value: 'xqrel mingother' }; }
	return {};
}
