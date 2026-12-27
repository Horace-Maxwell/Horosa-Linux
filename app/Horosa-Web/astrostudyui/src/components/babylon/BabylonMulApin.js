// components/babylon/BabylonMulApin.js —— P3 图式天文(约前一千年汇编)。
// 中栏:三道带状星空(北/中/南 33/23/15)+ ziqpu 中天环;右栏:偕日升表·月路 17 星·置闰·可见期。
import { Component } from 'react';
import { XQSegmented, XQSideSection } from '../xq-ui';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { svgFitRef } from '../../utils/svgDesignBox';
import { MULAPIN, BABYLON_ZIQPU, BABYLON_ZIQPU_MULAPIN, NOTES } from '../../divination/data/babylonianData';
import { MONTHS } from '../../divination/babylon/calendar';
import { SkyPathsCard, SkyZiqpuCard } from './BabylonSkyCards';
import BabylonFrame from './BabylonFrame';

const VIEWS = [{ value: 'paths', label: '三道星空' }, { value: 'ziqpu', label: 'ziqpu 中天环' }];

class BabylonMulApin extends Component{
	constructor(props){
		super(props);
		this.state = { view: 'paths' };
	}

	renderPaths(){
		const W = 640, H = 596;
		const ink = 'var(--xq-bab-ink)';
		const bands = [
			{ key: 'enlil', y: 6, h: 220, fill: 'var(--xq-bab-enlil)', data: MULAPIN.paths.enlil },
			{ key: 'anu', y: 236, h: 184, fill: 'var(--xq-bab-anu)', data: MULAPIN.paths.anu },
			{ key: 'ea', y: 430, h: 154, fill: 'var(--xq-bab-ea)', data: MULAPIN.paths.ea },
		];
		// 带内按行错开(同一行的两颗星隔开 rows 个位置,名字写在点旁边互不相压;原文未载高低,位置只示次第)
		const ROW_H = 14.5;
		const gcd = (a, b)=>(b ? gcd(b, a % b) : a);
		return (
			<svg role="group" aria-label="三道星图" className="horosa-plain-text-board" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%' }}>
				{bands.map((b) => {
					const rows = Math.max(1, Math.floor((b.h - 40) / ROW_H));
					// 逐颗跳几行:要与行数互质,每一行才都用得上(不互质会挤到同几行里,名字相压)
					const step = [2, 3, 5, 7].find((n)=>gcd(n, rows) === 1) || 1;
					// 括号起头的几项是附注,不是星:不落点,写在带子右下角
					const stars = b.data.stars.filter((n)=>n[0] !== '(');
					const notes = b.data.stars.filter((n)=>n[0] === '(');
					return (
					<g key={b.key}>
						<rect x={10} y={b.y} width={W - 20} height={b.h} rx={10} fill={b.fill} stroke="rgba(122,94,48,0.28)" strokeWidth="0.8" />
						<text data-horosa-prose="" ref={svgFitRef(b.data.caveat ? 330 : W - 44, 8)} x={20} y={b.y + 17} fontSize="12.5" fontWeight="600" fill={ink}>{b.data.cn} · {b.data.count} 星(赤纬 {b.data.decl})</text>
						{stars.map((name, i) => {
							const sx = 24 + ((i + 0.5) / stars.length) * (W - 60);
							const sy = b.y + 36 + ((i * step) % rows) * ROW_H;
							const left = sx > W - 130;   // 靠右边的名字写在点左侧,不出带
							return (
								<g key={i}>
									<circle cx={sx} cy={sy} r={2.1} fill={ink} opacity={0.85} />
									<text ref={svgFitRef(rows * (W - 60) / stars.length - 10, 6)} x={left ? sx - 4.5 : sx + 4.5} y={sy + 2.7} fontSize="9" fill={ink} textAnchor={left ? 'end' : 'start'}>{name.split('(')[0]}</text>
									<title>{name}</title>
								</g>
							);
						})}
						{b.data.caveat ? <text data-horosa-prose="" ref={svgFitRef(W - 44 - 340, 6.5)} x={W - 18} y={b.y + 16} fontSize="8" fill={ink} opacity="0.8" textAnchor="end">⚠ {b.data.caveat}</text> : null}
						{notes.length ? <text data-horosa-prose="" ref={svgFitRef(W - 60, 6.5)} x={W - 18} y={b.y + b.h - 7} fontSize="8" fill={ink} opacity="0.8" textAnchor="end">{notes.join('；')}</text> : null}
					</g>
					);
				})}
			</svg>
		);
	}

