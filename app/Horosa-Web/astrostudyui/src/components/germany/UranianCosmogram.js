// 宇宙图:外层按真实黄道位置落星,里面再放一圈按盘基折起来的同一批星 —— 真位与折叠位在一张盘上对着看。
// 指针在外层指真位,里圈的金点是它折过去的位置。
import * as AstroText from '../../constants/AstroText';
import * as AstroConst from '../../constants/AstroConst';
import { projectToDial, spreadDialAngles } from '../../utils/uranianDial';
import UranianModulusDial from './UranianModulusDial';
import { polar, glyphTip, degMinText } from './uranianDialShared';

const INK = 'var(--horosa-chart-stroke, currentColor)';
const TEXT = 'var(--horosa-text)';
const SOFT = 'var(--horosa-text-soft)';
const GOLD = 'var(--horosa-accent)';

export default class UranianCosmogram extends UranianModulusDial {
	label(){ return '宇宙图指针'; }

	hubRadius(size){ return Math.max(58, size * 0.098); }

	// 折叠圈:本命各点折到盘基后的位置(外沿短线 = 真点,字形避让)
	drawInner(root, rHub){
		const { base, showTnp } = this.props;
		const size = this.props.size || 600;
		const px = Math.max(13, Math.min(17, size * 0.02));
		const rMid = rHub + px * 1.35;
		const rOut = rMid + px * 1.15;
		const g = root.append('g');
		this.circle(g, rOut, INK, 0.8).attr('stroke-opacity', 0.55);
		const points = (this.rings()[0].points || []).filter((p) => showTnp || !AstroText.isUranian(p.id) || p.id === AstroConst.ARIES_POINT);
		const gap = Math.min(16, (px * 1.1) / rMid * 180 / Math.PI);
		spreadDialAngles(points.map((p) => ({ p, displayAngle: projectToDial(p.lon, base) })), gap, { center: true }).forEach(({ p, displayAngle, glyphAngle }) => {
			this.line(g, polar(this._cx, this._cy, rOut, displayAngle), polar(this._cx, this._cy, rOut - 5, displayAngle), TEXT, 1.2);
			const [x, y] = polar(this._cx, this._cy, rMid, glyphAngle);
			this.glyph(g, p.id, x, y, px, SOFT).append('title').text(`折叠位 · ${glyphTip(p.id)} ${degMinText(p.lon % base)}`);
		});
		this._foldR = rOut;
		return rOut + this.gap();
	}

	drawHub(root, r){
		super.drawHub(root, r);
		// 金点放到折叠圈上(比盘心那圈小刻度更容易对着星看)
		const [x, y] = polar(this._cx, this._cy, this._foldR, 0);
		this._foldMark.selectAll('*').remove();
		this._foldMark.append('circle').attr('cx', x).attr('cy', y).attr('r', 5).attr('fill', GOLD);
	}
}
