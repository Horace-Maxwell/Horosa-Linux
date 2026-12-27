// 这一组的登记:导出键 → 版式。
import { buildIndiaDoc, readIndia } from '../indiachart';
import { INDIA_TERMS, INDIA_PATTERNS, indiaZh } from '../indiachartTerms';
import { buildYizhangDoc, readYizhang } from '../yizhangjing';
import { YIZHANG_TERMS, YIZHANG_PATTERNS, yizhangZh } from '../yizhangjingTerms';
import { buildXianqinDoc, readXianqin } from '../xianqin';
import { XIANQIN_TERMS, XIANQIN_PATTERNS, xianqinZh } from '../xianqinTerms';
import { buildDongyaDoc } from '../dongya';
import { DONGYA_TERMS, DONGYA_PATTERNS, dongyaZh } from '../dongyaTerms';
import { buildZhufangDoc } from '../zhufang';
import { ZHUFANG_TERMS, ZHUFANG_PATTERNS, zhufangZh } from '../zhufangTerms';
import { buildXingmingDoc } from '../xingming';
import { XINGMING_TERMS, XINGMING_PATTERNS, xingmingZh } from '../xingmingTerms';

export default {
	indiachart: { build: buildIndiaDoc, read: readIndia, terms: INDIA_TERMS, patterns: INDIA_PATTERNS, zh: indiaZh },
	yizhangjing: { build: buildYizhangDoc, read: readYizhang, terms: YIZHANG_TERMS, patterns: YIZHANG_PATTERNS, zh: yizhangZh },
	xianqin: { build: buildXianqinDoc, read: readXianqin, terms: XIANQIN_TERMS, patterns: XIANQIN_PATTERNS, zh: xianqinZh },
	dongya: { build: buildDongyaDoc, terms: DONGYA_TERMS, patterns: DONGYA_PATTERNS, zh: dongyaZh },
	zhufang: { build: buildZhufangDoc, terms: ZHUFANG_TERMS, patterns: ZHUFANG_PATTERNS, zh: zhufangZh },
	xingming: { build: buildXingmingDoc, terms: XINGMING_TERMS, patterns: XINGMING_PATTERNS, zh: xingmingZh },
};
