// 主功能起出来的那张盘 → 可逐项核对的几件事(从 AI 导出 / 挂载同一份正文里取,正文就是主功能页所见那张盘)。
// 夹具 fixtures/mainChartFacts.json 的来历:同一批时刻 × 两套口径各跑一遍
//   ./horosa batch 时刻.csv --kind timepoint -t liureng,qimen,taiyi,sanshiunited,huangli --options @口径.json --no-settings -o 主盘.jsonl
//   ./horosa batch 时刻.csv -t bazi,ziwei --options @口径.json --no-settings -o 主盘.jsonl
// 再由 zeriMainChartParity.test.js 在给了 ZERI_MAIN_DIR(上面几个 jsonl 与 cases.csv 所在目录)时读出要紧的几项存下。
const grab = (text, re)=>{ const m = re.exec(text || ''); return m ? m[1].trim() : ''; };
const all = (text, re)=>{ const out = []; let m; const r = new RegExp(re.source, 'g'); while((m = r.exec(text || ''))){ out.push(m); } return out; };
const simp = (s)=>`${s}`.replace(/陽/g, '阳').replace(/陰/g, '阴').replace(/遁/g, '遁').replace(/大將/g, '大将').replace(/對/g, '对');
const section = (text, name)=>{
	const i = (text || '').indexOf(`[${name}]`);
	if(i < 0){ return ''; }
	const rest = text.slice(i + name.length + 2);
	const j = rest.search(/\n\[[^\]\n]+\]/);
	return j < 0 ? rest : rest.slice(0, j);
};
const pillars = (text)=>grab(text, /四柱：([^\n]+)/).replace(/[年月日时]/g, '') || grab(text, /干支：(年[^\n]+)/).replace(/[年月日时]/g, '');

export function liurengFacts(text){
	const rows = all(text, /\| \d+ \| (.) \| (.) \| (\S+) \|/);
	const chuan = all(text, /\| [初中末]传 \| (\S+) \| (\S+) \| (\S+) \|/);
	return {
		pillars: pillars(text),
		yuejiang: grab(text, /月将：(.)/),
		tian: rows.map((m)=>m[2]).join(''),
		jiang: rows.map((m)=>m[3]).join(' '),
		ke: all(text, /[一二三四]课：地盘=.，天盘=(.)/).map((m)=>m[1]).join(''),
		keName: grab(text, /课式：(\S+)/),
		chuan: chuan.map((m)=>m[1]).join(' '),
		liuqin: chuan.map((m)=>m[2]).join(' '),
		chuanJiang: chuan.map((m)=>m[3]).join(' '),
		kong: grab(text, /\| 旬空 \| (\S+) \|/),
		ding: grab(text, /\| 遁丁 \| (\S+) \|/),
		sha: ['基础神煞', '干煞', '月煞', '支煞', '岁煞'].map((n)=>all(section(text, n), /\n\| (\S+) \| ([子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸]) \|/).map((m)=>`${m[1]}${m[2]}`).join(' ')).filter(Boolean).join(' '),
		dage: all(section(text, '大格'), /\n\d+\. (\S+)/).map((m)=>m[1]).join(' '),
		xiaoju: all(section(text, '小局'), /\n\d+\. (\S+)/).map((m)=>m[1]).join(' '),
	};
}

export function taiyiFacts(text){
	const t = simp(text);
	return {
		pillars: pillars(t),
		ju: grab(t, /局式：(阳遁\S+?局|阴遁\S+?局)/),
		yuan: grab(t, /纪元：\S*·(\S元)/),
		gong: grab(t, /太乙：(.)宫（太乙数/),
		num: grab(t, /太乙：.宫（太乙数(\d+)）/),
		wenchang: grab(t, /文昌：(.)/),
		shiji: grab(t, /始击：(.)/),
		jishen: grab(t, /计神：(.)/),
		heshen: grab(t, /合神：(.)/),
		suan: ['主算', '客算', '定算'].map((k)=>grab(t, new RegExp(`${k}：(\\d+)`))).join(' '),
		jiang: ['主大将', '客大将'].map((k)=>grab(t, new RegExp(`${k}·.\\((\\d+)宫\\)`))).join(' '),
		sheng: grab(t, /主客胜负：(\S+)/),
		nayin: grab(t, /纳音：时柱 (\S+)/),
		wuzi: grab(t, /五子元：(\S+)/),
		ji: grab(t, /君臣民基：(\S+)/), shen: grab(t, /四神\/天乙\/地乙\/直符\/飞符：(\S+)/), fu: grab(t, /五福\/帝符\/太尊\/飞鸟：(\S+)/), san: grab(t, /天皇\/天时\/五行：(\S+)/),
		you: `${grab(t, /三风\/五风\/八风：(\S+)/)} ${grab(t, /大游\/小游：(\S+)/)}`,
		can: ['主参将', '客参将'].map((k)=>grab(t, new RegExp(`${k}·.\\((\\d+)宫\\)`))).join(' '),
		shuli: ['主', '客', '定'].map((k)=>grab(t, new RegExp(`数理\\(主\\/客\\/定算\\)：[^\\n]*?${k}\\[([^\\]]*)\\]`))).join('|'),
		ehui: grab(t, /\n厄会：([^\n]+)/),
	};
}

