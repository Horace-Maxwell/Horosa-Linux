// 六壬概览 / 大格 / 小局 / 毕法的「依据」与短注随课变:把日干支 × 月将 × 占时轮着起一遍,每一条都要有英文、日文。
import { buildLiuRengReferenceBundle } from '../main/referenceMatch';
import { matchBiFa } from '../../liureng/LRBiFaDoc';
import { detectJianChuan } from '../../liureng/LRJianChuanDoc';
import { judgeKongWang } from '../../liureng/LRZhangSheng';
import { computeFrontendShenSha, computeMonthShenSha, computeYearShenSha } from '../../liureng/LRShenShaDoc';
import { analyzeDunGan, analyzeKongLocations, analyzeNianMing } from '../../liureng/LRKongDunNianDoc';
import { buildXiangContext } from '../../liureng/LRXiangDoc';
import { detectGuiSpecials } from '../../liureng/LRBiFa';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa, toJaKanji } from '../../../utils/scriptConvert/jaConverter';

const G = '甲乙丙丁戊己庚辛壬癸';
const Z = '子丑寅卯辰巳午未申酉戌亥';
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const gz = (n)=>`${G[n % 10]}${Z[n % 12]}`;
const HORSE = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };

function board(d, sun, t, mo){
	const day = gz(d);
	const head = d - (d % 10);
	const time = `${G[(((d % 5) * 2) + t) % 10]}${Z[t]}`;
	const month = `甲${Z[mo]}`;
	const objects = ['Sun', 'Moon'].map((id, i)=>({ id, sign: SIGNS[(sun + i * 5) % 12], signlon: 12, lon: ((sun + i * 5) % 12) * 30 + 12, su28: '角' }));
	const nongli = { dayGanZi: day, monthGanZi: month, year: gz(d + 7), time, jieqi: '' };
	return [{
		fourColumns: { year: { ganzi: gz(d + 7) }, month: { ganzi: month }, day: { ganzi: day }, time: { ganzi: time } }, nongli,
		xun: { 旬首: gz(head), 旬尾: gz(head + 9), 旬空: `${Z[(head + 10) % 12]}${Z[(head + 11) % 12]}`, 旬丁: gz(head + 3), 遁丁: gz(head + 3) },
		gods: { 驿马: [HORSE[day[1]]] }, godsGan: {}, godsMonth: {}, godsZi: {}, godsYear: {}, season: {},
	}, { isDiurnal: t > 3 && t < 10, nongli, objects }];
}

const said = (()=>{
	const out = {};
	let boards = 0;
	for(let d = 0; d < 60; d += 1){
		for(let sun = 0; sun < 12; sun += 1){
			for(let k = 0; k < 3; k += 1){
				const [lr, chart] = board(d, sun, (d + sun + k * 5) % 12, (sun * 7 + d + k) % 12);
				const b = buildLiuRengReferenceBundle(lr, chart, 2, { year: gz(d + sun) }, undefined, { benMingBranch: Z[(d + k) % 12] });
				boards += b.sanChuan && b.sanChuan.cuang && b.sanChuan.cuang.length ? 1 : 0;
				[['overview', b.overview], ['dage', b.dage], ['xiaoju', b.xiaoju], ['bifa', matchBiFa(b.context)]].forEach(([kind, list])=>{
					(list || []).forEach((x)=>{ (x.evidence || []).concat(x.note || [], x.name || [], x.title || []).forEach((s)=>{ if(s){ out[s] = kind; } }); });
				});
			}
		}
	}
	return { out, boards };
})();

it('课都起得出来,依据够多', ()=>{
	expect(said.boards).toBeGreaterThan(2000);
	expect(Object.keys(said.out).length).toBeGreaterThan(400);
});
it('每一条都有英文', ()=>{
	const left = Object.keys(said.out).filter((s)=>/[一-鿿]/.test(toEn(s, 'liureng')));
	expect(left).toEqual([]);
});
it('每一条都有日文(不是只换了字形)', ()=>{
	// 毕法的句目是《毕法赋》原句,照汉文写;「日干：甲」这类只列名目的,汉字即日文
	const left = Object.keys(said.out).filter((s)=>said.out[s] !== 'bifa' && s !== '见机' && /[临见乘入也]|大凶，|^孟寅|^春辰/.test(s) && toJa(s, 'liureng') === toJaKanji(s));
	expect(left).toEqual([]);
});

// 右栏「概览」与点开一支的「取象」卡:四时旺衰、空亡、遁干、年命、间传、神煞、类象 —— 不靠碰巧起到哪一课,取值全过一遍
it('概览与取象卡里的每一句也都有英文', ()=>{
	const all = new Set();
	const eat = (o, k)=>{
		if(typeof o === 'string'){ if(o.length > 1 && !/^(color|key|id|cls|luck)$/.test(k || '')){ all.add(o); } return; }
		if(o && typeof o === 'object'){ Object.keys(o).forEach((x)=>eat(o[x], Array.isArray(o) ? k : x)); }
	};
	const branches = Z.split('');
	const stems = G.split('');
	['木', '火', '土', '金', '水'].forEach((w)=>branches.forEach((m)=>{ eat(judgeKongWang(w, m)); eat(judgeKongWang(w, m, 'huotu')); }));
	branches.forEach((a)=>branches.forEach((b)=>{
		branches.forEach((c)=>eat(detectJianChuan([a, b, c])));
		eat(computeMonthShenSha(a, [b])); eat(computeYearShenSha(a, 'sanyuan', [b])); eat(computeYearShenSha(a, 'taisui', [b]));
	}));
	stems.forEach((g)=>branches.forEach((z)=>{
		const x = buildXiangContext(z, g, '');
		eat({ ...x, wuxingXiang: null, branch: '' });
		if(x.wuxingXiang){ all.add(`${x.wuxing}（${x.wuxingXiang.keyword}）`); all.add(`人物：${x.wuxingXiang.person}；身体：${x.wuxingXiang.body}；事：${x.wuxingXiang.affair}`); }
		eat(computeFrontendShenSha(g, z, []));
		branches.forEach((u)=>{
			const up = { [z]: u, 子: u };
			const ctx = { dayGan: g, runYearBranch: z, benMingBranch: z, branchUpMap: up, xunKongBranches: [u, '丑'], sanChuanBranches: [z, u, '子'], courseBranches: [], xunGanMap: { [z]: g, 子: '丁' }, ke1Up: u, ke3Up: u };
			eat(analyzeKongLocations(ctx)); eat(analyzeDunGan(ctx)); eat(analyzeNianMing(ctx)); eat(analyzeNianMing({ ...ctx, sanChuanBranches: [] })); eat(detectGuiSpecials(ctx));
		});
	}));
	['六亲', '方位', '五行', '驿马', '天将', '取象', '类象', '刑冲合害', '刑冲破害合·断用', '五行取象'].forEach((s)=>all.add(s));
	expect(all.size).toBeGreaterThan(300);
	expect(Array.from(all).filter((s)=>/[一-鿿]/.test(toEn(s, 'liureng').replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, '')))).toEqual([]);
});
