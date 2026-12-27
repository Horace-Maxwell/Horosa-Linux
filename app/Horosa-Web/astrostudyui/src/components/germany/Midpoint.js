// 中点盘右栏「中点」:按星座分组,一行一对星 ↔ 中点所在的度数与界主。顺序照后端(已按黄经排好)。
import { Component } from 'react';
import * as AstroText from '../../constants/AstroText';
import * as AstroHelper from '../astro/AstroHelper';
import { buildMeaningTipByCategory, } from '../astro/AstroMeaningData';
import { isMeaningEnabled, wrapWithMeaning, } from '../astro/AstroMeaningPopover';
import { composeShort } from '../../data/uranianMeanings';
import { signElementInk } from '../../utils/signElementInk';
import { midpointGlyph } from './midpointGlyph';
import { Card, Empty, HitRow, Op } from './GermanyKit';

const two = (n) => (n < 10 ? `0${n}` : `${n}`);

class Midpoint extends Component{

	row(m, key){
		const meaning = isMeaningEnabled(this.props.showAstroMeaning);
		const degs = AstroHelper.splitDegree(m.signlon);
		const id = `mid:${m.idA}+${m.idB}`;
		return (
			<HitRow key={key} id={id} active={this.props.active} meaning={composeShort(m.idA, m.idB)}
				onClick={()=>{ if(this.props.onPick){ this.props.onPick(id, { ids: [m.idA, m.idB], pair: [m.idA, m.idB] }); } }}
				side={<>{degs[0]}°{two(degs[1])}′<span className="xq-ger-term" title="界主"><span className="xq-ger-glyph">{AstroHelper.whichTerm(m.sign, m.signlon)}</span>界</span></>}>
				{midpointGlyph(m.idA, meaning)}<Op>/</Op>{midpointGlyph(m.idB, meaning)}
			</HitRow>
		);
	}

	// 连续同星座段成组
	groups(midpoints){
		const gs = [];
		(Array.isArray(midpoints) ? midpoints : []).forEach((m)=>{
			const cur = gs[gs.length - 1];
			if(cur && cur.sign === m.sign){ cur.rows.push(m); }else{ gs.push({ sign: m.sign, rows: [m] }); }
		});
		return gs;
	}

	render(){
		const meaning = isMeaningEnabled(this.props.showAstroMeaning);
		const gs = this.groups(this.props.value);
		if(!gs.length){ return <Empty>还没有中点</Empty>; }
		return gs.map((g, gi)=>(
			<Card key={`g-${g.sign}-${gi}`} extra={g.rows.length} title={
				<span className="xq-ger-cell">
					{wrapWithMeaning(<span className="xq-ger-glyph" style={{ color: signElementInk(g.sign) }}>{AstroText.AstroMsg[g.sign]}</span>, meaning, buildMeaningTipByCategory('sign', g.sign))}
					<span>{AstroText.AstroMsgCN[g.sign] || g.sign}</span>
				</span>
			}>
				{g.rows.map((m, i)=>this.row(m, `m-${gi}-${i}`))}
			</Card>
		));
	}

}

export default Midpoint;