export function qimenFacts(text){
	const rows = all(text, /\| ((?:巽4|离9|坤2|震3|中5|兑7|艮8|坎1|乾6))宫 \| (\S+) \| (\S+) \| (\S+) \| (\S+) \| (\S+) \|/).slice(0, 9);
	return {
		pillars: pillars(text),
		ju: grab(text, /局数：(\S+)/),
		zhifu: grab(text, /值符：(\S+)/),
		zhishi: grab(text, /值使：(\S+)/),
		xun: grab(text, /旬首：.*日旬([\u4e00-\u9fa5]{2})/),
		futou: grab(text, /符头：(\S+)/),
		kong: grab(text, /空亡宫：([^\n]+)/).replace(/宫空亡/g, '').replace(/、/g, ' '),
		palaces: rows.map((m)=>`${m[1]}${m[2]}${m[3]}${m[4]}${m[5]}${m[6]}`).join(' '),
		bing: grab(text, /盘型：(\S+?局)/),
		sha: grab(text, /神煞全量：([^\n]+)/).replace(/-/g, '').replace(/\s+/g, ' '),
		ge: '乾坎艮震巽离坤兑'.split('').map((g)=>{
			const m = new RegExp(`\\n${g}宫：\\n([\\s\\S]*?)十干克应`).exec(section(text, '八宫详解').length > 200 ? section(text, '八宫详解') : text.slice(text.lastIndexOf('[八宫详解]')));
			return m ? `${g}${all(m[1], /\n- (\S+?)：/).map((x)=>x[1]).join('/')}` : g;
		}).join(' '),
	};
}

export function sanshiFacts(text){
	const part = (a, b)=>{ const i = text.indexOf(`\n[${a}]`); const j = b ? text.indexOf(`\n[${b}]`) : -1; return i < 0 ? '' : text.slice(i, j < 0 ? undefined : j); };
	const plain = (s)=>s.replace(/\n■ ([^\n]+)/g, '\n[$1]');
	const lr = plain(text.slice(0, text.indexOf('\n[七政]')));
	const lrRest = liurengFacts(lr);
	['dage', 'xiaoju', 'sha'].forEach((k)=>delete lrRest[k]);
	return { lr: lrRest, qm: qimenFacts(`${plain(part('奇门遁甲', '太乙'))}`), ty: taiyiFacts(plain(part('太乙', '紫微四化'))) };
}

export function huangliFacts(text){
	return {
		pillars: pillars(text),
		lunar: grab(text, /农历：\S+年(\S+)/),
		yi: grab(text, /\n宜：([^\n]+)/),
		ji: grab(text, /\n忌：([^\n]+)/),
		jianchu: grab(text, /建除十二神：(.)/),
		shen: grab(text, /黄黑道值神：(\S+)（/),
		dao: grab(text, /黄黑道值神：\S+（(\S+?)·/),
		xiu: grab(text, /二十八宿：(.)/),
		nayin: grab(text, /\n纳音：(\S+)/),
		sha: grab(text, /煞([东南西北])/),
		jishen: grab(text, /吉神宜趋：([^\n]+)/),
		liuyao: grab(text, /六曜：(\S+)/),
		xiong: grab(text, /凶煞宜忌：([^\n]+)/),
		star9: grab(text, /九星值日：(.)/),
		chong: grab(text, /冲煞：冲(.)/),
		yue: grab(text, /月相：(\S+)/),
		hours: all(section(text, '时辰吉凶'), /\| .(.) \| \S+ \| (吉|凶) \|/).map((m)=>`${m[1]}${m[2]}`).join(' '),
	};
}

