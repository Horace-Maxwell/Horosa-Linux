// 模数盘:星按真实黄道位置落在 360° 圆上,盘心一圈是按盘基折起来的小刻度(金点 = 指针折过去的位置)。
// 指针除了自己,还有几条同模的臂:盘基 90° 时每隔 90° 一条,落在这些臂上的星与指针成 0 / 90 / 180。
import * as AstroConst from '../../constants/AstroConst';
import UranianDial from './UranianDial';
import { polar, degMinText, dialPosition, tickText, dialSteps } from './uranianDialShared';
import { dialBaseDegText } from './UranianDialStyle';

const INK = 'var(--horosa-chart-stroke, currentColor)';
const SOFT = 'var(--horosa-text-soft)';
const MUTED = 'var(--horosa-muted)';
const GOLD = 'var(--horosa-accent)';
const MAX_ARMS = 16;   // 同模的臂太密(盘基很小)就只留指针自己

export default class UranianModulusDial extends UranianDial {
	isTrue(){ return true; }
	label(){ return '模数盘指针'; }

	pointerArms(){
		const { base, crossPointer } = this.props;
		const n = Math.round(360 / base);
		const arms = [{ deg: 0, kind: 'main' }];
		if (Math.abs(360 / base - n) > 1e-6 || n > MAX_ARMS){ return arms; }
		for (let k = 0; k < n; k += 1){
			if (k > 0) arms.push({ deg: k * base, kind: 'near' });
			if (n * 2 <= MAX_ARMS) arms.push({ deg: k * base + base / 2, kind: 'far' });
			if (crossPointer && n * 4 <= MAX_ARMS) arms.push({ deg: k * base + base / 4, kind: 'cross' }, { deg: k * base + base * 3 / 4, kind: 'cross' });
		}
		return arms;
	}

	// 外圈:十二星座带 + 每度一刻
	drawRim(root, numSize, tickLen){
		const R = this._R;
		this.circle(root, R, INK, 1.4);
		this.ticks(root, R, 360, (v) => v, tickLen, 0, 0);
		const rSign = R - tickLen - numSize * 0.95;
		const rTop = rSign - numSize * 1.05;
		for (let s = 0; s < 12; s += 1){
			this.line(root, polar(this._cx, this._cy, R, s * 30), polar(this._cx, this._cy, rTop, s * 30), INK, 1);
			const [x, y] = polar(this._cx, this._cy, rSign, s * 30 + 15);
			this.sign(root, x, y, AstroConst.LIST_SIGNS[s], numSize * 1.3, GOLD);
		}
		return rTop;
	}

	// 宫头线(六宫框里选中的那一框;只有真位盘能画):四角宫头粗一点,宫号写在内沿
	drawCusps(root, rIn, rOut){
		const cusps = this.props.cusps;
		if (!Array.isArray(cusps) || cusps.length !== 12) return;
		const g = root.append('g');
		cusps.forEach((c, i) => {
			const corner = i % 3 === 0;
			const ln = this.line(g, polar(this._cx, this._cy, rIn, c), polar(this._cx, this._cy, rOut, c), corner ? SOFT : MUTED, corner ? 1.1 : 0.7);
			if (!corner) ln.attr('stroke-dasharray', '4 4');
			const width = ((cusps[(i + 1) % 12] - c) % 360 + 360) % 360;
			const [x, y] = polar(this._cx, this._cy, rIn + 14, c + width / 2);
			this.text(g, x, y, `${i + 1}`, 12, SOFT);
		});
	}

	// 盘心:真黄经(大字)+ 星座,外面一圈折叠刻度
	drawHub(root, r){
		super.drawHub(root, r);
		const { base } = this.props;
		const steps = dialSteps(base);
		const g = this._hub.g;
		const n = Math.round(base / steps.major);
		for (let i = 0; i < n * 2; i += 1){
			const v = i * steps.mid;
			if (v >= base - 1e-6) break;
			const a = v / base * 360;
			const major = i % 2 === 0;
			this.line(g, polar(this._cx, this._cy, r, a), polar(this._cx, this._cy, r - (major ? 7 : 4), a), major ? SOFT : MUTED, 1);
			if (major && r > 60){
				const [x, y] = polar(this._cx, this._cy, r - 15, a);
				this.text(g, x, y, tickText(v), 11, SOFT);
			}
		}
		const [mx, my] = polar(this._cx, this._cy, r, 0);
		this._foldMark = g.append('g');
		this._foldMark.append('circle').attr('cx', mx).attr('cy', my).attr('r', 4.5).attr('fill', GOLD);
	}
	writeHub(){
		if (!this._hub) return;
		const { body, r } = this._hub;
		body.selectAll('*').remove();
		const { base } = this.props;
		const pos = dialPosition(this.cursorLon, base, true);
		const big = Math.max(17, Math.min(26, r * 0.27));
		const [cx, cy] = [this._cx, this._cy];
		this.sign(body, cx - big * 1.75, cy - big * 0.42, pos.signs[0], big * 0.78, GOLD);
		this.degText(body, cx + big * 0.4, cy - big * 0.42, degMinText(pos.deg), big);
		this.text(body, cx, cy + big * 0.62, `${dialBaseDegText(base)} → ${degMinText(pos.dial)}`, 12, SOFT).attr('class', 'xq-ger-num');
	}

	hubRadius(size){ return Math.max(62, size * 0.115); }
	// 盘心与最里一层之间留多宽:画宫头线时要放得下宫号
	gap(){ return Array.isArray(this.props.cusps) && this.props.cusps.length === 12 ? 28 : 14; }
	// 真位盘两种画法只差中间那一圈(见宇宙图);返回各层能用到的最内半径
	drawInner(root, rHub){ return rHub + this.gap(); }

	draw(){
		if (!this.svgNode()) return;
		const size = this.props.size || 600;
		const root = this.begin();
		const numSize = Math.max(12, Math.min(15, size * 0.018));
		const rTop = this.drawRim(root, numSize, Math.max(8, size * 0.013));
		const rHub = this.hubRadius(size);
		const under = root.append('g');
		this._chordG = root.append('g').attr('stroke-linecap', 'round');
		const floor = this.drawInner(root, rHub);
		this._rChord = this.stackLayers(root, rTop, floor, size * 0.105);
		this.circle(under, this._rChord, INK, 0.8).attr('stroke-opacity', 0.4);
		this.drawCusps(under, floor - this.gap(), rTop);
		this.drawAntiscia(root, this._layers.natal ? this._layers.natal.outer : rTop);
		this.drawPointer(root, rHub, this._rChord, rTop);
		this.drawHub(root, rHub);
		this._hiG = root.append('g').attr('stroke-linecap', 'round');
		this.finish(root);
	}
}
