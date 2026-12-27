// 天文馆 · 页面的几块:天体资料卡、今夜、图层、找天体。都是纯展示,动作交回页面。
import { Fragment, forwardRef, memo, useEffect, useMemo, useRef, useState } from 'react';
import XQIcon from '../xq-icons';
import { XQCheckbox, XQSegmented, XQSlider, XQSwitch } from '../xq-ui';
import { SCRIPT_KEEP_CLASS, ensureScriptConverter } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { SKY_BASE, figureName } from './sky/catalog';
import { NightCurve } from './PlanetariumCurve';
import { LAYER_GROUPS, PRESETS, presetOf, SPEEDS, STAR_LIMIT_MIN, STAR_LIMIT_MAX } from './sky/settings';
import { describeEntry } from './sky/search';
import { clock, timeAt, dayStart, zoneDays } from './sky/observer';
import { eventText, phaseName } from './sky/tonight';
import { CHART_BODIES, CHART_MINORS, mansionStarts } from './sky/astro';
import { chartRow, bearing, moonRows, cometRows } from './sky/info';
import { BODY_NAMES, dms, hms, say } from './sky/text';

export const IconButton = forwardRef(function IconButton({ name, label, onClick, active, disabled, className = '', ...rest }, ref){
	return (
		<button {...rest} ref={ref} type="button" className={`sky-icon ${className}`} aria-label={label} title={label} aria-pressed={active === undefined ? undefined : !!active} onClick={onClick} disabled={disabled}>
			<XQIcon name={name} />
		</button>
	);
});

// 月相小图:亮的一侧按月龄(北半球看;南半球左右相反)
export function MoonDisc({ age, size = 34, south }){
	const a = ((age % 360) + 360) % 360, r = size / 2 - 1, k = Math.cos(a * Math.PI / 180), waxing = a <= 180, right = south ? !waxing : waxing;
	const d = `M0 ${-r} A${r} ${r} 0 0 ${right ? 1 : 0} 0 ${r} A${Math.abs(k) * r} ${r} 0 0 ${(k > 0) === right ? 0 : 1} 0 ${-r}Z`;
	return (
		<svg className="sky-moon" width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} aria-hidden="true">
			<circle r={r} className="sky-moon-dark" /><path d={d} className="sky-moon-lit" />
		</svg>
	);
}

// 照片原件明暗悬殊:载入后看它自己最亮的那百分之三有多亮,偏暗的整体提一提,小图里才看得出是什么
const gains = {};
function SkyPhoto({ file }){
	const [gain, setGain] = useState(gains[file] || 1);
	const measure = (ev)=>{
		if(gains[file]){ setGain(gains[file]); return; }
		try{
			const c = document.createElement('canvas'), n = 40;
			c.width = n; c.height = n;
			const g = c.getContext('2d');
			g.drawImage(ev.currentTarget, 0, 0, n, n);
			const px = g.getImageData(0, 0, n, n).data, lum = [];
			for(let i = 0; i < px.length; i += 4){ lum.push(Math.max(px[i], px[i + 1], px[i + 2])); }
			lum.sort((a, b)=>b - a);
			gains[file] = Math.max(1, Math.min(3.2, 190 / Math.max(20, lum[Math.floor(lum.length * 0.03)])));
			setGain(gains[file]);
		}catch(err){ /* 量不到就按原样显示 */ }
	};
	return <img src={`${SKY_BASE}photos/${file}`} alt="" loading="lazy" onLoad={measure} style={gain > 1.05 ? { filter: `brightness(${gain.toFixed(2)})` } : undefined} />;
}