	renderZiqpu(){
		const W = 560, H = 560, C = W / 2, R = 232;
		const ink = 'var(--xq-bab-ink)';
		const gold = 'var(--xq-bab-gold)';
		// 累积角:每星距前星 us(总 359+5;按顺时针铺满 360)
		let acc = 0;
		const items = BABYLON_ZIQPU.map((z) => { acc += z.us; return { ...z, at: acc }; });
		const total = acc;
		const ang = (us, r) => {
			const t = (90 - us / total * 360) * Math.PI / 180;
			return [C + r * Math.cos(t), C - r * Math.sin(t)];
		};
		return (
			<svg role="group" aria-label="中天星环" className="horosa-plain-text-board" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%' }}>
				<circle cx={C} cy={C} r={R} fill="none" stroke="rgba(122,94,48,0.35)" strokeWidth="1" />
				<circle cx={C} cy={C} r={R - 40} fill="none" stroke="rgba(122,94,48,0.18)" strokeWidth="0.7" strokeDasharray="2,4" />
				{items.map((z, i) => {
					const [x, y] = ang(z.at, R);
					const [tx, ty] = ang(z.at, R - 22);
					const [lx, ly] = ang(z.at, R + 16);
					return (
						<g key={z.r}>
							<line x1={tx} y1={ty} x2={x} y2={y} stroke={gold} strokeWidth="0.7" opacity="0.6" />
							<circle cx={x} cy={y} r={2.3} fill={gold} />
							<text x={lx} y={ly + 3} fontSize="8.2" fill={ink} textAnchor="middle">{z.cn}</text>
							<title>{`${z.r} ${z.cn}(${z.en})· ${z.modern} · 距前星 ${z.us} UŠ`}</title>
						</g>
					);
				})}
				<text data-horosa-prose="" x={C} y={C - 8} fontSize="12" fill={ink} textAnchor="middle" fontWeight="600">ziqpu 中天环</text>
				<text data-horosa-prose="" x={C} y={C + 12} fontSize="9" fill={ink} textAnchor="middle" opacity="0.75">12 bēru = 360°;1 UŠ = 1° = 4 分钟</text>
				<text data-horosa-prose="" ref={svgFitRef(250, 6.5)} x={C} y={C + 30} fontSize="8" fill={ink} textAnchor="middle" opacity="0.8">立于北道、对观测者胸口的中天之星，借以夜间报时</text>
			</svg>
		);
	}

	render(){
		return (
			<BabylonFrame frame={this.props.frame} tools={(
				<XQSideSection iconName={sideSectionIcon('chartStyle')} title="星图" collapsible={false} className="horosa-side-input-section">
					<XQSegmented aria-label="星图" value={this.state.view} options={VIEWS} onChange={(e) => this.setState({ view: e.target.value })} />
				</XQSideSection>
			)} right={(
				<>
					<SkyPathsCard sky={this.props.skyTables} />
					<SkyZiqpuCard sky={this.props.skyTables} />
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">偕日升日期(理想历)</div>
						<div className="horosa-babylon-scroll-x"><table className="horosa-babylon-table">
							<thead><tr><th>日期</th><th>偕日升之星</th></tr></thead>
							<tbody>
								{MULAPIN.heliacal.map((h, i) => (
									<tr key={i}>
										<td>{(MONTHS[h.month - 1] || {}).akk}({(MONTHS[h.month - 1] || {}).cn}){h.day} 日</td>
										<td>{h.stars}{h.water ? <span style={{ color: 'var(--horosa-text-secondary)' }}>(水钟 {h.water})</span> : null}</td>
									</tr>
								))}
							</tbody>
						</table></div>
						<div className="horosa-babylon-caveat">理想年 12×30=360 日；「某星于 M 月 d 日升」= 赤经 (d+(M−1)×30)°；日号皆 5 的倍数。{MULAPIN.intervals.join('；')}。</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">月路星(黄道前身，17 星)</div>
						<div>{MULAPIN.moonPath.join(' → ')}</div>
						<div className="horosa-babylon-caveat">{MULAPIN.moonPathCaveat} 后于约前 400 年规整为 12×30° 均匀黄道(星团/天牛并入金牛，燕/Anunitu 并入双鱼，雇工成白羊)。</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">汇编内 ziqpu 星(14)</div>
						<div>{BABYLON_ZIQPU_MULAPIN.join('、')}</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">五星图式可见期</div>
						<div className="horosa-babylon-scroll-x"><table className="horosa-babylon-table">
							<thead><tr><th>行星</th><th>可见</th><th>隐没</th></tr></thead>
							<tbody>
								{MULAPIN.visibility.map((v) => (
									<tr key={v.planet}><td>{v.cn}</td><td>{v.visible}</td><td>{v.invisible}</td></tr>
								))}
							</tbody>
						</table></div>
						<div className="horosa-babylon-caveat">{MULAPIN.visibilityNote}</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">置闰与昼夜(图式)</div>
						{MULAPIN.intercalation.rules.map((r, i) => <div key={i}>· {r}</div>)}
						<div className="horosa-babylon-caveat">{MULAPIN.intercalation.arithmetic} {MULAPIN.intercalation.dayNight}</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">ziqpu 距表出处</div>
						<div className="horosa-babylon-caveat">{NOTES.ziqpu}</div>
					</div>
				</>
			)}>
				<div className="horosa-babylon-stage">
					<div className="horosa-babylon-svgwrap">
						{this.state.view === 'paths' ? this.renderPaths() : this.renderZiqpu()}
					</div>
					{this.state.view === 'paths' ? <div className="horosa-babylon-caveat">三道以约 ±17° 赤纬为界；五行星行于中道(月路)。{MULAPIN.pathCountCaveat}</div> : null}
				</div>
			</BabylonFrame>
		);
	}
}

export default BabylonMulApin;
