// 时间步进的算法单源:步进钮、拖动调值与步进预取共用。预取的时间必须就是用户点一下会得到的那个时间。
// 年 / 月加减保持「几号」不溢出:先落到 1 号再加,再把日夹到目标月的天数(10-31 加一月 = 11-30,不是 12-01;
// 闰日加一年 = 2-28)。DateTime.addMonth 会让 31 号溢出到下下月,逐档拖 / 步进时 11 月就永远到不了。
export function addMonthsKeepDay(dt, n, years){
	const d0 = dt.date;
	dt.date = 1;
	if(years){ dt.addYear(n); }else{ dt.addMonth(n); }
	const max = dt.getMonthDays(dt.year * dt.ad, dt.month);
	dt.date = Math.min(d0, max);
	dt.calcJdn();
	return dt;
}

/** 点一下 +(dir=1)/ −(dir=-1)之后的时间,就地改 dt。「分」档一下是 4 分钟。 */
export function stepDateTime(dt, unit, dir){
	if(unit === 'y'){ addMonthsKeepDay(dt, dir, true); }
	else if(unit === 'M'){ addMonthsKeepDay(dt, dir, false); }
	else if(unit === 'd'){ dt.addDate(dir); }
	else if(unit === 'h'){ dt.addHour(dir); }
	else if(unit === 'm'){ dt.addMinute(4 * dir); }
	return dt;
}
