// 梅花盘(中栏):与六爻盘同一张盘面 —— 一圈细线、顶上写时刻与四柱,中间本卦 / 互卦 / 变卦并排,底下一句结论。
// 每半个卦左边写是体是用、哪一卦,右边写与体的生克、当令不当令;卦画与卦名按该卦五行上色。
// 只画,不算:断语、应期、爻辞都取自 analyzeMeihua(与右栏、快照同一份);逐条的解释在右栏「体用」,这里不重复。
import { useLayoutEffect, useRef, useState } from 'react';
import { XQPopover } from '../../xq-ui';
import * as AstroConst from '../../../constants/AstroConst';
import { useUiLongLabels } from '../../../utils/uiEnglish';
import { EN_KEEP_CLASS } from '../../../utils/scriptMode';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import { getXunEmpty } from '../../gua/GuaConst';
import { GAN_WUXING, ZHI_WUXING } from '../../gua/LiuYaoConst';
import { GUA_LINES, GUA_ELEM, XIANTIAN_NUM, gua64Name } from '../../gua/meihua/bagua';
import { yaoName } from '../../gua/meihua/facade';
import { dongText, faText, zhiNote, HU_FROM_BIAN } from '../../gua/meihua/say';
import { gzTimeText } from '../GZChart';
import './meihua.less';

const POS = [1, 2, 3, 4, 5, 6];
const POS_WORD = ['初', '二', '三', '四', '五', '上'];

// 五行 → 色类名(色值取全站八字五行色,见 meihua.less)
const ELEM_CLASS = { 木: 'mh-el-wood', 火: 'mh-el-fire', 土: 'mh-el-earth', 金: 'mh-el-metal', 水: 'mh-el-water' };
export const elemClass = (elem)=>ELEM_CLASS[elem] || '';

// 一幅卦 = 左边的字 + 卦画 + 右边的字,三栏定宽(布局 px),卦画都在自己那幅的正中,三幅逐行对齐。
// 按盘宽分档:large 三幅并排再大一档;wide / compact 三幅并排;narrow 本卦在上、互变在下;stack 一幅一行。英文、日文字长,栏宽与门槛另给
const TIERS = [
	{ key: 'large', from: 1120, minH: 980, zh: { l: 88, r: 88 }, long: { l: 130, r: 118 }, bar: 160, thick: 20, pitch: 36 },
	{ key: 'wide', from: 800, fromLong: 860, zh: { l: 72, r: 72 }, long: { l: 104, r: 92 }, bar: 116 },
	{ key: 'compact', from: 530, fromLong: 740, zh: { l: 52, r: 62 }, long: { l: 98, r: 86 }, bar: 104 },
	{ key: 'narrow', from: 380, fromLong: 510, zh: { l: 52, r: 62 }, long: { l: 98, r: 86 }, bar: 96, across: 2 },
	{ key: 'stack', from: 0, zh: { l: 72, r: 72 }, long: { l: 104, r: 92 }, bar: 104, across: 1 },
];
const EDGE = { large: 80, wide: 80, compact: 44, narrow: 44, stack: 32 };   // 框外框内的留白合计
const BAR_MIN = 44; const GAP_MIN = 6; const GAP_MAX = 40;
export function tierOf(w, h, long){
	const width = w || 860;
	const t = TIERS.find((x)=>width >= (long && x.fromLong ? x.fromLong : x.from) && (!x.minH || h >= x.minH)) || TIERS[TIERS.length - 1];
	const { l, r } = long ? t.long : t.zh;
	const n = t.across || 3;
	const room = width - EDGE[t.key] - n * (l + r);
	const bar = Math.max(BAR_MIN, Math.min(t.bar, Math.floor((room - (n - 1) * GAP_MIN) / n)));
	const gap = n > 1 ? Math.max(0, Math.min(GAP_MAX, Math.floor((room - n * bar) / (n - 1)))) : 0;
	return { key: t.key, l, r, bar, gap, thick: t.thick || 15, pitch: t.pitch || 27 };
}

