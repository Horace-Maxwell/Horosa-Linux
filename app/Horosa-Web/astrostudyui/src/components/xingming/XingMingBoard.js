// 姓名中栏图:名字横排成大字,字上拼音、字下康熙笔画;名字本身就是五格图 ——
// 天格、地格的括线在字上,人格、外格的括线在字下,总格是最底下那条线的和。单姓上 / 单名下的「假数 1」画成虚框,也占一格。
// 全是 HTML 栅格(一字一列,括线跨列),字长字短都不用量宽;显示的是数笔画用的那个字(horosa-script-keep),切语言不改它。
import React from 'react';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import useBoxWidth from '../../utils/useBoxWidth';
import { GE_LABEL } from './core/xingmingEngine';
import { gradeLabel, GENDER_LABEL } from './xingmingSnapshot';
import { pinyinOf } from './core/namePinyin';

// 五行色:与八字 / 六壬等页同一组全站令牌(亮暗两套)
const WX_TOKEN = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
export function wxColor(wx){ return WX_TOKEN[wx] ? `var(--horosa-bazi-${WX_TOKEN[wx]})` : 'var(--horosa-text-soft)'; }
export function gradeClass(grade, judged = true){
	if(!judged){ return 'is-none'; }
	if(grade === 'ji'){ return 'is-ji'; }
	return grade === 'xiong' || grade === 'daxiong' ? 'is-xiong' : 'is-mid';
}

// 字下的笔画:中日文写「7 画」,英文写 7 strokes —— 两个字的模板太宽,不进对照,在这里按界面语言写
export function useStrokeText(){
	const en = useUiScriptMode() === 'en';
	return (n)=>(en ? `${n} ${Number(n) === 1 ? 'stroke' : 'strokes'}` : `${n} 画`);
}

const FOUR = ['ren', 'di', 'wai', 'zong'];

// 横排的格:[{ kind: 'jia' | 'char', group, info }]
export function boardCells(result){
	const cells = [];
	if(result.wuge.tianJia){ cells.push({ kind: 'jia', group: 'surname' }); }
	result.surnameChars.forEach((c)=>cells.push({ kind: 'char', group: 'surname', info: c }));
	result.givenChars.forEach((c)=>cells.push({ kind: 'char', group: 'given', info: c }));
	if(result.wuge.diJia){ cells.push({ kind: 'jia', group: 'given' }); }
	return cells;
}

// 三才配置(如「木金木」):天、人、地三个五行各占一段 —— 英文档逐段译成 Wood / Metal / Wood,段间连接号由样式补
export function SancaiEls({ sc }){
	return (
		<span className="horosa-xingming-sancai">
			{[sc.tian, sc.ren, sc.di].map((w, i)=><span key={i} className="horosa-xingming-sancai-el" style={{ color: wxColor(w) }}>{w}</span>)}
		</span>
	);
}

// 三才一句话:人格对天格、人格对地格、整体配置里有凶就是「有凶」;全吉为「吉」;其余(含原书断为平的)为「平」
export function sancaiVerdict(sc){
	if(!sc){ return null; }
	const grades = [sc.upper.grade, sc.lower.grade, ...sc.whole.map((w)=>w.grade)];
	if(grades.some((g)=>g === 'xiong' || g === 'daxiong')){ return { cls: 'is-xiong', label: '有凶' }; }
	if(grades.every((g)=>g === 'ji')){ return { cls: 'is-ji', label: '吉' }; }
	return { cls: 'is-mid', label: '平' };
}

// 四格里命中的特别数:短命 / 破坏数标凶;头领数男命为吉,不标 —— 女命标「女命大凶」,性别未定标中性的「按男命判」
const FLAG_LABEL = { shortLife: '短命数', destruction: '破坏数' };
function flagsOf(result){
	const out = [];
	const push = (key, label, cls)=>{ if(!out.some((x)=>x.key === key)){ out.push({ key, label, cls }); } };
	FOUR.forEach((k)=>{
		const f = result.ge[k].flags || [];
		f.forEach((x)=>{ if(FLAG_LABEL[x]){ push(x, FLAG_LABEL[x], 'is-xiong'); } });
		if(f.includes('femaleXiong')){ push('leader', '头领数 · 女命大凶', 'is-xiong'); }
		else if(f.includes('leader') && !result.gender){ push('leader', '头领数 · 按男命判', 'is-mid'); }
	});
	return out;
}

