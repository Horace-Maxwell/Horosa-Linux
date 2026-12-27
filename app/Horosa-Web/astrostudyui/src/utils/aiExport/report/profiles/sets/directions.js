// 这一组的登记:导出键 → 版式。
import { zhPlain } from '../directionsKit';
import { buildPrimaryDirectDoc } from '../primarydirect';
import { buildPrimaryDirChartDoc } from '../primarydirchart';
import { buildNeromanDoc } from '../neroman';
import { buildBezzaDoc } from '../bezzafigure';
import { buildMichonDoc } from '../michon';
import { buildReturnTimelineDoc } from '../returntimeline';
import { buildEphemerisDoc } from '../ephemeris';
import { PRIMARY_TERMS, PRIMARY_PATTERNS, PRIMARY_CHART_TERMS, PRIMARY_CHART_PATTERNS } from '../directionsTerms';
import { NEROMAN_TERMS, BEZZA_TERMS, MICHON_TERMS, MICHON_PATTERNS, RETURN_TERMS, RETURN_PATTERNS, EPHEMERIS_TERMS, EPHEMERIS_PATTERNS, SPAN_PATTERNS } from '../directionsMoreTerms';

export default {
	primarydirect: { build: buildPrimaryDirectDoc, terms: PRIMARY_TERMS, patterns: PRIMARY_PATTERNS, zh: zhPlain },
	primarydirchart: { build: buildPrimaryDirChartDoc, terms: PRIMARY_CHART_TERMS, patterns: PRIMARY_CHART_PATTERNS, zh: zhPlain },
	neroman: { build: buildNeromanDoc, terms: NEROMAN_TERMS, patterns: SPAN_PATTERNS, zh: zhPlain },
	bezzafigure: { build: buildBezzaDoc, terms: BEZZA_TERMS, patterns: SPAN_PATTERNS, zh: zhPlain },
	michon: { build: buildMichonDoc, terms: MICHON_TERMS, patterns: MICHON_PATTERNS, zh: zhPlain },
	returntimeline: { build: buildReturnTimelineDoc, terms: RETURN_TERMS, patterns: RETURN_PATTERNS, zh: zhPlain },
	ephemeris: { build: buildEphemerisDoc, terms: EPHEMERIS_TERMS, patterns: EPHEMERIS_PATTERNS, zh: zhPlain },
};
