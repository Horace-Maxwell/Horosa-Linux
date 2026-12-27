// 风水 ·「这套房子」:坐向、入宅年、命主、流年填一次,二十种看法共用。纯函数,不碰界面。
//   houseView   = 由填的几项算出坐山、卦宫、兼向、元运、命主年;
//   houseInto   = 把这些并进各法的参数(各法自己的坐山 / 向首 / 元运 / 流年 / 命主不再各问一遍);
//   readDesk / writeDesk = 本机存一份(下次打开接着看)。
import { SHAN_ORDER, SHAN_24, SHAN_CENTER_DEG, GONG_GUA, OPP_GONG, YUN_YEARS } from '../fengshuiData';
import { jianXiangByDeg } from '../liqiCore';
import { flowYearNow } from '../zeri';
import { liqiDefaultState, oppositeShan, yunName } from '../liqiWorkspace/options';
import { readUserDataJson, safeLocalStorageSet } from '../../../utils/safeStorage';

export const HOUSE_LS_KEY = 'horosa.fengshui.house.v1';
export const HOUSE_DEFAULT = Object.freeze({ xiang: '午', deg: '', moveYear: '', yun: '', zhai: 'yang', zhuYear: '', zhuMale: true, zhuName: '', flowYear: '' });
export const VIEW_DEFAULT = Object.freeze({ orient: 'south', board: 'grid', planSplit: 'grid', planAlpha: 0.6, planFacing: '', planMarks: true });

const isObj = (v)=>!!v && typeof v === 'object' && !Array.isArray(v);
const intOrBlank = (v, lo, hi)=>{ const n = v === '' || v === null || v === undefined ? NaN : Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : ''; };
const norm360 = (d)=>((d % 360) + 360) % 360;
const round1 = (d)=>Math.round(d * 100) / 100;

export function normalizeHouse(raw){
	const h = isObj(raw) ? raw : {};
	const degN = h.deg === '' || h.deg === null || h.deg === undefined ? NaN : Number(h.deg);
	const deg = Number.isFinite(degN) ? round1(norm360(degN)) : '';
	return {
		xiang: deg !== '' ? jianXiangByDeg(deg).xiangShan : (SHAN_ORDER.indexOf(h.xiang) >= 0 ? h.xiang : HOUSE_DEFAULT.xiang),
		deg,
		moveYear: intOrBlank(h.moveYear, 1, 9999),
		yun: intOrBlank(h.yun, 1, 9),
		zhai: h.zhai === 'yin' ? 'yin' : 'yang',
		zhuYear: intOrBlank(h.zhuYear, 1, 9999),
		zhuMale: h.zhuMale !== false,
		zhuName: typeof h.zhuName === 'string' ? h.zhuName.slice(0, 60) : '',
		flowYear: intOrBlank(h.flowYear, 1, 9999),
	};
}

// 改一项:换了山就不再用旧度数;给了度数,向首跟着度数走;改了命主年 / 性别,从命盘带来的名字就不算数了
export function patchHouse(house, patch){
	const next = { ...normalizeHouse(house), ...patch };
	if(patch.xiang !== undefined && patch.deg === undefined){ next.deg = ''; }
	if((patch.zhuYear !== undefined || patch.zhuMale !== undefined) && patch.zhuName === undefined){ next.zhuName = ''; }
	return normalizeHouse(next);
}

// 元运:每运二十年,一百八十年一周(甲子 1864 起一运)
export function yunOfYear(year){
	const y = year === '' || year === null || year === undefined ? NaN : Number(year);
	if(!Number.isInteger(y)){ return null; }
	return Math.floor((((y - 1864) % 180) + 180) % 180 / 20) + 1;
}

