// 中栏顶上那几行:这套房子用这一法看,结论是什么。全部由现成的计算结果拼成,不另加断语;
//   缺了什么就说缺什么,并给一个能直接点的去处(todo.focus = 左栏那一项的字段名)。
import { NUM_GUA } from '../liqiWorkspace/options';
import { huangquanOf } from '../sanhe';
import { GONG_GUA } from '../fengshuiData';
import { GONG_DIR } from './boardGeom';

const JX = (jx)=>(jx === 'good' || jx === 'bad' ? jx : '');
const GE_LEAD = {
	旺山旺向: '当运的山星在坐方、向星在向方，丁财两旺。坐方要有山或高楼，向方要见水或开阔。',
	上山下水: '当运的山星落到向方、向星落到坐方，正好颠倒，主损丁破财。',
	双星到向: '当运的山星、向星都在向方，利财，丁要看外面的山。向方见水、水外又有山，才丁财两旺。',
	双星到坐: '当运的山星、向星都在坐方，利丁，财要看屋后的水。坐方见水、水后又有高地兜住，才丁财两旺。',
	'其他/侧局': '当运的山星、向星都不在坐方和向方，要看它们落在哪一宫，再论那一方有没有山、有没有水。',
};
const zhuTodo = { label: '填上命主', focus: 'zhuYear' };

