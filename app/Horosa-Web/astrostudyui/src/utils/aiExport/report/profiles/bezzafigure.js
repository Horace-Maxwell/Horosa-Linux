// 推运图 · 导出文档。以真太阳弧把整张盘随周日运动推进:先给当前弧与此刻前后的接触,再是各点的时位与黄经。
import { raw, num, table, kvs, section, para } from '../cells';
import { nowParts, minutePart } from '../nowInfo';
import { readBirth, dayAt, ageNow, starOf, signDeg, sharpDeg, stamp, arcText, aroundTable } from './directionsKit';

const NAME = { 合: '合相', '-': '' };
const pointName = (v)=>{ const m = `${v || ''}`.trim().match(/^(.+?)[(（]世俗[)）]$/); return m ? `世俗${starOf(m[1]).name}` : starOf(v).name; };
const signed = (v)=>{ const n = Number(v); return Number.isFinite(n) ? `${n < 0 ? '-' : '+'}${arcText(v)}` : `${v || ''}`; };

export function buildBezzaDoc(snap, { now, level = 'curated', extra = {} }){
	const POS = '推运图位置';
	const HIT = '推运图接触';
	const pos = snap.table(POS);
	if(!pos || !pos.rows.length){ return null; }
	const birth = readBirth(snap, extra);
	const set = {};
	snap.kvs('推运图').forEach((it)=>{ set[it.k] = it.v; });
	const target = stamp(set['目标时刻']);
	const arc = `${set['推运弧'] || ''}`.match(/^-?[\d.]+/);
	const years = `${set['年龄'] || ''}`.match(/-?[\d.]+/);

	const basis = section('mubiao', 'now', '推运弧', kvs([
		{ k: '目标时刻', v: raw(target ? minutePart(target.date) : set['目标时刻']) }, { k: '年龄', v: years ? num(level === 'full' ? years[0] : Number(years[0]).toFixed(2)) : set['年龄'], hint: /回归年/.test(set['年龄'] || '') ? '按回归年' : '' },
		{ k: '推运弧', v: arc ? raw(arcText(arc[0])) : set['推运弧'], hint: '真太阳弧，赤经' },
	]), { from: ['推运图'], lead: true });

	const hits = ((snap.table(HIT) || {}).rows || []).map((r)=>{ const at = stamp(r[7]); return at ? { ...at, kind: r[0], p: pointName(r[1]), n: pointName(r[2]), how: NAME[r[3]] === undefined ? r[3] : NAME[r[3]], arc: r[4], gap: r[5], age: r[6] } : null; }).filter(Boolean).sort((a, b)=>a.day - b.day);
	const nowT = nowParts(now);
	const day = dayAt(nowT);
	// 只算了目标时刻前后约一年:此刻离目标太远时以目标时刻为中心
	const live = target && Math.abs(target.day - day) < 200;
	const center = live || !target ? { t: nowT, day, word: '此刻' } : { t: target.t, day: target.day, word: '目标时刻' };
	const cike = hits.length ? section('cike', 'now', live ? '此刻前后的接触' : '目标时刻前后的接触', aroundTable(hits, { ...center, birthDay: birth.day, n: 99, exact: level === 'full', headers: ['类别', '动点', '相位', '本命点', '弧', '距当前弧'], row: (r)=>[r.kind ? `短·${r.kind}` : '', r.p, r.how, r.n, raw(arcText(r.arc)), raw(signed(r.gap))], aligns: ['left', 'left', 'left', 'left', 'right', 'right'] }), { from: [HIT, '当前时点'] })
		: section('cike', 'now', '目标时刻前后的接触', snap.lines(HIT).filter((l)=>l.trim() && !/^\|/.test(l.trim())).map((l)=>para(l.trim())), { from: [HIT] });

	const where = section('weizhi', 'chart', '各点位置', table(['点', '本命', '推运', '本命时位', '推运时位'], pos.rows.map((r)=>[pointName(r[0]), sharpDeg(extra, pointName(r[0]), r[1]), signDeg(r[4]), raw(r[2]), raw(r[3])]), { aligns: ['left', 'left', 'left', 'right', 'right'], span: '8,12' }), { from: [POS] });

	const words = section('ciyi', 'glossary', '词义', kvs([
		{ k: '时位', v: '天顶 0，下降 6，天底 12，上升 18；从子午线起随周日运动向西数，每时为半弧的六分之一。' },
		{ k: '世俗相位', v: '动点推进后与本命点的时位差 0、4、6、8、12 时，即合、六合、刑、拱、冲。' },
		{ k: '黄道相位', v: '本命星的黄道相位点推进到某点的本命时位。' },
		{ k: '子午映点、地平映点', v: '两点时位对子午轴或地平轴对称。' },
	]), { from: ['方法说明'] });
	const notes = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '推进', v: '每点按自身半弧走，地平上用昼半弧，地平下用夜半弧。' },
		{ k: '世俗福点、世俗精神点', v: '取在时位上：上升 18 时加减日月时位差；推进时按天赤道上的点走，每时 15 度。' },
		{ k: '应期', v: '当前弧前后容许度内的接触为近期应期；弧换年龄按真太阳弧逆算。' },
	]), { from: ['方法说明'], level: 'full' });

	const age = ageNow(birth, now);
	return { key: 'bezzafigure', tech: '推运图', title: '推运图', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [basis, cike, where, words, notes].filter(Boolean) };
}