export function baziFacts(text){
	const rows = all(text, /\| ([年月日时])柱 \| (\S+) \| (\S+) \| (\S+) \| (\S+) \| (\S+) \| (\S+) \| (\S+) \| (\S+) \|/);
	const pick = (i)=>rows.map((m)=>m[i]).join(' ');
	return {
		pillars: pick(2), cang: pick(3), shishen: rows.map((m)=>m[4].split('·')[0]).join(' '), nayin: pick(5), xingyun: pick(7), kong: pick(9),
		ming: grab(text, /命宫：(..)/), tai: grab(text, /胎元：(..)/), shen: grab(text, /身宫：(..)/),
		shensha: ['年', '月', '日', '时'].map((z)=>grab(section(text, '神煞（四柱与三元）'), new RegExp(`${z}柱：整柱=([^；]*)`)).replace(/、/g, '/')).join(' '),
		lunar: grab(text, /农历：\S+年(\S+)/),
		jie: grab(text, /\n?(\S\S后第\d+天)/),
	};
}

export function ziweiFacts(text){
	const rows = all(text, /\| (\S+?)宫·(\S+) \| (\S)(\S) \| \S+ \| ([^|\n]+) \|/);
	const MAIN = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
	const where = {};
	rows.forEach((m)=>{ m[5].split('、').forEach((s)=>{ const name = /^[^（·]+/.exec(s.trim())[0]; where[name] = m[4]; }); });
	return {
		pillars: grab(text, /四柱：([^\n]+)/),
		ju: grab(text, /命局：\S+ (\S+)/),
		ming: grab(text, /命宫：命宫（.(.)）/),
		shen: grab(section(text, '身宫'), /（.(.)）/),
		mingZhu: grab(text, /命主：(\S+)/), shenZhu: grab(text, /身主：(\S+)/),
		dou: grab(text, /\n斗君：(\S+)/),
		phase: rows.filter((m)=>m[1] === '命').map((m)=>m[2]).join(''),
		stars: MAIN.map((s)=>`${where[s] || '—'}`).join(''),
		six: ['天魁', '天钺', '左辅', '右弼', '文昌', '文曲', '禄存', '天马', '擎羊', '陀罗', '火星', '铃星', '地空', '地劫'].map((s)=>where[s] || '—').join(''),
		names: rows.map((m)=>`${m[4]}${m[1]}`).sort().join(' '),
		hua: ['禄', '权', '科', '忌'].map((h)=>{ let hit = '——'; rows.forEach((m)=>m[5].split('、').forEach((x)=>{ if(x.indexOf(`生年${h}`) > 0){ hit = `${/^[^（·]+/.exec(x)[0]}${m[4]}`; } })); return hit; }).join(' '),
		bright: MAIN.map((n)=>{ let b = '—'; rows.forEach((m)=>m[5].split('、').forEach((x)=>{ if(x.indexOf(n) === 0){ b = grab(x, /·(\S+)$/) || '—'; } })); return b; }).join(' '),
		geju: all(`${section(text, '命中格局')}`, /\n([^\s（：]+)（([^\n）]*)）：/).map((m)=>`${m[1]}${/·破$/.test(m[2]) ? '*' : ''}`).join(' '),
		lai: grab(section(text, '来因宫'), /(\S+?)宫（/),
	};
}

export const FACTS = { liureng: liurengFacts, taiyi: taiyiFacts, qimen: qimenFacts, sanshiunited: sanshiFacts, huangli: huangliFacts, bazi: baziFacts, ziwei: ziweiFacts };

// ── 扫描判条件用的那张盘 → 同样几件事(字段名与上面一一对上)──
const gz4 = (four)=>['year', 'month', 'day', 'time'].map((k)=>{ const p = (four || {})[k]; return typeof p === 'string' ? p : ((p && (p.ganzi || p.ganZhi)) || ''); }).join(' ');
const PALACE9 = ['巽4', '离9', '坤2', '震3', '中5', '兑7', '艮8', '坎1', '乾6'];

