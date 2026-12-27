// 邵子神数 · 导出文档:四柱 → 四位数 → 条文号,与本命条文并排;六十四钥匙、完整结构、元会运世在后。
import { kvs, table, section, subhead } from '../cells';
import { splitItems } from '../snapshotDoc';
import { restSections } from './kit';
import { P, hasVerse, verseBlock, verseRows, pillarsFrom, pillarTable, kinHead, dayRule, keSection, raw, num, list, join } from './shusuanKit';

const POS = ['年位', '月位', '日位', '时位'];
// 「乾卦损家人元吉，主损家人、元吉、…等吉象。」只是把钥匙名与特殊事项连成一句:列全了就不重写,留下末尾的象意
function restated(text, items){
	const m = text.match(/^.+?卦[^，]*，主([^，；。]+)。$/);
	if(!m){ return null; }
	const t = m[1].match(/等?(吉象|动象|阻滞之象|变化|之象|象)$/);
	const said = (t ? m[1].slice(0, t.index) : m[1]).split('、').filter(Boolean);
	return said.every((x)=>items.indexOf(x) >= 0) ? { tone: t && !/^之?象$/.test(t[1]) ? t[1] : '' } : null;
}
const GUA_NAME = { 泰: '泰卦', 否: '否卦' };
const NO_DATA = /^(无此项目资料|查无此类别资料|—)?$/;

export function buildShaoziDoc(snap, { level = 'curated' } = {}){
	const pillars = pillarsFrom(snap);
	const no = snap.kv('四位起数', '条文号');
	if(pillars.length !== 4 || !no){ return null; }
	const fullDoc = level === 'full';
	const at = (t, k)=>snap.kv(t, k);
	const digits = POS.map((k)=>at('四位起数', k).match(/^(\d+)（(.+)）$/) || []);

	const steps = section('qishu', 'chart', '起数', [
		pillarTable(pillars, [
			['数', digits.map((d)=>(d[1] ? num(d[1]) : ''))],
			['卦', digits.map((d)=>P(d[2]))],
			['河洛数', [at('河洛纳音', '年河洛'), '', at('河洛纳音', '日河洛'), ''].map((x)=>(x ? num(x) : ''))],
			['纳音', [at('河洛纳音', '年纳音'), '', at('河洛纳音', '日纳音'), '']],
		]),
		kvs([
			{ k: '刻数', v: at('起盘', '刻数') },
			{ k: '条文号', v: num(no) },
			{ k: '集', v: at('四位起数', '集') },
			{ k: '卦名', v: P(at('四位起数', '卦名')) },
			{ k: '日主五行', v: at('河洛纳音', '日主五行') },
		]),
	], { from: ['四柱', '四位起数', '河洛纳音'] });

	const text = at('条文', '基础条文');
	const life = section('benming', 'chart', '本命条文', [
		subhead(join(['条文', num(no)], ' ')),
		...(hasVerse(text) ? verseRows('条文', text) : [kvs([{ k: '条文', v: '库里没有这一条' }])]),
	], { from: ['条文'] });

	// ── 六十四钥匙:标记只说有的,完整档把没有的也写明
	const flags = at('64钥匙', '常用标记').split('；').map((x)=>x.match(/^(.+?)：(是|否)$/)).filter(Boolean);
	const yes = flags.filter((m)=>m[2] === '是').map((m)=>m[1]);
	const none = flags.filter((m)=>m[2] === '否').map((m)=>GUA_NAME[m[1]] || m[1]);
	const special = splitItems(at('64钥匙', '特殊事项')).map(P);
	const about = P(at('64钥匙', '说明'));
	const same = restated(about, special);
	const info = (k)=>{ const v = at('64钥匙', k); return !fullDoc && NO_DATA.test(v) ? '' : P(v); };
	const key = section('yaoshi', 'pattern', '64钥匙', kvs([
		{ k: '钥匙名', v: P(at('64钥匙', '钥匙名')) },
		{ k: '说明', v: same ? '' : about },
		{ k: '特殊事项', v: list(special.map((x)=>GUA_NAME[x] || x)) },
		{ k: '象意', v: same ? same.tone : '' },
		{ k: '常用标记', v: list(yes.map((x)=>GUA_NAME[x] || x)) },
		...(fullDoc ? [{ k: '没有的标记', v: list(none) }] : []),
		{ k: '时辰信息', v: info('时辰信息') },
		{ k: '运限信息', v: info('运限信息') },
		{ k: '命格指标', v: P(at('64钥匙', '命格指标')) },
	]), { from: ['64钥匙'] });

	const whole = at('条文', '完整条文');
	const struct = section('jiegou', 'detail', '完整结构', [
		table(['项', '数'], [['天干总数', '天干总数'], ['地支总数', '地支总数'], ['河洛数', '河洛数'], ['天数成卦', '天数成卦'], ['地数成卦', '地数成卦'], ['基础数', '基础数'], ['条文编号', '条文编号']].map(([n, k])=>[n, num(at('完整结构', k))]).filter((r)=>r[1].v), { aligns: ['left', 'right'] }),
		kvs([
			{ k: '卦象', v: P(at('完整结构', '卦象')) },
			{ k: '条文', v: hasVerse(whole) ? '' : (whole ? '库里没有这一条' : '') },
		]),
		hasVerse(whole) ? verseBlock(whole) : null,
	], { level: 'full', from: ['完整结构', '条文'] });
	const cycle = section('yuanhui', 'detail', '元会运世', kvs(snap.kvs('元会运世').map((it)=>({ k: it.k, v: it.k === '出生年' ? raw(it.v) : it.v.replace(/\s+-\s+/, '：') }))), { level: 'full', from: ['元会运世'] });
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		dayRule(snap),
		{ k: '64钥匙细调', v: at('起盘', '64钥匙细调') === '关闭' ? '不用' : '用' },
		{ k: '四柱来源', v: at('起盘', '四柱来源') },
	]), { level: 'full', from: ['起盘'] });

	const used = ['起盘', '四柱', '四位起数', '河洛纳音', '条文', '64钥匙', '完整结构', '元会运世', '考刻'];
	return {
		key: 'shaozi', tech: '邵子神数', title: '邵子神数', termNotes: true,
		head: kinHead(snap, { skip: ['64钥匙细调', '四柱来源', '刻数'] }),
		sections: [steps, life, keSection(snap), key, struct, cycle, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