// 没有照片的:画它在星图上的记号
function DsoSign({ kind }){
	const mark = {
		cluster: <circle r="10" strokeDasharray="3 3.3" />, clouded: <circle r="10" strokeDasharray="3 3.3" />, globular: <path d="M-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0M-10 0h20M0-10v20" />,
		planetary: <path d="M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M-11 0h5M6 0h5M0-11v5M0 6v5" />, galaxy: <ellipse rx="12" ry="5.4" transform="rotate(-28)" />, galaxies: <ellipse rx="12" ry="5.4" transform="rotate(-28)" />,
	}[kind] || <path d="M-10-5v-5h5M5-10h5v5M10 5v5h-5M-5 10h-5v-5" />;
	return <svg className="sky-thumb" viewBox="-23 -23 46 46" aria-hidden="true">{mark}</svg>;
}

function Row({ row }){
	const keep = row[2] === 'keep';
	return <div className="sky-row"><dt>{row[0]}</dt><dd className={keep ? SCRIPT_KEEP_CLASS : undefined}>{row[1]}</dd></div>;
}

// ---------- 天体资料卡 ----------
export function ObjectCard({ info, day, track, jd, base, catalog, followed, measuring, onFly, onFollow, onClose, onPick, onGo }){
	const mode = useUiScriptMode();
	const [more, setMore] = useState(false);
	if(!info){ return null; }
	const con = info.constellation && catalog.figureByKey ? catalog.figureByKey[info.constellation] : null;
	const photo = info.photo, rows = info.at.rows, up = info.at.alt > 0;
	return (
		<section className="sky-card" data-sky-ui="" aria-label={info.title}>
			<header>
				<h2 className={info.plain ? undefined : SCRIPT_KEEP_CLASS}>{info.plain ? info.title : (mode === 'hant' ? say(info.title) : info.title)}</h2>
				<IconButton name="close" label="关闭资料" onClick={onClose} />
				<p className="sky-card-kind">
					{info.type ? <span>{info.type}</span> : null}
					{con ? <button type="button" className="sky-link" onClick={()=>onPick({ kind: 'constellation', id: con.k })}><span className={SCRIPT_KEEP_CLASS}>{figureName(con, mode)}</span></button> : null}
					{info.asterism ? <button type="button" className="sky-link" onClick={()=>onPick({ kind: 'asterism', id: info.asterism.i })}>{mode === 'en' ? <span className={SCRIPT_KEEP_CLASS}>{info.asterism.english}</span> : info.asterism.name}</button> : null}
					{info.belongs ? <span>{info.belongs}</span> : null}
				</p>
				{info.names.length ? <p className={`sky-card-names ${SCRIPT_KEEP_CLASS}`}>{info.names.map((x)=><span key={x}>{mode === 'hant' ? say(x) : x}</span>)}</p> : null}
			</header>
			{photo ? (
				<figure className="sky-card-photo">
					<SkyPhoto key={photo.file} file={photo.file} />
					<figcaption><span>照片</span> <span className={SCRIPT_KEEP_CLASS}>{photo.credit[0]}{photo.credit[1] ? `, ${photo.credit[1]}` : ''}</span></figcaption>
				</figure>
			) : null}
			{info.plain && measuring ? null : (
				<div className="sky-card-acts">
					<button type="button" className="sky-act" onClick={onFly}>{info.plain ? '转到这里' : '放大看'}</button>
					{info.plain ? null : <button type="button" className="sky-act is-quiet" aria-pressed={!!followed} onClick={onFollow}>{followed ? '正在跟着它' : '跟着它走'}</button>}
				</div>
			)}
			<div className="sky-card-now">
				<div className="sky-now"><strong>{rows[0][1]}</strong><span>{up ? '高度' : '在地平线下'}</span></div>
				<div className="sky-now"><strong>{rows[1][1]}</strong><span>方位</span></div>
			</div>
			{track && jd !== null ? <NightCurve track={track} jd={jd} base={base} name={info.title} onGo={onGo} /> : null}
			{day ? <DayLine day={day} jd={jd} base={base} onGo={onGo} /> : null}
			{info.groups.map((g)=>(g.rows.length ? <div key={g.title} className="sky-group"><h3>{g.title}</h3><dl>{g.rows.map((r)=><Row key={r[0]} row={r} />)}</dl></div> : null))}
			{info.stars && info.stars.length ? (
				<div className="sky-group"><h3>{info.type === '星座' ? '最亮的几颗' : '组成它的星'}</h3><ul className="sky-list">{info.stars.map((s)=><StarRow key={s.key} star={s} mode={mode} onPick={onPick} catalog={catalog} />)}</ul></div>
			) : null}
			{info.moons && info.moons.length ? <div className="sky-group"><h3>它的卫星</h3><MoonList rows={info.moons} onPick={onPick} /></div> : null}
			<div className="sky-group">
				<button type="button" className="sky-fold" aria-expanded={more} onClick={()=>setMore(!more)}>{more ? '收起坐标' : '全部坐标'}<XQIcon name={more ? 'chevronUp' : 'chevronDown'} /></button>
				{more ? <dl>{rows.slice(2).map((r)=><Row key={r[0]} row={r} />)}</dl> : null}
				{info.ids && info.ids.length ? <p className={`sky-ids ${SCRIPT_KEEP_CLASS}`}>{info.ids.map((x)=><span key={x}>{x}</span>)}</p> : null}
			</div>
		</section>
	);
}

