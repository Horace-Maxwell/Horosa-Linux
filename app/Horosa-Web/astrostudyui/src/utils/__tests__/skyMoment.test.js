// 命盘 / 事盘 ⇄ 天文馆:交给天文馆的时刻、从天空起回来的盘,都不能动到原来那张命盘。
import DateTime from '../../components/comp/DateTime';
import { openSkyMoment, takeSkyMoment, subscribeSkyMoment, skyMomentOfCase, fieldsAtMoment } from '../skyMoment';

const dt = (text, zone)=>{ const d = new DateTime(); d.setZone(zone); d.parse(text, 'YYYY-MM-DD HH:mm:ss'); return d; };
const base = ()=>{
	const t = dt('1990-06-15 14:30:00', '+08:00');
	return { cid: { value: 'me', name: ['cid'] }, name: { value: '李雨晴', name: ['name'] }, ad: { value: 1, name: ['ad'] }, date: { value: t.clone(), name: ['date'] }, time: { value: t.clone(), name: ['time'] }, zone: { value: '+08:00', name: ['zone'] }, lon: { value: '116e24', name: ['lon'] }, lat: { value: '39n54', name: ['lat'] }, gpsLon: { value: 116.4, name: ['gpsLon'] }, gpsLat: { value: 39.9, name: ['gpsLat'] }, pos: { value: '北京', name: ['pos'] }, hsys: { value: 3, name: ['hsys'] } };
};

describe('天文馆 ⇄ 命盘 / 事盘', ()=>{
	it('事盘 → 那一刻:时刻地点取事盘的,其余设置沿用当前盘,当前盘的字段一个不改', ()=>{
		const b = base(), before = { cid: b.cid.value, pos: b.pos.value, at: b.date.value.format('YYYY-MM-DD HH:mm') };
		const m = skyMomentOfCase({ cid: 'k1', event: ' 出差 ', caseType: 'liuyao', divTime: '2026-11-03 21:20:00', zone: '+08:00', lon: '121e28', lat: '31n14', gpsLon: 121.47, gpsLat: 31.23, pos: '上海' }, b);
		expect(m).toMatchObject({ kind: 'case', cid: 'k1', name: '出差' });
		expect(m.fields.date.value.format('YYYY-MM-DD HH:mm')).toBe('2026-11-03 21:20');
		expect([m.fields.gpsLon.value, m.fields.gpsLat.value, m.fields.pos.value, m.fields.hsys.value]).toEqual([121.47, 31.23, '上海', 3]);
		expect({ cid: b.cid.value, pos: b.pos.value, at: b.date.value.format('YYYY-MM-DD HH:mm') }).toEqual(before);
	});

	it('没有起课时刻的事盘(姓名)不给', ()=>{
		expect(skyMomentOfCase({ cid: 'k2', event: '姓名', caseType: 'xingming', divTime: '' }, base())).toBe(null);
		expect(skyMomentOfCase(null, base())).toBe(null);
	});

	it('天空 → 新盘:是另一张盘(没有案号与名字),经纬度写法与全站一致,含南纬西经与不足一度', ()=>{
		const b = base(), f = fieldsAtMoment(b, { time: dt('2030-01-02 03:04:05', '-03:00'), lat: -0.12, lon: -43.2, place: '某地' });
		expect([f.cid.value, f.name.value, f.zone.value, f.pos.value]).toEqual([null, null, '-03:00', '某地']);
		expect([f.lat.value, f.lon.value]).toEqual(['0s07', '43w12']);
		expect([f.gpsLat.value, f.gpsLon.value, f.hsys.value]).toEqual([-0.12, -43.2, 3]);
		expect(f.time.value.format('YYYY-MM-DD HH:mm:ss')).toBe('2030-01-02 03:04:05');
		expect(f.date.value).not.toBe(f.time.value);
		expect(b.cid.value).toBe('me');
	});

	it('交接只交一次;开着的天文馆当场收到,没开的打开后再取', ()=>{
		const got = [], off = subscribeSkyMoment(()=>got.push(takeSkyMoment()));
		openSkyMoment({ name: '甲' });
		expect(got).toEqual([{ name: '甲' }]);
		expect(takeSkyMoment()).toBe(null);
		off();
		openSkyMoment({ name: '乙' });
		expect(takeSkyMoment()).toEqual({ name: '乙' });
		openSkyMoment(null);
		expect(takeSkyMoment()).toBe(null);
	});
});