/** 三爻(六爻里的一半),自下而上。moving = 动的位次(1..3,自下数),main = 梅花取的那一爻;记号画在卦画右边 */
function Trigram({ lines, t, moving = [], main = [], ghost }){
	const H = t.thick + t.pitch * 2;
	const seg = t.bar * 0.43;
	const mx = t.bar + 12;
	const r = t.thick * 0.32;
	return (
		<svg className="mh-lines" width={t.bar} height={H} viewBox={`0 0 ${t.bar} ${H}`} aria-hidden="true" focusable="false">
			{lines.map((v, i)=>{
				const y = (2 - i) * t.pitch;
				const cy = y + t.thick / 2;
				const on = main.indexOf(i + 1) >= 0;
				return (
					<g key={i} className={ghost || (v !== 0 && v !== 1) ? 'mh-line is-ghost' : 'mh-line'}>
						{v === 0 ? (
							<>
								<rect x={0} y={y} width={seg} height={t.thick} />
								<rect x={t.bar - seg} y={y} width={seg} height={t.thick} />
							</>
						) : <rect x={0} y={y} width={t.bar} height={t.thick} />}
						{moving.indexOf(i + 1) >= 0 ? (
							<g className={`mh-mark${on ? ' is-main' : ''}`}>
								{v === 1 ? <circle cx={mx} cy={cy} r={r + 0.6} /> : <path d={`M${mx - r} ${cy - r} L${mx + r} ${cy + r} M${mx + r} ${cy - r} L${mx - r} ${cy + r}`} />}
							</g>
						) : null}
					</g>
				);
			})}
		</svg>
	);
}

/** 半个卦:左边身份与卦名,中间卦画,右边与体的生克、当令。点了到右栏看这一卦的类象 */
function Half({ gua, elem, num, qi, role, rel, lines, t, moving, main, isTi, showNum, onGua }){
	if(!gua){
		return <div className="mh-half is-empty"><span className="mh-who" /><Trigram lines={lines || [-1, -1, -1]} t={t} moving={moving} main={main} ghost={!lines} /><span className="mh-how" /></div>;
	}
	return (
		<button type="button" className={`mh-half ${elemClass(elem)}${isTi ? ' is-ti' : ''}`} onClick={()=>onGua(gua)} title="看这一卦的类象">
			<span className="mh-who">
				{role ? <span className="mh-role">{role}</span> : null}
				<span className="mh-gua"><b>{`${gua}${elem}`}</b>{showNum ? <i>{num}</i> : null}</span>
			</span>
			<Trigram lines={lines} t={t} moving={moving} main={main} />
			<span className="mh-how">
				{rel ? <span className="mh-rel">{rel}</span> : null}
				{qi ? <span className="mh-qi">{qi}</span> : null}
			</span>
		</button>
	);
}

/** 梅花看哪一爻:六个爻位 + 回到按取法来 */
export function YaoPicker({ value, picked, onPick, onDone }){
	const go = (p)=>{ onPick(p); if(onDone){ onDone(); } };
	return (
		<div className="mh-pick">
			<div className="mh-pick-row" role="group" aria-label="梅花看哪一爻">
				{POS.map((p)=>(
					<button key={p} type="button" className="mh-pick-btn" aria-pressed={value === p} aria-label={`看${POS_WORD[p - 1]}爻`} onClick={()=>go(p)}>{POS_WORD[p - 1]}</button>
				))}
			</div>
			{picked ? <button type="button" className="xq-hall-link" onClick={()=>go(null)}>回到按取法来</button> : null}
		</div>
	);
}

