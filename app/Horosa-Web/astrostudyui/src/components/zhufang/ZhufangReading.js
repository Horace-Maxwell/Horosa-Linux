// 诸方右栏:先说你的是什么,每一项一句白话,再讲这一法怎么读。四页同一副骨架。
import React from 'react';
import { DREAMSPELL_SEALS, HD_CENTER_CN, HD_TYPE_CN, HD_AUTHORITY_CN, HD_PROFILE_CN, HD_DEFINITION_CN, SPIRIT_POINT_CN, HD_POINT_CN } from '../../utils/zhufangArts';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { labelCellStyle } from '../../utils/labelCell';
import DayGlyph from './DayGlyph';
import { ReadCard, ReadRow, dayText } from './stageParts';
import { mayanOf, dreamOf, moonDayJdn, compareCorrelations, TZOLKIN_DAYS, CALENDAR_ROUND } from './dayMath';
import { signCn, signLatin, useSignName } from './MayanStage';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { cnPunct } from '../xingming/core/cnPunct';
import { sealTone, dreamDate } from './dreamText';
import Hint from '../common/Hint';
import { litGates } from './HumanDesignStage';
import { Glyph, PLANET_CN, houseRows, letterOf, lonParts } from './SpiritStage';
import * as T from './zhufangText';

// 名目里的半角括号:中文界面换成全角;英文、日文按原句查译文,不动它
function useName(){ const mode = useUiScriptMode(); return mode === 'en' || mode === 'ja' ? (t)=>t : cnPunct; }

const num = (n)=>Number(n).toLocaleString('en-US');

export function MayanReading({ jdn, correlation, onGo, onCorrelation }){
	const sign = useSignName();
	const m = mayanOf(jdn, correlation);
	const name = `${m.tzolkin.number} ${sign(m.tzolkin.sign)}`;
	const haab = `${m.haab.day} ${m.haab.name}`;
	const tr = m.trecena;
	return (
		<>
			<ReadCard title={<>卓尔金与哈布<Hint>外圈卓尔金 260 日一轮；内圈哈布 365 日一轮，是种地过节用的年历。</Hint></>} aside={dayText(jdn)}>
				<ReadRow mark={<DayGlyph sign={m.tzolkin.sign} size={30} />} name="日名" value={<><span>{signCn(m.tzolkin.sign)}</span> <i>{signLatin(m.tzolkin.sign)}</i></>}>
					{T.DAY_SAY[m.tzolkin.sign][0] === signCn(m.tzolkin.sign) ? null : <p>{T.DAY_SAY[m.tzolkin.sign][0]}</p>}<p>{T.DAY_SAY[m.tzolkin.sign][1]}</p>
				</ReadRow>
				<ReadRow mark={<b>{m.tzolkin.number}</b>} name="日数" value={m.tzolkin.number}><p>{T.NUM13_SAY[m.tzolkin.number - 1]}</p></ReadRow>
				<ReadRow mark={<b>{m.haab.day}</b>} name="哈布" value={<><i>{haab}</i> <span>{T.HAAB_SAY[m.haab.month][0]}</span></>}>
					<p>{T.HAAB_SAY[m.haab.month][1]}</p>
				</ReadRow>
				<ReadRow mark={<DayGlyph sign={tr.sign} size={30} />} name="十三日组" value={`${sign(tr.sign)}组第 ${tr.day} 日`}><p>{T.DAY_SAY[tr.sign][1]}</p></ReadRow>
				<ReadRow mark={<b>G{m.lordOfNight}</b>} name="九夜神" value={`G${m.lordOfNight}`}><p>{`九位夜神轮流守夜，这一夜归第 ${m.lordOfNight} 位`}</p></ReadRow>
			</ReadCard>
			<ReadCard title={<>再遇<Hint>两圈一起转，同一对名字要 18,980 天才再碰上，约五十二年，叫一个历轮。</Hint></>}>
				<div className="zfx-next">
					<div><span><span>{name}</span></span><XQTextAction onClick={()=>onGo(jdn + TZOLKIN_DAYS)}>{dayText(jdn + TZOLKIN_DAYS)}</XQTextAction></div>
					<div><span><span>{name}</span> <span>{haab}</span></span><XQTextAction onClick={()=>onGo(jdn + CALENDAR_ROUND)}>{dayText(jdn + CALENDAR_ROUND)}</XQTextAction></div>
				</div>
			</ReadCard>
			<ReadCard title={<>长历<Hint>从公元前 3114 年 8 月数起，分五位，左边最大，右边一天一格。</Hint></>} aside={m.longCountText}>
				<table className="zfx-table">
					<tbody>
						{T.LONG_UNITS.map((u, i)=>(
							<tr key={u[1]}><th scope="row">{u[0]}</th><td>{u[2]}</td><td className="is-num">{m.longCount[i]}</td></tr>
						))}
						<tr className="is-sum"><th scope="row" style={labelCellStyle('长历日数')}>长历日数</th><td /><td className="is-num">{num(m.days)}</td></tr>
					</tbody>
				</table>
			</ReadCard>
			<ReadCard title={<>关联常数<Hint>长历的头一天定在哪天。常用的三个数只差两三天，换一个，上面每一项都跟着错开。</Hint></>}>
				<p className="zfx-say zfx-quiet"><span>这天的儒略日数</span> <b>{num(jdn)}</b></p>
				<div className="zfx-corr" role="radiogroup" aria-label="玛雅历关联常数">
					{compareCorrelations(jdn).map(({ c, m: x })=>(
						<button type="button" key={c} role="radio" aria-checked={c === Number(correlation)} onClick={()=>onCorrelation(c)}>
							<strong>{c}</strong><span>{x.longCountText}</span><span>{`${x.tzolkin.number} ${sign(x.tzolkin.sign)}`}</span><span>{`${x.haab.day} ${x.haab.name}`}</span><span>{`G${x.lordOfNight}`}</span>
						</button>
					))}
				</div>
			</ReadCard>
		</>
	);
}

