// 命盘「导出 CSV / NDJSON」的文件原样导回:列一个不丢、多行备注不拆行、事盘文件不误收、
// 不存在的日期不收;原生下拉按原文读写(界面是繁 / 英 / 日时选项字已换过)。
import { parseCsvCharts, parseCsvRows, parseNdjsonCharts, parseQckCharts, recordsToNdjson } from '../interchangeFormats';
import { recordsToCsv } from '../recordExportLite';

jest.mock('../localcases', ()=>({ getCaseTypeLabel: (t)=>`类型${t}` }));

const CHART = {
	name: '甲', gender: 0, birth: '1990-01-01 08:00:00', zone: '+08:00', lat: '39n54', lon: '116e23', pos: '北京, 朝阳',
	group: JSON.stringify(['家人', '名人']), memo: '第一行，有逗号\n第二行 "引号"\n1990-01-01 12:00,男', rodden: 'AA', sourceNote: '出生证',
};

describe('CSV 导出 → 导回', ()=>{
	test('11 列全回来,多行备注 / 逗号 / 引号不拆', ()=>{
		const { records, errors } = parseCsvCharts(recordsToCsv([CHART, { ...CHART, name: '乙', gender: 1, memo: '' }], 'chart'));
		expect(errors).toEqual([]);
		expect(records).toHaveLength(2);
		expect(records[0]).toMatchObject({
			name: '甲', gender: 0, birth: '1990-01-01 08:00:00', zone: '+08:00', lat: '39n54', lon: '116e23', pos: '北京, 朝阳',
			group: JSON.stringify(['家人', '名人']), memo: CHART.memo, rodden: 'AA', sourceNote: '出生证',
		});
		expect(records[1]).toMatchObject({ name: '乙', gender: 1 });
		expect(records[1].memo).toBeUndefined();
	});
	test('名字里带 name 的数据行不当表头吞掉', ()=>{
		const { records } = parseCsvCharts('Namely Smith,女,1980-05-05 10:00,+00:00,,,London\nBob,M,1981-05-05 10:00,,,,');
		expect(records.map((r)=>r.name)).toEqual(['Namely Smith', 'Bob']);
		expect(records[0].gender).toBe(0);
		expect(records[1].gender).toBe(1);
	});
	test('表头按名认列(列序换了、繁 / 英 / 日列名)', ()=>{
		const { records } = parseCsvCharts('生辰,氏名,性別,地點\n2000-02-29 23:59,丙, 男 ,東京');
		expect(records[0]).toMatchObject({ name: '丙', gender: 1, birth: '2000-02-29 23:59:00', pos: '東京' });
		expect(parseCsvCharts('Name,Birth,Sex\nAnn,2001-01-01 01:01:01,female').records[0]).toMatchObject({ name: 'Ann', gender: 0, birth: '2001-01-01 01:01:01' });
	});
	test('事盘导出的 CSV 拿来不收(不把事件当姓名、起课时间当生辰)', ()=>{
		const csv = recordsToCsv([{ event: '问事', caseType: 'liureng', divTime: '2020-01-01 10:00:00', zone: '+08:00' }], 'case');
		const r = parseCsvCharts(csv);
		expect(r.records).toEqual([]);
		expect(r.errors[0]).toMatch(/事盘/);
	});
	test('不存在的日期时间不收', ()=>{
		// 公元前 301 年(儒略闰年)有 2 月 29 日,公元前 300 年、2001、1900(格里历非闰)没有;1582-10-05…14 是改历缺掉的十天
		const { records, errors } = parseCsvCharts('丁,男,1990-13-01 08:00\n戊,男,1990-02-30 08:00\n己,男,1990-01-01 24:00\n庚,男,-301-02-29 08:00\n辛,男,-300-02-29 08:00\n壬,男,2001-02-29 08:00\n癸,男,1900-02-29 08:00\n子,男,1582-10-10 08:00\n丑,男,1500-02-29 08:00');
		expect(records.map((r)=>r.name)).toEqual(['庚', '丑']);
		expect(errors).toHaveLength(7);
	});
	test('报错行号是文件里的物理行(多行格之后照样准)', ()=>{
		const { errors } = parseCsvCharts('姓名,性别,生辰,时区,纬度,经度,地点,标签,备注\n甲,男,1990-01-01 08:00,,,,,,"a\nb"\n坏,,,,');
		expect(errors).toEqual(['第 4 行：缺姓名或生辰，跳过']);
	});
	test('RFC 4180:CRLF、BOM、引号转义、分号分隔', ()=>{
		expect(parseCsvRows('\uFEFFa,"b,""c"""\r\n1,2\r\n').map((r)=>r.cells)).toEqual([['a', 'b,"c"'], ['1', '2']]);
		expect(parseCsvRows('2020-01-01;"12,5"', ';')[0].cells).toEqual(['2020-01-01', '12,5']);
	});
});

