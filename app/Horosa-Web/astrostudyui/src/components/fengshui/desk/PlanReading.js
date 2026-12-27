// 户型图两法的右栏:全盘(逐处判断)与依据,跟别的看法同一副样子。点一处标记,图上那颗跟着亮,挪动、删除也在这里。
import React from 'react';
import { XQTabs, XQButton } from '../../xq-ui';
import { useUiLongLabels } from '../../../utils/uiEnglish';
import { hexYao } from '../charts/chartGeom';
import { dirText } from '../fengshuiGeom';
import { FILTERS, verdictOf, misplaced, NAQI_TIPS, NAQI_ADVICE, BAGUA_TIPS, BAGUA_METHODS, MEMBER_RULE } from './planKit';
import { card, row, note, shownText } from './reading';

const tone = (t)=>(t ? ` is-${t}` : '');

// 不用鼠标也挪得动:四个箭头,按住 Shift 点一次挪一小步(选中后方向键同效)
function MarkTools({ engine: e, id, children }){
	const move = (dx, dy)=>(ev)=>{ e.nudgeMarker(id, dx, dy, ev.shiftKey); };
	return (
		<div className="fsd-mark-tools">
			{children}
			<span className="fsd-nudge" role="group" aria-label="挪动">
				<XQButton size="small" variant="ghost" title="往左挪" onClick={move(-1, 0)}>←</XQButton>
				<XQButton size="small" variant="ghost" title="往上挪" onClick={move(0, -1)}>↑</XQButton>
				<XQButton size="small" variant="ghost" title="往下挪" onClick={move(0, 1)}>↓</XQButton>
				<XQButton size="small" variant="ghost" title="往右挪" onClick={move(1, 0)}>→</XQButton>
			</span>
			<XQButton size="small" variant="ghost" onClick={()=>e.deleteMarker(id)}>删除</XQButton>
		</div>
	);
}

function MarkRow({ m, on, engine: e, where, verdict, text, children }){
	return (
		<li className={`fsd-mark${on ? ' is-on' : ''}`}>
			<button type="button" className="fsd-mark-line" aria-expanded={on} onClick={()=>e.selectMarker(on ? null : m.id)}>
				<i style={{ background: m.color }} aria-hidden="true" /><b>{m.label || m.role}</b><span className="fsd-mark-where">{where}</span><em className={`fsd-mark-verdict${tone(verdict.tone)}`}>{verdict.t}</em>
			</button>
			{text ? <p className="fsd-mark-text">{text}</p> : null}
			{on ? <div className="fsd-mark-body">{children}</div> : null}
		</li>
	);
}

// 龙虎法还差哪一样:先要灶口朝哪,再要灶台近旁有水槽
const stoveNeeds = (list)=>{
	const stove = list.find((m)=>m.type === 'stove');
	return stove && stove.facingAngle === null ? '点开灶台那一行，画出灶口朝哪边，才分得出左青龙、右白虎。' : '灶台旁边再放一个水槽（同一方或相邻的一方），才看得出是哪一种格局。';
};

// 评分:一圈走到几分,中间写分数与吉平慎;旁边是龙虎灶台或整体的一句
function ScoreRing({ score, grade, has }){
	const long = useUiLongLabels();
	const tone = !has ? '' : (grade === '吉' ? ' is-good' : (grade === '慎' ? ' is-bad' : ' is-mid'));
	const r = 31, len = 2 * Math.PI * r;
	return (
		<div className={`fsd-ring${tone}`} role="img" aria-label={has ? `${score} 分，${grade}` : '还没有评分'}>
			<svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
				<circle cx="38" cy="38" r={r} className="is-track" />
				{has && score > 0 ? <circle cx="38" cy="38" r={r} className="is-arc" strokeDasharray={`${(len * score / 100).toFixed(1)} ${len.toFixed(1)}`} transform="rotate(-90 38 38)" /> : null}
			</svg>
			<span><b>{has ? score : '—'}</b>{has && !long ? <i>{grade}</i> : null}</span>
			{has && long ? <i className="is-below">{grade}</i> : null}
		</div>
	);
}
function NaqiScore({ vm }){
	const na = vm.naqi || {}, list = na.markers || [], has = list.length > 0;
	const bad = misplaced(vm), dt = na.dragonTiger;
	return (
		<section className="fsd-scorebox">
			<ScoreRing score={na.score} grade={na.grade} has={has} />
			<div>
				<h4>{dt ? <><span>龙虎灶台</span><span className={dt.level >= 4 ? 'is-good' : 'is-bad'}>{dt.pattern}</span></> : <span>综合判定</span>}</h4>
				<p>{dt ? dt.text : (has ? (bad.length ? `${list.length} 处里有 ${bad.length} 处位置不对` : `${list.length} 处的位置都合适`) : '放上门窗灶水就评分')}</p>
			</div>
		</section>
	);
}

