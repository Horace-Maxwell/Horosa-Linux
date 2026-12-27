// 公元前的农历与四柱:朔日表、节气表用录下来的那几份(计算服务的原样回答),断的是拼装。
import DateTime from '../../components/comp/DateTime';
import { deriveNongliRemote } from '../divinationTimeDraft';

const TABLES = require('./__fixtures__/remoteNongli.json');
const asked = [];
const realFetch = [global.fetch, window.fetch];
beforeAll(()=>{
	const f = async (url, o)=>{ const key = `${`${url}`.split('/').pop()}|${o.body}`; asked.push(key); const t = JSON.stringify(TABLES[key] || { err: `没录这一份:${key}` }); return { ok: true, status: 200, headers: { get: ()=>'application/json' }, text: async ()=>t, clone(){ return this; } }; };
	global.fetch = f; window.fetch = f;
});
afterAll(()=>{ [global.fetch, window.fetch] = realFetch; });
const fields = (year, month, date, hour, minute, zone, lon)=>{
	const dt = new DateTime({ year, month, date, hour, minute, second: 0, ad: -1, zone });
	return { date: { value: dt.clone() }, time: { value: dt.clone() }, zone: { value: zone }, ad: { value: -1 }, lon: { value: lon }, lat: { value: '39n54' }, timeAlg: { value: 1 } };
};
const of = async (...a)=>{ const r = await deriveNongliRemote(fields(...a)); return r && [`${r.monthInt}/${r.dayInt}`, ['year', 'month', 'day', 'time'].map((k)=>r.bazi[k].ganzi).join(' ')]; };

test('🔴 年柱按这一轮的立春:十二月生的不落到上一年,一月生的仍是上一年', async ()=>{
	expect(await of(551, 12, 15, 10, 23, '+08:00', '120e00')).toEqual(['11/10', '庚戌 戊子 壬子 乙巳']);
	expect((await of(551, 1, 15, 10, 23, '+08:00', '120e00'))[1].slice(0, 2)).toBe('己酉');
	expect((await of(551, 3, 15, 10, 23, '+08:00', '120e00'))[1].slice(0, 2)).toBe('庚戌');
});
test('🔴 年底年初的日子接上相邻那一年的朔日表:数不出「三十一」以上的日,也不落空', async ()=>{
	expect((await of(2, 12, 28, 12, 0, '+08:00', '120e00'))[0]).toBe('11/2');
	expect((await of(200, 12, 28, 12, 0, '+08:00', '120e00'))[0]).toBe('11/4');
	expect((await of(4000, 1, 10, 12, 0, '+08:00', '120e00'))[0]).toBe('10/24');
});
test('🔴 国外的盘也按北京时间编的朔日表查,与页面上别处的农历同一天', async ()=>{
	expect((await of(385, 9, 9, 12, 0, '+01:00', '15e00'))[0]).toBe('8/7');
	expect(asked.filter((k)=>k.startsWith('nongli|')).every((k)=>k.includes('"zone":"+08:00"'))).toBe(true);
});
