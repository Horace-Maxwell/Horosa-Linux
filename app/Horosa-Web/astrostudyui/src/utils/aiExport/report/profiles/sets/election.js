// 卜卦、西方择日、世俗、巴比伦与择日十门的登记:导出键 → 版式。
import { buildHoraryDoc } from '../horary';
import { buildElectionDoc } from '../election';
import { ELECTION_TERMS, ELECTION_PATTERNS } from '../electionTerms';
import { buildBabylonDoc } from '../babylon';
import { babylonPunct } from '../../../../../divination/babylon/punct';
import { BABYLON_TERMS, BABYLON_PATTERNS } from '../babylonTerms';
import { buildMundaneDoc, mundaneText } from '../mundane';
import { MUNDANE_TERMS, MUNDANE_PATTERNS } from '../mundaneTerms';
import { zeriProfiles } from '../zeriSets';
import { tightZh } from '../judgeKit';
import { withNatal } from '../auxTerms';
import { HORARY_TERMS, HORARY_PATTERNS, horaryZh } from '../horaryTerms';

export default {
	horary: { build: buildHoraryDoc, terms: HORARY_TERMS, patterns: HORARY_PATTERNS, zh: horaryZh },
	election: { build: buildElectionDoc, terms: ELECTION_TERMS, patterns: ELECTION_PATTERNS, zh: tightZh },
	babylon: { build: buildBabylonDoc, read: babylonPunct, terms: BABYLON_TERMS, patterns: BABYLON_PATTERNS },
	...zeriProfiles,
	mundane: withNatal({ build: buildMundaneDoc, read: mundaneText }, MUNDANE_TERMS, MUNDANE_PATTERNS),
};
