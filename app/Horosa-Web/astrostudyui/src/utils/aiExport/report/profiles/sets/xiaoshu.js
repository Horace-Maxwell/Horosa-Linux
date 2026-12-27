// 这一组的登记:导出键 → 版式。
import { buildXiaoLiuRenDoc } from '../xiaoliuren';
import { buildFeiGongDoc } from '../feigong';
import { buildGuiceDoc } from '../guice';
import { buildTaiXuanDoc } from '../taixuan';
import { buildJingJueDoc } from '../jingjue';
import { buildShenYiShuDoc } from '../shenyishu';
import { buildSuZhanDoc } from '../suzhan';
import { buildWuZhaoDoc } from '../wuzhao';
import { buildHuangJiDoc } from '../huangji';
import { stitch, STITCHED } from '../xiaoshuKit';
import { SHARED, XIAOLIUREN, FEIGONG, GUICE, TAIXUAN, JINGJUE, SHENYISHU, SUZHAN, WUZHAO, HUANGJI } from '../xiaoshuTerms';

// 九门共用的译法打底,各门自己的盖在上面
const entry = (build, own)=>({ build, terms: { ...SHARED.terms, ...own.terms }, patterns: [STITCHED].concat(own.patterns || [], SHARED.patterns), zh: stitch });
export default {
	xiaoliuren: entry(buildXiaoLiuRenDoc, XIAOLIUREN),
	feigong: entry(buildFeiGongDoc, FEIGONG),
	guice: entry(buildGuiceDoc, GUICE),
	taixuan: entry(buildTaiXuanDoc, TAIXUAN),
	jingjue: entry(buildJingJueDoc, JINGJUE),
	shenyishu: entry(buildShenYiShuDoc, SHENYISHU),
	suzhan: entry(buildSuZhanDoc, SUZHAN),
	wuzhao: entry(buildWuZhaoDoc, WUZHAO),
	huangji: entry(buildHuangJiDoc, HUANGJI),
};
