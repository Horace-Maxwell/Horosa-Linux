// 表格文件(CSV)里的一格。
// 以 = + - @ 制表符 回车 换行(及全角 ＝ ＋ － ＠)开头的文字格,表格软件会当公式算:别人给的命盘名、备注、术语也可能借此执行公式。
// 这类格前面加一个单引号(OWASP「CSV Injection」页的建议);本软件自己导入时再去掉。数字(typeof number)与固定格式的列(时区 +08:00)不走这里。
const LIVE = /^'*[=+\-@\t\r\n＝＋－＠]/;

export function csvQuote(v){
	const s = v === undefined || v === null ? '' : `${v}`;
	return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function csvText(v){
	const s = v === undefined || v === null ? '' : `${v}`;
	return csvQuote(typeof v !== 'number' && LIVE.test(s) ? `'${s}` : s);
}
// 导入时去掉导出加的那一个单引号;本来就以单引号开头的字('甲)不动
export function fromCsvText(v){
	const s = v === undefined || v === null ? '' : `${v}`;
	return s[0] === "'" && LIVE.test(s) ? s.slice(1) : s;
}
