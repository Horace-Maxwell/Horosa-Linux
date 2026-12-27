// 小六壬 · 导出文档。三传并列(主什么、五行方位、取象、断),接着是怎么数出来的;其余各宫的类象进完整档。
import { MAIN_PALM, MAIN_RING, DAO_NINE, DAO_RING } from '../../../../components/xiaoliuren/core/xiaoliurenConst';
import { num, join, table, kvs, section, strong, trimTable, raw } from '../cells';
import { artHead, pillarsOf, pillarsCell, askedOf, says } from './xiaoshuKit';

const el = (v)=>(v ? { k: 'text', v, el: v } : '');
const NO = ['第一传', '第二传', '第三传'];

// 「大安:大安：木·正东」起头,往下是取象、几句断、被克时拜谁
function readGods(lines){
	const out = [];
	lines.forEach((l)=>{
		const m = l.match(/^(..)(?:\((.)(.)\))?:(?:..：(.)[·、](.+))?/);
		if(m){ out.push({ name: m[1], gua: m[2] || '', el: m[3] || m[4] || '', at: m[5] === '内' ? '中宫' : m[5] || '', body: [] }); return; }
		if(out.length && !/^今传本/.test(l)){ out[out.length - 1].body.push(l); }
	});
	return out.map((g)=>{
		const bai = g.body.map((l)=>l.match(/^若被.+克制：可拜(.+?)(?:\((.+)\))?。?$/)).find(Boolean);
		const text = g.body.filter((l)=>!/^若被.+克制：可拜/.test(l));
		return { ...g, keys: text[0] || '', say: text.slice(1), bai: bai ? bai[1] : '', baiNote: bai ? bai[2] || '' : '' };
	});
}

// 相邻两传的生克:「速喜火生病符土(1生2) → 生」;只写了关系、没有断语的,断那格留空
function readPairs(lines, cures){
	return lines.map((l)=>{
		const m = l.match(/^(..)(.)(生|克|与)(..)(.)(?:比和)?(?:\((\d)[生克](\d)\))? → (.+)$/);
		if(!m){ return null; }
		const cure = m[3] === '克' ? cures.find((c)=>c.victim === m[4] && c.by === m[1]) : null;
		return [
			m[6] ? join([NO[m[6] - 1], NO[m[7] - 1]], ' → ') : '',
			m[3] === '与' ? `${m[1]}与${m[4]}比和` : `${m[1]}${m[3]}${m[4]}`,
			/^(生|克|比和|被生|被克)$/.test(m[8]) ? '' : m[8],
			cure ? cure.bai : '',
		];
	}).filter(Boolean);
}
const ACROSS = { 生: '第一传生第三传', 克: '第一传克第三传', 被生: '第三传生第一传', 被克: '第三传克第一传', 比和: '第一传与第三传比和' };

