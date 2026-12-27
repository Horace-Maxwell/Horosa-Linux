// 名人库里的历法:出生日期照原始记录写,旁边标「Jul.Cal.」(儒略历)或「(greg.)」(格里历)。
// 软件的日期口径是 1582-10-15 之前按儒略历、之后按格里历,与标注不一致的要先换到这个口径再排盘
// (例:查理二世 1630-05-29 是英国当时仍在用的儒略历,等于格里历 6 月 8 日;照字面排,太阳差十度)。
import { civilYmdOfJdn, gregJdnOfYmd } from '../civilCalendar';

const p2 = (n)=>`${n}`.padStart(2, '0');
function julianJdn(y, m, d){
	const a = Math.floor((14 - m) / 12);
	const yy = y + 4800 - a;
	return d + Math.floor((153 * (m + 12 * a - 3) + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
}
/** birth 'YYYY-MM-DD HH:mm:ss' + 原文出生说明 → 软件口径的同一刻;一致的原样返回。 */
export function civilBirthOf(birth, bornDisplay){
	const m = /^(\d+)-(\d+)-(\d+)( .*)$/.exec(birth || '');
	if(!m || !bornDisplay){ return birth; }
	const [y, mo, d] = [+m[1], +m[2], +m[3]];
	const modern = y > 1582 || (y === 1582 && (mo > 10 || (mo === 10 && d >= 15)));
	const julian = bornDisplay.indexOf('Jul.Cal') >= 0;
	let jdn = null;
	if(julian && modern){ jdn = julianJdn(y, mo, d); }
	else if(!julian && !modern && bornDisplay.indexOf('(greg.)') >= 0){ jdn = gregJdnOfYmd(y, mo, d); }
	if(jdn === null){ return birth; }
	const c = civilYmdOfJdn(jdn);
	return `${`${c.year}`.padStart(4, '0')}-${p2(c.month)}-${p2(c.day)}${m[4]}`;
}
export default civilBirthOf;