const MAKE = {
	xuankong: (r)=>({
		title: r.ge === '其他/侧局' ? '旺星不在坐向' : r.ge,
		tone: r.ge === '旺山旺向' ? 'good' : (r.ge === '上山下水' ? 'bad' : ''),
		lead: GE_LEAD[r.ge] || '',
		tags: r.flags.map((f)=>({ t: f.label, tone: f.nature === 'mild' ? '' : f.nature })),
		more: r.shousha && r.shousha.rows.length ? { t: r.shousha.verdict.text, tone: JX(r.shousha.verdict.jx) } : null,
	}),
	bazhai: (r, S, v)=>{
		if(r.faMai === 'sanyuan' && r.sanyuan){ return { title: `坐${v.zuo} · ${r.zhaiGroup}`, lead: r.sanyuan.verdict.text, tone: JX(r.sanyuan.verdict.jx), todo: S.bazhaiDeep.doorGua ? null : { label: '选大门在哪一卦', focus: 'doorGua' } }; }
		const ji = ['生气', '延年', '天医'].map((n)=>{ const p = r.palaces.find((x)=>x.name === n); return p ? `${GONG_DIR[p.gong]}（${n}）` : ''; }).filter(Boolean).join('、');
		return {
			title: r.zhaiGroup, tone: '',
			lead: `最好的三方：${ji}。`,
			more: r.lunMing === false ? { t: '只论宅，不论命。' } : (r.match ? { t: `${v.zhuYear}年${v.zhuMale ? '男' : '女'}，${NUM_GUA[r.mingGua] || r.mingGua}命，${r.mingGroup}。${r.match.text}。`, tone: r.match.same ? 'good' : 'bad' } : { t: '还没填命主，只看得到宅，看不到人和宅合不合。' }),
			todo: r.lunMing !== false && !r.match ? zhuTodo : null,
		};
	},
	mingli: (r)=>({
		title: r.match.verdict.text, tone: JX(r.match.verdict.jx),
		lead: `${r.ming.gua}命住${r.zhai.zuoGua}宅，${r.match.groupText}。`,
		more: { t: `对这个人有利的四方：${r.jiFang.map((f)=>`${GONG_DIR[f.gong]}（${f.star}）`).join('、')}。` },
	}),
	zibai: (r)=>{
		const at = (list, n)=>{ const p = (list || []).find((x)=>x.star === n); return p ? (p.gong === 5 ? '中宫' : `${GONG_DIR[p.gong]}方`) : ''; };
		return {
			title: `${r.yearCenterStar}入中`, tone: '',
			lead: `${r.year}年五黄到${at(r.yearPalaces, 5)}，二黑到${at(r.yearPalaces, 2)}，这两处不宜动土。`,
			more: { t: `一白到${at(r.yearPalaces, 1)}，六白到${at(r.yearPalaces, 6)}，八白到${at(r.yearPalaces, 8)}，九紫到${at(r.yearPalaces, 9)}。` },
			tags: [r.monthPalaces ? { t: `${r.month}月五黄在${at(r.monthPalaces, 5)}` } : null, r.dayPalaces ? { t: `当日五黄在${at(r.dayPalaces, 5)}` } : null, r.hourPalaces ? { t: `当时五黄在${at(r.hourPalaces, 5)}` } : null].filter(Boolean),
		};
	},
	sanhe: (r, S, v)=>{
		const mine = (r.ring || []).find((c)=>`${c.shuangshan}`.indexOf(v.xiang) >= 0);
		const hq = huangquanOf(GONG_GUA[v.gZuo], [v.xiang]);   // 按这座宅自己的坐向说,不按宜立的那个向
		return {
			title: `${r.ju}`, tone: '',
			lead: r.xiangFa ? `水出${r.shuiKou}，${r.ju}宜立${r.xiangFa.shuangshan}向（${r.xiangFa.type}）。` : `水出${r.shuiKou}，属${r.ju}。`,
			more: mine ? { t: `这座宅向${v.xiang}，在本局属「${mine.stage}」位。`, tone: JX(mine.jx) } : null,
			tags: [hq.baYao ? { t: `坐${hq.baYao.zuoGua}，忌${hq.baYao.jiFang}方来水` } : null, hq.siDa ? { t: `向${hq.siDa[0].xiang}，忌${hq.siDa[0].jiFang}方去水` } : null].filter(Boolean),
		};
	},
	qiankun: (r)=>({
		title: r.heJu ? '合局，丁财两旺' : '还没合局', tone: r.heJu ? 'good' : '',
		lead: `先天位在${r.xianTian}，后天位在${r.houTian}，这两方要见来水；案劫在${r.anJie}，要去水。`,
		more: r.positions.some((p)=>p.water) ? null : { t: '还没填哪几方见水。点盘上一格就能填。' },
		tags: r.positions.filter((p)=>p.water).map((p)=>({ t: `${p.name}${p.water === 'come' ? '来水' : '去水'}`, tone: JX(p.jx) })),
	}),
	jinsuo: (r)=>{
		const none = r.palaces.every((p)=>p.actual === 'flat');
		return {
			title: none ? '还没填八方砂水' : `得位 ${r.deCount} / 8`, tone: none ? '' : (r.deCount >= 6 ? 'good' : (r.palaces.some((p)=>!p.deWei && p.actual !== 'flat') ? 'bad' : '')),
			lead: '坎、坤、震、巽四方要见砂（高），乾、兑、艮、离四方要见水（低）。',
			more: none ? { t: '点盘上一格，填那一方是砂是水。' } : null,
			tags: r.palaces.filter((p)=>p.actual !== 'flat').map((p)=>({ t: `${GONG_DIR[p.gong]}${p.actual === 'sand' ? '砂' : '水'}${p.deWei ? '得位' : '失位'}`, tone: p.deWei ? 'good' : 'bad' })),
		};
	},
	fuxing: (r)=>{
		const reg = r.palaces.filter((p)=>p.water);
		const good = (r.palaces || []).filter((p)=>p.jx === 'good').map((p)=>GONG_DIR[p.gong]).join('、');
		return {
			title: !reg.length ? `${r.startGua || r.benGua}卦起辅星` : (r.heFa ? '来去水都合' : '有来去水不合'), tone: !reg.length ? '' : (r.heFa ? 'good' : 'bad'),
			lead: `${good}四方是吉星，宜来水；其余四方宜去水。`,
			more: reg.length ? null : { t: '还没填哪几方见水。点盘上一格就能填。' },
			tags: reg.map((p)=>({ t: `${GONG_DIR[p.gong]}${p.water === 'come' ? '来水' : '去水'}`, tone: JX(p.verdictJx) })),
		};
	},
	jingyin: (r)=>({ title: r.jing ? `净${r.pureType}` : '阴阳驳杂', tone: JX(r.verdict.jx), lead: r.items.map((it)=>`${it.key}${it.shan}属${it.yy || '—'}`).join('，') + '。', more: { t: r.verdict.text, tone: JX(r.verdict.jx) } }),
	dagua: (r)=>({
		title: r.degInfo ? r.xiang.name : '还差向首度数', tone: '',
		lead: r.degInfo ? `向首 ${r.degInfo.deg0}°–${r.degInfo.deg1}° 是${r.xiang.name}，落在${r.degInfo.yao}爻；坐卦是${r.zuo.name}。` : `一卦只占五度多，光有坐向定不了卦。现在显示的是左边手选的${r.xiang.name}，坐卦${r.zuo.name}。`,
		tags: r.degInfo ? r.flags.map((f)=>({ t: f.label, tone: JX(f.jx) })) : [],
		todo: r.degInfo ? null : { label: '填向首度数', focus: 'deg' },
	}),
	xingshi: (r)=>({ title: `${r.total > 0 ? '+' : ''}${r.total}　${r.grade.text}`, tone: JX(r.grade.jx), lead: '左边逐项选定，分数随着变；没定的项算 0 分。' }),
	shuilong: (r)=>({ title: `${r.total > 0 ? '+' : ''}${r.total}　${r.grade.text}`, tone: JX(r.grade.jx), lead: `${r.pai.label}。${r.priority.text}。` }),
	zeri: (r)=>{
		const yg = r.yg;
		return {
			title: `${yg.yearGanZhi}年`, tone: '',
			lead: `这一年不能动的方位：${yg.jiDongGongs.map((g)=>GONG_DIR[g]).filter(Boolean).join('、')}。`,
			more: r.zuoShanCheck ? { t: r.zuoShanCheck.hits.length ? `坐${r.zuoShan}：${r.zuoShanCheck.text}。` : `坐${r.zuoShan}：本年不犯岁破、太岁、三煞、年五黄。`, tone: r.zuoShanCheck.hits.length ? 'bad' : 'good' } : null,
			tags: r.zaoming ? [{ t: `课评 ${r.zaoming.score} · ${r.zaoming.grade.text}`, tone: JX(r.zaoming.grade.jx) }] : [],
			todo: r.course ? null : { label: '挑一天看看', focus: 'zrOn' },
		};
	},
	liufa: (r)=>({ title: r.summary.text, tone: JX(r.summary.jx), lead: `六项里合 ${r.goodN} 项，违 ${r.badN} 项。`, more: { t: `${r.items[0].name}：${r.items[0].verdict}。`, tone: JX(r.items[0].jx) } }),
	luopan: (r, S, v)=>({
		title: `${r.deg.toFixed(1)}°`, tone: '', mono: true,
		lead: `地盘正针在${r.needles[0].shan}山，人盘中针在${r.needles[1].shan}山，天盘缝针在${r.needles[2].shan}山。`,
		more: { t: `指针${S.follow && S.follow.lp ? `停在坐山${v.zuo}` : '是你自己转的'}。拖着转，或用左右方向键一次转 0.1°。` },
	}),
	daxuankong: (r)=>({
		title: r.ju.key === 'he' ? '合局' : (r.ju.key === 'fan' ? '反局' : '还没定合局反局'), tone: JX(r.ju.jx),
		lead: `${r.center}入中${r.forward ? '顺' : '逆'}飞；正神 ${r.zhengStars.join('、')}，零神 ${r.lingStars.join('、')}。`,
		more: r.ju.key === 'none' ? { t: '还没填八方形势。点盘上一格，填那一方是满是空。' } : { t: r.ju.text, tone: JX(r.ju.jx) },
	}),
	huasha: (r)=>({
		title: r.total ? `查到 ${r.total} 项煞` : '没有查到煞', tone: JX(r.verdict.jx), lead: `${r.verdict.text}。`.replace(/。。$/, '。').replace(/在册/g, ''),
		more: { t: '气煞所在的方位安静不动，一般不出事；有门路、灶位、动土才要化解。' },
	}),
	zhaiduan: (r, S, v)=>({
		title: r.xiangShou ? `向首${GONG_DIR[v.gXiang]}，向星${r.xiangShou.star || '—'}${r.xiangShou.deLing ? '当令' : '不当令'}` : '还没排盘', tone: r.xiangShou && r.xiangShou.deLing ? 'good' : '',
		lead: r.xiangShou ? `格局是${r.xiangShou.ge}。` : '',
		more: { t: `${r.verdict.text}。`.replace(/。。$/, '。'), tone: JX(r.verdict.jx) },
	}),
};

export function headlineOf(school, result, params, view){
	const eyebrow = [view.text, view.jian && view.jian.over ? `兼${view.jian.zuoAdj}${view.jian.xiangAdj}` : '', view.yunText].filter(Boolean);
	const make = MAKE[school];
	if(!make || !result || result.available === false){ return { eyebrow, title: '', lead: '' }; }
	return { eyebrow, tags: [], ...make(result, params, view) };
}