export function liurengScanFacts(pan){
	const L = pan.layout;
	return {
		pillars: gz4(pan.fourColumns),
		yuejiang: L.yue,
		tian: L.upZi.join(''),
		jiang: L.houseTianJiang.join(' '),
		ke: pan.ke.lines.map((s)=>/天盘=(.)/.exec(s)[1]).join(''),
		keName: pan.sanChuan.name,
		chuan: pan.sanChuan.cuang.join(' '),
		liuqin: pan.sanChuan.liuQin.join(' '),
		chuanJiang: pan.sanChuan.tianJiang.join(' '),
		kong: pan.xun['旬空'],
		ding: pan.xun['遁丁'],
	};
}
export function taiyiScanFacts(pan){
	const g = pan.ganzhi || {};
	return {
		pillars: [g.year, g.month, g.day, g.time].join(' '),
		ju: pan.kook.text, gong: pan.taiyiPalace, num: `${pan.taiyiNum}`,
		wenchang: pan.skyeyes, shiji: pan.sf, jishen: pan.jigod, heshen: pan.hegod,
		suan: `${pan.homeCal} ${pan.awayCal} ${pan.setCal}`,
		jiang: `${pan.homeGeneral} ${pan.awayGeneral}`, can: `${pan.homeVGen} ${pan.awayVGen}`,
		ji: [pan.kingbase, pan.officerbase, pan.pplbase].join('/'),
		shen: [pan.fgd, pan.skyyi, pan.earthyi, pan.zhifu, pan.flyfu].join('/'), san: [pan.tianhuang, pan.tianshi, pan.wuxing].join('/'),
		fu: [pan.wufuPalace, pan.kingfu, pan.taijun, pan.flybird].join('/'),
		you: `${[pan.threewindPalace, pan.fivewindPalace, pan.eightwindPalace].join('/')} ${pan.bigyoPalace}/${pan.smyoPalace}`,
	};
}
export function qimenScanFacts(pan){
	const g = pan.ganzhi || {};
	const dash = (x)=>x || '—';
	return {
		pillars: [g.year, g.month, g.day, g.time].join(' '),
		ju: pan.juText, zhifu: pan.zhiFu, zhishi: pan.zhiShi,
		xun: pan.xunShou, futou: pan.fuTou,
		kong: (pan.kongWangPalaces || []).map((n)=>PALACE9[n - 1]).join(' '),
		palaces: PALACE9.map((name, i)=>{ const c = pan.cells.find((x)=>x.palaceNum === i + 1); return `${name}${dash(c.tianGan)}${dash(c.god)}${dash(c.door)}${dash(`${c.tianXing || ''}`.replace(/^天/, ''))}${dash(c.diGan)}`; }).join(' '),
	};
}
export function sanshiScanFacts(pan){
	return { lr: liurengScanFacts(pan.liureng), qm: qimenScanFacts(pan.qimen), ty: taiyiScanFacts(pan.taiyi) };
}
export function baziScanFacts(pan){
	const four = pan.four;
	const Z = ['year', 'month', 'day', 'time'];
	const has = (p)=>(p && (p.ganzi || p.ganZhi)) || '';
	return {
		pillars: gz4(four),
		nayin: Z.map((k)=>four[k].naying).join(' '),
		kong: Z.map((k)=>four[k].xunEmpty).join(' '),
		ming: has(four.ming), tai: has(four.tai), shen: has(four.shen),
		jie: pan.nongli.jiedelta,
	};
}
export function ziweiScanFacts(pan){
	const MAIN = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
	const SIX = ['天魁', '天钺', '左辅', '右弼', '文昌', '文曲', '禄存', '天马', '擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];
	const where = {};
	pan.houses.forEach((h)=>{ ['starsMain', 'starsAssist', 'starsEvil', 'starsOthersGood', 'starsOthersBad', 'starsSmall'].forEach((k)=>(h[k] || []).forEach((s)=>{ where[(s && s.name) || s] = h.ganzi.charAt(1); })); });
	const life = pan.houses[pan.lifeHouseIndex];
	return {
		pillars: gz4(pan.fourColumns),
		ju: pan.wuxingJuText, ming: life.ganzi.charAt(1), shen: pan.houses[pan.bodyHouseIndex].ganzi.charAt(1),
		mingZhu: pan.lifeMaster, shenZhu: pan.bodyMaster, dou: pan.doujun, phase: life.phase,
		stars: MAIN.map((s)=>where[s] || '—').join(''),
		six: SIX.map((s)=>where[s] || '—').join(''),
		names: pan.houses.map((h)=>`${h.ganzi.charAt(1)}${h.name.replace(/宫$/, '')}`).sort().join(' '),
		hua: ['禄', '权', '科', '忌'].map((h)=>`${pan.birthSihua[h]}${where[pan.birthSihua[h]] || '—'}`).join(' '),
	};
}