function NaqiAll({ vm, engine: e }){
	const na = vm.naqi, list = (na && na.markers) || [];
	if(!list.length){ return null; }
	const now = FILTERS.find((f)=>f.key === vm.currentFilter) || FILTERS[0];
	const shown = list.filter(now.test);
	return (
		<>
			<div className="fsd-filters" role="group" aria-label="只看哪一类">
				{FILTERS.map((f)=>({ ...f, n: list.filter(f.test).length })).filter((f)=>f.key === 'all' || f.key === now.key || f.n).map((f)=>(
					<button type="button" key={f.key} className={`fsd-chip${f.key === now.key ? ' is-on' : ''}`} aria-pressed={f.key === now.key} onClick={()=>e.setFilter(f.key)}><span>{f.label}</span><small>{f.n}</small></button>
				))}
			</div>
			{shown.length ? (
				<ul className="fsd-marks">
					{shown.map((m)=>(
						<MarkRow key={m.id} m={m} on={m.id === vm.selectedMarkerId} engine={e} verdict={verdictOf(m)}
							where={m.sector ? <><span>{dirText(m.sector.name)}</span><span className={`is-${m.actual}`}>{m.actual === 'wind' ? '气位' : '水位'}</span></> : (m.center ? '在盘心' : '')}>
							{m.harm ? <p className="is-bad"><b>{m.harm.label}</b><span>{shownText(m.harm.affect, 'h')}</span></p> : null}
							{m.kitchen ? <p>水槽挨着灶台，归龙虎灶台一起看。</p> : null}
							<MarkTools engine={e} id={m.id}>
								{m.type === 'stove' ? <XQButton size="small" variant="ghost" onClick={()=>e.startStoveFacing(m.id)}>{m.facingAngle === null ? '画灶口朝向' : '重画灶口朝向'}</XQButton> : null}
								{['bed', 'desk', 'sofa'].indexOf(m.type) >= 0 && vm.diskCenterMode !== 'marker' ? <XQButton size="small" variant="ghost" onClick={()=>{ e.setDiskCenterMode('marker'); e.selectMarker(m.id); }}>以它为盘心</XQButton> : null}
							</MarkTools>
						</MarkRow>
					))}
				</ul>
			) : note('这一类没有。')}
			{list.some((m)=>m.harm) || na.houseHarms.length ? card('破局危害', <>
				{list.filter((m)=>m.harm).map((m)=>row(m.label, m.harm.affect, 'bad', `h-${m.id}`))}
				{na.houseHarms.map((h, i)=>row(h.label, h.affect, 'bad', `hh-${i}`))}
			</>) : null}
			{na.dragonTiger ? card('龙虎灶台', row(na.dragonTiger.pattern, na.dragonTiger.text)) : (na.dragonTigerHint ? card('龙虎灶台', note(stoveNeeds(list))) : null)}
			{na.probe ? card(`移动盘：以${na.probe.centerLabel}为太极`, na.probe.items.length ? na.probe.items.map((it, i)=>row(it.label, `${dirText(it.sectorName)}${it.windOrWater ? (it.windOrWater === 'wind' ? '，气位' : '，水位') : ''}`, '', `p-${i}`)) : note('图上还没有别的标记。')) : null}
			{na.remedies.length ? card('缓解建议', <ul className="fsd-list">{na.remedies.flatMap((r)=>r.items).map((t)=><li key={t}>{t}</li>)}</ul>) : null}
			{note('分数由在位、冲突、破局和龙虎合起来算，满分 100。')}
		</>
	);
}

// 得的那一卦:名在上、位在下,六爻画出来
function HexFigure({ m }){
	const yao = hexYao(m.roomGua, m.benmingGua);   // 自下而上
	return (
		<svg className="fsd-hex" viewBox="0 0 44 50" width="44" height="50" aria-hidden="true">
			{yao.map((y, i)=>{ const at = 45 - i * 8; return y ? <path key={i} d={`M4 ${at}h36`} /> : <path key={i} d={`M4 ${at}h15M25 ${at}h15`} />; })}
		</svg>
	);
}
const TAGS = { auspicious: { t: '吉', tone: 'good' }, mild: { t: '小吉', tone: 'good' }, neutral: { t: '平', tone: '' }, caution: { t: '宜慎', tone: 'bad' } };

