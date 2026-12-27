// 世俗盘(入宫、朔望、日月食、地区盘、恒星入境、吠陀、世运卜卦、行星周期)· 导出文档。
// 第一页:盘图、年主与四轴、各星所主世俗宫的判读、本盘种自己的断;其后本盘的相位宫位,底盘细节只进完整档。
import { raw, num, list, join, strong, mute, table, kvs, bullets, section, subhead, trimTable, isBlankCell } from '../cells';
import { whenCell, placeCell, solarCell } from '../castInfo';
import { nowParts, minutePart } from '../nowInfo';
import { fullName, canonSign, bodyOf } from '../natalFacts';
import { restSections, periodBar } from './kit';
import { CHART_SEGS, chartText, readChart, natalSections, basisOf } from './auxKit';
import { eclipseTypeCn } from '../../../../divination/mundane/eclipseTypes';
import { asWritten, cut, signCell as signCell0, signed, splitTop, SIGN } from './judgeKit';

const KIND = { 世俗入宫: '入宫盘', 新月图: '新月盘', 满月图: '满月盘', 日食图: '日食盘', 月食图: '月食盘', 地区盘: '地区盘', 行星周期: '行星周期', 恒星派入境: '恒星入境盘', 吠陀世运: '吠陀世运盘', 世运卜卦: '世运卜卦盘' };
const ANGLE_HOUSE = ['1', '4', '7', '10'];
// 底盘写「宝瓶、室女、牡羊」,本门的段写「水瓶、处女、白羊」:统一成前一种
const signCell = (v)=>signCell0(`${v || ''}`.replace(new RegExp(`^\\s*(${SIGN})`), (a, x)=>canonSign(x)));
// 「[地区盘·12世俗宫]（法国）」段名后面带了地名,认不成段名
export const mundaneText = (text)=>`${text || ''}`.replace(/^(\[地区盘·12世俗宫\])（.*）\s*$/m, '$1');
const pts = (v)=>list(`${v || ''}`.split(/\s*·\s*/));
const house = (v)=>({ k: 'house', v: Number(v) });
// 「当令(得时) +3，日光束下 -2」→ 当令 +3、日光束下 −2
const scoreItems = (v)=>list(`${v || ''}`.split(/[，,]\s*/).map((x)=>x.match(/^(.+?)(?:\((得时)\))? ([+-]?\d+)$/)).filter(Boolean).map((m)=>join([m[1], signed(m[3])], ' ')));
// 「♂/☿(♄)」→ 火星、水星(土星)
const GLYPH = { '☉': '太阳', '☽': '月亮', '☿': '水星', '♀': '金星', '♂': '火星', '♃': '木星', '♄': '土星', '♅': '天王星', '♆': '海王星', '♇': '冥王星' };
const natures = (v)=>list(`${v || ''}`.split('').map((c)=>GLYPH[c]).filter(Boolean), ' / ');
const signDeg = (s)=>{ const m = `${s}`.trim().match(new RegExp(`^(${SIGN})(?: ([\\d.]+)°)?$`)); return m ? (m[2] ? signCell(`${m[1]} ${m[2]}°`) : canonSign(m[1])) : s; };