export function buildXiaoLiuRenDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const chuan = snap.lines('三传').map((l)=>l.match(/^(第.传) ([^\s(（]+)(?:[(（](.)(.)[)）])? —— (.+)$/)).filter(Boolean).map((m)=>({ no: m[1], name: m[2], role: m[5] }));
	if(chuan.length !== 3){ return null; }
	const gods = readGods(snap.lines('九神'));
	const godOf = (n)=>gods.find((g)=>g.name === n) || { name: n, keys: '', say: [] };
	const setup = snap.kv('起课', '流派').match(/^(.+?)；三数：([\d、]+)\((.+)\)$/) || [];
	const dao = setup[1] === '道门九宫';
	const nums = `${setup[2] || ''}`.split('、').map(Number);
	const by = /手录/.test(setup[3] || '') ? '手录' : (/取自占时/.test(setup[3] || '') ? '占时' : '');
	const special = snap.lines('化解').map((l)=>(l.match(/^特例：(.+)$/) || [])[1]).filter(Boolean);
	const cures = snap.lines('化解').map((l)=>l.match(/^(.+?)被(.+?)克 → 拜(.+?)化解$/)).filter(Boolean).map((m)=>({ victim: m[1], by: m[2], bai: m[3] }));

	// ── 三传:应了特例的那句单独列出,断里不再写第二遍
	const three = chuan.map((c)=>({ ...c, g: godOf(c.name) }));
	const row = (k, fn)=>[k].concat(three.map(fn));
	const main = section('sanchuan', 'chart', '三传', [
		table(['传'].concat(three.map((c)=>`${c.no} ${c.name}`)), [
			row('主', (c)=>c.role),
			...(dao ? [row('卦', (c)=>(c.g.gua === '中' ? '中宫' : c.g.gua))] : []),
			row('五行', (c)=>el(c.g.el)), row('方位', (c)=>c.g.at), row('取象', (c)=>strong(c.g.keys)),
			row('断', (c)=>says(c.g.say.filter((x)=>special.indexOf(x) < 0))),
			...(full ? [row('受克可拜', (c)=>c.g.bai)] : []),
		], { variant: 'dossier', span: '6,12' }),
		kvs([{ k: '特例', v: says(special) }]),
	], { from: ['三传', '九神', '化解'] });
	const across = snap.lines('生克').map((l)=>l.match(/^一↔三：(.+?)\(/)).find(Boolean);
	const relate = dao ? section('shengke', 'relation', '生克与化解', trimTable(table(['传', '生克', '断', '化解可拜'],
		readPairs(snap.lines('生克'), cures).concat(across && ACROSS[across[1]] ? [[join([NO[0], NO[2]], ' ↔ '), ACROSS[across[1]], '诸例只论相邻两传，此处无定论', '']] : []))), { from: ['生克', '化解'] }) : null;

	// ── 起法:自大安起数,后一数从前一传起;按这三数推不出原来的三传就只写数
	const ring = dao ? DAO_RING : MAIN_RING;
	const palm = (n)=>{ const p = dao ? DAO_NINE[n].palm : MAIN_PALM[n]; return p ? join([p.finger, ['第一节', '第二节', '第三节'][p.jie - 1]], ' ') : ''; };
	let at = 0;
	const steps = nums.length === 3 && nums.every((n)=>n > 0) ? nums.map((n)=>{ const start = ring[at]; at = (at + n - 1) % ring.length; return { start, n, end: ring[at] }; }) : [];
	const sure = steps.length === 3 && steps.every((s, i)=>s.end === chuan[i].name);
	const SRC = by === '占时' ? ['农历月', '农历日', '时支序数'] : [by, by, by];
	const how = section('qifa', 'chart', '起法', sure
		? trimTable(table(['传', '数', '取自', '起于', '落于', '掌诀'], steps.map((s, i)=>[chuan[i].no, num(s.n), SRC[i], s.start, s.end, palm(s.end)]), { aligns: ['', 'right'] }))
		: kvs([{ k: '三数', v: raw(setup[2] || '') }, { k: '取自', v: by }]), { from: ['起课'] });

	const rest = gods.filter((g)=>!chuan.some((c)=>c.name === g.name));
	const others = section('leixiang', 'detail', '其余各宫', trimTable(table(['宫', '卦', '五行', '方位', '取象', '断', '受克可拜'], rest.map((g)=>[g.name, g.gua === '中' ? '中宫' : g.gua, el(g.el), g.at, g.keys, says(g.say), g.bai]), { widths: [9, 7, 8, 9, 15, 41, 11] })), { level: 'full', from: ['九神'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		dao ? null : { k: '生克', v: '主流六宫不调取五行生克，判读以各宫吉凶直断' },
		dao && (full || chuan.some((c)=>c.name === '病符')) ? { k: '病符五行', v: '题头作金、西南，九宫表作坤、土；此处取土' } : null,
		...(full ? gods.filter((g)=>g.baiNote).map((g)=>({ k: g.bai, v: g.baiNote })) : []),
	]), { from: ['生克', '九神'] });

	return {
		key: 'xiaoliuren', tech: '小六壬', title: '小六壬', termNotes: true,
		head: artHead(snap, '起课', [
			{ k: '所问', v: askedOf(snap, '问事') },
			{ k: '四柱', v: pillarsCell(pillarsOf(snap, '起课')) },
			{ k: '流派', v: setup[1] || '' },
		]),
		sections: [main, relate, how, others, basis].filter(Boolean),
	};
}