function StarRow({ star, mode, onPick, catalog }){
	const d = describeEntry({ kind: 'star', id: star.hip }, catalog, mode, ()=>'');
	const n = star.info, name = n ? ((mode === 'en' ? n.names[0] : (mode === 'ja' ? n.ja || n.names[0] : n.zh[0])) || n.bayer[0]) : d.also;
	return <li><button type="button" onClick={()=>onPick({ kind: 'star', id: star.hip })}><span className={SCRIPT_KEEP_CLASS}>{mode === 'hant' ? say(name) : name}</span><em className={SCRIPT_KEEP_CLASS}>{d.also !== name ? d.also : ''}</em><i>{star.mag.toFixed(1)}</i></button></li>;
}

// 行星带着的卫星:名字、离行星多远在哪一边、亮度;点一行就转过去看
function MoonList({ rows, selected, onPick }){
	return (
		<ul className="sky-list is-moons">{rows.map((r)=>(
			<li key={r.id}><button type="button" aria-pressed={selected === undefined ? undefined : selected === r.id} onClick={()=>onPick({ kind: 'body', id: r.id })}><span>{r.name}</span><em>{r.state || r.gap}</em><i>{`${r.mag.toFixed(1)} 等`}</i></button></li>
		))}</ul>
	);
}

// 这一趟的升、最高、落;点一下就去那一刻
function DayLine({ day, jd, base, onGo }){
	if(day.state){ return <p className="sky-day-state">{day.state === 'up' ? '一直在地平线上，不落' : '在这里看，它不会升起'}</p>; }
	const today = dayStart(jd, zoneDays(base)), near = (t)=>{ const d = Math.round(dayStart(t, zoneDays(base)) - today); return d === 0 ? 1 : (d < 0 ? 0 : 2); };
	const cell = (k, label)=>(
		<button type="button" disabled={day[k] === null} onClick={()=>onGo(day[k])}><strong>{day[k] === null ? '—' : clock(day[k], base)}</strong><span>{label[day[k] === null ? 1 : near(day[k])]}</span></button>
	);
	return <div className="sky-day">{cell('rise', ['昨天升起', '升起', '明天升起'])}{cell('transit', ['昨天最高', '最高', '明天最高'])}{cell('set', ['昨天落下', '落下', '明天落下'])}</div>;
}