function DongLine({ a, onPick }){
	const [open, setOpen] = useState(false);
	const text = dongText(a);
	if(a.dong.by === 'single'){ return <span>{text}</span>; }
	if(a.pending){ return <span className="mh-sub-wide">{text}</span>; }
	return (
		<span className="mh-sub-wide">
			<span>{text}</span>
			<XQPopover open={open} onOpenChange={setOpen} ariaLabel="梅花看哪一爻" placement="bottom" overlayClassName="mh-pick-pop"
				content={<YaoPicker value={a.dong.pos} picked={a.dong.by === 'pick'} onPick={onPick} onDone={()=>setOpen(false)} />}>
				<button type="button" className="xq-hall-link mh-pick-open">换一爻</button>
			</XQPopover>
		</span>
	);
}

// 盘的可用宽高定排法:窄了换排法,矮了收间距,再矮就滚,字一个不丢
function useBoardSize(){
	const ref = useRef(null);
	const [size, setSize] = useState({ w: 0, h: 0 });
	useLayoutEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const read = ()=>setSize((p)=>(p.w === el.clientWidth && p.h === el.clientHeight ? p : { w: el.clientWidth, h: el.clientHeight }));
		read();
		const ro = createDeferredResizeObserver(read);
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	return [ref, size];
}

const gzOf = (v)=>{ const t = `${v || ''}`.trim(); return t.length === 2 && GAN_WUXING[t[0]] && ZHI_WUXING[t[1]] ? t : ''; };
/** 年月日时四柱:与六爻盘头的八字同一份;旧事盘没存八字的用农历里的干支 */
function pillarsOf(n){
	if(!n){ return null; }
	const b = n.bazi || {};
	const pick = (k, ...alt)=>[b[k] && b[k].ganzi, ...alt].map(gzOf).find(Boolean) || '';
	const list = [['年', pick('year', n.yearJieqi, n.yearGanZi, n.year)], ['月', pick('month', n.monthGanZi)], ['日', pick('day', n.dayGanZi)], ['时', pick('time', n.time)]];
	return list.some((x)=>x[1]) ? list : null;
}
const kongOf = (gz)=>(gz ? getXunEmpty(gz[0], gz[1]) : '');

/** 题头:时刻(与六爻盘头同一句)、四柱、旬空、起法、动爻 */
function Head({ a, full, rolling, nongli, fields, onPick }){
	const n = full && !rolling ? nongli : null;
	const at = !rolling && fields && fields.time ? fields.time.value : null;
	const pillars = pillarsOf(n);
	const day = pillars ? kongOf(pillars[2][1]) : '';
	const month = pillars ? kongOf(pillars[1][1]) : '';
	// 正月初一到立春之间,农历年与年柱差一年:起卦按农历年算,写出来
	const lunarYear = n ? gzOf(n.yearGZByLunar) || gzOf(n.year) : '';
	const yearDiffers = pillars && lunarYear && pillars[0][1] && lunarYear !== pillars[0][1];
	return (
		<header className="mh-head">
			<p className="mh-when">{full ? gzTimeText(n, fields, at) : null}</p>
			<dl className="mh-pillars">
				{(pillars || [['年'], ['月'], ['日'], ['时']]).map(([k, gz])=>(
					<div key={k} className={gz ? undefined : 'is-none'}>
						<dt>{k}</dt>
						<dd>{gz ? <><b className={elemClass(GAN_WUXING[gz[0]])}>{gz[0]}</b><b className={elemClass(ZHI_WUXING[gz[1]])}>{gz[1]}</b></> : null}</dd>
					</div>
				))}
			</dl>
			<div className="mh-sub">
				{yearDiffers ? <span><i>农历年</i><b>{lunarYear}</b></span> : null}
				{day ? <span><i>日空</i><b>{day}</b></span> : null}
				{month ? <span><i>月空</i><b>{month}</b></span> : null}
				{a && faText(a) ? <span><i>起法</i><b>{faText(a)}</b></span> : null}
				{a ? <DongLine a={a} onPick={onPick} /> : null}
			</div>
			{a && a.pending ? <YaoPicker value={null} onPick={onPick} /> : null}
		</header>
	);
}

