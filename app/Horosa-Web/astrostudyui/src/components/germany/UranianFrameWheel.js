// 六宫框的一张小轮:外圈十二座、里面十二宫头与宫号、各星按真实黄经落位;1 宫头放正左(与星盘一样)。
// 纯展示:cusps / points 由父级给,本组件不取数。
import React, { Component } from 'react';
import * as d3 from 'd3';
import { watchChartAppearance } from '../../utils/chartDrawGuard';
import { randomStr } from '../../utils/helper';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { spreadDialAngles } from '../../utils/uranianDial';
import { TNP_GLYPH_PATHS, appendTnpGlyphD3 } from './UranianGlyphs';
import { TAU, norm360, polar, glyphTip } from './uranianDialShared';

const TEXT = 'var(--horosa-text)';
const SOFT = 'var(--horosa-text-soft)';
const LINE = 'var(--horosa-border-strong)';

export default class UranianFrameWheel extends Component {
	constructor(props){
		super(props);
		this.svgid = 'uraframe_' + randomStr(8);
		this.draw = this.draw.bind(this);
	}
	componentDidMount(){ this.draw(); this._detachAppearance = watchChartAppearance(this.draw); }   // 星座底色取自调色板,切主题重画
	componentWillUnmount(){ if(this._detachAppearance){ this._detachAppearance(); this._detachAppearance = null; } }
	componentDidUpdate(prev){
		if (['cusps', 'points', 'size', 'frameKey'].some((k) => prev[k] !== this.props[k])) this.draw();
	}

	draw(){
		const size = this.props.size || 320;
		const cusps = this.props.cusps || [];
		const c = size / 2;
		const svg = d3.select('#' + this.svgid);
		svg.selectAll('*').remove();
		if (cusps.length !== 12) return;
		const root = svg.append('g');
		const turn = 90 - norm360(cusps[0]);           // 1 宫头转到正左
		const at = (r, lon) => polar(c, c, r, lon + turn);
		const text = (x, y, str, px, color, font) => root.append('text').attr('x', x).attr('y', y).attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
			.attr('font-size', px).attr('fill', color).attr('font-family', font || null).text(str);
		const line = (a, b, color, width) => root.append('line').attr('x1', a[0]).attr('y1', a[1]).attr('x2', b[0]).attr('y2', b[1]).attr('stroke', color).attr('stroke-width', width);
		const circle = (r) => root.append('circle').attr('cx', c).attr('cy', c).attr('r', r).attr('fill', 'none').attr('stroke', LINE).attr('stroke-width', 1);

		const band = Math.max(19, size * 0.075);
		const rOut = c - 3, rIn = rOut - band, rHole = rIn * 0.34, px = Math.max(13, Math.min(17, size * 0.055));
		const fills = AstroConst.AstroColor.SignFill || {};
		AstroConst.LIST_SIGNS.forEach((sign, i) => {
			const arc = d3.arc().innerRadius(rIn).outerRadius(rOut).startAngle(-(i * 30 + turn) / 360 * TAU).endAngle(-((i + 1) * 30 + turn) / 360 * TAU);
			root.append('path').attr('transform', `translate(${c},${c})`).attr('d', arc()).attr('fill', fills[sign] || 'none').attr('fill-opacity', 0.12).attr('stroke', LINE).attr('stroke-width', 0.8);
			const [x, y] = at((rOut + rIn) / 2, i * 30 + 15);
			text(x, y, AstroText.AstroMsg[sign], Math.max(12, band * 0.62), SOFT, AstroConst.AstroChartFont);
		});
		circle(rHole);
		cusps.forEach((lon, i) => {
			const corner = i % 3 === 0;                 // 1 / 4 / 7 / 10 宫头画粗
			line(at(rHole, lon), at(rIn, lon), corner ? SOFT : LINE, corner ? 1.5 : 0.9);
			const [x, y] = at(rHole + 12, lon + norm360(cusps[(i + 1) % 12] - lon) / 2);
			text(x, y, `${i + 1}`, 12, SOFT);
		});
		const rPt = rIn - px * 1.15;
		const gap = Math.min(20, (px * 1.2) / Math.max(30, rPt) * 180 / Math.PI);
		spreadDialAngles((this.props.points || []).map((p) => ({ p, displayAngle: norm360(p.lon) })), gap, { center: true }).forEach(({ p, displayAngle, glyphAngle }) => {
			const [dx, dy] = at(rIn, displayAngle), [x, y] = at(rPt, glyphAngle);
			line([dx, dy], at(rPt + px * 0.62, glyphAngle), SOFT, 0.7);
			root.append('circle').attr('cx', dx).attr('cy', dy).attr('r', 1.8).attr('fill', TEXT);
			const ch = p.id === AstroConst.ARIES_POINT ? AstroText.AstroMsg[AstroConst.ARIES] : AstroText.AstroMsg[p.id];
			const node = TNP_GLYPH_PATHS[p.id] ? appendTnpGlyphD3(root, p.id, x, y, px, TEXT) : text(x, y, ch || AstroText.uranianGlyph(p.id), ch ? px : px * 0.8, TEXT, ch ? AstroConst.AstroChartFont : null);
			node.append('title').text(glyphTip(p.id));
		});
	}

	render(){
		const size = this.props.size || 320;
		return <svg role="img" aria-label={this.props.label || '宫框轮盘'} id={this.svgid} width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="horosa-plain-text-board" />;
	}
}
