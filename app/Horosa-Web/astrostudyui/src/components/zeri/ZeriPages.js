// 择日的两种大小,同一套布局、同一份内容(m = 共用壳交来的一份:条件、时间地点、设置、方案、结果、判读缓存)。
//   ZeriFindWindow  「看盘」左栏按钮点开的小窗口。
//   ZeriFindPage    「择日」整页:同一套布局放大铺满;条件类型的下拉铺开成一栏,多出常用条件、上移 / 下移、结果的按天与对照两种看法。
// 布局:左边大框 = 时间范围 · 地点 · 设置 / 构造条件 / 连接门 · 取反 / 动作排,右边一框 = 已选条件 + 方案排;
//       点「择时」整块换成结果,「← 返回条件」回来;方案管理也在这一块里切换。
import React from 'react';
import { XQButton, XQDropdown, XQModal, XQPopconfirm } from '../xq-ui';
import { XQToggleCaret } from '../xq-icons';
import ZeriRangeBox from './ZeriRangeBox';
import ZeriConditionList from './ZeriConditionList';
import ZeriConditionBuilder from './ZeriConditionBuilder';
import ZeriAnswerPane from './ZeriAnswerPane';
import { ZeriSchemeBar, ZeriSchemeManager } from './ZeriSchemeKit';
import { startersOf } from './zeriStarters';
import { JOINER_OPTIONS } from './zeriTreeOps';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';

// 标题与 × 之间的一行提醒:字号缩小塞一行,窄屏自动折行
export function ZeriTitle({ school }){
	return (
		<div className="zr-title">
			<span className="zr-title-name">{school.title}</span>
			<span className="zr-title-warn">{school.disclaimer}</span>
		</div>
	);
}

// 四个钮:先点选右边某一行,再点这里直接改那一行 —— 且 / 或 / 异或 = 与上方结果的连接门(首行没有门),取反 = 这一行反过来
function JoinerBar({ m, big }){
	const node = m.selectedNode;
	const i = m.selectedIndex;
	const hint = !node ? '连接门·取反(先点选右侧一行)' : (i === 0 ? '连接门·取反(首行无连接门，可取反)' : '连接门·取反');
	return (
		<div className="zr-gates">
			<div className="zr-cap">{hint}</div>
			<div className="zr-row">
				{JOINER_OPTIONS.map((o)=>(
					<XQButton key={o.value} size="small" disabled={!node || i <= 0} type={node && i > 0 && (node.joiner || 'all') === o.value ? 'primary' : 'default'} aria-pressed={!!node && i > 0 && (node.joiner || 'all') === o.value}
						onClick={()=>m.setNode({ joiner: o.value })}>{o.label}</XQButton>
				))}
				<XQButton size="small" disabled={!node} aria-pressed={!!(node && node.negate)} type={node && node.negate ? 'primary' : 'default'} danger={!!(node && node.negate)} onClick={()=>m.setNode({ negate: !node.negate })}>取反 NOT</XQButton>
				{big ? (
					<span className="zr-push">
						<XQButton size="small" disabled={!node || i <= 0} onClick={()=>m.move(-1)}>上移</XQButton>
						<XQButton size="small" disabled={!node || i >= m.selectedLast} onClick={()=>m.move(1)}>下移</XQButton>
					</span>
				) : null}
			</div>
		</div>
	);
}

function ActionBar({ m }){
	const { vocab, count } = m;
	return (
		<div className="zr-acts">
			<XQButton size="small" onClick={m.onAdd} disabled={!!m.draftProblem}>{m.selectedIsGroup ? '添加到列表(选中组)' : '添加到列表'}</XQButton>
			<XQButton size="small" onClick={m.onReplace} disabled={!m.selectedIsLeaf || !!m.draftProblem}>替换选中</XQButton>
			<XQButton size="small" onClick={m.onAddGroup}>添加子分组</XQButton>
			{m.undoLabel ? <XQButton size="small" onClick={m.onUndo}>{m.undoLabel}</XQButton> : null}
			<span className="zr-push">
				{m.hasAnswer ? <XQButton size="small" onClick={()=>m.setSection('results')}>{vocab.resultTitle} →</XQButton> : null}
				<XQPopconfirm title={vocab.clearAsk(count)} okText="清空" okButtonProps={{ danger: true }} cancelText="取消" disabled={!count} onConfirm={m.onClearAll}>
					<XQButton size="small" disabled={!count}>清空全部</XQButton>
				</XQPopconfirm>
				<XQButton size="small" className="zr-go" type="primary" onClick={m.onRun} disabled={!m.canRun} title={m.runProblem || undefined}>{vocab.runLabel}</XQButton>
			</span>
			{m.runProblem ? <p className="zr-cap is-bad horosa-zeri-run-problem" role="status">{m.runProblem}</p> : null}
		</div>
	);
}

