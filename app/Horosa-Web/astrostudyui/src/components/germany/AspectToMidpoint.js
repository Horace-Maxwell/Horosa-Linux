// 中点盘右栏「相位」:按落上去的那颗星分组,一行 = 什么相位、落在哪一对的中点上、差多少。
import { Component } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { buildAspectMeaningTip, } from '../astro/AstroMeaningData';
import { isMeaningEnabled, wrapWithMeaning, } from '../astro/AstroMeaningPopover';
import { midpointGlyph } from './midpointGlyph';
import { Card, Empty, HitRow, Op, aspectMarkClass, factorName, midpointMeaning } from './GermanyKit';

const LIST_POINTS = [
    AstroConst.ASC, AstroConst.MC, AstroConst.DESC, AstroConst.IC,
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS,
	AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN,
	AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.CHIRON, AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE,
	AstroConst.DARKMOON, AstroConst.PURPLE_CLOUDS, AstroConst.SYZYGY, AstroConst.PARS_FORTUNA
]

class AspectToMidpoint extends Component{

	row(target, asp, key){
		const meaning = isMeaningEnabled(this.props.showAstroMeaning);
		const id = `asp:${target}:${asp.aspect}:${asp.idA}+${asp.idB}`;
		return (
			<HitRow key={key} id={id} active={this.props.active} sep={asp.delta} fine meaning={midpointMeaning(asp.idA, asp.idB, target)}
				onClick={()=>{ if(this.props.onPick){ this.props.onPick(id, { ids: [target, asp.idA, asp.idB], pair: [asp.idA, asp.idB] }); } }}>
				{wrapWithMeaning(<span className={aspectMarkClass(asp.aspect)}>{AstroText.AstroMsg['Asp' + asp.aspect]}</span>, meaning, buildAspectMeaningTip(asp.aspect, { id: target }, { id: asp.idA }))}
				{midpointGlyph(asp.idA, meaning)}<Op>/</Op>{midpointGlyph(asp.idB, meaning)}
			</HitRow>
		);
	}

	render(){
		const meaning = isMeaningEnabled(this.props.showAstroMeaning);
		const aspects = this.props.value || {};
		const shown = Array.isArray(this.props.planetDisplay) ? new Set(this.props.planetDisplay) : null;   // 星盘设置里关掉的点不列
		// 虚星等不在「显示星体」名单里的点:算出来了就列在后面
		const extra = Object.keys(aspects).filter((id)=>LIST_POINTS.indexOf(id) < 0);
		const cards = LIST_POINTS.filter((id)=>!shown || shown.has(id)).concat(extra).filter((id)=>aspects[id] && aspects[id].length);
		if(!cards.length){ return <Empty>容许度内没有星落在中点上</Empty>; }
		return cards.map((id)=>(
			<Card key={id} extra={aspects[id].length} title={<span className="xq-ger-cell">{midpointGlyph(id, meaning)}<span>{factorName(id)}</span></span>}>
				{aspects[id].map((asp, i)=>this.row(id, asp, `a-${id}-${i}`))}
			</Card>
		));
	}

}

export default AspectToMidpoint;
