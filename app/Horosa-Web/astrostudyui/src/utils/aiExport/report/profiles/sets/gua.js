// 起卦、抽牌一类的报告版式登记
import { buildSixyaoDoc } from '../sixyao';
import { SIXYAO_TERMS, SIXYAO_PATTERNS } from '../sixyaoTerms';
import { buildGeomancyDoc, geomancyRead } from '../geomancy';
import { GEOMANCY_TERMS, GEOMANCY_PATTERNS, geomancyZh } from '../geomancyTerms';
import { bracketTitles } from '../kit';
import { buildTongshefaDoc } from '../tongshefa';
import { TONGSHEFA_TERMS, TONGSHEFA_PATTERNS } from '../tongshefaTerms';
import { buildXiaochengtuDoc } from '../xiaochengtu';
import { XIAOCHENGTU_TERMS, XIAOCHENGTU_PATTERNS } from '../xiaochengtuTerms';
import { buildLingqiDoc } from '../lingqi';
import { LINGQI_TERMS, LINGQI_PATTERNS } from '../lingqiTerms';
import { buildDiceDoc } from '../dice';
import { DICE_TERMS } from '../diceTerms';
import { buildLingqianDoc } from '../lingqian';
import { LINGQIAN_TERMS, LINGQIAN_PATTERNS } from '../lingqianTerms';
import { buildTarotDoc } from '../tarot';
import { TAROT_TERMS, TAROT_PATTERNS } from '../tarotTerms';

export default {
	sixyao: { build: buildSixyaoDoc, terms: SIXYAO_TERMS, patterns: SIXYAO_PATTERNS },
	tongshefa: { build: buildTongshefaDoc, read: bracketTitles, terms: TONGSHEFA_TERMS, patterns: TONGSHEFA_PATTERNS },
	lingqi: { build: buildLingqiDoc, terms: LINGQI_TERMS, patterns: LINGQI_PATTERNS },
	otherbu: { build: buildDiceDoc, terms: DICE_TERMS },
	lingqian: { build: buildLingqianDoc, terms: LINGQIAN_TERMS, patterns: LINGQIAN_PATTERNS },
	xiaochengtu: { build: buildXiaochengtuDoc, terms: XIAOCHENGTU_TERMS, patterns: XIAOCHENGTU_PATTERNS },
	geomancy: { build: buildGeomancyDoc, read: geomancyRead, terms: GEOMANCY_TERMS, patterns: GEOMANCY_PATTERNS, zh: geomancyZh },
	tarot: { build: buildTarotDoc, terms: TAROT_TERMS, patterns: TAROT_PATTERNS },
};
