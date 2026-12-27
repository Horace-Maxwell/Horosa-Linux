// 姓名右栏:正在看的名(预览时连着加入候选 / 回到)、起名时的候选名单、五格与三才的解读、提醒与出处。
import React from 'react';
import { XQButton as Button, XQSegmented } from '../xq-ui';
import XQIcon from '../xq-icons';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { ReadCard } from '../zhufang/stageParts';
import { GE_LABEL } from './core/xingmingEngine';
import { gradeLabel } from './xingmingSnapshot';
import { shuliDetailParts, reminderLines } from './core/xingmingText';
import { cnPunct } from './core/cnPunct';
import { gradeClass, wxColor } from './XingMingBoard';
import { SHULI_SOURCE } from './data/shuli81';
import { SANCAI_SOURCE } from './data/sancai';

const FOUR = ['ren', 'di', 'wai', 'zong'];
const ALL = ['tian', ...FOUR];

// 预览条:正在看哪个名、加进候选、回到当前的名
export function PreviewBar({ surname, given, back, inCands, onStar, onBack }){
	return (
		<div className="horosa-xingming-preview-bar" role="status">
			<span className="horosa-xingming-quiet">预览</span>
			<b className={SCRIPT_KEEP_CLASS}>{`${surname}${given}`}</b>
			<Button size="small" className={`horosa-xingming-star${inCands ? ' is-on' : ''}`} onClick={onStar} aria-pressed={inCands} title={inCands ? '再点一下移出候选' : undefined}>
				<XQIcon name="star" /><span>{inCands ? '已在候选' : '加入候选'}</span>
			</Button>
			<XQTextAction onClick={onBack}>{back ? <>回到<span className={`horosa-xingming-quoted ${SCRIPT_KEEP_CLASS}`}>{back}</span></> : '收起预览'}</XQTextAction>
		</div>
	);
}

// 五个数一行:不在「解读」页时,右栏开头用它代替中栏那张大图
export function FiveNumbers({ result }){
	return (
		<div className="horosa-xingming-five">
			{ALL.map((k)=>{ const g = result.ge[k]; return <div key={k}><span>{GE_LABEL[k]}</span><strong className={gradeClass(g.grade, k !== 'tian')}>{g.value}</strong></div>; })}
		</div>
	);
}

// 候选名单:点名字看解读,点星拿掉
export function Shelf({ surname, list, preview, onPreview, onRemove, onCompare }){
	return (
		<ReadCard title="候选名单" aside={list.length ? <XQTextAction onClick={onCompare}>并排比</XQTextAction> : null}>
			{list.length ? (
				<div className="horosa-xingming-shelf">
					{list.map(({ given, result })=>(
						<div key={given} className={preview === given ? 'horosa-xingming-shelf-row is-on' : 'horosa-xingming-shelf-row'}>
							<button type="button" className={`horosa-xingming-shelf-name ${SCRIPT_KEEP_CLASS}`} aria-pressed={preview === given} onClick={()=>onPreview(preview === given ? '' : given)}>{`${surname}${given}`}</button>
							<span className={result.ok ? (result.summary.allFourJi ? 'is-ji' : 'is-xiong') : 'is-none'}>{result.ok ? (result.summary.allFourJi ? '四格全吉' : `不吉 ${result.summary.bad.length + result.summary.mixed.length}`) : '无法剖象'}</span>
							<button type="button" className="horosa-xingming-shelf-star" aria-label={`移除 ${given}`} title="移出候选" onClick={()=>onRemove(given)}><XQIcon name="star" /></button>
						</div>
					))}
				</div>
			) : <p className="zfx-say zfx-quiet">还没有候选</p>}
		</ReadCard>
	);
}