// 顶上一行结论:四格几吉几凶、三才、命中的特别数
export function Verdict({ result }){
	const n = (cls)=>FOUR.filter((k)=>gradeClass(result.ge[k].grade) === cls).length;
	const scv = sancaiVerdict(result.sancai);
	const typed = `${result.surname}${result.given}`;
	const shown = [...result.surnameChars, ...result.givenChars].map((c)=>c.trad).join('');
	return (
		<div className="horosa-xingming-verdict">
			{result.summary.allFourJi ? <b className="is-ji">四格全吉</b> : (
				<span className="horosa-xingming-verdict-item"><span>四格</span>
					{n('is-ji') ? <b className="is-ji">{`吉 ${n('is-ji')}`}</b> : null}
					{n('is-xiong') ? <b className="is-xiong">{`凶 ${n('is-xiong')}`}</b> : null}
					{n('is-mid') ? <b className="is-mid">{`参半 ${n('is-mid')}`}</b> : null}
				</span>
			)}
			{result.sancai ? <span className="horosa-xingming-verdict-item"><span>三才</span><SancaiEls sc={result.sancai} /><b className={scv.cls}>{scv.label}</b></span> : null}
			{flagsOf(result).map((f)=><b key={f.key} className={f.cls}>{f.label}</b>)}
			<span className="horosa-xingming-verdict-item"><span>{result.gender ? GENDER_LABEL[result.gender] : '性别未定'}</span></span>
			{shown !== typed ? <span className="horosa-xingming-verdict-item"><span>原写作</span><span className={SCRIPT_KEEP_CLASS}>{typed}</span></span> : null}
		</div>
	);
}

function Ge({ k, g, from, to, side }){
	const judged = k !== 'tian';
	return (
		<div className={`horosa-xingming-ge is-${k} is-${side}`} style={{ gridColumn: `${from + 1} / ${to + 2}`, '--xgm-span': to - from + 1 }}>
			<div className="horosa-xingming-ge-text">
				<span className="horosa-xingming-ge-name">{GE_LABEL[k]}</span>
				<strong className={gradeClass(g.grade, judged)}>{g.value}</strong>
				<span className="horosa-xingming-ge-sub"><span style={{ color: wxColor(g.wx) }}>{g.wx}</span><span className={gradeClass(g.grade, judged)}>{judged ? gradeLabel(g.grade) : '不论吉凶'}</span></span>
			</div>
		</div>
	);
}

// 字号四档(按格数):[档, 字的大小, 一格占全宽的几成]。中栏窄时格子跟着收,字按格宽收,不然字压着字
const SIZES = [[4, 'is-l', 92, 0.23], [6, 'is-m', 76, 0.16], [9, 'is-s', 52, 0.11], [Infinity, 'is-xs', 30, 0.055]];
export function glyphSize(count, width){
	const [, size, px, share] = SIZES.find((s)=>count <= s[0]);
	return { size, px: width ? Math.max(11, Math.min(px, Math.floor(width * share * 0.88))) : px };
}

