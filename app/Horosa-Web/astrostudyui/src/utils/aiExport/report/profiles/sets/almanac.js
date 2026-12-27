// 这一组的登记:导出键 → 版式。
import { splitPages } from '../almanacKit';
import { buildHuangliDoc } from '../huangli';
import { buildTongshuDoc } from '../tongshu';
import { buildCalendarDoc } from '../calendar';
import { buildJieqiDoc } from '../jieqi';
import { buildFengshuiDoc } from '../fengshui';
import { FENGSHUI_TERMS, FENGSHUI_PATTERNS } from '../fengshuiTerms';
import { withNatal } from '../auxTerms';
import { ALMANAC_TERMS, ALMANAC_PATTERNS, JIEQI_TERMS, JIEQI_PATTERNS } from '../almanacTerms';

const almanac = (build, more)=>({ build, terms: ALMANAC_TERMS, patterns: ALMANAC_PATTERNS, ...more });
export default {
	huangli: almanac(buildHuangliDoc),
	tongshu: almanac(buildTongshuDoc),
	calendar: almanac(buildCalendarDoc, { read: splitPages }),
	jieqi: withNatal({ build: buildJieqiDoc }, JIEQI_TERMS, JIEQI_PATTERNS),
	fengshui: { build: buildFengshuiDoc, terms: FENGSHUI_TERMS, patterns: FENGSHUI_PATTERNS },
};