export function houseView(house, now = new Date()){
	const h = normalizeHouse(house);
	const zuo = oppositeShan(h.xiang);
	const gXiang = SHAN_24[h.xiang][0], gZuo = OPP_GONG[gXiang];
	const thisYear = flowYearNow(now);
	const autoYun = yunOfYear(h.moveYear !== '' ? h.moveYear : thisYear);
	const yun = h.yun !== '' ? h.yun : autoYun;
	const hasDeg = h.deg !== '';
	let jian = null;
	if(hasDeg){
		const j = jianXiangByDeg(h.deg);
		const off = Math.abs(j.dist);
		jian = { dist: j.dist, off, xiangAdj: j.adjShan, zuoAdj: oppositeShan(j.adjShan), kong: j.kong, over: off > 3 };
	}
	return {
		...h, zuo, gXiang, gZuo, xiangGua: GONG_GUA[gXiang], zuoGua: GONG_GUA[gZuo], hasDeg,
		xiangDeg: hasDeg ? h.deg : SHAN_CENTER_DEG[h.xiang], zuoDeg: norm360((hasDeg ? h.deg : SHAN_CENTER_DEG[h.xiang]) + 180),
		jian, yun, autoYun, yunHand: h.yun !== '' && h.yun !== autoYun, yunRange: YUN_YEARS[yun] || null,
		year: h.flowYear !== '' ? h.flowYear : thisYear, thisYear,
		// 「看哪一天」用的是日历年:没填流年时,元旦到立春之间 流年还是去年,日子却是今年的
		dayYear: h.flowYear !== '' ? h.flowYear : now.getFullYear(),
		text: `坐${zuo}向${h.xiang}`, yunText: h.moveYear === '' && h.yun === '' ? `${yunName(yun)}（按今年算）` : yunName(yun),
	};
}

// 快照里补的一行:只写填过的(入宅年、命主),没填就没有这一行。段名与正文原样不动
export function houseSnapshotLine(view){
	const parts = [
		view.moveYear !== '' ? `${view.moveYear}年入宅（${yunName(view.autoYun)}${view.yunHand ? `，改按${yunName(view.yun)}看` : ''}）` : '',
		view.zhuYear !== '' ? `命主${view.zhuYear}年生${view.zhuMale ? '男' : '女'}` : '',
	].filter(Boolean);
	return parts.length ? `房屋：${view.text} · ${parts.join(' · ')}` : '';
}

const clampYear = (y, lo, hi)=>Math.max(lo, Math.min(hi, y));
// 择日只排得出这些年;流年是各法共用的一格,在别的法里可能填到外头去
export const ZERI_YEARS = Object.freeze([1900, 2100]);
const zeriYear = (zr, view)=>{ const want = zr && zr.m && zr.d ? view.dayYear : view.year; return { want, used: clampYear(want, ZERI_YEARS[0], ZERI_YEARS[1]) }; };
// 填的年排不了、换成了边上那一年:说出来
export function zeriYearNote(zr, view){
	const { want, used } = zeriYear(zr, view);
	return want === used ? '' : `择日只排 ${ZERI_YEARS[0]} 到 ${ZERI_YEARS[1]} 年，填的 ${want} 年排不了，这里按 ${used} 年算。`;
}
// 各法自己没有的开关:起卦本卦跟不跟向首、罗经指针跟不跟坐山(缺省都跟)
export const FOLLOW_DEFAULT = Object.freeze({ fx: true, lp: true, dg: true });

export function houseInto(params, view){
	const S = { ...liqiDefaultState(), ...(params || {}) };
	const f = { ...FOLLOW_DEFAULT, ...(isObj(S.follow) ? S.follow : {}) };
	const deg = view.hasDeg ? view.deg : '';
	const y = view.year;
	const zhu = view.zhuYear === '' ? null : view.zhuYear;
	const reg = isObj(S.regStates) ? S.regStates : {};
	const hs = reg.huasha || {};
	return {
		...S, follow: f,
		xiangShan: view.xiang, yun: view.yun, year: y, zuoGua: view.zuoGua, ming: { year: zhu, isMale: view.zhuMale },
		sanheDeep: { ...S.sanheDeep, zuoDeg: view.hasDeg ? view.zuoDeg : '', zuoShanForBosha: view.zuo },
		xkDeep: { ...S.xkDeep, deg, yinYangZhai: view.zhai },
		fx: { ...S.fx, benGua: f.fx ? view.xiangGua : S.fx.benGua },
		jy: { ...S.jy, xiang: view.xiang },
		dg: { ...S.dg, deg: f.dg ? deg : '' },
		zbDate: { ...S.zbDate, y: view.dayYear },
		zr: { ...S.zr, year: zeriYear(S.zr, view).used, zuoShan: view.zuo, zhuYear: zhu === null ? '' : zhu, zhuMale: view.zhuMale, yun: view.yun },
		jsDeep: { ...S.jsDeep, yun: view.yun, year: y },
		lf: { ...S.lf, yun: view.yun, zuoShan: view.zuo, xiangShan: view.xiang, year: y },
		ml: { ...S.ml, mingYear: zhu, isMale: view.zhuMale, zhaiZuoGua: view.zuoGua },
		lp: { ...S.lp, zuoShan: view.zuo, xiangShan: view.xiang, deg: f.lp ? view.zuoDeg : S.lp.deg },
		regStates: {
			...reg,
			daxuankong: { ...(reg.daxuankong || {}), zhaiType: view.zhai, yun: view.yun, zuoShan: view.zuo, year: y },
			huasha: { ...hs, zhaiType: view.zhai, xiangShan: view.xiang, yun: view.yun, year: y, zuoShanForRike: hs.zuoShanForRike === 'off' ? '' : view.zuo },
			zhaiduan: { ...(reg.zhaiduan || {}), xiangShan: view.xiang, yun: view.yun, year: y },
		},
	};
}