function NameFigure({ result }){
	const [box, w] = useBoxWidth();
	const strokes = useStrokeText();
	const cells = boardCells(result);
	const ge = result.ge;
	const split = cells.findIndex((c)=>c.group === 'given');
	const last = cells.length - 1;
	const { size, px } = glyphSize(cells.length, w);
	return (
		<div data-horosa-export-root="xingming" data-figure-row="" className={`horosa-xingming-figure ${size}${w && w < 420 ? ' is-tight' : ''}`} role="group" aria-label="姓名五格图" ref={box} style={{ gridTemplateColumns: `repeat(${cells.length}, var(--xgm-cell))`, '--horosa-xingming-glyph': `${px}px` }}>
			<Ge k="tian" g={ge.tian} from={0} to={split - 1} side="top" />
			<Ge k="di" g={ge.di} from={split} to={last} side="top" />
			{cells.map((c, i)=>(c.kind === 'jia' ? (
				<div key={`jia-${c.group}`} className="horosa-xingming-glyph is-jia">
					<span className="horosa-xingming-glyph-py" />
					<span className="horosa-xingming-glyph-char"><i>1</i></span>
					<span className="horosa-xingming-glyph-n">假数</span>
				</div>
			) : (
				<div key={`ch-${i}`} className="horosa-xingming-glyph">
					<span className={`horosa-xingming-glyph-py ${SCRIPT_KEEP_CLASS}`}>{pinyinOf(c.info.ch, c.group)}</span>
					<span className={`horosa-xingming-glyph-char ${SCRIPT_KEEP_CLASS}`}>{c.info.trad}</span>
					<span className={c.info.source === 'manual' ? 'horosa-xingming-glyph-n is-manual' : 'horosa-xingming-glyph-n'}>{strokes(c.info.strokes)}</span>
				</div>
			)))}
			<Ge k="ren" g={ge.ren} from={split - 1} to={split} side="low" />
			<Ge k="wai" g={ge.wai} from={0} to={last} side="low" />
			<Ge k="zong" g={ge.zong} from={0} to={last} side="sum" />
		</div>
	);
}

// 三才:天 → 人 → 地 三格的五行,格与格之间的连线表示生克(相生实线、相克虚线、同性双线,箭头指向被生 / 被克的一格);
// 线上写关系名与原书吉凶
const UPPER_DIR = { tianShengRen: ['sheng', 1], renShengTian: ['sheng', -1], tianKeRen: ['ke', 1], renKeTian: ['ke', -1], same: ['same', 0] };
const LOWER_DIR = { renShengDi: ['sheng', 1], diShengRen: ['sheng', -1], renKeDi: ['ke', 1], diKeRen: ['ke', -1], same: ['same', 0] };
function Seal({ k, g }){
	return (
		<div className="horosa-xingming-seal" style={{ '--horosa-xingming-el': wxColor(g.wx) }}>
			<span className="horosa-xingming-seal-ring">{g.wx}</span>
			<span className="horosa-xingming-seal-label">{GE_LABEL[k]}</span>
		</div>
	);
}
function Link({ rel, dir }){
	const [kind, way] = dir || ['same', 0];
	return (
		<div className={`horosa-xingming-link is-${kind}`}>
			<span className="horosa-xingming-link-text"><span>{rel.name}</span><b className={gradeClass(rel.grade)}>{gradeLabel(rel.grade)}</b></span>
			<span aria-hidden="true" className={`horosa-xingming-link-line${way > 0 ? ' to-right' : (way < 0 ? ' to-left' : '')}`} />
		</div>
	);
}
function SancaiStrip({ result }){
	const sc = result.sancai;
	const ge = result.ge;
	return (
		<div className="horosa-xingming-strip">
			<div className="horosa-xingming-strip-row" role="group" aria-label="三才">
				<Seal k="tian" g={ge.tian} />
				<Link rel={sc.upper} dir={UPPER_DIR[sc.upper.key]} />
				<Seal k="ren" g={ge.ren} />
				<Link rel={sc.lower} dir={LOWER_DIR[sc.lower.key]} />
				<Seal k="di" g={ge.di} />
			</div>
			{sc.whole.length ? <div className="horosa-xingming-strip-whole">{sc.whole.map((w)=><span key={w.key}><span>整体</span><span>{w.name}</span><b className={gradeClass(w.grade)}>{gradeLabel(w.grade)}</b></span>)}</div> : null}
		</div>
	);
}

export default function XingMingBoard({ result }){
	return (
		<div className="horosa-xingming-stage">
			<Verdict result={result} />
			<NameFigure result={result} />
			{result.sancai ? <SancaiStrip result={result} /> : null}
		</div>
	);
}
