// 出生晚于起课(没填出生时缺省就是此刻,翻看从前的时刻便会这样):不弹窗,不留上一课的行年,那一格写明缘由
import { resolveDisplayRunYear as lrResolve, birthAfterCast as lrLate } from '../main/birthRunYear';
import { resolveDisplayRunYear as jkResolve, birthAfterCast as jkLate } from '../../jinkou/main/runYear';
import { requestMethods as lrRequests } from '../main/requests';
import { requestMethods as jkRequests } from '../../jinkou/main/requests';
const { readSource } = require('../../../utils/__tests__/helpers/sourceSet');
const path = require('path');

const at = (year, ad = 1)=>({ date: { value: { year, ad } }, gender: { value: 1 } });
const STALE = { age: 36, ageCycle: 36, year: '壬寅', birthGanZi: '庚午' };

describe('出生晚于起课', ()=>{
	[['六壬', lrResolve, lrLate], ['金口诀', jkResolve, jkLate]].forEach(([name, resolve, late])=>{
		test(`${name}:上一课的行年不接着显示;同年与早于起课照排`, ()=>{
			expect(late(at(2026), at(2010))).toBe(true);
			expect(resolve(STALE, at(2026), at(2010))).toBeNull();
			expect(late(at(2010), at(2010))).toBe(false);
			expect(resolve(null, at(2010), at(2010)).age).toBe(0);
			expect(resolve(null, at(1990), at(2026)).age).toBe(36);
		});
		test(`${name}:公元前按天文年比(公元前 3044 早于公元前 3040)`, ()=>{
			expect(late(at(3044, -1), at(3040, -1))).toBe(false);
			expect(late(at(3040, -1), at(3044, -1))).toBe(true);
		});
	});
	[['六壬', lrRequests, 'saveLiuRengAISnapshot'], ['金口诀', jkRequests, 'saveJinKouSnapshot']].forEach(([name, methods, save])=>{
		test(`${name}:取行年时清掉旧值、按没有行年重存快照`, async ()=>{
			const saved = [];
			const host = {
				state: { liureng: { nongli: {} }, calcFields: at(2010), calcBirth: at(2026), birth: at(2026), runyear: STALE, wuxing: '木', guireng: 0, diFen: '子' },
				props: { fields: at(2010) },
				genRunYearParams: ()=>({ guaYearGanZi: '庚寅' }),
				setState(next, done){ Object.assign(this.state, next); if(done){ done(); } },
				[save]: (...a)=>saved.push(a[2]),
			};
			await methods.requestRunYear.call(host);
			expect(host.state.runyear).toBeNull();
			expect(saved).toEqual([null]);
		});
	});
	test('两页都不再为这件事弹窗;那一格写明缘由', ()=>{
		['../LiuRengMain.js', '../../jinkou/JinKouMain.js'].forEach((f)=>{
			const src = readSource(path.join(__dirname, f));
			expect(src).not.toContain('出生年份必须小于');
			expect(src).toContain("'出生晚于起课'");
		});
	});
});
