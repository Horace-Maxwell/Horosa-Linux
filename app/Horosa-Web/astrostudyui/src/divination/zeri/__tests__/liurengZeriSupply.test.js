// 六壬择日的供数:月将跟太阳走、旺相休囚死 / 太岁神煞 / 当日节气 / 行年都要送到小局判定里。
// 少送一样,那几局就永远不命中,「全不命中」却永远成立 —— 用的人看不出来。
import fs from 'fs';
import path from 'path';
import { Solar } from 'lunar-javascript';
import { buildLrChartLite, yueJiangAt, termOfCivilDay, seasonStateOf, LR_ZHI12 } from '../liurengLocal';
import { computeLiurengScanPan, evaluateLiurengTree, scanLiureng } from '../liurengZeriScanEngine';

const BJ = { zone: '+08:00', gpsLat: 39.9, gpsLon: 116.4, lat: '39n54', lon: '116e24' };
const URUMQI = { zone: '+08:00', gpsLat: 43.8, gpsLon: 87.6, lat: '43n48', lon: '87e36' };
const leaf = (values, mode)=>({ type: 'xiaoju_hit', params: { mode: mode || 'with', values } });
const hit = (date, time, values, extra, geo)=>{
	const pan = { ...computeLiurengScanPan(geo || BJ, {}, date, time), ...(extra || {}) };
	return evaluateLiurengTree(leaf(values), pan).pass;
};

describe('月将换在太阳进宫的那一刻', ()=>{
	const yue = (geo, date, time, options)=>buildLrChartLite(geo, options || {}, date, time).yue;
	it('冬至 2026-12-22 04:50:15:早几秒是寅、晚几秒是丑,在哪个城市都一样', ()=>{
		[BJ, URUMQI].forEach((geo)=>{
			expect(yue(geo, '2026-12-22', '04:50:05')).toBe('寅');
			expect(yue(geo, '2026-12-22', '04:50:25')).toBe('丑');
		});
	});
	it('节气换将:小寒 2027-01-05 22:09:58 换子', ()=>{
		[BJ, URUMQI].forEach((geo)=>{
			expect(yue(geo, '2027-01-05', '22:09:48', { yueMode: 'jieqi' })).toBe('丑');
			expect(yue(geo, '2027-01-05', '22:10:08', { yueMode: 'jieqi' })).toBe('子');
			expect(yue(geo, '2027-01-05', '22:10:08')).toBe('丑');
		});
	});
	it('扫描给出的「月将 = 丑」从冬至那一刻起头', async ()=>{
		const res = await scanLiureng({ cfg: { startDate: '2026-12-22', startTime: '00:00', endDate: '2026-12-22', endTime: '12:00' }, geoParams: URUMQI, options: {}, tree: { type: 'all', conditions: [{ type: 'yue_jiang_is', params: { values: ['丑'] } }] } });
		const first = `${res.intervals[0].start}`;
		expect(first >= '2026-12-22 04:50:10' && first <= '2026-12-22 04:50:30').toBe(true);
	});
	it('十二宫各对各的将', ()=>{
		const at = (y, m, d)=>yueJiangAt(Date.UTC(y, m - 1, d, 12));
		expect([[2026, 4, 5], [2026, 5, 5], [2026, 6, 5], [2026, 7, 5], [2026, 8, 5], [2026, 9, 5], [2026, 10, 5], [2026, 11, 5], [2026, 12, 5], [2027, 1, 5], [2027, 2, 5], [2027, 3, 5]].map((x)=>at(...x)).join(''))
			.toBe('戌酉申未午巳辰卯寅丑子亥');
	});
});

describe('要日干长生的一局', ()=>{
	it('天狱:两个月里每两小时看一次,与「斗罡加日干长生、初传衰弱」逐刻相同,而且真的有', ()=>{
		let n = 0;
		for(let i = 0; i < 60; i++){
			const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
			for(let h = 1; h < 24; h += 2){
				const time = `${`${h}`.padStart(2, '0')}:30`;
				if(hit(date, time, ['tianyu'])){
					n += 1;
					const pan = computeLiurengScanPan(BJ, {}, date, time);
					const birth = `${pan.lrGods.godsGan['长生(水土同)']}`.slice(-1);
					expect(pan.layout.upZi[LR_ZHI12.indexOf(birth)]).toBe('辰');
				}
			}
		}
		expect(n).toBeGreaterThan(20);
	});
});

describe('当日节气', ()=>{
	it('2026 全年:交节那天给出节气名,其余日子为空(与历书逐日对)', ()=>{
		const wrong = [];
		for(let i = 0; i < 365; i++){
			const d = new Date(Date.UTC(2026, 0, 1 + i));
			const text = d.toISOString().slice(0, 10);
			const want = Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).getLunar().getJieQi() || '';
			if(termOfCivilDay(text, 8) !== want){ wrong.push(`${text}:${termOfCivilDay(text, 8)}≠${want}`); }
		}
		expect(wrong).toEqual([]);
	});
});

describe('旺相休囚死', ()=>{
	it('与计算服务那张表逐格相同', ()=>{
		const file = path.resolve(__dirname, '../../../../../astrostudysrv/astrostudycn/src/main/java/spacex/astrostudycn/helper/season.json');
		const table = JSON.parse(fs.readFileSync(file, 'utf8'));
		expect(Object.keys(table).length).toBe(60);
		LR_ZHI12.forEach((zhi)=>{
			['木', '火', '土', '金', '水'].forEach((el)=>{ expect(`${el}${zhi}${seasonStateOf(zhi)[el]}`).toBe(`${el}${zhi}${table[`${el}_${zhi}`]}`); });
		});
	});
});

describe('看旺衰、丧门、节气、行年的小局真的搜得到', ()=>{
	const sweep = (values, extra, days)=>{
		let n = 0;
		for(let i = 0; i < days; i++){
			const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
			for(let h = 0; h < 24; h += 2){ if(hit(date, `${String(h).padStart(2, '0')}:30:00`, values, extra)){ n += 1; } }
		}
		return n;
	};
	it('三光 2026-01-01 16:30;三个月里有三光、一年里有三阳', ()=>{
		expect(hit('2026-01-01', '16:30:00', ['sanguang'])).toBe(true);
		expect(sweep(['sanguang'], null, 90)).toBeGreaterThan(0);
		expect(sweep(['sanyang'], null, 365)).toBeGreaterThan(0);
	});
	it('丧门:2026-01-09 年支巳、丧门未、日支未', ()=>{
		expect(hit('2026-01-09', '12:30:00', ['sangmen'])).toBe(true);
		expect(hit('2026-01-10', '12:30:00', ['sangmen'])).toBe(false);
	});
	it('天祸只在四立那天;龙战要有行年', ()=>{
		const day = (date)=>[...Array(12)].some((_, i)=>hit(date, `${String(i * 2).padStart(2, '0')}:30:00`, ['tianhuo']));
		expect(['2026-02-04', '2026-05-05', '2026-08-07', '2026-11-07'].some(day)).toBe(true);
		expect(day('2026-02-10')).toBe(false);
		const natal = { _natal: { bornYear: 2000, male: true }, _candY: 2026 };   // 27 岁,行年辰
		const natalMao = { _natal: { bornYear: 2001, male: true }, _candY: 2026 };   // 26 岁,行年卯
		expect(sweep(['longzhan'], null, 60)).toBe(0);
		expect(sweep(['longzhan'], natal, 60)).toBe(0);
		expect(sweep(['longzhan'], natalMao, 60)).toBeGreaterThan(0);
	});
});