export function DreamReading({ jdn, onGo }){
	const mode = useUiScriptMode();
	const ds = dreamOf(jdn);
	const wave = ((ds.wavespell.kin - 1) % 20) + 1;
	const castle = Math.floor((ds.kin - 1) / 52);
	const md = ds.moonDate;
	return (
		<>
			<ReadCard title={<>{`Kin ${ds.kin}`}<Hint>近代人新编的历，图腾和调性借自玛雅，起点不同，同一天的日名跟玛雅历对不上。</Hint></>} aside={dayText(jdn)}>
				<ReadRow mark={<DayGlyph sign={ds.seal - 1} size={30} className={sealTone(ds.seal)} />} name="图腾" value={<><span>{ds.sealName}</span> <i>{ds.seal}</i></>}>
					<p>{T.SEAL_SAY[ds.seal - 1]}</p><p>{T.SEAL_COLOR_SAY[(ds.seal - 1) % 4]}</p>
				</ReadRow>
				<ReadRow mark={<b>{ds.tone}</b>} name="调性" value={<><span>{T.toneText(ds, mode)}</span> <i>{ds.tone}</i></>}><p>{T.TONE_SAY[ds.tone - 1]}</p></ReadRow>
				<ReadRow mark={<DayGlyph sign={wave - 1} size={30} className={sealTone(wave)} />} name="波符" value={<><span>{DREAMSPELL_SEALS[wave - 1]}</span> <i>{`Kin ${ds.wavespell.kin}–${ds.wavespell.kin + 12}`}</i></>}>
					<p>同一程十三天共有的主题</p><p>{T.SEAL_SAY[wave - 1]}</p>
				</ReadRow>
				<ReadRow mark={<b>{castle + 1}</b>} name="城堡" value={<><span>{T.CASTLES[castle][0]}</span> <i>{`Kin ${castle * 52 + 1}–${castle * 52 + 52}`}</i></>}><p>{T.CASTLES[castle][1]}</p></ReadRow>
			</ReadCard>
			<ReadCard title={<>十三月亮历日期<Hint>{`这一年从 ${ds.year}-07-26 起，十三个月各 28 天；7 月 25 日空出来，2 月 29 日不计数。`}</Hint></>} aside={dreamDate(ds)}>
				{md.moon ? (
					<div className="zfx-moon" role="group" aria-label="这个月的二十八天">
						{Array.from({ length: 28 }, (_, i)=><button type="button" key={i} aria-current={md.day === i + 1 ? 'date' : undefined} onClick={()=>onGo(moonDayJdn(jdn, ds.year, md.moon, i + 1))}>{i + 1}</button>)}
					</div>
				) : null}
			</ReadCard>
		</>
	);
}

function GateRow({ g, how }){
	return <ReadRow mark={<b className={how ? `zfx-gate-mark is-${how}` : 'zfx-gate-mark'}>{g}</b>} name={`第 ${g} 门`} value={<span data-horosa-i18n="hdgate">{T.HD_GATE[g][0]}</span>}><p>{T.HD_GATE[g][1]}</p></ReadRow>;
}

