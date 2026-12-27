// 小成图的报告,一页看完:九宫天盘、用宫推导、四象与应期;起卦步骤与应期逐步推法收在完整档。
import { table, kvs, section, list, join, strong, raw, isBlankCell, quoteText } from '../cells';
import { infoHead, restSections } from './kit';
import { lunarText } from './xiaoshuKit';

const [WEN, QI, BU, TUI, XIANG, YING, GU] = ['问事', '起卦', '佈局', '推导', '四象', '应期', '股市'];
const DI = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离' };
const palace = (n)=>`${DI[n]}宫（${n}）`;

export function buildXiaochengtuDoc(snap){
	const tian = {};
	snap.lines(BU).forEach((l)=>l.split('|').forEach((x)=>{ const m = x.trim().match(/^([1-9])([乾兑离震巽坎艮坤])$/); if(m){ tian[m[1]] = m[2]; } }));
	if(!Object.keys(tian).length){ return null; }
	const qi = snap.lines(QI);
	const hx = (qi.find((l)=>/^本卦：/.test(l)) || '').match(/^本卦：(.+?)；之卦：(.+?)；动爻：(.+)$/) || [];
	const pillars = (snap.kv(QI, '四柱').match(/(..)年 (..)月 (..)日 (..)时/) || []).slice(1);
	const ask = (snap.lines(WEN)[0] || '').match(/^所问[:：](.+)$/);
	const moves = hx[3] && hx[3] !== '无' ? hx[3].split('、').map(Number) : [];
	const head = [ask ? { k: '所问', v: raw(ask[1]) } : null]
		.concat(infoHead({ ...snap, kvs: (t)=>(t === QI ? snap.kvs(QI).filter((it)=>it.k === '起卦时间') : snap.kvs(t)) }, { from: QI, when: '起卦时间' }))
		.concat([
			{ k: '本卦', v: hx[1] }, { k: '之卦', v: moves.length || hx[1] !== hx[2] ? hx[2] : '与本卦同，无动爻' },
			{ k: '动爻', v: moves.length ? list(moves.map((n)=>['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'][n - 1])) : '' },
			{ k: '四柱', v: pillars.length ? join(pillars.map((v, i)=>({ k: 'gzu', v, u: '年月日时'.charAt(i) })), ' ') : '' },
			{ k: '农历', v: lunarText(snap.kv(QI, '农历')) },
			{ k: '起法', v: (snap.lines(QI).find((l)=>/^起法说明/.test(l)) || '').replace(/^起法说明：/, '') },
		]).filter((it)=>it && !isBlankCell(it.v));

	const tui = snap.lines(TUI);
	const zhu = (tui.find((l)=>/^用宫所主/.test(l)) || '').match(/^用宫所主：(\d)宫.\((.+?)·(.+?)\)，宫主(.+)$/) || [];
	const chainLine = tui.find((l)=>/^用宫 \d/.test(l)) || '';
	const yong = (chainLine.match(/^用宫 (\d)/) || [])[1] || zhu[1];
	const chain = (chainLine.replace(/^用宫 \d\(.\)[:：]/, '').match(/(.)宫(.)卦/g) || []).map((x)=>[x[0], x[2]]);
	const fixed = /伏位不动/.test(chainLine);
	const side = (tui.find((l)=>/^伏位旁推/.test(l)) || '').match(/旁宫(.)\((\d)\)得天盘(.)卦/);
	const step = {};
	if(!fixed){ chain.forEach(([d], i)=>{ const n = Object.keys(DI).find((k)=>DI[k] === d); if(n && !step[n]){ step[n] = i + 1; } }); }

	const board = section('jiugong', 'chart', '九宫', table(['宫', '天盘', '用宫与推次'], [4, 9, 2, 3, 7, 8, 1, 6].map((n)=>{
		const mark = [`${n}` === `${yong}` ? '用宫' : '', step[n] ? `第 ${step[n]} 推` : ''].filter(Boolean);
		const row = [palace(n), tian[n] || '', mark.length ? list(mark) : ''];
		return `${n}` === `${yong}` ? row.map(strong) : row;
	})), { from: [BU] });

	const derive = section('tuidao', 'pattern', '用宫推导', kvs([
		{ k: '用宫', v: yong ? strong(palace(yong)) : '', hint: zhu[2] ? join([zhu[2], zhu[3]], ' · ') : '' },
		{ k: '宫主', v: zhu[4] },
		{ k: '正推', v: fixed ? '天地盘相同，伏位不动' : (chain.length ? list(chain.map(([d, g])=>`${d}宫得${g}`), ' → ') : ''), hint: fixed ? '' : '到此而止' },
		{ k: '旁推', v: side ? `${side[1]}宫得${side[3]}` : '' },
	]), { from: [TUI] });

	const four = snap.lines(XIANG).map((l)=>l.match(/^(本卦|之卦)(.+?)：(.)\((.)·(.+?)；上(.)下(.)；(得配|失配)为(.)：(.)\)$/)).filter(Boolean);
	const same = four.length === 2 && four[0].slice(2).join() === four[1].slice(2).join();
	const images = section('sixiang', 'pattern', '四象', four.length ? table(['卦', '四象', '其势', '上卦、下卦', '阴阳', '断'], (same ? four.slice(0, 1) : four).map((m)=>[join([same ? '本卦、之卦' : m[1], m[2]], ' '), strong(m[3]), join([m[5], `主${m[4]}`], ' · '), quoteText(`上${m[6]}下${m[7]}`, { ink: true }), join([m[8], `为${m[9]}`], ' · '), strong(m[10])])) : null, { from: [XIANG] });

	const yq = snap.lines(YING);
	const get = (re)=>{ const l = yq.find((x)=>re.test(x)); return l ? l.match(re) : null; };
	const sum = get(/^数占：正推链宫数相加 = (\d+)/);
	const xun = get(/^三分定旬：用宫得.卦 → (.)旬$/);
	const half = get(/^两分定半月\(升降\)：用宫得.卦 → (前半|后半)月/);
	const when = get(/^应期推演\(.*?\)：(.+)$/);
	const steps = yq.map((l)=>l.match(/^(起宫|正推得日卦|日候选|三分定旬|旁推得月卦|两分定支|定支|定月)[:：](?!用宫得)(.+)$/)).filter(Boolean);
	const timing = section('yingqi', 'timeline', '应期', kvs([
		{ k: '应期推演', v: when ? strong(when[1]) : '', hint: '依古籍载例归纳' },
		{ k: '数占', v: sum ? raw(sum[1]) : (yq.some((l)=>/^伏位不动/.test(l)) ? '伏位不动，参看旁推' : ''), hint: sum ? '正推各宫之数相加，问数以此应' : '' },
		{ k: '三分定旬', v: xun ? `${xun[1]}旬` : '' },
		{ k: '两分定半月', v: half ? `${half[1]}月` : '' },
	]), { from: [YING] });
	const how = section('yingqibu', 'detail', '应期逐步推法', steps.length ? table(['步', '推法'], steps.map((m)=>[m[1], quoteText(m[2], { ink: true })])) : null, { level: 'full', from: [YING] });

	const cast = qi.map((l)=>l.match(/^(第\d爻|上卦|下卦|主卦上|主卦下|变卦上|变卦下):(.+) → ([^→]+)$/)).filter(Boolean);
	const casting = section('qigua', 'detail', '起卦步骤', cast.length ? table(['步', '经过', '所得'], cast.map((m)=>[m[1].replace(/^第(\d)爻$/, (a, n)=>`${'初二三四五上'.charAt(n - 1)}爻`), m[2].replace(/ ÷8 余 (\d)$/, '，除以 8 余 $1'), /^\d$/.test(m[3]) ? raw(m[3]) : m[3]])) : null, { level: 'full', from: [QI] });

	const gu = snap.lines(GU);
	const stock = section('gushi', 'pattern', '股市', kvs(gu.map((l)=>{
		let m;
		if((m = l.match(/^研判·(开盘|收盘)：(?:用宫天盘|正推末卦)(.) → (.)\(幅度(.)\)$/))){ return { k: m[1], v: join([m[2], strong(`看${m[3]}`), `幅度${m[4]}`], ' · ') }; }
		if((m = l.match(/^幅度三分：(.) 主爻位 (.) · 幅度(.)$/))){ return { k: '本卦上卦', v: join([m[1], `主爻在${m[2]}`, `幅度${m[3]}`], ' · ') }; }
		if((m = l.match(/^涨跌两分：上卦(.) → (.)$/))){ return { k: '涨跌', v: `看${m[2]}` }; }
		if((m = l.match(/^K线定用宫：(.+?) → (.)宫\((\d)\)$/))){ return { k: 'K 线定用宫', v: palace(m[3]), hint: m[1] }; }
		return { k: 'K 线定用宫', v: l.replace(/^K线/, '') };
	})), { from: [GU] });

	const kj = (snap.lines(XIANG).find((l)=>/^闢卦细判口径/.test(l)) || '').replace(/^.*?：/, '');
	return {
		key: 'xiaochengtu', tech: '小成图', title: '小成图', termNotes: true, head,
		sections: [board, derive, images, stock, timing, how, casting, ...restSections(snap, [WEN, QI, BU, TUI, XIANG, YING, GU]),
			section('ciyi', 'glossary', '词义与口径', [kvs([
				{ k: '天盘', v: '各宫所得之卦；宫名是洛书地盘之卦。中宫无卦。' },
				{ k: '正推', v: '看用宫得何卦，再到那一卦的本宫去看，直到重复或天地盘相同。' },
				{ k: '四象', v: '往是上下皆升，來是上下皆降，闔是上降下升，闢是上升下降。' },
				{ k: '得配', v: '上下卦一阴一阳为得配，同阴同阳为失配。' },
				four.some((m)=>m[3] === '闢') ? { k: '闢卦细判', v: kj } : null,
			])], { from: [BU, TUI, XIANG] })].filter(Boolean),
	};
}
