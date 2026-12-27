// 各门报告版式的登记表。一门 = { build, parts?, terms?, patterns?, zh? }:
//   build(snap, { now, level, extra }) → 文档或 null(排不出来就走通用版式);read?(text) 先把快照改成 [段名] 写法
//   parts = 自定义档里「勾中的段名 → 报告里的哪一节」;terms / patterns = 只在这一门里用的译法;zh = 中文版把省写写开的句式
// 新加一门:profiles/ 里新建文件,在这里登记一行。表头、标题的译法跟着那一门走,不往公共词表里堆。
import { installProfiles } from '../profileLookup';
import { buildLiurengDoc } from './liureng';
import { buildBaziDoc } from './bazi';
import { buildNatalDoc } from './natal';
import shi from './sets/shi';                     // 奇门 太乙 金口诀 三式合一
import gua from './sets/gua';                     // 六爻 统摄法 小成图 地占 塔罗 灵棋 灵签 骰子
import xiaoshu from './sets/xiaoshu';             // 小六壬 飞宫 轨策 五兆 太玄 皇极 荆诀 神易数 宿占
import ziwei from './sets/ziwei';                 // 紫微 策天 七政四余
import india from './sets/india';                 // 印度占星 一掌经 演禽 东亚 诸方 姓名
import shusuan from './sets/shusuan';             // 数算九门
import timelords from './sets/timelords';         // 星运:时期与小限
import directions from './sets/directions';       // 星运:主限法、界推运、星历、回归
import progressions from './sets/progressions';   // 星运:各种推运盘与返照
import aux from './sets/auxiliary';                     // 辅盘与合盘
import election from './sets/election';           // 卜卦、择日十门、节气盘
import almanac from './sets/almanac';             // 黄历、风水

export const PROFILES = {
	liureng: { build: buildLiurengDoc },
	bazi: { build: buildBaziDoc },
	astrochart: { build: buildNatalDoc },
	...shi, ...gua, ...xiaoshu, ...ziwei, ...india, ...shusuan, ...timelords, ...directions, ...progressions, ...aux, ...election, ...almanac,
};
// 同一门的几个导出键
const SAME = { astrochart_like: 'astrochart' };
export const profileOf = (key)=>{
	const k = `${key || ''}`;
	const name = Object.prototype.hasOwnProperty.call(PROFILES, k) ? k : (/^jieqi/.test(k) ? 'jieqi' : SAME[k]);
	return name && Object.prototype.hasOwnProperty.call(PROFILES, name) ? PROFILES[name] : null;
};
installProfiles(profileOf);