// ---------- 天体清单 ----------
// 日月行星与交点此刻的盘上位置和天上位置;点一行就转过去看
export function BodyListPanel({ scene, catalog, cusps, minors, selected, stars, onPick }){
	const [moons, setMoons] = useState(false), [comets, setComets] = useState(false);
	if(!scene){ return <p className="sky-empty">正在取这一刻的星空…</p>; }
	const chart = { cusps, starts: mansionStarts(catalog, scene) }, rows = CHART_BODIES.concat(minors ? CHART_MINORS : []).map((id)=>chartRow(scene, id, chart)).filter(Boolean), wanderers = cometRows(scene);
	return (
		<div className="sky-bodies">
			<ul className="sky-list">{rows.map((r)=>(
				<li key={r.id}><button type="button" aria-pressed={selected === r.id} className={r.alt < 0 ? 'is-under' : undefined} title={r.alt < 0 ? '在地平线下' : undefined} onClick={()=>onPick({ kind: 'body', id: r.id })}>
					<b>{r.name}</b><strong><span>{r.sign}</span>{r.retro ? <abbr title="逆行">℞</abbr> : null}</strong><i>{r.house ? `第${r.house}宫` : ''}</i>
					<small><span>{r.mansion}</span><span>{`高度 ${r.alt < 0 ? '−' : ''}${Math.round(Math.abs(r.alt))}°`}</span><span>{`${bearing(r.az)} ${Math.round(r.az)}°`}</span></small>
				</button></li>
			))}</ul>
			<div className="sky-group">
				<button type="button" className="sky-fold" aria-expanded={moons} onClick={()=>setMoons(!moons)}>{moons ? '收起卫星' : '木星与土星的卫星'}<XQIcon name={moons ? 'chevronUp' : 'chevronDown'} /></button>
				{moons ? ['Jupiter', 'Saturn'].map((id)=>[id, moonRows(scene, id)]).filter((x)=>x[1].length).map(([id, list])=><Fragment key={id}><h3>{BODY_NAMES[id]}</h3><MoonList rows={list} selected={selected} onPick={onPick} /></Fragment>) : null}
			</div>
			{wanderers.length ? (
				<div className="sky-group">
					<button type="button" className="sky-fold" aria-expanded={comets} onClick={()=>setComets(!comets)}>{comets ? '收起彗星' : '彗星'}<XQIcon name={comets ? 'chevronUp' : 'chevronDown'} /></button>
					{comets ? <ul className="sky-list is-moons">{wanderers.map((r)=>(
						<li key={r.id}><button type="button" aria-pressed={selected === r.id} title={r.alt < 0 ? '在地平线下' : undefined} onClick={()=>onPick({ kind: 'body', id: r.id })}><span>{r.name}</span><em>{`高度 ${r.alt < 0 ? '−' : ''}${Math.round(Math.abs(r.alt))}°`}</em><i>{r.bright}</i></button></li>
					))}</ul> : null}
				</div>
			) : null}
			<dl className="sky-group">
				<div className="sky-row"><dt>本地恒星时</dt><dd>{hms(scene.lst)}</dd></div>
				<div className="sky-row"><dt>月龄</dt><dd>{`${(scene.moonAge / 360 * 29.530588).toFixed(1)} 天`}</dd></div>
				<div className="sky-row"><dt>太阳高度</dt><dd>{dms(scene.sunAlt, { sign: true, seconds: false })}</dd></div>
				<div className="sky-row"><dt>黄赤交角</dt><dd>{dms(scene.eps)}</dd></div>
				<div className="sky-row"><dt>儒略日</dt><dd>{scene.jd.toFixed(5)}</dd></div>
				{stars ? <div className="sky-row"><dt>画出的恒星</dt><dd>{`${stars.toLocaleString('en-US')} 颗`}</dd></div> : null}
			</dl>
		</div>
	);
}

// 只比给它看的东西;回调每次都是新的,但做的事不变
const sameBy = (...keys)=>(a, b)=>keys.every((k)=>a[k] === b[k]);

