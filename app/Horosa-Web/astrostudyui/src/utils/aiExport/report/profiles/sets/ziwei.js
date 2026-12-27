// 这一组的登记:导出键 → 版式。
import { buildZiweiDoc } from '../ziwei';
import { ZIWEI_TERMS, ZIWEI_PATTERNS } from '../ziweiTerms';
import { buildGuolaoDoc } from '../guolao';
import { GUOLAO_TERMS, GUOLAO_PATTERNS, GUOLAO_KIN_TERMS, GUOLAO_KIN_PATTERNS } from '../guolaoTerms';
import { buildGuolaoKinDoc } from '../guolaoKin';
import { buildCetianDoc, readCetian } from '../cetian';
import { CETIAN_TERMS, CETIAN_PATTERNS } from '../cetianTerms';

export default {
	ziwei: {
		build: buildZiweiDoc, terms: ZIWEI_TERMS, patterns: ZIWEI_PATTERNS,
		parts: { head: { 身宫: ['身宫'], 来因宫: ['来因宫'] } },
		// 成格条件里词与词之间的空格是拼句留下的,中文版不要
		zh: (t)=>(/^(需同时满足|满足其一即可|已触发|未触发)：/.test(t) ? t.replace(/\s+/g, '') : t),
	},
	cetian: {
		build: buildCetianDoc, read: readCetian, terms: CETIAN_TERMS, patterns: CETIAN_PATTERNS,
		parts: { info: '起盘', head: { 农历: ['农历与命身'], 时辰: ['农历与命身'], 纳音: ['农历与命身'], 命宫: ['农历与命身'], 身宫: ['农历与命身'], 五行局: ['农历与命身'], 紫微: ['农历与命身'], 节气: ['农历与命身'] } },
	},
	guolao: { build: buildGuolaoDoc, terms: GUOLAO_TERMS, patterns: GUOLAO_PATTERNS },
	qizhengkin: { build: buildGuolaoKinDoc, terms: { ...GUOLAO_TERMS, ...GUOLAO_KIN_TERMS }, patterns: GUOLAO_KIN_PATTERNS.concat(GUOLAO_PATTERNS), parts: { info: '起盘', head: { 四柱: ['四柱'] } } },
};