describe('NDJSON 导出 → 导回', ()=>{
	test('整条记录原样回来;坏行 / 事盘行如实报', ()=>{
		const text = `${recordsToNdjson([{ ...CHART, cid: 'c1' }])}\n{坏\n${JSON.stringify({ event: '问事', divTime: '2020-01-01 10:00:00' })}\n`;
		const { records, errors } = parseNdjsonCharts(text);
		expect(records).toEqual([{ ...CHART, cid: 'c1' }]);
		expect(errors).toHaveLength(2);
		expect(errors[1]).toMatch(/事盘/);
	});
});

describe('QCK:解析得出却不存在的日期不收', ()=>{
	test('31.02.1990 / 25 点', ()=>{
		const { records, errors } = parseQckCharts('甲;31.02.1990;10:00\n乙;01.02.1990;25:00\n丙;01.02.1990;10:00');
		expect(records.map((r)=>r.name)).toEqual(['丙']);
		expect(errors).toHaveLength(2);
	});
});

describe('同一分钟的比对键(公元前四位年 / 五位年不截掉分钟)', ()=>{
	const { minuteKeyOf } = require('../dateStrSafe');
	const { isExactDuplicate } = require('../localRecordStore/backupIO');
	test('minuteKeyOf', ()=>{
		expect(minuteKeyOf('1990-01-01 08:00:59')).toBe('1990-01-01 08:00');
		expect(minuteKeyOf('-1000-01-01 08:01:00')).toBe('-1000-01-01 08:01');
		expect(minuteKeyOf('12000-1-2 8:05')).toBe('12000-01-02 08:05');
		expect(minuteKeyOf('1990/01/01 08:00')).toBe('1990-01-01 08:00');
		expect(minuteKeyOf('1990-01-01')).toBe('1990-01-01');
		expect(minuteKeyOf('')).toBe('');
	});
	test('导入查重:同名、公元前同一天差几分钟的两张盘不算重复', ()=>{
		const at = (birth)=>({ name: '测试', birth });
		expect(isExactDuplicate({ searchField: 'name' }, at('-1000-01-01 08:01:00'), at('-1000-01-01 08:05:00'))).toBe(false);
		expect(isExactDuplicate({ searchField: 'name' }, at('-1000-01-01 08:01:00'), at('-1000-01-01 08:01:30'))).toBe(true);
		expect(isExactDuplicate({ searchField: 'name' }, at('12000-01-01 08:01:00'), at('12000-01-01 08:02:00'))).toBe(false);
	});
	test('年份补位零不影响同一分钟的键(AI 建档写 -0300 / 0050,界面写 -300 / 50)', ()=>{
		expect(minuteKeyOf('-0300-03-10 12:00:00')).toBe(minuteKeyOf('-300-03-10 12:00:00'));
		expect(minuteKeyOf('0050-01-02 08:00')).toBe(minuteKeyOf('50-01-02 08:00'));
		expect(minuteKeyOf('0050-01-02 08:00')).not.toBe(minuteKeyOf('500-01-02 08:00'));
		expect(isExactDuplicate({ searchField: 'name' }, { name: '测试', birth: '-0300-03-10 12:00:00' }, { name: '测试', birth: '-300-03-10 12:00:00' })).toBe(true);
	});
	test('🔴 同一个人简体存过、繁体再来一次:认得出是同一条;真不同名的照旧两条', ()=>{
		const at = (name)=>({ name, birth: '1990-01-01 08:00:00' });
		const dup = (a, b)=>isExactDuplicate({ searchField: 'name' }, at(a), at(b));
		expect(dup('張偉國', '张伟国')).toBe(true);
		expect(dup('张伟国', ' 張偉國 ')).toBe(true);
		expect(dup('张伟国', '张伟')).toBe(false);
		expect(dup('Zhang Wei', 'zhang wei')).toBe(false);   // 只折字形,不另放宽
		expect(dup('', '')).toBe(false);
	});
	test('事盘导入查重:不同技法、或同一分钟里秒不同的两卦都不算重复', ()=>{
		const c = (caseType, divTime)=>({ event: '问工作', caseType, divTime });
		const dup = (a, b)=>isExactDuplicate({ searchField: 'event' }, a, b);
		expect(dup(c('liuyao', '2026-12-21 10:00:05'), c('liureng', '2026-12-21 10:00:05'))).toBe(false);
		expect(dup(c('liuyao', '2026-12-21 10:00:05'), c('liuyao', '2026-12-21 10:00:40'))).toBe(false);
		expect(dup(c('liuyao', '2026-12-21 10:00:05'), c('liuyao', '2026-12-21 10:00:05'))).toBe(true);
		expect(dup(c('liuyao', '2026-12-21 10:00'), c('liuyao', '2026-12-21 10:00:40'))).toBe(true);
	});
});