// ---------- 今夜 ----------
export const TonightPanel = memo(function TonightPanel({ night, deep = [], nameOf, events, base, from, onGo, onPick, south, loading }){
	const [all, setAll] = useState(false);
	const list = useMemo(()=>(events || []).map((e, i)=>({ e, i, t: eventText(e) })).filter((x)=>x.t.text), [events]);
	const shown = all ? list : list.filter((x)=>x.t.big || (x.e.kind === 'moonPhase')).slice(0, 9);
	const thisYear = Number.isFinite(from) ? timeAt(from, base).year : null;          // 正看着的那一年;别的年份要写出来(日食最多往后找十二年)
	const day = (jd)=>{ const t = timeAt(jd, base); return `${t.year === thisYear ? '' : `${t.year}年`}${t.month}月${t.date}日`; };
	if(!night){ return <p className="sky-empty">{loading ? '正在算今夜的升落…' : '这一夜还没有数据'}</p>; }
	const { Sun, Moon } = night.bodies, tw = night.twilight.astronomical;
	return (
		<div className="sky-tonight">
			<div className="sky-tonight-head">
				<MoonDisc age={night.moonAge} south={south} size={46} />
				<div><h3>{phaseName(night.moonAge)}</h3><p>{`照亮 ${Math.round(night.moonLit * 100)}%`}</p></div>
			</div>
			<dl>
				{Sun.state ? <div className="sky-row"><dt>太阳</dt><dd>{Sun.state === 'up' ? '整天在地平以上' : '整天在地平以下'}</dd></div>
					: <div className="sky-row"><dt>日落</dt><dd>{Sun.set === null ? '不落' : clock(Sun.set, base)}</dd></div>}
				<div className="sky-row"><dt>天全黑</dt><dd>{tw.state === 'up' ? '不会全黑' : (tw.dusk === null ? '—' : `${clock(tw.dusk, base)} – ${tw.dawn === null ? '—' : clock(tw.dawn, base)}`)}</dd></div>
				{Sun.state ? null : <div className="sky-row"><dt>日出</dt><dd>{Sun.rise === null ? '不升' : clock(Sun.rise, base)}</dd></div>}
				<div className="sky-row"><dt>月亮</dt><dd>{Moon.state ? (Moon.state === 'up' ? '整夜在天上' : '不升起') : [[Moon.rise, 1], [Moon.set, 0]].filter((x)=>x[0] !== null).sort((a, b)=>a[0] - b[0]).map((x)=>(x[1] ? `${clock(x[0], base)} 升起` : `${clock(x[0], base)} 落下`)).map((x)=><span key={x}>{x}</span>)}</dd></div>
			</dl>
			<h3>看得见的行星</h3>
			{night.planets.length ? (
				<ul className="sky-list">{night.planets.map((p)=>(
					<li key={p.id}><button type="button" onClick={()=>onPick({ kind: 'body', id: p.id }, p.best)}><span>{BODY_NAMES[p.id]}</span><em>{`${clock(p.from, base)} – ${clock(p.to, base)}`}</em><i>{`${p.side} ${Math.round(p.top)}°`}</i></button></li>
				))}</ul>
			) : <p className="sky-empty">这一夜没有肉眼行星</p>}
			{deep.length ? (
				<>
					<h3>值得看的星云星系</h3>
					<ul className="sky-list is-deep">{deep.map(({ o, best, top, need })=>(
						<li key={o.i}><button type="button" onClick={()=>onPick({ kind: 'dso', id: o.i }, best)}>
							{o.photo ? <SkyPhoto file={o.photo.file} /> : <DsoSign kind={o.kind} />}
							<span><b className={SCRIPT_KEEP_CLASS}>{nameOf({ kind: 'dso', id: o.i })}</b><small>{`${clock(best, base)} 最高，${Math.round(top)}°`}</small></span><i>{need}</i>
						</button></li>
					))}</ul>
				</>
			) : null}
			<h3>接下来</h3>
			<ul className="sky-events">{shown.map(({ e, i, t })=>(
				<li key={i}><button type="button" onClick={()=>onGo(e.jd, t)}><em>{day(e.jd)}</em><span><b>{t.text}</b>{t.note ? <small>{t.note}</small> : null}</span></button></li>
			))}</ul>
			{list.length > shown.length || all ? <button type="button" className="sky-fold" aria-expanded={all} onClick={()=>setAll(!all)}>{all ? '只看重要的' : '全部天象'}<XQIcon name={all ? 'chevronUp' : 'chevronDown'} /></button> : null}
		</div>
	);
}, sameBy('night', 'deep', 'events', 'base', 'from', 'south', 'loading', 'mode'));