function Line({ mark, name, rel, grade, judged = true, children }){
	return (
		<div className="zfx-row">
			{mark ? <span className="zfx-row-mark">{mark}</span> : null}
			<div className="zfx-row-main">
				<div className="zfx-row-head"><span>{name}</span><strong>{rel ? <span>{rel}</span> : null} <span className={gradeClass(grade, judged)}>{judged ? gradeLabel(grade) : '不论吉凶'}</span></strong></div>
				<div className="zfx-row-say">{children}</div>
			</div>
		</div>
	);
}

export default function XingMingReading({ result, detail, onDetail }){
	const full = detail === 'full';
	// 数据里的句子是半角标点:中文界面换成全角再上屏;英文、日文界面按原句查译文,不动它
	const mode = useUiScriptMode();
	const say = mode === 'en' || mode === 'ja' ? (t)=>t : cnPunct;
	const sc = result.sancai;
	const rem = reminderLines(result);
	const rel = (title, e, k)=>(
		<Line key={k} name={title} rel={e.name} grade={e.grade}>
			{[e.text, e.note, e.byRen, e.byTianDi].filter(Boolean).map((t, i)=><p key={i}>{say(t)}</p>)}
			<p className="zfx-quiet">{`原书第 ${e.page} 页`}</p>
		</Line>
	);
	return (
		<>
			<ReadCard title="五格" className="is-control" aside={<XQSegmented value={detail} aria-label="释义" onChange={(e)=>onDetail(e.target.value)} options={[{ label: '简要', value: 'brief' }, { label: '详细', value: 'full' }]} />}>
				{FOUR.map((k)=>{
					const g = result.ge[k];
					return (
						<Line key={k} mark={<b className={gradeClass(g.grade)}>{g.value}</b>} name={GE_LABEL[k]} grade={g.grade}>
							<p>{say(g.summary)}</p>
							{g.reduced !== g.value ? <p className="zfx-quiet">{`过了 81，按 ${g.reduced} 论`}</p> : null}
							{full ? shuliDetailParts(g).map((t, j)=><p className="zfx-quiet" key={j}>{say(t)}</p>) : null}
						</Line>
					);
				})}
				<Line mark={<b className="is-none">{result.ge.tian.value}</b>} name={GE_LABEL.tian} grade="" judged={false}>
					<p>祖先传下的数，原书不论吉凶。</p>{full ? <p>{say(result.ge.tian.summary)}</p> : null}
				</Line>
			</ReadCard>
			{sc ? (
				<ReadCard title="三才" aside={<span className="horosa-xingming-sancai">{[sc.tian, sc.ren, sc.di].map((w, i)=><span key={i} className="horosa-xingming-sancai-el" style={{ color: wxColor(w) }}>{w}</span>)}</span>}>
					{rel('人格对天格', sc.upper, 'upper')}
					{rel('人格对地格', sc.lower, 'lower')}
					{sc.whole.map((w)=>rel('整体', w, w.key))}
					{sc.triple ? <Line name="三字配置" rel={sc.triple.key} grade={sc.triple.grade}><p>{say(sc.triple.text)}</p><p className="zfx-quiet">原书第 154 页</p></Line> : null}
					{sc.caveats.map((c, i)=><p className="zfx-say" key={`cv${i}`}>{say(c.text)}</p>)}
				</ReadCard>
			) : null}
			<ReadCard title="提醒">
				{rem.length ? rem.map((r, i)=><p className="zfx-say" key={i}>{say(r)}</p>) : <p className="zfx-say zfx-quiet">没有需要特别留意的数。</p>}
				<p className="zfx-say zfx-quiet">{`释义为本软件的概括，吉凶依熊崎健翁《${SHULI_SOURCE.book}》（${SHULI_SOURCE.year}）第 ${SHULI_SOURCE.listPages} 页与第 ${SHULI_SOURCE.detailPages} 页；三才依同一作者《${SANCAI_SOURCE.book}》${SANCAI_SOURCE.volume}第 ${SANCAI_SOURCE.pages} 页，原书以数理为主、三才为辅。`}</p>
			</ReadCard>
		</>
	);
}
