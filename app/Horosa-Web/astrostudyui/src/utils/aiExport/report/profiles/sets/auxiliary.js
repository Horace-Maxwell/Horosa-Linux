// 这一组的登记:导出键 → 版式。
import { buildRelativeDoc } from '../relative';
import { buildHellenastroDoc, buildDwadasamsaDoc, buildHarmonicDoc, buildDraconicDoc, buildTransformDoc, buildRelocationDoc } from '../auxCharts';
import { buildGermanyDoc } from '../germany';
import { buildLocastroDoc } from '../locastro';
import { buildZodiacsystemsDoc } from '../zodiacsystems';
import { bracketTitles } from '../kit';
import { withNatal } from '../auxTerms';
import { RELATIVE_TERMS, RELATIVE_PATTERNS } from '../relativeTerms';
import { GERMANY_TERMS, GERMANY_PATTERNS } from '../germanyTerms';
import { LOCASTRO_TERMS, LOCASTRO_PATTERNS } from '../locastroTerms';
import { ZODIACSYSTEMS_TERMS, ZODIACSYSTEMS_PATTERNS } from '../zodiacsystemsTerms';
import { AUXCHART_TERMS, AUXCHART_PATTERNS } from '../auxChartsTerms';

const aux = (build)=>withNatal({ build }, AUXCHART_TERMS, AUXCHART_PATTERNS);
export default {
	relative: withNatal({ build: buildRelativeDoc, info: '关系起盘信息' }, RELATIVE_TERMS, RELATIVE_PATTERNS),
	germany: withNatal({ build: buildGermanyDoc }, GERMANY_TERMS, GERMANY_PATTERNS),
	locastro: withNatal({ build: buildLocastroDoc, read: bracketTitles }, LOCASTRO_TERMS, LOCASTRO_PATTERNS),
	zodiacsystems: withNatal({ build: buildZodiacsystemsDoc }, ZODIACSYSTEMS_TERMS, ZODIACSYSTEMS_PATTERNS),
	hellenastro: aux(buildHellenastroDoc),
	dwadasamsa: aux(buildDwadasamsaDoc),
	harmonic: aux(buildHarmonicDoc),
	draconic: aux(buildDraconicDoc),
	transformchart: aux(buildTransformDoc),
	relocation: aux(buildRelocationDoc),
};