const Fig = ({ label, stage, name, note, children, className = '' })=>(
	<section className={`mh-fig ${className}`.trim()}>
		<div className="mh-cap"><span>{label}</span>{stage ? <i>{stage}</i> : null}</div>
		{children}
		<div className="mh-name">{name || null}</div>
		{note ? <p className="mh-note">{note}</p> : null}
	</section>
);

function DayList({ a }){
	const { ji, xiong } = a.yingqi;
	if(!ji.length && !xiong.length){ return <span>卦里没有生体、克体的卦，日子看体卦自己的时令。</span>; }
	// 坤、艮同是土,日子一样,只写一遍;震是寅卯、巽是寅卯辰,前者全在后者里面,只写后者(右栏按卦逐个列全)
	const texts = (list)=>{
		const once = Array.from(new Set(list.map((d)=>d.text)));
		return once.filter((t)=>!once.some((o)=>o !== t && Array.from(t).every((c)=>o.indexOf(c) >= 0)));
	};
	return (
		<>
			{ji.length ? <span className="mh-day"><i>转好</i>{texts(ji).map((x)=><span key={x}>{x}</span>)}</span> : null}
			{xiong.length ? <span className="mh-day"><i>有阻</i>{texts(xiong).map((x)=><span key={x}>{x}</span>)}</span> : null}
		</>
	);
}

/** 结论:一句大字,至多两行说明,再加爻辞与日子各一行。眼前 / 中间 / 末后逐条怎么说,卦旁已写、右栏有全文 */
function Verdict({ a, showYaoci }){
	const v = a.verdict;
	const yc = showYaoci && a.yaoci ? a.yaoci.list.filter((y)=>y.text) : [];
	return (
		<div className="mh-verdict">
			<h3 className="mh-verdict-title">{v.title}</h3>
			{v.tianshi ? <p className={`mh-verdict-body ${EN_KEEP_CLASS}`}>{v.body}</p> : null}
			{!v.tianshi && (a.topic.line || v.tiLine) ? (
				<p className="mh-verdict-body">
					{a.topic.line ? <span><i>{`问${a.topic.name}`}</i><q className={EN_KEEP_CLASS}>{a.topic.line}</q></span> : null}
					{v.tiLine ? <span>{v.tiLine}</span> : null}
				</p>
			) : null}
			{yc.length || !v.tianshi ? (
				<dl className="mh-foot">
					{yc.length ? (
						<div><dt>爻辞</dt><dd>{yc.map((y)=><p key={y.pos} className={`mh-yaoci ${EN_KEEP_CLASS}`}>{/^[初九六上]/.test(y.text) ? y.text : `${yaoName(y.pos, a.ben.lines[y.pos - 1])}　${y.text}`}</p>)}</dd></div>
					) : null}
					{v.tianshi ? null : <div><dt>日子</dt><dd><DayList a={a} /></dd></div>}
				</dl>
			) : null}
		</div>
	);
}

