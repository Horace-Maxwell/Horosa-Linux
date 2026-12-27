// 七政四余「坚七政」星盘样式 · 导出文档:星曜、今古两制宿度、十二宫带年限、宿界、择日、张果断语。
import { raw, gz, num, list, join, stage, strong, table, subhead, section, trimTable, isBlankCell, quoteText } from '../cells';
import { ZHI } from '../ganzhi';
import { infoHead, plainSection, restSections } from './kit';
import { SPARE, nowBlocks } from './ziweiKit';

const SU = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸'.split('');
const STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const ERAS = [['今制宿度', '今制'], ['古制宿度', '古制']];
const wide = (s)=>`${s || ''}`.replace(/˚/g, '°');
// 「星次：丑宫(星纪)；西座：摩羯」→ { 星次:…, 西座:… }
const fieldsOf = (v)=>{ const o = {}; `${v || ''}`.split('；').forEach((x)=>{ const i = x.indexOf('：'); if(i > 0){ o[x.slice(0, i)] = x.slice(i + 1); } }); return o; };
const items = (v)=>`${v || ''}`.split('、').filter((x)=>x && x !== '无');
// 「丑宫(星纪)」→ 丑 · 星纪;「17卯火56'05」→ 17°56′05″ 卯
const station = (v)=>{ const m = `${v || ''}`.match(/^(.)宫\((.+?)\)$/); return m ? join([gz(m[1]), m[2]], ' · ') : v || ''; };
const mansion = (v)=>{ const m = wide(v).match(/^(.)([\d.]+)°$/); return m ? `${m[1]} ${m[2]}°` : v || ''; };
const degree = (v)=>{ const m = `${v || ''}`.match(/^(\d+)(.)([木火土金水日月])(\d+)'(\d+)$/); return m && ZHI.indexOf(m[2]) >= 0 ? join([gz(m[2]), raw(`${Number(m[1])}°${m[4]}′${m[5]}″`)], ' ') : v || ''; };

const geo = (v, plus, minus)=>{ const m = wide(v).match(/^(-?)([\d.]+)°$/); return m ? `${m[2]}°${m[1] ? minus : plus}` : ''; };
// 同一处的几条说法大同小异:一条的各分句别条里都有,就只留说得最全的那条
const clauses = (s)=>s.split(/[，。]/).filter(Boolean);
const fullest = (l)=>l.filter((s, i)=>!l.some((o, j)=>{ if(i === j){ return false; } const a = clauses(s); const b = clauses(o); return a.every((c)=>b.indexOf(c) >= 0) && (b.length > a.length || j < i); }));

export function buildGuolaoKinDoc(snap, { level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const facts = {};
	snap.kvs('起盘').forEach((it)=>{ facts[it.k] = it.v; });
	const stars = snap.kvs('星曜').map((it)=>({ name: it.k, ...fieldsOf(it.v) })).filter((s)=>s['星次']);
	if(!facts['立命'] || !stars.length){ return null; }
	const pillars = snap.kvs('四柱').map((it)=>it.v).filter((v)=>v && v.length === 2);
	const head = infoHead(snap, {
		from: '起盘', when: '起盘时间', skip: ['地点', '上升', '中天', '立命', '时辰', '命宫地支'],
		value: { 节气月: (v)=>num(Number(v)) },
	}).map((it)=>(it.k === '地点' ? { ...it, v: raw([geo(facts['经度'], 'E', 'W'), geo(facts['纬度'], 'N', 'S')].filter(Boolean).join(' ')) } : it)).concat([
		{ k: '四柱', v: list(pillars.map((p)=>gz(p))) },
		{ k: '命宫', v: facts['命宫地支'] ? gz(facts['命宫地支']) : '' },
		{ k: '立命', v: raw(wide(facts['立命'])) }, { k: '上升', v: raw(wide(facts['上升'])) }, { k: '中天', v: raw(wide(facts['中天'])) },
	]).filter((it)=>!isBlankCell(it.v));

	// ── 年限:一宫一段「0-19岁｜水星｜申」,并进十二宫表
	const life = {};
	const limit = {};
	snap.kvs('年限').forEach((it)=>{ const m = `${it.v}`.match(/^(\d+)-(\d+)岁｜(.+?)｜(.)$/); if(m){ limit[it.k] = { from: Number(m[1]), to: Number(m[2]), lord: m[3], zhi: m[4] }; }else{ life[it.k] = it.v; } });
	const age = life['当前年龄'] === undefined ? null : Number(life['当前年龄']);
	const big = `${life['当前大限'] || ''}`.match(/^(.+?)\((.)\) · 限主(.+?) · (\d+)[–-](\d+) 岁\((.+?)\)$/);
	const year = `${life['流年'] || ''}`.match(/^(.)｜(.+)$/);
	const now = age === null ? null : section('cike', 'now', '此刻', nowBlocks([
		{ k: '年龄', v: num(age) },
		{ k: '大限', v: big ? join([big[1], gz(big[2])], ' ') : life['当前大限'], hint: big ? raw(`${big[4]}~${big[5]} · ${big[6].replace('–', '~')}${SPARE}`) : '' },
		{ k: '限主', v: big ? big[3] : '' },
		{ k: '流年', v: year ? join([gz(year[1]), year[2]], ' ') : life['流年'] },
	]), { from: ['年限'] });

	const starTable = section('xingyao', 'chart', '星曜', trimTable(table(['星曜', '星次', '星座', '星度', '宿度', '黄经', '纬度', '高度', '五行', '状态', '岐度'], stars.map((s)=>[
		s.name, station(s['星次']), s['西座'], raw(wide(s['星度'])), mansion(s['宿度']), raw(wide(s['黄经'])), raw(wide(s['纬度'])), raw(wide(s['高度'])), s['五行'], s['状态'], s['岐度'],
	]), { aligns: ['left', 'left', 'left', 'right', 'left', 'right', 'right', 'right'] })), { from: ['星曜'] });

	const houses = snap.kvs('十二宫').map((it)=>({ name: it.k, ...fieldsOf(it.v) }));
	const palace = section('shiergong', 'chart', '十二宫', trimTable(table(['宫位', '星次', '宫头', '落曜', '限主', '岁数', '神煞'], houses.map((h)=>{
		const l = limit[h.name];
		const row = [join([h.name, h['地支'] ? gz(h['地支']) : ''].filter(Boolean), ' '), (`${h['星次'] || ''}`.match(/\((.+?)\)/) || [])[1] || '', raw(wide(h['宫头'])), list(items(h['星曜'])), l ? l.lord : '', l ? raw(`${l.from}~${l.to}`) : '', list(items(h['神煞']).map((x, i, l)=>(i === l.length - 1 && STAGES.indexOf(x) >= 0 ? stage(x) : x)))];
		return big && h.name === big[1] ? row.map(strong) : row;
	}), { widths: [15, 9, 9, 15, 9, 10, 33] })), { from: ['十二宫', '年限', '神煞'] });

	// ── 今古两制:入宿与宿元素按制不同,黄道位置两制一样
	const eras = ERAS.map(([title, label])=>{
		const rows = {};
		snap.kvs(title).forEach((it)=>{ if(it.k !== '宿界'){ rows[it.k] = fieldsOf(it.v); } });
		const edge = {};
		`${(snap.kvs(title).find((it)=>it.k === '宿界') || {}).v || ''}`.split(/\s{2,}/).forEach((x)=>{ const m = x.trim().match(/^(.)[木火土金水日月][:：]\s*(\S+)$/); if(m){ edge[m[1]] = m[2]; } });
		return { title, label, rows, edge };
	});
	const has = eras.filter((e)=>Object.keys(e.rows).length);
	const names = stars.map((s)=>s.name).filter((n)=>has.some((e)=>e.rows[n]));
	const inSu = has.length ? section('ruxiu', 'chart', '入宿', trimTable(table(['星曜', '黄道位置'].concat(...has.map((e)=>[`${e.label}入宿`, `${e.label}五行`])), names.map((n)=>[n, degree((has[0].rows[n] || {})['黄道位置'])].concat(...has.map((e)=>[(e.rows[n] || {})['入宿'] ? `${e.rows[n]['入宿']}宿` : '', (e.rows[n] || {})['宿元素'] || '']))))), { from: has.map((e)=>e.title) }) : null;
	const edgeRows = SU.filter((s)=>has.some((e)=>e.edge[s])).map((s)=>[`${s}宿`].concat(has.map((e)=>degree(e.edge[s]))));
	const half = Math.ceil(edgeRows.length / 2);
	const edges = edgeRows.length ? section('xiujie', 'detail', '二十八宿宿界', [edgeRows.slice(0, half), edgeRows.slice(half)].filter((r)=>r.length).map((r)=>table(['宿'].concat(has.map((e)=>`${e.label}起点`)), r, { span: '6' })), { level: 'full', from: has.map((e)=>e.title) }) : null;

	// ── 择日
	const pick = {};
	const days = [];
	snap.lines('择日').forEach((l)=>{
		const m = l.match(/^(-?\d{1,5}-\d{2}-\d{2}) (周.) (..)(?:：(.+))?$/);
		if(m){ const f = fieldsOf(m[4]); days.push([raw(m[1]), m[2], gz(m[3]), num(Number(f['评分'])), list(items(f['吉星'])), list(items(f['忌星'])), f['宜'] || '', f['忌'] || '']); return; }
		const i = l.indexOf('：');
		if(i > 0){ pick[l.slice(0, i)] = l.slice(i + 1); }
	});
	const election = days.length ? section('zeri', 'timeline', '择日', [
		subhead(join(['用途', pick['用途'] || '通用', raw(`${pick['日期范围'] || ''}`.replace(' 至 ', ' – '))], ' · ')),
		trimTable(table(['日期', '星期', '干支', '评分', '吉星', '忌星', '宜', '忌'], fullDoc ? days : days.slice(0, 5), { aligns: ['left', 'left', 'left', 'right'] })),
	], { from: ['择日'] }) : null;

	// ── 张果断语:同一处的几条合在一起,原句照登
	const says = [];
	snap.lines('张果断语').forEach((l)=>{
		const m = l.match(/^(.+?)临(.)：(.+?)｜(.+)$/);
		if(!m){ return; }
		const at = says.find((x)=>x.star === m[1] && x.zhi === m[2] && x.kind === m[3]);
		if(!at){ says.push({ star: m[1], zhi: m[2], kind: m[3], text: [m[4]] }); }else if(at.text.indexOf(m[4]) < 0){ at.text.push(m[4]); }
	});
	const FULL = { 日: '太阳', 月: '太阴', 罗: '罗睺', 计: '计都', 孛: '月孛', 气: '紫气', 炁: '紫气' };
	const verdict = says.length ? section('zhangguo', 'pattern', '张果断语', table(['星曜', '落宫', '类别', '断语'], says.map((x)=>[FULL[x.star] || x.star, gz(x.zhi), x.kind, quoteText((fullDoc ? fullest(x.text) : fullest(x.text).slice(0, 1)).join(''))]), { widths: [12, 8, 10, 70] }), { from: ['张果断语'] }) : null;

	const extra = ['流时', '命宫解读'].filter((t)=>snap.has(t)).map((t)=>plainSection(snap, t, { part: 'detail' }));
	const used = ['起盘', '四柱', '星曜', '十二宫', '神煞', '年限', '择日', '张果断语', '流时', '命宫解读'].concat(ERAS.map((e)=>e[0]));
	return {
		key: 'qizhengkin', tech: '七政四余', title: '七政四余', termNotes: true, head,
		sections: [now, starTable, palace, inSu, verdict, election, edges].concat(extra, restSections(snap, used)).filter(Boolean),
	};
}