// ---------- 快慢 ----------
// 一行一档:左边写每秒走多久,右边两个按钮是倒着走、正着走;倍数与日 / 周 / 月 / 年的叫法写在按钮上
const RATES = [['1×'], ['60×'], ['360×'], ['1000×'], ['3600×'], ['10000×'], ['日进', '日退'], ['周进', '周退'], ['月进', '月退'], ['年进', '年退']];
export function SpeedMenu({ level, onSpeed }){
	const cell = (n, text, name)=><button type="button" aria-label={name} aria-pressed={level === n} onClick={()=>onSpeed(n)}>{text}</button>;
	return (
		<div className="sky-speeds">
			<h3>每秒走</h3><h3>往前</h3><h3>往后</h3>
			{SPEEDS.map(([, text], i)=>{
				const [fore, back] = RATES[i];
				return <Fragment key={text}>{i === 0 || i === 6 ? <hr /> : null}<span>{text.replace('每秒 ', '')}</span>{cell(-i - 1, back || `−${fore}`, `往前 ${text}`)}{cell(i + 1, fore, `往后 ${text}`)}</Fragment>;
			})}
		</div>
	);
}

// 此刻画面里的恒星数:随转动、放大变,自己更新,不带着整页重排
export function StarCount({ engine }){
	const [n, setN] = useState(engine ? engine.toldStars || 0 : 0);
	useEffect(()=>{
		if(!engine){ return undefined; }
		engine.on.onStars = setN;
		engine.tellStars();
		return ()=>{ engine.on.onStars = null; };
	}, [engine]);
	return n ? <div><dt>画出的恒星</dt><dd>{n.toLocaleString('en-US')}</dd></div> : null;
}

// ---------- 图层 ----------
export const LayerPanel = memo(function LayerPanel({ layers, onLayers, starLimit, onStarLimit, mount, onMount, bigDiscs, onBigDiscs, globe }){
	const now = presetOf(layers);
	return (
		<div className="sky-layers">
			<div className="sky-presets" role="group" aria-label="一键搭配">
				{PRESETS.map((p)=><button key={p.id} type="button" aria-pressed={now === p.id} onClick={()=>onLayers({ ...p.layers })}>{p.title}</button>)}
			</div>
			<div className="sky-limit">
				<span id="sky-limit-label" title="放大时会自动画出更暗的星，一直到 10.5 等">画到多暗的星</span><b>{`${Number(starLimit).toFixed(1)} 等`}</b>
				<XQSlider min={STAR_LIMIT_MIN} max={STAR_LIMIT_MAX} step={0.1} value={starLimit} onChange={onStarLimit} disabled={!layers.stars} tooltip={{ open: false }} ariaLabelledByForHandle="sky-limit-label" />
				{layers.stars ? null : <button type="button" className="sky-link" onClick={()=>onLayers({ ...layers, stars: true })}>开启恒星</button>}
			</div>
			<div className="sky-layer-groups">
				{LAYER_GROUPS.map((g)=>(
					<section key={g.id} role="group" aria-label={g.title}>
						<h3>{g.title}</h3>
						{g.layers.map(([k, label])=>(
							<XQCheckbox key={k} className="sky-check" checked={!!layers[k]} onChange={()=>onLayers({ ...layers, [k]: !layers[k] })}>{label}</XQCheckbox>
						))}
					</section>
				))}
			</div>
			<div className="sky-options">
				<div><span>日月画大一点</span><XQSwitch size="small" checked={!!bigDiscs} onChange={onBigDiscs} aria-label="日月画大一点" /></div>
				{globe ? null : <div><span>转动时</span><XQSegmented aria-label="转动时" value={mount} onChange={(e)=>onMount(e.target.value)} options={[{ value: 'horizon', label: '地面不动' }, { value: 'equator', label: '星空不动' }]} /></div>}
			</div>
		</div>
	);
}, sameBy('layers', 'starLimit', 'mount', 'bigDiscs', 'globe'));

