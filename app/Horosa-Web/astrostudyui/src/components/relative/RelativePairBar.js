// 合盘顶上一行:星盘 A、星盘 B 各一个搜索框(打名字或日期就筛,点一下就排),放大镜开完整列表;对调、排盘在右。
import React from 'react';
import XQIcon from '../xq-icons';
import { XQButton as Button, XQSelect as Select } from '../xq-ui';
import ChartSearchModal from '../astro/ChartSearchModal';
import { matchesUserQuery } from '../../utils/scriptMode';
import { userNameClass } from '../../utils/uiEnglish';
import { birthText, pairCandidates } from './relativePairList';
import './relativePair.less';

const { Option } = Select;
const nameOf = (r)=>r.name || '未命名';

function PairBox({ slot, record, other, onPick }){
	const [list, setList] = React.useState(()=>pairCandidates());
	// 完整列表里挑来的盘可能不在本机那份里:补一项,框里才写得出它的名字
	const all = record && !list.some((r)=>r.cid === record.cid) ? [record, ...list] : list;
	const label = slot === 'A' ? '星盘 A' : '星盘 B';
	return (
		<div className="horosa-pair-box">
			<span className="horosa-pair-box-label">{label}</span>
			<Select showSearch value={record ? record.cid : undefined} placeholder={slot === 'A' ? '搜名字，选星盘 A' : '搜名字，选星盘 B'} aria-label={label}
				notFoundContent={list.length ? '没有叫这个名字的命盘。' : '还没有存过的命盘。'}
				optionLabelProp="label" popupClassName="horosa-pair-drop" onDropdownVisibleChange={(open)=>{ if(open){ setList(pairCandidates()); } }}
				filterOption={(q, o)=>matchesUserQuery(`${o.search || ''}`, q.trim())}
				onChange={(cid)=>{ const r = all.find((x)=>x.cid === cid); if(r){ onPick(slot, { ...r }); } }}>
				{all.map((r)=>{
					const cls = r.name ? userNameClass(r.name) : undefined;
					return (
						<Option key={r.cid} value={r.cid} search={`${nameOf(r)} ${r.birth}`} disabled={!!(other && other.cid === r.cid)}
							label={<span className="horosa-pair-item"><b className={cls}>{nameOf(r)}</b><i>{birthText(r)}</i></span>}>
							<span className="horosa-pair-item"><b className={cls}>{nameOf(r)}</b><i>{birthText(r)}</i></span>
						</Option>
					);
				})}
			</Select>
			<ChartSearchModal onOk={(r)=>{ if(r){ onPick(slot, { ...r }); } }}>
				<span className="horosa-pair-find" title="完整列表"><XQIcon name="search" /></span>
			</ChartSearchModal>
		</div>
	);
}

export default function RelativePairBar({ recordA, recordB, onPick, onSwap, onChart }){
	const ready = !!(recordA && recordB);
	return (
		<div className="horosa-pair-bar" data-agent-target="relative-pair">
			<PairBox slot="A" record={recordA} other={recordB} onPick={onPick} />
			<Button className="horosa-pair-swap" disabled={!ready} onClick={onSwap}>对调</Button>
			<PairBox slot="B" record={recordB} other={recordA} onPick={onPick} />
			<Button type="primary" disabled={!ready} onClick={onChart}>排盘</Button>
		</div>
	);
}