// ── 世运周期表:每一种表一行写法,各列拆开。[列名, 正则, 各组怎么排]
const D = '(-?\\d+-\\d+-\\d+)';
const S = `((?:${SIGN})(?: [\\d.]+°)?)`;
const P = '(日|月|水|金|火|木|土|天|海|冥|北交|南交|福点|上升|天顶|中天|天底|下降)';
const day = (v)=>raw(v);
const CYCLES = {
	大中小合: [['日期', '位置', '标注'], `^${D} ${S}(?: (.+))?$`, [day, signDeg, (v)=>list((v || '').split(' '))]],
	平均大合: [['日期', '位置'], `^${D} ${S}$`, [day, signDeg]],
	千年轮转: [['起', '星座', '星'], `^${D} ${S} ${P}$`, [day, signDeg, fullName]],
	世运法达: [['起', '主', '年数'], `^${D} (\\S+) ([\\d.]+) 年$`, [day, (v)=>(new RegExp(`^(${SIGN})$`).test(v) ? canonSign(v) : fullName(v)), (v)=>num(v)]],
	世俗小限: [['起', '星座'], `^${D} ${S}$`, [day, signDeg]],
	千年表: [['年', '千年主', '转主', '季摄'], `^(-?\\d+) 千年主 ${P} 转主 ${P} 季摄 ${P}$`, [raw, fullName, fullName, fullName]],
	世界年表: [['年', '世界年', '世主', '方向', '小限', '法达', '中期', '小期', '季摄', '颤动'], `^(-?\\d+) 世界年 (\\d+) 世主 ${P} 方向 ${S} 小限 ${S} 法达 ${P} 中 ${P} 小 ${P} 季摄 ${P} 颤动 ([\\d.]+°)$`, [raw, raw, fullName, signDeg, signDeg, fullName, fullName, fullName, fullName, raw]],
	周期年表: [['年', '年座', '年主', '四分主'], `^(-?\\d+) ${S} 年主 ${P} 四分主 ${P}$`, [raw, signDeg, fullName, fullName]],
	纪元小限: [['年', '上升', '换组', '大合'], `^(-?\\d+) 上升 ${S} 换组 ${S} 大合 ${S}$`, [raw, signDeg, signDeg, signDeg]],
	世俗希腊点: [['算式', '位置'], `^(.+?) ${S}$`, [(v)=>join(v.split(' ').map((x)=>(/^[+−-]$/.test(x) ? raw(x) : (/^\d/.test(x) ? raw(x) : (x === '水星座数' ? '水星所在座数' : fullName(x))))), ' '), signDeg]],
	年度回归: [['星', '位置', '黄纬', '顺逆', '对日'], `^${P} ${S} (北纬|南纬)( 逆行)?(?: (\\S+))?$`, [fullName, signDeg, (v)=>(v === '北纬' ? '黄纬北' : '黄纬南'), (v)=>(v ? '逆行' : '顺行'), (v)=>v]],
	默冬月相族: [['轮', '朔', '上弦', '望', '下弦'], `^([+-]?\\d+) 轮 朔 (.+?) 上弦 ${D} 望 ${D} 下弦 ${D}$`, [raw, raw, day, day, day]],
	世俗主限: [['日期', '许星', '相位', '应星', '弧', '方向'], `^${D} ${P}(?: (\\d+)°([左右])?)? → ${P}\\(弧 ([\\d.]+°)(，逆向)?\\)$`, null],
	气象占: [['时刻', '朔望', '位置', '主星', '主星状态', '后随角', '亮星', '季节朔望'], null, null],
};
const ASPECT = { 0: '合相', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
function weatherRow(l){
	const m = l.match(new RegExp(`^(-?\\d+-\\d+-\\d+ \\d+:\\d+)(?::\\d+)? (朔|望)(?:\\(取([日月])\\))? ${S} 主星 ${P} ${S} (.*?) ?后随角 (上升|天顶|天底|下降)\\(座主 ${P}\\)(?: 亮星 (.+?))?(?: 季节朔望\\(入(\\S+) (\\S+)\\))?$`));
	if(!m){ return null; }
	const stars = m[10] ? m[10].split(/、(?=[^、()]+\()/).map((x)=>{ const y = x.match(/^(.+?)\((.+)性\)$/); return y ? join([y[1], join(['（', list(y[2].split('、').map(fullName)), '）'], '')], '') : x; }) : [];
	return [raw(m[1]), m[3] ? join([m[2], mute(fullName(m[3]))], ' ') : m[2], signDeg(m[4]), join([fullName(m[5]), signDeg(m[6])], ' '), list(m[7].split(/ |、/).filter(Boolean)), join([m[8] === '天顶' ? '中天' : m[8], mute(fullName(m[9]))], ' '), list(stars), m[11] ? join([canonSign(m[11]), raw(m[12])], ' ') : ''];
}
function cycleTable(lines){
	const head = (lines[0] || '').match(/^表：(.+?)\((.+)\)$/) || [];
	const def = CYCLES[head[1]];
	const items = [{ k: '周期表', v: head[1] || '' }];
	const rows = [];
	const left = [];
	lines.slice(head[1] ? 1 : 0).forEach((l)=>{
		if(head[1] === '气象占'){ const r = weatherRow(l); if(r){ rows.push(r); return; } }else if(def){
			const m = l.match(new RegExp(def[1]));
			if(m && head[1] === '世俗主限'){ rows.push([raw(m[1]), fullName(m[2]), join([ASPECT[m[3] || 0] || raw(`${m[3]}°`), m[4] ? `${m[4]}旋` : ''], ' '), fullName(m[5]), raw(m[6]), m[7] ? '逆推' : '顺推']); return; }
			if(m){ rows.push(def[2].map((fn, i)=>fn(m[i + 1]))); return; }
		}
		const kv = l.match(/^([^：]{1,14})：(.+)$/);
		if(kv){ items.push({ k: kv[1] === '表' ? '古表' : kv[1], v: /^回归时刻/.test(kv[1]) ? raw(kv[2]) : (kv[1] === '锚点' ? anchor(kv[2]) : kv[2]) }); }else{ left.push(l); }
	});
	return { items: items.concat(head[2] ? [{ k: '内容', v: head[2] }] : []), rows, heads: def ? def[0] : [], left };
}
const anchor = (v)=>{ const m = `${v}`.match(/^(\S+) (.+)$/); return m ? join([raw(m[1]), signDeg(m[2])], ' ') : v; };

export function buildMundaneDoc(snap0, { now, level = 'curated', extra = {} }){
	const kind = snap0.titles.find((t)=>KIND[t]) || '';
	const text = chartText(snap0);
	const chart = readChart(text);
	if(!kind || !chart){ return null; }
	const fullDoc = level === 'full';
	const snap = asWritten(snap0);
	const used = new Set(CHART_SEGS.concat([kind]));
	const L = (t)=>{ used.add(t); return snap.lines(t); };
	const T = (t)=>{ used.add(t); return snap.table(t) || { headers: [], rows: [] }; };
	const first = (t, re)=>L(t).map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const base = basisOf(snap0);
	const kv = (k)=>snap.kv(kind, k);
	const retro = (n)=>(chart.B[n] && chart.B[n].retro ? '逆行' : '');
	const whereIs = (n)=>(chart.B[n] ? join([chart.B[n].pos ? chart.B[n].pos.cell : '', chart.B[n].house ? house(chart.B[n].house) : '', retro(n)], ' · ') : '');

	// ── 题头
	const when = kv('时刻');
	const own = kv('起盘');   // 只选了盘种、还没按那一刻排的盘
	const uncast = /（还没/.test(own);
	const place = kv('地区') || (snap.titles.find((t)=>/^地区盘·12/.test(t)) ? kv('地区') : '');
	const head = [
		{ k: '盘种', top: true, v: uncast ? '' : kind === '世俗入宫' ? join([snap.kv(kind, '入宫节气'), raw(kv('年份'))], ' ') : (kv('盘种') || (place ? raw(place) : '') || (kv('问题类型') ? list(kv('问题类型').split(' · ')) : '') || (kind === '吠陀世运' ? raw(kv('年份')) : '') || eclipseTypeCn(kv('类型'))) },
		{ k: '起盘', top: true, v: own ? '按所选时刻' : '' },
		{ k: '时刻', top: true, v: whenCell(base.when, base.zone) }, { k: '地点', top: true, v: placeCell(base.lon, base.lat) },
		{ k: '食甚', v: /食图$/.test(kind) && when && minutePart(when) !== minutePart(base.when) ? raw(when) : '' },
		{ k: '朔望时刻', v: /^(新|满)月图$/.test(kind) && when && minutePart(when) !== minutePart(base.when) ? raw(when) : '' },
		{ k: '真太阳时', v: solarCell(base.solar, base.when) }, { k: '昼夜', v: base.sect }, { k: '黄道', v: base.zodiac }, { k: '宫制', v: base.house },
		{ k: '上升', v: chart.asc ? chart.asc.cell : '' }, { k: '中天', v: chart.mc ? chart.mc.cell : '' },
		{ k: '日主星', v: fullName(snap.kv('起盘信息', '日主星')) }, { k: '时主星', v: fullName(snap.kv('起盘信息', '时主星')) },
	];
	const calibre = [{ k: '规则集', v: kv('规则集') }, { k: '体系', v: kv('体系') ? pts(kv('体系')) : '' }];
	['入境主管制', '受冲容许度'].forEach((k)=>{ if(kv(k)){ calibre.push({ k, v: kv(k).replace(/（页面级覆盖）$/, '') }); } });

	// ── 年主
	const V = '定局·年主/盘主';
	const lord = first(V, /^年主星：(\S+?)（累分 (\d+)）(?: · (.+?))?；取点 (.+)$/);
	const scores = L(V).map((l)=>l.match(/^- (\S+) (\d+)(?:（(.+)）)?$/)).filter(Boolean);
	const frame = first('入境骨架', /^上升 (\S+) · 主星 (\S+) 落 (\d+) 宫(\(临轴\))?(\(逆\))?；政权 10宫主 (\S+) · 太阳 (\S+) 宫；民生 月亮 (\S+) 宫$/);
	const more = {};
	(L('入境骨架')[1] || '').split('；').forEach((x)=>{ const m = x.match(/^(上升气质|10宫内|产前朔望|临四轴) (.+)$/); if(m){ more[m[1]] = m[2]; } });
	const angular = (more.临四轴 || '').split('、').map((x)=>x.match(/^(\S+?)\(第(\d+)宫\)(⚠)?$/)).filter(Boolean);
	const syz = (more.产前朔望 || '').match(/^(\S+) ([\d.]+)° ?(?:（(.+)）)?$/);
	const year = '年盘概要';
	const ing = first(year, /入宫时刻 (.+)$/)[1] || '';
	const govern = first(year, /^本盘上升 (\S+?)星座 · (.+?) → 主管约 (\d+) 个月(?:；季度递归 → 须再起 (.+?) 入境盘各管一季)?$/);
	const govNote = L(year).slice(3).join('；');

	const eclipseT = `${kind}判读`;
	const ecl = snap.has(eclipseT) ? L(eclipseT) : [];
	const eg = (re)=>ecl.map((l)=>l.match(re)).filter(Boolean)[0] || [];
	const isEcl = /食图$/.test(kind);
	const point = isEcl ? eg(/^(太阳|月亮) (\S+) · (\S+?)\((.+?)\)(?: · 第(\d+)宫)?$/) : eg(/^月亮 (\S+?)(?: · 第(\d+)宫（(.+)）)?$/);
	const hit = eg(/^受冲行星：(.+?)（定受影响主题）$/);
	const near = eg(/^食点近恒星：(.+?)（恒星临食点增其象）$/);
	const last = eg(/^时长：约 ([\d.]+) 小时 → 影响约 ([\d.]+) (\S+?)（食时长定则）$/);
	const span = eg(/影响(约一个月)，(.+?)；与(当季入宫盘)对照（(.+?)）。$/);
	const quarter = first('天象占参考', /^食落象限 → (\S+?)（(.+?) 段）/);
	const node = first('食族 Saros', /^(North|South)（(.交)族）（月距交点 ([\d.]+)°）$/);

	const solar = '恒星派入境·概览';
	const sol = first(solar, /有效期 (.+?)；相对强度 (\S+?)（口径 (.+)）$/);
	const act = L(solar).find((l)=>/^(休眠盘|活跃盘)/.test(l)) || '';
	const war = snap.has('世运问判') ? L('世运问判') : [];
	const sides = (war[0] || '').match(/^己方 (\S+?)\((-?\d+)\) vs 敌方 (\S+?)\((-?\d+)\)( · 互容)?$/);
	const moonLodge = kv('问题类型') === '天气' && !sides ? (war[0] || '').match(/^(?:月宿 (\S+) · )?(.+)$/) : null;

	const NAME = isEcl ? '食的判断' : ({ 世俗入宫: '年主与四轴', 新月图: '朔望判断', 满月图: '朔望判断', 恒星派入境: '入境盘总览', 世运卜卦: '问判' }[kind] || '年主');
	const general = section('zonglan', 'now', NAME, kvs([
		...(sides ? [{ k: '己方', v: join([strong(fullName(sides[1])), raw(sides[2])], ' ') }, { k: '敌方', v: join([strong(fullName(sides[3])), raw(sides[4])], ' ') }, { k: '两主互容', v: sides[5] ? '有' : '' }] : []),
		...(moonLodge ? [{ k: '月宿', v: moonLodge[1] && moonLodge[1] !== '-' ? moonLodge[1] : '' }, { k: '天气倾向', v: list(moonLodge[2].split('；'), '；') }] : []),
		...(war.length ? [{ k: '断', v: list(war.slice(sides || moonLodge ? 1 : 0).map((x)=>strong(x)), ' ') }] : []),
		{ k: '食点', v: isEcl && point[1] ? join([point[1], canonSign(point[2]), join([point[3], raw(point[4])], ' '), point[5] ? house(point[5]) : ''], ' · ') : '' },
		{ k: '月亮', v: !isEcl && point[1] ? join([canonSign(point[1]), point[2] ? house(point[2]) : ''], ' · ') : '', hint: !isEcl && point[3] ? point[3] : '' },
		{ k: '元素', v: eg(/^元素：(.+)$/)[1] || '' }, { k: '分度', v: eg(/^分度：(.+)$/)[1] || '' },
		{ k: '受冲行星', v: hit[1] ? list(hit[1].split('、').map((x)=>x.match(/^(\S+?星|太阳|月亮)(\S+?)\(([\d.]+)°\)(⚠)?$/)).filter(Boolean).map((m)=>join([m[1], m[2], raw(`${m[3]}°`), m[4] ? '凶星' : ''], ' '))) : '' },
		{ k: '食点近恒星', v: near[1] ? list(near[1].split('、').map((x)=>x.match(/^(.+?)(?:\(王星·(.)\))?（(\S+) ([\d.]+)°）$/)).filter(Boolean).map((m)=>join([m[1], m[2] ? '王星' : '', natures(m[3]), raw(`${m[4]}°`)], ' ')), '；') : '' },
		{ k: '影响时长', v: last[1] ? join([raw(last[2]), last[3]], ' ') : (span[1] || ''), hint: last[1] ? join(['食时长', raw(last[1]), '小时'], ' ') : '' },
		{ k: '所主', v: span[2] || '' }, { k: '对照', v: span[3] ? span[3] : '' },
		{ k: '受灾方位', v: quarter[1] || '', hint: quarter[2] ? raw(quarter[2].replace('ASC', 'Asc').replace('DSC', 'Dsc')) : '' },
		{ k: '食族', v: node[1] ? join([`${node[2]}族`, join(['月距交点', raw(`${node[3]}°`)], ' ')], ' · ') : '' },
		{ k: '年主星', v: lord[1] ? strong(lord[1]) : '', hint: lord[1] ? whereIs(lord[1]) : '' },
		{ k: '年主所主', v: lord[3] || '' },
		{ k: '入宫时刻', v: ing && minutePart(ing) !== minutePart(base.when) ? raw(ing) : '' },
		{ k: '上升主星', v: frame[2] || '', hint: frame[2] ? join([house(frame[3]), frame[4] ? '临轴' : '', frame[5] ? '逆行' : ''], ' · ') : '' },
		{ k: '上升气质', v: more.上升气质 || '' },
		{ k: '政权', v: frame[6] ? list([join(['第十宫主', frame[6]], ' '), frame[7] !== '-' ? join(['太阳', house(frame[7])], ' ') : '']) : '' },
		{ k: '十宫内星', v: more['10宫内'] ? list(more['10宫内'].split('、')) : '' },
		{ k: '民生', v: frame[8] && frame[8] !== '-' ? join(['月亮', house(frame[8])], ' ') : '' },
		{ k: '临四轴', v: angular.length ? list(angular.map((m)=>join([m[1], house(m[2]), m[3] ? '凶星' : ''], ' '))) : (frame[1] ? '无' : '') },
		{ k: '产前朔望', v: syz ? join([syz[3] ? syz[3].replace(/\(.+\)/, '') : '', signCell(`${syz[1]} ${syz[2]}°`)], ' ') : '' },
		{ k: '主管期', v: govern[3] ? `约 ${govern[3]} 个月` : '', hint: govern[1] ? `上升${govern[1]}星座` : '' },
		{ k: '须并参', v: govern[4] ? list(govern[4].split(' / ').map((x)=>x.split('·')[0]).map((x)=>`${x}盘`)) : '' },
		{ k: '主管说明', v: govNote },
		{ k: '有效期', v: sol[1] ? pts(sol[1]) : '' }, { k: '相对强度', v: sol[2] ? raw(sol[2]) : '', hint: sol[3] ? list(sol[3].split(' / ').map((x)=>x.match(/^(.+?)（(.+)）$/)).filter(Boolean).map((m)=>join([m[2], raw(m[1])], ' '))) : '' },
		{ k: '入角', v: act ? (/^休眠/.test(act) ? '无行星入角' : '有行星入角') : '' },
	]), { from: [kind, V, '入境骨架', year, eclipseT, '世运问判', solar], lead: true });

	// ── 各星所主
	const HM = {};
	const mean = T('世俗宫义').rows.map((r)=>{ const no = (r[1].match(/\d+/) || [])[0]; HM[no] = r[2]; const z = `${r[3]}`.split('·'); return { star: r[0], no, about: r[2], sign: canonSign({ aries: '牡羊', taurus: '金牛', gemini: '双子', cancer: '巨蟹', leo: '狮子', virgo: '室女', libra: '天秤', scorpio: '天蝎', sagittarius: '射手', capricorn: '摩羯', aquarius: '宝瓶', pisces: '双鱼' }[z[0]] || z[0]), temper: z.slice(1), read: r[4] }; });
	const regionT = snap.titles.find((t)=>/^地区盘·12/.test(t));
	const twelve = regionT ? T(regionT).rows : [];
	const angStar = (no)=>ANGLE_HOUSE.includes(`${no}`);
	const verdict = section('gongyi', 'now', '各星所主与判读', table(['星', '宫', '星座', ...(twelve.length ? [] : ['宫义']), '判读'], mean.map((r)=>[r.star, num(r.no), join([r.sign, r.temper.length ? mute(join(r.temper, ' ')) : ''], ' '), ...(twelve.length ? [] : [r.about]), r.read].map((c, i)=>(i === 0 && angStar(r.no) ? strong(c) : c))), { aligns: ['left', 'right', 'left', 'left', 'left'] }), { from: ['世俗宫义'], lead: true });
	const houses12 = section('shiergong', 'chart', '十二世俗宫', table(['宫', '宫义', '宫头星座', '宫内星'], twelve.map((r)=>[num(r[0]), r[1], canonSign(r[2]), r[3] === '—' ? '' : list(r[3].split('、'))]), { aligns: ['right'] }), { from: [regionT || '地区盘·12世俗宫'] });
	const scoreSec = section('nianzhu', 'relation', '年主计分', [
		trimTable(table(['星', '累分', '构成'], scores.map((m, i)=>[i ? m[1] : strong(m[1]), num(Number(m[2])), m[3] ? scoreItems(m[3]) : '']), { aligns: ['left', 'right', 'left'] })),
		kvs([{ k: '取点', v: lord[4] ? list(lord[4].split(' / ')) : '' }]),
	], { from: [V] });

	// ── 世运卜卦明细
	const det = L('世运问判·得力明细');
	const detRows = det.map((l)=>l.match(/^- (.+?)：(\S+?)(?:（第(\d+)宫）)? 得力 (-?[\d.]+)(?:（(.+)）)?$/)).filter(Boolean);
	const detAng = det.map((l)=>l.match(/^- 临角 (\S+?)（第(\d+)宫）：(.+)$/)).filter(Boolean);
	const detail = section('mingxi', 'relation', '得力明细', [
		table(['所问', '星', '宫', '得力', '构成'], detRows.map((m)=>[/^第 \d+ 宫主/.test(m[1]) ? `${m[1].match(/\d+/)[0]} 宫主` : pts(m[1]), fullName(m[2]), m[3] ? num(m[3]) : '', raw(m[4]), m[5] ? scoreItems(m[5]) : '']), { aligns: ['left', 'left', 'right', 'right', 'left'] }),
		table(['临角星', '宫', '所主'], detAng.map((m)=>[fullName(m[1]), num(m[2]), m[3]]), { aligns: ['left', 'right', 'left'] }),
		kvs([{ k: '取法', v: list(det.filter((l)=>!/^- /.test(l)), ' ') }]),
	], { from: ['世运问判·得力明细'] });

	// ── 角化(恒星入境)
	const corner = L('角化');
	const cornerRows = corner.map((l)=>l.match(/^(\S+) 距(\S+?) ([\d.]+)°(\(尤强\))?(?: → (.+))?$/)).filter(Boolean);
	const cornerSec = section('jiaohua', 'now', '入角的星', [
		table(['星', '所近之轴', '距离', '强弱', '征象'], cornerRows.map((m)=>[strong(m[1]), m[2] === '天顶' ? '中天' : m[2], raw(`${m[3]}°`), m[4] ? '尤强' : '', m[5] || '']), { aligns: ['left', 'left', 'right', 'left', 'left'] }),
		kvs([{ k: '并见', v: corner.some((l)=>/^⚠/.test(l)) ? '土星与太阳皆在角而彼此无相位' : '' }]),
	], { from: ['角化'], lead: true });
	const cornerOrb = (corner[0] || '').match(/^容许 ([\d.]+)°\((.+?)\)/);
	if(cornerOrb){ calibre.push({ k: '入角容许', v: join([raw(`${cornerOrb[1]}°`), cornerOrb[2]], ' ') }); }
	const steps = L(solar).find((l)=>/^时间降阶：/.test(l));
	if(steps){ calibre.push({ k: '时间降阶', v: cut(steps.replace(/^时间降阶：/, '')) }); }

	// ── 地理分野
	const G = L('地理分野');
	const AX = { 上升: chart.asc && chart.asc.sign, 天顶: chart.mc && chart.mc.sign };
	['上升', '天顶'].forEach((k)=>{ const o = { 上升: '下降', 天顶: '天底' }[k]; if(AX[k]){ AX[o] = opposite(AX[k]); } });
	const quads = (G.find((l)=>/^托勒密四象限：/.test(l)) || '').replace(/^托勒密四象限：/, '');
	const field = section('fenye', 'pattern', '地理分野', [
		trimTable(table(['轴', '星座', '所主', '分野'], T('地理分野').rows.map((r)=>{ const m = r[0].match(/^(\S+?)\((.+)\)$/) || ['', r[0], '']; return [m[1] === '天顶' ? '中天' : m[1], r[2] ? canonSign(r[1]) : (AX[m[1]] || ''), m[2], list(r[r[2] ? 2 : 1].split('、'))]; }))),
		table(['三方', '星座', '主星', '地区'], (quads ? quads.split('；') : []).map((x)=>x.match(/^(\S+?)（(.+?)）主星 (\S+?) · (.+)$/)).filter(Boolean).map((m)=>[m[1], list(m[2].split('/').map(canonSign)), list(m[3].split('/')), m[4]])),
	], { from: ['地理分野'] });
	const data = snap.kv('地理分野', '数据集');
	if(data){ calibre.push({ k: '分野数据', v: data }); }

	// ── 天气
	const W = L('天气占星');
	const wx = W.map((l)=>l.match(/^- (\S+?)（(.+?)） → (.+?)(（凶星）)?$/)).filter(Boolean);
	const scope = /本旬/.test(W.join('')) ? '本旬' : '本季';
	const sky = section('tianqi', 'pattern', '天气', [
		trimTable(table(['星', '由来', `${scope}天气`, '吉凶'], wx.map((m)=>[m[1], list(m[2].split('·')), m[3], m[4] ? '凶星' : '']))),
		kvs([{ k: `${scope}天气`, v: !wx.length && W.length ? '无临角或合月的行星，合于时令' : '' }]),
	], { from: ['天气占星'] });

	// ── 盘型、会合指示星
	const X = '盘型格局';
	const px = (re)=>first(X, re);
	const shape = px(/^分布型 (\S+?)(?: (\S+))?：(.+)$/);
	const el = px(/^元素偏盛 (.)象（(.+?)）(?:：(.盛：.+))?$/);
	const mode = px(/^模式偏盛 (\S+?)（(.+?)）(?:：(\S+?盛：.+))?$/);
	const hemi = px(/^半球 上(\d+)\/下(\d+)（.+?）· 东(\d+)\/西(\d+)/);
	const counts = (v)=>list(`${v}`.split('·').map((x)=>x.match(/^(\D+)(\d+)$/)).filter(Boolean).map((m)=>join([m[1], num(m[2])], ' ')));
	const forms = L(X).map((l)=>l.match(/^- (.+?)((?:（(?:顶点 )?[^（）]+）)*)：(.+)$/)).filter(Boolean);
	const pattern = section('panxing', 'pattern', '盘型与格局', [
		kvs([
			{ k: '分布', v: shape[1] ? `${shape[1]}${shape[2] ? ` ${shape[2]}` : ''}` : '', hint: shape[3] || '' },
			{ k: '元素', v: el[2] ? counts(el[2]) : '', hint: el[3] || `${el[1]}象偏盛` },
			{ k: '模式', v: mode[2] ? counts(mode[2]) : '', hint: mode[3] || `${mode[1]}偏盛` },
			{ k: '半球', v: hemi[1] ? list([['上', hemi[1]], ['下', hemi[2]], ['东', hemi[3]], ['西', hemi[4]]].map(([a, b])=>join([a, num(b)], ' '))) : '' },
			{ k: '相位格局', v: L(X).some((l)=>/无显著相位格局/.test(l)) ? '无显著格局' : '' },
		]),
		trimTable(table(['相位格局', '顶点或星座', '所主'], forms.map((m)=>[m[1], (m[2].match(/（(?:顶点 )?([^（）]+)）/) || [])[1] || '', m[3]]))),
	], { from: [X] });
	const basis = px(/^分布基准：(\d+) 体（(.+?)·.+）$/);
	if(basis[1]){ calibre.push({ k: '分布基准', v: `${basis[2]}，${basis[1]} 体` }); }
	const J = '会合指示星';
	const jm = first(J, /^木土会合于 (\S+?)（(\S+?) · 角距 ([\d.]+)°）；指示星 (\S+?)（(\S+?)）$/);
	const pair = section('huihe', 'pattern', '木土会合', kvs([
		{ k: '会合于', v: jm[1] ? join([canonSign(jm[1]), jm[2]], ' · ') : '', hint: jm[3] ? join(['角距', raw(`${jm[3]}°`)], ' ') : '' }, { k: '指示星', v: jm[4] ? join([jm[4], { 吉: '吉', 凶: '凶' }[jm[5]] || jm[5]], ' · ') : '' },
		{ k: '所主', v: jm[1] ? (L(J)[1] || '') : '' }, { k: '气候与领域', v: jm[1] ? (L(J)[2] || '').replace(/^气候 \/ 领域：/, '') : '' },
	]), { from: [J] });

	// ── 恒星命中、特殊点
	const F = '世运恒星命中';
	const stars = L(F).map((l)=>l.match(/^- (\S+) 合 (.+?)(?:（王星·(.)）)? ([☉☽☿♀♂♃♄/()]+) · ([\d.]+)°：(.+)$/)).filter(Boolean);
	const starSec = section('hengxing0', 'relation', '恒星临轴与临星', trimTable(table(['点', '恒星', '王星', '性质', '误差', '所主'], stars.map((m)=>[m[1] === '天顶' ? '中天' : m[1], m[2], m[3] ? `${m[3]}方` : '', natures(m[4]), raw(`${m[5]}°`), m[6]]), { aligns: ['left', 'left', 'left', 'left', 'right', 'left'] })), { from: [F] });
	const starNote = first(F, /^（(\d+) 年岁差校正 · orb ([\d.]+)°/);
	if(starNote[1]){ calibre.push({ k: '恒星容许', v: join([raw(`${starNote[2]}°`), `岁差校正到 ${starNote[1]} 年`], ' · ') }); }
	const A = '四轴特殊点';
	const axes = section('texing', 'chart', '四轴特殊点', kvs(L(A).map((l)=>l.match(new RegExp(`^(赤道上升点|天顶点 Vertex|反天顶)：(${SIGN}) ([\\d.]+)°$`))).filter(Boolean).map((m)=>({ k: { '天顶点 Vertex': '宿命点', 反天顶: '反宿命点' }[m[1]] || m[1], v: signCell(`${m[2]} ${m[3]}°`) }))), { from: [A] });
	if(snap.has(A) && /近似/.test(L(A).join(''))){ calibre.push({ k: '赤道上升', v: '黄赤交角按平均值近似' }); }

	// ── 四季入境
	const Q = '四季入境盘';
	const seasons = section('siji', 'timeline', '四季入境时刻', table(['节气', '入座', '时刻'], L(Q).map((l)=>l.match(/^- (\S+?)·(\S+?)：(.+?)(（当前）)?$/)).filter(Boolean).map((m)=>[m[4] ? strong(m[1]) : m[1], canonSign(m[2]), raw(m[3])])), { from: [Q] });

	// ── 地区盘推运、校正
	const R = '地区盘推运';
	const r1 = first(R, /^盘龄 (\d+) 年（建置 (-?\d+) → 目标 (-?\d+)）$/);
	const r2 = first(R, /^小限：年小限 (\S+) · 激活第 (\d+) 宫\((.+?)\) · 年主 (\S+)$/);
	const r3 = first(R, /^法达\((\S+?)\)：大期 (\S+?)（盘龄 ([\d.]+)–([\d.]+)）(?: · 子期 (\S+))?/);
	const r4 = first(R, /^太阳返照 (\S+)：返照时刻 (.+?)；返照上升 (.+?)(?:；首个月返照 (.+))?$/);
	const r5 = first(R, /^次限·太阳弧 (\S+)：(.+)$/);
	const months = snap.kv(R, '逐月小限').split('、').map((x)=>x.match(/^(\d+)月 (\S+)$/)).filter(Boolean);
	const fir = snap.kv(R, '法达序').replace(/（.+$/, '').split(' · ').map((x)=>x.match(/^(\D+)(\d+)$/)).filter(Boolean);
	const bits = r5[2] ? splitTop(r5[2]) : [];
	const bit = (k)=>(bits.find((x)=>x.indexOf(`${k} `) === 0) || '').slice(k.length + 1);
	const onto = bit('应期').split('、').map((x)=>x.match(/^次限(\S+?)(合|刑|冲)本命(\S+?)\(([\d.]+)°\)$/)).filter(Boolean);
	const NOW = now ? nowParts(now) : {};
	const cycleAt = Math.floor(Number(r1[1] || 0) / 75) * 75;   // 七十五年一轮,盘龄过了一轮的从本轮起
	let at = cycleAt;
	const firRows = fir.map((m)=>{ const from = at; at += Number(m[2]); return { name: m[1], from, to: at }; });
	const firOn = (x)=>r1[1] !== undefined && Number(r1[1]) >= x.from && Number(r1[1]) < x.to;
	const move = section('tuiyun', 'now', '地区盘推运', kvs([
		{ k: '盘龄', v: r1[1] ? num(r1[1]) : '', hint: r1[2] ? raw(`${r1[2]} → ${r1[3]}`) : '' },
		{ k: '年小限', v: r2[1] ? join([canonSign(r2[1]), house(r2[2])], ' · ') : '', hint: r2[3] || '' }, { k: '年主', v: r2[4] ? strong(r2[4]) : '', hint: r2[4] ? whereIs(r2[4]) : '' },
		{ k: '法达主期', v: r3[2] || '', hint: r3[3] ? join(['盘龄', raw(`${r3[3]}–${r3[4]}`)], ' ') : '' }, { k: '法达小期', v: r3[5] || '' },
		{ k: '太阳返照', v: r4[2] && r4[2] !== '-' ? raw(r4[2]) : '', hint: r4[3] ? join(['上升', signCell(r4[3])], ' ') : '' }, { k: '首个月返照', v: r4[4] ? raw(r4[4]) : '' },
		{ k: '次限太阳', v: bit('次限太阳') ? signCell(bit('次限太阳')) : '' }, { k: '次限月亮', v: bit('次限月亮') ? signCell(bit('次限月亮')) : '' }, { k: '太阳弧', v: bit('太阳弧') ? raw(bit('太阳弧')) : '' },
	]), { from: [R], lead: true });
	const moveMore = section('tuiyun2', 'timeline', '推运明细', [
		...(onto.length ? [subhead('次限触及本盘'), table(['次限', '相位', '本盘', '误差'], onto.map((m)=>[angleName(m[1]), { 合: '合相', 刑: '刑', 冲: '冲' }[m[2]], angleName(m[3]), raw(`${m[4]}°`)]), { aligns: ['left', 'left', 'left', 'right'] })] : []),
		...(months.length ? [subhead('逐月小限'), table(['月', '星座'], months.map((m)=>(r1[3] && Number(r1[3]) === NOW.y && Number(m[1]) === NOW.m ? [strong(num(m[1])), strong(canonSign(m[2]))] : [num(m[1]), canonSign(m[2])])), { aligns: ['right', 'left'] })] : []),
		...(firRows.length ? [subhead('法达次序'), table(['星', '盘龄', '年数'], firRows.map((x)=>[firOn(x) ? strong(x.name) : x.name, raw(`${x.from}–${x.to}`), num(x.to - x.from)]), { aligns: ['left', 'left', 'right'] })] : []),
	], { from: [R] });
	const C = '时刻校正';
	const back = L(C).map((l)=>l.match(/^- (-?\d+)：返照上升 (\S+)(?: 命中(.+)| 未中轴)$/)).filter(Boolean);
	const conv = first(C, /^收敛度 (\d+)\/(\d+)（.*±(\d+)°）$/);
	const reloc = first(C, /^重定位四轴（(.+?)·同时刻）：上升 (\S+ \S+)；天顶 (\S+ \S+?)（/);
	const here = first(C, /^当前上升 (\S+ \S+)；当前天顶 (\S+ \S+?)（/);
	const fix = section('jiaozheng', 'detail', '时刻校正', [
		kvs([{ k: '上升', v: here[1] ? signCell(here[1]) : '' }, { k: '中天', v: here[2] ? signCell(here[2]) : '' }, { k: '收敛度', v: conv[1] ? raw(`${conv[1]}/${conv[2]}`) : '', hint: conv[3] ? raw(`±${conv[3]}°`) : '' }, { k: '重定位', v: reloc[1] ? raw(reloc[1]) : '', hint: reloc[1] ? list([join(['上升', signCell(reloc[2])], ' '), join(['中天', signCell(reloc[3])], ' ')]) : '' }]),
		table(['事件年', '返照上升', '命中'], back.map((m)=>[raw(m[1]), raw(m[2]), m[3] ? list(m[3].split('/').map((x)=>(x === '天顶' ? '中天' : x))) : '未中轴']), { aligns: ['left', 'right', 'left'] }),
	], { from: [C] });

	// ── 食族
	const Z = L('食族 Saros');
	const saros = section('shizu', 'detail', '食族（Saros）', bullets([Z.find((l)=>/^编号规则/.test(l))].concat((Z.find((l)=>/^三周期：/.test(l)) || '').replace(/^三周期：/, '').split('；'), (Z.find((l)=>/^族生命周期：/.test(l)) || '').replace(/^族生命周期：/, '').split('；'), (Z.find((l)=>/^判读四步：/.test(l)) || '').replace(/^判读四步：/, '').split('；')).filter(Boolean)), { from: ['食族 Saros'], level: 'full' });

	// ── 吠陀
	const N = '年之九主';
	const nine = section('jiuzhu', 'now', '年之九主', [
		table(['职', '星', '主事'], L(N).map((l)=>l.match(/^([^：（]{1,6})：(\S+) · (.+)$/)).filter(Boolean).map((m)=>[m[1], m[2] === '—' ? '' : fullName(m[2]), m[3]])),
		kvs([{ k: '断', v: list(L(N).filter((l)=>!/ · /.test(l) && !/^（/.test(l)).map(cut), '；') }]),
	], { from: [N], lead: true });
	const Y = '吠陀世运·年度盘';
	const y1 = first(Y, /^盘中月宿：(\S+)（第 (\d+) 宿）(?: (.+))?$/);
	const y2 = first(Y, /^Muntha 敏感点：(\S+)（.+盘龄 (\d+)）$/);
	const G2 = first('天气与农业', /^云之孕：受孕日 (\S+) → 预测降雨日 (\S+)（孕期固定 (\d+) 日）$/);
	const enter = snap.kv(Y, '当前入境时刻');
	const vedic = section('niandu', 'now', '年度盘', kvs([
		{ k: '入境时刻', v: enter && minutePart(enter) !== minutePart(base.when) ? raw(enter) : '' }, { k: '月宿', v: y1[1] ? join([y1[1], { k: 'nth', v: Number(y1[2]), u: '宿' }], ' · ') : '', hint: y1[3] ? y1[3] : '' },
		{ k: 'Muntha', v: y2[1] ? canonSign(y2[1]) : '', hint: y2[2] ? join(['盘龄', raw(y2[2])], ' ') : '' },
		{ k: '受孕日', v: G2[1] ? raw(G2[1]) : '' }, { k: '预测降雨日', v: G2[2] ? raw(G2[2]) : '', hint: G2[3] ? `孕期 ${G2[3]} 日` : '' },
	]), { from: [Y, '天气与农业'], lead: true });
	const DY = '世运大运';
	const dasha = L(DY).map((l)=>l.match(/^- (\S+) 大运 (-?\d+)–(-?\d+)：(.+)$/)).filter(Boolean);
	const start = first(DY, /年长口径 (.+?)（(.+?)））起运主 (\S+?)（月在第 (\d+) 宿，余额 ([\d.]+%)）$/);
	if(start[1]){ calibre.push({ k: '大运年长', v: join([raw(start[1]), start[2]], ' ') }); }
	const runs = section('dayun', 'timeline', '世运大运', [
		periodBar(dasha.map((m)=>({ name: fullName(m[1]), from: `${m[2]}-07-01`, to: `${m[3]}-07-01`, label: m[2] })), now || new Date(2000, 0, 1)),
		kvs([{ k: '起运主', v: start[3] ? fullName(start[3]) : '', hint: start[5] ? join(['余额', raw(start[5])], ' ') : '' }]),
		table(['大运', '起讫', '所主'], dasha.map((m)=>{ const on = NOW.y >= Number(m[2]) && NOW.y < Number(m[3]); return [on ? strong(fullName(m[1])) : fullName(m[1]), raw(`${m[2]}–${m[3]}`), m[4]]; })),
	], { from: [DY] });
	const kp = section('kp', 'chart', '宿主与副主（KP）', table(['星', '所在宿', '宿主', '副主'], T('KP 副主链').rows.map((r)=>[fullName(r[0]), r[1], fullName(r[2]), fullName(r[3])])), { from: ['KP 副主链'] });

	// ── 行星周期
	const K = '木土纪元';
	const km = first(K, /^（(.+?)(合相|对分) · (地心|日心) · (.+?)–(.+?) · 共 (\d+) 次）$/);
	const pairName = (km[1] || '').replace(/（.+）/, '').split(' ✕ ').map((x)=>fullName(x.trim()));
	const ages = [];
	L(K).forEach((l)=>{ const m = l.match(/^◆ (\S+?)时代（(\S+?) · (.+?)）：(.+)$/); if(m){ ages.push(m); } });
	const flat = L(K).map((l)=>l.match(/^- (\S+-\d+) (\S+)(?: ([\d.]+)°)?$/)).filter(Boolean);
	const parts = snap.kv(K, '历史会合分期').split('；').map((x)=>x.match(/^(.象) (.+?)–(.+)$/)).filter(Boolean);
	const turns = snap.kv(K, '变迁点').split('；').map((x)=>x.match(/^(\S+) (?:(.象) )?(\S+)$/)).filter(Boolean);
	const SHIFT = { stable_shift: '变迁', oscillation: '过渡振荡', precursor: '变迁前奏', greatest: '大变迁·回火' };
	const cancer = snap.kv(K, '土火合巨蟹命中年');
	const eras = section('jiyuan', 'timeline', '会合纪元', [
		kvs([{ k: '会合', v: km[1] ? join([list(pairName, ' – '), km[2]], ' ') : '', hint: km[4] ? join([km[3], raw(`${km[4]}–${km[5]}`), join([num(km[6]), '次'], ' ')], ' · ') : '' }, { k: '土火合巨蟹', v: cancer ? raw(cancer.split('、').join(', ')) : '' }]),
		table(['时代', '三方', '主星', '会合'], ages.map((m)=>[canonSign(m[1]), m[2], list(m[3].split('·')), list(m[4].split('、').map((x)=>{ const y = x.match(/^(\S+-\d+) (\S+?)(\(过渡\))?$/); return y ? join([raw(y[1]), canonSign(y[2]), y[3] ? '过渡' : ''], ' ') : x; }))])),
		table(['会合', '星座', '度数'], flat.map((m)=>[raw(m[1]), canonSign(m[2]), m[3] ? raw(`${m[3]}°`) : '']), { aligns: ['left', 'left', 'right'] }),
		...(parts.length ? [subhead('历史分期'), table(['三方', '起讫'], parts.map((m)=>[m[1], raw(`${m[2]}–${m[3]}`)]))] : []),
		...(turns.length ? [subhead('变迁点'), trimTable(table(['年', '三方', '性质'], turns.map((m)=>[raw(m[1]), m[2] || '', SHIFT[m[3]] || m[3]])))] : []),
	], { from: [K] });
	const H = '大年时代';
	const gy = first(H, /^(\S+) 年春分点 · 恒星(\S+) ([\d.]+)° → 当前为(\S+?)时代（岁差口径 (.+)）$/);
	const great = section('danian', 'now', '大年时代', kvs([
		{ k: '春分点', v: gy[2] ? signCell(`${gy[2]} ${gy[3]}°`) : '', hint: gy[1] ? raw(gy[1]) : '' }, { k: '当前时代', v: gy[4] ? strong(canonSign(gy[4].replace(/座$/, ''))) : '' }, { k: '岁差口径', v: gy[5] || '' },
		{ k: '周期', v: fullDoc ? list((L(H)[1] || '').split('；').map(cut), '；') : '' },
	]), { from: [H] });
	const BB = L('Barbault 聚散指数');
	const b1 = (BB[0] || '').match(/^（慢星组合 (.+?)(?: · (\d+) 次谐波)? · (-?\S+?)–(\S+?) · (\d+) 点）$/) || [];
	const b2 = (BB[1] || '').match(/^最深谷（聚集）(\S+?)（(\d+)°）；最高峰（四散）(\S+?)（(\d+)°）$/) || [];
	const index = section('zhishu', 'now', '慢星聚散指数（Barbault）', kvs([
		{ k: '最深谷', v: b2[1] ? join([raw(b2[1]), raw(`${b2[2]}°`)], ' · ') : '', hint: b2[1] ? '聚集' : '' }, { k: '最高峰', v: b2[3] ? join([raw(b2[3]), raw(`${b2[4]}°`)], ' · ') : '', hint: b2[3] ? '四散' : '' },
		{ k: '慢星组合', v: b1[1] ? b1[1].replace(/（默认）/, '').trim() : '', hint: b1[3] ? raw(`${b1[3]}–${b1[4]}`) : '' }, { k: '谐波', v: b1[2] ? num(b1[2]) : '' }, { k: '点数', v: b1[5] ? num(b1[5]) : '' },
	]), { from: ['Barbault 聚散指数'] });
	const cyc = snap.has('世运周期表') ? cycleTable(L('世运周期表')) : { items: [], rows: [], left: [] };
	const cycle = section('zhouqibiao', 'timeline', '世运周期表', [kvs(cyc.items), trimTable(table(cyc.heads || [], cyc.rows)), bullets(cyc.left)], { from: ['世运周期表'] });

	// ── 赤纬平行:底盘「信息」段已有同一份(同纬、反纬),那里有就不再列
	const PAR = '赤纬平行';
	const decl = L(PAR).map((l)=>l.match(/^- (平行|反平行)：(.+)$/)).filter(Boolean);
	const hasDecl = snap.lines('信息').some((l)=>/^平行星体|^相对 .+ 星体/.test(l));
	const point0 = (v)=>EN_POINT[v] || bodyOf(v).name || v;
	const parallel = section('chiweipingxing', 'relation', '赤纬平行', kvs([
		{ k: '同纬', v: list(decl.filter((m)=>m[1] === '平行').map((m)=>list(m[2].split(' × ').map(point0), ' – ')), '；') },
		{ k: '反纬', v: list(decl.filter((m)=>m[1] === '反平行').map((m)=>{ const y = m[2].split(' ↔ '); return join([point0(y[0]), list(y[1].split('、').map(point0))], ' – '); }), '；') },
	]), { from: [PAR], ...(hasDecl ? { sameAs: 'xiangwei' } : {}) });

	// ── 底盘
	const natal = natalSections(text, { level, now: now || new Date(2000, 0, 1), extra, full: Object.keys(BASE).filter((id)=>!BASE[id]) });
	const basic = Object.keys(BASE).map((id)=>natal[id]).filter(Boolean);
	const setup = ((natal.koujing || { blocks: [] }).blocks.find((b)=>b.type === 'kvs') || { items: [] }).items;
	const sources = L(N).concat(L('地理分野')).filter((l)=>/^（九主属/.test(l)).map((l)=>l.replace(/^（|）$/g, ''));
	const setting = section('koujing', 'glossary', '计算口径', kvs(calibre.concat(fullDoc ? setup.concat(sources.map((v)=>({ k: '出处', v }))) : [])), { from: [kind, '起盘信息'] });

	const lead = kind === '行星周期' ? [great, index, eras, cycle, general, verdict] : [general, ...(kind === '地区盘' ? [move] : []), ...(kind === '恒星派入境' ? [cornerSec] : []), ...(kind === '吠陀世运' ? [nine, vedic] : []), ...(kind === '世运卜卦' ? [detail] : []), verdict];
	return {
		key: 'mundane', tech: '世俗盘', title: uncast ? '世俗盘' : KIND[kind],
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: lead.concat([houses12, scoreSec, starSec, pair, pattern, field, sky, axes, seasons, moveMore, runs, kp, parallel, fix], basic, [saros], restSections(snap, [...used], { level: 'full' }), [setting]).filter((s, i, a)=>s && a.indexOf(s) === i),
	};
}
// 底盘版块:true = 精选也要,false = 只进完整档。此刻(按出生算的小限、法达)与世俗盘无关,不取
const BASE = { xingyao: true, liangguang: true, xiangwei: true, gongwei: true, jiena: true, weigong: true, gudiange: false, dangan: false, zhuangtai: false, duzhu: false, liliang: false, youshi: false, zhutizhu: false, shouming: false, xianhe: false, qizhi: false, xiladian: false, fenyingdian: false, hengxing: false, xun: false, xingxingshi: false, shenti: false, xijie: false, waiwai: false, xudian: false, luozuo: false, zuobiao: false, xingzuoxiangwei: false, yingdian2: false, alabodian: false, qihoudai: false, gongzhu2: false, xingshibiao: false, dongchuxiru: false, fanshi: false, xijie2: false };
const EN_POINT = { Chiron: '凯龙', Pholus: '人龙星', Ceres: '谷神星', Pallas: '智神星', Juno: '婚神星', Vesta: '灶神星', 'Dark Moon': '暗月', 'Purple Clouds': '紫气', 'North Node': '北交', 'South Node': '南交', Syzygy: '月亮朔望点', 'Pars Fortuna': '福点', Intp_Apog: '月亮插值远地点', Intp_Perg: '月亮插值近地点', Asc: '上升', Desc: '下降', MC: '中天', IC: '天底' };
const angleName = (v)=>({ Asc: '上升', MC: '中天', Desc: '下降', IC: '天底' }[v] || EN_POINT[v] || v);
const RING = ['牡羊', '金牛', '双子', '巨蟹', '狮子', '室女', '天秤', '天蝎', '射手', '摩羯', '宝瓶', '双鱼'];
const opposite = (s)=>RING[(RING.indexOf(canonSign(s)) + 6) % 12] || '';
