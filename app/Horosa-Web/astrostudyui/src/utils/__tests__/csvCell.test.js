import { csvQuote, csvText, fromCsvText } from '../csvCell';
import { recordsToCsv } from '../recordExportLite';
import { parseCsvCharts } from '../interchangeFormats';

test('像公式的文字格加单引号;数字、普通字、引号起头的字不动', ()=>{
	expect(csvText('=HYPERLINK("http://e.invalid","x")')).toBe('"\'=HYPERLINK(""http://e.invalid"",""x"")"');
	expect([csvText('@SUM(1)'), csvText('＋1'), csvText(-3.5), csvText('张三'), csvText("'甲"), csvText(null)]).toEqual(["'@SUM(1)", "'＋1", '-3.5', '张三', "'甲", '']);
	['=1', "'=1", "''-x", "'甲", '甲', '', '\t制表'].forEach((s)=>expect(fromCsvText(csvText(s).replace(/^"|"$/g, ''))).toBe(s));
	expect(csvQuote('+08:00')).toBe('+08:00');
});
test('🔴 命盘列表导出:别人起的公式名不会被当公式;时区与公元前生辰原样;导回一字不差', ()=>{
	const rec = { name: '=1+1', gender: 1, birth: '-0500-01-01 12:00:00', zone: '+08:00', lat: '31n14', lon: '121e28', pos: '-甲地', group: '["@标签"]', memo: '=HYPERLINK("a")\n第二行', rodden: 'A', sourceNote: '+出处' };
	const csv = recordsToCsv([rec], 'chart');
	expect(csv).toContain("'=1+1,男,-0500-01-01 12:00:00,+08:00,31.233333,121.466667,'-甲地,'@标签,\"'=HYPERLINK(\"\"a\"\")\n第二行\",A,'+出处");
	const back = parseCsvCharts(csv);
	expect(back.errors).toEqual([]);
	expect(back.records[0]).toMatchObject({ name: rec.name, birth: rec.birth, zone: rec.zone, pos: rec.pos, group: rec.group, memo: rec.memo, sourceNote: rec.sourceNote });
	expect(recordsToCsv([{ event: '=2', caseType: 'liureng', divTime: '2026-01-01 00:00:00', zone: '+08:00' }], 'case')).toContain("'=2,");
});