const HOW_CN = { per: '个人这边亮着', des: '设计那边亮着', both: '两边都亮着' };
function HdPick({ hd, pick, lit, onClose }){
	const nm = useName();
	const close = <XQTextAction onClick={onClose}>收起</XQTextAction>;
	if(pick.kind === 'center'){
		const say = T.HD_CENTER_SAY[pick.id];
		const on = hd.defined.indexOf(pick.id) >= 0;
		const gates = T.HD_CHANNEL.reduce((s, c)=>{ if(c[2] === pick.id && s.indexOf(c[0]) < 0){ s.push(c[0]); } if(c[3] === pick.id && s.indexOf(c[1]) < 0){ s.push(c[1]); } return s; }, []).filter((g)=>lit[g]).sort((a, b)=>a - b);
		return (
			<ReadCard className="is-pick" title={nm(HD_CENTER_CN[pick.id])} aside={close}>
				<ReadRow name={say.about} value={on ? '有定义' : '开放'}><p>{on ? say.on : say.off}</p></ReadRow>
				{gates.map((g)=><GateRow key={g} g={g} how={lit[g]} />)}
				{gates.length ? null : <p className="zfx-say zfx-quiet">没有亮着的门</p>}
			</ReadCard>
		);
	}
	if(pick.kind === 'channel'){
		const c = T.HD_CHANNEL.find((x)=>`${x[0]}-${x[1]}` === pick.id);
		const n = (lit[c[0]] ? 1 : 0) + (lit[c[1]] ? 1 : 0);
		return (
			<ReadCard className="is-pick" title={`${c[0]}–${c[1]}`} aside={close}>
				<ReadRow name="通道" value={c[4]}><p>{c[5]}</p><p>{n === 2 ? '两头的门都亮，这条线接通了' : (n ? '只亮了一头，遇到带另一头的人就会接上' : '两头都没亮')}</p></ReadRow>
				<GateRow g={c[0]} how={lit[c[0]]} /><GateRow g={c[1]} how={lit[c[1]]} />
			</ReadCard>
		);
	}
	const at = [...hd.personality.filter((r)=>r.gate === pick.id).map((r)=>({ r, k: '个人' })), ...hd.design.filter((r)=>r.gate === pick.id).map((r)=>({ r, k: '设计' }))];
	return (
		<ReadCard className="is-pick" title={`第 ${pick.id} 门`} aside={close}>
			<ReadRow mark={<b className={lit[pick.id] ? `zfx-gate-mark is-${lit[pick.id]}` : 'zfx-gate-mark'}>{pick.id}</b>} name={lit[pick.id] ? HOW_CN[lit[pick.id]] : '没有亮'} value={T.HD_GATE[pick.id][0]}><p>{T.HD_GATE[pick.id][1]}</p></ReadRow>
			{at.map(({ r, k })=><ReadRow key={`${k}${r.id}`} name={k} value={<><span>{HD_POINT_CN[r.id]}</span> <i>{`${r.gate}.${r.line}`}</i></>}><p>{T.HD_LINE_SAY[r.line]}</p></ReadRow>)}
		</ReadCard>
	);
}

