// 三式与金口诀的登记:导出键 → 版式。
import { bracketTitles } from '../kit';
import { buildJinkouDoc } from '../jinkou';
import { JINKOU_PATTERNS, JINKOU_TERMS } from '../jinkouTerms';
import { buildQimenDoc } from '../qimen';
import { QIMEN_PATTERNS, QIMEN_TERMS } from '../qimenTerms';
import { buildSanshiDoc } from '../sanshiunited';
import { sanshiPatterns, sanshiTerms } from '../sanshiunitedTerms';
import { buildTaiyiDoc, taiyiZh } from '../taiyi';
import { TAIYI_PATTERNS, TAIYI_TERMS } from '../taiyiTerms';

export default {
	qimen: { build: buildQimenDoc, terms: QIMEN_TERMS, patterns: QIMEN_PATTERNS, read: bracketTitles },
	taiyi: { build: buildTaiyiDoc, terms: TAIYI_TERMS, patterns: TAIYI_PATTERNS, zh: taiyiZh },
	jinkou: { build: buildJinkouDoc, terms: JINKOU_TERMS, patterns: JINKOU_PATTERNS },
	sanshiunited: { build: buildSanshiDoc, get terms(){ return sanshiTerms(); }, get patterns(){ return sanshiPatterns(); }, read: bracketTitles, zh: taiyiZh },
};