// 存的参数并回来:只收现有的键,类型不对的用初值(旧版本存的、手改坏的都不致整页报错)
export function mergeParams(raw){
	const def = liqiDefaultState();
	const out = { ...def, follow: { ...FOLLOW_DEFAULT } };
	if(!isObj(raw)){ return out; }
	Object.keys(def).forEach((k)=>{
		const v = raw[k];
		if(v === undefined || v === null){ return; }
		if(isObj(def[k])){
			if(!isObj(v)){ return; }
			const open = Object.keys(def[k]).length === 0;   // 八方砂水这类:键由用户点出来,整份收
			const next = { ...def[k] };
			Object.keys(v).forEach((n)=>{
				const d = def[k][n];
				if(!open && k !== 'xs' && d === undefined){ return; }
				if(d !== undefined && d !== null && (Array.isArray(d) !== Array.isArray(v[n]) || (isObj(d) && !isObj(v[n])))){ return; }
				next[n] = v[n];
			});
			out[k] = next;
			return;
		}
		if(typeof v === typeof def[k]){ out[k] = v; }
	});
	Object.keys(out.regStates).forEach((k)=>{ if(!isObj(out.regStates[k])){ out.regStates = { ...out.regStates }; delete out.regStates[k]; } });
	if(isObj(raw.follow)){ Object.keys(FOLLOW_DEFAULT).forEach((k)=>{ if(typeof raw.follow[k] === 'boolean'){ out.follow[k] = raw.follow[k]; } }); }
	return out;
}

export function normalizeView(raw){
	const v = isObj(raw) ? raw : {};
	const one = (k, list)=>(list.indexOf(v[k]) >= 0 ? v[k] : VIEW_DEFAULT[k]);
	const a = Number(v.planAlpha);
	return {
		orient: one('orient', ['south', 'north', 'xiang']), board: one('board', ['grid', 'plan']), planSplit: one('planSplit', ['grid', 'fan']),
		planAlpha: Number.isFinite(a) ? Math.max(0.2, Math.min(1, a)) : VIEW_DEFAULT.planAlpha,
		planFacing: one('planFacing', ['', 'top', 'right', 'bottom', 'left']), planMarks: v.planMarks !== false,
	};
}

export function normalizeDesk(raw){
	const d = isObj(raw) ? raw : {};
	return { house: normalizeHouse(d.house), params: mergeParams(d.params), view: normalizeView(d.view) };
}
export function readDesk(){
	return normalizeDesk(readUserDataJson(HOUSE_LS_KEY, null));
}
// 各法的选项动过没有(跟不跟向首那几个开关不算)
export function paramsUntouched(params){
	return JSON.stringify({ ...params, follow: undefined }) === JSON.stringify({ ...liqiDefaultState(), follow: undefined });
}
// touched:只填了水口、八方砂水而坐向还是出厂的,也算填过 —— 恢复备份时据此不拿备份里那套盖掉(unifiedBackup/listMerge)
export function writeDesk(desk){
	try{ return safeLocalStorageSet(HOUSE_LS_KEY, JSON.stringify({ v: 1, house: normalizeHouse(desk.house), params: desk.params, touched: !paramsUntouched(desk.params), view: normalizeView(desk.view) })); }catch(e){ return false; }
}
