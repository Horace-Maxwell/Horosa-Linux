// 自定义恒星黄道:换了自定义槽、改了度数,派生盘与快照的记忆键都得跟着变(只写档名 'user' 会拿上一套度数的结果)。
import { ayanKeyPart, saveCustomAyanamsa } from '../customCalibreStores';
import { chartRequestKey } from '../../components/astro/AstroExtraCommon';
import { createAstroSnapshotSignature } from '../astroAiSnapshot/store';

const slots = (deg)=>saveCustomAyanamsa({ slots: [{ name: '甲', t0: 2415020.5, deg }], current: 0 });
const chart = (over)=>({ params: { birth: '1990-05-18 10:00:00', zone: '+08:00', lat: '39n54', lon: '116e23', hsys: 0, zodiacal: 1, ...over } });

beforeEach(()=>window.localStorage.clear());

it('岁差那一位:自定义档带历元与度数,其余档就是原值', ()=>{
	expect([ayanKeyPart('lahiri'), ayanKeyPart(''), ayanKeyPart(undefined), ayanKeyPart(null)]).toEqual(['lahiri', '', '', '']);
	slots(22.46);
	expect(ayanKeyPart('user')).toBe('user@2415020.5@22.46');
	expect(ayanKeyPart('user', (k)=>({ userAyanT0: 2451545, userAyanDeg: 24 }[k]))).toBe('user@2451545@24');   // 盘上自带的优先
	window.localStorage.clear();
	expect(ayanKeyPart('user')).toBe('user@@');
});

it('🔴 派生盘请求键:改了自定义度数 / 换了槽就不同;别的档不受自定义槽影响', ()=>{
	const a = chartRequestKey(chart({ siderealAyanamsa: 'user', userAyanT0: 2415020.5, userAyanDeg: 22.46 }));
	const b = chartRequestKey(chart({ siderealAyanamsa: 'user', userAyanT0: 2415020.5, userAyanDeg: 23 }));
	expect(a).not.toBe(b);
	slots(22.46); const c = chartRequestKey(chart({ siderealAyanamsa: 'user' })); slots(25);
	expect(chartRequestKey(chart({ siderealAyanamsa: 'user' }))).not.toBe(c);
	const l = chartRequestKey(chart({ siderealAyanamsa: 'lahiri' })); slots(26);
	expect(chartRequestKey(chart({ siderealAyanamsa: 'lahiri' }))).toBe(l);
	expect(l.split('|')[8]).toBe('lahiri');
});

it('🔴 快照签名第十位同理', ()=>{
	const sig = ()=>createAstroSnapshotSignature(chart({ siderealAyanamsa: 'user' }), {}, {}).split('|')[9];
	slots(22.46); const a = sig(); slots(23);
	expect(a).toBe('user@2415020.5@22.46'); expect(sig()).toBe('user@2415020.5@23');
});