describe('格中间落单的引号是字面字符', ()=>{
	test('身高 5\'10" 不吞掉后面的行;O"Brien 照常导入', ()=>{
		const a = parseCsvCharts('张,男,1990-01-01 08:00,+08:00,,,,,身高5\'10"\n李,女,1991-01-01 08:00\n王,男,1992-01-01 08:00');
		expect(a.records.map((c)=>c.name)).toEqual(['张', '李', '王']);
		expect(a.records[0].memo).toBe('身高5\'10"');
		const b = parseCsvCharts('O"Brien,男,1990-01-01 08:00\n李,女,1991-01-01 08:00');
		expect(b.records.map((c)=>c.name)).toEqual(['O"Brien', '李']);
	});
	test('引号里单独的 \\r 也算一行', ()=>{
		expect(parseCsvRows('"a\rb",1\nx,2').map((r)=>r.line)).toEqual([1, 3]);
	});
});

describe('AAF 正式写法(#A93 + #B93 两行)', ()=>{
	const { parseAafCharts } = require('../interchangeFormats');
	test('姓名 / 性别 / 生辰 / 地点 / 经纬度照读,时区按当地时刻与世界时儒略日之差算(含夏令时)', ()=>{
		const r = parseAafCharts('#A93:Louie,Kate,f,6.1.1994,11:47,Mountain View (Santa Clara County),CA (US)\n#B93:2449359.32431,37n23,122w05,8hw00,0\n');
		expect(r.errors).toEqual([]);
		expect(r.records).toEqual([{ name: 'Kate Louie', birth: '1994-01-06 11:47:00', zone: '-08:00', pos: 'Mountain View (Santa Clara County), CA (US)', lat: '37n23', lon: '122w05', gpsLat: 37 + 23 / 60, gpsLon: -(122 + 5 / 60), gender: 0 }]);
		// 夏令时:当地 1994-07-06 11:47 = 世界时 18:47(-07:00),时区栏仍写标准时 8hw00
		const s = parseAafCharts('#A93:Doe,Jo,m,6.7.1994,11:47,X,Y\n#:comment\n#B93:2449540.28264,37n23,122w05,8hw00,1\n');
		expect(s.records[0].zone).toBe('-07:00');
		expect(s.records[0].gender).toBe(1);
	});
	test('没有儒略日时退用时区栏;早先的单行写法照认', ()=>{
		expect(parseAafCharts('#A93:A,B,*,1.2.2000,10:00,P,C\n#B93:*,51n30,0w07,1he00,0').records[0].zone).toBe('+01:00');
		const old = parseAafCharts('#A93:Zhang,San,1990-01-01,08:00,+08:00,Beijing,39n54,116e23');
		expect(old.records[0]).toMatchObject({ name: 'Zhang San', birth: '1990-01-01 08:00:00', zone: '+08:00', lat: '39n54' });
	});
	test('缺 #B93 行(没有时区与经纬度)整条跳过并说明,不按世界时、无坐标收下', ()=>{
		const r = parseAafCharts('#A93:Einstein,Albert,m,14.3.1879g,11:30,Ulm,DE\n#A93:A,B,*,1.2.2000,10:00,P,C\n#B93:*,51n30,0w07,1he00,0');
		expect(r.records.map((x)=>x.name)).toEqual(['B A']);
		expect(r.errors).toHaveLength(1);
		expect(r.errors[0]).toMatch(/第 1 行.*#B93/);
	});
	test('明写历法后缀与软件在该日所用的历不同:按同一天换成软件的日期(时区不受影响)', ()=>{
		// 1700-02-10 儒略历 = 格里历 1700-02-20(儒略 1700-02-29 闰日之前两历差 10 天;1582 年后软件按格里历)
		const j = parseAafCharts('#A93:X,Y,m,10.2.1700j,12:00,P,C\n#B93:*,51n30,0w07,0he00,0');
		expect(j.records[0].birth).toBe('1700-02-20 12:00:00');
		// 1500-01-01 格里历 = 儒略历 1499-12-23(1582 年前软件按儒略历)
		const g = parseAafCharts('#A93:X,Y,m,1.1.1500g,12:00,P,C\n#B93:*,51n30,0w07,0he00,0');
		expect(g.records[0].birth).toBe('1499-12-23 12:00:00');
		// 后缀与软件同一历:日期不变
		expect(parseAafCharts('#A93:X,Y,m,6.1.1994g,11:47,P,C\n#B93:2449359.32431,37n23,122w05,8hw00,0').records[0].birth).toBe('1994-01-06 11:47:00');
	});
	test('公元前:AAF 年份是天文纪年,带不带后缀都换成软件的历史纪年(-99 = 公元前 100 年)', ()=>{
		const a = parseAafCharts('#A93:X,Y,m,12.7.-99,12:00,P,C\n#B93:*,41n54,12e30,0he00,0');
		const b = parseAafCharts('#A93:X,Y,m,12.7.-99j,12:00,P,C\n#B93:*,41n54,12e30,0he00,0');
		expect(a.records[0].birth).toBe(b.records[0].birth);
		expect(a.records[0].birth).toMatch(/^-0?100-07-12 /);
	});
});

describe('CSV / QCK 的经纬度与时区规整', ()=>{
	test('十进制经纬度换成罗盘串并带十进制;罗盘串照收', ()=>{
		const r = parseCsvCharts('张三,男,1990-01-01 08:00,+08:00,31.25,121.5,上海\n李四,女,1990-01-01 08:00,+08:00,39n54,116e23,北京');
		expect(r.errors).toEqual([]);
		expect(r.records[0]).toMatchObject({ lat: '31n15', lon: '121e30', gpsLat: 31.25, gpsLon: 121.5 });
		expect(r.records[1]).toMatchObject({ lat: '39n54', lon: '116e23', gpsLat: 39.9 });
		const w = parseCsvCharts('A,,1990-01-01 08:00,-05:00,-33.5,-70.75,');
		expect(w.records[0]).toMatchObject({ lat: '33s30', lon: '70w45', gpsLat: -33.5, gpsLon: -70.75 });
	});
	test('认不出 / 超范围 / 只给一项的经纬度报错跳过,不把坏串存进去', ()=>{
		const r = parseCsvCharts("A,,1990-01-01 08:00,+08:00,31°14'N,121e28,\nB,,1990-01-01 08:00,+08:00,95.0,10,\nC,,1990-01-01 08:00,+08:00,31n14,,\nD,,1990-01-01 08:00,+08:00,,,");
		expect(r.records.map((x)=>x.name)).toEqual(['D']);
		expect(r.errors).toHaveLength(3);
	});
	test('CSV 时区与 QCK 同一规整:+0800 / UTC+8 / GMT-5 都认,认不出的报错', ()=>{
		const r = parseCsvCharts('A,,1990-01-01 08:00,+0800,,,\nB,,1990-01-01 08:00,UTC+8,,,\nC,,1990-01-01 08:00,GMT-5,,,\nD,,1990-01-01 08:00,Beijing,,,');
		expect(r.records.map((x)=>x.zone)).toEqual(['+08:00', '+08:00', '-05:00']);
		expect(r.errors).toHaveLength(1);
		expect(r.errors[0]).toMatch(/时区/);
	});
	test('带秒的地方平时原样收(自家导出的 CSV 导得回去);UTC / GMT / Z = +00:00;超范围不收;没有公元 0 年', ()=>{
		const r = parseCsvCharts('A,,1890-01-01 08:00,+00:09:21,,,\nB,,1990-01-01 08:00,UTC,,,\nC,,1990-01-01 08:00,Z,,,\nD,,1990-01-01 08:00,+25:00,,,\nE,,1990-01-01 08:00,+08:75,,,\nF,,0-01-01 08:00,+08:00,,,');
		expect(r.records.map((x)=>x.zone)).toEqual(['+00:09:21', '+00:00', '+00:00']);
		expect(r.errors).toHaveLength(3);
	});
	test('QCK 报错行号按文件原始行(空行与注释行不挤掉行号)', ()=>{
		const r = parseQckCharts('# 注释\n\nJohn;15.03.1985;14:30;GMT+1;Berlin;52.5;13.4\nBad;xx;yy');
		expect(r.errors[0]).toMatch(/^第 4 行/);
	});
	test('QCK 十进制坐标同样规整', ()=>{
		const r = parseQckCharts('John;15.03.1985;14:30;GMT+1;Berlin;52.5;13.4');
		expect(r.records[0]).toMatchObject({ zone: '+01:00', lat: '52n30', lon: '13e24', gpsLat: 52.5 });
	});
});

describe('外来格式:日期与时间不存在 / 写了认不出就报错,不悄悄换成另一天 / 另一时刻', ()=>{
	const { parseAafCharts, parseQckCharts } = require('../interchangeFormats');
	test('AAF 正式写法:31.4. / 29.2.2001 / 13 月不「进位」成别的日子;1582-10-10 不带后缀是改历缺掉的日子', ()=>{
		const b = '\n#B93:*,51n30,0w07,0he00,0\n';
		['31.4.1990', '29.2.2001', '1.13.1990', '10.10.1582'].forEach((d)=>{
			const r = parseAafCharts(`#A93:X,Y,m,${d},12:00,P,C${b}`);
			expect([d, r.records]).toEqual([d, []]);
			expect(r.errors[0]).toMatch(/无法解析/);
		});
		expect(parseAafCharts(`#A93:X,Y,m,29.2.2000,12:00,P,C${b}`).records[0].birth).toBe('2000-02-29 12:00:00');
		expect(parseAafCharts(`#A93:X,Y,m,10.10.1582j,12:00,P,C${b}`).records).toHaveLength(1);   // 写明儒略历:这天存在
	});
	test('AAF 没有儒略日时按第五栏的夏令时小时数修正时区；认不出的夏令时栏整条报错', ()=>{
		expect(parseAafCharts('#A93:Doe,Jo,m,6.7.1994,11:47,X,Y\n#B93:*,37n23,122w05,8hw00,1').records[0].zone).toBe('-07:00');
		expect(parseAafCharts('#A93:Doe,Jo,m,6.1.1994,11:47,X,Y\n#B93:*,37n23,122w05,8hw00,0').records[0].zone).toBe('-08:00');
		const bad = parseAafCharts('#A93:Doe,Jo,m,6.7.1994,11:47,X,Y\n#B93:*,37n23,122w05,8hw00,DST');
		expect(bad.records).toEqual([]);
		expect(bad.errors[0]).toMatch(/夏令时/);
	});
	test('AAF 由儒略日算出的时区带秒(地方平时);离整分钟 1 秒内的按整分钟', ()=>{
		expect(parseAafCharts('#A93:Paris,LMT,m,1.1.1890,12:00,Paris,FR\n#B93:2411368.993507,48n52,2e20,0he09,0').records[0].zone).toBe('+00:09:21');
		// 儒略日小数位少(4 位约 8.6 秒、3 位约 86 秒):精度以内与时区栏一致就用时区栏的整分钟,不凭空多出秒
		expect(parseAafCharts('#A93:X,Y,m,6.1.1994,11:47:30,P,C\n#B93:2449359.3247,37n23,122w05,8hw00,0').records[0].zone).toBe('-08:00');
		expect(parseAafCharts('#A93:X,Y,m,6.1.1994,11:47,P,C\n#B93:2449359.324,37n23,122w05,8hw00,0').records[0].zone).toBe('-08:00');
		expect(parseAafCharts('#A93:Paris,Whole,m,1.1.1890,12:00,Paris,FR\n#B93:2411368.958333,48n52,2e20,1he00,0').records[0].zone).toBe('+01:00');
	});
	test('AAF 的 #B93 经纬与其他格式同一道闸:分不小于 60 / 超界的整条跳过', ()=>{
		const r = parseAafCharts('#A93:Bad,Coord,m,6.1.1994,11:47,X,Y\n#B93:2449359.32431,37n75,122w05,8hw00,0\n#A93:Far,East,m,6.1.1994,11:47,X,Y\n#B93:2449359.32431,37n23,190e00,8hw00,0');
		expect(r.records).toEqual([]);
		expect(r.errors).toEqual(['第 1 行：经纬度写法认不出，跳过', '第 3 行：经纬度写法认不出，跳过']);
	});
	test('QCK 时间:12 小时制 AM / PM 换成 24 小时制;14h30 这类认不出的报错,不悄悄当 12:00', ()=>{
		const r = parseQckCharts('Jane;12/25/1990;2:30 PM;-5;NYC;40n43;74w00\nJo;12/25/1990;12:00 AM;-5;NYC;40n43;74w00\nKi;12/25/1990;14h30;-5;NYC;40n43;74w00\nLu;12/25/1990;;-5;NYC;40n43;74w00');
		expect(r.records.map((x)=>x.birth)).toEqual(['1990-12-25 14:30:00', '1990-12-25 00:00:00', '1990-12-25 12:00:00']);
		expect(r.errors).toEqual(['第 3 行：时间写法认不出(应为 14:30 或 2:30 PM)，跳过']);
	});
	test('早先的 AAF 单行写法:写了却认不出的时区报错跳过,不当世界时收', ()=>{
		const r = parseAafCharts('#A93:Zhang,San,1990-01-01,08:00,CST,Beijing,39n54,116e23');
		expect(r.records).toEqual([]);
		expect(r.errors[0]).toMatch(/时区/);
	});
});


describe('没写时区的行:照收,记下哪几行、按哪个时区算', ()=>{
	const { noZoneSentences, toastRecordImport } = require('../recordStoreNotice');
	test('CSV / QCK 按 +08:00,AAF 单行写法按 +00:00;写了时区的不列', ()=>{
		const csv = parseCsvCharts('姓名,性别,生辰,时区,纬度,经度,地点\n甲,男,1990-01-01 08:00,,,,\n乙,女,1991-02-02 09:00,+09:00,,,\n丙,,1992-03-03 10:00,,,,');
		expect(csv.records.map((r)=>r.zone)).toEqual(['+08:00', '+09:00', '+08:00']);
		expect(csv.noZone).toEqual([{ line: 2, name: '甲', zone: '+08:00' }, { line: 4, name: '丙', zone: '+08:00' }]);
		const qck = parseQckCharts('甲;01.02.1990;10:00\n乙;01.02.1990;10:00;+01:00');
		expect(qck.noZone).toEqual([{ line: 1, name: '甲', zone: '+08:00' }]);
		const { parseAafCharts } = require('../interchangeFormats');
		const aaf = parseAafCharts('#A93:Li,Ming,01.02.1990,10:00,,Beijing,39n54,116e23');
		expect(aaf.records[0].zone).toBe('+00:00');
		expect(aaf.noZone).toEqual([{ line: 1, name: 'Li Ming', zone: '+00:00' }]);
	});
	test('说法:列出行号与姓名;全都没写就一句话;多于八行只列前八', ()=>{
		const row = (n)=>({ line: n + 1, name: `人${n}`, zone: '+08:00' });
		expect(noZoneSentences([row(1), row(3)], 5)).toEqual(['文件里 2 条没有写时区，按 +08:00 算。', '行号与姓名：2 人1 / 4 人3。']);
		expect(noZoneSentences([row(1), row(2)], 2)).toEqual(['文件里都没有写时区，一律按 +08:00 算。']);
		expect(noZoneSentences(Array.from({ length: 9 }, (_, i)=>row(i)), 20)[1]).toMatch(/8 人7 等。$/);
		expect(noZoneSentences([], 3)).toEqual([]);
		expect(noZoneSentences(undefined, 3)).toEqual([]);
	});
	test('导入结果的提示带上这几句,并多留一会儿;没有这种行时照旧', ()=>{
		const calls = [];
		const api = { success: (...a)=>calls.push(a), warning: (...a)=>calls.push(a), error: ()=>{} };
		toastRecordImport(api, 'chart', { imported: 2 }, { notes: noZoneSentences([{ line: 2, name: '甲', zone: '+08:00' }], 2) });
		expect(JSON.stringify(calls[0][0])).toContain('文件里 1 条没有写时区');
		expect(calls[0][1]).toBe(10);
		toastRecordImport(api, 'chart', { imported: 2 });
		expect(calls[1]).toHaveLength(1);
	});
});

describe('同一个人两种字形各来一次', ()=>{
	const { importLocalChartsBackup, previewLocalChartsBackup, listLocalCharts, __resetLocalChartsForTests } = require('../localcharts');
	const { findDuplicateGroups } = require('../recordRelations');
	const env = (charts)=>({ format: 'horosa-local-charts', version: 1, charts });
	beforeEach(()=>{ window.localStorage.clear(); if(__resetLocalChartsForTests){ __resetLocalChartsForTests(); } });
	test('🔴 简体在库、繁体再导入:跳过、只留一条,存着的字不改;预览与结果一致', ()=>{
		importLocalChartsBackup(env([{ name: '张伟国', birth: '1990-01-01 08:00:00', zone: '+08:00' }]));
		const again = env([{ name: '張偉國', birth: '1990-01-01 08:00:00', zone: '+08:00' }]);
		expect(previewLocalChartsBackup(again)).toMatchObject({ adds: 0, dupSkips: 1 });
		expect(importLocalChartsBackup(again)).toMatchObject({ imported: 0, dupSkipped: 1 });
		expect(listLocalCharts().map((r)=>r.name)).toEqual(['张伟国']);
	});
	test('先繁后简同样认得出,留下的是先存的繁体;查重页也把两种字形归成一组', ()=>{
		importLocalChartsBackup(env([{ name: '張偉國', birth: '1990-01-01 08:00:00', zone: '+08:00' }]));
		importLocalChartsBackup(env([{ name: '张伟国', birth: '1990-01-01 08:00:00', zone: '+08:00' }]));
		expect(listLocalCharts().map((r)=>r.name)).toEqual(['張偉國']);
		const g = findDuplicateGroups([{ cid: 'a', name: '張偉國', birth: '1990-01-01 08:00:00' }, { cid: 'b', name: '张伟国', birth: '1990-01-01 08:00:00' }, { cid: 'c', name: '李四', birth: '1990-01-01 08:00:00' }]);
		expect(g.map((x)=>x.map((r)=>r.cid))).toEqual([['a', 'b']]);
	});
});