export function HumanDesignReading({ hd, pick, onPick }){
	const nm = useName();
	const lit = litGates(hd);
	const type = T.HD_TYPE_SAY[hd.type] || {};
	const cross = T.HD_CROSS_SAY[T.crossKind(hd.profile)];
	const channels = hd.channels.map((c)=>T.HD_CHANNEL.find((x)=>c.gates.indexOf(x[0]) >= 0 && c.gates.indexOf(x[1]) >= 0)).filter(Boolean);
	return (
		<>
			{pick ? <HdPick hd={hd} pick={pick} lit={lit} onClose={()=>onPick(null)} /> : null}
			<ReadCard title={<>{HD_TYPE_CN[hd.type] || hd.type}<Hint>个人是出生时刻；设计是太阳往回退 88 度的时刻，约在出生前三个月。两头的门都亮，中间的通道就接通，连着的中心就有定义。</Hint></>}>
				<p className="zfx-say">{type.say}</p>
				<ReadRow name="策略" value={type.strategy} />
				<ReadRow name="走对了" value={type.on} />
				<ReadRow name="走偏了" value={type.off} />
			</ReadCard>
			<ReadCard title="权威 · 角色 · 定义">
				<ReadRow name="内在权威" value={nm(HD_AUTHORITY_CN[hd.authority] || hd.authority)}><p>{T.HD_AUTHORITY_SAY[hd.authority]}</p></ReadRow>
				<ReadRow name="人生角色" value={<><i>{hd.profile.join('/')}</i> <span>{hd.profile.map((x)=>HD_PROFILE_CN[x]).join(' / ')}</span></>}>
					<p><em>自己看得见的</em><span>{T.HD_LINE_SAY[hd.profile[0]]}</span></p>
					<p><em>别人看见的</em><span>{T.HD_LINE_SAY[hd.profile[1]]}</span></p>
				</ReadRow>
				<ReadRow name="定义" value={HD_DEFINITION_CN[hd.definition] || ''}><p>{T.HD_DEFINITION_SAY[hd.definition]}</p></ReadRow>
				<ReadRow name="轮回交叉" value={<><span>{cross[0]}</span> <i>{`${hd.cross[0]}/${hd.cross[1]} | ${hd.cross[2]}/${hd.cross[3]}`}</i></>}><p>{cross[1]}</p></ReadRow>
				<ReadRow name="有定义的中心" value={hd.defined.map((c)=>nm(HD_CENTER_CN[c])).join('、') || '无'} />
			</ReadCard>
			<ReadCard title="接通的通道">
				{channels.map((c)=><ReadRow key={`${c[0]}-${c[1]}`} mark={<b>{`${c[0]}–${c[1]}`}</b>} name={<><span>{nm(HD_CENTER_CN[c[2]])}</span>—<span>{nm(HD_CENTER_CN[c[3]])}</span></>} value={c[4]}><p>{c[5]}</p></ReadRow>)}
				{channels.length ? null : <p className="zfx-say zfx-quiet">没有接通的通道</p>}
			</ReadCard>
		</>
	);
}

export function SpiritReading({ sn, pick, onPick }){
	const one = pick ? T.LETTERS[pick - 1] : null;
	const row = (key, l, name, value, more)=>(l ? <ReadRow key={key} mark={<Glyph>{l[0]}</Glyph>} name={name} value={value}>{more}</ReadRow> : null);
	const ja = useUiScriptMode() === 'ja';
	const houses = houseRows(sn);
	return (
		<>
			{one ? (
				<ReadCard className="is-pick" title={one[1]} aside={<XQTextAction onClick={()=>onPick(0)}>收起</XQTextAction>}>
					<ReadRow mark={<Glyph>{one[0]}</Glyph>} name={`第 ${pick} 字`} value={one[3]}><p>{one[4]}</p></ReadRow>
					<ReadRow name="当数字用时" value={one[2]} />
				</ReadCard>
			) : null}
			<ReadCard title={<>五个字<Hint>从上升那一度数起，一度一字，二十二字数完从头再来；要点落在哪一度，就得那一度的字。上升自己按黄经度数除以二十二的余数取。希伯来文从右往左写，五个字也照这个次序排。</Hint></>}>
				{sn.ibnEzra.map((r)=>{ const l = letterOf(r.letter); return row(r.id, l, SPIRIT_POINT_CN[r.id] || r.id, l && l[1], l && <><p><em>看什么</em><span>{T.SPIRIT_POINT_SAY[r.id]}</span></p><p><em>字形</em><span>{l[3]}</span></p><p><em>意思</em><span>{l[4]}</span></p></>); })}
			</ReadCard>
			<ReadCard title={<>宫头主星的字<Hint>那一宫起头的一度，谁的份量最重，就取它所在那一度的字。守护星、旺星、三位三分主各记 1 分，界主记 2 分；分数最高的排在前面。</Hint></>}>
				{houses.map((r)=>{ const l = letterOf(r.letter); const at = lonParts(r.lon, ja); return row(`${r.house}${r.extra ? 'x' : ''}`, l, `第 ${r.house} 宫`, l && l[1], l && <><p><em>看什么</em><span>{T.HOUSE_SAY[r.house]}</span></p><p><em>作主的星</em><span>{PLANET_CN[r.almuten]}</span> <span>{at.sign}</span> <span>{at.deg}</span></p><p><em>意思</em><span>{l[4]}</span></p></>); })}
				{houses === sn.quadrantRows ? null : <p className="zfx-say zfx-quiet">第十一宫另取一字，看得助之处。</p>}
			</ReadCard>
		</>
	);
}