// ---------- 找天体 ----------
export function SkySearchBox({ search, catalog, nameOf, onPick, inputRef }){
	const mode = useUiScriptMode();
	const [text, setText] = useState('');
	const [open, setOpen] = useState(false);
	const [at, setAt] = useState(0);
	const box = useRef(null);
	// 简体界面里也可能打繁体星名(參宿四):第一次点进来时把折字表取来
	const [folded, setFolded] = useState(false);
	useEffect(()=>{
		if(!open || folded){ return undefined; }
		let cancelled = false;
		ensureScriptConverter().then(()=>{ if(!cancelled){ setFolded(true); } }, ()=>{});
		return ()=>{ cancelled = true; };
	}, [open, folded]);
	const query = useMemo(()=>({ text, open, folded }), [text, open, folded]);   // 打开、折字表到了都算新的一问:目录可能刚补全
	const hits = useMemo(()=>(query.text.trim() ? search.find(query.text) : []), [query, search]);
	useEffect(()=>{
		if(!open){ return undefined; }
		const away = (e)=>{ if(box.current && !box.current.contains(e.target)){ setOpen(false); } };
		document.addEventListener('pointerdown', away, true);
		return ()=>document.removeEventListener('pointerdown', away, true);
	}, [open]);
	const take = (h)=>{ if(!h){ return; } setOpen(false); setText(''); if(inputRef.current){ inputRef.current.blur(); } onPick(h); };
	const key = (e)=>{
		if(e.nativeEvent && e.nativeEvent.isComposing){ return; }
		if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); setAt((v)=>(hits.length ? (v + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length : 0)); }
		else if(e.key === 'Enter'){ e.preventDefault(); take(hits[at]); }
		else if(e.key === 'Escape'){ e.stopPropagation(); if(text){ setText(''); } else { setOpen(false); e.target.blur(); } }
	};
	const show = open && text.trim();
	return (
		<div className="sky-find" ref={box}>
			<XQIcon name="search" />
			<input
				ref={inputRef} type="search" value={text} placeholder="找星、行星、星座、星云" aria-label="找天体" role="combobox" aria-expanded={!!show} aria-controls="sky-find-list" aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `sky-find-${at}` : undefined}
				onChange={(e)=>{ setText(e.target.value); setAt(0); setOpen(true); }} onFocus={()=>setOpen(true)} onKeyDown={key} autoComplete="off" spellCheck={false}
			/>
			{show ? (
				<ul id="sky-find-list" role="listbox" aria-label="找天体">
					{hits.map((h, i)=>{
						const d = describeEntry(h, catalog, mode, nameOf);
						return (
							<li key={h.key} id={`sky-find-${i}`} role="option" aria-selected={i === at} onPointerDown={(e)=>{ e.preventDefault(); take(h); }} onPointerEnter={()=>setAt(i)}>
								<span className={d.words ? undefined : SCRIPT_KEEP_CLASS}>{d.words || mode !== 'hant' ? d.name : say(d.name)}</span>{d.also && d.also !== d.name ? <em className={h.kind === 'asterism' ? undefined : SCRIPT_KEEP_CLASS}>{d.also}</em> : null}<i>{d.note}</i>
							</li>
						);
					})}
					{hits.length ? null : <li className="is-none">没有找到</li>}
				</ul>
			) : null}
		</div>
	);
}