export default function MeiHuaBoard({ analysis: a, yao, nongli, fields, showNum = true, showYaoci = true, rolling, onPick, onGua }){
	const [ref, size] = useBoardSize();
	const long = useUiLongLabels();
	const t = tierOf(size.w, size.h, long);
	const cls = `mh-board is-${t.key}${size.h > 0 && size.h < 700 ? ' is-short' : ''}`;
	const lines = (yao || []).map((y)=>(y && (y.value === 0 || y.value === 1) ? y.value : -1));
	const moving = (yao || []).map((y, i)=>(y && y.change && y.value >= 0 ? i + 1 : 0)).filter(Boolean);
	const part = (arr, up)=>arr.filter((p)=>(up ? p > 3 : p <= 3)).map((p)=>(up ? p - 3 : p));
	const full = lines.length === 6 && lines.every((v)=>v >= 0);
	const left = lines.filter((v)=>v < 0).length;
	const ready = !!a && !a.pending;
	// 梅花取的那一爻(同一半一起变时是那几爻)。按卦数重取的爻多半不是动爻,也要标出来
	const mainPos = ready ? (a.dong.by === 'side' ? a.dong.all : [a.dong.pos]) : moving;
	const marks = Array.from(new Set(moving.concat(ready ? mainPos : [])));
	const roleOf = (key)=>{ const r = a.rows.find((x)=>x.key === key); return { gua: r.gua, elem: r.elem, num: r.num, rel: r.relShort, qi: r.qi }; };
	const tiUp = ready && a.ti.side === 'up';
	const tiCell = ready ? { gua: a.ti.gua, elem: a.ti.elem, num: a.ti.num, qi: a.ti.qi } : null;
	const half = (up, cell, extra)=><Half key={up ? 'up' : 'lo'} {...cell} {...extra} t={t} showNum={showNum} onGua={onGua} />;
	const benHalf = (up)=>{
		const seg = up ? lines.slice(3, 6) : lines.slice(0, 3);
		const base = { lines: seg, moving: part(marks, up), main: part(mainPos, up) };
		if(!a){ return half(up, {}, base); }
		if(!ready){ const g = up ? a.ben.up : a.ben.lo; return half(up, { gua: g, elem: GUA_ELEM[g], num: XIANTIAN_NUM[g] }, base); }
		return tiUp === up ? half(up, tiCell, { ...base, role: '体', isTi: true }) : half(up, roleOf('yong'), { ...base, role: '用' });
	};
	const huHalf = (up)=>{
		if(!ready){ return half(up, {}, {}); }
		const key = tiUp === up ? 'tiHu' : 'yongHu';
		const c = roleOf(key);
		return half(up, c, { lines: GUA_LINES[c.gua], role: key === 'tiHu' ? '体互' : '用互' });
	};
	const bianHalf = (up)=>{
		if(!ready){ return half(up, {}, {}); }
		const base = { lines: up ? a.bian.lines.slice(3, 6) : a.bian.lines.slice(0, 3) };
		if((a.bian.side === 'up') === up){ return half(up, roleOf('bian'), { ...base, role: '变' }); }
		// 没动的一半:动者为用时它是体,动者为体时它是用
		return a.bian.side === a.ti.side ? half(up, roleOf('yong'), { ...base, role: '用' }) : half(up, tiCell, { ...base, role: '体', isTi: true });
	};
	const name = full ? gua64Name(lines) : (rolling ? '正在摇' : `还差${left}爻`);
	// 框线、底色与六爻盘读同一份盘色(切亮暗、换盘色时父组件重画)
	const C = AstroConst.AstroColor;
	const vars = { '--mh-stroke': C.Stroke, '--mh-fill': C.Fill, '--mh-back': C.ChartBackgroud, '--mh-l': `${t.l}px`, '--mh-bar': `${t.bar}px`, '--mh-r': `${t.r}px`, '--mh-gap': `${t.gap}px` };
	return (
		<div className={cls} ref={ref} style={vars} data-horosa-export-root="meihua">
			<div className="mh-frame">
				<Head a={a} full={full} rolling={rolling} nongli={nongli} fields={fields} onPick={onPick} />
				<span className="mh-space" aria-hidden="true" />
				<div className="mh-figs">
					<Fig label="本卦" stage={ready ? '眼前' : null} name={<h2 className="mh-title">{name}</h2>} className="is-ben">{benHalf(true)}{benHalf(false)}</Fig>
					{/* 互卦只作两个八卦看,不取六十四卦名 */}
					<Fig label="互卦" stage={ready ? '中间' : null} note={ready && a.hu.fromBian ? HU_FROM_BIAN : null}>{huHalf(true)}{huHalf(false)}</Fig>
					<Fig label="变卦" stage={ready ? '末后' : null} name={ready ? <span>{a.bian.name}</span> : null} note={ready ? zhiNote(a) : null}>{bianHalf(true)}{bianHalf(false)}</Fig>
				</div>
				<span className="mh-space" aria-hidden="true" />
				{ready ? <Verdict a={a} showYaoci={showYaoci} /> : <div className="mh-verdict" />}
			</div>
		</div>
	);
}
