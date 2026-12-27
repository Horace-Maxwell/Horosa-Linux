// 命盘 / 事盘的表格在别的系统、别的语言、别的表格软件里走一圈再导回来,一样不丢。
import { TextDecoder as NodeTextDecoder } from 'util';
import { decodeTextSmart, readTextFile } from '../decodeText';
import { parseCsvCharts, recordsToMarkdown } from '../interchangeFormats';
import { recordsToCsv } from '../recordExportLite';
import { convertLatToStr, convertLonToStr } from '../aiTools/normalize/geoCompass';
import * as scriptMode from '../scriptMode';

const hex = (s)=>new Uint8Array(s.match(/../g).map((x)=>parseInt(x, 16)));
beforeAll(()=>{ global.TextDecoder = NodeTextDecoder; });
afterEach(()=>jest.restoreAllMocks());

// 三份都是各地 Windows 表格软件「另存为 CSV」的字节
const GBK = 'd0d5c3fb2cd0d4b1f02cc9fab3bd0ad5c5c8fd2cc4d02c313939302d30352d31382031303a30300ac0eed0a1baec2cc5ae2c313938382d30342d32352030333a32300a';
const BIG5 = 'a96da6572ca9caa74f2ca5cda8b00ab169a4542ca86b2c313939302d30352d31382031303a30300aa7f5a470acf52ca46b2c313938382d30342d32352030333a32300a';
const SJIS = '8e8196bc2c90ab95ca2c90b6944e8c8e93fa0a8e52936391be98592c926a90ab2c313939302d30352d31382031303a30300a8db293a182b382ad82e72c8f9790ab2c313938382d30342d32352030333a32300a';

describe('文件编码', ()=>{
	test.each([['gb18030', GBK, '张三', '李小红'], ['big5', BIG5, '張三', '李小紅'], ['shift_jis', SJIS, '山田太郎', '佐藤さくら']])('%s 的表格认得出、导得进', (enc, bytes, a, b)=>{
		const d = decodeTextSmart(hex(bytes));
		expect(d.encoding).toBe(enc);
		const { records, errors } = parseCsvCharts(d.text);
		expect(errors).toEqual([]);
		expect(records.map((r)=>[r.name, r.gender, r.birth])).toEqual([[a, 1, '1990-05-18 10:00:00'], [b, 0, '1988-04-25 03:20:00']]);
	});
	// 日文界面导出、在简体电脑上另存;西欧、中欧的表格软件存的(两种编码里带符号的字母都是一个字节)
	const B64 = {
		gbJa: 'w/vHsCzQ1IRlLLP2yfrI1ZVyLKW/paSl4KW+qWCl8yyz9sn6tdgspeGl4g0Kyb3M78yrwMksxNAsMTk5MC0wNS0xOCAxMDowMDowMCwrMDk6MDAspLWkpKS/pN4sysvKwqTOz+DVhA0KwO7QobrsLMWuLDE5OTEtMDItMDMgMDg6MDA6MDAsKzA4OjAwLMnPuqMsDQo=',
		west: 'TmFtZTtCaXJ0aCBUaW1lO1RpbWUgWm9uZTtQbGFjZQ0KTfxsbGVyOzE5OTAtMDUtMTggMTA6MDA7KzAxOjAwO038bmNoZW4NCkpvc+kgTvrxZXo7MTk5MS0wMi0wMyAwODowMDsrMDE6MDA7TeFsYWdhDQo=',
		mid: 'TmFtZTtCaXJ0aCBUaW1lO1RpbWUgWm9uZTtQbGFjZQ0Ko3VrYXN6IK9hazsxOTkwLTA1LTE4IDEwOjAwOyswMTowMDuj82SfDQo=',
	};
	test.each([['gbJa', 'gb18030', ['山田太郎', '李小红'], 'さいたま'], ['west', 'windows-1252', ['Müller', 'José Núñez'], 'München'], ['mid', 'windows-1250', ['Łukasz Żak'], 'Łódź']])('%s → %s,名字与地名一字不坏', (k, enc, names, place)=>{
		const d = decodeTextSmart(new Uint8Array(Buffer.from(B64[k], 'base64')));
		expect(d.encoding).toBe(enc);
		const { records, errors } = parseCsvCharts(d.text);
		expect(errors).toEqual([]);
		expect(records.map((r)=>r.name)).toEqual(names);
		expect(records[0].pos).toBe(place);
	});
	// 简体电脑上另存、外国人名为主、中文只有几个字:带变音的拉丁字母在 GB18030 里是双字节或四字节,从前被认成 Big5(「J邦rgen」)
	test.each([
		['bmFtZSxiaXJ0aCxub3RlCkqouXJnZW4gTai5bGxlciwxOTkwLTAxLTAxIDA4OjAwLLG416LSu8z1Ckpvc6imIEdhcmOoqmEsMTk4NS0wNS0wNSAxMjowMCzF89PRCg==', 'gb18030', ['Jürgen Müller', '备注一条', 'José García', '朋友']],
		['0NXD+yyz9sn6CkqouXJnZW4sMTk5MC0wMS0wMQpab4EwijUsMTk5MS0wMi0wMwqBMIo5YW5kqLIsMTk5MS0wMi0wMwo=', 'gb18030', ['姓名,出生', 'Jürgen', 'Zoë', 'ñandú']],
		['bmFtZSxub3RlClBldGVyIExlZSyzxrX5pECx+ApNYXJ5IFdvbmcsqkKkzQo=', 'big5', ['Peter Lee', '備註一條', '朋友']],
	])('🔴 拉丁字母为主的表格:%#', (b64, enc, words)=>{
		const d = decodeTextSmart(new Uint8Array(Buffer.from(b64, 'base64')));
		expect(d.encoding).toBe(enc);
		words.forEach((w)=>expect(d.text).toContain(w));
	});
	test('UTF-8 文件只坏了结尾一个字节:照样按 UTF-8 读', ()=>{
		const d = decodeTextSmart(Buffer.concat([Buffer.from('姓名,性别,生辰\n张三,男,1990-05-18 10:00\n李'), Buffer.from([0xE5, 0xB0])]));
		expect(d.encoding).toBe('utf-8');
		expect(parseCsvCharts(d.text).records[0].name).toBe('张三');
	});
	test('只有几个字的 GB18030:有些字恰好也是合法的 UTF-8,照样按 GB18030 读', ()=>{
		// 袁英,1977-12-08 15:11,女,青岛
		const r = decodeTextSmart(hex('d4acd3a22c313937372d31322d30382031353a31312cc5ae2cc7e0b5ba'));
		expect([r.text, r.encoding]).toEqual(['袁英,1977-12-08 15:11,女,青岛', 'gb18030']);
	});
	test('UTF-8 与 UTF-16(「Unicode 文本」,制表符分隔)照旧', ()=>{
		expect(decodeTextSmart(Buffer.from('姓名,张三')).encoding).toBe('utf-8');
		const u16 = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('姓名\t性别\t生辰\n张三\t男\t1990-05-18 10:00', 'utf16le')]);
		expect(parseCsvCharts(decodeTextSmart(u16).text).records[0]).toMatchObject({ name: '张三', gender: 1, birth: '1990-05-18 10:00:00' });
	});
	test('readTextFile 把文件交成文字', (done)=>{
		readTextFile(new Blob([hex(GBK)]), (text)=>{ expect(text.split('\n')[1]).toBe('张三,男,1990-05-18 10:00'); done(); });
	});
});

