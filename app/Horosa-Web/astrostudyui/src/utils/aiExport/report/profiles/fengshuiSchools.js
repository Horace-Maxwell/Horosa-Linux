// 风水各派的读数:一派几行文字 → 八方表、要点、口径。只拆不断:断语一字不改,拆成小格才好查译文、好对照。
import { raw, list, join, strong, table, trimTable, isBlankCell } from '../cells';
import { gzCell } from './almanacKit';

export const SIDE_OF = { 坎: '北', 艮: '东北', 震: '东', 巽: '东南', 离: '南', 坤: '西南', 兑: '西', 乾: '西北' };
const GUA = Object.keys(SIDE_OF);
export const ORDER = GUA.concat('中');
const GUA_RE = GUA.join('');
// 「坎北」「坎(北)」「北(坎)」「坎」都是同一方
export const guaOf = (v)=>{ const m = `${v || ''}`.match(new RegExp(`[${GUA_RE}]`)); return m ? m[0] : /^中/.test(`${v || ''}`) ? '中' : ''; };
export const sideCell = (v)=>{ const g = guaOf(v); return g === '中' ? '中宫' : g ? join([SIDE_OF[g], g], ' ') : v || ''; };
// 二十四山:干支照干支写,乾坤艮巽四维是卦名
const shan = (v)=>(guaOf(v) ? v : gzCell(v));
const split = (v, re = /[；]/)=>`${v || ''}`.split(re).map((x)=>x.trim()).filter(Boolean);
const dots = (v)=>join(split(v, /\s*[·・]\s*/), ' · ');
const all = (v, re)=>list(split(v, re), '；');
const LUCKY = { 生气: '吉', 天医: '吉', 延年: '吉', 伏位: '小吉', 祸害: '凶', 六煞: '凶', 五鬼: '凶', 绝命: '大凶' };
const luck = (v)=>(/吉$/.test(v) ? strong({ k: 'text', v, el: '木' }) : /凶$/.test(v) ? strong({ k: 'text', v, el: '火' }) : v || '');
const YUN = '(\\d)运';

// 收集盒:head 题头、fact 要点、cell 八方表的一格、rows 另起的表、note 口径
function box(){
	const o = { heads: [], facts: [], cols: [], palace: {}, extra: [], notes: [] };
	o.head = (k, v, top)=>{ if(!isBlankCell(v)){ o.heads.push({ k, v, ...(top ? { top: true } : {}) }); } };
	o.fact = (k, v)=>{ if(!isBlankCell(v)){ o.facts.push({ k, v }); } };
	o.note = (k, v)=>{ if(!isBlankCell(v)){ o.notes.push({ k, v }); } };
	o.cell = (g, col, v)=>{ const k = guaOf(g); if(!k || isBlankCell(v)){ return; } if(o.cols.indexOf(col) < 0){ o.cols.push(col); } (o.palace[k] = o.palace[k] || {})[col] = v; };
	// 一张表可以由几行凑成:同名的往后接
	o.rows = (title, headers, rows, first)=>{
		let t = o.extra.find((x)=>x.title === title);
		if(!t){ t = { title, headers, rows: [] }; o.extra[first ? 'unshift' : 'push'](t); }
		t.rows.push(...rows);
		return t.rows;
	};
	return o;
}
export function palaceTable(o, more = []){
	const have = ORDER.filter((g)=>o.palace[g]);
	return have.length ? trimTable(table(['方位', '卦'].concat(o.cols, more.map((x)=>x[0])), have.map((g)=>[g === '中' ? '中宫' : SIDE_OF[g], g === '中' ? '' : g].concat(o.cols.map((c)=>o.palace[g][c] || ''), more.map((x)=>x[1](g)))))) : null;
}
const facing = (z, x)=>`坐${z}向${x}`;
// 「坎(北)伏位、震(东)天医」→ 各归各方
const starCells = (o, v, col, seps = /[\s、；]+/)=>split(v, seps).forEach((x)=>{ const m = x.match(new RegExp(`^([${GUA_RE}])(?:[（(].+?[）)])?(.+)$`)); if(m){ o.cell(m[1], col, m[2]); if(LUCKY[m[2]]){ o.cell(m[1], '吉凶', luck(LUCKY[m[2]])); } } });

