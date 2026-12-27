// 玄学史记录进界面前:叙述栏里夹在汉字中间的半角标点换成中文标点;要拿原值回去查的几栏不动
import { tidyRecords } from '../xuanshi';
import * as dates from '../../components/xuanshi/xuanshiDate';

describe('玄学史记录的标点', ()=>{
	it('叙述栏换,id / 检索词 / 术数名 / 英文与数字之间不换;嵌套照走', ()=>{
		const r = tidyRecords({ items: [{ event_id: 'a;b', techniques: '卜猎;贤臣发现', outcome: '惊坠水几死;钟瑜因相言中', trigger: '见 12:30;then', detail: { action: '犯;守' } }], total: 1 });
		expect(r.items[0]).toEqual({ event_id: 'a;b', techniques: '卜猎;贤臣发现', outcome: '惊坠水几死；钟瑜因相言中', trigger: '见 12:30;then', detail: { action: '犯；守' } });
	});
	it('连着几处都换得到;空值与非对象原样', ()=>{
		expect(tidyRecords({ operators: '王;李;张' }).operators).toBe('王；李；张');
		expect([tidyRecords(null), tidyRecords('甲;乙'), tidyRecords(undefined)]).toEqual([null, '甲;乙', undefined]);
	});
	it('换过标点的名单仍拆得开(同案人物按它计数)', ()=>{
		const split = Object.values(dates).filter((f)=>typeof f === 'function').map((f)=>{ try{ return f('武王；太公'); }catch(e){ return null; } }).find((x)=>Array.isArray(x) && x.length === 2);
		expect(split).toEqual(['武王', '太公']);
	});
});