const REC = { name: '甲', gender: 1, birth: '1990-05-18 10:00:00', zone: '+08:00', lat: '39n54', lon: '116e23', pos: '北京', group: JSON.stringify(['家人', '名人']), memo: '第一行\n第二行', rodden: 'AA', sourceNote: '出生证' };

describe('四种界面互通', ()=>{
	test.each([['hans', '姓名,性别,生辰'], ['hant', '姓名,性別,生辰'], ['en', 'Name,Gender,Birth Time'], ['ja', '氏名,性別,生年月日時']])('%s 界面导出的表格,列名是这种语言的,导回一字不差', (mode, head)=>{
		jest.spyOn(scriptMode, 'currentScriptMode').mockReturnValue(mode);
		const csv = recordsToCsv([REC, { ...REC, name: '乙', gender: 0 }, { ...REC, name: '丙', gender: -1 }], 'chart');
		expect(csv.slice(1).startsWith(head)).toBe(true);
		const back = parseCsvCharts(csv);
		expect(back.errors).toEqual([]);
		expect(back.records.map((r)=>r.gender)).toEqual([1, 0, -1]);
		expect(back.records[0]).toMatchObject(REC);
		// 事盘的表格拿来当命盘导:四种列名都认得出、不收
		const cases = recordsToCsv([{ event: '问事', caseType: 'liureng', divTime: '2020-01-01 10:00:00', zone: '+08:00' }], 'case');
		expect(parseCsvCharts(cases).records).toEqual([]);
	});
	test('英文界面的档案:栏目名英文、人写的字不动', ()=>{
		jest.spyOn(scriptMode, 'currentScriptMode').mockReturnValue('en');
		const md = recordsToMarkdown([REC], 'chart');
		expect(md).toContain('# Chart Records');
		expect(md).toContain('- Birth Time: 1990-05-18 10:00:00 (+08:00) · Male');
		expect(md).toContain('- Labels: 家人, 名人');
		expect(md).toContain('> 第一行\n> 第二行');
	});
});

