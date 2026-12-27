// 择日写给 AI 与导出的文字:红线轻重写页面徽标上的词;要旨里没有西文座名;凶星在角一条把两边的入相都看。
import { runElection } from '../electionEngine';
import { buildElectionSnapshot } from '../electionSnapshot';
import { SEVERITY_CN } from '../hardFlags';
import { TOPIC_MASTER } from '../../data/topicMaster';
import { buildMockResult } from './electionFixture';

const mal = (r)=>runElection(r, 'marriage').considerations.bonatti.find((x)=>x.key === 'b45_mal_angle');
const quiet = ()=>{ const r = buildMockResult(); Object.keys(r.aspects.normalAsp).forEach((k)=>{ r.aspects.normalAsp[k] = { Applicative: [], Separative: [], Exact: [], None: [], Obvious: [] }; }); return r; };
const add = (r, who, item)=>{ r.aspects.normalAsp[who] = r.aspects.normalAsp[who] || { Applicative: [], Separative: [], Exact: [], None: [], Obvious: [] }; r.aspects.normalAsp[who].Applicative.push(item); };

describe('凶星在角且刑冲他星(火星在第 4 宫)', ()=>{
	test('没有刑冲:不犯', ()=>expect(mal(quiet()).hit).toBe(false));
	test('火星自己入相去刑别的星:犯', ()=>{ const r = quiet(); add(r, 'Mars', { id: 'Saturn', asp: 90, orb: 2 }); expect(mal(r)).toMatchObject({ hit: true, detail: '火星' }); });
	test('别的星入相来刑冲火星,相位只记在对方那一栏:同样犯', ()=>{
		[90, 180].forEach((asp)=>{ const r = quiet(); add(r, 'Sun', { id: 'Mars', asp, orb: 4.2 }); expect(mal(r)).toMatchObject({ hit: true, detail: '火星' }); });
	});
	test('拱、六合不算;刑到阿拉伯点或四轴不算「他星」;不在角的土星不算', ()=>{
		const r = quiet(); add(r, 'Sun', { id: 'Mars', asp: 120, orb: 1 }); add(r, 'Mars', { id: 'Pars Father', asp: 90, orb: 1 }); add(r, 'Mars', { id: 'IC', asp: 180, orb: 1 }); add(r, 'Moon', { id: 'Saturn', asp: 90, orb: 1 });
		expect(mal(r).hit).toBe(false);
	});
});

test('红线轻重写成词,命宫三方四正也写成词', ()=>{
	const t = buildElectionSnapshot(runElection(buildMockResult(), 'marriage'));
	expect(t).toContain(`- [${SEVERITY_CN.high}] `);
	expect(t).not.toMatch(/\[(?:critical|high|medium|low|info)\]|三方四正\([a-z]/);
});

test('各用事的要旨:没有西文座名,座名与全站一致', ()=>{
	Object.values(TOPIC_MASTER).forEach((t)=>{ expect(`${t.topic_id}:${t.notes}`).not.toMatch(/Aries|Taurus|Cancer|Scorpio|Capricorn|Pisces|Saturn|Transits|沖|室女|人马|宝瓶|牡羊|政治人物/); });
});
