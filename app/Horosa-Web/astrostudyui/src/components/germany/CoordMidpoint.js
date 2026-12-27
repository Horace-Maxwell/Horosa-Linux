import { Component } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { isMeaningEnabled, } from '../astro/AstroMeaningPopover';
import { composeShort } from '../../data/uranianMeanings';
import { midpointGlyph } from './midpointGlyph';
import { Card, Empty, HitRow, Op, aspectMarkClass, factorName, midpointMeaning } from './GermanyKit';
import { degMinText as dms } from './uranianDialShared';

// 「中点坐标」选赤经 / 赤纬时的右栏两表(后端 coordMidpoints):版式与黄经两表(Midpoint / AspectToMidpoint)同一套:
//   中点:按 30° 赤经段(赤纬按北 / 南)分组的卡片行,行 = A/B 字形对 ↔ 坐标值(等宽数字);
//   相位:按目标因子分组,行 = 接触符号 + (A/B 中点对) ↔ 误差。赤经接触用合 / 刑 / 冲字形,赤纬用 ∥ 平行 / ⋕ 反平行(同 90° 盘赤纬)。
// 只是渲染,数值全取后端,不另算。
const ASPECT_TITLE = { 0: '合', 90: '刑', 180: '冲', parallel: '平行(同号)', contraParallel: '反平行(异号)' };
// 目标因子排序:与黄经相位表同序在前,其余(虚星等)按出现序随后
const TARGET_ORDER = [
	AstroConst.ASC, AstroConst.MC, AstroConst.DESC, AstroConst.IC,
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS,
	AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN,
	AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.CHIRON, AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE,
	AstroConst.DARKMOON, AstroConst.PURPLE_CLOUDS, AstroConst.SYZYGY, AstroConst.PARS_FORTUNA,
];

/** 坐标值文案:赤经 0–360° 度分;赤纬 北 / 南 + 度分。 */
export function coordValueText(coord, v){
	if(coord === 'decl'){ return `${v < 0 ? '南' : '北'} ${dms(Math.abs(v))}`; }
	return dms(((v % 360) + 360) % 360);
}

/** 中点分组:赤经按 30° 段(0°–30° …),赤纬按北 / 南(各自按绝对值由小到大)。 */
export function coordMidpointGroups(coord, midpoints){
	const list = Array.isArray(midpoints) ? midpoints : [];
	if(coord === 'decl'){
		const north = list.filter((m)=>m.value >= 0).sort((a, b)=>a.value - b.value);
		const south = list.filter((m)=>m.value < 0).sort((a, b)=>b.value - a.value);
		return [{ key: 'N', label: '北赤纬', rows: north }, { key: 'S', label: '南赤纬', rows: south }].filter((g)=>g.rows.length);
	}
	const gs = [];
	list.slice().sort((a, b)=>a.value - b.value).forEach((m)=>{
		const band = Math.min(11, Math.floor((((m.value % 360) + 360) % 360) / 30));
		let g = gs.length ? gs[gs.length - 1] : null;
		if(!g || g.band !== band){ g = { key: `b${band}`, band, label: `${band * 30}°–${band * 30 + 30}°`, rows: [] }; gs.push(g); }
		g.rows.push(m);
	});
	return gs;
}

/** 接触按目标因子分组(先 TARGET_ORDER,其余按出现序);planetDisplay 只筛 TARGET_ORDER 里的常规点(同黄经相位表)。 */
export function coordContactGroups(contacts, planetDisplay){
	const shown = Array.isArray(planetDisplay) ? new Set(planetDisplay) : null;
	const by = new Map();
	(Array.isArray(contacts) ? contacts : []).forEach((c)=>{
		if(shown && TARGET_ORDER.indexOf(c.id) >= 0 && !shown.has(c.id)){ return; }
		if(!by.has(c.id)){ by.set(c.id, []); }
		by.get(c.id).push(c);
	});
	const ids = TARGET_ORDER.filter((id)=>by.has(id)).concat([...by.keys()].filter((id)=>TARGET_ORDER.indexOf(id) < 0));
	return ids.map((id)=>({ id, rows: by.get(id).slice().sort((a, b)=>a.delta - b.delta) }));
}

class CoordMidpoint extends Component{

	pick(id, at){ if(this.props.onPick){ this.props.onPick(id, at); } }

	aspectMark(aspect){
		const title = ASPECT_TITLE[aspect];
		if(aspect === 'parallel' || aspect === 'contraParallel'){ return <span className={`${aspectMarkClass(aspect)} is-text`} title={title}>{aspect === 'parallel' ? '∥' : '⋕'}</span>; }
		return <span className={aspectMarkClass(aspect)} title={title}>{AstroText.AstroMsg['Asp' + aspect]}</span>;
	}

	renderMidpoints(coord, midpoints, meaning){
		const gs = coordMidpointGroups(coord, midpoints);
		if(!gs.length){ return <Empty>没有可列的中点</Empty>; }
		return gs.map((g)=>(
			<Card key={g.key} title={g.label} extra={g.rows.length}>
				{g.rows.map((m)=>{
					const id = `mid:${m.idA}+${m.idB}`;
					return (
						<HitRow key={id} id={id} active={this.props.active} meaning={composeShort(m.idA, m.idB)} side={coordValueText(coord, m.value)}
							onClick={()=>this.pick(id, { ids: [m.idA, m.idB] })}>
							{midpointGlyph(m.idA, meaning)}<Op>/</Op>{midpointGlyph(m.idB, meaning)}
						</HitRow>
					);
				})}
			</Card>
		));
	}

	renderContacts(coord, contacts, meaning){
		const gs = coordContactGroups(contacts, this.props.planetDisplay);
		if(!gs.length){ return <Empty>{coord === 'ra' ? '容许度内没有星落在赤经中点上' : '容许度内没有星落在赤纬中点上'}</Empty>; }
		return gs.map((g)=>(
			<Card key={g.id} extra={g.rows.length} title={<span className="xq-ger-cell">{midpointGlyph(g.id, meaning)}<span>{factorName(g.id)}</span></span>}>
				{g.rows.map((c)=>{
					const id = `asp:${g.id}:${c.aspect}:${c.idA}+${c.idB}`;
					return (
						<HitRow key={id} id={id} active={this.props.active} sep={c.delta} fine meaning={midpointMeaning(c.idA, c.idB, g.id)}
							onClick={()=>this.pick(id, { ids: [g.id, c.idA, c.idB] })}>
							{this.aspectMark(c.aspect)}{midpointGlyph(c.idA, meaning)}<Op>/</Op>{midpointGlyph(c.idB, meaning)}
						</HitRow>
					);
				})}
			</Card>
		));
	}

	render(){
		const cm = this.props.value || {};
		const coord = cm.coord === 'decl' ? 'decl' : 'ra';
		const meaning = isMeaningEnabled(this.props.showAstroMeaning);
		return this.props.view === 'contacts' ? this.renderContacts(coord, cm.contacts, meaning) : this.renderMidpoints(coord, cm.midpoints, meaning);
	}

}

export default CoordMidpoint;
