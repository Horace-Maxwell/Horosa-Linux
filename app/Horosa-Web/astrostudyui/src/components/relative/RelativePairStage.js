// 合盘没选齐时的中栏:两个相叠的圆各放一个人,下面是存过的命盘,点一下就放进去;两边都有了自动排。按名字找在顶上的搜索框。
import React from 'react';
import { XQButton as Button } from '../xq-ui';
import { runCommand } from '../../utils/commands/registry';
import { userNameClass } from '../../utils/uiEnglish';
import { birthText, pairCandidates } from './relativePairList';
import './relativePair.less';

const LIST_MAX = 60;

function Person({ slot, record, active, onClick }){
	const name = record ? (record.name || '未命名') : '';
	const keep = record && record.name ? ` ${userNameClass(record.name)}` : '';
	return (
		<button type="button" className={`horosa-pair-person is-${slot.toLowerCase()}${record ? '' : ' is-empty'}`} aria-pressed={active} onClick={onClick}
			aria-label={record ? `星盘 ${slot}：${name}。点一下换人` : `星盘 ${slot}：还没选`}>
			<span className={`horosa-pair-initial${keep}`} aria-hidden="true">{record ? Array.from(name)[0] : slot}</span>
			{record ? <span className={`horosa-pair-name${keep}`}>{name}</span> : null}
			<span className="horosa-pair-birth">{record ? birthText(record) : '还没选'}</span>
		</button>
	);
}

let ringsSeq = 0;
// 两个相叠的圆:外圈 + 内圈 + 十二等分刻度(与星盘的轮子同一种画法),重叠处淡金
function Rings({ active }){
	const [id] = React.useState(()=>{ ringsSeq += 1; return `pair-${ringsSeq}`; });   // 同页两份时渐变各用各的编号
	const R = 128; const cy = 140; const cx = { A: 156, B: 344 };
	const ticks = (x)=>Array.from({ length: 12 }, (_, i)=>{
		const a = (i * Math.PI) / 6;
		return <line key={i} x1={x + Math.cos(a) * (R - 9)} y1={cy + Math.sin(a) * (R - 9)} x2={x + Math.cos(a) * R} y2={cy + Math.sin(a) * R} />;
	});
	return (
		<svg className="horosa-pair-rings" viewBox="0 0 500 280" aria-hidden="true" focusable="false">
			<clipPath id={id}><circle cx={cx.A} cy={cy} r={R} /></clipPath>
			<circle className="horosa-pair-overlap" cx={cx.B} cy={cy} r={R} clipPath={`url(#${id})`} />
			{['A', 'B'].map((k)=>(
				<g key={k} className={active === k ? 'is-active' : ''}>
					<circle cx={cx[k]} cy={cy} r={R} />
					<circle cx={cx[k]} cy={cy} r={R - 9} />
					{ticks(cx[k])}
				</g>
			))}
		</svg>
	);
}

export default function RelativePairStage({ recordA, recordB, onPick }){
	const [slot, setSlot] = React.useState(recordA && !recordB ? 'B' : 'A');
	const [list] = React.useState(pairCandidates);
	// 顶上的搜索框先放好了一边,下面就接着挑另一边
	React.useEffect(()=>{ if(recordA && !recordB){ setSlot('B'); }else if(recordB && !recordA){ setSlot('A'); } }, [recordA, recordB]);
	const mine = slot === 'A' ? recordA : recordB;
	const other = slot === 'A' ? recordB : recordA;
	return (
		<div className="horosa-pair-stage">
			<div className="horosa-pair-inner">
				<div className="horosa-pair-circles">
					<Rings active={slot} />
					<Person slot="A" record={recordA} active={slot === 'A'} onClick={()=>setSlot('A')} />
					<Person slot="B" record={recordB} active={slot === 'B'} onClick={()=>setSlot('B')} />
				</div>
				{list.length ? (
					<ul className="horosa-pair-list" aria-label={slot === 'A' ? '选一张做星盘 A' : '选一张做星盘 B'}>
						{list.slice(0, LIST_MAX).map((r)=>{
							const used = !!(other && other.cid === r.cid);
							return (
								<li key={r.cid}>
									<button type="button" disabled={used} aria-pressed={!!(mine && mine.cid === r.cid)} onClick={()=>onPick(slot, { ...r })}>
										<span className={`horosa-pair-row-name${r.name ? ` ${userNameClass(r.name)}` : ''}`}>{r.name || '未命名'}</span>
										<span className="horosa-pair-row-meta">{used ? (slot === 'A' ? '已经是星盘 B' : '已经是星盘 A') : birthText(r)}</span>
									</button>
								</li>
							);
						})}
						{list.length > LIST_MAX ? <li className="horosa-pair-rest">{`其余 ${list.length - LIST_MAX} 张，在顶上按名字找`}</li> : null}
					</ul>
				) : (
					<div className="horosa-pair-none">
						<p>还没有存过的命盘。</p>
						<Button type="primary" iconName="newChart" onClick={()=>runCommand('chart.new')}>新命盘</Button>
					</div>
				)}
			</div>
		</div>
	);
}
