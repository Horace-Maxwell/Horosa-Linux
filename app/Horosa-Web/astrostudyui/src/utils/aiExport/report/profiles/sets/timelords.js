// 这一组的登记:导出键 → 版式。
import { buildFirdariaDoc } from '../firdaria';
import { buildZodialreleaseDoc, readReleaseText } from '../zodialrelease';
import { buildDecennialsDoc } from '../decennials';
import { buildYearSystem129Doc, buildBalbillusDoc } from '../yearLords';
import { buildPlanetaryagesDoc } from '../planetaryages';
import { buildTriplicityDoc } from '../triplicityrulers';
import { buildDistributionsDoc } from '../distributions';
import { buildAgepointDoc } from '../agepoint';
import { buildPersianDoc } from '../persiandirected';
import { buildKeypointsDoc } from '../keypoints';
import { buildTimelordsDoc } from '../timelords';
import { FIRDARIA, RELEASE, DECENNIALS, YEAR129, BALBILLUS, AGES, TRIPLICITY, DISTRIBUTIONS, AGEPOINT, PERSIAN, KEYPOINTS, TIMELORDS } from '../timelordTerms';

export default {
	firdaria: { build: buildFirdariaDoc, ...FIRDARIA },
	zodialrelease: { build: buildZodialreleaseDoc, read: readReleaseText, ...RELEASE },
	decennials: { build: buildDecennialsDoc, ...DECENNIALS },
	yearsystem129: { build: buildYearSystem129Doc, ...YEAR129 },
	balbillus: { build: buildBalbillusDoc, ...BALBILLUS },
	planetaryages: { build: buildPlanetaryagesDoc, ...AGES },
	triplicityrulers: { build: buildTriplicityDoc, ...TRIPLICITY },
	distributions: { build: buildDistributionsDoc, ...DISTRIBUTIONS },
	agepoint: { build: buildAgepointDoc, ...AGEPOINT },
	persiandirected: { build: buildPersianDoc, ...PERSIAN },
	keypoints: { build: buildKeypointsDoc, ...KEYPOINTS },
	timelords: { build: buildTimelordsDoc, ...TIMELORDS },
};
