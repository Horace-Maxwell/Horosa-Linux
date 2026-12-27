// 同一个人简体存过、又从繁体的文件导入:认得出是同一条;两边存着的字都不改。
import { foldName, sameName } from '../nameFold';
import { isExactDuplicate } from '../localRecordStore/backupIO';
import { findDuplicateGroups } from '../recordRelations';

const opt = { searchField: 'name' };
describe('跨简繁认同一个人', ()=>{
	test('名字折成同一字形再比:前后空白不算,空名谁也不等于谁', ()=>{
		expect(sameName('張偉', '张伟')).toBe(true);
		expect(sameName(' 劉麗華 ', '刘丽华')).toBe(true);
		expect(sameName('张伟', '张玮')).toBe(false);
		expect(sameName('', '')).toBe(false);
		expect(sameName(null, undefined)).toBe(false);
	});
	test('折错会成另一个名字的字不折', ()=>{
		expect(foldName('乾')).toBe('乾');
		expect(sameName('陳乾', '陈干')).toBe(false);
	});
	test('导入备份:同名同一分钟出生 = 重复,写法不同也算;差一分钟就是两个人', ()=>{
		const mine = { cid: 'a', name: '张伟', birth: '1990-05-18 10:00:00' };
		expect(isExactDuplicate(opt, { cid: 'b', name: '張偉', birth: '1990-05-18 10:00:30' }, mine)).toBe(true);
		expect(isExactDuplicate(opt, { cid: 'b', name: '張偉', birth: '1990-05-18 10:01:00' }, mine)).toBe(false);
	});
	test('查重分组:简繁两条归一组,存着的字原样', ()=>{
		const list = [{ cid: 'a', name: '张伟', birth: '1990-05-18 10:00:00' }, { cid: 'b', name: '張偉', birth: '1990-05-18 10:00:00' }, { cid: 'c', name: '李娜', birth: '1990-05-18 10:00:00' }];
		const g = findDuplicateGroups(list);
		expect(g.map((x)=>x.map((r)=>r.name))).toEqual([['张伟', '張偉']]);
	});
});