// 整页才有:古书里的现成条件(每条带出处),点一条就写进「已选条件」
function Starters({ m }){
	const list = startersOf(m.school);
	if(!list.length){ return null; }
	const items = list.map((s)=>({ key: s.key, label: <span className="zr-menu-line"><b>{s.title}</b>{s.from ? <small className={SCRIPT_KEEP_CLASS}>{s.from}</small> : null}{s.rest ? <small>{s.rest}</small> : null}</span> }));
	return (
		<XQDropdown trigger={['click']} placement="bottomRight" menu={{ items, onClick: ({ key })=>m.onStarter(list.find((s)=>s.key === key)) }}>
			<XQButton size="small">常用条件<XQToggleCaret open={false} /></XQButton>
		</XQDropdown>
	);
}

function EditView({ m, big }){
	const { school, vocab } = m;
	return (
		<div className={`zr-edit${big ? ' is-big' : ''}`}>
			<section className="zr-box" aria-label={vocab.buildTitle}>
				<ZeriRangeBox {...m.rangeProps} />
				<header className="zr-box-head"><h3>{vocab.buildTitle}</h3>{big ? <Starters m={m} /> : null}</header>
				<ZeriConditionBuilder school={school} vocab={vocab} order={m.order} wide={big} draft={m.draft} onDraft={m.setDraft} />
				<JoinerBar m={m} big={big} />
				<ActionBar m={m} />
			</section>
			<section className="zr-box" aria-label={vocab.chosenTitle}>
				<header className="zr-box-head" title="点击行选中后，用左下「连接门·取反」四钮直接改该行；行首徽标=本行与上方结果的连接门"><h3>{vocab.chosenTitle}</h3><span className="zr-cap">点行选中·左下改门/取反</span></header>
				{/* 点列表空白处 = 取消选中(鼠标便利,不是一项操作:不进 Tab 序,键盘不需要) */}
				<div className="zr-chosen" role="presentation" onClick={()=>m.onSelect(null)}>
					<ZeriConditionList school={school} vocab={vocab} tree={m.tree} selected={m.selected} onSelect={m.onSelect} onRemove={m.onRemove} />
				</div>
				<div className="zr-schemebar"><ZeriSchemeBar {...m.schemeBar} onOpenManager={()=>m.setSection('schemes')} nameStyle={{ flex: '1 1 7em', minWidth: '7em', maxWidth: big ? 240 : 160 }} /></div>
			</section>
		</div>
	);
}

function View({ m, big, active }){
	const back = ()=>m.setSection('conditions');
	if(m.section === 'results'){ return <ZeriAnswerPane {...m.answerProps} big={big} active={active} onBack={back} />; }
	if(m.section === 'schemes'){ return <ZeriSchemeManager {...m.schemeManager} onBack={back} />; }
	return <EditView m={m} big={big} />;
}

export function ZeriFindPage({ m, active }){
	return <div className="zr-find"><View m={m} big active={active} /></div>;
}

export function ZeriFindWindow({ m, open, onClose }){
	return (
		<XQModal data-agent-ok="1" className="zr-window" wrapClassName="horosa-zeri-workbench-modal" title={<ZeriTitle school={m.school} />} open={open} onCancel={onClose} footer={null} width={1400} centered
			destroyOnClose maskClosable={false} getContainer={false}	/* 原地渲染(勿挂 body):开着切走子页时随页冻结一起隐藏 */>
			<div className="zr-window-body"><View m={m} active={open} /></div>
		</XQModal>
	);
}
