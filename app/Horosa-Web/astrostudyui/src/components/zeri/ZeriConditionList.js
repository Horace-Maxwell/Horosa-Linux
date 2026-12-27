// 「已选条件」:一行一张小卡 —— 行首徽标是与上方结果的连接门(且 / 或 / 异或),红字「非」是取反,行尾删除;分组把组里的几行缩进画在自己下面。
// 点一行选中它(左下的连接门四钮就改这一行),条件行同时把设定载回左边的「构造条件」。
import React from 'react';
import { XQButton } from '../xq-ui';
import { GateMark, NotMark } from './zeriGateWords';
import { conditionNodes } from './conditionSummaryDisplay';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { isGroupNode, pathKey } from './zeriTreeOps';

export default function ZeriConditionList({ school, vocab, tree, selected, onSelect, onRemove }){
	useUiScriptMode();
	const now = selected ? pathKey(selected) : null;
	// 「选中这一行」是行里的一个按钮(读屏念出是否已选中),删除是旁边另一个按钮(不按钮套按钮);点行内空白处照样选中(鼠标便利)
	const renderRow = (node, path, index)=>{
		const key = pathKey(path);
		const on = now === key;
		const group = isGroupNode(node);
		const pick = (e)=>{ e.stopPropagation(); onSelect(path, node); };
		return (
			<div key={key} role="presentation" className={`zr-card${on ? ' is-on' : ''}${node.negate ? ' is-not' : ''}`} onClick={pick}>
				<div className="zr-card-line">
					<button type="button" className="horosa-zeri-cond-pick" aria-pressed={on} onClick={pick}>
						{index > 0 ? <GateMark joiner={node.joiner || 'all'} /> : null}
						{node.negate ? <NotMark /> : null}
						{group
							? <b>分组({(node.children || []).length} 条)</b>
							: <span className="zr-card-text">{(school.types || {})[node.type] ? conditionNodes(school, node) : node.type}</span>}
					</button>
					<XQButton size="small" danger onClick={(e)=>{ e.stopPropagation(); onRemove(path); }}>删除</XQButton>
				</div>
				{group ? (
					<div className="zr-card-kids">
						{(node.children || []).map((c, i)=>renderRow(c, [...path, i], i))}
						{!(node.children || []).length ? <p className="zr-cap">空分组：选中本组后左侧「添加到列表」即入组，或删除本组。</p> : null}
					</div>
				) : null}
			</div>
		);
	};
	const kids = (tree && tree.children) || [];
	return kids.length ? kids.map((c, i)=>renderRow(c, [i], i)) : <p className="zr-cap">{vocab.emptyList}</p>;
}