// 每派:[正则, (匹配, 盒)=>…];没有对上的行按「项：值」照列,一行不漏
const TI = { shen: '沈氏通行', youbi: '右弼（子午卯酉等用9）', bengong: '本宫数' };
const RULES = {
	玄空飞星: [
		[new RegExp(`^坐(.)向(.) ${YUN} · (.+?) · 格局：(.+)$`), (m, o)=>{ const p = m[4].match(/^(.+?)[（(](.+)[）)]$/) || [0, m[4], '']; o.head('坐向', facing(m[1], m[2]), true); o.head('元运', `${m[3]}运`, true); o.head('起盘', p[1]); o.head('格局', strong(m[5]), true); }],
		[/^取用：(.+)$/, (m, o)=>split(m[1], / · /).forEach((x)=>{
			const t = x.match(/^(门派|替星|兼向度界|五黄)(.+)$/);
			if(t){ o.note(t[1] === '五黄' ? '五黄取法' : t[1], TI[t[2]] || (t[1] === '兼向度界' ? { k: 'text', v: t[2] } : t[2])); }else{ o.note('五黄取法', x); }
		})],
		[/^零正：正神(.+?)\/零神(.+?) · (.+)$/, (m, o)=>{ o.head('宅', m[3]); o.fact('正神', sideCell(m[1])); o.fact('零神', sideCell(m[2])); }],
		[/^城门：(.+)$/, (m, o)=>split(m[1], /、/).forEach((x)=>o.fact(x.slice(0, x.charAt(0) === '副' ? 1 : 3).replace(/^副$/, '副城门'), sideCell(x)))],
		[/^结构：(.+)$/, (m, o)=>o.fact('结构', list(split(m[1], /、/).map((x)=>x.replace(/[（(]力缓[）)]$/, '·力缓')).map((x)=>(/·力缓$/.test(x) ? join([x.slice(0, -3), '力缓'], ' · ') : x))))],
		[/^(流年会断|流月会断)：(.+)$/, (m, o)=>o.fact(m[1], all(m[2]))],
		[/^流月飞星：月入中(\d) · 向首流月星(\d)(?: · 五黄到(.+?)（忌动）)?$/, (m, o)=>{ o.fact('流月入中', raw(m[1])); o.fact('向首流月星', raw(m[2])); o.fact('流月五黄（忌动）', sideCell(m[3])); }],
		[/^双星：(.+)$/, (m, o)=>split(m[1]).forEach((x)=>{ const t = x.match(/^(.+?)(\d)·(\d)[（(](.*)[）)]$/); if(t){ o.cell(t[1], '山星', raw(t[2])); o.cell(t[1], '向星', raw(t[3])); o.cell(t[1], '断', t[4]); } })],
		[/^收山出煞（三吉(.+?)）：(.+)$/, (m, o)=>{ o.fact('三吉星', raw(m[1])); o.fact('收山出煞', m[2]); }],
		[/^逐宫：(.+)$/, (m, o)=>split(m[1], /\s+/).forEach((x)=>{ const t = x.match(/^(.)(.)(.)$/); if(t){ o.cell(t[1], '形势', t[2]); o.cell(t[1], '收煞', t[3]); } })],
	],
	三合水法: [
		[/^水口(.)→(.+?)(?: · 立(.+?)[（(](.*)[）)])?$/, (m, o)=>{ o.head('水口', shan(m[1]), true); o.head('局', strong(m[2]), true); if(m[3]){ o.head('立向', join([m[3], m[4]], ' '), true); } }],
		[/^十三水法（(.+?)）第(\d+)条·(.+?)：(.+)$/, (m, o)=>{ o.fact('十三水法', join([m[1], { k: 'text', v: `第${m[2]}条` }, m[3]], ' · ')); o.fact('水法断', m[4]); }],
		[/^拨砂（(.+?)·我＝(.+?)）：(.+)$/, (m, o)=>{ o.fact('拨砂', join([m[1], `我＝${m[2]}`], ' · ')); split(m[3], /、/).forEach((x)=>o.cell(x, '砂', x.slice(1))); }],
		[/^坐度线法：穿山(.{2})\/透地(.{2})\/分金(.+)$/, (m, o)=>{ o.fact('穿山', gzCell(m[1])); o.fact('透地', gzCell(m[2])); o.fact('分金', m[3]); }],
	],
	紫白飞星: [
		[/^(\d+)年入中(.+)$/, (m, o)=>{ o.head('流年', { k: 'text', v: `${m[1]}年` }, true); o.head('年星入中', strong(m[2]), true); }],
		[/^(\d+)月入中(.+)$/, (m, o)=>o.fact('月星入中', join([{ k: 'text', v: `${m[1]}月` }, m[2]], ' · '))],
		[/^日紫白(.{2})入中(\d)[（(](.遁)(.*)[）)]$/, (m, o)=>o.fact('日星入中', join([gzCell(m[1]), raw(m[2]), m[3], m[4]], ' · '))],
		[/^时紫白(.)时入中(\d)$/, (m, o)=>o.fact('时星入中', join([gzCell(m[1]), raw(m[2])], ' · '))],
		[/^坎北.+$/, (m, o)=>split(m[0], /\s+/).forEach((x)=>{ const t = x.match(/^(.+?)([一二三四五六七八九].)(吉|凶)$/); if(t){ o.cell(t[1], '年星', t[2]); o.cell(t[1], '吉凶', luck(t[3])); } })],
	],
	八宅大游年: [
		[/^坐(.)(.四宅)(?: · 命卦(.)(.四命)(?:·(.+))?)?$/, (m, o)=>{ o.head('宅', join([`坐${m[1]}`, m[2]], ' · '), true); if(m[3]){ o.head('命卦', join([m[3], m[4]], ' · '), true); o.head('宅命', dots(m[5]), true); } }],
		[/^法脉：(.+?)（伏位卦＝(.)）(?: · (.+))?$/, (m, o)=>{ o.fact('法脉', m[3] ? join([m[1], m[3]], ' · ') : m[1]); o.fact('伏位卦', m[2]); }],
		[/^三元阳宅：(.+?) · （?(.+?)）?$/, (m, o)=>o.fact('三元阳宅', all(`${m[1]}；${m[2]}`))],
		[/^宅类：(.+?)·(.+?)（(.+)）$/, (m, o)=>{ o.fact('宅类', join([m[1], m[2]], ' · ')); o.note('宅类', all(m[3])); }],
		[/^命主：未录（(.+)）$/, (m, o)=>o.fact('命主', '未录')],
		[/^三要：门→主(.+?)\/主→灶(.+?)\/门→灶(.+?)·(.+)$/, (m, o)=>{ o.fact('三要', list([['门→主', m[1]], ['主→灶', m[2]], ['门→灶', m[3]]].map(([k, v])=>join([k, v], ' ')), '；')); o.fact('三要断', dots(m[4])); }],
		[/^三要（未齐，尚缺(.+?)）：(.+)$/, (m, o)=>{ split(m[2]).forEach((x)=>{ const t = x.match(/^(.卦)(.)（.+?）(.{2})(.?)$/); o.fact(t ? t[1] : '三要', t ? join([sideCell(t[2]), t[3], luck(t[4])], ' · ') : x); }); o.fact('三要未齐', list(split(m[1], /、/))); }],
		[/^游星(?:（以命卦(.)起伏位）)?：(.+)$/, (m, o)=>{ if(m[1]){ o.fact('起伏位', join(['命卦', m[1]], ' ')); } starCells(o, m[2], '游星'); }],
	],
	乾坤国宝: [
		[/^坐(.) · 先天位(.+?)\(主丁\)\/后天位(.+?)\(主财\)\/案劫(.+?)(?: · (合局))?$/, (m, o)=>{ o.head('坐山', sideCell(m[1]), true); if(m[5]){ o.head('局', strong(m[5]), true); } o.fact('先天位（主丁）', sideCell(m[2])); o.fact('后天位（主财）', sideCell(m[3])); o.fact('案劫位', sideCell(m[4])); }],
		[/^九水位：(.+)$/, (m, o)=>o.rows('九水位', ['水位', '水法'], split(m[1]).map((x)=>{ const i = x.indexOf('位') + 1; return [x.slice(0, i), x.slice(i)]; }))],
	],
	金锁玉关: [
		[/^得位(\d)\/8 (\d+)分$/, (m, o)=>{ o.head('得位', raw(`${m[1]}/8`), true); o.head('评分', strong({ k: 'text', v: `${m[2]}分` }), true); }],
		[/^(?:.(?:得位|失位|平)(?:\s|$))+$/, (m, o)=>split(m[0], /\s+/).forEach((x)=>o.cell(x, '砂水', /得位/.test(x) ? luck('得位') : x.slice(1)))],
		[/^断诀：(.+)$/, (m, o)=>o.rows('断诀', ['山', '见', '断'], split(m[1]).map((x)=>{ const t = x.match(/^(.)(.)—(.+)$/); return t ? [shan(t[1]), t[2], t[3]] : ['', '', x]; }))],
		[/^(宫全|跨宫)：(.+)$/, (m, o)=>o.fact(m[1], all(m[2]))],
		[/^三山参差之宫（作未定）：(.+)$/, (m, o)=>o.fact('三山参差（未定）', list(split(m[1], /、/)))],
		// 「坎失位未逢凶星；2026 年六白到；坤……」一宫有时两句:以卦字开头的才另起一宫
		[/^应期（(\d)运·(\d+)年）：(.+)$/, (m, o)=>{ o.head('元运', `${m[1]}运`); o.head('流年', { k: 'text', v: `${m[2]}年` }); let g = ''; const got = {}; split(m[3]).forEach((x)=>{ const t = x.match(new RegExp(`^([${GUA_RE}])(.+)$`)); if(t){ g = t[1]; got[g] = [t[2]]; }else if(g){ got[g].push(x); } }); Object.keys(got).forEach((k)=>o.cell(k, '应期', list(got[k], '；'))); }],
	],
	辅星水法: [
		[/^辅星(.+?)起(.)(?:·(合法))?$/, (m, o)=>{ o.head('起星', join([m[1], m[2]], ' '), true); if(m[3]){ o.head('局', strong(m[3]), true); } }],
		[/^坎.+离.+$/, (m, o)=>split(m[0], /\s+/).forEach((x)=>{ const t = x.match(/^(.)(..)(来|去)?$/); if(t){ o.cell(t[1], '游星', t[2]); o.cell(t[1], '吉凶', luck(LUCKY[t[2]] || '')); o.cell(t[1], '水', t[3] ? `${t[3]}水` : ''); } })],
	],
	净阴净阳: [
		[/^龙(.)(.?)\/向(.)(.?)\/水(.)(.?) · (.+?)·(.+)$/, (m, o)=>{ [['龙', m[1], m[2]], ['向', m[3], m[4]], ['水', m[5], m[6]]].forEach(([k, s, y])=>o.fact(k, join([shan(s), y ? `净${y}` : ''], ' · '))); o.head('断', strong(join([m[7], m[8]], ' · ')), true); }],
		[/^六秀：(.+)$/, (m, o)=>o.fact('六秀', list(split(m[1], /、/).map((x)=>join([x.charAt(0), shan(x.slice(1))], ' '))))],
	],
	玄空大卦: [
		[/^向(.+?)\(卦运(\d)\)\/坐(.+?)\(卦运(\d)\) · 正神(\d+)零神(\d+)$/, (m, o)=>{ o.head('向', join([m[1], { k: 'text', v: `${m[2]}运` }], ' · '), true); o.head('坐', join([m[3], { k: 'text', v: `${m[4]}运` }], ' · '), true); o.fact('正神', raw(m[5])); o.fact('零神', raw(m[6])); }],
		[/^向首度数 (.+?) → (.+?) (.)爻（(.)宫·入卦 (.+?)）$/, (m, o)=>{ o.fact('向首度数', raw(m[1])); o.fact('向首卦爻', join([m[2], `${m[3]}爻`, `${m[4]}宫`], ' · ')); o.fact('入卦', raw(m[5])); }],
		[/^卦气：(.+)$/, (m, o)=>o.fact('卦气', all(m[1], /、/))],
		[/^二元八运：(.)(\d)运 (\d+)–(\d+)（(\d+)年·(.+)）$/, (m, o)=>{ o.fact('二元八运', join([m[1], { k: 'text', v: `${m[2]}运` }, m[6]], ' · ')); o.fact('起讫', raw(`${m[3]}–${m[4]}`)); }],
		[/^正神([\d·]+)／零神([\d·]+)$/, (m, o)=>{ o.fact('正神四运', raw(m[1])); o.fact('零神四运', raw(m[2])); }],
		[/^四数：(.+)$/, (m, o)=>o.rows('四数', ['山水', '卦', '气', '位', '运', '宫'], split(m[1]).map((x, i)=>{ const t = x.match(/^(.+?)\(气(\d)\/位(\d)\/运(\d)\/宫(\d)\)$/); return t ? [['向', '山', '龙', '水'][i], t[1], raw(t[2]), raw(t[3]), raw(t[4]), raw(t[5])] : [x, '', '', '', '', '']; }))],
		[/^些子法：抽第(\d)爻 · (?:抽\d爻：)?(.+)$/, (m, o)=>o.fact('抽爻换象', join([{ k: 'text', v: `第${m[1]}爻` }, m[2]], ' · '))],
		[/^交通(.+?)：五行(.+?)\/卦运(.+?)\/亲缘(.+?)\/打劫(.+?)\/后天(.+)$/, (m, o)=>{ o.rows('交通', ['交通', '五行', '卦运', '亲缘', '打劫', '后天'], [m.slice(1, 7).map((x)=>(x === '—' ? '' : x))]); }],
	],
	形势峦头: [
		[/^((?:(?:龙虎|明堂|水口|太极|龙|穴|砂|水|向)-?\d+)+) · 总(-?\d+)·(.+)$/, (m, o)=>{ o.head('总分', strong(raw(m[2])), true); o.head('格', strong(m[3]), true); o.rows('逐纲评分', ['纲', '分'], (m[1].match(/(龙虎|明堂|水口|太极|龙|穴|砂|水|向)(-?\d+)/g) || []).map((x)=>{ const t = x.match(/^(\D+?)(-?\d+)$/); return [t[1], raw(t[2])]; })); }],
		[/^形体：(.+)$/, (m, o)=>split(m[1], /\//).forEach((x)=>{ const t = x.match(/^(九星|穴形|定穴|倒杖|水城)(.+)$/); if(t && t[2] !== '—'){ o.fact(t[1], t[2]); } })],
		[/^九纲：(.+)$/, (m, o)=>split(m[1], / · /).forEach((x)=>{ const t = x.match(/^(明堂|龙虎|水口|证穴)(.+)$/); if(t && t[2] !== '—'){ o.fact(t[1], all(t[2], /\//)); } })],
		[/^(穴证名目|权重调制|否决)：(.+)$/, (m, o)=>o.fact(m[1], all(m[2]))],
		[/^(只作参考、不计分)：(.+)$/, (m, o)=>o.note('只作参考', all(m[2]))],
	],
	择日选择: [
		[/^(.{2})年神：太岁(.+?)\/岁破(.+?)\/三煞(.+?)\/五黄(.+?) · 忌动(.+)$/, (m, o)=>{ o.head('年', gzCell(m[1]), true); [['太岁', m[2]], ['岁破', m[3]], ['五黄', m[5]]].forEach(([k, v])=>o.fact(k, sideCell(v))); o.fact('三煞', list(m[4].split('').map(gzCell))); split(m[6], /、/).forEach((x)=>o.fact('忌动', x)); }],
		[/^坐山(.)（(.+?)）本年：(.+)$/, (m, o)=>{ o.head('坐山', join([shan(m[1]), SIDE_OF[guaOf(m[2])] || m[2]], ' · '), true); o.fact('坐山本年', strong(all(m[3]))); }],
		[/^日课：建除(.)\/(.+?)\/(.)宿$/, (m, o)=>{ o.fact('建除', `${m[1]}日`); o.fact('黄黑道', m[2]); o.fact('值宿', `${m[3]}宿`); }],
		[/^造命四纲（坐(.)）：已评 (.+?)(?: · 来龙(.)[（(](.+?)[）)])?(?: · 主命(\d+)(男|女)(.)命[（(](.)[）)])?$/, (m, o)=>{ if(m[3]){ o.fact('来龙', join([shan(m[3]), m[4]], ' · ')); } if(m[5]){ o.fact('主命', join([{ k: 'text', v: `${m[5]}年` }, m[6], `${m[7]}命`, m[8]], ' · ')); } }],
		// 「年柱天河水(水)克我来龙火·伤龙」:四柱对来龙、坐山、主命逐条
		[/^(补龙|扶山|相主|避煞)：(.+)$/, (m, o)=>{ o.rows('造命四纲', ['纲', '柱', '作用', '断'], split(m[2]).map((x)=>{ const c = x.match(/^(.柱)(.+?)·(.+)$/); return c ? [m[1], c[1], c[2], c[3]] : [m[1], '', x, '']; })); }],
		[/^课评：(.+?)\((-?\d+)\)$/, (m, o)=>{ o.head('课评', strong(m[1]), true); o.fact('课分', raw(m[2])); }],
		[/^用事：(.+?)·(.+)$/, (m, o)=>o.fact('用事', join([m[1], m[2]], ' · '))],
		[/^干支搭配（(.+?)）：(.+?)(?:；寒暖：(.+))?$/, (m, o)=>{ o.fact('四柱', join(m[1].split(' ').map(gzCell), ' ')); o.fact('干支搭配', m[2]); o.fact('寒暖', m[3]); }],
		[/^斗首（坐(.)·(.)）：(.+?)；(.+)$/, (m, o)=>{ o.fact('斗首', list(split(m[3], /\s+/).map((x)=>{ const t = x.match(/^(.)(.)→(.+)$/); return t ? join([`${t[1]}柱`, gzCell(t[2]), t[3]], ' ') : x; }), '；')); o.fact('斗首得位', list(split(m[4], /\//).map((x)=>{ const t = x.match(/^(.+?)(\d)位$/); return t ? join([t[1], raw(t[2])], ' ') : x; }), '；')); }],
	],
	玄空六法: [
		[new RegExp(`^${YUN} 坐(.) 向(.)(?:（(\\d+)–(\\d+)）)?$`), (m, o)=>{ o.head('坐向', facing(m[2], m[3]), true); o.head('元运', join([`${m[1]}运`, m[4] ? raw(`${m[4]}–${m[5]}`) : ''], ' '), true); }],
		[/^(玄空（零正）|雌雄|金龙|挨星|城门|太岁)：(.+?)(?: —— (.+))?$/, (m, o)=>{ o.rows('六法', ['法', '断', '依据'], [[m[1], strong(m[2]), m[3] || '']], true); }],
		[/^综断：(.+?)（合(\d)·违(\d)）$/, (m, o)=>{ o.head('综断', strong(m[1]), true); o.head('合违', { k: 'text', v: `合${m[2]}·违${m[3]}` }, true); }],
	],
	命理派: [
		[/^命主 (\d+)年(男|女) · (.)命（(.四命)·(.)）· (.+)$/, (m, o)=>{ o.head('命主', join([{ k: 'text', v: `${m[1]}年` }, m[2], `${m[3]}命`, m[4], m[5]], ' · '), true); o.fact('宜', m[6]); }],
		[/^喜忌：(.+)$/, (m, o)=>o.fact('喜忌', m[1])],
		[/^宅：坐(.)（(.+?)·(.+?)·(.)）$/, (m, o)=>o.head('宅', join([`坐${m[1]}`, m[3], m[4]], ' · '), true)],
		[/^相配：(.+?)；宅对命(.+?)；五行(.+?) → (.+)$/, (m, o)=>{ o.fact('宅命', m[1]); o.fact('宅对命', m[2]); o.fact('五行', m[3]); o.head('断', strong(m[4]), true); }],
		[/^个人(吉方|凶方)：(.+)$/, (m, o)=>starCells(o, m[2], '游星')],
	],
	综合罗经: [
		[/^坐(.) 向(.) · 度数 (.+)$/, (m, o)=>{ o.heads.unshift({ k: '坐向', top: true, v: facing(m[1], m[2]) }, { k: '度数', top: true, v: raw(m[3]) }); }],
		[/^盘式：(.+?)——(.+)$/, (m, o)=>{ o.head('盘式', m[1]); o.note('盘式', m[2]); }],
		[/^(盘式口径)：(.+)$/, (m, o)=>o.note(m[1], m[2])],
		[/^各派采参：(.+)$/, (m, o)=>split(m[1]).forEach((x)=>{ const t = x.match(/^(.+?)：(.+)$/); if(t){ o.note(t[1], t[2]); } })],
		[/^(三针分工)：(.+)$/, (m, o)=>o.note(m[1], m[2])],
		[/^(分金择优|穿山择优)(?:（坐.）)?：(.+)$/, (m, o)=>{ o.pick = m[1]; o.fact(m[1], m[2]); }],
		[/^([✓✗]) (.{2})（(.+?)）：(.+?)；位置性：(.+)$/, (m, o)=>{ o.rows(o.pick || '分金择优', ['干支', '度界', '可用', '缘由', '位置'], [[gzCell(m[2]), raw(m[3]), m[1] === '✓' ? strong('可用') : '不可用', m[4].replace(/——(?:不可用|可用)$/, ''), m[5]]]); }],
		[/^首选：(.{2})（中线 (.+?)，.+）$/, (m, o)=>o.fact('分金首选', join([gzCell(m[1]), raw(m[2])], ' · '))],
		[/^兼线校验：坐(.)兼(.) (.+?) —— (.+?)（(.+)）$/, (m, o)=>{ o.fact('兼线', join([`坐${m[1]}兼${m[2]}`, raw(m[3])], ' ')); o.fact('兼线断', m[4]); o.fact('兼线校验', list(split(m[5], /\//).map((x)=>join([x.slice(0, -1), x.slice(-1)], ' ')), '；')); }],
		[/^(天星八贵)：(.+)$/, (m, o)=>o.fact(m[1], list(split(m[2], /、/).map(shan)))],
		[/^三针：(.+)$/, (m, o)=>o.rows('三针', ['针', '偏', '落山'], split(m[1]).map((x)=>{ const t = x.match(/^(.+?)(?:\((.+?)\))?＝(.)山$/); return t ? [t[1], raw(t[2] || ''), shan(t[3])] : [x, '', '']; }))],
		[/^线法：穿山(.{2})[（(](.+?)[）)]\/透地(.{2})(?:·(.+?))?(?:·(空亡))?\/分金(.{2})[（(](.+)[）)]$/, (m, o)=>o.rows('线法', ['线', '干支', '断'], [['穿山', gzCell(m[1]), m[2].replace(/）?$/, (x)=>(/（/.test(m[2]) && !x ? '）' : x))], ['透地', gzCell(m[3]), join([m[4] === '空亡' ? '' : m[4], m[5] || (m[4] === '空亡' ? '空亡' : '')], ' · ')], ['分金', gzCell(m[6]), m[7]]])],
		[/^卦爻：(.+?) (.)爻（(.)宫·入卦(.+?)）$/, (m, o)=>{ o.fact('卦爻', join([m[1], `${m[2]}爻`, `${m[3]}宫`], ' · ')); o.fact('入卦', raw(m[4])); }],
		[/^二十八宿：(.)宿（(.+?)）.*$/, (m, o)=>{ o.fact('二十八宿', join([`${m[1]}宿`, m[2]], ' · ')); o.note('二十八宿', '等分示意，非周天盈缩实度'); }],
		[/^卦宫：(.+?) · (.)元(.?) · 净(.)$/, (m, o)=>{ o.fact('卦宫', sideCell(m[1])); o.fact('元龙', join([`${m[2]}元`, m[3], `净${m[4]}`], ' · ')); }],
		[/^判向(?:（(.+?)）)?：(.+)$/, (m, o)=>o.fact('判向', m[1] ? join([m[1], m[2]], ' · ') : m[2])],
		[/^(?:本盘式无此层（已移除）|这种盘没有)：(.+)$/, (m, o)=>o.note('本盘式无此层', list(split(m[1], /、/).map((x)=>({ renpan: '人盘', tianpan: '天盘', yigua: '易卦层' }[x] || x))))],
		[/^(定向法|内外局权衡)：(.+)$/, (m, o)=>o.fact(m[1], m[2].replace(/\*\*/g, ''))],
	],
	大玄空: [
		[new RegExp(`^坐(.)（(.)宫）${YUN} · (.+?) · (.宅)[（(](.+?)[）)]$`), (m, o)=>{ o.head('坐山', join([shan(m[1]), SIDE_OF[guaOf(m[2])] || m[2]], ' · '), true); o.head('元运', join([`${m[3]}运`, m[4]], ' · '), true); o.head('宅', join([m[5], m[6]], ' · ')); }],
		[/^(\d)入中（(.+?)(?:·(.)星)?） · (.飞)$/, (m, o)=>o.fact('入中', join([raw(m[1]), m[2], m[3] ? `${m[3]}星` : '', m[4]], ' · '))],
		[/^八宫挨星：(.+)$/, (m, o)=>split(m[1], /\s+/).forEach((x)=>{ const t = x.match(/^(.)(\d)(?:\((.+)\))?$/); if(t){ o.cell(t[1], '挨星', raw(t[2])); o.cell(t[1], '实况', t[3]); } })],
		[/^正神 (\d+) \/ 零神 (\d+) · (.+?)（合(\d)·反(\d)）$/, (m, o)=>{ o.fact('正神', raw(m[1].split('').join('·'))); o.fact('零神', raw(m[2].split('').join('·'))); o.head('局', strong(m[3])); o.fact('合反', { k: 'text', v: `合${m[4]}·反${m[5]}` }); }],
		[/^警示：(.+)$/, (m, o)=>split(m[1]).forEach((x)=>{ const t = x.match(/^(.)方(.+)$/); if(t){ o.cell(t[1], '警示', t[2]); } })],
		[/^合十合生成：(.+)$/, (m, o)=>split(m[1]).forEach((x)=>{ const t = x.match(/^(.)方(\d)(.+)$/); if(t){ o.cell(t[1], '合', t[3]); } })],
	],
	水龙平洋: [
		[/^分派：(.+?)（([^（）]+)）· (.+)$/, (m, o)=>{ o.head('分派', join([m[1], m[2]], ' · '), true); o.note('水龙', m[3]); }],
		[/^逐项：(.+)$/, (m, o)=>o.rows('逐项评分', ['项', '断', '分'], split(m[1]).map((x)=>{ const t = x.match(/^(玄武之水（龙身）|枝水缠护|环抱重数|水之转折|穴后|水龙五星|水形吉字|水形凶字|.+?)(.+)\(([+-]?\d+)\)$/); return t ? [t[1], t[2], raw(t[3])] : ['', x, '']; }))],
		[/^总分 (-?\d+) · (.+?)（合(\d+)·违(\d+)）$/, (m, o)=>{ o.head('总分', strong(raw(m[1])), true); o.head('格', strong(m[2]), true); o.fact('合违', { k: 'text', v: `合${m[3]}·违${m[4]}` }); }],
		[/^水形字：吉\[(.*?)\] 凶\[(.*?)\]$/, (m, o)=>{ o.fact('水形吉字', list(m[1].split(''))); o.fact('水形凶字', list(m[2].split(''))); }],
		[/^三大格：(.+?) → 立向 (.+)$/, (m, o)=>{ o.fact('三大格', m[1]); o.fact('立向', all(m[2])); }],
		[/^水龙（平洋）一路：(.+)$/, (m, o)=>o.note('水龙平洋', m[1])],
	],
	改造化煞: [
		[new RegExp(`^(.宅) (?:向(.) )?${YUN} · (.+)$`), (m, o)=>{ o.head('宅', m[1]); if(m[2]){ o.head('向', shan(m[2]), true); } o.head('元运', `${m[3]}运`, true); o.fact('总论', m[4]); }],
		[/^(形煞|形煞化解)：(.+)$/, (m, o)=>{ const fix = m[1] !== '形煞'; const t = o.rows('形煞', ['煞', '方位', '害', '化解'], [], true); split(m[2], fix ? /；(?=[^；→]+→)/ : /；/).forEach((x)=>{ const c = fix ? x.match(/^(.+?)→(.+)$/) : x.match(/^(.+?)(?:\(([^—]+)\))?—(.+)$/); if(!c){ return; } if(fix){ const row = t.find((r)=>r[0] === c[1]); if(row){ row[3] = list(split(c[2], /／/), '；'); } }else{ t.push([c[1], sideCell(c[2]), c[3], '']); } }); }],
		[/^气煞·(日课|理气)：(.+)$/, (m, o)=>{
			const t = o.rows('气煞', ['煞', '由来', '方位', '山', '向', '运', '动静'], []);
			split(m[2]).forEach((x)=>{
				const a = x.match(/^(.+?)\((.\(.+?\))\)·(.+)$/) || null;
				const b = x.match(/^(.\(.+?\))(.+?)\(山(\d)向(\d)运(\d)\)·(.+)$/) || null;
				const move = (v)=>(/有动象/.test(v) ? strong(v) : v);
				if(b){ t.push([b[2], '理气', sideCell(b[1]), raw(b[3]), raw(b[4]), raw(b[5]), move(b[6])]); }
				else if(a){ t.push([a[1], '日课', sideCell(a[2]), '', '', '', move(a[3])]); }
				else{ t.push([x, m[1], '', '', '', '', '']); }
			});
		}],
		[/^令星煞：(.+?)（当令向星 (\d) 居 (.+)）$/, (m, o)=>{ o.fact('令星煞', m[1]); o.fact('当令向星', join([raw(m[2]), sideCell(m[3])], ' · ')); }],
		[/^化解用品：(.+)$/, (m, o)=>o.fact('化解用品', list(split(m[1], /、/)))],
		[/^口径：(.+)$/, (m, o)=>o.note('气煞', m[1])],
	],
	阳宅判断: [
		[new RegExp(`^(城市|农村)阳宅 (?:向(.) )?${YUN} · (.+)$`), (m, o)=>{ o.head('宅', `${m[1]}阳宅`); if(m[2]){ o.head('向', shan(m[2]), true); } o.head('元运', `${m[3]}运`, true); const t = m[4].match(/^(.+?)（(外局.+)）$/); o.fact('综断', strong(t ? t[1] : m[4])); if(t){ split(t[2]).forEach((x)=>{ const c = x.match(/^(.局)合 (\d+) 违 (\d+)$/); if(c){ o.fact(`${c[1]}合违`, { k: 'text', v: `合${c[2]}·违${c[3]}` }); } }); } }],
		[/^首重向首：向首在(.+?)，向星(\d)(.+?)；格局(.+)$/, (m, o)=>{ o.fact('向首', join([sideCell(m[1]), { k: 'text', v: `向星 ${m[2]}` }, m[3]], ' · ')); o.head('格局', strong(m[4]), true); }],
		[/^外局：(.+)$/, (m, o)=>split(m[1], /\s+/).forEach((x)=>{ const t = x.match(/^(.)\(.+?\)(山|水)(\d)(合|违)$/); if(t){ o.cell(t[1], '外局', t[2]); o.cell(t[1], '星', raw(t[3])); o.cell(t[1], '合违', t[4]); } })],
		[/^峤星：(.+?)（强化对宫(.+?)）——(.+)$/, (m, o)=>{ o.fact('峤星', join([sideCell(m[1]), sideCell(m[2])], ' → ')); o.fact('峤星断', m[3]); }],
		[/^内局：(.+)$/, (m, o)=>o.rows('内局', ['处', '方位', '合违'], split(m[1], /\s+/).map((x)=>{ const t = x.match(/^(.{2})(?:\((.+)\))?(合|违|未录)$/); return t ? [t[1], sideCell(t[2]), t[3]] : [x, '', '']; }))],
		[/^(峦头凶格|室内凶局)：(.+)$/, (m, o)=>o.fact(m[1], all(m[2]))],
		[/^【?待核·机器建议，未经人工确认，不可作已定之事】?户型图几何检出：(.+)$/, (m, o)=>o.fact('户型图检出（未经人工确认）', all(m[1]))],
		[/^（几何检测未判 (\d+) 项——(.+)）$/, (m, o)=>o.note('几何检测', m[2])],
		[/^客星（(.{2})）：太岁(.+?)\/岁破(.+?)\/年五黄(.+?)(?:\/飞太岁(.+))?$/, (m, o)=>{ o.head('流年', gzCell(m[1])); [['太岁', m[2]], ['岁破', m[3]], ['五黄', m[4]], ['飞太岁', m[5]]].forEach(([k, v])=>{ if(v){ o.fact(k, sideCell(v)); } }); }],
		[/^🔴 (.+)$/, (m, o)=>o.note('主客', m[1])],
		[/^内外合参：(.+)$/, (m, o)=>o.note('内外合参', m[1])],
	],
};

// 一派的正文 → 收集盒;段名「风水·某派」与「某派」都认
export const schoolOf = (title)=>{ const t = `${title || ''}`.replace(/^风水·/, ''); return RULES[t] ? t : ''; };
export function readSchool(title, lines){
	const o = box();
	lines.forEach((line)=>{
		const rule = RULES[schoolOf(title)].find(([re])=>re.test(line));
		if(rule){ rule[1](line.match(rule[0]), o); return; }
		const m = line.match(/^([^：]{1,14})：(.+)$/);
		if(m){ o.fact(m[1], m[2]); }else{ o.note('', line); }
	});
	// 同一项出现几次(忌动几方)并成一格
	const merged = [];
	o.facts.forEach((f)=>{ const hit = merged.find((x)=>x.k === f.k && f.k === '忌动'); if(hit){ hit.v = list((hit.v.k === 'list' ? hit.v.v : [hit.v]).concat(sideCell(f.v))); }else{ merged.push(f.k === '忌动' ? { k: f.k, v: sideCell(f.v) } : f); } });
	o.facts = merged;
	o.tables = o.extra.filter((x)=>x.rows.length).map((x)=>({ title: x.title, block: trimTable(table(x.headers, x.rows)) }));
	return o;
}
