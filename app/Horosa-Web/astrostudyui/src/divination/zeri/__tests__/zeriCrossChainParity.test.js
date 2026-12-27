// 跨链一致性判别网 —— 用户实抓「搜索对不上盘」根治的永久资产。
// 病史:前端 EoT 教科书简式(dayOfYear 粒度,±1-2 分钟误差)vs 后端 swiss 精确 EoT,
// 2026-08-31 差 89 秒 → 六壬择日行 17:14 起而后端酉界 17:15:10,pick(60s 内缩)落
// 上一时辰盘=徽章元首课/主页与概览掩目课两课并存。修=NOAA/Meeus 高精度 EoT+lon 回退
// +pick 内缩 180s。本网钉死三件:EoT 天文精度、跨链时辰界、经度回退。
import { __testing__ } from '../../../utils/baziLunarLocal';
import { computeLiurengScanPan } from '../liurengZeriScanEngine';
const { readSource } = require('../../../utils/__tests__/helpers/sourceSet');   // 拆成子模块的大文件按「门面 + 子模块」全集读,其余文件原样读

const GEO_FULL = { zone: '+08:00', lon: '116e28', lat: '39n54', gpsLon: 116.46, gpsLat: 39.9 };
const timeZiOf = (geo, d, t)=>{
	const pan = computeLiurengScanPan(geo, {}, d, t);
	return ((pan && pan.fourColumns && pan.fourColumns.time) || {}).ganzi || '';
};

describe('EoT 高精度天文锚(NOAA/Meeus;简式回潮必红)', ()=>{
	const eotMin = (dateUtcMs)=>__testing__.equationOfTime(dateUtcMs);
	const ms = (iso)=>Date.parse(iso);
	it('🔴 病灶日锚:2026-08-31 EoT∈(−75,−5)s——年历≈−22s;旧简式 +29s(=89s 界差病灶)必红。\n\t    (后端 Δ=−910 反推 −60,与 NOAA −22 的 38s 残差=后端链附加项+双端秒截断,≤40s 由 pick 180s 内缩三重盖)', ()=>{
		const v = eotMin(ms('2026-08-31T09:00:00Z')) * 60;
		expect(v).toBeGreaterThan(-75);
		expect(v).toBeLessThan(-5);
	});
	it('天文年历四极值点(±25s 带):2/11 谷、5/14 峰、7/26 谷、11/3 峰', ()=>{
		const anchors = [
			['2026-02-11T04:00:00Z', -14.23],
			['2026-05-14T04:00:00Z', 3.65],
			['2026-07-26T04:00:00Z', -6.55],
			['2026-11-03T04:00:00Z', 16.45],
		];
		anchors.forEach(([iso, minutes])=>{
			const v = eotMin(ms(iso));
			expect(Math.abs(v - minutes)).toBeLessThan(25 / 60);
		});
	});
});

describe('跨链时辰界锚(判定链界=后端 swiss 界,分钟粒度)', ()=>{
	it('🔴 2026-08-31 北京申→酉界=17:15(后端真太阳 16:59:50@17:15:00 实测;修前判定链界在 17:14=用户事故)', ()=>{
		expect(timeZiOf(GEO_FULL, '2026-08-31', '17:14:00').charAt(1)).toBe('申');
		expect(timeZiOf(GEO_FULL, '2026-08-31', '17:15:00').charAt(1)).toBe('酉');
	});
	it('同日子时界(晚子时口径面不涉,验界推移一致性):23 时段时支=子', ()=>{
		expect(timeZiOf(GEO_FULL, '2026-08-31', '23:20:00').charAt(1)).toBe('子');
	});
});

describe('经度回退判别(lon 缺失不再静默退化钟表口径)', ()=>{
	it('🔴 仅 gpsLon:真太阳校正必须生效(17:05=申;回退被删则退化钟表口径判酉)', ()=>{
		expect(timeZiOf({ zone: '+08:00', gpsLon: 116.46, gpsLat: 39.9 }, '2026-08-31', '17:05:00').charAt(1)).toBe('申');
	});
	it('lon 与 gpsLon 双缺:校正跳过退化钟表(告警路径;17:05=酉=钟表界)', ()=>{
		expect(timeZiOf({ zone: '+08:00' }, '2026-08-31', '17:05:00').charAt(1)).toBe('酉');
	});
});

describe('紫微跨链:后端 RealSun 与前端均时差同一条算式', ()=>{
	// 紫微后端 = TimeZiAlg.RealSun(ZiWeiController 非 DirectTime 一律 RealSun)。三处实现(前端 / Java / Python)用同一张级数表、
	// 同一份数值对照(equationOfTime.test.js 与 Java RealSunTimeOffsetTest、Python test_equation_of_time.py 读同一份 fixture)。
	const fs = require('fs');
	const path = require('path');
	const JAVA = path.join(__dirname, '../../../../../astrostudysrv/astrostudy/src/main/java/spacex/astrostudy/model/RealSunTimeOffset.java');
	const PY = path.join(__dirname, '../../../../../astropy/astrostudy/jieqi/realsuntime.py');
	const JS = path.join(__dirname, '../../../utils/baziLunarLocal.js');
	const COEFS = ['36000.770053608', '0.000387933', '36000.76982779', '0.0003032028', '125.04452', '1934.136261', '23.4392911', '-54786.5', '18262.5'];
	it('🔴 三处同式:关键系数逐一在位,且都不是查表', ()=>{
		const texts = [fs.readFileSync(JAVA, 'utf8'), fs.readFileSync(PY, 'utf8'), readSource(JS)];   // 拆成子模块的大文件按「门面 + 子模块」全集读
		texts.forEach((text)=>{ COEFS.forEach((c)=>{ expect(text.indexOf(c)).toBeGreaterThan(-1); }); });
		expect(texts[0].indexOf('String[] days = new String[]')).toBe(-1);
		expect(texts[0].indexOf('int[] offsets = new int[]')).toBe(-1);
	});
	it('🔴 段首那一秒就是起盘时刻(不再往里缩几分钟):真太阳时下每一段的头、尾、以及紧挨着的外面一秒都对得上', async ()=>{
		const { scanBazi, computeBaziScanPan } = require('../baziZeriScanEngine');
		const geo = { zone: '+08:00', lon: '119e19', lat: '26n05', gpsLon: 119.3167, gpsLat: 26.0833, ad: 1 };
		const options = { timeAlg: 0, after23NewDay: 1, lateZiHourUseNextDay: 1, godKeyPos: 0 };
		const { compileBaziTree, newBaziLeaf } = require('../baziZeriConditionTypes');
		const tree = compileBaziTree({ kind: 'group', joiner: 'all', children: [{ ...newBaziLeaf('hour_ganzhi'), params: { values: ['辰'] } }] });
		const { intervals } = await scanBazi({ cfg: { startDate: '2026-12-23', startTime: '00:00', endDate: '2026-12-26', endTime: '23:59' }, geoParams: geo, options, tree });
		const zhi = (text, shift)=>{
			const t = new Date(Date.parse(`${text.replace(' ', 'T')}Z`) + (shift || 0) * 1000).toISOString();
			const g = computeBaziScanPan(geo, options, t.slice(0, 10), t.slice(11, 19)).four.time;
			return `${g.ganzi || g.ganZhi}`.slice(1);
		};
		expect(intervals.length).toBe(4);
		intervals.forEach((r)=>{
			expect(r.pick).toBe(r.start);
			expect([zhi(r.pick), zhi(r.pickEnd), zhi(r.start, -1), zhi(r.end)]).toEqual(['辰', '辰', '卯', '巳']);
		});
	});


});