describe('表格软件打开再另存', ()=>{
	const one = (birth, zone)=>{ const r = parseCsvCharts(`姓名,生辰,时区\n甲,"${birth}",${zone || ''}`); return r.records.length ? r.records[0] : r.errors[0]; };
	test('经纬度写十进制度(116e23 会被当成科学记数),每一分都换得回原来的存档串', ()=>{
		expect(recordsToCsv([REC], 'chart')).toContain(',39.9,116.383333,');
		for(let m = 0; m < 60; m++){
			const mm = `${m}`.padStart(2, '0');
			[['n', 'e'], ['s', 'w']].forEach(([ns, ew])=>{
				const rec = { ...REC, lat: `31${ns}${mm}`, lon: `121${ew}${mm}` };
				expect(parseCsvCharts(recordsToCsv([rec], 'chart')).records[0]).toMatchObject({ lat: rec.lat, lon: rec.lon });
			});
		}
		// 存档里有更细的坐标就写细的;对不上存档串的不用
		const fine = { ...REC, lat: convertLatToStr(39.9042), lon: convertLonToStr(116.4074), gpsLat: 39.9042, gpsLon: 116.4074 };
		expect(recordsToCsv([fine], 'chart')).toContain(',39.9042,116.4074,');
		expect(recordsToCsv([{ ...REC, gpsLat: 10, gpsLon: 20 }], 'chart')).toContain(',39.9,116.383333,');
		expect(parseCsvCharts('姓名,生辰,纬度,经度\n甲,1990-05-18 10:00,39n54,1.16E+25').errors[0]).toMatch(/经纬度/);
	});
	test('重排过的日期都认:年在前、年月日、上下午、日月年', ()=>{
		expect(one('1990/5/18 8:00').birth).toBe('1990-05-18 08:00:00');
		expect(one('1990年5月18日 下午 3:20').birth).toBe('1990-05-18 15:20:00');
		expect(one('5/18/1990 8:05 PM').birth).toBe('1990-05-18 20:05:00');
		expect(one('18/05/1990 08:00:09').birth).toBe('1990-05-18 08:00:09');
		expect(one('06.05.1990 08:00').birth).toBe('1990-05-06 08:00:00');
		expect(one('1990/5/18')).toMatchObject({ birth: '1990-05-18 12:00:00', rodden: 'X' });
		expect(one('1/2/03 08:00')).toMatch(/生辰/);            // 两位年不猜
	});
	test('月日分不清的看整列;整列也分不清就如实说、不猜', ()=>{
		const csv = (list)=>parseCsvCharts(`姓名,生辰\n${list.map((d, i)=>`人${i},${d} 08:00`).join('\n')}`);
		expect(csv(['5/6/1990', '5/18/1990']).records.map((r)=>r.birth)).toEqual(['1990-05-06 08:00:00', '1990-05-18 08:00:00']);
		expect(csv(['5/6/1990', '18/5/1990']).records.map((r)=>r.birth)).toEqual(['1990-06-05 08:00:00', '1990-05-18 08:00:00']);
		const unsure = csv(['5/6/1990', '7/7/1990']);
		expect(unsure.records.map((r)=>r.birth)).toEqual(['1990-07-07 08:00:00']);
		expect(unsure.errors).toEqual(['第 2 行：生辰分不清哪个是月、哪个是日，请写成 YYYY-MM-DD，跳过']);
	});
	test('时区格被当成时刻的也认回来', ()=>{
		expect(one('1990-05-18 10:00', '8:00').zone).toBe('+08:00');
		expect(one('1990-05-18 10:00', '-0.208333333').zone).toBe('-05:00');
		expect(one('1990-05-18 10:00', '-0.229166667').zone).toBe('-05:30');
	});
	test('负时区被换成一天的几分之几:整点、半点、带秒的地方平时都认回来', ()=>{
		const zoneOf = (z)=>{ const r = parseCsvCharts(`Name,Birth Time,Time Zone\nA,1990-05-18 10:00,${/,/.test(z) ? `"${z}"` : z}`); expect(r.errors).toEqual([]); return r.records[0].zone; };
		expect(['-0.25', '-0.5', '-.25', '-0.208333333', '-0,208333333', '-0.2083', '-0.243472222', '-0.2055787037', '0.333333333', '-0.145833333'].map(zoneOf))
			.toEqual(['-06:00', '-12:00', '-06:00', '-05:00', '-05:00', '-05:00', '-05:50:36', '-04:56:02', '+08:00', '-03:30']);
	});
	test('经纬度的小数点写成逗号', ()=>{
		const { records, errors } = parseCsvCharts('Name;Birth Time;Time Zone;Latitude;Longitude;Place\nAnna;18.05.1990 10:00;01:00;48,2;16,366667;Wien');
		expect(errors).toEqual([]);
		expect(records[0]).toMatchObject({ name: 'Anna', birth: '1990-05-18 10:00:00', zone: '+01:00', lat: '48n12', lon: '16e22' });
	});
	test('分号分隔(欧洲各地的表格软件)', ()=>{
		expect(parseCsvCharts('Name;Birth Time;Place\nAnna;18.05.1990 10:00;"Wien; Österreich"').records[0]).toMatchObject({ name: 'Anna', birth: '1990-05-18 10:00:00', pos: 'Wien; Österreich' });
	});
});