function BaguaAll({ vm, engine: e }){
	const long = useUiLongLabels();
	const bg = vm.bagua || { members: [], features: [] };
	if(!bg.members.length && !bg.features.length){ return note('把家里每个人点到他睡的那间，这里就写出各得哪一卦、应在什么时候；灶、厕、厅、门也可以点上去看。'); }
	return (
		<>
			{bg.members.map((m)=>{
				const on = m.id === vm.selectedMarkerId;
				if(!m.roomGua || !m.hex){
					return <section key={m.id} className="fsd-card fsd-member"><h4 className="fsd-card-title">{m.role}</h4>{note('标记没有落在盘里，拖动它，或者用箭头挪到房间的位置。')}<MarkTools engine={e} id={m.id} /></section>;
				}
				const t = m.text || {}, tag = TAGS[(m.meta && m.meta.tag) || 'neutral'] || TAGS.neutral;
				const shift = m.rankShift && m.rankShift.dir !== '平' ? m.rankShift : null;
				return (
					<section key={m.id} className={`fsd-card fsd-member${on ? ' is-on' : ''}`}>
						<button type="button" className="fsd-member-head" aria-pressed={on} title="在图上指出来" onClick={()=>e.selectMarker(on ? null : m.id)}>
							<HexFigure m={m} />
							<span><b>{long ? <><span>{m.role}</span> · <span>{m.hex.name}</span></> : `${m.role}得${m.hex.name}`}</b><small><span>{`名在上：${m.benmingGua}`}</span><span>{`住${m.roomDir}，位在下：${m.roomGua}`}</span></small></span>
							<em className={`fsd-mark-verdict${tone(tag.tone)}`}>{tag.t}</em>
						</button>
						{m.timing ? row('应期', m.timing.window) : null}
						{shift ? row('排位', `${shift.dir} ${shift.years} 年`, '', 'shift') : null}
						{m.shenxing && m.shenxing.same ? row('名位', '名与位同一卦，主家和', 'good') : null}
						{t.xiang ? row('象意', t.xiang) : null}
						{t.marriage ? row('婚姻', t.marriage) : null}
						{t.career ? row('事业', t.career) : null}
						{t.health ? row('健康', t.health) : null}
						{t.advice ? row('改运', t.advice) : null}
						<p className="fsd-dim">{shownText(t.footer || '需合命盘综合参看。', 'f')}</p>
						{on ? <MarkTools engine={e} id={m.id} /> : null}
					</section>
				);
			})}
			{bg.features.length ? card('四类象格局', <ul className="fsd-marks">
				{bg.features.map((f)=>(
					<MarkRow key={f.id} m={f} on={f.id === vm.selectedMarkerId} engine={e} where={f.gua ? <><span>{`${f.roomDir}（${f.gua}）`}</span><span>{f.family}</span></> : ''}
						verdict={f.judge ? (TAGS[f.judge.tag] || TAGS.neutral) : { t: '未定位', tone: '' }}
						text={f.judge ? shownText(f.judge.text, 'j') : '标记没有落在盘里，拖动它，或者用箭头挪到对应的位置。'}>
						<MarkTools engine={e} id={f.id} />
					</MarkRow>
				))}
			</ul>) : null}
		</>
	);
}

const list = (items)=><ul className="fsd-list">{items.map((t)=><li key={t}>{t}</li>)}</ul>;

export default function PlanReading({ vm, engine }){
	const naqi = vm.techMode !== 'bagua';
	const [tab, setTab] = React.useState('all');
	const scroller = React.useRef(null);
	React.useEffect(()=>{ if(scroller.current){ scroller.current.scrollTop = 0; } }, [tab, naqi]);
	// 图上点了一处:右栏滚到它那一行
	React.useEffect(()=>{
		const at = scroller.current && scroller.current.querySelector('.fsd-mark.is-on, .fsd-member.is-on');
		if(at && typeof at.scrollIntoView === 'function'){ at.scrollIntoView({ block: 'nearest' }); }
	}, [vm.selectedMarkerId]);
	return (
		<>
			<XQTabs size="small" className="fsd-read-tabs" activeKey={tab} onChange={setTab}>
				<XQTabs.TabPane key="all" tab="全盘" />
				<XQTabs.TabPane key="basis" tab="依据" />
			</XQTabs>
			<div className="fsd-read-body" ref={scroller}>
				{tab === 'all' && naqi ? <NaqiScore vm={vm} /> : null}
				{tab === 'all' ? (naqi ? <NaqiAll vm={vm} engine={engine} /> : <BaguaAll vm={vm} engine={engine} />) : null}
				{tab === 'basis' && naqi ? <>{card('怎么用', list(NAQI_TIPS))}{card('宜放什么', note(NAQI_ADVICE))}</> : null}
				{tab === 'basis' && !naqi ? <>{card('怎么用', list(BAGUA_TIPS))}{card('成员怎么定', note(MEMBER_RULE))}{card('判定方法与特例', list(BAGUA_METHODS))}</> : null}
			</div>
		</>
	);
}
