// 这一组的登记:导出键 → 版式。
import { buildProgressionsDoc } from '../progressions';
import { buildArcDoc, buildReturnDoc } from '../progressedWheels';
import { buildDeclinationDoc } from '../declinationProg';
import { buildDiurnalProfectionDoc, buildLunationDoc, buildPlanetReturnsDoc, buildSyzygyDoc } from '../progressedCycles';
import { west, PROG_TERMS, PROG_PATTERNS, WHEEL_TERMS, PROFECTION_TERMS, WHEEL_ROW_PATTERNS, DEC_TERMS, CYCLE_TERMS, CYCLE_PATTERNS } from '../progressionsTerms';

const prog = (build)=>west({ build }, PROG_TERMS, PROG_PATTERNS);
const wheel = (build)=>west({ build }, WHEEL_TERMS, WHEEL_ROW_PATTERNS);
// 行星弧的弧源、目标时刻写在自己那一段里:版式按「起盘信息」读(旧存档没有这几行,照旧由弧长反推)
const arcSetup = (text)=>{
	const l = `${text || ''}`.match(/^(?:推运时间|推运时区|相位容许度|月交点逆行)：.*$/gm);
	return l && !/^\[起盘信息\]$/m.test(text) ? `${text}\n\n[起盘信息]\n${l.join('\n')}` : text;
};
const cycle = (build)=>west({ build }, { ...WHEEL_TERMS, ...CYCLE_TERMS }, CYCLE_PATTERNS);
export default {
	prog: prog(buildProgressionsDoc('prog')),
	vedicprog: prog(buildProgressionsDoc('vedicprog')),
	jaynesprog: west({ build: buildDeclinationDoc }, DEC_TERMS, PROG_PATTERNS),
	solararc: wheel(buildArcDoc('solararc')),
	planetaryarc: { ...wheel(buildArcDoc('planetaryarc')), read: arcSetup },
	profection: west({ build: buildArcDoc('profection') }, PROFECTION_TERMS, WHEEL_ROW_PATTERNS),
	jayprofection: cycle(buildDiurnalProfectionDoc),
	solarreturn: wheel(buildReturnDoc('solarreturn')),
	lunarreturn: wheel(buildReturnDoc('lunarreturn')),
	givenyear: wheel(buildReturnDoc('givenyear')),
	extrareturns: cycle(buildPlanetReturnsDoc),
	prenatalsyzygy: cycle(buildSyzygyDoc),
	lunationphase: cycle(buildLunationDoc),
};
