// 名人录:七政四余的要点(命度主、身主、化曜、十一曜落宿)。参数、排盘、罗计取法与「命主 / 度主」的推法都用七政页自己的函数。
import * as Constants from '../../utils/constants';
import { fetchMoiraQizhengRules } from '../../services/qizheng';
import { fieldsToParams, paramsWithMoiraTransit } from '../guolao/main/params';
import { fetchGuolaoChartCached } from '../guolao/main/chartCache';
import { applyGuolaoNodeMode } from '../guolao/main/aspectsNodeMode';
import { buildLocalMoiraRules, buildQuickPlanetRows, guolaoSnapshotDisplayFromFields } from '../guolao/main/snapshot';
import { isIncompleteMoiraRules } from '../guolao/main/format';
import { buildGuolaoMoiraInfoFacts } from '../guolao/GuoLaoMoiraPanel';

// 定命宫、身宫要看的三项设置(列表按宫筛时用)
export function qizhengSettingsOf(fields){
	const p = fieldsToParams(fields);
	return { su28: p.doubingSu28, life: p.guolaoLifeMode, body: p.guolaoBodyMode || 'taiyin' };
}
const ziOf = (anchor)=>{ const m = /[子丑寅卯辰巳午未申酉戌亥]/.exec(`${(anchor && anchor.zi) || ''}`); return m ? m[0] : ''; };

export async function qizhengFactsOf(fields){
	const params = fieldsToParams(fields);
	const raw = await fetchGuolaoChartCached(params, { silent: true });
	if(!raw || !raw.chart){ throw new Error('排盘没有返回结果'); }
	const root = applyGuolaoNodeMode(raw, fields) || raw;
	const transitParams = paramsWithMoiraTransit(fields, null);
	// 命度 / 身度由规则接口给(与七政页同一处);接口没回应时与七政页一样退到本机推
	let remote = null;
	try{
		const r = await fetchMoiraQizhengRules({ params, chartObj: root, transitParams, transitChartObj: null }, { silent: true, timeoutMs: 12000 });
		remote = r && r[Constants.ResultKey] ? r[Constants.ResultKey] : null;
	}catch(e){ remote = null; }
	const rules = isIncompleteMoiraRules(remote) ? buildLocalMoiraRules(params, root, fields, 'celebrity') : remote;
	const facts = buildGuolaoMoiraInfoFacts({ value: rules, rootValue: root, params, transitParams, display: guolaoSnapshotDisplayFromFields(fields), fields });
	return {
		masters: facts.masters || {},
		masterItems: facts.masterItems || [],
		lifeZi: ziOf(facts.life),
		bodyZi: ziOf(facts.self),
		lifeSu: facts.lifeSuHost ? facts.lifeSuHost.value : '',
		planets: buildQuickPlanetRows(root, rules && rules.planets),
	};
}
export default qizhengFactsOf;
