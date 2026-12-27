// 策天页 · 中栏:策天 / 演禽盘面,铁板框架推演的取数(数算各门的中栏在 components/shusuan/SchoolViews)
// 从 KinAstroMain.js 按职责拆出的 KinAstroMain 方法:this 仍是 KinAstroMain 实例,门面里 mixinMethods(KinAstroMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import React from 'react';
import { buildTiebanFramework, buildTiebanFrameworkSnapshot } from '../../../utils/tiebanFrameworkLocal';
import ZiWeiChart from '../../ziwei/ZiWeiChart';
import { parseYearFromDateStr } from '../../../utils/dateStrSafe';
import { ownedBoxSizeRef, narrowBoardVars } from '../../../utils/boxSizeVars';
import { TWELVE_PALACE_LAYOUT } from './config';
import { fmtValue } from './snapshot';
import { buildZiWeiRulesForChart, buildKinAstroZiWeiChart } from './ziweiChart';
import { hansDeep } from '../../../utils/hansDisplay';

export const schoolCenterMethods = {
	tiebanFrameworkSuffix(pan){
		if(this.config.serviceKey !== 'tieban' || !pan){ return ''; }
		try{ return buildTiebanFrameworkSnapshot(this.tiebanFrameworkOf(pan)) || ''; }catch(e){ return ''; }
	},

	tiebanFrameworkOf(pan){
		const pillars = pan.pillars || [];
		const gz = (k, i)=>{ const byKey = pillars.find((pp)=>pp.key === k); return (byKey && byKey.ganzhi) || (pillars[i] && pillars[i].ganzhi) || ''; };
		const fourPillars = { year: gz('year', 0), month: gz('month', 1), day: gz('day', 2), hour: gz('hour', 3) };
		const birthYear = parseYearFromDateStr(`${pan.dateStr || ''}`) || 0;
		return buildTiebanFramework(fourPillars, { school: this.state.tiebanSchool, keSystem: this.state.tiebanKeSystem, ke: this.ssChosenKe() >= 0 ? this.ssChosenKe() + 1 : this.state.tiebanKe, keChosen: this.ssChosenKe() >= 0, gender: this.state.gender, birthYear, twinFen: this.state.tiebanTwinFen, guofang: this.state.tiebanGuofang });
	},

	renderCetianCenter(pan){
		const chart = pan.cetian || {};
		const branchToPalace = {};
		(chart.palaces || []).forEach((palace)=>{
			branchToPalace[palace.branch] = palace;
		});
		const renderCell = (item)=>{
			const palace = branchToPalace[item.branch] || {};
			const isMing = palace.branch === chart.ming_gong_branch;
			const isShen = palace.branch === chart.shen_gong_branch;
			return (
				<div
					className={`horosa-kinastro-cetian-cell${isMing ? ' is-ming' : ''}${isShen ? ' is-shen' : ''}`}
					key={`${palace.name}_${item.branch}`}
					style={{ gridRow: item.row, gridColumn: item.col }}
				>
					<div className="horosa-kinastro-cetian-cell-top">
						<span>{fmtValue(palace.branch_name)}</span>
						<em>{fmtValue(palace.da_xian)}</em>
					</div>
					<strong>{fmtValue(palace.name)}</strong>
					<div className="horosa-kinastro-cetian-starline is-main">{fmtValue(palace.stars)}</div>
					<div className="horosa-kinastro-cetian-starline is-aux">{fmtValue(palace.aux_stars)}</div>
					<small className="horosa-kinastro-cetian-brightness">{Object.keys(palace.brightness || {}).map((s)=>`${s}${palace.brightness[s]}`).join(' ')}</small>
				</div>
			);
		};
		return (
			<div className="horosa-taixuan-board horosa-kinastro-board horosa-kinastro-cetian-board" ref={ownedBoxSizeRef(this, 'cetian', narrowBoardVars)}>
				<div className="horosa-huangji-board-header">
					<div><h2 className="horosa-taixuan-title">策天飞星</h2></div>
					<div className="horosa-huangji-board-time">{fmtValue(pan.dateStr)} {fmtValue(pan.timeStr)}</div>
				</div>
				<div className="horosa-kinastro-cetian-grid">
					{TWELVE_PALACE_LAYOUT.map(renderCell)}
					<div className="horosa-kinastro-cetian-center">
						<h3>策天十八飞星</h3>
						<p>{fmtValue(pan.lunar && pan.lunar.text)}</p>
						<div className="horosa-kinastro-cetian-center-grid">
							<span>命宫<strong>{fmtValue(pan.mingGong)}</strong></span>
							<span>身宫<strong>{fmtValue(pan.shenGong)}</strong></span>
							{pan.wuXingJu ? <span>五行局<strong>{fmtValue(pan.wuXingJu)}</strong></span> : null}
							<span>紫微<strong>{fmtValue(pan.ziwei)}</strong></span>
						</div>
						{chart.sihua && Object.keys(chart.sihua).length ? (
							<div className="horosa-kinastro-cetian-sihua">
								{Object.keys(chart.sihua).map((star)=>(<span key={star}>{star}化{chart.sihua[star]}</span>))}
							</div>
						) : null}
						<small>{fmtValue(chart.solar_term_influence)}</small>
					</div>
				</div>
			</div>
		);
	},

	renderZiWeiCopiedCenter(pan){
		const chart = hansDeep(buildKinAstroZiWeiChart(pan, this.config.serviceKey));   // 后端给的是繁体星名、宫名:简体界面折成简体再画
		const rules = buildZiWeiRulesForChart(chart);
		return (
			<div className="horosa-kinastro-ziwei-copy-board">
				<div className="horosa-ziwei-chart-viewport horosa-kinastro-ziwei-viewport">
					<ZiWeiChart
						boardLabel={this.config.serviceKey === 'xianqin' ? '演禽盘' : '策天盘'}
						value={chart}
						height="100%"
						fields={this.props.fields}
						rules={rules}
					/>
				</div>
			</div>
		);
	},
};
